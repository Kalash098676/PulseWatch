# PulseWatch

A website uptime monitor with public status pages and ML anomaly detection.

[![Tests](https://github.com/Kalash098676/PulseWatch/actions/workflows/tests.yml/badge.svg)](https://github.com/Kalash098676/PulseWatch/actions/workflows/tests.yml)

**Live: [pulse-watch-black.vercel.app](https://pulse-watch-black.vercel.app)** · try the [simulator](https://pulse-watch-black.vercel.app/simulator), no account needed

The live backend runs on a free server and visits itself every 10 minutes to stay
awake. After a restart the first page can still take about a minute to show data.

![Homepage](docs/screenshots/home.png)

**Stack:** React (Vite), React Router, plain CSS, hand-made SVG charts · Node.js, Express · MongoDB, Mongoose · JWT, bcrypt · Python, scikit-learn

## Screenshots

The dashboard, monitor and status page show generated example data.

**Simulator:** break an online store and watch the outage being detected

![Simulator during an outage](docs/screenshots/simulator.png)

**Dashboard**

![Dashboard with four monitors](docs/screenshots/dashboard.png)

**Monitor details**

![Response time graph with unusual and failed checks](docs/screenshots/monitor.png)

**Public status page**

![Status page with uptime bars](docs/screenshots/status-page.png)

## Features

- Automatic checks: status code, response time, page size, expected text and timeout
- Incidents open after 3 failed checks in a row and close after 2 good ones
- Anomaly detection with a rolling baseline and an Isolation Forest
- In-app alerts that can be marked real or false; false alarms teach the model
- Optional email when a site goes down or recovers, after the address is confirmed with a code
- Dashboard with uptime, graphs and history
- Root cause hints: DNS, timeout, connection, SSL, server error, page error or wrong content
- Health score from 0 to 100 with a visible calculation: uptime 50, speed 30, stability 20
- Slowdown forecast: linear regression estimates when a response time limit may be crossed
- Status badge: a live, rate-limited SVG image for one service or all of them
- Maintenance mode: planned windows without alerts or incidents, left out of the uptime
- Incident report: a shareable summary filled from saved data with a fixed template, without AI
- Downtime cost: estimated loss from measured downtime and the owner's loss per minute
- SSL expiry: reads the certificate and warns 30, 14 and 7 days before it ends
- Schema change detector for JSON APIs: alerts on missing fields and changed types
- Deploy compare: response time and error rate for equal windows before and after a release
- Public status page with a "Report a problem" form (service, message, optional email)
- Visitor reports can become public incidents, which the owner closes by hand
- A live simulator where visitors can trigger an outage and watch it being detected
- Smooth page and scroll animations that respect reduced-motion settings
- SSRF protection on every address, redirect and DNS lookup

## Setup

You need Node.js 22+, Python 3.10+ and a MongoDB database.

```
cd ml
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt

cd ..\backend
npm install
copy .env.example .env

cd ..\frontend
npm install
```

On macOS and Linux use `.venv/bin/python` and `cp`. Set `MONGO_URI` and `JWT_SECRET` in `backend/.env`.

## Run

```
cd backend
npm run dev
```

```
cd frontend
npm run dev
```

Open http://localhost:5173.

## Test

```
cd backend
npm test

cd ../frontend
npm test

cd ../ml
.venv\Scripts\python -m unittest
```

GitHub runs all three on every push and also builds the Docker image.

## Deploy

The website is static, so any static host works. The backend needs a server that
stays on: its timers run the checks, and it starts Python for the ML.

| Part | Host | Settings |
|---|---|---|
| Database | MongoDB Atlas | Allow access from the backend's address |
| Backend and ML | Render, as a Docker web service | Uses the `Dockerfile` in the main folder. Health check path: `/api/health` |
| Website | Vercel | Root directory: `frontend` |

Set these on the backend host: `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (the
address of the website; separate several with commas) and `TRUST_PROXY=1`. Set
`VITE_API_URL` on Vercel to the backend address, then deploy again, because Vite reads it while building.

For email alerts, also set `BREVO_API_KEY` and `EMAIL_FROM` (a sender address
confirmed at Brevo). Without them, alerts appear on the dashboard only.

A server that sleeps also stops the checks. On Render the backend prevents this with a
request to its own public address every 10 minutes, which uses nearly all of the 750
free hours a month, so run only one free service. Run only one backend per
database, or every website is checked twice.

## How a check works

```
scheduler.js        one setInterval per monitor, never two checks at once
  -> runCheck.js    controls one full check
     -> checkUrl.js         sends the request (ssrf.js blocks private addresses)
     -> anomalyDetector.js  asks ml/detector.py whether it looks unusual
     -> monitorState.js     decides the status and whether an incident opens or closes
     -> MongoDB             saves the check, incident and alert
```

## Machine learning

- **Baseline:** rolling mean and standard deviation of the last 50 healthy checks. More than 3 deviations away is unusual.
- **Isolation Forest:** uses response time and size, and starts after 100 healthy checks. It adds the hour of day once its
  history (the last 500 healthy checks) covers all 24 hours, which needs an interval of 5 minutes or longer. Before that,
  every new hour would look unusual just because it is new.
- From then on a check is unusual if either model says so. An alert needs 3 unusual checks in a row.

Results on **synthetic** labelled data (`python evaluate.py`, full table in `ml/results.md`):

| Model | Precision | Recall | False alarms |
|---|---|---|---|
| Baseline (mean + std) | 71.2% | 79.7% | 97 |
| Isolation Forest | 63.5% | 79.1% | 137 |
| Either one (live app) | 53.8% | 87.0% | 225 |

The simple baseline has better precision and fewer false alarms. The forest finds more checks that are only
slow for that time of day. Using both finds the most anomalies but raises the most false alarms on single checks,
which is why one unusual check is never enough for an alert. These numbers describe simulated sites, not real traffic.

### Comparison on real checks

```
cd backend
npm run compare-models
```

This replays the live app's own checks through both models and writes `ml/results-real.md`. The labels are the
owner's answers: alerts marked "Real problem" or "False alarm". It shows no scores before 14 days of checks, and no
precision before 10 answered alerts. Run it within 30 days, because older checks are deleted.

## Limits

- Rate limits and timers live in memory, so run one server process.
- Checks are kept for 30 days, simulator data for one hour.
