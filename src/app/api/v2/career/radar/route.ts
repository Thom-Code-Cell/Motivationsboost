import { NextRequest, NextResponse } from 'next/server';
import { backgroundRadarInput } from '@/lib/background-radar';
import { isRequestOriginAllowed } from '@/lib/security';
import { requireAppSession } from '@/lib/server/app-session';
import { backgroundRadarEmailEnabled, backgroundRadarEnabled, deleteRadar, readRadar, saveRadar } from '@/lib/server/background-radar';
import { takeRequestSlot } from '@/lib/server/request-rate';

const reply = (status: number, body: object = {}) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function verifiedUser() {
  const session = await requireAppSession().catch(() => null);
  return session && 'emailVerified' in session.user && session.user.emailVerified ? session.user.id : null;
}

function sameOrigin(request: NextRequest) {
  return isRequestOriginAllowed(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production');
}

export async function GET() {
  if (!backgroundRadarEnabled()) return reply(404);
  const userId = await verifiedUser();
  if (!userId) return reply(401);
  try { return reply(200, { settings: await readRadar(userId), emailAvailable: backgroundRadarEmailEnabled() }); }
  catch { return reply(503); }
}

export async function PUT(request: NextRequest) {
  if (!sameOrigin(request)) return reply(403);
  if (!backgroundRadarEnabled()) return reply(404);
  const userId = await verifiedUser();
  if (!userId) return reply(401);
  const raw = await request.text().catch(() => '');
  if (Buffer.byteLength(raw, 'utf8') > 900) return reply(413);
  const parsed = backgroundRadarInput.safeParse(await new Response(raw).json().catch(() => null));
  if (!parsed.success) return reply(400);
  try {
    if (!await takeRequestSlot('motivationsboost:radar-setting:' + userId, 4)) return reply(429);
    if (!await saveRadar(userId, parsed.data)) return reply(409);
    return reply(200, { settings: await readRadar(userId), emailAvailable: backgroundRadarEmailEnabled() });
  } catch { return reply(503); }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return reply(403);
  const userId = await verifiedUser();
  if (!userId) return reply(401);
  try { await deleteRadar(userId); return new NextResponse(null, { status: 204 }); }
  catch { return reply(503); }
}
