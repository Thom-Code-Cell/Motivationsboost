import 'server-only';
import { z } from 'zod/v3';
import type { WebJobResult } from '@/lib/web-job-search';
import { webJobSearchCountries, webJobSearchCredits } from '@/lib/web-job-search';
import { productLocales } from '@/lib/product-locale';
import { reserveAiSpend, settleAiSpend } from './ai-spend-store';

const reservationMicros = 8_000;
const roleOrPlace = z.string().trim().min(2).max(85).regex(/^[\p{L}\p{M}\p{N} .,'â€™+()&/-]+$/u)
  .refine(value => /\p{L}/u.test(value) && !/\b(?:https?|www)\b|\d(?:[ .()-]*\d){6}/i.test(value));

export const webJobSearchInput = z.object({
  role: roleOrPlace,
  place: z.union([z.literal(''), roleOrPlace]),
  country: z.enum(webJobSearchCountries),
  language: z.enum(productLocales),
  creditCost: z.union([z.literal(0), z.literal(webJobSearchCredits)]),
  consent: z.literal(true),
}).strict();

type SearchInput = z.infer<typeof webJobSearchInput>;
const jobTerm = { de: 'Stellenangebot', en: 'job vacancy', fr: 'offre emploi', it: 'offerta lavoro' };

const providerResult = z.object({
  url: z.string().max(2400),
  title: z.string().min(1).max(300),
  description: z.string().max(3000).nullish(),
  page_age: z.string().max(30).nullish(),
});
const providerResponse = z.object({
  type: z.literal('search'),
  web: z.object({ results: z.array(z.unknown()).max(20) }).nullish(),
});

const atsPaths = new Map([
  ['job-boards.greenhouse.io', /^\/[\w-]+\/jobs\/\d+\/?$/i],
  ['boards.greenhouse.io', /^\/[\w-]+\/jobs\/\d+\/?$/i],
  ['jobs.smartrecruiters.com', /^\/[\w-]+\/\d+(?:-[^/]+)?\/?$/i],
  ['jobs.lever.co', /^\/[\w-]+\/[\da-f-]{36}\/?$/i],
  ['jobs.eu.lever.co', /^\/[\w-]+\/[\da-f-]{36}\/?$/i],
  ['jobs.ashbyhq.com', /^\/[\w-]+\/[\da-f-]{36}\/?$/i],
  ['apply.workable.com', /^\/[\w-]+\/j\/[\da-z]+\/?$/i],
]);
const directDetail = /\/(?:jobs?|stellen|vacancies|offres|karriere|careers|positions|job-offers|stellenangebote)\/(?:detail\/)?[^/]*\d[^/]*\/?$/i;
const aggregator = /(?:^|\.)(?:linkedin|indeed|jobrapido|glassdoor|jooble|talent|monster|ziprecruiter|careerjet|jobscout24|jobillico|simplyhired|jobup)\.[a-z.]+$/i;
const expired = /no longer (?:available|accepting applications)|(?:position|vacancy|job|posting) (?:has been |is )?(?:filled|closed|expired)|stelle (?:wurde |ist )?(?:bereits )?(?:besetzt|geschlossen)|(?:inserat|stellenangebot) (?:ist )?abgelaufen|(?:offre|poste) (?:est |a Ã©tÃ© )?(?:expirÃ©e?|pourvu|clÃ´turÃ©e?)|(?:annuncio|offerta) (?:Ã¨ )?(?:scadut[oa]|chius[oa])|posizione (?:giÃ  )?coperta/i;

function resultUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/^(?:[a-z0-9-]+\.)+[a-z]{2,24}$/i.test(url.hostname) || url.hostname === 'jobs.ch' || aggregator.test(url.hostname)) return;
    const ats = atsPaths.get(url.hostname);
    const workday = /\.myworkdayjobs\.com$/i.test(url.hostname) && /\/job\/[^/]+\/[\w-]+/i.test(url.pathname);
    const careerSite = /^(?:careers?|jobs?|karriere|emploi|lavoro)\./i.test(url.hostname);
    if (!(ats ? ats.test(url.pathname) : workday || (careerSite && directDetail.test(url.pathname)))) return;
    url.hash = '';
    url.search = '';
    return url;
  } catch { return; }
}

export function filterWebJobs(results: unknown[], now = Date.now()): WebJobResult[] {
  const seen = new Set<string>();
  const output: WebJobResult[] = [];
  for (const item of results) {
    const parsed = providerResult.safeParse(item);
    if (!parsed.success) continue;
    const { title: rawTitle, description, page_age: publication, url: rawUrl } = parsed.data;
    const title = rawTitle.replace(/<[^>]*>/g, '').trim();
    if (title.length < 5 || expired.test(title + ' ' + (description ?? ''))) continue;
    if (publication) {
      const age = Date.parse(publication);
      if (!Number.isFinite(age) || age < now - 32 * 86_400_000 || age > now + 86_400_000) continue;
    }
    const url = resultUrl(rawUrl);
    if (!url) continue;
    const host = url.hostname.replace(/^boards\.greenhouse\.io$/, 'job-boards.greenhouse.io');
    const key = host + url.pathname.replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push({ title, url: url.toString(), source: url.hostname });
    if (output.length === 10) break;
  }
  return output;
}

export function bravePilotKey(userId: string, now = Date.now()) {
  const deadline = Date.parse(process.env.MOTIVATIONS_BRAVE_PILOT_UNTIL ?? '');
  const allowlisted = (process.env.MOTIVATIONS_BRAVE_PILOT_UIDS ?? '').split(',').some(id => id.trim() === userId);
  if (process.env.MOTIVATIONS_BRAVE_PILOT_MODE !== 'prepaid-no-reload' || !allowlisted ||
      !Number.isFinite(deadline) || deadline <= now || deadline > now + 15 * 86_400_000) return;
  return process.env.BRAVE_SEARCH_API_KEY || undefined;
}

export function bravePilotCreditCost(userId: string) {
  const operator = (process.env.MOTIVATIONS_METRICS_ADMIN_UIDS ?? '').split(',').some(id => id.trim() === userId);
  return operator ? 0 : webJobSearchCredits;
}

export class BraveUnavailable extends Error {}

export async function searchBraveJobs(userId: string, requestId: string, values: SearchInput, key: string) {
  const search = new URL('https://api.search.brave.com/res/v1/web/search');
  search.search = new URLSearchParams({
    q: [values.role, values.place, jobTerm[values.language]].filter(Boolean).join(' '),
    country: values.country, search_lang: values.language, count: '20',
    freshness: 'pm', safesearch: 'strict', spellcheck: 'false', result_filter: 'web', text_decorations: 'false',
  }).toString();
  const spend = await reserveAiSpend(userId, requestId, reservationMicros, {
    credits: webJobSearchCredits, sandbox: false, feature: 'web_job_search', startCreditEligible: false,
    internalSearch: values.creditCost === 0 && bravePilotCreditCost(userId) === 0,
  });
  let results: WebJobResult[];
  try {
    const response = await fetch(search, {
      headers: { Accept: 'application/json', 'X-Subscription-Token': key },
      signal: AbortSignal.timeout(6500), cache: 'no-store', redirect: 'error',
    });
    if (!response.ok) throw new BraveUnavailable();
    results = filterWebJobs(providerResponse.parse(await response.json()).web?.results ?? []);
  } catch {
    // Preserve the worst-case provider cost and the lifetime slot even when the response is ambiguous.
    await settleAiSpend(spend, reservationMicros, true);
    throw new BraveUnavailable();
  }
  await settleAiSpend(spend, reservationMicros, false);
  return results;
}
