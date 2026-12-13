import json
import ssl
import time
import urllib.error
import urllib.request

URL = "https://127.0.0.1:8443"
TOKEN = ""                      # same as api_token in config.json ("" = no auth)
CERT = "../certs/server.crt"       # the server's self-signed cert (None if tls_enabled is false)

ctx = ssl.create_default_context(cafile=CERT) if CERT else None


def call(method, path, body=None):
    headers = {"Content-Type": "application/json"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(URL + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=600) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:      # 4xx / 5xx still carry a JSON body
        return e.code, json.loads(e.read())


def run(problem, poll_every=5, give_up_after=1800):
    code, resp = call("POST", "/solve", problem)

    if code == 200:                          # solved (or cached) within the server timeout
        return resp
    if code == 504:                          # the solve keeps running on the server
        h = resp["hash"]
        waited = 0
        while waited < give_up_after:
            time.sleep(poll_every)
            waited += poll_every
            code, rec = call("GET", f"/result/{h}")
            if code == 200:                  # stored record: hash, elapsed_s, request, result
                return {"hash": h, "cached": False,
                        "elapsed_s": rec["elapsed_s"], "result": rec["result"]}
        raise TimeoutError(f"no result for {h} after {give_up_after}s")
    raise RuntimeError(f"server answered {code}: {resp}")


if __name__ == "__main__":
    with open("base.json") as f:
        problem = json.load(f)

    out = run(problem)
    print("hash:", out["hash"], "| cached:", out["cached"], "| server time:", out["elapsed_s"], "s")
    print("status:", out["result"]["status"])
    with open("data.json", "w") as f:
        json.dump(out["result"], f, indent=2)