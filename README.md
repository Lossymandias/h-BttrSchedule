# BttrSchedule

Clinical trial scheduling made simple. BttrSchedule pairs a Python constraint solver that generates valid meeting schedules with a web portal for managing trials, calendars and sessions.

![BttrSchedule banner](frontend/backend/documentation/images/banner.png)

## Screenshots

| Dashboard | Schedule builder |
|---|---|
| ![Dashboard](frontend/backend/documentation/images/dashboard.png) | ![Schedule builder](frontend/backend/documentation/images/schedule-builder.png) |

| Calendar | Meeting detail |
|---|---|
| ![Calendar](frontend/backend/documentation/images/calendar.png) | ![Meeting detail](frontend/backend/documentation/images/meeting-detail.png) |

<img src="frontend/backend/documentation/images/architecture.png" alt="Architecture" width="400" height="300">

## Tech stack

| Layer | Technologies |
|---|---|
| Solver | Python, OR-Tools, Z3 |
| Front-end | Angular 19, Bootstrap, Bootstrap Icons, TypeScript |
| Backend | Node.js, Express, SQLite |

## Project structure

```
.
├── backend/
│   └── solver/            # Python solver server
└── frontend/
    ├── frontend/          # Angular app
    └── backend/           # Node.js API + database
```

## Prerequisites

- [Python](https://www.python.org/downloads/) 3.10+
- [Node.js](https://nodejs.org/) 18+ and npm
- [Angular CLI](https://angular.dev/tools/cli) (optional, `npx` works too)

## Installation

Clone the repository:

```bash
git clone <repository-url>
cd <repository-folder>
```

### 1. Solver (Python)

```bash
cd backend/solver

# Create the virtual environment
python -m venv venv

# Activate it
# Windows (PowerShell)
venv\Scripts\Activate.ps1
# Windows (cmd)
venv\Scripts\activate.bat
# macOS / Linux
source venv/bin/activate

# Install the requirements
pip install -r requirements.txt

# Start the solver server
python solver.py
```

The solver configuration lives in `config.json`. The server uses the TLS certificates in `certs/` (replace them with your own for any real deployment).

### 2. Portal backend (Node.js)

```bash
cd frontend/backend
npm install
```

Create a `.env` file in `frontend/backend/`:

```env
# Example, adjust to your setup
PORT=3000
JWT_SECRET=change-me
SOLVER_URL=https://localhost:<solver-port>
```

Initialize the database (optional, loads sample data):

```bash
node database/seed.js
```

Start the server:

```bash
npm start
```

### 3. Portal front-end (Angular)

```bash
cd frontend/frontend
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200).

## Running everything

Open three terminals and start the services in this order:

| Terminal | Folder | Command |
|---|---|---|
| 1 | `backend/solver` | `python solver.py` (with the venv active) |
| 2 | `frontend/backend` | `npm start` |
| 3 | `frontend/frontend` | `npm start` |

## Build for production

```bash
cd frontend/frontend
npm run build
```

The output is generated in `dist/b2b-management/`.

## Admin access

To grant a user admin rights:

```bash
cd frontend/backend
node grant-admin-access.js
```

## Testing the solver

Sample inputs are in `backend/solver/unitTest/`:

```bash
cd backend/solver
python unitTest/utBaseComunication.py
```

## Roadmap

- Android app for patients with push notifications to remind, accept or reschedule meetings.

## License

<!-- Add your license here -->