/**
 * Serves the built app with its security headers. There is no API: the app runs
 * entirely in the browser and keeps its data there.
 */
import { runnerUrl } from './runner/protocol';
import type { AssetBinding } from './runner/worker';

type WorkerEnv = { ASSETS?: AssetBinding; RUNNER_URL?: string };

const STATIC_SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
};

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    // Browsers still running a cached older version call the retired account, sync and
    // AI routes. Refuse them here, or the SPA fallback would answer with the app shell.
    if (new URL(request.url).pathname.startsWith('/api/')) {
      return Response.json(
        { error: 'Accounts, sync and AI explanations were removed. Reload to update the app.' },
        { headers: { 'Cache-Control': 'no-store' }, status: 404 },
      );
    }

    if (!env.ASSETS) {
      return new Response('Static assets are not configured.', { status: 503 });
    }
    return withStaticSecurityHeaders(await env.ASSETS.fetch(request), env.RUNNER_URL);
  },
};

function withStaticSecurityHeaders(response: Response, configuredRunner?: string): Response {
  const secured = new Response(response.body, response);
  Object.entries(STATIC_SECURITY_HEADERS).forEach(([header, value]) => {
    secured.headers.set(header, value);
  });
  if (configuredRunner) {
    try {
      secured.headers.set(
        'Content-Security-Policy',
        STATIC_SECURITY_HEADERS['Content-Security-Policy'] +
          `; frame-src ${runnerUrl(configuredRunner).origin}`,
      );
    } catch {
      return new Response('Invalid runner configuration.', { status: 503 });
    }
  }
  return secured;
}
