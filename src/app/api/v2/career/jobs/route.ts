import { NextResponse } from 'next/server';
import { z } from 'zod/v3';
import { requireAppSession } from '@/lib/server/app-session';
import { load } from 'cheerio';
import { publicProductApproved } from '@/lib/public-product';

const sources = [
  ['proton', 'Proton'], ['onrunning', 'On'], ['scandit', 'Scandit'], ['databricks', 'Databricks'],
] as const;

const listing = z.object({
  title: z.string().min(1).max(300),
  absolute_url: z.string().url().max(2048).refine(value => new URL(value).protocol === 'https:'),
  location: z.object({ name: z.string().max(500) }),
  updated_at: z.string().optional(),
});

export async function GET() {
  const isolatedPreview = process.env.VERCEL_ENV === 'preview' && process.env.MOTIVATIONS_NEON_BRANCH_PREVIEW === 'true';
  if (!publicProductApproved() && !isolatedPreview) return new NextResponse(null, { status: 404 });
  let session;
  try { session = await requireAppSession(); } catch { return new NextResponse(null, { status: 401 }); }
  if (!('emailVerified' in session.user) || session.user.emailVerified !== true) return new NextResponse(null, { status: 403 });
  try {
    const feeds = await Promise.allSettled(sources.map(async ([board, employer]) => {
      const url = 'https://boards-api.greenhouse.io/v1/boards/' + board + '/jobs?content=true';
      const response = await fetch(url, { next: { revalidate: 900 }, redirect: 'error', signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error('Job board unavailable');
      const data = z.object({ jobs: z.array(z.unknown()) }).parse(await response.json());
      return data.jobs.flatMap(raw => {
        const result = listing.safeParse(raw);
        if (!result.success) return [];
        const { title, location, absolute_url, updated_at } = result.data;
        const description = z.object({ content: z.string().optional() }).safeParse(raw);
        return [{ title, location: location.name, url: absolute_url, updatedAt: updated_at, employer,
          description: description.success ? load(load(description.data.content ?? '').text()).text().replace(/\s+/g, ' ').trim().slice(0, 6500) : '' }];
      });
    }));
    return NextResponse.json({
      jobs: feeds.flatMap(feed => feed.status === 'fulfilled' ? feed.value : []),
      sources: sources.map(([, employer], index) => ({ employer, available: feeds[index].status === 'fulfilled' })),
    }, { status: feeds.some(feed => feed.status === 'fulfilled') ? 200 : 502, headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}
