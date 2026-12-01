import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { backgroundRadarInput } from '@/lib/background-radar';

const mocks = vi.hoisted(() => ({ pool: undefined as Pool | undefined, feeds: vi.fn(), send: vi.fn() }));
vi.mock('@/lib/server/postgres', () => ({ databasePool: () => mocks.pool }));
vi.mock('@/lib/server/career-jobs', () => ({ fetchCareerJobFeeds: mocks.feeds }));
vi.mock('@/lib/server/email', () => ({ sendTransactionalEmail: mocks.send }));
import { deleteRadar, readRadar, runBackgroundRadar, saveRadar } from '@/lib/server/background-radar';

it('rejects contact fields and requires deliberate radar consent', () => {
  expect(backgroundRadarInput.safeParse({ keywords: 'nobody@example.test', region: '', frequency: 'daily', emailOptIn: false, locale: 'de', consent: true }).success).toBe(false);
  expect(backgroundRadarInput.safeParse({ keywords: 'IT', region: '', frequency: 'daily', emailOptIn: false, locale: 'de' }).success).toBe(false);
});

const connection = process.env.MOTIVATIONS_E2E_DATABASE_URL;
describe.skipIf(!connection)('background radar with isolated PostgreSQL', () => {
  const schema = 'radar_test_' + randomUUID().replaceAll('-', '');
  let coordinator: Pool;
  beforeAll(async () => {
    const url = new URL(connection!);
    if (url.hostname !== '127.0.0.1' || url.protocol !== 'postgresql:' || url.pathname !== '/motivationsboost_e2e')
      throw new Error('Requires isolated loopback PostgreSQL');
    coordinator = new Pool({ connectionString: connection });
    await coordinator.query(`CREATE SCHEMA ${schema}`);
    mocks.pool = new Pool({ connectionString: connection, options: '-c search_path=' + schema });
    await mocks.pool.query('CREATE TABLE "user" (id text PRIMARY KEY)');
    await mocks.pool.query(readFileSync('migrations/020_career_radar.sql', 'utf8'));
    await mocks.pool.query("INSERT INTO \"user\" (id) VALUES ('radar-1'), ('radar-2'), ('radar-3')");
  });

  afterAll(async () => {
    await mocks.pool?.end();
    if (coordinator) {
      await coordinator.query(`DROP SCHEMA ${schema} CASCADE`);
      await coordinator.end();
    }
  });

  it('claims each active profile once, stores public matches and stops after deletion', async () => {
    const settings = { keywords: 'Betriebsleitung', region: 'Bern', frequency: 'daily', emailOptIn: false, locale: 'de', consent: true } as const;
    const job = { title: 'Betriebsleitung', location: 'Bern, CH', employer: 'Muster', url: 'https://example.test/vacancy', description: 'Test' };
    mocks.feeds.mockResolvedValue({ sources: [{ available: true }], jobs: [job] });
    expect(await saveRadar('radar-1', settings)).toBe(true);
    expect(await saveRadar('radar-2', { ...settings, region: 'Basel' })).toBe(true);
    const outcomes = await Promise.all([runBackgroundRadar(), runBackgroundRadar()]);
    expect(outcomes.reduce((total, result) => total + result.checked, 0)).toBe(2);
    expect(outcomes.reduce((total, result) => total + result.alerts, 0)).toBe(1);
    expect(await readRadar('radar-1')).toMatchObject({ latest: [{ title: job.title, url: job.url }] });
    expect(await readRadar('radar-2')).toMatchObject({ latest: [] });
    expect(await runBackgroundRadar()).toEqual({ checked: 0, alerts: 0 });
    expect(mocks.send).not.toHaveBeenCalled();
    await deleteRadar('radar-1');
    await mocks.pool!.query("DELETE FROM \"user\" WHERE id = 'radar-2'");
    expect(await readRadar('radar-1')).toBeNull();
    expect(await readRadar('radar-2')).toBeNull();
  });

  it('removes withdrawn employer jobs and hides expired or deauthorized hits', async () => {
    const settings = { keywords: 'Betriebsleitung', region: 'Bern', frequency: 'daily', emailOptIn: false, locale: 'de', consent: true } as const;
    const board = 'tha:fixture';
    const job = { board, title: 'Betriebsleitung', location: 'Bern, CH', employer: 'Fixture AG',
      url: 'https://employer.example/vacancy', description: 'Fixture', validThrough: '2099-01-01T00:00:00Z' };
    const registry = JSON.stringify([{ id: 'fixture', employer: job.employer, url: 'https://employer.example/feed', approved: true }]);
    vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', registry);
    try {
      await saveRadar('radar-3', settings);
      mocks.feeds.mockResolvedValue({ sources: [{ available: true }], jobs: [job] });
      await runBackgroundRadar();
      expect((await readRadar('radar-3'))?.latest).toEqual([expect.objectContaining({ board, url: job.url })]);

      const makeDue = () => mocks.pool!.query("UPDATE career_radar_subscriptions SET next_check = now() WHERE user_id = 'radar-3'");
      await makeDue();
      mocks.feeds.mockResolvedValue({ sources: [{ available: true }, { board, available: false }], jobs: [] });
      expect(await runBackgroundRadar()).toEqual({ checked: 1, alerts: 0 });
      expect((await readRadar('radar-3'))?.latest).toEqual([]);
      await makeDue();
      mocks.feeds.mockResolvedValue({ sources: [{ board, available: true }], jobs: [job] });
      expect(await runBackgroundRadar()).toEqual({ checked: 1, alerts: 0 });
      expect((await readRadar('radar-3'))?.latest).toEqual([expect.objectContaining({ board, url: job.url })]);

      vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', '');
      expect((await readRadar('radar-3'))?.latest).toEqual([]);
      vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', registry);
      await mocks.pool!.query("UPDATE career_radar_subscriptions SET next_check = now(), latest = $1 WHERE user_id = 'radar-3'",
        [JSON.stringify([{ ...job, validThrough: '2000-01-01T00:00:00Z' }])]);
      expect((await readRadar('radar-3'))?.latest).toEqual([]);

      mocks.feeds.mockResolvedValue({ sources: [{ available: true }], jobs: [] });
      await runBackgroundRadar();
      const { rows } = await mocks.pool!.query("SELECT latest FROM career_radar_subscriptions WHERE user_id = 'radar-3'");
      expect(rows[0].latest).toEqual([]);
      expect(mocks.send).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      await deleteRadar('radar-3');
    }
  });
});
