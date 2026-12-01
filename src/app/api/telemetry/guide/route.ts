import { NextRequest } from 'next/server';
import { z } from 'zod/v3';
import { checkIds, guideIds } from '@/lib/career-guides';
import { requireAppSession } from '@/lib/server/app-session';
import { databasePool } from '@/lib/server/postgres';
import { internalTelemetryEnabled } from '@/lib/server/product-telemetry';
import { isRequestOriginAllowed } from '@/lib/security';

const payload = z.object({ topic: z.enum(guideIds), completedCheck: z.boolean(), at: z.number().int().positive() }).strict();
const reply = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: NextRequest) {
  if (!isRequestOriginAllowed(request.headers.get('origin'), request.headers.get('host'), true)) return reply(403);
  if (!internalTelemetryEnabled()) return reply(404);
  const text = await request.text().catch(() => '');
  if (Buffer.byteLength(text) > 160) return reply(413);
  let detail;
  try { detail = payload.parse(JSON.parse(text)); } catch { return reply(400); }
  const now = Date.now();
  if (detail.at > now || now - detail.at >= 7 * 86_400_000 ||
      (detail.completedCheck && !checkIds.some(topic => topic === detail.topic))) return reply(400);
  const session = await requireAppSession().catch(() => null);
  if (!session || !('emailVerified' in session.user) || !session.user.emailVerified) return reply(401);
  try {
    await databasePool().query(`
      WITH expired AS (DELETE FROM product_guide_attribution WHERE recorded_at < now() - interval '180 days')
      INSERT INTO product_guide_attribution (user_id,topic,completed_check)
      SELECT id, $2, $3 FROM "user"
      WHERE id=$1 AND "emailVerified" AND "createdAt" >= to_timestamp($4::double precision/1000)
        AND "createdAt" <= now() AND "createdAt" >= now() - interval '7 days'
      ON CONFLICT (user_id) DO NOTHING`, [session.user.id, detail.topic, detail.completedCheck, detail.at]);
    return reply(204);
  } catch { return reply(503); }
}
