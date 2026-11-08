import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';

export interface InviteAcceptedEvent {
  inviteId: string;
  userId: string;
  email: string;
  role: string;
}

/** Runs INSIDE the transaction that consumes the invite and creates the user: throwing rolls everything back. */
export type InviteAcceptedHandler = (tx: DbClient, event: InviteAcceptedEvent) => Promise<void>;

/**
 * Extension point that lets another module react to "an invite was accepted" without Identity
 * importing it (module boundary, ADR-0011). Academy registers a handler that grants the course the
 * invite carries, atomically with account creation (Admin v1, brief section 8.2).
 */
@Injectable()
export class InviteAcceptedHooks {
  private readonly handlers: InviteAcceptedHandler[] = [];

  register(handler: InviteAcceptedHandler): void {
    this.handlers.push(handler);
  }

  async run(tx: DbClient, event: InviteAcceptedEvent): Promise<void> {
    for (const handler of this.handlers) await handler(tx, event);
  }
}
