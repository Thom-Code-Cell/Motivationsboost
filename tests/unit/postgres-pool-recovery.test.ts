import { Pool } from 'pg';
import { expect, test, vi } from 'vitest';

const connection = process.env.MOTIVATIONS_E2E_DATABASE_URL;

test.skipIf(!connection)('recovers from server-terminated idle and checked-out connections', async () => {
  const url = new URL(connection!);
  expect(['127.0.0.1', 'localhost', '[::1]']).toContain(url.hostname);

  vi.stubEnv('VERCEL_ENV', undefined);
  vi.stubEnv('DATABASE_URL', url.toString());
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { databasePool } = await import('@/lib/server/postgres');
  const pool = databasePool();
  const coordinator = new Pool({ connectionString: url.toString() });

  async function terminateConnection(pid: number, state: 'idle' | 'in-use') {
    const terminated = await coordinator.query<{ terminated: boolean }>(
      'select pg_terminate_backend($1) as terminated', [pid],
    );
    expect(terminated.rows[0].terminated).toBe(true);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(
      'Motivationsboost PostgreSQL connection interrupted', { state, code: '57P01' },
    ));
  }

  try {
    const first = await pool.query<{ pid: number }>('select pg_backend_pid() as pid');
    const idlePid = first.rows[0].pid;
    await terminateConnection(idlePid, 'idle');

    const checkedOut = await pool.connect();
    let checkedOutPid: number;
    try {
      const result = await checkedOut.query<{ pid: number }>('select pg_backend_pid() as pid');
      checkedOutPid = result.rows[0].pid;
      expect(checkedOutPid).not.toBe(idlePid);
      await terminateConnection(checkedOutPid, 'in-use');
      await expect(checkedOut.query('select 1')).rejects.toThrow();
    } finally {
      checkedOut.release();
    }

    const next = await pool.query<{ pid: number; value: number }>('select pg_backend_pid() as pid, 42 as value');
    expect(next.rows[0].pid).not.toBe(checkedOutPid);
    expect(next.rows[0].value).toBe(42);
  } finally {
    await Promise.all([pool.end(), coordinator.end()]);
    warn.mockRestore();
    vi.unstubAllEnvs();
  }
});
