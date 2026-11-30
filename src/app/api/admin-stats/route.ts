import { NextResponse } from 'next/server';
import { metricsAdminAllowed, readAdminMetrics } from '@/lib/server/admin-telemetry';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export async function GET() {
  if (!await metricsAdminAllowed()) return NextResponse.json({ error: 'not_found' }, { status: 404, headers });
  try { return NextResponse.json(await readAdminMetrics(), { headers }); }
  catch { return NextResponse.json({ error: 'metrics_unavailable' }, { status: 503, headers }); }
}
