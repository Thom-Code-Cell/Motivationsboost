import { NextRequest } from 'next/server';
import { z } from 'zod/v3';
import { requireAppSession } from '@/lib/server/app-session';
import { internalTelemetryEnabled, recordAuthenticatedTelemetry } from '@/lib/server/product-telemetry';
import { isRequestOriginAllowed } from '@/lib/security';
import { browserTelemetryEvents } from '@/lib/site-telemetry';

const input = z.object({ event: z.enum(browserTelemetryEvents) }).strict();
const headers = { 'Cache-Control': 'private, no-store' };
const reply = (status: number) => new Response(null, { status, headers });

export async function POST(request: NextRequest) {
  if (!isRequestOriginAllowed(request.headers.get('origin'), request.headers.get('host'), true)) return reply(403);
  if (!internalTelemetryEnabled()) return reply(404);
  let raw: string;
  try { raw = await request.text(); } catch { return reply(400); }
  if (Buffer.byteLength(raw, 'utf8') > 128) return reply(413);
  let body;
  try { body = input.safeParse(JSON.parse(raw)); } catch { return reply(400); }
  if (!body.success) return reply(400);
  const session = await requireAppSession().catch(() => null);
  if (!session || !('emailVerified' in session.user) || session.user.emailVerified !== true) return reply(401);
  try {
    await recordAuthenticatedTelemetry(body.data.event, session.user.id);
    return reply(204);
  } catch {
    return reply(503);
  }
}
