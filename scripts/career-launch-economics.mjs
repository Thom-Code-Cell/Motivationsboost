import { PLANS, chfMicrosPerCredit, freeStartCredits } from '../src/lib/plans.ts';

const vat = 0.081;
// Published Standard rates and deliberately less favourable checkout assumptions.
const cardRate = 0.035;
const cardFixed = 0.30;
const payout = 0.30;
const freeVariable = 0.02;
const conversions = [0.02, 0.05, 0.10, 0.20, 0.33, 0.50];
const freeCost = freeStartCredits * chfMicrosPerCredit / 1e6 + freeVariable;
const round = value => Math.round(value * 1e5) / 1e5;
const orders = Object.values(PLANS).map(plan => {
  const periods = plan.interval === 'P1Y' ? 12 : 1;
  const gross = plan.amount / 100;
  const net = gross / (1 + vat);
  const ai = plan.limit * periods * chfMicrosPerCredit / 1e6;
  const exposure = {
    payment: cardRate * gross + cardFixed + payout,
    ai,
    additionalFx: ai * 0.10,
    hostingAndMail: 0.13 * periods,
    automationAndAnalytics: 0.05 * periods,
    failureReserve: gross * 0.01,
    acquisition: 0.20,
  };
  const costs = Object.values(exposure).reduce((sum, value) => sum + value, 0);
  return { plan: plan.id, net, costs, exposure, margin: 1 - costs/net, freeRoom: (net*0.20-costs)/freeCost };
});
const cohorts = [
  { name: 'equal_orders', weights: Object.fromEntries(orders.map(order=>[order.plan,1])) },
  { name: 'entry_heavy', weights: { weekly: 55, monthly: 15, yearly: 3, poweruser: 2, credits_small: 20, credits_large: 5 } },
  { name: 'weekly_only', weights: { weekly: 1 } },
];
const portfolio = cohorts.map(({name,weights}) => {
  const net = orders.reduce((sum,entry)=>sum+entry.net*(weights[entry.plan]??0),0);
  const costs = orders.reduce((sum,entry)=>sum+entry.costs*(weights[entry.plan]??0),0);
  const paidCount = Object.values(weights).reduce((sum,n)=>sum+n,0);
  return { name, conversionNeeded: round(1/(1+Math.max(0,(net*0.20-costs)/(paidCount*freeCost)))),
    scenarios: conversions.map(conversion=>{
      const freeCount = paidCount*(1/conversion-1);
      const margin = 1-(costs+freeCount*freeCost)/net;
      return { conversion, freeShare: round(1-conversion), margin: round(margin), meetsTarget: margin>=0.80 };
    }) };
});
console.log(JSON.stringify({ kind: 'forecast_only', payrexxObservedWeeklyTwint: 0.29, freeCostPerFullyUsedAccount: round(freeCost),
  paid: orders.map(({plan,net,costs,margin,freeRoom})=>({plan,net:round(net),costs:round(costs),margin:round(margin),freeRoom:round(freeRoom)})),
  portfolio }, null, 2));

