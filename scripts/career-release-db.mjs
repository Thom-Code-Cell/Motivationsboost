import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

const migrations = [
  '018_free_credit_debits.sql',
  '019_product_telemetry.sql',
  '020_career_radar.sql',
];
const apply = process.argv[2] === '--apply';
const rehearsal = process.argv[2] === '--rehearsal';
const readOnly = process.argv.length === 2;
const backupVerified = process.env.MOTIVATIONS_RELEASE_BACKUP_SHA256;
const direct = process.env.MOTIVATIONS_RELEASE_DATABASE_URL;
const expectedHost = process.env.MOTIVATIONS_RELEASE_DB_HOST;
const expectedDatabase = process.env.MOTIVATIONS_RELEASE_DB_NAME;
const date = new Date().toISOString();

function connectionUrl() {
  const url = new URL(direct ?? '');
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('invalid_connection');
  if (rehearsal) {
    if (url.hostname !== '127.0.0.1' || url.pathname !== '/motivationsboost_e2e')
      throw new Error('invalid_rehearsal_target');
  } else {
    if (!expectedHost || !expectedDatabase || expectedHost !== url.hostname ||
        decodeURIComponent(url.pathname.slice(1)) !== expectedDatabase ||
        !url.hostname.endsWith('.neon.tech') || url.hostname.includes('-pooler') ||
        url.searchParams.get('sslmode') !== 'verify-full') throw new Error('invalid_production_target');
  }
  return url.href;
}

async function readiness(client) {
  const { rows: [row] } = await client.query(`
    SELECT to_regclass('public.ai_free_start_credit_redemptions') IS NOT NULL AS migration17,
      to_regclass('public.ai_free_start_credit_debits') IS NOT NULL AS credits18,
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
        AND table_name = 'ai_spend_reservations' AND column_name = 'request_feature') AS spend18,
      to_regclass('public.product_telemetry_daily') IS NOT NULL AS telemetry19,
      to_regclass('public.product_active_daily') IS NOT NULL AS activity19,
      to_regclass('public.career_radar_subscriptions') IS NOT NULL AS radar20,
      to_regclass('public.product_economic_postings') IS NOT NULL AS economics,
      to_regclass('public.transactional_email_attempts') IS NOT NULL AS email
  `);
  return row;
}

async function run() {
  if (!readOnly && !apply && !rehearsal) throw new Error('invalid_mode');
  if (apply && (!/^[0-9a-f]{64}$/.test(backupVerified ?? '') || process.argv[3] !== backupVerified))
    throw new Error('verified_backup_fingerprint_required');
  const pool = new Pool({ connectionString: connectionUrl(), max: 1, connectionTimeoutMillis: 6000 });
  let client;
  try {
    client = await pool.connect();
    await client.query(readOnly ? 'BEGIN READ ONLY' : 'BEGIN');
    await client.query("SET LOCAL lock_timeout = '4s'");
    await client.query("SET LOCAL statement_timeout = '40s'");
    await client.query('SET LOCAL search_path = public');
    if (!readOnly) {
      const { rows: [locked] } = await client.query('SELECT pg_try_advisory_xact_lock(83027, 20) AS ok');
      if (!locked.ok) throw new Error('another_migration_running');
    }
    const before = await readiness(client);
    if (!before.migration17 || !before.economics || !before.email) throw new Error('prerequisites_missing');
    let after = before;
    if (!readOnly) {
      for (const file of migrations) {
        const input = (await readFile(new URL('../migrations/' + file, import.meta.url), 'utf8')).trim();
        if (!/^BEGIN;\s+[\s\S]+\s+COMMIT;$/.test(input)) throw new Error('unexpected_migration_structure');
        await client.query(input.replace(/^BEGIN;\s+|\s+COMMIT;$/g, ''));
      }
      after = await readiness(client);
      if (!Object.values(after).every(Boolean)) throw new Error('postcheck_failed');
    }
    await client.query(rehearsal || readOnly ? 'ROLLBACK' : 'COMMIT');
    console.log(JSON.stringify({ date, mode: rehearsal ? 'synthetic-rollback' : apply ? 'apply' : 'preflight', before, after, committed: apply }));
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client?.release();
    await pool.end();
  }
}

run().catch(error => {
  const safe = ['invalid_connection','invalid_rehearsal_target','invalid_production_target','invalid_mode',
    'verified_backup_fingerprint_required','another_migration_running','prerequisites_missing',
    'unexpected_migration_structure','postcheck_failed'];
  const kind = safe.includes(error?.message) ? error.message : 'database_or_migration_failed';
  console.error(JSON.stringify({ date, error: kind, sqlState: /^[A-Z0-9]{5}$/.test(error?.code ?? '') ? error.code : undefined }));
  process.exitCode = 1;
});
