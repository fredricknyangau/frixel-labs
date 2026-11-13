import { afterEach, describe, expect, it, vi } from 'vitest';
import { GmailProvider } from './gmail.provider.js';
import { TelegramBotProvider } from './telegram.provider.js';

const creds = { sender: 'frixel@example.com', clientId: 'cid', clientSecret: 'csecret', refreshToken: 'rtoken' };
const message = { to: 'amina@example.com', subject: 'Hi', text: 'Plain', html: '<p>Hi</p>', fromName: 'Frixel Academy' };
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const token = () => json(200, { access_token: 'ACCESS', expires_in: 3600 });

/** A fetch stub that answers the token call first, then the given responses in order. */
function stub(...responses: Response[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const queue = [...responses];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return queue.shift() ?? json(500, {});
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

afterEach(() => vi.restoreAllMocks());

describe('GmailProvider', () => {
  it('2xx is sent: exchanges the refresh token, then posts {raw} with a bearer token', async () => {
    const s = stub(token(), json(200, { id: 'm1' }));
    expect(await new GmailProvider(creds, s.fn).send(message)).toEqual({ ok: true });
    expect(s.calls[0]!.url).toBe('https://oauth2.googleapis.com/token');
    expect(String(s.calls[0]!.init.body)).toContain('grant_type=refresh_token');
    expect(s.calls[1]!.url).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    expect((s.calls[1]!.init.headers as Record<string, string>).Authorization).toBe('Bearer ACCESS');
    expect(Object.keys(JSON.parse(String(s.calls[1]!.init.body)))).toEqual(['raw']);
  });

  it('caches the access token until 60 s before it expires', async () => {
    let now = 1_000_000;
    const s = stub(token(), json(200, {}), json(200, {}), token(), json(200, {}));
    const gmail = new GmailProvider(creds, s.fn, () => now);
    await gmail.send(message);
    await gmail.send(message); // cached: one token call so far
    expect(s.calls.filter((c) => c.url.includes('oauth2')).length).toBe(1);
    now += 3600 * 1000 - 59_000; // inside the 60 s margin: refresh again
    await gmail.send(message);
    expect(s.calls.filter((c) => c.url.includes('oauth2')).length).toBe(2);
  });

  it.each([
    [401, true, 'gmail_auth_failed'],
    [429, true, 'gmail_http_429'],
    [500, true, 'gmail_http_500'],
    [503, true, 'gmail_http_503'],
    [400, false, 'gmail_http_400'],
    [403, false, 'gmail_http_403'],
    [404, false, 'gmail_http_404'],
  ])('send answered %i: retryable=%s, code %s', async (status, retryable, code) => {
    const s = stub(token(), json(status, {}));
    expect(await new GmailProvider(creds, s.fn).send(message)).toMatchObject({ ok: false, retryable, code });
  });

  it('401 drops the cached token and logs gmail_auth_failed without any token', async () => {
    const errors: string[] = [];
    const s = stub(token(), json(401, { error: { message: 'secret detail ACCESS' } }), token(), json(200, {}));
    const gmail = new GmailProvider(creds, s.fn);
    vi.spyOn((gmail as unknown as { logger: { error: (m: string) => void } }).logger, 'error').mockImplementation((m: string) => void errors.push(m));
    await gmail.send(message);
    expect(errors).toEqual(['gmail_auth_failed']);
    await gmail.send(message); // fetches a fresh token
    expect(s.calls.filter((c) => c.url.includes('oauth2')).length).toBe(2);
  });

  it('429 honours Retry-After; a quota 403 is retryable', async () => {
    expect(await new GmailProvider(creds, stub(token(), json(429, {}, { 'retry-after': '120' })).fn).send(message)).toMatchObject({ retryAfterMs: 120_000 });
    const quota = { error: { errors: [{ reason: 'rateLimitExceeded' }] } };
    expect(await new GmailProvider(creds, stub(token(), json(403, quota)).fn).send(message)).toMatchObject({ retryable: true, code: 'gmail_http_403:rateLimitExceeded' });
  });

  it('a revoked refresh token (400 from the token endpoint) is retryable gmail_auth_failed', async () => {
    const gmail = new GmailProvider(creds, stub(json(400, { error: 'invalid_grant' })).fn);
    vi.spyOn((gmail as unknown as { logger: { error: () => void } }).logger, 'error').mockImplementation(() => undefined);
    expect(await gmail.send(message)).toEqual({ ok: false, retryable: true, code: 'gmail_auth_failed' });
  });

  it('a network error or timeout is retryable', async () => {
    const fn = vi.fn(async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    expect(await new GmailProvider(creds, fn).send(message)).toEqual({ ok: false, retryable: true, code: 'gmail_network' });
  });

  it('an invalid message (header injection) is dead without calling the network', async () => {
    const s = stub();
    expect(await new GmailProvider(creds, s.fn).send({ ...message, to: 'a@example.com\r\nBcc: e@example.com' })).toEqual({ ok: false, retryable: false, code: 'invalid_message' });
    expect(s.calls).toHaveLength(0);
  });

  it('never puts a secret, an address or a body in the result', async () => {
    const s = stub(token(), json(500, { error: { message: 'amina@example.com ACCESS rtoken' } }));
    const result = JSON.stringify(await new GmailProvider(creds, s.fn).send(message));
    for (const secret of ['amina@example.com', 'ACCESS', 'rtoken', 'csecret']) expect(result).not.toContain(secret);
  });
});

describe('TelegramBotProvider', () => {
  const tg = (fn: typeof fetch) => new TelegramBotProvider('BOT:TOKEN', '12345', fn);

  it('2xx is sent: HTML parse mode, chat id, no web preview', async () => {
    const s = stub(json(200, { ok: true }));
    expect(await tg(s.fn).send({ text: '<b>hi</b>' })).toEqual({ ok: true });
    expect(s.calls[0]!.url).toBe('https://api.telegram.org/botBOT:TOKEN/sendMessage');
    expect(JSON.parse(String(s.calls[0]!.init.body))).toEqual({ chat_id: '12345', text: '<b>hi</b>', parse_mode: 'HTML', disable_web_page_preview: true });
  });

  it('429 is retried and honours retry_after', async () => {
    expect(await tg(stub(json(429, { parameters: { retry_after: 7 } })).fn).send({ text: 'x' })).toEqual({ ok: false, retryable: true, code: 'telegram_http_429', retryAfterMs: 7000 });
  });

  it.each([[500, true], [502, true], [400, false], [401, false], [403, false]])('status %i: retryable=%s', async (status, retryable) => {
    expect(await tg(stub(json(status, {})).fn).send({ text: 'x' })).toMatchObject({ ok: false, retryable, code: `telegram_http_${status}` });
  });

  it('a network error is retryable and the result never contains the bot token', async () => {
    const fn = vi.fn(async () => {
      throw new TypeError('fetch failed for https://api.telegram.org/botBOT:TOKEN/sendMessage');
    }) as unknown as typeof fetch;
    const result = await tg(fn).send({ text: 'x' });
    expect(result).toEqual({ ok: false, retryable: true, code: 'telegram_network' });
    expect(JSON.stringify(result)).not.toContain('BOT:TOKEN');
  });
});
