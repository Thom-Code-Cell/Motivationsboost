import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ session: vi.fn(), reserve: vi.fn(), settle: vi.fn(), provider: vi.fn(), search: vi.fn() }));
vi.mock('@/lib/server/career-jobs', () => ({ searchCareerJobFeeds: mocks.search }));
vi.mock('@/lib/server/app-session', () => ({ requireAppSession: mocks.session }));
vi.mock('@/lib/server/ai-spend-store', () => ({
  AiSpendBlocked: class extends Error {}, DuplicateAiRequest: class extends Error {},
  reserveAiSpend: mocks.reserve, settleAiSpend: mocks.settle, commercialAiBudgetLimit: () => 10_000_000,
}));
vi.mock('@/lib/server/openai-client', async source => ({
  ...await source<typeof import('@/lib/server/openai-client')>(),
  callOpenAI: mocks.provider, hasCurrentAiApproval: () => true, openAIKeyConfigured: () => true,
}));
import { POST } from '@/app/api/v2/career/route';
import { PaidPassRequired } from '@/lib/server/ai-credits';
import { attributablePayout } from '@/lib/server/payrexx-ai-revenue';
import { letterStyleHints } from '@/lib/letter-style-review';
import { gradeCareerMatch } from '@/lib/career-match';

const application = {
  cv: 'Fiktiver Lebenslauf mit dokumentierten Erfahrungen.',
  job: 'Beispielstelle bei einem synthetischen Betrieb im Raum Zürich.',
  motivation: 'Ich möchte das neue Lager gemeinsam mit dem Team strukturieren.',
  example: 'Im Musterlager waren die Übergaben uneinheitlich.',
  action: 'Ich habe eine einfache Liste eingeführt.',
  result: 'Die offenen Aufgaben waren in der Liste sichtbar.',
  contribution: 'Ich möchte die Übergabe gemeinsam dokumentieren.',
};

function request(data: unknown) {
  return new NextRequest('https://example.test/api/v2/career', {
    method: 'POST',
    headers: { origin: 'https://example.test', host: 'example.test', 'Idempotency-Key': '1903a750-9a75-4e55-afe0-9e2316cea891' },
    body: JSON.stringify(data),
  });
}

const dossier = { action: 'dossier', language: 'de', creditCost: 6, consent: true, application };

beforeEach(() => {
  vi.stubEnv('PUBLIC_SITE_LAUNCHED', 'true');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://motivationsboost.th-analytica.com');
  mocks.session.mockResolvedValue({ user: { id: 'synthetic', emailVerified: true } });
  mocks.reserve.mockResolvedValue('synthetic-receipt');
  mocks.settle.mockResolvedValue(undefined);
});
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });

it('checks verified account, consent and weekly or subscription eligibility before generation', async () => {
  mocks.session.mockResolvedValueOnce({ user: { id: 'synthetic', emailVerified: false } });
  expect((await POST(request(dossier))).status).toBe(403);
  expect((await POST(request({ ...dossier, consent: false }))).status).toBe(400);
  expect(mocks.reserve).not.toHaveBeenCalled();
  mocks.reserve.mockRejectedValueOnce(new PaidPassRequired());
  expect((await POST(request(dossier))).status).toBe(403);
  expect(mocks.reserve.mock.calls[0][3]).toMatchObject({ requiresPaidPass: true, startCreditEligible: false, credits: 6, action: 'dossier' });
  expect(mocks.provider).not.toHaveBeenCalled();
});

it('assembles editable documents from the applicant text and selected IDs', async () => {
  mocks.provider.mockResolvedValueOnce(Response.json({
    status: 'completed', output_text: JSON.stringify({ evidenceIds: ['e1'] }),
    usage: { input_tokens: 1000, output_tokens: 100 },
  }));
  const response = await POST(request(dossier));
  expect(response.status).toBe(200);
  const { dossier: result } = await response.json();
  expect(Object.keys(result)).toEqual(['cv','letter','email','review']);
  expect(result.cv).toBe(application.cv);
  expect(result.letter).toContain(application.action);
  expect(result.letter).toContain(application.result);
  expect(mocks.provider.mock.calls[0][1].input).not.toContain(application.cv);
  mocks.provider.mockResolvedValueOnce(Response.json({
    status: 'completed', output_text: JSON.stringify({ evidenceIds: ['e0'], fabricated: 'unauthorised result' }),
    usage: { input_tokens: 1000, output_tokens: 100 },
  }));
  expect((await POST(request(dossier))).status).toBe(502);
  expect(mocks.settle).toHaveBeenLastCalledWith('synthetic-receipt', expect.any(Number), true);
});

it('executes only a validated job search after reserving the single provider call', async () => {
  const chat = {
    action: 'chat', language: 'de', creditCost: 1, consent: true, topic: 'general', starter: true,
    cv: 'Legacy CV field must never reach the provider',
    history: [{ role: 'user', text: 'Suche Stellen für Disposition in Bern.' }],
  };
  const result = { reply: 'Betriebsmeldung', jobSearch: { results: [], sources: [], omitted: 0 } };
  const usage = { input_tokens: 300, output_tokens: 30 };
  mocks.search.mockResolvedValue(result);
  mocks.provider.mockResolvedValueOnce(Response.json({ status: 'completed', usage, output: [
    { type: 'function_call', name: 'search_employer_feeds', arguments: '{"query":"Disposition","region":"Bern"}' },
  ] }));
  const response = await POST(request(chat));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(result);
  expect(mocks.provider).toHaveBeenCalledTimes(1);
  expect(mocks.provider.mock.calls[0][1].input).not.toContain(chat.cv);
  expect(mocks.reserve.mock.invocationCallOrder[0]).toBeLessThan(mocks.provider.mock.invocationCallOrder[0]);
  expect(mocks.reserve.mock.calls[0][3]).toMatchObject({ starterOnly: true, requiresPaidPass: false, credits: 1 });
  expect(mocks.search).toHaveBeenCalledExactlyOnceWith('Disposition', 'Bern', 'de');
  expect(mocks.settle).toHaveBeenLastCalledWith('synthetic-receipt', expect.any(Number), false);

  mocks.provider.mockResolvedValueOnce(Response.json({ status: 'completed', usage, output: [
    { type: 'function_call', name: 'search_employer_feeds', arguments: '{"query":"Disposition","region":"Bern","url":"https://example.test"}' },
  ] }));
  expect((await POST(request(chat))).status).toBe(502);
  expect(mocks.search).toHaveBeenCalledTimes(1);
  expect(mocks.settle).toHaveBeenLastCalledWith('synthetic-receipt', expect.any(Number), true);
});

it('blocks an unapproved paid expansion before reservation and identifies a FREE match as three credits', async () => {
  const match = {
    action: 'match', language: 'de', consent: true, creditCost: 2,
    excerpts: { vacancy: 'Wir suchen Logistiker mit Dispositionserfahrung.', evidence: 'Synthetischer Nachweis über Disposition.' },
  };
  expect((await POST(request(match))).status).toBe(503);
  expect(mocks.reserve).not.toHaveBeenCalled();
  mocks.provider.mockResolvedValueOnce(Response.json({ status: 'completed', output_text: '{"requirements":[]}',
    usage: { input_tokens: 600, output_tokens: 60 } }));
  expect((await POST(request({ ...match, starter: true, creditCost: 3 }))).status).toBe(200);
  expect(mocks.reserve.mock.calls[0][3]).toMatchObject({ starterOnly: true, feature: 'match', credits: 3 });
});

it('scores only requirements quoted from the vacancy and downgrades fabricated evidence', () => {
  const vacancy = 'Zwingend: Disposition von Gütern. Vorteil: Englisch. Weiterbildung in Logistik erwünscht.';
  const evidence = 'Disposition von Gütern. Englisch B1.';
  const result = gradeCareerMatch(JSON.stringify({ requirements: [
    { quote: 'Disposition von Gütern', priority: 'required', level: 'supported', evidence: 'Disposition von Gütern' },
    { quote: 'Englisch', priority: 'preferred', level: 'partial', evidence: 'Englisch B1' },
    { quote: 'Weiterbildung in Logistik', priority: 'preferred', level: 'supported', evidence: 'Erfundener Abschluss' },
    { quote: 'Nicht im Inserat', priority: 'required', level: 'supported', evidence: 'Englisch B1' },
  ] }), vacancy, evidence);
  expect(result?.score).toBe(70);
  expect(result?.requirements.map(item => item.level)).toEqual(['supported', 'partial', 'unproven']);
  expect(result?.requirements[2].evidence).toBe('');
});

it('requires a fully attributable payout and recognises attributable corrections and reversals', () => {
  const payout = { uuid: 'payout-1', date: '2030-01-06', currency: 'CHF', status: 'sent', amount: 850 };
  const transaction = { type: 'transaction', transaction: { uuid: 'owned', originalTransactionUuid: null } };
  const adjustment = { type: 'adjustment', transaction: { uuid: 'fee-correction', originalTransactionUuid: 'owned' } };
  const refund = { type: 'transaction-reversal', transaction: { uuid: 'refund', originalTransactionUuid: 'owned' } };
  const ownPayments = new Set(['owned']);
  expect(attributablePayout(payout, [transaction, adjustment], ownPayments)).toBe(850);
  expect(attributablePayout({ ...payout, amount: -890 }, [refund], ownPayments)).toBe(-890);
  expect(attributablePayout(payout, [transaction, { type: 'adjustment', transaction: null }], ownPayments)).toBeNull();
  expect(attributablePayout({ ...payout, status: 'failed' }, [transaction], ownPayments)).toBeNull();
  expect(attributablePayout(payout, [transaction], new Set())).toBeNull();
});

it('names fixable stock phrases, repeated wording and sentence openings', () => {
  const hints = letterStyleHints('Hiermit bewerbe ich mich als Leiter. Ich habe Änderungen gut im Team besprochen. Ich habe Aufgaben gut im Team besprochen.', 'de');
  expect(hints).toEqual(expect.arrayContaining([
    expect.stringContaining('hiermit bewerbe ich mich'),
    expect.stringContaining('gut im team besprochen'),
    expect.stringContaining('ich habe'),
  ]));
});
