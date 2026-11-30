import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod/v3';
import { isRequestOriginAllowed } from '@/lib/security';
import { publicProductApproved } from '@/lib/public-product';
import { requireAppSession } from '@/lib/server/app-session';
import { takeRequestSlot } from '@/lib/server/request-rate';

const catalog = 'https://opendata.caissedesdepots.fr';
const dataset = 'moncompteformation_catalogueformation';
const fields = ['numero_formation', 'intitule_formation', 'nom_of', 'nom_region', 'date_extract', 'frais_ttc_tot_min',
  'frais_ttc_tot_max', 'nb_session_active', 'nb_session_a_distance', 'nombre_heures_total_min', 'nombre_heures_total_max'];
const number = z.number().nonnegative().finite().nullish();
const entries = z.object({
  results: z.array(z.object({
    numero_formation: z.string().min(1).max(180),
    intitule_formation: z.string().min(1).max(400),
    nom_of: z.string().min(1).max(220),
    nom_region: z.string().max(110).nullish(),
    date_extract: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    nb_session_active: number, nb_session_a_distance: number, frais_ttc_tot_min: number,
    frais_ttc_tot_max: number, nombre_heures_total_min: number, nombre_heures_total_max: number,
  }).passthrough()),
});
const input = z.object({ query: z.string().trim().min(2).max(64).regex(/^[\p{L}\p{N} .+#-]+$/u), remote: z.boolean() }).strict();
const reply = (status: number, body: object = {}) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: NextRequest) {
  if (!isRequestOriginAllowed(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production'))
    return reply(403);
  if (!publicProductApproved() && !(process.env.VERCEL_ENV === 'preview' && process.env.MOTIVATIONS_NEON_BRANCH_PREVIEW === 'true'))
    return reply(404);
  const session = await requireAppSession().catch(() => null);
  if (!session || !('emailVerified' in session.user) || !session.user.emailVerified) return reply(401);
  const raw = await request.text().catch(() => '');
  if (Buffer.byteLength(raw, 'utf8') > 400) return reply(413);
  const parsed = input.safeParse(await new Response(raw).json().catch(() => null));
  if (!parsed.success) return reply(400);
  try {
    if (!await takeRequestSlot('motivationsboost:learning-search:' + session.user.id, 5)) return reply(429);
    const { query, remote } = parsed.data;
    const url = new URL('/api/explore/v2.1/catalog/datasets/' + dataset + '/records', catalog);
    url.search = new URLSearchParams({
      select: fields.join(','), limit: '20',
      where: 'search(intitule_formation, ' + JSON.stringify(query) + ') AND nb_session_active > 0' +
        (remote ? ' AND nb_session_a_distance > 0' : ''),
    }).toString();
    // Terms are shared only after the user submits the training search. Do not attach account data.
    const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (!response.ok) return reply(502);
    const data = entries.parse(await response.json());
    return reply(200, { courses: data.results.map(row => ({
      title: row.intitule_formation, provider: row.nom_of, region: row.nom_region, date: row.date_extract,
      remote: (row.nb_session_a_distance ?? 0) > 0, min: row.frais_ttc_tot_min, max: row.frais_ttc_tot_max,
      minHours: row.nombre_heures_total_min, maxHours: row.nombre_heures_total_max,
      url: catalog + '/explore/dataset/' + dataset + '/table/?' + new URLSearchParams({ q: '"' + row.numero_formation + '"' }),
    })) });
  } catch {
    return reply(502);
  }
}
