import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import type { CareerJob } from '@/lib/career-assistant';
import { download } from '@/lib/server/job-posting';

export type ThaBoard = `tha:${string}`;
export type ThaSource = { board: ThaBoard; employer: string; url: string };
type Obj = Record<string, unknown>;
function obj(value: unknown): Obj | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Obj : undefined;
}
function text(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function httpsUrl(value: unknown, base?: string): URL | undefined {
  if (typeof value !== 'string' || value.length > 2048) return;
  try {
    const url = new URL(value, base);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return;
    return url;
  } catch { return; }
}
// Only administrator-approved public feeds. Never accept a URL from a search request.
export function thaSources(raw = process.env.MOTIVATIONS_THA_JOB_FEEDS): ThaSource[] {
  if (!raw || raw.length > 16000) return [];
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(data) || data.length > 8) return [];
  const result: ThaSource[] = [];
  const seen = new Set<string>();
  for (const item of data) {
    const source = obj(item);
    if (!source || source.approved !== true) continue;
    const id = text(source.id, 64), employer = text(source.employer, 160);
    const url = httpsUrl(source.url);
    if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(id) || !employer || !url || url.search || seen.has(id)) continue;
    seen.add(id);
    result.push({ board: `tha:${id}`, employer, url: url.href });
  }
  return result;
}

export function findThaSource(board: string) {
  return thaSources().find(source => source.board === board);
}
export function validThaId(id: string) { return /^[a-f0-9]{64}$/.test(id); }

function expiry(value: unknown): number {
  if (typeof value !== 'string') return NaN;
  // Date-only expiry is conservatively interpreted at the start of that UTC day.
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return NaN;
  const day = value.slice(0, 10);
  const dayTime = Date.parse(day);
  if (!Number.isFinite(dayTime) || new Date(dayTime).toISOString().slice(0, 10) !== day) return NaN;
  return Date.parse(value);
}
function plain(value: unknown, max: number) {
  if (typeof value !== 'string') return '';
  const $ = load(value.slice(0, 50000));
  $('script,style,noscript,iframe').remove();
  return $('body').text().replace(/\s+/g, ' ').trim().slice(0, max);
}
export function parseThaFeed(raw: string, source: ThaSource, now = Date.now()): CareerJob[] {
  if (Buffer.byteLength(raw, 'utf8') > 1_000_000) throw new Error('Job feed exceeds limit');
  const parsed: unknown = JSON.parse(raw);
  const root = new URL(source.url);
  const queue: unknown[] = Array.isArray(parsed) ? parsed.slice(0, 100) : [parsed];
  const results: CareerJob[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < queue.length && i < 400 && results.length < 100; i++) {
    const row = obj(queue[i]);
    if (!row) continue;
    const types = Array.isArray(row['@type']) ? row['@type'] : [row['@type']];
    if (types.includes('JobPosting') || types.includes('https://schema.org/JobPosting')) {
      const until = expiry(row.validThrough);
      const posted = expiry(row.datePosted);
      if (!Number.isFinite(until) || until <= now || !Number.isFinite(posted) || posted > now || posted >= until) continue;
      const url = httpsUrl(row.url, source.url);
      const title = plain(row.title, 300), description = plain(row.description, 6500);
      const org = obj(row.hiringOrganization);
      if (!url || url.origin !== root.origin || url.search || !title || description.length < 50 ||
          text(org?.name, 160) !== source.employer || seen.has(url.href)) continue;
      const locations = Array.isArray(row.jobLocation) ? row.jobLocation.slice(0, 8) : [row.jobLocation];
      const location = locations.map(item => {
        const a = obj(obj(item)?.address);
        return [text(a?.addressLocality, 160), text(a?.addressRegion, 160), text(a?.addressCountry, 40)].filter(Boolean).join(', ');
      }).filter(Boolean).join('; ').slice(0, 500);
      if (!location) continue;
      seen.add(url.href);
      results.push({ id: createHash('sha256').update(url.href).digest('hex'), board: source.board,
        employer: source.employer, title, description, location, url: url.href, updatedAt: new Date(posted).toISOString(), validThrough: new Date(until).toISOString() });
      continue;
    }
    for (const key of ['@graph', 'itemListElement']) {
      if (Array.isArray(row[key])) queue.push(...(row[key] as unknown[]).slice(0, 100));
    }
    if (obj(row.item)) queue.push(row.item);
  }
  return results;
}

export async function fetchThaFeed(source: ThaSource) {
  // Existing DNS-pinned, size/time-bounded HTTPS transport; restrict every redirect to the approved origin.
  const raw = await download(source.url, 0, new URL(source.url).origin);
  return { jobs: parseThaFeed(raw, source), omitted: 0 };
}
