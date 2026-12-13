#!/usr/bin/env python3
"""
Z3 API-like server (stdlib only).

* HTTPS endpoint (self-signed cert auto-generated with openssl if missing)
* POST /solve  with a JSON object  -> solved by a pool of worker threads
  using _run_(data) from model/model.py
* Results cached on disk as <results_dir>/<sha256-of-dict>.json
* In-memory index  hash -> file path, rebuilt from the folder at startup
* Log file + console log, static status bar (uptime left, date right)
* Live console commands to change / reload the config while solving continues
"""
import hashlib
import hmac
import importlib.util
import json
import logging
import os
import queue
import shutil
import ssl
import subprocess
import sys
import threading
import time
from concurrent.futures import Future
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from logging.handlers import RotatingFileHandler
from pathlib import Path

BASE = Path(__file__).resolve().parent
CONFIG_PATH = BASE / "config.json"
MODEL_PATH = BASE / "model" / "model.py"

DEFAULTS = {
    "host": "127.0.0.1",
    "port": 8443,
    "tls_enabled": True,
    "cert_file": "certs/server.crt",
    "key_file": "certs/server.key",
    "api_token": "",              # empty = no auth; otherwise "Authorization: Bearer <token>"
    "workers": 4,                 # solver threads (changeable live)
    "request_timeout_s": 60.0,    # how long an HTTP call waits for its solve
    "max_body_bytes": 1_000_000,
    "results_dir": "results",
    "log_file": "logs/server.log",
    "log_level": "INFO",
}

log = logging.getLogger("z3srv")
OUT_LOCK = threading.Lock()


def out(text=""):
    with OUT_LOCK:
        sys.stdout.write(text + "\n")
        sys.stdout.flush()


# --------------------------------------------------------------------------- config
class Config:
    def __init__(self, path):
        self.path = path
        self.lock = threading.Lock()
        self.data = dict(DEFAULTS)
        if not path.exists():
            self.save()
        else:
            self.reload()

    def snapshot(self):
        with self.lock:
            return dict(self.data)

    def __getitem__(self, k):
        with self.lock:
            return self.data[k]

    @staticmethod
    def _coerce(key, value):
        default = DEFAULTS[key]
        if isinstance(default, bool):
            if isinstance(value, bool):
                return value
            return str(value).strip().lower() in ("1", "true", "yes", "on")
        if isinstance(default, int):
            return int(value)
        if isinstance(default, float):
            return float(value)
        return str(value)

    def update(self, changes):
        """Apply dict of changes. Returns (old_snapshot, new_snapshot). Raises on bad key/value."""
        with self.lock:
            old = dict(self.data)
            new = dict(old)
            for k, v in changes.items():
                if k not in DEFAULTS:
                    raise KeyError(f"unknown parameter '{k}'")
                new[k] = self._coerce(k, v)
            if new["workers"] < 1:
                raise ValueError("workers must be >= 1")
            self.data = new
            return old, dict(new)

    def reload(self):
        raw = json.loads(self.path.read_text(encoding="utf-8"))
        merged = {k: raw.get(k, DEFAULTS[k]) for k in DEFAULTS}
        return self.update(merged)

    def save(self):
        with self.lock:
            self.path.write_text(json.dumps(self.data, indent=2) + "\n", encoding="utf-8")


# --------------------------------------------------------------------------- store
def dict_hash(d):
    canon = json.dumps(d, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()


class Store:
    """results folder + in-memory index {hash: file path} + in-flight futures."""

    def __init__(self, cfg):
        self.cfg = cfg
        self.lock = threading.Lock()
        self.index = {}
        self.inflight = {}

    def dir(self):
        p = BASE / self.cfg["results_dir"]
        p.mkdir(parents=True, exist_ok=True)
        return p

    def reindex(self):
        idx = {}
        for f in self.dir().glob("*.json"):
            idx[f.stem] = str(f)
        with self.lock:
            self.index = idx
        log.info("indexed %d stored result(s) from %s", len(idx), self.dir())

    def load(self, h):
        with self.lock:
            path = self.index.get(h)
        if not path:
            return None
        try:
            return json.loads(Path(path).read_text(encoding="utf-8"))
        except Exception:
            log.warning("stored result for %s unreadable, dropping from index", h[:12])
            with self.lock:
                self.index.pop(h, None)
            return None

    def save(self, h, record):
        path = self.dir() / f"{h}.json"
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(record, indent=2), encoding="utf-8")
        os.replace(tmp, path)
        with self.lock:
            self.index[h] = str(path)


# --------------------------------------------------------------------------- model
_MODEL_LOCK = threading.Lock()
_RUNNER = None


def _purge_model_modules():
    """Forget the modules imported from model/ so edited files are re-imported."""
    model_dir = str(MODEL_PATH.parent)
    for name, mod in list(sys.modules.items()):
        f = getattr(mod, "__file__", None)
        if f and str(Path(f).resolve()).startswith(model_dir):
            sys.modules.pop(name, None)


def load_runner(force=False):
    """Import model/model.py once and return its _run_(data) function."""
    global _RUNNER
    with _MODEL_LOCK:
        if _RUNNER is not None and not force:
            return _RUNNER
        if not MODEL_PATH.exists():
            raise RuntimeError(f"model not found: {MODEL_PATH}")
        if force:
            _purge_model_modules()
        model_dir = str(MODEL_PATH.parent)
        if model_dir not in sys.path:      # so model.py can import its sibling modules
            sys.path.insert(0, model_dir)
        spec = importlib.util.spec_from_file_location("model_runner", MODEL_PATH)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        fn = getattr(mod, "_run_", None)
        if not callable(fn):
            raise RuntimeError("model/model.py has no callable _run_(data)")
        _RUNNER = fn
        log.info("model loaded from %s", MODEL_PATH)
        return fn


# --------------------------------------------------------------------------- solver
def solve(data, cfg):
    """Run the model: model/model.py -> _run_(data). Must return a JSON-serializable dict."""
    return load_runner()(data)


# --------------------------------------------------------------------------- worker pool
class WorkerPool:
    """Resizable thread pool (ThreadPoolExecutor cannot change size)."""

    def __init__(self, app, n):
        self.app = app
        self.q = queue.Queue()
        self.lock = threading.Lock()
        self.count = 0
        self.busy = 0
        self.resize(n)

    def resize(self, n):
        with self.lock:
            if n > self.count:
                for _ in range(n - self.count):
                    threading.Thread(target=self._loop, daemon=True).start()
            elif n < self.count:
                for _ in range(self.count - n):
                    self.q.put(None)  # a worker exits when it reaches this
            self.count = n

    def submit(self, job):
        self.q.put(job)

    def _loop(self):
        while True:
            job = self.q.get()
            if job is None:
                return
            with self.lock:
                self.busy += 1
            try:
                self.app.run_job(job)
            finally:
                with self.lock:
                    self.busy -= 1


# --------------------------------------------------------------------------- http
class Handler(BaseHTTPRequestHandler):
    app = None
    timeout = 30  # socket timeout (also covers slow TLS handshakes)
    server_version = "Z3Srv/1.0"

    def log_message(self, fmt, *args):
        log.debug("http %s - %s", self.address_string(), fmt % args)

    def _send(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _authorized(self):
        token = self.app.cfg["api_token"]
        if not token:
            return True
        given = self.headers.get("Authorization", "")
        return hmac.compare_digest(given, f"Bearer {token}")

    def do_GET(self):
        if self.path == "/health":
            return self._send(200, self.app.status_dict())
        if not self._authorized():
            return self._send(401, {"error": "unauthorized"})
        if self.path.startswith("/result/"):
            h = self.path[len("/result/"):]
            rec = self.app.store.load(h)
            return self._send(200, rec) if rec else self._send(404, {"error": "not found"})
        self._send(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/solve":
            return self._send(404, {"error": "not found"})
        if not self._authorized():
            return self._send(401, {"error": "unauthorized"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self._send(400, {"error": "bad Content-Length"})
        if n <= 0 or n > self.app.cfg["max_body_bytes"]:
            return self._send(413, {"error": "body empty or too large"})
        try:
            data = json.loads(self.rfile.read(n))
        except Exception:
            return self._send(400, {"error": "invalid JSON"})
        if not isinstance(data, dict):
            return self._send(400, {"error": "body must be a JSON object"})

        h, res, cached = self.app.request(data)
        if cached:
            return self._send(200, {"hash": h, "cached": True,
                                    "elapsed_s": res["elapsed_s"], "result": res["result"]})
        try:
            rec = res.result(timeout=self.app.cfg["request_timeout_s"])
        except TimeoutError:
            return self._send(504, {"hash": h, "error": "timeout; solve continues, "
                                    "ask again later or GET /result/<hash>"})
        except Exception as e:
            return self._send(500, {"hash": h, "error": str(e)})
        self._send(200, {"hash": h, "cached": False,
                         "elapsed_s": rec["elapsed_s"], "result": rec["result"]})


def ensure_cert(cert, key):
    if cert.exists() and key.exists():
        return
    cert.parent.mkdir(parents=True, exist_ok=True)
    key.parent.mkdir(parents=True, exist_ok=True)
    log.info("generating self-signed certificate %s", cert)
    subprocess.run(
        ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
         "-keyout", str(key), "-out", str(cert), "-days", "365",
         "-subj", "/CN=localhost",
         "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1"],
        check=True, capture_output=True)
    try:
        os.chmod(key, 0o600)
    except OSError:
        pass


class HttpServer:
    def __init__(self, app):
        self.app = app
        self.httpd = None
        self.thread = None

    def start(self):
        c = self.app.cfg.snapshot()
        handler = type("BoundHandler", (Handler,), {"app": self.app})
        httpd = ThreadingHTTPServer((c["host"], c["port"]), handler)
        httpd.daemon_threads = True
        if c["tls_enabled"]:
            cert, key = BASE / c["cert_file"], BASE / c["key_file"]
            ensure_cert(cert, key)
            ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            ctx.minimum_version = ssl.TLSVersion.TLSv1_2
            ctx.load_cert_chain(str(cert), str(key))
            # handshake happens in the handler thread, so a slow client can't block accept()
            httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True,
                                           do_handshake_on_connect=False)
        else:
            log.warning("TLS is DISABLED - traffic is not encrypted")
        self.httpd = httpd
        self.thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        self.thread.start()
        log.info("listening on %s://%s:%d", "https" if c["tls_enabled"] else "http",
                 c["host"], c["port"])

    def stop(self):
        if self.httpd:
            self.httpd.shutdown()
            self.httpd.server_close()
            self.httpd = None

    def restart(self):
        log.info("restarting listener")
        self.stop()
        try:
            self.start()
        except Exception as e:
            log.error("listener failed to start: %s (fix the config and run 'reload' or 'set')", e)


# --------------------------------------------------------------------------- status bar
class ConsoleLogHandler(logging.Handler):
    def emit(self, record):
        try:
            out(self.format(record))
        except Exception:
            self.handleError(record)


class StatusBar:
    def __init__(self, app):
        self.app = app
        self.enabled = sys.stdout.isatty()
        self.size = (0, 0)

    def _write(self, s):
        with OUT_LOCK:
            sys.stdout.write(s)
            sys.stdout.flush()

    def _setup_region(self):
        cols, rows = shutil.get_terminal_size((100, 30))
        self.size = (cols, rows)
        # scrolling region = everything except the last line
        self._write(f"\033[1;{rows - 1}r\033[{rows - 1};1H")

    def start(self):
        if not self.enabled:
            return
        if os.name == "nt":
            os.system("")  # enable ANSI escapes on Windows 10+
        self._setup_region()
        threading.Thread(target=self._loop, daemon=True).start()

    def stop(self):
        if self.enabled:
            cols, rows = shutil.get_terminal_size((100, 30))
            self._write(f"\033[r\033[{rows};1H\033[2K\n")

    def _loop(self):
        while not self.app.stop.is_set():
            if shutil.get_terminal_size((100, 30)) != self.size:
                self._setup_region()
            self.draw()
            time.sleep(1)

    def draw(self):
        cols, rows = self.size
        up = int(time.time() - self.app.start)
        st = self.app.status_dict()
        left = (f" running {up // 3600:02d}:{up % 3600 // 60:02d}:{up % 60:02d}"
                f" | workers {st['busy']}/{st['workers']} busy | queue {st['queued']}"
                f" | stored {st['stored']}")
        right = datetime.now().strftime("%Y-%m-%d %H:%M:%S") + " "
        line = (left.ljust(max(0, cols - len(right))) + right)[:cols]
        self._write(f"\0337\033[{rows};1H\033[7m{line}\033[0m\0338")


# --------------------------------------------------------------------------- app
HELP = """commands:
  help                 this text
  status               workers / queue / counters
  config               show current config
  set <key> <value>    change a parameter live (e.g. set workers 8)
  save                 write current config to config.json
  reload               re-read config.json and apply it
  reloadmodel          re-import model/model.py (after editing the model code)
  list [n]             show last n stored results (default 10)
  get <hash>           show a stored result (hash prefix ok)
  quit                 stop the server"""


class App:
    def __init__(self):
        self.start = time.time()
        self.stop = threading.Event()
        self.cfg = Config(CONFIG_PATH)
        self.stats = {"requests": 0, "cache_hits": 0, "solved": 0, "errors": 0}
        self.stats_lock = threading.Lock()
        self.file_handler = None
        self.setup_logging()
        self.store = Store(self.cfg)
        self.store.reindex()  # link every stored result at startup
        try:
            load_runner()     # fail early (in the log) if the model cannot be imported
        except Exception as e:
            log.error("model not loaded: %s (it will be retried on the next solve)", e)
        self.pool = WorkerPool(self, self.cfg["workers"])
        self.http = HttpServer(self)
        self.bar = StatusBar(self)

    # logging
    def setup_logging(self):
        c = self.cfg.snapshot()
        fmt = logging.Formatter("%(asctime)s %(levelname)-7s [%(threadName)s] %(message)s")
        log.setLevel(c["log_level"].upper())
        if not log.handlers:
            ch = ConsoleLogHandler()
            ch.setFormatter(fmt)
            log.addHandler(ch)
        self.attach_file_handler(c["log_file"], fmt)

    def attach_file_handler(self, path, fmt=None):
        fmt = fmt or logging.Formatter("%(asctime)s %(levelname)-7s [%(threadName)s] %(message)s")
        if self.file_handler:
            log.removeHandler(self.file_handler)
            self.file_handler.close()
        p = BASE / path
        p.parent.mkdir(parents=True, exist_ok=True)
        self.file_handler = RotatingFileHandler(p, maxBytes=5_000_000, backupCount=3,
                                                encoding="utf-8")
        self.file_handler.setFormatter(fmt)
        log.addHandler(self.file_handler)

    # request flow
    def request(self, data):
        h = dict_hash(data)
        with self.stats_lock:
            self.stats["requests"] += 1
        with self.store.lock:
            known = h in self.store.index
            fut = self.store.inflight.get(h)
            new = False
            if not known and fut is None:
                fut = Future()
                self.store.inflight[h] = fut
                new = True
        if known:
            rec = self.store.load(h)
            if rec:
                with self.stats_lock:
                    self.stats["cache_hits"] += 1
                log.info("solve %s cache HIT", h[:12])
                return h, rec, True
            return self.request(data)  # index entry was stale; retry
        if new:
            log.info("solve %s queued", h[:12])
            self.pool.submit((h, data, fut))
        else:
            log.info("solve %s already in flight, joining", h[:12])
        return h, fut, False

    def run_job(self, job):
        h, data, fut = job
        t0 = time.time()
        try:
            log.info("solve %s started", h[:12])
            result = solve(data, self.cfg.snapshot())
            rec = {"hash": h, "created": datetime.now().isoformat(timespec="seconds"),
                   "elapsed_s": round(time.time() - t0, 3), "request": data, "result": result}
            self.store.save(h, rec)
            with self.stats_lock:
                self.stats["solved"] += 1
            status = result.get("status") if isinstance(result, dict) else None
            log.info("solve %s done in %.2fs -> %s", h[:12], rec["elapsed_s"], status)
            fut.set_result(rec)
        except Exception as e:
            with self.stats_lock:
                self.stats["errors"] += 1
            log.exception("solve %s failed", h[:12])
            fut.set_exception(e)
        finally:
            with self.store.lock:
                self.store.inflight.pop(h, None)

    def status_dict(self):
        with self.pool.lock:
            workers, busy = self.pool.count, self.pool.busy
        with self.store.lock:
            stored, inflight = len(self.store.index), len(self.store.inflight)
        with self.stats_lock:
            s = dict(self.stats)
        return {"workers": workers, "busy": busy, "queued": self.pool.q.qsize(),
                "inflight": inflight, "stored": stored,
                "uptime_s": int(time.time() - self.start), **s}

    # live config
    def apply(self, old, new):
        changed = {k for k in new if old.get(k) != new[k]}
        if not changed:
            return "no changes"
        for k in sorted(changed):
            shown = "***" if k == "api_token" else new[k]
            log.info("config %s: %s -> %s", k, "***" if k == "api_token" else old[k], shown)
        if "workers" in changed:
            self.pool.resize(new["workers"])
        if "log_level" in changed:
            log.setLevel(new["log_level"].upper())
        if "log_file" in changed:
            self.attach_file_handler(new["log_file"])
        if "results_dir" in changed:
            self.store.reindex()
        if changed & {"host", "port", "tls_enabled", "cert_file", "key_file"}:
            self.http.restart()
        return "applied: " + ", ".join(sorted(changed))

    # console
    def command(self, line):
        parts = line.strip().split(None, 2)
        if not parts:
            return
        cmd = parts[0].lower()
        try:
            if cmd == "help":
                out(HELP)
            elif cmd == "status":
                out(json.dumps(self.status_dict(), indent=2))
            elif cmd == "config":
                c = self.cfg.snapshot()
                if c["api_token"]:
                    c["api_token"] = "***"
                out(json.dumps(c, indent=2))
            elif cmd == "set" and len(parts) == 3:
                old, new = self.cfg.update({parts[1]: parts[2]})
                out(self.apply(old, new) + "  (use 'save' to persist)")
            elif cmd == "save":
                self.cfg.save()
                out("saved to " + str(CONFIG_PATH))
            elif cmd == "reload":
                old, new = self.cfg.reload()
                out(self.apply(old, new))
            elif cmd == "reloadmodel":
                load_runner(force=True)
                out("model reloaded (running solves keep the old code until they finish)")
            elif cmd == "list":
                n = int(parts[1]) if len(parts) > 1 else 10
                files = sorted(self.store.dir().glob("*.json"), key=lambda f: f.stat().st_mtime)
                for f in files[-n:]:
                    out(f"{f.stem}  {f}")
            elif cmd == "get" and len(parts) >= 2:
                with self.store.lock:
                    hits = [h for h in self.store.index if h.startswith(parts[1])]
                if len(hits) != 1:
                    out(f"{len(hits)} matches")
                else:
                    out(json.dumps(self.store.load(hits[0]), indent=2))
            elif cmd in ("quit", "exit", "q"):
                self.stop.set()
            else:
                out("unknown command, type 'help'")
        except Exception as e:
            out(f"error: {e}")

    def run(self):
        self.bar.start()
        try:
            self.http.start()
        except Exception as e:
            self.bar.stop()
            sys.exit(f"cannot start listener: {e}")
        out("Z3 server ready. Type 'help' for commands.")
        try:
            while not self.stop.is_set():
                try:
                    line = input("> ")
                except EOFError:       # no stdin (service/background): just serve
                    self.stop.wait()
                    break
                self.command(line)
        except KeyboardInterrupt:
            pass
        finally:
            self.stop.set()
            log.info("shutting down")
            self.http.stop()
            self.bar.stop()


if __name__ == "__main__":
    App().run()