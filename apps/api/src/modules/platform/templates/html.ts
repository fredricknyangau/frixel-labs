/** Escaping and link safety shared by every template (ADR-0023). Plain TypeScript. */
export class TemplateError extends Error {}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

const isLocalHost = (host: string) => host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost');

/**
 * Links in emails must be https. The one exception is a localhost origin, so development and tests (which run on
 * http://localhost) can render a link; production origins are never http. Returns the normalised URL.
 */
export function safeLink(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new TemplateError('link is not a URL');
  }
  if (url.username || url.password) throw new TemplateError('link carries credentials');
  if (url.protocol === 'https:' || (url.protocol === 'http:' && isLocalHost(url.hostname))) return url.toString();
  throw new TemplateError('link must be https');
}

export function firstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return [...first].slice(0, 40).join('');
}

/** "20 November 2026, 14:30 EAT" in Nairobi time. */
export function formatNairobi(at: Date): string {
  const text = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
  return `${text.replace(' at ', ', ')} EAT`;
}
