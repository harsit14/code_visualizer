# Isolated runner

Status: opt-in, 23 September 2026; account sections removed 29 December 2026 with
the accounts themselves. A separate-origin runner is implemented behind
`VITE_RUNNER_URL`; unconfigured builds run code in workers on the app's own origin.
Production isolation is not certified by local verification.

The app has no accounts or server data to protect, so the runner's remaining
purpose is to keep executed code away from what the app stores in the browser:
drafts, history and workspaces. That matters mostly for code someone else wrote,
such as a shared link, because it runs with access to the app's origin.

## Implemented prerequisite: runtime recovery

The transport now has explicit Stop and Retry runtime actions. Python startup has a 45-second deadline, separate from the execution deadline (15 seconds for runs and case requests; 30 seconds for complexity). Warm requests receive a deadline immediately, even if the worker never emits a running status. Timeout attempts a shared-buffer interrupt when available and terminates after a 1.5-second grace period; explicit Stop always terminates immediately. Responses after a timeout remain timeout failures, including an interrupted response during that grace period.

Stop preserves source, case inputs, completed case verdicts and any existing replay, but discards unfinished execution. A stopped batch does not start its next case. Python's interpreter state is recreated on the next run. JavaScript/TypeScript workers receive an AbortSignal and are terminated on Stop. Retry runtime reloads Python and analyzes the current source; it does not execute the program. Failed prewarming is reported rather than leaving an unhandled rejection or an indefinitely busy interface. Old worker callbacks cannot update a replacement worker's session, and disposal rejects pending promises.

These are lifecycle guarantees, not isolation from malicious user code. An untrusted worker remains capable of sending dishonest but well-formed data. Trace payloads must never authorize host actions.

Validation: `npm run ci` passes typecheck, lint, 218 frontend/server tests, build
and static packaging smoke. Local browser checks stopped a sleeping Python
program and an infinite JavaScript loop, retained their source, then successfully
ran fresh Python and JS programs. Startup failure, explicit retry, stopped batches,
late callbacks, shared-buffer fallback and disposal are covered by automated tests;
real network outages and the production browser matrix remain staging checks.

## Implemented opt-in runner

The app now embeds `/runner.html` on the configured separate origin using a hidden
iframe sandboxed with `allow-scripts allow-same-origin`. The bootstrap has a
build-time exact app-origin allowlist, checks the parent window, accepts one
initialization and owns the execution worker. Each frame gets a fresh nonce and
MessageChannel. Subsequent envelopes are JSON text with protocol version 1;
requests carry a strictly increasing sequence and Python request IDs. Closing a
transport removes its iframe, closes ports and requests worker termination.

Shared validators enforce bounded source/options, known status enums, analysis,
complexity and complete trace schemas. JSON envelopes are capped at 20 × 1024 ×
1024 characters, not network bytes; code is capped at 200,000 characters. A
configured runner has a 15-second connection deadline and never falls back to
same-origin execution. Existing startup/run watchdogs remain active. SharedArrayBuffer
is deliberately disabled across this bridge; cancellation uses worker termination.

The standalone runner Worker serves only GET/HEAD for `/runner.html` and `/assets/*`,
strips Cookie/Authorization before static lookup and Set-Cookie from responses,
rejects redirects, and has no app bindings or API routes. Its actual worker
script responses restrict connections to the runner origin and deny nested workers.

Local checks passed for cold Python startup and a Two Sum trace, JS execution
reporting the runner origin, stopping an infinite JS loop and executing again,
and rejecting a malformed worker result without replacing the UI with a trace.
Header unit tests verify the delivered CSP. The full hostile-code matrix below,
Firefox and Safari remain staging requirements. Well-formed dishonest traces and
resource exhaustion are not solved by schema validation or origin separation.

See [deployment instructions](deployment.md#separate-origin-runner-opt-in) for both
builds and the explicit build/runtime origin settings. `npm run ci` also builds and checks
the runner with a deliberately invalid test-only app origin; rebuild for the real
origin before deployment. Current full CI passes typecheck, lint, 236 tests in 42
files, the app build/smoke and the separate runner build/smoke.

## Execution boundary

Use an independently deployed, credential-free runner origin, preferably on a separate registrable domain. Never put other routes on the runner deployment, and never send browser storage into its messages.

The app embeds a small runner bootstrap document. That document creates the Python or JS worker on the runner's own origin. This avoids assuming that a cross-origin Worker URL can replace the existing local constructor without changes. Keep the iframe sandbox limited to the capabilities required for script/worker execution; no forms, popups, top navigation or downloads. The runner should have no reusable service worker registration. Source code stays in an in-memory message payload rather than URLs, request logs or persistent runner storage.

The bootstrap accepts a single initialization handshake only from the configured app origin and expected parent window. Use a fresh nonce and transferred MessageChannel per frame generation. All subsequent messages travel through that channel. Destroy the frame, ports and workers on Stop, timeout, reload or navigation; revoke the old generation. IDs and nonces correlate requests, but do not make worker-provided state trustworthy.

Protocol contract (implemented using a fresh channel/nonce for each generation):

| Envelope      | Required fields                                                            | Permitted effect in host               |
| ------------- | -------------------------------------------------------------------------- | -------------------------------------- |
| Initialize    | version, nonce, language; browser-provided exact origin and parent         | Establish one channel                  |
| Submit        | version, nonce, sequence, bounded payload; Python request ID and operation | Submit one operation                   |
| Ready/failure | version, nonce, type; bounded failure message                              | Connect or fail visibly                |
| Status/result | version, nonce, validated operation-specific payload                       | Update progress or display trace/error |
| Dispose       | version, nonce, type                                                       | Terminate the channel's execution      |

Validate envelope version, direction, operation, generation, IDs, field types, aggregate size, nesting, array counts and allowed enums before any UI update. Reuse the import schema's encoded-value validation in an engine-neutral module; also define analysis and complexity validators. Unsupported protocol versions fail visibly. No incoming message can invoke fetch, clipboard, storage, navigation or downloads on the app's behalf. Export remains an explicit host UI action on validated data.

### Headers and network policy

Deliver CSP on both the runner document and the worker script responses. Worker CSP is not generally inherited from its creating document; MDN specifically requires the policy on the worker-script response. [MDN worker CSP](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy).

Split bootstrap and execution policies. Python needs its self-hosted Pyodide/WASM/package assets; JS needs the current evaluator until the AST migration. Permit only measured requirements. Deny nested workers, service workers, unneeded imports, forms and frames from the execution context. Test requests to the app origin, redirects, WebSockets and further execution contexts rather than treating a document header or deleting `fetch` as sufficient. The app's CSP should permit the runner only where needed and remove evaluator permissions from the app deployment once migration permits it.

Verify actual response headers on both deployed origins. Preserve termination when cross-origin isolation prevents SharedArrayBuffer; it must not be required for Stop.

### Isolation acceptance matrix

Both JS and Python-through-JS-interop probes must fail to read or change the app's history and workspaces, access app local storage, reach parent DOM or navigate the app. Include nested workers, blob scripts, redirects, malformed/oversized messages, duplicate IDs, forged status/results and messages from old generations. Benign programs must still complete a cold Python boot, stepping, case batches, export/import, Stop and recovery. Run in Chromium, Firefox and Safari against staging's actual delivered headers, with and without SharedArrayBuffer. Do not enable the isolated runner in production until these checks pass.

## Delivery and rollback

1. **Completed:** lifecycle recovery with unit tests and local browser verification.
2. **Implemented locally:** shared protocol validators, a separate runner build/deployment and iframe bridge behind an explicit origin. Broken configured runners fail closed.
3. **Not done:** adversarial staging probes and the browser acceptance matrix. Complete them before switching production execution.

Roll back runner versions without enabling a silent same-origin fallback; disable execution visibly if required.
