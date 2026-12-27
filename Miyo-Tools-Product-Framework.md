# Miyo Tools

**Product and design framework · Release 1 · Miyo Holding**  
*Building Possibilities.*

Miyo Tools is a workspace for everyday business tasks. The first release helps someone turn a long web address into a short link or a scannable QR code, then find it again when they need it. A school administrator can print a registration poster, update the form behind it and keep the same poster in circulation.

**Document status** — Implementation specification. The proposed cloud stack, accounts and migration have not been deployed. “Must” denotes a release gate. Numbers described as targets or defaults are product decisions subject to testing.

## 1. Release contract

| Decision | Release 1 |
|---|---|
| Product | One Miyo Tools site, identity, account, workspace, plan, support channel and privacy policy. No separate link brand, login, subdomain or subscription. |
| Tool directory | Exactly **URL Shortener** and **QR Generator**. Both available on every plan. Navigation, account settings and saved work are supporting functions. |
| Visitors | Explore the tools, prepare a draft, follow short links, scan codes and report abuse. Sign in before creating either output. |
| Members | Create, find, copy, share, manage and remove their own work. Personal workspace created on first login. |
| Operators | Review abuse, disable unsafe links, suspend accounts and issue plan codes through restricted operations. No public admin signup. |
| Hosting | Zero recurring infrastructure spend for a small pilot within free allowances. No paid domain, SMTP, analytics vendor, billing gateway or always-on server required. |
| Expansion | New enterprise tools register in the same directory. No disabled navigation, invented metrics, waitlist cards or placeholder integrations. |

### How the source brief applies

The attached link-platform specification supplies the interaction patterns, emerald identity, safety requirements and long-term backlog. The latest two-tool scope governs navigation and release size. The earlier application’s mandatory login, shared daily quota and admin-issued passes carry forward. The new palette replaces the earlier orange and yellow. The proposed stack replaces the need to host a persistent Python process. This document does not rename or retire the existing deployment.

### Outcomes and measurement

- A new visitor understands both tools from the first screen. In usability testing, at least 4 of 5 first-time participants complete each task unaided within 60 seconds of signing in.
- A recipient can open a valid short link in a private browser without receiving a login prompt. A printed dynamic QR continues working after a destination change.
- Every saved result survives logout, refresh and redeploy. No cross-workspace disclosure or duplicate charge on retry is acceptable.
- Track aggregate successful creations, failed requests by reason and redirect latency for operations. Use test runs and real counts only. No visitor profiles or marketing analytics in release 1.

## 2. Information architecture

| Route | Access | Contents and primary action |
|---|---|---|
| `/` | Public | Wordmark, Tools switcher, Plans, Sign in or Open workspace. Functional two-tab composer, short explanation, plan comparison, FAQ and footer. |
| `/tools/url-shortener` | Public draft | Full link composer with optional title and alias. **Shorten link**. |
| `/tools/qr-generator` | Public draft | Static or dynamic URL, preview area, appearance and export. **Generate QR code**. |
| `/sign-in`, `/auth/callback` | Public | Google sign-in, pending, cancel, retry and safe return to the initiating screen. |
| `/app` | Member | Overview with two tool shortcuts, shared allowance, active link count, saved QR count and five recent items. **Create** offers two choices. |
| `/app/links`, `/app/qr` | Member | Separate saved lists, search, status filter, sorting and pagination. Detail routes append an opaque item ID. |
| `/app/settings` | Member | Profile, theme, plan, expiry, activation, sign out and account deletion. |
| `/plans` | Public | Allowances, reset time, administrator-issued codes and FAQ. Return here after login for activation. |
| `/r/{code}` | Public | Dedicated fast redirect. No app shell, cookies required, analytics script or intermediate marketing screen. |
| `/report`, `/privacy`, `/terms`, `/help` | Public | Report a Miyo URL, understand stored data, acceptable use and get help. |
| `/api/v1/*` | Server | Same-origin management endpoints. No public developer-key product. |

**Public layout** — Header → heading “Shorten a URL or create a QR code” → two text tabs → selected form → result → brief real use case → limits → FAQ → Miyo Holding footer. Default to URL Shortener. A tool selection updates the URL and respects browser Back. Use the same composer on home and tool pages. Skip decorative dashboard mockups. FAQ must cover sign-in, shared IPs, static versus dynamic codes, expiry and deletion.

**Member layout** — Collapsible left navigation with Overview, My links, My QR codes and Settings. Header contains Miyo Tools, tool switcher, Create and profile. Display current plan and remaining allowance together. Deep links restore the selected tool, filters and page. Keep drafts out of URLs. Hide future product categories until usable.

**Example at desktop width**

~~~text
Miyo Tools              Tools ▾                       Create ▾   Profile
────────────────────────────────────────────────────────────────────────
Overview       URL Shortener                            Free · 3 left
My links       Destination URL
My QR codes    [ https://school.example/admissions             ] [Paste]
               [ Title (optional) ]  [ Custom alias (optional) ]
Settings                                               [Shorten link]

               Recent links                                  View all
               Admissions     /r/apply     Active      Copy   More
~~~

The example illustrates hierarchy. First-run screens show an empty state with one creation action.

## 3. Application flows and behavior

### 3.1 Sign in and resume

1. Let visitors type, switch tools and inspect settings. Never send draft destinations to the server on typing. Show “Sign in to create” beside the primary action for signed-out visitors.
2. Validate locally. On creation intent, store only the pending tool, fields, return route and a random request ID in tab-scoped session storage for at most 10 minutes. Explain the Google redirect. Reject external return paths.
3. Complete Supabase OAuth with PKCE and state validation. On first login, transactionally create the personal workspace, owner membership and Free entitlement once. Returning users resume their workspace.
4. Restore the draft and focus **Shorten link** or **Generate QR code**. Require explicit confirmation after authentication. Cancellation, refresh or callback replay never creates or charges. Clear saved drafts on success, timeout or sign-out.
5. If a session expires, retain unsent input for reauthentication. Clear private screen data on sign-out and account change. Offer Google account recovery guidance. No local password form or unsupported email reset flow.

### 3.2 URL Shortener

- **Input** — Required destination, optional plain-text title up to 100 characters, optional custom alias. Trim outer whitespace. Offer HTTPS for a bare domain and show the normalized destination before confirmation. Preserve query order, encoded characters and fragments. Never silently add tracking parameters.
- **Validation** — Absolute HTTP(S) URLs only, maximum 2,048 UTF-8 bytes after normalization. Reject credentials, control characters, ambiguous backslashes, invalid hosts, IP literals, local/reserved names and redirect loops through any managed host. Do not fetch destinations for previews. Show the actual hostname, including ASCII representation for international domains.
- **Code** — Generate seven cryptographically random Base62 characters. Custom aliases accept 3–48 ASCII letters, digits, hyphens and underscores. Codes are case-sensitive. Reserve system words case-insensitively, including api, app, auth, tools, assets, admin, r, report, plans and settings. Enforce database uniqueness across the public namespace. Retry random collisions up to eight times. On custom conflict retain the form and offer a different alias.
- **Success** — Show title, destination, complete short URL and updated count. **Copy** confirms only after clipboard success. **Share** invokes native sharing with copy fallback. **Generate QR code** opens a prefilled draft tied to the saved link. Disclose its separate usage cost before submission.
- **Management** — Search title, code and destination within the workspace. Default newest first, 20 rows per page. Show title, short URL, destination, creation date, status and actions. Sort by date or title. Copy, edit title/destination, share, generate QR, pause, resume, archive, restore and delete. Keep code immutable. Archive only hides the row from the default list. Pausing stops redirects. Confirm deletion with affected QR count and retain a non-reusable code tombstone.
- **Recipient** — An active code returns HTTP 302 with the exact stored Location. GET and HEAD only. Unknown codes return 404. Removed codes return 410. Paused or blocked codes show a neutral unavailable page with Report link and no destination. Database failures return 503 with retry guidance. Never redirect to a request-supplied fallback.

### 3.3 QR Generator

| Choice | Encoded value | Change later | Charge |
|---|---|---|---|
| Static, default | Validated destination itself | A change requires a new code. A downloaded image remains usable independently of Miyo. | One QR creation |
| Dynamic, existing link | Owned active short URL | Edit the linked destination. All its codes follow the change. | One QR creation |
| Dynamic, new link | Newly allocated Miyo short URL | Creates a visible linked record in My links. | Two creations in one transaction. Show the cost first and offer Static if only one use remains. |

1. Select mode, enter a website URL or choose an owned active link. Show encoded hostname and what happens if the link is paused. Registration, maps and payment pages are ordinary web URLs. No payment handling.
2. Provide a live **sample** preview using a fixed demonstration payload until authorization and creation succeed. Label it “Sample preview”. Do not expose a usable destination QR through a free preview endpoint.
3. Default dark modules on white, square modules, four-module clear margin, error correction M. Offer tested foreground presets only. Require at least 4.5:1 foreground/background contrast, no inversion, transparency, logo or cropped quiet zone. The UI accent is unsuitable for modules on white.
4. On success, render the authorized payload locally with a version-pinned QR library. Independently decode the output and compare its bytes to the payload. Disable export on failure, suggest a shorter address and permit free rerender of the saved item. Reject unsupported payload sizes before charging.
5. Provide PNG at minimum 512, 1024 or 2048 pixels using integer module scaling and white padding, plus vector SVG with fixed geometry and no embedded scripts or remote references. Show **Download PNG**, **Download SVG**, **Copy URL** and **Open linked record** when applicable. Store the recipe and library version, not image blobs.
6. My QR codes shows title, type, linked status, date and actions. Reopen, rename, download and delete. Removing a QR record leaves its link intact. Removing the linked URL stops every printed dynamic copy. Static copies cannot be recalled. Warn before destructive actions.

The daily quota governs saved Miyo creations. A public QR standard cannot prevent someone generating an image independently outside the service.

### 3.4 Plans, limits and recovery

| Plan | Allowance shared by the two tools | Term |
|---|---|---|
| Free | 5 successful creations per public IP per UTC day across all free accounts | Ongoing |
| Plus | 50 per account per UTC day across devices | 30 days |
| Pro | 200 per account per UTC day across devices | 30 days |

Show remaining uses, charge for the pending action and next reset at **00:00 UTC** with local equivalent. Explain that a school or office may share an IP. Free usage follows the network. Paid-plan usage follows the account independently. IP changes can affect Free availability. Never represent this as a per-person guarantee.

- Count successful records only. Redirects, scans, failed validation, conflicts, retries with the same key, edits, copies and repeated downloads are free. Deletion does not refund usage. No carryover. At the limit, preserve drafts and show reset time and **View plans**. Existing results stay available.
- Operator provides a secure one-time code outside the app. Member opens Plans → Activate code → confirms plan and exact expiry after success. Reject expired, invalid or used codes without identifying another account. Prevent stacking during an active term without consuming the code. Expiry restores the current network’s Free balance. No automatic payment or renewal.
- Issue random codes with at least 128 bits of entropy via an audited operator command. Store only a digest, plan, issue time, redemption details and optional revocation. Show plaintext once. Lock and redeem atomically. No code values in telemetry, URLs or repository.

## 4. Design system

**Visual direction** — Calm work surfaces, sentence-case labels and one dominant next action. Use an original M mark built from two connected strokes, legible at 20 px, followed by “Miyo Tools”. Use a single-color version at small sizes. Keep the parent signature in the footer. No separate tool logos, competing hero slogans, decorative charts, gradients or animated backgrounds.

| Semantic token | Light | Dark | Rule |
|---|---|---|---|
| Canvas | `#F7F9F8` | `#101820` | Page background |
| Surface | `#FFFFFF` | `#19252D` | Forms, menus, dialogs |
| Primary text | `#101820` | `#F4F8F7` | Headings and body |
| Secondary text | `#52615C` | `#B6C6C1` | Help and timestamps |
| Brand | `#10B981` | `#10B981` | Primary fill with charcoal text |
| Action ink / focus | `#047857` | `#6EE7B7` | Text links, active tabs, focus outline |
| Divider | `#DFE6E3` | `#35454D` | Decorative separators only |
| Control border | `#74847E` | `#879C95` | Field boundaries |
| Danger | `#B42318` | `#FDA29B` | Error icon plus text |
| Warning | `#854D0E` | `#FCD34D` | Quota and expiry warnings |

- **Type** — Self-host Inter variable with system fallback. Hero 48/56 desktop, 36/44 tablet, 30/36 mobile. Page title 32/40 down to 24/32. Section 20/28, body and inputs 16/24, controls and metadata 14/20. Use 400, 500 and 650 weights. Limit prose to 68 characters per line. Allow complete URLs to wrap without changing copied text.
- **Geometry** — 4 px spacing unit. Use 8 between related controls, 16 within groups, 24 between groups and 40–64 between major sections. Fields 48 px high, controls at least 44 × 44 px, 10 px input radius, 16 px card radius, 20–24 px card padding. Thin borders, shadows reserved for floating surfaces. Avoid nested cards.
- **Iconography and motion** — Consistent 18–20 px line icons with text for primary actions. Tooltips and accessible names for icon buttons. Hover and pressed states vary border or surface with a visible focus indicator. Transitions 120–180 ms. Honor reduced motion, forced colors and OS theme. Persist explicit light/dark/system choice locally.
- **Interaction states** — Reserve result space during submission. Disable duplicate submissions and announce progress. Keep errors inline and associate them with fields. After failure focus the first invalid field. Announce success via a polite live region. Clipboard denial reveals selectable text. Offline failures keep the draft, never silently replay writes. Confirmation dialogs trap focus, close on Escape and restore focus.
- **Accessibility** — WCAG 2.2 AA target. Test 4.5:1 normal text, 3:1 large text and active control boundaries, 2 px focus rings with offset, keyboard tab and arrow navigation, labeled dialogs, skip link, screen-reader results and non-color status labels. Explain each QR with its destination and an ordinary usable link. No hover-only controls.

## 5. Responsive rules

Use mobile-first CSS and container queries for the composer. Widths below are CSS pixels. The page must reflow at 320 px and with 200% text scaling. Browser zoom to 400% at 1280 px must preserve all functions.

| Viewport | Grid and gutters | Navigation and workspace | Tool and result layout |
|---|---|---|---|
| 320–479 | 4 columns, 16 px sides, 12 px gap | Compact logo, menu and sign-in. Member navigation in modal drawer. | Single column, full-width primary action, stacked result buttons, QR up to 240 px. Lists become labeled rows. |
| 480–767 | 4 columns, 20 px sides, 16 px gap | Same drawer. Expose Plans if space permits. | Stack composer and preview. Pair short actions when each retains a 44 px target. QR up to 288 px. |
| 768–1023 | 8 columns, 24 px sides, 20 px gap | Public horizontal nav when it fits. Member icon rail 64 px with accessible labels and expandable drawer. | Title and alias may pair. Use compact lists hiding destination behind details. Split preview only when content width permits. |
| 1024–1279 | 12 columns, 32 px sides, 24 px gap | Collapsible 208 px sidebar or 64 px rail. | Show full table if it fits. Composer and result may split 7/5. Keep the form first in DOM order. |
| 1280–1535 | 12 columns, 40 px sides, 24 px gap | 240 px sidebar and full header | Two-column tool layout, preview up to 360 px. Home composer centered, maximum 760 px. |
| 1536+ | Center shell at 1440 px, 48 px inner margins | Fixed-width sidebar, no additional navigation | Cap content at 1200 px. Increase whitespace, keep normal text and controls at standard size. |

**Container overrides** — Collapse a split view below 800 px usable content width. At less than 720 px replace tables with a semantic list. Move secondary actions to a labeled More menu. Keep Copy and status visible. At less than 480 px use full-width sheets for editing. Reserve device safe areas, allow dialog scrolling, and avoid sticky actions hiding fields when the keyboard opens. Landscape below 500 px height removes sticky panels. No page-wide horizontal scroll. Test widths 320, 375, 480, 768, 820, 1024, 1280, 1440 and 1920, both themes, portrait and landscape.

## 6. Architecture and zero-cost deployment

**Recommended pilot stack** — React, TypeScript and Vite on Cloudflare Workers Static Assets, a small TypeScript Worker for server routes, Supabase Auth and PostgreSQL, Tailwind CSS with selected shadcn/ui primitives and Lucide icons. Use a browser QR encoder and a separate decoder. Keep dependencies pinned and check licenses. Existing React experience transfers directly. The static site and a small API avoid a dedicated SSR service, persistent local disk, Redis and Python hosting. Pre-render the public home and tool pages for search and social previews.

~~~text
Browser ── static pages, JS, fonts ─────── Cloudflare static assets
        ├─ sign-in and callback ────────── Worker ── Supabase Auth / Google
        ├─ authenticated /api/v1/* ─────── Worker ── Postgres RPC + RLS
        └─ QR export ───────────────────── local encoder + decoder

Recipient ── GET /r/code ── Worker ── indexed lookup ── 302 Location
Operator ── restricted CLI ── audited database procedures
~~~

### Free-tier operating envelope

| Dependency | Planning envelope from provider documentation | Operational consequence |
|---|---|---|
| Cloudflare Workers Free | 100,000 dynamic requests/day, 10 ms CPU per invocation. Static asset requests free and unlimited under the documented pricing model. | Serve assets directly. Budget redirects, API calls and auth together. Network wait still affects latency. Avoid image generation in the Worker. |
| Supabase Free | 50,000 monthly active users, 500 MB database, 5 GB egress, two active projects. Free projects may pause after one week of inactivity. | Use local dev, one production project and optional staging. Pauses can interrupt redirects. Exclude image storage, monitor egress, test restore. |
| Google OAuth via Supabase | Configure a Google web OAuth client and use basic identity scopes only. No paid SMTP dependency. | Review consent screen and publishing requirements. Users must have Google access for this pilot. |
| Public hostname | Use the assigned stable workers.dev hostname for the pilot. | A short **path** is guaranteed. A free hostname can make the full URL longer than the original. Show actual output. A purchased domain is optional later. |

**Capacity example** — 1,000 creations/day × 3 dynamic calls, 30,000 redirect visits and 5,000 other calls consume about 38,000 Worker requests/day before retries or abuse. At 1 KB per lookup response, 30,000 uncached reads/day would transfer roughly 0.9 GB over 30 days before headers and other traffic. Measure actual database and egress growth weekly. User limits do not cap public visits.

Keep accounts on free plans with paid upgrades disabled. Check usage at 60%, 80% and 95% of each allowance. At 80% reduce dashboard refreshes and restrict nonessential requests. At 95% pause new creations if needed and preserve redirect capacity. A hard cap or pause can still cause outages. Publish no uptime guarantee. Verify host rules for public shorteners, abuse handling and provider limits before sharing printed links. If durable public redirects are business-critical, require a funded continuity plan before launch.

**Official references** — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/), [Supabase pricing](https://supabase.com/pricing), [Google OAuth setup](https://supabase.com/docs/guides/auth/social-login/auth-google), [default SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp), [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security). Recheck current terms at deployment. Default Supabase SMTP restricts recipients and rates, so public email/password, verification and recovery require a separately approved delivery path.

### Application structure

~~~text
miyo-tools/
  apps/
    web/
      src/
        shell/            navigation, layout, routing, error boundaries
        pages/            home, plans, settings, help, legal, saved lists
        tools/
          registry.ts     two enabled tool manifests
          url-shortener/  composer, results, link management
          qr-generator/   editor, encoder, decoder, exports
        shared/           auth state, usage, clipboard, form handling
    worker/
      src/
        index.ts          explicit route dispatch and bindings
        redirect/         isolated public GET and HEAD
        auth/             OAuth, session refresh, logout
        api/              links, qr, workspace, plans, abuse
        security/         validation, trusted IP, throttling, headers
  packages/
    ui/                   accessible primitives, tokens, themes
    contracts/            schemas, errors, plan and tool definitions
  supabase/
    migrations/           schema, indexes, RLS, transactional functions
    tests/                access, ownership and quota tests
  scripts/                operator commands, import and restore checks
  tests/                  browser, accessibility, performance
  docs/                   deployment, support, incident response
  wrangler.jsonc
  .dev.vars.example
  .gitignore
~~~

A tool manifest supplies a stable ID, title, icon, route, lazy-loaded component, permissions, quota policy, saved-record type and enabled flag. Build navigation from this registry. Server authorization and pricing come from the trusted policy layer. Each future tool must include data isolation, mobile layouts, failure states, deletion and tests before enabling it. Keep domain tables separate rather than putting arbitrary tool data in one JSON column.

### Authentication, tenancy and data model

Use an OAuth backend-for-frontend. Exchange the authorization code server-side. Store refresh credentials encrypted server-side and give the browser an opaque random session identifier in a Secure, HttpOnly, SameSite=Lax, host-only cookie. Rotate sessions after login, serialize refresh, revoke on logout and expire inactive sessions after seven days. Verify origin and CSRF token on mutations. Use exact callback allowlists. Use the caller’s verified Supabase JWT for member reads. Never trust a browser-supplied identity, role, plan, IP or usage count.

| Entity | Required fields and constraints |
|---|---|
| Supabase auth.users, profiles | Auth UUID, optional display name, created_at, suspended_at. Auth owns provider identity. |
| workspaces, workspace_members | UUID, name, created_at. Unique workspace/user membership with role. One personal owner per release-1 workspace. |
| private.sessions | Hashed ID, user, encrypted tokens, expiry, refresh version. Never exposed to browser queries. |
| links | UUID, workspace, creator, globally unique case-sensitive code, title, destination, status, archived_at, created_at, updated_at, version. Tombstones retain only necessary reservation data. |
| qr_codes | UUID, workspace, creator, title, mode, static payload **or** linked ID, rendering recipe, version, created_at. Enforce same-workspace foreign key. |
| plans, subscriptions, activation_codes | Versioned plan limits, user, effective and expiry timestamps, unique code digest, issue, redemption and revocation. Prevent overlapping active terms. |
| daily_usage, creation_requests | Unique UTC day + scope + keyed subject digest, count. Unique user + idempotency key, payload hash, record IDs, cost and timestamp. |
| abuse_reports, audit_logs | Report ID, target, reason, case status and dates. Append-only operator ID, action, target and time. Exclude secrets and raw query strings. |

Use PostgreSQL UTC timestamps, migrations and indexed foreign keys. Index links by code, saved records by workspace plus creation time and ID, active subscriptions by user and expiry, reports by state and time. Paginate with a stable cursor. Require row-level security on exposed tables. Owners can read only their own workspace. Deny direct browser inserts and updates that could bypass limits. Keep counters, sessions, codes and role changes private. Use narrow server-only functions with explicit privileges, fixed search paths, parameterized SQL and membership checks. Revoke public execution. Test isolation with two real users. No Supabase secret key in web assets.

### API and transaction contract

All JSON writes require the session and CSRF checks except guarded public reports. Paths below are relative to `/api/v1`. Return stable error codes, field errors, safe messages and request IDs. Redact destinations in logs.

| Method and resource | Behavior |
|---|---|
| GET /me | Identity, workspace, plan, remaining allowance, reset and expiry. Private, no-store. |
| GET /links or /qr | Search, filter, sort, cursor and page size. Only owned records. |
| POST /links | Destination, title, optional alias. Return 201, record, canonical short URL, charge and updated allowance. |
| GET, PATCH, DELETE /links/{id} | Detail, validated edits or tombstone. Use version checks to avoid lost updates. |
| POST /qr | Static destination, owned link ID or explicit new-link request plus appearance. Return 201, authorized payload, recipe, charge and allowance. |
| GET, PATCH, DELETE /qr/{id} | Read, rename or remove saved recipe. Do not allow free payload substitution. |
| POST /plans/redeem | One-time code. Return plan, exact expiry and allowance. |
| POST /reports | Public code, reason and optional short note. Rate limit and return generic 202. |
| POST /logout, DELETE /account | Revoke session or require recent reauthentication and confirmed deletion. |

**Atomic creation** — Worker validates session and request. Derive client IP only from the trusted Cloudflare edge, normalize IPv4-mapped addresses and reject untrusted proxy overrides. Hash the network address using HMAC with a secret and UTC day. Never expose a browser-callable quota function accepting a chosen IP. In one database transaction, verify membership and suspension, resolve entitlement against database time, reserve a unique idempotency key, lock or upsert the daily counter, conditionally debit the required units and insert all output records. Roll everything back on failure. Repeat identical keys return the previous result. Reusing a key for different input returns 409. Keep keys for 24 hours. The client reuses the key after timeout.

Use 401 for sign-in, 403 for suspension, 404 for unavailable private items, 409 for conflict, 422 for field errors, 429 for quota or throttling with distinct reason and retry time, 503 for dependency failure. Render quota messages from server values. Disable creation when quota cannot be verified.

### Redirect performance and safety

- Run the Worker first for `/r/*`, `/api/*` and auth handlers. Exclude them from SPA fallback. Static assets and valid app routes must still work on direct refresh. Unknown app routes display a real 404.
- Parse the code and perform one indexed read returning only current state and destination. Skip session lookup, user quotas, external URL checks, QR rendering and analytics on the redirect path. Use 302 and browser no-store so edits take effect. Start uncached for correctness. Benchmark from target regions before adding an edge cache.
- If caching is needed, keep only active mappings for at most 15 seconds. Define the maximum stale window, test invalidation for edits, suspension and abuse blocks, and disable caching if immediate revocation is required. Never cache private results or dependency failures.
- Target warm public redirect p95 below 300 ms in the primary region at 10 requests/second. Record cold, warm and cross-region results separately over 1,000 controlled requests. Measure time to the 302 without following the destination. Keep any future click processing asynchronous.
- Performance targets at mobile p75 are LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. Keep initial compressed JS under 180 KB, lazy-load QR libraries, reserve image space and cache fingerprinted static assets.

## 7. Safety, privacy and operations

- Apply identical validation at creation and edit. Check a maintained operator blocklist, prevent nested internal redirects, rate-limit writes and review reports. Domain validation cannot guarantee malware safety. Before unrestricted public registration, establish a permitted threat-feed or review process, test takedowns and staff a reporting channel. Never claim live scanning without a connected service.
- Start with 20 writes/minute per account, 5 redemption attempts/15 minutes per account and 5 reports/hour per IP. Apply separate network abuse controls to protect sign-in and prevent report floods. Never count ordinary recipient visits against creation quotas.
- Require HTTPS, restrictive CSP, frame protection, no-referrer policy, MIME protections, same-origin API, escaped text and no untrusted HTML/SVG. Operators use MFA and a dedicated least-privilege path. Audit every suspension, restoration, code issuance and manual override.
- Report flow: select reason → submit → receive reference → operator triage → block or dismiss → record reason and allow appeal. Suspension stops new writes, revokes sessions and places affected links under review. Keep abuse controls separate from billing status.
- Retain no raw visitor IP or scan history in the application. Purge daily usage within 48 hours after its day closes, expired sessions promptly, resolved reports after 90 days and redacted operator logs after 180 days by default. Review provider log retention and local legal requirements. Private URLs may contain credentials in query parameters. Warn users before saving.
- Account deletion lists affected links and printed codes, requires recent login and explicit confirmation, disables redirects immediately, removes personal data and static payloads within 30 days, revokes sessions and retains only necessary code reservations and legally required records. Publish backup retention and a support contact.
- Export encrypted database backups to operator-controlled storage at least daily during the pilot. Document separate identity recovery and test restores monthly. Proposed recovery targets are 24 hours of data loss at most and four hours to restore, subject to provider access. Never commit backups, pass codes or local databases.

## 8. Build, deploy and migrate

### Environment contract

These are proposed configuration names for the new app. Provide placeholder values in the example file. Never prefix credentials with VITE_.

| Scope | Names |
|---|---|
| Public configuration | `PUBLIC_ORIGIN`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPPORT_CONTACT` |
| Worker secrets | `SUPABASE_SECRET_KEY` for isolated privileged operations, `SESSION_ENCRYPTION_KEY`, `QUOTA_HMAC_KEY`, `CSRF_SECRET` |
| Supabase dashboard | Google client ID and secret, site URL and exact callback allowlist |
| Operator or CI only | Migration database connection, scoped deployment token and operator credentials. No runtime access from browser. |

1. Provision Supabase Free near the pilot audience. Create Google OAuth credentials, configure the Supabase provider callback and allow only approved app callback URLs. Verify an external user can sign in. Keep test and production identities separate.
2. Pin Node LTS and the package manager. Supply root scripts for install, local database reset, dev, type checks, tests, build and deployment. Use local Supabase and Wrangler for development. Keep secrets in ignored local files and Cloudflare secret bindings in production.
3. Apply reviewed migrations, RLS and operator functions before enabling writes. Seed plan definitions only. Configure Worker static bindings, route precedence, production origin and error pages. Use one durable production hostname. Never generate public links using a preview deployment or incoming Host header.
4. CI must build from a clean checkout, test database policies, run browser flows and check bundle size and secrets. Deploy a disposable preview against isolated data. Promote only after testing sign-in, link creation, redirect, QR decoding and reporting. Record build ID and previous known-good version.
5. For rollback, stop writes, restore the prior compatible deployment and verify redirects before reopening creation. Use additive migrations first. Avoid dropping columns in the same release that changes reads.

### Transition from the existing FastAPI and SQLite app

- Inventory live hosts, aliases, existing accounts, unexpired plans and distributed QR codes. If the old instance was local-only, opt for a clean pilot or explicit import. Back up and reconcile record counts before cutover.
- Preserve every published hostname and path under operator control. Existing root-level codes need an exact legacy mapping before SPA fallback, including reserved-path collisions. A different hostname cannot rescue already printed URLs without control of the original host. Retain the legacy resolver where necessary.
- Existing mappings have no reliable creator field. Import into a restricted holding workspace. Never infer ownership from a destination or a username. Require verified claims. Existing username/password identities need a controlled Google account linking procedure. Do not import raw passwords, carry over sessions or silently merge users.
- Migrate verified plan expiries and outstanding passes with a one-time reconciliation. Cut over at midnight UTC or explicitly reconcile same-day usage. Previously generated unsaved static QR images continue to work but cannot be reconstructed as personal history.
- Before switching traffic, compare legacy codes, Location headers and query strings, test printed samples, freeze old writes, reconcile the final delta and retain rollback capability.

## 9. Release verification and expansion

| Release gate | Required evidence |
|---|---|
| Identity | Login, cancellation, expired session, logout and second account tested. No cross-tenant read, write or plan escalation through UI, API or direct database access. |
| Shared quota | Two accounts on one IP create three links and two QRs. Sixth creation blocked. Eight concurrent one-unit requests allow exactly five from zero. Two-unit request with one left creates nothing. Midnight, retries and plan expiry tested. |
| Plans | Single-use redemption succeeds once under race conditions. Revoked and reused codes fail. Test both plan limits and 30-day expiry with a controlled clock. |
| Links | Duplicate aliases, reserved names, malformed hosts, Unicode, fragments, edits, pause, archive, deletion, abuse block, cold lookup and provider outage verified. Existing public links work signed out. |
| QR | Independently decode each export size and SVG rasterization. Test real Android and iOS cameras, printed samples and dynamic destination changes. Static payload stays unchanged. |
| UX | Keyboard and screen-reader walkthrough, both themes, responsive matrix, slow connection, offline retry, empty results, denied clipboard and auth return. No dead controls or fabricated data. |
| Operations | Verify free plans, published policies, quota alerts, restricted operator access, backup restore, rollback and latency measurements. Document limits actually observed. |

**Build sequence** — (1) tokens, shell, registry and hosting proof, (2) authentication, tenancy and quota transactions, (3) short links and public redirects, (4) QR rendering and saved lists, (5) activation, abuse and privacy workflows, (6) migration rehearsal and limited pilot. Do not send irreversible printed material until the hostname and continuity plan are approved.

### Future backlog from the source brief

Keep these capabilities outside release 1. Each needs its own security, cost, accessibility and acceptance review.

| Area | Future requirements and dependencies |
|---|---|
| Link management | Password gates, scheduled activation, expiry, click caps, duplicate, folders, tags, bulk operations and CSV import. Add abuse and concurrency tests before enabling. |
| QR studio | Phone, WhatsApp, email, Wi-Fi, vCard, social, maps, forms and payment templates. Add logos, dot and corner styles, frames, CTA text and print PDF only after scan validation. Keep sensitive payloads local where possible. |
| Analytics | Real asynchronous click events, separately attributable dynamic QR visits, estimated unique visitors, bot filtering, device, OS, browser, location, source, peak hours, comparisons, maps, charts, feed and CSV. A QR image download is not a scan. Direct static scans are unobservable. |
| Campaigns and smart links | Channel groups, UTM builder, reports, date filters, configured conversion events, country/device/language/time routing, weighted experiments and safe fallback. |
| Brand presence | Verified DNS ownership, HTTPS status, default custom domains, domain analytics and hosted bio pages with themes, contact buttons, social links, video, reorder and mobile preview. |
| Enterprise workspace | Organization invites, Owner, Administrator, Editor, Analyst and Viewer permission matrix. Add verified email, recovery, MFA and SSO as service capacity permits. Expand operator tools into a separate secured administration surface. |
| Commercial plans | Assess Starter, Business and Enterprise with grandfathering for existing passes. Support NPR pricing and approved eSewa, Khalti or Fonepay integrations, receipts, audited manual reconciliation and revenue reporting only after merchant approval. |
| Developers and AI | Scoped revocable API keys, docs, quotas, signed webhooks and usage statistics. Optional Miyo AI suggestions for aliases, titles, campaigns, captions, SMS, QR design and anomalies. Base insights on real authorized data only. |

**Definition of done** — A user can sign in once, create and retrieve both outputs, understand remaining usage, activate a pass and manage saved work on phone or desktop. A recipient can follow a public link without authentication. Operators can revoke malicious links, recover the database and explain the pilot’s running costs. The home page still presents exactly two tools.
