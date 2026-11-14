import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetAllData, RESET_KEEP, RESET_SCHEMAS } from '../../src/cli/commands/reset-database.command.js';
import { PublishService } from '../../src/modules/academy/services/publish.service.js';
import { AuditService } from '../../src/modules/platform/index.js';
import { createTestApp, resetDatabase, type TestApp } from '../support/app.js';
import { FIXTURE_DIR } from '../support/content.js';

describe('reset-database (one-off clean slate)', () => {
  let t: TestApp; let audit: AuditService;
  beforeAll(async () => { t = await createTestApp(); audit = t.app.get(AuditService, { strict: false }); });
  afterAll(async () => { await t.app.close(); });
  beforeEach(async () => { await resetDatabase(t.prisma); });

  it('empties every table except migration-seeded reference data, keeps the audit log append-only, and records the reset', async () => {
    await t.app.get(PublishService, { strict: false }).publish(FIXTURE_DIR);
    await t.prisma.$transaction((tx) => audit.record(tx, { actor: null, action: 'test.before_reset', targetType: 'test' }));
    const methods = await t.prisma.studyMethod.count();
    expect(methods).toBeGreaterThan(0);
    expect(await t.prisma.course.count()).toBeGreaterThan(0);

    const emptied = await resetAllData(t.prisma, audit, { reason: 'clean slate test', runBy: 'test' });

    // every table in the reset schemas is empty, except the kept ones; the TS constants and the DO block agree
    const tables = await t.prisma.$queryRaw<{ schemaname: string; tablename: string }[]>`
      SELECT schemaname, tablename FROM pg_tables WHERE schemaname = ANY (${[...RESET_SCHEMAS]}::text[])`;
    const notEmpty: string[] = [];
    for (const { schemaname, tablename } of tables) {
      const name = `${schemaname}.${tablename}`;
      if ((RESET_KEEP as readonly string[]).includes(name) || name === 'platform.audit_events') continue;
      const rows = await t.prisma.$queryRaw<{ has: boolean }[]>`SELECT (xpath('/row/c/text()', query_to_xml(format('SELECT EXISTS (SELECT 1 FROM %I.%I) AS c', ${schemaname}::text, ${tablename}::text), false, true, '')))[1]::text::boolean AS has`;
      if (rows[0]!.has) notEmpty.push(name);
    }
    expect(notEmpty).toEqual([]);
    expect(emptied).toBe(tables.length - RESET_KEEP.length);
    expect(await t.prisma.studyMethod.count()).toBe(methods);

    // the new audit log holds exactly the reset event
    const events = await t.prisma.auditEvent.findMany();
    expect(events.map((e) => e.action)).toEqual(['platform.database.reset']);
    expect(events[0]!.reason).toBe('clean slate test');

    // the append-only guard is back on: TRUNCATE on the audit log is refused again
    const refused = await t.prisma.$executeRaw`TRUNCATE platform.audit_events`.then(() => false, () => true);
    expect(refused).toBe(true);
  });
});
