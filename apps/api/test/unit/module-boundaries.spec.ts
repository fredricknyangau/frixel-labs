import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/**
 * Proves the module-boundary lint rule actually FAILS when a module reaches
 * into another module's internals (ADR-0011). Without this test the rule could
 * silently stop working (a typo in a glob) and nothing would notice.
 */
describe('module boundary lint rule', () => {
  const eslint = new ESLint({ overrideConfigFile: 'eslint.config.mjs' });

  async function lint(code: string, filePath: string) {
    const [result] = await eslint.lintText(code, { filePath });
    return result!.messages.filter((m) => m.ruleId === 'no-restricted-imports');
  }

  it('fails when Academy imports an Identity internal file', async () => {
    const messages = await lint(
      "import { SessionService } from '../../identity/services/session.service.js';\nexport const x = SessionService;\n",
      'src/modules/academy/services/example.service.ts',
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]!.message).toMatch(/public interface/);
  }, 30_000);

  it('fails when Academy imports Identity repositories or Prisma-facing files', async () => {
    const messages = await lint(
      "import { UserRepository } from '../../identity/repositories/user.repository.js';\nexport const x = UserRepository;\n",
      'src/modules/academy/example.ts',
    );
    expect(messages).toHaveLength(1);
  });

  it("allows Academy to import Identity's public barrel (index.js)", async () => {
    const messages = await lint(
      "import { SessionGuard } from '../identity/index.js';\nexport const x = SessionGuard;\n",
      'src/modules/academy/example.controller.ts',
    );
    expect(messages).toHaveLength(0);
  });

  it('fails when Identity imports Academy internals', async () => {
    const messages = await lint(
      "import { x } from '../../academy/repositories/course.repository.js';\nexport const y = x;\n",
      'src/modules/identity/services/example.ts',
    );
    expect(messages).toHaveLength(1);
  });

  it('keeps BOTH rules active inside a domain folder (no override clobbering)', async () => {
    const boundary = await lint(
      "import { x } from '../../../identity/services/a.js';\nexport const y = x;\n",
      'src/modules/academy/domain/example.ts',
    );
    expect(boundary).toHaveLength(1);
    const purity = await lint(
      "import { Injectable } from '@nestjs/common';\nexport const y = Injectable;\n",
      'src/modules/academy/domain/example.ts',
    );
    expect(purity).toHaveLength(1);
    expect(purity[0]!.message).toMatch(/domain layer/);
  });

  it('forbids the *Unsafe raw SQL APIs everywhere', async () => {
    const [result] = await eslint.lintText('export const f = (p: any) => p.$queryRawUnsafe("select 1");\n', {
      filePath: 'src/core/example.ts',
    });
    expect(result!.messages.some((m) => m.ruleId === 'no-restricted-syntax')).toBe(true);
  });
});
