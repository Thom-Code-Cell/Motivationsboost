import { NextRequest, NextResponse } from 'next/server';
import { load } from 'cheerio';
import { z } from 'zod/v3';
import { requireAppSession } from '@/lib/server/app-session';
import { publicProductApproved } from '@/lib/public-product';
import type { CareerJob } from '@/lib/career-assistant';

const sources = {
  proton: 'Proton', onrunning: 'On', scandit: 'Scandit', databricks: 'Databricks',
} as const;
type Board = keyof typeof sources;
const headers = { 'Cache-Control': 'private, no-store' };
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

export async function GET(request: NextRequest) {
  const isolatedPreview = process.env.VERCEL_ENV === 'preview' && process.env.MOTIVATIONS_NEON_BRANCH_PREVIEW === 'true';
  if (!publicProductApproved() && !isolatedPreview) return new NextResponse(null, { status: 404, headers });
  let session;
  try { session = await requireAppSession(); } catch { return new NextResponse(null, { status: 401, headers }); }
  if (!('emailVerified' in session.user) || session.user.emailVerified !== true) return new NextResponse(null, { status: 403, headers });

  const { searchParams } = request.nextUrl;
  if (searchParams.has('board') || searchParams.has('id')) {
    const board = searchParams.get('board');
    const id = searchParams.get('id');
    if (!board || !Object.hasOwn(sources, board) || !id || !/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return new NextResponse(null, { status: 400, headers });
    }
    try {
      const job = normalizeJob(await boardResponse(board as Board, '/' + id), board as Board, 6500);
      return job && job.id === Number(id) ? NextResponse.json({ job }, { headers }) : new NextResponse(null, { status: 404, headers });
    } catch {
      return new NextResponse(null, { status: 502, headers });
    }
  }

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
  return NextResponse.json({
    jobs,
    omitted,
    sources: boards.map((board, index) => ({ employer: sources[board], available: feeds[index].status === 'fulfilled' })),
  }, { status: feeds.some(feed => feed.status === 'fulfilled') ? 200 : 502, headers });
}
