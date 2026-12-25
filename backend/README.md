# Shortly API

Run from the backend directory with Python 3.12.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app
```

Open http://localhost:8000 and choose Sign in → Create an account. Pick a username (3–32 letters, digits, underscores or hyphens) and a password (10–128 characters). Sessions last seven days. There is no email or password recovery. The app adds tables on startup and keeps existing links. Back up links.sqlite3 before updating.

## Plans and activation

Free accounts on the same IP share five successful creations per UTC day across links and QR codes. Failed requests and public redirects do not count. Networks sharing an address share this allowance. Plus allows 50 and Pro allows 200 per account per UTC day, independent of the free allowance. Limits reset at midnight UTC.

Run one of these commands on the server in backend with the same DATABASE_PATH and Python environment as the app. Each prints one private single-use code.

```sh
python accounts.py Plus
python accounts.py Pro
```

Give the code privately to the recipient. They sign in, select Plans and enter the code. Codes remain redeemable until used. The subscription runs for 30 days from redemption and reverts to Free automatically. Users can redeem again after expiry. There are no payments or recurring charges.

## API

See http://localhost:8000/docs. POST JSON with username and password to /api/v1/register or /api/v1/login. Keep the returned session cookie for POST /api/v1/links (url and optional custom_alias), POST /api/v1/qr (url), GET /api/v1/me, POST /api/v1/activate (code) and POST /api/v1/logout.

Omit custom_alias for a random seven-character code. Aliases are case-sensitive and accept 3–48 ASCII letters, digits, underscores or hyphens. GET and HEAD return 302 or 404. An unavailable alias returns 409. Invalid inputs return 422. QR generation accepts any HTTP(S) URL, normalizes it and stores only quota usage. A phone scanning localhost will point to itself. Use a reachable URL for mobile tests.

## Zero-cost hosting plan

Use one Python process on an existing always-on machine or a free ASGI host with persistent writable disk and a stable HTTPS subdomain. Confirm the free plan permits public URL shorteners and has no automatic paid overage. No external API keys are required. Ephemeral disks lose all mappings on redeploy.

Set PUBLIC_URL to the exact HTTPS origin, DATABASE_PATH to a persistent file such as /data/links.sqlite3 with a writable parent, and start with

```sh
python -m uvicorn main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 1
```

Before public access, configure the proxy to limit request bodies and trust forwarded client IPs only from that proxy. Login, registration, activation and creation routes share 20 requests per client IP per minute in memory. Restarting clears the minute counters. Daily usage persists in SQLite. Set PUBLIC_URL to HTTPS for secure cookies and restrict forwarded headers to your trusted proxy to prevent IP spoofing. Redirects are unrestricted. Back up SQLite regularly and check a known link after each redeploy.

Creation requires login. Redirects are public and cached in memory for up to 60 seconds (4096 entries). Restart to flush after an urgent takedown. Anyone with a code can view its destination. Avoid confidential URLs. The server never fetches destinations and cannot verify domain reputation or DNS targets. Establish a way to receive abuse reports before launch. To disable a reported code while reserving it, replace its destination in SQLite with a safe operator-controlled page.

## Tests

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## Web interface

Open http://localhost:8000/ after starting Uvicorn. The included web directory contains the production React build. No Node process is needed. To edit the interface use Node 24 and run npm ci followed by npm run build from the sibling frontend directory. This replaces backend/web. Reload your browser after rebuilding. Clipboard access requires localhost or HTTPS. Use PUBLIC_URL for deployment so API clients and browser users receive the same public links.
