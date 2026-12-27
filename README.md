# Miyo Tools

A Miyo Holding product. Building Possibilities.

Release 1 is being implemented from [the product framework](Miyo-Tools-Product-Framework.md). The first milestone introduces the public shell, two-tool registry, responsive design tokens, private draft handling, client validation, sample QR preview and Cloudflare Worker routing. It does **not** create links, authorize QR exports or authenticate users yet.

## Run locally

Use Node 22.12+ (Node 24 recommended), npm 11.

```sh
npm ci
npm run dev
npm test
npm run build
npm run worker:dev
```

Vite shows the UI at the URL it prints. Wrangler serves the production build with explicit server routes. No external accounts or secrets are needed for this milestone. Copy `.dev.vars.example` to `.dev.vars` when starting backend integration. Never commit secrets.

## Implementation status

- [x] React + TypeScript + Vite project, shared tokens, Lucide icons
- [x] Public landing, tool routes, plans, FAQ, sign-in draft gate
- [x] Sample QR preview with fixed demonstration payload
- [x] Shared URL, title and alias validation with tests
- [x] Isolated Worker routing; unconfigured auth, creation and redirects fail closed
- [ ] Google OAuth BFF, sessions, Supabase tenancy and RLS
- [ ] Transactional shared quota, idempotency and link records
- [ ] Public redirect resolver, authorized QR creation, independent decoding, saved work
- [ ] Plan activation, operator and abuse flows, privacy policy and deletion
- [ ] Legacy inventory, migration rehearsal, performance/accessibility verification and pilot

## Architecture decisions

Plain CSS implements the framework tokens for this small shell without adding a Tailwind build dependency. Native controls are used where possible. QR encoding is lazy loaded; the demo payload never uses draft destinations. No invented usage, account or saved-record data is displayed. The Worker explicitly handles all navigations during the foundation milestone; evaluate asset-first routing for fingerprinted assets before pilot to preserve free-tier capacity. Production deployment is not configured and must not be promoted until release gates pass.

The previous FastAPI/SQLite app remains in Git history. Do not replace any existing deployment or migrate short codes until the operator verifies hostname ownership, a backup and continuity requirements.
