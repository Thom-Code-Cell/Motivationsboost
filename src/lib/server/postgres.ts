import 'server-only';
import { Pool } from 'pg';

let pool: Pool | undefined;

export function databaseConnectionConfigured() {
  return Boolean(databaseConnectionString());
}

function databaseConnectionString() {
  if (process.env.VERCEL_ENV === 'production') return process.env.MOTIVATIONS_PRODUCTION_DATABASE_URL;
  if (process.env.VERCEL_ENV === 'preview' && process.env.MOTIVATIONS_NEON_BRANCH_PREVIEW === 'true') {
    // This candidate requires an explicit connection scoped to its isolated
    // branch. Do not fall back to project-wide marketplace or legacy settings.
    return process.env.MOTIVATIONS_NEON_BRANCH_DATABASE_URL;
  }
  return process.env.DATABASE_URL;
}
export function databasePool(): Pool {
  const connectionString = databaseConnectionString();
  if (!connectionString) throw new Error('PostgreSQL ist noch nicht konfiguriert.');
  if (pool) return pool;
  pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 5000 });
  pool.on('error', (error) => {
    // pg removes the failed idle client before emitting this event.
    const code = error.code && /^[A-Z0-9_]{1,32}$/.test(error.code) ? error.code : 'UNKNOWN';
    console.warn('Motivationsboost discarded an interrupted idle PostgreSQL connection', { code });
  });
  return pool;
}
