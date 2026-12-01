import 'server-only';
import { thaSources, findThaSource, validThaId, fetchThaFeed, type ThaBoard } from '@/lib/server/tha-job-feed';
import { load } from 'cheerio';
import { z } from 'zod/v3';
import type { CareerJob } from '@/lib/career-assistant';
import { rankCareerJobs } from '@/lib/career-assistant';
import type { ProductLocale } from '@/lib/product-locale';

const sources = {
  proton: 'Proton', onrunning: 'On', scandit: 'Scandit', databricks: 'Databricks',
} as const;
const swissSources = {
  Swissquote: 'Swissquote', SikaAG: 'Sika', InterIKEAGroup: 'IKEA', SGS: 'SGS',
  Eurofins: 'Eurofins', AFRY: 'AFRY', AccorHotel: 'Accor', METGroup: 'MET Group',
  BoschGroup: 'Bosch', WuestPartner: 'Wüest Partner', Syntegon: 'Syntegon', CERN: 'CERN',
  JYSK: 'JYSK', SIXT: 'SIXT', KanadeviaInova: 'Kanadevia Inova',
  SMGSwissMarketplaceGroup: 'SMG Swiss Marketplace Group',
} as const;
type GreenhouseBoard = keyof typeof sources;
type SwissBoard = keyof typeof swissSources;
type Board = GreenhouseBoard | SwissBoard;
const boards = [...Object.keys(sources), ...Object.keys(swissSources)] as Board[];
const responseByteLimit = 3_500_000;

const listing = z.object({
  id: z.number().int().positive().safe(),
  title: z.string().min(1).max(300),
  absolute_url: z.string().url().max(2048).refine(value => new URL(value).protocol === 'https:'),
  location: z.object({ name: z.string().max(500) }),
  updated_at: z.string().optional(),
  content: z.string().optional(),
});

function normalizeJob(raw: unknown, board: GreenhouseBoard, descriptionLength: number): CareerJob | null {
  const result = listing.safeParse(raw);
  if (!result.success) return null;
  const { id, title, location, absolute_url, updated_at, content } = result.data;
  const description = load(load(content ?? '').text()).text().replace(/\s+/g, ' ').trim().slice(0, descriptionLength);
  return {
    id, board, title, location: location.name, url: absolute_url, updatedAt: updated_at, employer: sources[board], description,
  };
}

const coordinate = z.union([z.number(), z.string().trim().regex(/^-?\d+(?:\.\d+)?$/)])
  .transform(Number).pipe(z.number());
const swissListing = z.object({
  uuid: z.string().uuid(),
  name: z.string().min(1).max(300),
  location: z.object({
    city: z.string().max(160).default(''),
    region: z.string().max(160).optional(),
    country: z.literal('ch'),
    remote: z.boolean().optional(),
    hybrid: z.boolean().optional(),
    latitude: coordinate.pipe(z.number().min(-90).max(90)).nullish(),
    longitude: coordinate.pipe(z.number().min(-180).max(180)).nullish(),
  }),
  releasedDate: z.string().optional(),
  postingUrl: z.string().url().max(2048).optional(),
  id: z.string().regex(/^\d+$/),
  active: z.boolean().optional(),
  jobAd: z.object({ sections: z.object({
    jobDescription: z.object({ text: z.string() }).optional(),
    qualifications: z.object({ text: z.string() }).optional(),
  }).optional() }).optional(),
});

function isGreenhouse(board: Board): board is GreenhouseBoard {
  return Object.hasOwn(sources, board);
}

function normalizeSwissJob(raw: unknown, board: SwissBoard, detail: boolean): CareerJob | null {
  const result = swissListing.safeParse(raw);
  if (!result.success || result.data.active === false) return null;
  const row = result.data;
  const url = new URL(row.postingUrl ?? ('https://jobs.smartrecruiters.com/' + board + '/' + row.id));
  if (url.origin !== 'https://jobs.smartrecruiters.com' || url.username || url.password ||
      url.pathname.split('/')[1]?.toLowerCase() !== board.toLowerCase()) return null;
  const parts = row.jobAd?.sections;
  const description = detail ? [parts?.jobDescription?.text, parts?.qualifications?.text]
    .filter(Boolean).map(html => load(html!).text()).join('\n\n').slice(0, 6500) : '';
  const location = [row.location.city, row.location.region, 'CH', row.location.remote ? 'Remote' : row.location.hybrid ? 'Hybrid' : null]
    .filter(Boolean).join(', ');
  return { id: row.uuid, board, title: row.name, location, url: url.origin + url.pathname,
    updatedAt: row.releasedDate, employer: swissSources[board], description,
    latitude: row.location.latitude ?? undefined, longitude: row.location.longitude ?? undefined };
}

async function boardResponse(board: Board, id?: string) {
  const greenhouse = isGreenhouse(board);
  const root = greenhouse
    ? 'https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs'
    : 'https://api.smartrecruiters.com/v1/companies/' + board + '/postings';
  // This board's full collection exceeds the cache limit. Load its description when the user selects a job.
  const listQuery = greenhouse ? (board === 'databricks' ? '' : '?content=true') : '?country=ch&destination=PUBLIC&limit=100';
  const url = root + (id ? '/' + id : listQuery);
  const response = await fetch(url, { next: { revalidate: id ? 300 : 900 }, redirect: 'error', signal: AbortSignal.timeout(6500) });
  if (response.status === 404 && id) return null;
  if (!response.ok) throw new Error('Job board unavailable');
  return response.json() as Promise<unknown>;
}

export function isCareerBoard(board: string): board is Board | ThaBoard {
  return Object.hasOwn(sources, board) || Object.hasOwn(swissSources, board) || !!findThaSource(board);
}

export function validCareerJobId(board: Board | ThaBoard, id: string) {
  if (board.startsWith('tha:')) return !!findThaSource(board) && validThaId(id);
  return isGreenhouse(board as Board) ? /^[1-9]\d{0,15}$/.test(id) && Number.isSafeInteger(Number(id)) : z.string().uuid().safeParse(id).success;
}

export async function fetchCareerJob(board: Board | ThaBoard, id: string) {
  if (!validCareerJobId(board, id)) return null;
  if (board.startsWith('tha:')) {
    const source = findThaSource(board);
    if (!source) return null;
    return (await fetchThaFeed(source)).jobs.find(job => job.id === id) ?? null;
  }
  const existing = board as Board;
  const raw = await boardResponse(existing, id);
  const job = isGreenhouse(existing) ? normalizeJob(raw, existing, 6500) : normalizeSwissJob(raw, existing, true);
  return String(job?.id) === id ? job : null;
}

async function readBoard(board: Board) {
  const raw = await boardResponse(board);
  if (isGreenhouse(board)) {
    const { jobs } = z.object({ jobs: z.array(z.unknown()) }).parse(raw);
    return { jobs: jobs.flatMap(item => normalizeJob(item, board, 1500) ?? []), omitted: 0 };
  }
  const data = z.object({ content: z.array(z.unknown()), totalFound: z.number().int().nonnegative() }).parse(raw);
  return { jobs: data.content.flatMap(item => normalizeSwissJob(item, board, false) ?? []),
    omitted: Math.max(0, data.totalFound - data.content.length) };
}

export async function fetchCareerJobFeeds() {
  const approved = thaSources();
  const [feeds, thaFeeds] = await Promise.all([Promise.allSettled(boards.map(readBoard)), Promise.allSettled(approved.map(fetchThaFeed))]);
  let bytes = 0;
  let omitted = 0;
  const jobs: CareerJob[] = [];
  // Reserve room for each employer before reading the larger international feeds.
  for (const feed of [...thaFeeds, ...feeds.slice(Object.keys(sources).length), ...feeds.slice(0, Object.keys(sources).length)]) {
    if (feed.status !== 'fulfilled') continue;
    omitted += feed.value.omitted;
    for (const job of feed.value.jobs) {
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
    sources: [...boards.map((board, index) => ({
      employer: isGreenhouse(board) ? sources[board] : swissSources[board],
      available: feeds[index].status === 'fulfilled',
    })), ...approved.map((source, index) => ({ board: source.board, employer: source.employer, available: thaFeeds[index].status === 'fulfilled' }))],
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
