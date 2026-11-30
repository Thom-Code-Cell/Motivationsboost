import { NextRequest, NextResponse } from 'next/server';
import { requireAppSession } from '@/lib/server/app-session';
import { publicProductApproved } from '@/lib/public-product';
import { fetchCareerJob, fetchCareerJobFeeds, isCareerBoard } from '@/lib/server/career-jobs';

const headers = { 'Cache-Control': 'private, no-store' };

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
    if (!board || !isCareerBoard(board) || !id || !/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) {
      return new NextResponse(null, { status: 400, headers });
    }
    try {
      const job = await fetchCareerJob(board, Number(id));
      return job ? NextResponse.json({ job }, { headers }) : new NextResponse(null, { status: 404, headers });
    } catch {
      return new NextResponse(null, { status: 502, headers });
    }
  }

  const result = await fetchCareerJobFeeds();
  return NextResponse.json(result, { status: result.sources.some(source => source.available) ? 200 : 502, headers });
}
