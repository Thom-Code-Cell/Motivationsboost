
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ session: vi.fn(), lookup: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/server/app-session', () => ({ requireAppSession: mocks.session }));
vi.mock('node:dns/promises', () => ({ lookup: mocks.lookup }));
vi.mock('node:https', () => ({ default: { get: mocks.get } }));

import { GET } from '@/app/api/v2/career/jobs/route';
import { searchCareerJobFeeds } from '@/lib/server/career-jobs';

const source = 'https://employer.example/jobs.jsonld';
const original = 'https://employer.example/jobs/dispatch';
const id = createHash('sha256').update(original).digest('hex');
const path = 'https://motivationsboost.th-analytica.com/api/v2/career/jobs';
const registry = JSON.stringify([{ id: 'fixture', employer: 'Fixture AG', url: source, approved: true }]);
const posting = {
  '@type': 'JobPosting', title: 'Disposition', description: 'Planung und Koordination von Warentransporten und Lieferterminen.',
  datePosted: '2020-01-01', validThrough: '2099-01-01', hiringOrganization: { name: 'Fixture AG' },
  url: original, jobLocation: { address: { addressLocality: 'Bern', addressCountry: 'CH' } },
};
const detail = () => GET(new NextRequest(path + '?board=tha%3Afixture&id=' + id));

function reply(status: number, value?: unknown, location?: string) {
  mocks.get.mockImplementationOnce((_url, _options, receive) => {
    const req = new EventEmitter();
    queueMicrotask(() => {
      const response = Object.assign(new EventEmitter(), { statusCode: status, headers: { location } });
      receive(response);
      if (value !== undefined) response.emit('data', Buffer.from(JSON.stringify(value)));
      response.emit('end');
    });
    return req;
  });
}

beforeEach(() => {
  vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
  vi.stubEnv('VERCEL_ENV', '');
  vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', registry);
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('greenhouse.io')
    ? Response.json({ jobs: [] }) : Response.json({ content: [], totalFound: 0 })));
  mocks.session.mockResolvedValue({ user: { emailVerified: true } });
  mocks.lookup.mockResolvedValue([{ address: '8.8.8.8', family: 4 }]);
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('lists current jobs, matches by region and reloads the original listing reference on detail', async () => {
  reply(302, undefined, '/approved-feed.jsonld');
  reply(200, [posting, { ...posting, url: original + '-expired', validThrough: '2020-01-02' }]);
  const response = await GET(new NextRequest(path));
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect((await response.json()).jobs).toEqual([expect.objectContaining({ id, board: 'tha:fixture', url: original })]);
  expect(mocks.get.mock.calls.map(([url]) => url.href)).toEqual([source, 'https://employer.example/approved-feed.jsonld']);

  reply(200, [posting]);
  const matched = await searchCareerJobFeeds('Disposition', 'Bern', 'de');
  expect(matched.jobSearch.results).toEqual([expect.objectContaining({ job: expect.objectContaining({ id, description: '' }) })]);
  reply(200, [posting]);
  expect((await searchCareerJobFeeds('Disposition', 'Basel', 'de')).jobSearch.results).toEqual([]);
  reply(200, [posting]);
  expect(await (await detail()).json()).toMatchObject({ job: { id, url: original, description: posting.description } });
  reply(200, []);
  expect((await detail()).status).toBe(404);
});

it('reports source failures and keeps existing boards available', async () => {
  reply(503);
  const response = await GET(new NextRequest(path));
  expect(response.status).toBe(200);
  expect((await response.json()).sources).toContainEqual({ board: 'tha:fixture', employer: 'Fixture AG', available: false });
  reply(503);
  expect((await detail()).status).toBe(502);
});

it('enforces account access, opt-in and the download boundary', async () => {
  mocks.session.mockRejectedValueOnce(new Error('No session'));
  expect((await detail()).status).toBe(401);
  mocks.session.mockResolvedValueOnce({ user: { emailVerified: false } });
  expect((await detail()).status).toBe(403);
  vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', '');
  expect((await detail()).status).toBe(400);
  expect((await (await GET(new NextRequest(path))).json()).sources).not.toContainEqual(expect.objectContaining({ employer: 'Fixture AG' }));
  expect(mocks.get).not.toHaveBeenCalled();

  vi.stubEnv('MOTIVATIONS_THA_JOB_FEEDS', registry);
  mocks.lookup.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);
  expect((await detail()).status).toBe(502);
  expect(mocks.get).not.toHaveBeenCalled();

  reply(302, undefined, 'https://unapproved.example/feed');
  expect((await detail()).status).toBe(502);
  expect(mocks.get).toHaveBeenCalledTimes(1);
});

