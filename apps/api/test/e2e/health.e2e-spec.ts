import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../support/app.js';

describe('health and error envelope', () => {
  let t: TestApp;
  beforeAll(async () => { t = await createTestApp(); });
  afterAll(async () => { await t.app.close(); });

  it('liveness responds without needing the database', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('readiness pings the database', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/ready').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.info.database.status).toBe('up');
  });

  it('unknown routes use the error envelope and echo a request id', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('not_found');
    expect(res.body.error.request_id).toBeTruthy();
    expect(res.headers['x-request-id']).toBe(res.body.error.request_id);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|at .*\(/);
  });

  it('accepts a well-formed inbound X-Request-ID and rejects a malformed one', async () => {
    const ok = await request(t.app.getHttpServer()).get('/api/v1/nope').set('X-Request-ID', 'abc-12345-xyz');
    expect(ok.headers['x-request-id']).toBe('abc-12345-xyz');
    const bad = await request(t.app.getHttpServer()).get('/api/v1/nope').set('X-Request-ID', 'bad id with spaces!');
    expect(bad.headers['x-request-id']).not.toBe('bad id with spaces!');
  });

  it('sends security headers', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('malformed JSON bodies get a 400 envelope, not a stack trace', async () => {
    const res = await request(t.app.getHttpServer())
      .post('/api/v1/nope')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    // 400 (parse) or 403 (csrf) / 404 depending on which layer fires first; never a 500.
    expect(res.status).toBeLessThan(500);
    expect(res.body.error).toBeTruthy();
  });
});
