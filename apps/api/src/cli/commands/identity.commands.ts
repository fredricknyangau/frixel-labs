import { AppConfig } from '../../core/config/app-config.js';
import { ROLES, isRole } from '../../modules/identity/domain/roles.js';
import { EnrolmentTokenService } from '../../modules/identity/services/enrolment-token.service.js';
import { InviteService } from '../../modules/identity/services/invite.service.js';
import { CliUsageError, requireOption, type CliCommand } from '../types.js';

export const createInvite: CliCommand = {
  name: 'create-invite',
  summary: 'Create a single-use, 72-hour invite link for a new account',
  usage: `create-invite --email <address> [--role ${ROLES.join('|')}]  (default role: learner)`,
  async run({ app, options }) {
    const email = requireOption({ app, options }, 'email');
    const role = typeof options.role === 'string' ? options.role : 'learner';
    if (!isRole(role)) throw new CliUsageError(`--role must be one of: ${ROLES.join(', ')}`);

    const invite = await app.get(InviteService).create({ email, role, createdBy: `cli:${process.env.USER ?? 'unknown'}` });
    const base = app.get(AppConfig).inviteBaseUrl;
    console.log(`\nInvite created for ${invite.email} (${invite.role}).`);
    console.log(`Expires: ${invite.expiresAt.toISOString()}`);
    console.log('\nSend this link to the learner. It is shown ONLY ONCE and cannot be recovered:\n');
    console.log(`  ${base}/invite/${invite.token}\n`);
  },
};

export const listUsers: CliCommand = {
  name: 'list-users',
  summary: 'List accounts',
  usage: 'list-users',
  async run({ app }) {
    const users = await app.get(InviteService).listUsers();
    if (users.length === 0) return console.log('No users yet.');
    console.table(
      users.map((u) => ({ id: u.id, email: u.email, name: u.displayName, status: u.status, roles: u.roles.join(','), created: u.createdAt.toISOString() })),
    );
  },
};

export const issueStaffEnrolment: CliCommand = {
  name: 'issue-staff-enrolment',
  summary: '[emergency: admin Team page does this] Issue a single-use, 24-hour code that lets a staff member set up their authenticator (first enrolment or after a reset)',
  usage: 'issue-staff-enrolment --email <address>',
  async run({ app, options }) {
    const email = requireOption({ app, options }, 'email');
    const issued = await app.get(EnrolmentTokenService).issue({ email, createdBy: `cli:${process.env.USER ?? 'unknown'}` });
    console.log(`\nEnrolment code created for ${issued.email}. Expires: ${issued.expiresAt.toISOString()}`);
    console.log('\nGive it to them through a channel you trust (not the same one as their password). It is shown ONLY ONCE:\n');
    console.log(`  ${issued.token}\n`);
  },
};
