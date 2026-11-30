import 'server-only';
import { load } from 'cheerio';
import { z } from 'zod/v3';
import type { CareerJob } from '@/lib/career-assistant';
import { rankCareerJobs } from '@/lib/career-assistant';
import type { ProductLocale } from '@/lib/product-locale';

const sources = {
  proton: 'Proton', onrunning: 'On', scandit: 'Scandit', databricks: 'Databricks',
} as const;
type Board = keyof typeof sources;
const responseByteLimit = 3_500_000;

const listing = z.object({
  id: z.number().int().positive().safe(),
  title: z.string().min(1).max(300),
  absolute_url: z.string().url().max(2048).refine(value => new URL(value).protocol === 'https:'),
  location: z.object({ name: z.string().max(500) }),
  updated_at: z.string().optional(),
  content: z.string().optional(),
});

function normalizeJob(raw: unknown, board: Board, descriptionLength: number): CareerJob | null {
  const result = listing.safeParse(raw);
  if (!result.success) return null;
  const { id, title, location, absolute_url, updated_at, content } = result.data;
  const description = load(load(content ?? '').text()).text().replace(/\s+/g, ' ').trim().slice(0, descriptionLength);
  return {
    id, board, title, location: location.name, url: absolute_url, updatedAt: updated_at, employer: sources[board], description,
  };
}

async function boardResponse(board: Board, path: string) {
  const url = 'https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs' + path;
  const response = await fetch(url, { next: { revalidate: 900 }, redirect: 'error', signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error('Job board unavailable');
  return response.json() as Promise<unknown>;
}

export function isCareerBoard(board: string): board is Board {
  return Object.hasOwn(sources, board);
}

export async function fetchCareerJob(board: Board, id: number) {
  const job = normalizeJob(await boardResponse(board, '/' + id), board, 6500);
  return job?.id === id ? job : null;
}

export async function fetchCareerJobFeeds() {
  const boards = Object.keys(sources) as Board[];
  const feeds = await Promise.allSettled(boards.map(async board => {
    const data = z.object({ jobs: z.array(z.unknown()) }).parse(await boardResponse(board, '?content=true'));
    return data.jobs.flatMap(raw => normalizeJob(raw, board, 1500) ?? []);
  }));
  let bytes = 0;
  let omitted = 0;
  const jobs: CareerJob[] = [];
  for (const feed of feeds) {
    if (feed.status !== 'fulfilled') continue;
    for (const job of feed.value) {
      const size = Buffer.byteLength(JSON.stringify(job), 'utf8') + 1;
      if (bytes + size > responseByteLimit) {
        omitted++;
        continue;
      }
      bytes += size;
      jobs.push(job);
    }
  }
  return {
    jobs,
    omitted,
    sources: boards.map((board, index) => ({ employer: sources[board], available: feeds[index].status === 'fulfilled' })),
  };
}

const searchCopy = {
  de: ['Hier sind Treffer aus den erreichbaren Arbeitgeberfeeds.', 'Die erreichbaren Arbeitgeberfeeds liefern für diese Kriterien keine Treffer.', 'Die Arbeitgeberfeeds sind gerade nicht erreichbar.'],
  en: ['Here are results from the available employer feeds.', 'The available employer feeds have no results for these criteria.', 'The employer feeds are currently unavailable.'],
  fr: ['Voici les offres issues des flux employeurs accessibles.', 'Les flux employeurs accessibles ne contiennent aucune offre pour ces critères.', 'Les flux employeurs sont momentanément indisponibles.'],
  it: ['Ecco le offerte degli elenchi di datori di lavoro disponibili.', 'Gli elenchi disponibili non contengono offerte per questi criteri.', 'Gli elenchi dei datori di lavoro non sono al momento disponibili.'],
} as const;

export async function searchCareerJobFeeds(query: string, region: string, locale: ProductLocale) {
  const { jobs, sources, omitted } = await fetchCareerJobFeeds();
  const results = rankCareerJobs(jobs, '', query, region).slice(0, 5).map(({ job, ...ranking }) => ({
    ...ranking, job: { ...job, description: '' },
  }));
  const reply = searchCopy[locale][results.length ? 0 : sources.some(source => source.available) ? 1 : 2];
  return { reply, jobSearch: { results, sources, omitted } };
}
