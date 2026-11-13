/**
 * The one Frixel Labs email layout (ADR-0023). Every message kind renders through `renderEmail`; no kind builds
 * its own HTML. A black header with the lime accent, a white body (readable in email clients), Inter with an Arial
 * fallback. Every value is HTML-escaped and every link goes through `safeLink`. Plain TypeScript.
 */
import { escapeHtml, safeLink } from './html.js';

export type Brand = 'labs' | 'academy';

export const BRANDS: Record<Brand, { fromName: string; wordmark: string; privacyPath: string }> = {
  labs: { fromName: 'Frixel Labs', wordmark: 'Frixel Labs', privacyPath: '/privacy' },
  academy: { fromName: 'Frixel Academy', wordmark: 'Frixel Academy', privacyPath: '/academy/privacy' },
};

export interface EmailContent {
  brand: Brand;
  /** Origin used for the privacy link in the footer. */
  siteUrl: string;
  subject: string;
  heading: string;
  paragraphs: readonly string[];
  /** Label / value rows shown under the paragraphs (for example "Expires"). */
  details?: readonly (readonly [label: string, value: string])[];
  action?: { label: string; url: string };
  /** One line saying why they got this, e.g. "You received this because you asked to join Frixel Academy." */
  reason: string;
}

export interface RenderedEmail {
  fromName: string;
  subject: string;
  text: string;
  html: string;
}

const LIME = '#C6F115';
const FONT = "Inter, Arial, Helvetica, sans-serif";

export function renderEmail(c: EmailContent): RenderedEmail {
  const brand = BRANDS[c.brand];
  const privacy = safeLink(new URL(brand.privacyPath, c.siteUrl).toString());
  const action = c.action ? { label: c.action.label, url: safeLink(c.action.url) } : null;

  const text = [
    c.heading,
    '',
    ...c.paragraphs.flatMap((p) => [p, '']),
    ...(c.details ?? []).map(([l, v]) => `${l}: ${v}`),
    ...(c.details?.length ? [''] : []),
    ...(action ? [`${action.label}: ${action.url}`, ''] : []),
    '--',
    brand.wordmark,
    c.reason,
    `Privacy notice: ${privacy}`,
  ].join('\n');

  const paragraphs = c.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#111111;">${escapeHtml(p)}</p>`).join('');
  const details = c.details?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">${c.details
        .map(([l, v]) => `<tr><td style="padding:2px 16px 2px 0;font-size:14px;color:#555555;">${escapeHtml(l)}</td><td style="padding:2px 0;font-size:14px;color:#111111;">${escapeHtml(v)}</td></tr>`)
        .join('')}</table>`
    : '';
  const button = action
    ? `<p style="margin:8px 0 20px;"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:${LIME};color:#000000;font-weight:600;font-size:16px;text-decoration:none;padding:12px 20px;border-radius:6px;">${escapeHtml(action.label)}</a></p>` +
      `<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#555555;word-break:break-all;">If the button does not work, copy this link: ${escapeHtml(action.url)}</p>`
    : '';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#000000;padding:20px 24px;border-bottom:3px solid ${LIME};font-family:${FONT};font-size:18px;font-weight:600;color:#ffffff;">${escapeHtml(brand.wordmark)}</td></tr>
<tr><td style="padding:28px 24px 8px;font-family:${FONT};">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#000000;">${escapeHtml(c.heading)}</h1>${paragraphs}${details}${button}
</td></tr>
<tr><td style="padding:16px 24px 24px;border-top:1px solid #eeeeee;font-family:${FONT};font-size:12px;line-height:1.5;color:#666666;">${escapeHtml(c.reason)} <a href="${escapeHtml(privacy)}" style="color:#666666;">Privacy notice</a></td></tr>
</table></td></tr></table></body></html>`;

  return { fromName: brand.fromName, subject: c.subject, text, html };
}
