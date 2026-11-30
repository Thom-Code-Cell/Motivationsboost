import { expect, it, vi } from 'vitest';
import { assessPlanEconomics, flexibleStarterApproved, isCareerEconomicsApproved } from '@/lib/career-economics';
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
    expect(full.permitsRelease).toBe(true);
    expect(assessPlanEconomics(plan, { ...testCosts, failureMicros: full.netMicros }).permitsRelease).toBe(false);
  }
});

it('fails closed on absent or expired evidence, unprofitable tariffs and excessive FREE acquisition', () => {
  const base = {
    sourceReference: 'synthetic-test-only', approvedUntil: '2030-12-31T00:00:00Z',
    costs: Object.fromEntries(plans.map(plan => [plan, testCosts])),
    volumes: Object.fromEntries(plans.map(plan => [plan, 100])),
    freeAccounts: 300, freeAdditionalCostMicrosPerAccount: 30_000,
  };
  const now = Date.parse('2030-01-01T00:00:00Z');
  const approved = (input: unknown) => isCareerEconomicsApproved(JSON.stringify(input), now);
  expect(isCareerEconomicsApproved(undefined, now)).toBe(false);
  expect(approved(base)).toBe(true);
  expect(approved({ ...base, approvedUntil: '2029-01-01T00:00:00Z' })).toBe(false);
  expect(approved({ ...base, freeAccounts: 100_000 })).toBe(false);
  expect(approved({ ...base, costs: { ...base.costs, yearly: { ...testCosts, paymentFeeMicros: 30_000_000 } } })).toBe(false);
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
