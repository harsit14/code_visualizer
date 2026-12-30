import { describe, expect, it, vi } from 'vitest';
import worker from './worker';

describe('worker', () => {
  it('refuses the retired API routes instead of answering with the app shell', async () => {
    const assetsFetch = vi.fn(async () => new Response('asset'));
    for (const [method, path] of [
      ['GET', '/api/me'],
      ['POST', '/api/history'],
      ['POST', '/api/explain-step'],
    ]) {
      const response = await worker.fetch(
        new Request(`https://example.com${path}`, { method, headers: { Cookie: 'cv_session=x' } }),
        { ASSETS: { fetch: assetsFetch } },
      );
      expect(response.status).toBe(404);
      expect(response.headers.get('Content-Type')).toContain('application/json');
      expect(await response.json()).toEqual({ error: expect.stringContaining('were removed') });
    }
    expect(assetsFetch).not.toHaveBeenCalled();
  });

  it('serves everything else from static assets with security headers', async () => {
    const assetsFetch = vi.fn(async () => new Response('asset'));
    const response = await worker.fetch(new Request('https://example.com/'), {
      ASSETS: { fetch: assetsFetch },
    });

    expect(await response.text()).toBe('asset');
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'self'");
    expect(response.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(assetsFetch).toHaveBeenCalledTimes(1);
  });
});
