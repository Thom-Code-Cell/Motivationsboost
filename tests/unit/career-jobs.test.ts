import { afterEach, expect, it, vi } from 'vitest';
import { fetchCareerJob, fetchCareerJobFeeds } from '@/lib/server/career-jobs';

afterEach(() => vi.unstubAllGlobals());

it('loads the large Databricks feed without descriptions and fetches a selected description', async () => {
  const board = 'https://boards-api.greenhouse.io/v1/boards/databricks/jobs';
  const job = { id: 123, title: 'Engineer', absolute_url: 'https://www.databricks.com/company/careers/123', location: { name: 'Zurich' } };
  const request = vi.fn(async (url: string) => {
    if (url === board) return Response.json({ jobs: [job] });
    if (url === board + '/123') return Response.json({ ...job, content: 'Build reliable systems.' });
    return new Response(null, { status: 503 });
  });
  vi.stubGlobal('fetch', request);

  const catalog = await fetchCareerJobFeeds();
  expect(catalog.jobs).toEqual([expect.objectContaining({ id: 123, description: '' })]);
  expect(request).not.toHaveBeenCalledWith(board + '?content=true', expect.anything());
  expect(await fetchCareerJob('databricks', '123')).toMatchObject({ id: 123, description: 'Build reliable systems.' });
});
