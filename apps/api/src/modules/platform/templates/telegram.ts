/**
 * Staff alert texts (ADR-0023). Data minimisation: a first name, a course or organisation, a level or stage and a
 * link. NEVER an email address, a motivation, an enquiry or feedback text. parse_mode is HTML, so all values are escaped.
 */
import { escapeHtml, firstName } from './html.js';

const EXPERIENCE: Record<string, string> = { new_to_tech: 'new to tech', some_experience: 'some experience', working_developer: 'working developer' };
export const LEAD_STAGES: Record<string, string> = {
  exploring: 'just exploring',
  planning: 'planning or designing',
  building: 'building now',
  production: 'running in production',
  not_sure: 'not sure',
};

const clip = (value: string, max: number) => [...value.trim()].slice(0, max).join('');
const link = (adminUrl: string | undefined, path: string) => (adminUrl ? `\n${escapeHtml(`${adminUrl}${path}`)}` : '');

export function staffNewRequestText(i: { name: string; courseSlug: string | null; experienceLevel: string; adminUrl?: string }): string {
  return `<b>New Academy request</b>\n${escapeHtml(firstName(i.name))} · ${escapeHtml(i.courseSlug ? clip(i.courseSlug, 60) : 'no course chosen')} · ${escapeHtml(EXPERIENCE[i.experienceLevel] ?? 'level not given')}${link(i.adminUrl, '/academy/requests')}`;
}

export function staffNewFeedbackText(i: { page: string; adminUrl?: string }): string {
  return `<b>New feedback</b> on ${escapeHtml(clip(i.page, 80) || 'the Academy')}${link(i.adminUrl, '/academy/feedback')}`;
}

export function staffNewLeadText(i: { name: string; organisation: string | null; stage: string; adminUrl?: string; leadId: string }): string {
  return `<b>New website lead</b>\n${escapeHtml(firstName(i.name))} · ${escapeHtml(i.organisation ? clip(i.organisation, 60) : 'no organisation')} · ${escapeHtml(LEAD_STAGES[i.stage] ?? i.stage)}${link(i.adminUrl, `/site/leads?id=${i.leadId}`)}`;
}

export const testTelegramText = (): string => '<b>Frixel test message</b>\nTelegram alerts are working.';
