import 'server-only';
import { Pool } from 'pg';

let pool: Pool | undefined;

function logConnectionError(state: 'idle' | 'in-use', error: Error & { code?: string }) {
  const code = typeof error.code === 'string' && /^[A-Z0-9_]{1,32}$/.test(error.code)
    ? error.code : 'UNKNOWN';
  console.warn('Motivationsboost PostgreSQL connection interrupted', { state, code });
}

function logInUseConnectionError(error: Error & { code?: string }) {
  logConnectionError('in-use', error);
}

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
  // pg removes failed idle clients and reports them on the pool. Checked-out
  // clients emit on the client itself, including while waiting between queries.
  pool.on('error', (error) => logConnectionError('idle', error));
  pool.on('acquire', (client) => client.on('error', logInUseConnectionError));
  pool.on('release', (_error, client) => client.removeListener('error', logInUseConnectionError));
  return pool;
}
