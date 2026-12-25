# Shortly API

Run from the backend directory with Python 3.12.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app
```

Open http://localhost:8000/docs for interactive API documentation.

```sh
curl -X POST http://localhost:8000/api/v1/links -H 'Content-Type: application/json' \
  -d '{"url":"https://example.org/sale","custom_alias":"summer"}'
curl -I http://localhost:8000/summer
curl -X POST http://localhost:8000/api/v1/qr -H 'Content-Type: application/json' \
  -d '{"url":"http://localhost:8000/summer"}' -o qr.png
```

Omit custom_alias for a random seven-character code. Aliases are case-sensitive and accept 3–48 ASCII letters, digits, underscores or hyphens. GET and HEAD return 302 or 404. An unavailable alias returns 409. Invalid inputs return 422. QR generation accepts any HTTP(S) URL, normalizes it and saves nothing. A phone scanning localhost will point to itself. Use a reachable URL for mobile tests.

## Zero-cost hosting plan

Use one Python process on an existing always-on machine or a free ASGI host with persistent writable disk and a stable HTTPS subdomain. Confirm the free plan permits public URL shorteners and has no automatic paid overage. No external API keys are required. Ephemeral disks lose all mappings on redeploy.

Set PUBLIC_URL to the exact HTTPS origin, DATABASE_PATH to a persistent file such as /data/links.sqlite3 with a writable parent, and start with

```sh
python -m uvicorn main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 1
```

Before public access, configure the proxy to limit request bodies and trust forwarded client IPs only from that proxy. Both POST routes share 20 requests per client IP per minute in memory. Restarting clears the counters. Redirects are unrestricted. Back up SQLite regularly and check a known link after each redeploy.

Creation is anonymous. Anyone with a code can view its destination. Avoid confidential URLs. The server never fetches destinations and cannot verify domain reputation or DNS targets. Establish a way to receive abuse reports before launch. To disable a reported code while reserving it, replace its destination in SQLite with a safe operator-controlled page.

## Tests

```sh
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

## Web interface

Open http://localhost:8000/ after starting Uvicorn. The included web directory contains the production React build. No Node process is needed. To edit the interface use Node 24 and run npm ci followed by npm run build from the sibling frontend directory. This replaces backend/web. Reload your browser after rebuilding. Clipboard access requires localhost or HTTPS. Use PUBLIC_URL for deployment so API clients and browser users receive the same public links.
