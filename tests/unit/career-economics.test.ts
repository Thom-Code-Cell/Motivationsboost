import { expect, it, vi } from 'vitest';
import { assessCareerEconomics, assessPlanEconomics, flexibleStarterApproved, isCareerEconomicsApproved } from '@/lib/career-economics';
import { chfMicrosPerCredit, freeStartCredits, maximumCostPerCreditMicros, PLANS, type PlanId } from '@/lib/plans';

const testCosts = {
  vatBps: 810, paymentFeeMicros: 200_000, fxRiskMicros: 20_000, searchMicros: 0,
  automationMicros: 20_000, infrastructureMicros: 30_000, failureMicros: 20_000, acquisitionMicros: 50_000,
};
const plans = Object.keys(PLANS) as PlanId[];

it('checks normal, intensive and full use for every actual offer', () => {
  expect(chfMicrosPerCredit).toBeLessThanOrEqual(maximumCostPerCreditMicros);
  expect(freeStartCredits * chfMicrosPerCredit).toBeLessThanOrEqual(60_000);
  for (const plan of plans) {
    const [normal, intensive, full] = [4000, 7500, 10_000].map(use => assessPlanEconomics(plan, testCosts, use));
    expect(normal.aiMicros).toBeLessThanOrEqual(intensive.aiMicros);
    expect(intensive.aiMicros).toBeLessThanOrEqual(full.aiMicros);
    expect(full.grossMicros).toBe(PLANS[plan].amount * 10_000);
    expect(full.credits).toBe(PLANS[plan].limit * (plan === 'yearly' ? 12 : 1));
    expect(full.meetsMarginTarget).toBe(true);
    expect(assessPlanEconomics(plan, { ...testCosts, failureMicros: full.netMicros }).meetsMarginTarget).toBe(false);
  }
});

it('keeps dated approval separate from the advisory margin target for plans and FREE portfolios', () => {
  const base = {
    sourceReference: 'synthetic-test-only', approvedUntil: '2030-12-31T00:00:00Z',
    costs: Object.fromEntries(plans.map(plan => [plan, testCosts])) as Record<PlanId, typeof testCosts>,
    volumes: Object.fromEntries(plans.map(plan => [plan, 100])) as Record<PlanId, number>,
    freeAccounts: 300, freeAdditionalCostMicrosPerAccount: 30_000,
  };
  const now = Date.parse('2030-01-01T00:00:00Z');
  const approved = (input: unknown) => isCareerEconomicsApproved(JSON.stringify(input), now);
  expect(isCareerEconomicsApproved(undefined, now)).toBe(false);
  expect(approved(base)).toBe(true);
  expect(approved({ ...base, approvedUntil: '2029-01-01T00:00:00Z' })).toBe(false);
  expect(approved({ ...base, sourceReference: '' })).toBe(false);
  const scenario = {
    ...base, freeAccounts: 100_000,
    costs: { ...base.costs, credits_small: { ...testCosts, paymentFeeMicros: 1_300_000 } },
  };
  const result = assessCareerEconomics(scenario);
  expect(result.offers.credits_small.meetsMarginTarget).toBe(false);
  expect(result.meetsMarginTarget).toBe(false);
  expect(approved(scenario)).toBe(true);
});

it('withholds flexible starter actions in production until the economics profile passes', () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('MOTIVATIONS_CAREER_ECONOMICS_APPROVAL', '');
  try {
    expect(flexibleStarterApproved()).toBe(false);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(flexibleStarterApproved()).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});
