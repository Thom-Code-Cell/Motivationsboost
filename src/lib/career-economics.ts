import { z } from 'zod/v3';
import { chfMicrosPerCredit, freeStartCredits, PLANS, type PlanId } from './plans';

const micros = z.number().int().min(0).max(1_000_000_000);
const basisPoints = z.number().int().min(0).max(10_000);
const directCosts = z.object({
  vatBps: basisPoints,
  paymentFeeMicros: micros,
  fxRiskMicros: micros,
  searchMicros: micros,
  automationMicros: micros,
  infrastructureMicros: micros,
  failureMicros: micros,
  acquisitionMicros: micros,
}).strict();
export type DirectCosts = z.infer<typeof directCosts>;

export function assessPlanEconomics(plan: PlanId, inputs: DirectCosts, creditUseBps = 10_000) {
  const offer = PLANS[plan];
  const credits = offer.limit * (offer.interval === 'P1Y' ? 12 : 1);
  const grossMicros = offer.amount * 10_000;
  const netMicros = Math.floor(grossMicros * 10_000 / (10_000 + inputs.vatBps));
  const aiMicros = Math.ceil(credits * creditUseBps / 10_000) * chfMicrosPerCredit;
  const { vatBps: _, ...direct } = inputs;
  const variableMicros = aiMicros + Object.values(direct).reduce((sum, amount) => sum + amount, 0);
  const contributionMicros = netMicros - variableMicros;
  return { credits, grossMicros, netMicros, aiMicros, variableMicros, contributionMicros,
    permitsRelease: variableMicros <= Math.floor(netMicros / 5) };
}

const units = z.number().int().min(0).max(100_000);
const costPerPlan = z.object({
  weekly: directCosts, monthly: directCosts, yearly: directCosts, poweruser: directCosts,
  credits_small: directCosts, credits_large: directCosts,
}).strict();
const volumes = z.object({
  weekly: units, monthly: units, yearly: units, poweruser: units, credits_small: units, credits_large: units,
}).strict();
const evidence = z.object({
  sourceReference: z.string().trim().min(1).max(300),
  approvedUntil: z.string().datetime({ offset: true }),
  costs: costPerPlan,
  volumes,
  freeAccounts: units,
  freeAdditionalCostMicrosPerAccount: micros,
}).strict();
type CommercialEvidence = z.infer<typeof evidence>;

export function assessCareerEconomics(input: CommercialEvidence) {
  const plans = Object.keys(PLANS) as PlanId[];
  const offers = Object.fromEntries(plans.map(plan => [plan, assessPlanEconomics(plan, input.costs[plan])])) as
    Record<PlanId, ReturnType<typeof assessPlanEconomics>>;
  const netMicros = plans.reduce((sum, plan) => sum + offers[plan].netMicros * input.volumes[plan], 0);
  const paidCostsMicros = plans.reduce((sum, plan) => sum + offers[plan].variableMicros * input.volumes[plan], 0);
  const freeCostsMicros = input.freeAccounts * (freeStartCredits * chfMicrosPerCredit + input.freeAdditionalCostMicrosPerAccount);
  const contributionMicros = netMicros - paidCostsMicros - freeCostsMicros;
  return { offers, netMicros, paidCostsMicros, freeCostsMicros, contributionMicros,
    permitsRelease: netMicros > 0 && input.freeAccounts > 0 && paidCostsMicros + freeCostsMicros <= Math.floor(netMicros / 5) &&
      plans.every(plan => offers[plan].permitsRelease) };
}

export function isCareerEconomicsApproved(raw: string | undefined, now = Date.now()) {
  if (!raw) return false;
  try {
    const parsed = evidence.safeParse(JSON.parse(raw));
    return parsed.success && Date.parse(parsed.data.approvedUntil) > now && assessCareerEconomics(parsed.data).permitsRelease;
  } catch {
    return false;
  }
}

/** Keep the one-time letter available while the additional starter actions await release. */
export function flexibleStarterApproved() {
  return process.env.VERCEL_ENV !== 'production' ||
    isCareerEconomicsApproved(process.env.MOTIVATIONS_CAREER_ECONOMICS_APPROVAL);
}
