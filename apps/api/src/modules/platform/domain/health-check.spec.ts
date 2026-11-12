import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkHealth } from './health-check.js';

let server: Server;
let base: string;
beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === '/ok') return void res.writeHead(200).end('{"status":"ok","secret":"must-not-leak"}');
    if (req.url === '/fail') return void res.writeHead(503).end('boom');
    if (req.url === '/redirect') return void res.writeHead(302, { location: '/ok' }).end();
    if (req.url === '/hang') return; // never answers
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

describe('checkHealth', () => {
  it('up on 2xx, and never exposes the body', async () => {
    const r = await checkHealth(`${base}/ok`);
    expect(r).toMatchObject({ state: 'up', httpStatus: 200, reason: null });
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
    expect(JSON.stringify(r)).not.toContain('must-not-leak');
  });
  it('down on non-2xx, with the status as the reason', async () => {
    expect(await checkHealth(`${base}/fail`)).toMatchObject({ state: 'down', httpStatus: 503, reason: 'HTTP 503' });
  });
  it('does not follow redirects (reported as down)', async () => {
    expect(await checkHealth(`${base}/redirect`)).toMatchObject({ state: 'down', httpStatus: 302 });
  });
  it('times out instead of hanging', async () => {
    const started = Date.now();
    expect(await checkHealth(`${base}/hang`, 300)).toMatchObject({ state: 'down', reason: 'timed out' });
    expect(Date.now() - started).toBeLessThan(2000);
  });
  it('down (generic reason) when nothing listens', async () => {
    expect(await checkHealth('http://127.0.0.1:1/', 500)).toMatchObject({ state: 'down', reason: 'unreachable' });
  });
  it('not configured for missing, malformed or non-http URLs', async () => {
    for (const url of [undefined, '', 'not a url', 'file:///etc/passwd', 'ftp://example.com/x']) {
      expect((await checkHealth(url)).state, String(url)).toBe('not_configured');
    }
  });
});
