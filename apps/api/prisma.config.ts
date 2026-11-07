// Prisma 7 reads its settings from this file (not from schema.prisma):
// schema location, datasource URL and the migrations folder.
// Prisma 7 does NOT load .env files itself, so we do it explicitly. The
// try/catch keeps CI/containers (where variables come from the environment)
// working when no .env file exists.
import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on real environment variables */
}

export default defineConfig({
  // A directory = Prisma "multi-file schema" (one file per domain, ADR-0012).
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Resolved lazily by the CLI; `prisma generate` does not need a live DB.
    url: process.env.DATABASE_URL ?? 'postgresql://invalid:invalid@127.0.0.1:5433/invalid',
  },
});
