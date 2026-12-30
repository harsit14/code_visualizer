# Deployment

This app is a static site served by Cloudflare Workers with Static Assets. It has
no backend: no database, accounts, AI service, secrets or environment variables are
needed. Users' code, history and workspaces stay in their own browser.

## GitHub

1. Create a GitHub repository.
2. Push this project to the `main` branch.
3. Confirm the GitHub Actions CI workflow passes.

CI runs:

```bash
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm run smoke
```

## Cloudflare Workers

Use these settings for the Git-connected Worker:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Version command: `npx wrangler versions upload`
- Root directory: `/`
- Production branch: `main`
- Node.js version: `22`

The checked-in `wrangler.jsonc` configures:

- `main`: `src/worker.ts`
- Static assets directory: `dist`
- Assets binding: `ASSETS`
- SPA fallback: `not_found_handling = "single-page-application"`
- API routing: `run_worker_first = ["/api/*"]`

The Worker answers `/api/*` with a 404. Older versions had account, sync and AI
routes there, and a browser still running a cached copy may call them; without
`run_worker_first` it would get the app shell instead of an error.

### Leftovers from older deployments

Versions before December 2026 used Supabase and DeepSeek. The current Worker reads
none of their settings, so these can be deleted from the Worker's **Settings →
Variables and Secrets** whenever convenient: `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SCHEMA`,
`DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL`, `PASSWORD_PEPPER`, `ANON_USAGE_SALT`,
`ADMIN_USER_IDS`, `ADMIN_EMAILS`, `MANAGED_AUTH_ENABLED`, `AUTH_RATE_LIMIT_MODE`,
any `STRIPE_*` and any `*_DAILY_EXPLAIN_LIMIT` or `EXPLAIN_GLOBAL_DAILY_LIMIT`.
Keep `RUNNER_URL` if the [separate-origin runner](#separate-origin-runner-opt-in)
is in use. The SQL migrations remain in the Git history before that change.

The landing page lives at `/`. The dashboard lives at `/app`. Shared trace links
with `#cv=` and iframe embeds open the dashboard directly.

For local testing through Cloudflare's runtime:

```bash
npm run build
npx wrangler dev
```

Any static host can serve `dist` as well; see [GitHub Pages](github-pages.md).

## Required Headers

`public/_headers` is copied into `dist/_headers` during build. It enables
cross-origin isolation so Pyodide can use `SharedArrayBuffer` interrupts, and it
sets the static asset security headers:

```text
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
```

Do not remove these headers unless the timeout strategy is changed to worker
termination only.

`frame-ancestors` is intentionally not set while iframe embeds are a product
feature. If you want to disable external embedding before launch, add
`frame-ancestors 'self'` to the CSP and remove the public embed affordance.

## Production Smoke Test

After `npm run build`, run:

```bash
npm run smoke
```

The smoke check verifies:

- `dist/index.html` exists.
- Social image metadata uses absolute URLs.
- `dist/_headers` contains the required cross-origin isolation headers.
- Pyodide runtime assets are directly available under `dist/assets/pyodide/`.
- Pyodide assets are not accidentally nested under `node_modules`.
- Built HTML/CSS/JS do not reference Google Fonts endpoints blocked by the
  production CSP.
- `manifest.webmanifest`, its icons and `sw.js` exist under the base path, `sw.js`
  is a classic script with an injected precache list, and that list names only
  files in `dist` (never Pyodide, source maps or `/api/*`).

## Offline Shell And Service Worker

Production builds are installable (`manifest.webmanifest`, icons in
`public/icons/`) and register `sw.js`, scoped to the base path, after the page
loads. The landing page skips registration on data saver or 2G until the
dashboard is opened. Development, iframes and embeds never register, and the
isolated runner build has no service worker (`npm run check:runner` checks).

Caching:

- `offlineShellPlugin` (`src/offline/`) writes `sw.js` with this build's
  precache list: `index.html`, every script and stylesheet (so the dashboard,
  workers and lessons load offline), Latin font subsets, the manifest and icons.
  Its cache is `codeviz-shell-<hash of those files>`, so each deploy gets a new one.
- The Pyodide runtime is cached on first use in `codeviz-pyodide-<version>`. It
  survives app deploys and is replaced when the Pyodide version changes.
- When a new worker activates it deletes every other `codeviz-*` cache.
- `/api/*`, other origins, non-GET, credentialed, `Range`, `no-store` and
  `private` requests are never cached. Navigations go to the network first;
  offline, app routes get the cached shell.

Updates: a new deploy's worker installs in the background and waits. The page
shows "Update available — reload"; Reload activates it and refreshes, and Later
keeps the current version until every tab of the app has closed. Workspaces and
drafts live in browser storage, not in these caches, so updates and cache cleanup
do not touch them.

Disable it with `VITE_SERVICE_WORKER=false npm run build`. That build ships an
`sw.js` which deletes the `codeviz-*` caches and unregisters itself, and the page
unregisters any existing worker. Do not just delete `sw.js`: browsers keep an
installed worker when its script returns 404.

To check a build locally, run `npm run build && npm run preview`, open
`http://localhost:4173/app`, run a Python example, then go offline in DevTools
(Application → Service workers) and reload.

## Manual Smoke Test

After deployment:

1. Open the Cloudflare Workers URL.
2. Open `/api/anything`; confirm it returns a JSON error, not the app shell.
3. Run `Loop accumulator`; confirm stdout shows `10` at the final step.
4. Run `Two Sum — LeetCode function`; confirm inputs are generated and the return
   value shows two indices.
5. Run `Reverse Linked List`; confirm chains render with pointer markers.
6. Click `Share`; reload the copied link and confirm the code is restored.
7. Click `Export`; confirm a JSON trace downloads, then `Import` it back.
8. Run `while True: pass`; confirm the run truncates with a step-limit note.
9. Reload `/app` and open **History**; confirm the earlier runs are listed.

## Separate-origin runner (opt-in)

The app keeps its existing worker behavior unless `VITE_RUNNER_URL` is set at
build time. To stage isolation, use a dedicated credential-free origin, preferably
on a different registrable domain. Do not share bindings, secrets, API routes,
cookies or other applications with this deployment. Only source and execution
options cross the bridge.

Configure these public values explicitly (example domains are placeholders):

| Deployment            | Setting                  | Example                                     |
| --------------------- | ------------------------ | ------------------------------------------- |
| Runner build          | `VITE_RUNNER_APP_ORIGIN` | `https://visualizer.example`                |
| Runner Worker runtime | `RUNNER_APP_ORIGIN`      | `https://visualizer.example`                |
| App build             | `VITE_RUNNER_URL`        | `https://execution.example.net/runner.html` |
| App Worker runtime    | `RUNNER_URL`             | `https://execution.example.net/runner.html` |

The two runner allowlists must agree. Origins include the scheme and optional
port, with no path. Runner URLs must end in `/runner.html`, with no query,
fragment or credentials. HTTPS is required except on loopback hosts. The app
rejects a runner on its own origin.

Build the runner separately:

```bash
VITE_RUNNER_APP_ORIGIN=https://visualizer.example npm run build:runner
```

Use `wrangler.runner.jsonc` for the dedicated Cloudflare Worker, with the runtime
variable above. Its assets are `dist-runner`, with no SPA fallback, and
`run_worker_first: true` is required for every asset response. The handler applies
CSP to both the document and worker scripts, denies `/api/*`, strips credentials
at static lookup and refuses asset redirects. Do not bypass this handler by
publishing the runner folder on a generic static server without equivalent headers.
Do not attach secrets to this Worker.

Build the app with its runner URL:

```bash
VITE_RUNNER_URL=https://execution.example.net/runner.html npm run build
```

This adds the exact runner origin to `frame-src` in generated `dist/_headers`.
Set the app Worker’s `RUNNER_URL` as well for its fallback response policy. Keep
COEP on the runner and app; the runner’s document allows cross-origin embedding,
while execution assets remain same-origin. The iframe allows scripts and its own
origin, but no popups, navigation, forms or downloads. This mode intentionally
uses termination instead of SharedArrayBuffer interruption.

A broken configured runner produces a visible failure, with a 15-second connection
deadline; it never silently runs code back on the app origin. Stop closes the
transport and the next run creates a new session. Missing configuration still
selects the original compatibility mode, so verify build values before rollout.

### Local two-origin preview

Build both outputs, then start each preview in a separate terminal:

```bash
VITE_RUNNER_APP_ORIGIN=http://127.0.0.1:4173 npm run build:runner
VITE_RUNNER_URL=http://127.0.0.1:4174/runner.html npm run build
# Terminal 1
VITE_RUNNER_APP_ORIGIN=http://127.0.0.1:4173 npm run preview:runner
# Terminal 2
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://127.0.0.1:4173/app`. Runner preview serves the same CSP rules, but
this does not exercise Cloudflare routing.
`npm run ci` includes `check:runner`, which replaces `dist-runner` with a build
allowlisting `https://app.example.invalid`. That artifact is only for checks;
rebuild with the real app origin before any preview or deployment.

Before production enablement, complete the hostile-code and browser matrix in
[ISOLATED-RUNNER.md](ISOLATED-RUNNER.md). Current validation
covers local Chromium workflows and unit tests, not the deployed isolation boundary.
Schema-valid output can still be dishonest, and termination does not provide a
hard browser memory quota. The runner permits access to its own static assets for
Pyodide; it is not a no-network interpreter.
