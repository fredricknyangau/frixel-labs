import type { Prisma } from '../../generated/prisma/client.js';

/**
 * What a repository talks to: either the shared PrismaService or the `tx`
 * handed to the callback of `prisma.$transaction(async (tx) => ...)`.
 *
 * WHY: the SERVICE owns the transaction boundary (ADR-0004/0012). A repository
 * method takes an optional client; the service passes `tx` when several writes
 * must succeed or fail together. The repository never starts a transaction.
 */
export type DbClient = Prisma.TransactionClient;
