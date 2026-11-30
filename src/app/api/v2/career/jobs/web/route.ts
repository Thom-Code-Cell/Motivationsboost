import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod/v3';
import { publicProductApproved } from '@/lib/public-product';
import { isRequestOriginAllowed } from '@/lib/security';
import { requireAppSession } from '@/lib/server/app-session';
import { InsufficientCredits } from '@/lib/server/ai-credits';
import { AiSpendBlocked, DuplicateAiRequest } from '@/lib/server/ai-spend-store';
import { BraveUnavailable, bravePilotCreditCost, bravePilotKey, searchBraveJobs, webJobSearchInput } from '@/lib/server/brave-job-search';

const noStore = { headers: { 'Cache-Control': 'private, no-store' } };
const fail = (error: string, status: number) => NextResponse.json({ error }, { ...noStore, status });

async function verifiedUser() {
  const session = await requireAppSession().catch(() => null);
  if (session && 'emailVerified' in session.user && session.user.emailVerified === true) return session.user.id;
}

export async function GET() {
  if (!publicProductApproved()) return fail('unavailable', 404);
  if (process.env.MOTIVATIONS_BRAVE_PILOT_MODE !== 'prepaid-no-reload' || !process.env.BRAVE_SEARCH_API_KEY)
    return NextResponse.json({ enabled: false }, noStore);
  const user = await verifiedUser();
  if (!user || !bravePilotKey(user)) return NextResponse.json({ enabled: false }, noStore);
  return NextResponse.json({ enabled: true, creditCost: bravePilotCreditCost(user) }, noStore);
}

export async function POST(request: NextRequest) {
  if (!publicProductApproved()) return fail('unavailable', 404);
  if (!isRequestOriginAllowed(request.headers.get('origin'), request.headers.get('host'), process.env.NODE_ENV === 'production'))
    return fail('invalid_origin', 403);
  const user = await verifiedUser();
  const key = user && bravePilotKey(user);
  if (!user || !key) return fail('unavailable', 404);
  const id = z.string().uuid().safeParse(request.headers.get('idempotency-key'));
  if (!id.success) return fail('invalid_input', 400);
  const body = await request.text().catch(() => '');
  if (Buffer.byteLength(body) > 1500) return fail('invalid_input', 413);
  let input;
  try { input = webJobSearchInput.parse(JSON.parse(body)); }
  catch { return fail('invalid_input', 400); }
  if (input.creditCost !== bravePilotCreditCost(user)) return fail('invalid_input', 400);

  try {
    return NextResponse.json({ results: await searchBraveJobs(user, id.data, input, key) }, noStore);
  } catch (error) {
    if (error instanceof DuplicateAiRequest) return fail('duplicate_request', 409);
    if (error instanceof InsufficientCredits) return fail('insufficient_credits', 429);
    if (error instanceof AiSpendBlocked) return fail('pilot_limit', 429);
    if (error instanceof BraveUnavailable) return fail('provider_unavailable', 502);
    return fail('unavailable', 503);
  }
}
