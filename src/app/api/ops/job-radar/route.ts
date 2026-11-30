import { timingSafeEqual } from 'node:crypto';
import { after, NextRequest, NextResponse } from 'next/server';
import { recordMarginWarning } from '@/lib/server/admin-telemetry';
import { backgroundRadarEnabled, runBackgroundRadar } from '@/lib/server/background-radar';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = secret ? Buffer.from('Bearer ' + secret) : undefined;
  if (!expected || expected.length !== supplied.length || !timingSafeEqual(expected, supplied))
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  after(() => recordMarginWarning().catch(() => console.warn('Motivationsboost margin monitoring unavailable')));
  if (!backgroundRadarEnabled()) return NextResponse.json({ enabled: false });
  try { return NextResponse.json(await runBackgroundRadar()); }
  catch { return NextResponse.json({ error: 'radar_unavailable' }, { status: 503 }); }
}
