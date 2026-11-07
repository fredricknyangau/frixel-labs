import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Password hashing with argon2id (ADR-0014), using the OWASP-recommended
 * minimum parameters: 19 MiB memory, 2 iterations, 1 lane. Parameters are
 * embedded in each hash, so they can be raised later without breaking
 * existing hashes.
 */
const OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, OPTIONS);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false; // a corrupt hash must never crash a login; it just fails
    }
  }

  /**
   * Verify against a throw-away hash so a login for an UNKNOWN e-mail takes as
   * long as one for a known e-mail (defends against account enumeration by
   * response time).
   */
  async verifyDummy(password: string): Promise<void> {
    this.dummyHash ??= this.hash('this-is-not-a-real-password');
    await this.verify(await this.dummyHash, password);
  }
}
