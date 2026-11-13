/** Content of each message kind (ADR-0023). Pure functions; every one renders through the shared layout. */
import { firstName, formatNairobi } from './html.js';
import { renderEmail, type RenderedEmail } from './layout.js';

interface Base {
  siteUrl: string;
}

const ACADEMY_REASON = 'You received this because you asked to join Frixel Academy.';
const LABS_REASON = 'You received this because you contacted Frixel Labs.';

export function requestReceivedEmail(i: Base & { name: string }): RenderedEmail {
  return renderEmail({
    brand: 'academy',
    siteUrl: i.siteUrl,
    subject: 'We got your Frixel Academy request',
    heading: `Thanks, ${firstName(i.name)}. We got your request.`,
    paragraphs: ['We review requests within 48 hours. We will email you either way.', 'You do not need to do anything else for now.'],
    reason: ACADEMY_REASON,
  });
}

export function requestApprovedEmail(i: Base & { name: string; courseName: string | null; link: string; expiresAt: Date }): RenderedEmail {
  return renderEmail({
    brand: 'academy',
    siteUrl: i.siteUrl,
    subject: 'Your Frixel Academy invite',
    heading: `You are invited, ${firstName(i.name)}.`,
    paragraphs: [
      i.courseName ? `Your request was approved. Your place is in ${i.courseName}.` : 'Your request was approved.',
      'Use the button below to create your account. The link works once and is only for you.',
    ],
    details: [['Invite expires', formatNairobi(i.expiresAt)]],
    action: { label: 'Accept your invite', url: i.link },
    reason: ACADEMY_REASON,
  });
}

export function requestRejectedEmail(i: Base & { name: string }): RenderedEmail {
  // Never the staff reason (ADR-0023): the decision text is internal.
  return renderEmail({
    brand: 'academy',
    siteUrl: i.siteUrl,
    subject: 'About your Frixel Academy request',
    heading: `Thanks for applying, ${firstName(i.name)}.`,
    paragraphs: ['We cannot offer you a place in this pilot round. The pilot is small, and we could not fit everyone who asked.', 'Thank you for your interest in Frixel Academy.'],
    reason: ACADEMY_REASON,
  });
}

export function inviteIssuedEmail(i: Base & { courseName: string | null; link: string; expiresAt: Date }): RenderedEmail {
  return renderEmail({
    brand: 'academy',
    siteUrl: i.siteUrl,
    subject: 'Your Frixel Academy invite',
    heading: 'You are invited to Frixel Academy.',
    paragraphs: [
      i.courseName ? `Your place is in ${i.courseName}.` : 'Use the button below to create your account.',
      'The link works once and is only for you.',
    ],
    details: [['Invite expires', formatNairobi(i.expiresAt)]],
    action: { label: 'Accept your invite', url: i.link },
    reason: ACADEMY_REASON,
  });
}

export function leadReceivedEmail(i: Base & { name: string }): RenderedEmail {
  return renderEmail({
    brand: 'labs',
    siteUrl: i.siteUrl,
    subject: 'We got your message',
    heading: `Thanks, ${firstName(i.name)}. We got your message.`,
    paragraphs: ['We reply within 2 working days.'],
    reason: LABS_REASON,
  });
}

export function testEmail(i: Base): RenderedEmail {
  return renderEmail({
    brand: 'labs',
    siteUrl: i.siteUrl,
    subject: 'Frixel test email',
    heading: 'Email is working.',
    paragraphs: ['This is a test message sent from the Frixel admin.'],
    reason: 'You received this because a Frixel admin sent a test email.',
  });
}
