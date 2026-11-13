import { describe, expect, it } from 'vitest';
import { escapeHtml, safeLink, TemplateError } from './html.js';
import { renderEmail } from './layout.js';
import { inviteIssuedEmail, leadReceivedEmail, requestApprovedEmail, requestReceivedEmail, requestRejectedEmail, testEmail } from './messages.js';
import { staffNewFeedbackText, staffNewLeadText, staffNewRequestText } from './telegram.js';

const siteUrl = 'https://frixel.example';

describe('escaping and links', () => {
  it('escapes the five HTML metacharacters', () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;');
  });

  it('accepts https and localhost http only; rejects other schemes, plain http, credentials and non-URLs', () => {
    expect(safeLink('https://frixel.example/invite/abc')).toBe('https://frixel.example/invite/abc');
    expect(safeLink('http://localhost:3000/invite/abc')).toContain('localhost');
    for (const bad of ['http://frixel.example/x', 'javascript:alert(1)', 'data:text/html,hi', 'ftp://frixel.example', 'https://user:pw@frixel.example', 'not a url', '//frixel.example']) {
      expect(() => safeLink(bad), bad).toThrow(TemplateError);
    }
  });
});

describe('shared layout', () => {
  it('escapes every value in the HTML part and keeps the text part plain', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const out = renderEmail({ brand: 'academy', siteUrl, subject: evil, heading: evil, paragraphs: [evil], details: [[evil, evil]], action: { label: evil, url: 'https://frixel.example/a?b=1&c="2"' }, reason: evil });
    expect(out.html).not.toContain('<img');
    expect(out.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(out.html).toContain('b=1&amp;c=%222%22');
    expect(out.text).toContain(evil);
  });

  it('brands: sender name, wordmark and privacy link', () => {
    const labs = renderEmail({ brand: 'labs', siteUrl, subject: 's', heading: 'h', paragraphs: ['p'], reason: 'r' });
    const academy = renderEmail({ brand: 'academy', siteUrl, subject: 's', heading: 'h', paragraphs: ['p'], reason: 'r' });
    expect(labs.fromName).toBe('Frixel Labs');
    expect(labs.html).toContain('https://frixel.example/privacy"');
    expect(academy.fromName).toBe('Frixel Academy');
    expect(academy.html).toContain('https://frixel.example/academy/privacy"');
    expect(academy.text).toContain('Privacy notice: https://frixel.example/academy/privacy');
  });

  it('is the lime-accent header on black with an Arial fallback, and has both parts', () => {
    const out = renderEmail({ brand: 'labs', siteUrl, subject: 's', heading: 'h', paragraphs: ['p'], reason: 'r' });
    expect(out.html).toContain('background:#000000');
    expect(out.html).toContain('#C6F115');
    expect(out.html).toContain('Inter, Arial');
    expect(out.text.length).toBeGreaterThan(0);
  });

  it('refuses a non-https action link or origin', () => {
    expect(() => renderEmail({ brand: 'labs', siteUrl, subject: 's', heading: 'h', paragraphs: [], action: { label: 'Go', url: 'http://evil.example/x' }, reason: 'r' })).toThrow(TemplateError);
    expect(() => renderEmail({ brand: 'labs', siteUrl: 'http://frixel.example', subject: 's', heading: 'h', paragraphs: [], reason: 'r' })).toThrow(TemplateError);
  });
});

describe('message kinds', () => {
  const expires = new Date('2026-11-20T11:30:00Z');

  it('approved and invite emails carry the link, the expiry (Nairobi time) and the course', () => {
    const link = 'https://frixel.example/invite/TOKEN';
    for (const out of [requestApprovedEmail({ siteUrl, name: 'Amina Wanjiru', courseName: 'Demo course', link, expiresAt: expires }), inviteIssuedEmail({ siteUrl, courseName: 'Demo course', link, expiresAt: expires })]) {
      expect(out.text).toContain(link);
      expect(out.html).toContain(link);
      expect(out.text).toContain('20 November 2026, 14:30 EAT');
      expect(out.text).toContain('Demo course');
      expect(out.fromName).toBe('Frixel Academy');
    }
  });

  it('received email promises 48 hours; the rejection email is fixed text with no place for a reason', () => {
    expect(requestReceivedEmail({ siteUrl, name: 'Amina' }).text).toContain('within 48 hours');
    const rejected = requestRejectedEmail({ siteUrl, name: 'Amina' });
    expect(requestRejectedEmail.length).toBe(1); // takes one argument object: nothing to carry a staff reason
    expect(rejected.text).not.toMatch(/reason/i);
  });

  it('lead confirmation is Frixel Labs and promises 2 working days', () => {
    const out = leadReceivedEmail({ siteUrl, name: 'Joe Mwangi' });
    expect(out.fromName).toBe('Frixel Labs');
    expect(out.text).toContain('2 working days');
    expect(out.text).toContain('contacted Frixel Labs');
    expect(testEmail({ siteUrl }).subject).toBe('Frixel test email');
  });
});

describe('Telegram minimisation', () => {
  const adminUrl = 'https://admin.frixel.example';

  it('request alert: first name, course, level and a link; no email, no motivation, no surname', () => {
    const text = staffNewRequestText({ name: 'Amina Wanjiru', courseSlug: 'demo-course', experienceLevel: 'new_to_tech', adminUrl });
    expect(text).toContain('Amina');
    expect(text).not.toContain('Wanjiru');
    expect(text).toContain('demo-course');
    expect(text).toContain('new to tech');
    expect(text).toContain(`${adminUrl}/academy/requests`);
    expect(text).not.toContain('@');
  });

  it('feedback alert names the page only', () => {
    const text = staffNewFeedbackText({ page: '/learn/demo-course/lesson-a', adminUrl });
    expect(text).toContain('/learn/demo-course/lesson-a');
    expect(text).toContain('/academy/feedback');
  });

  it('lead alert: first name, organisation, stage and a lead link', () => {
    const text = staffNewLeadText({ name: 'Joe Mwangi', organisation: 'Acme <Ltd>', stage: 'building', adminUrl, leadId: '0198a1b2-0000-7000-8000-000000000000' });
    expect(text).toContain('Joe');
    expect(text).not.toContain('Mwangi');
    expect(text).toContain('Acme &lt;Ltd&gt;');
    expect(text).toContain('building now');
    expect(text).toContain('/site/leads?id=0198a1b2');
  });

  it('works without an admin URL (no link line)', () => {
    expect(staffNewRequestText({ name: 'A', courseSlug: null, experienceLevel: 'x' })).not.toContain('http');
  });
});
