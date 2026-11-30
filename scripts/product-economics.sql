WITH months AS (
  SELECT period::date AS month
  FROM generate_series(
    date_trunc('month', now() AT TIME ZONE 'Europe/Zurich') - interval '1 month',
    date_trunc('month', now() AT TIME ZONE 'Europe/Zurich'), interval '1 month'
  ) AS period
), offers(plan) AS (
  VALUES ('free'), ('weekly'), ('monthly'), ('yearly'), ('poweruser'), ('credits_small'), ('credits_large'), ('portfolio')
), debit_totals AS (
  SELECT s.id, s.product_month AS month, s.actual_micros::bigint + s.cost_overrun_micros AS actual_micros, s.reserved_micros,
    s.request_feature IS NOT DISTINCT FROM 'web_job_search' AS search,
    sum(d.credits) AS credits
  FROM ai_spend_reservations s JOIN ai_credit_debits d ON d.spend_id = s.id
  WHERE s.product_month IN (SELECT month FROM months)
  GROUP BY s.id
), text_costs AS (
  SELECT t.month, d.plan,
    sum(coalesce(t.actual_micros, 0)::numeric * d.credits / t.credits) FILTER (WHERE NOT t.search) AS paid,
    sum(coalesce(t.actual_micros, t.reserved_micros)::numeric * d.credits / t.credits) FILTER (WHERE t.search) AS search_estimated,
    sum(CASE WHEN NOT t.search AND t.actual_micros IS NULL THEN t.reserved_micros::numeric * d.credits / t.credits ELSE 0 END) AS unresolved
  FROM debit_totals t JOIN ai_credit_debits d ON d.spend_id = t.id
  GROUP BY t.month, d.plan
  UNION ALL
  SELECT s.product_month, 'free', sum(coalesce(s.actual_micros::bigint + s.cost_overrun_micros, 0)), NULL::numeric,
    sum(CASE WHEN s.actual_micros IS NULL THEN s.reserved_micros ELSE 0 END)
  FROM ai_spend_reservations s
  WHERE s.starter_credit AND s.product_month IN (SELECT month FROM months)
  GROUP BY s.product_month
), totals AS (
  SELECT m.month, o.plan,
    count(*) FILTER (WHERE p.category = 'net_sales') AS sales_entries,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'net_sales'), 0) AS sales,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category IN ('refund', 'chargeback')), 0) AS reversals,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'payment_fee'), 0) AS payment_fees,
    count(*) FILTER (WHERE p.category = 'payment_fee') AS fee_entries,
    sum(p.amount_micros) FILTER (WHERE p.category = 'search') AS search_booked,
    sum(p.amount_micros) FILTER (WHERE p.category = 'infrastructure') AS infrastructure,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'acquisition'), 0) AS acquisition,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'support'), 0) AS support,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'operations'), 0) AS operations,
    coalesce(sum(p.amount_micros) FILTER (WHERE p.category = 'shared_fixed'), 0) AS shared,
    sum(p.units) FILTER (WHERE p.category = 'new_paying_customers') AS new_paying_customers,
    count(p.source_key) AS postings
  FROM months m CROSS JOIN offers o
  LEFT JOIN product_economic_postings p ON p.month = m.month AND p.plan = o.plan AND NOT starts_with(p.source_key, 'payrexx-ai-payout:')
  GROUP BY m.month, o.plan
), by_plan AS (
  SELECT t.*, coalesce(c.paid, 0) AS ai, c.search_estimated, coalesce(c.unresolved, 0) AS ai_unresolved
  FROM totals t LEFT JOIN text_costs c USING (month, plan)
), combined AS (
  SELECT * FROM by_plan WHERE plan <> 'portfolio'
  UNION ALL
  SELECT month, 'portfolio', sum(sales_entries), sum(sales), sum(reversals), sum(payment_fees), sum(fee_entries), sum(search_booked), sum(infrastructure),
    sum(acquisition), sum(support), sum(operations), sum(shared), sum(new_paying_customers), sum(postings),
    sum(ai), sum(search_estimated), sum(ai_unresolved)
  FROM by_plan GROUP BY month
), margins AS (
  SELECT *, sales - reversals AS net_revenue,
    sales - reversals - payment_fees - acquisition - support - operations - coalesce(infrastructure,0) - ai
      - coalesce(search_booked, search_estimated, 0) AS operating_result
  FROM combined
), free_cohort AS (
  SELECT m.month, count(u.id) AS registered, count(u.id) FILTER (WHERE u."emailVerified") AS verified,
    count(u.id) FILTER (WHERE u."emailVerified" AND EXISTS (
      SELECT 1 FROM payment_orders p WHERE p.user_id = u.id AND NOT p.sandbox AND p.status = 'paid'
        AND p.currency = 'CHF' AND p.payrexx_transaction_id IS NOT NULL AND p.accepted_terms_at IS NOT NULL
    )) AS converted
  FROM months m LEFT JOIN "user" u ON
    (u."createdAt" AT TIME ZONE 'Europe/Zurich')::date >= m.month
    AND (u."createdAt" AT TIME ZONE 'Europe/Zurich')::date < m.month + interval '1 month'
  GROUP BY m.month
), free_usage AS (
  SELECT s.product_month AS month, count(DISTINCT s.user_id) AS users,
    coalesce(sum(d.credits), 0) + count(r.spend_id) * 3 AS credits
  FROM ai_spend_reservations s
  LEFT JOIN ai_free_start_credit_debits d ON d.spend_id = s.id
  LEFT JOIN ai_free_start_credit_redemptions r ON r.spend_id = s.id
  WHERE s.starter_credit AND NOT s.credits_restored AND s.product_month IN (SELECT month FROM months)
  GROUP BY s.product_month
), payment_customers AS (
  SELECT m.month, COALESCE(p.plan, 'portfolio') AS purchase_plan, count(DISTINCT p.user_id) AS buyers
  FROM months m JOIN payment_orders p ON
    (coalesce(p.provider_confirmed_at, p.updated_at) AT TIME ZONE 'Europe/Zurich')::date >= m.month
    AND (coalesce(p.provider_confirmed_at, p.updated_at) AT TIME ZONE 'Europe/Zurich')::date < m.month + interval '1 month'
  WHERE NOT p.sandbox AND p.status = 'paid' AND p.currency = 'CHF'
    AND p.payrexx_transaction_id IS NOT NULL AND p.accepted_terms_at IS NOT NULL
  GROUP BY GROUPING SETS ((m.month, p.plan), (m.month))
)
SELECT m.month::text AS month, plan, postings, sales_entries, net_revenue AS revenue_chf_micros, payment_fees AS payment_fee_chf_micros,
  acquisition AS acquisition_chf_micros, support AS support_chf_micros, operations AS operations_chf_micros,
  fee_entries, round(search_booked) AS search_booked_chf_micros, round(search_estimated) AS search_estimated_chf_micros,
  infrastructure AS infrastructure_chf_micros,
  new_paying_customers, round(acquisition / nullif(new_paying_customers, 0)) AS acquisition_per_new_payer_chf_micros,
  round(net_revenue / nullif(new_paying_customers, 0)) AS revenue_per_new_payer_chf_micros,
  coalesce(buyers.buyers, 0) AS transacting_customers,
  round(net_revenue / nullif(buyers.buyers, 0)) AS revenue_per_transacting_customer_chf_micros,
  CASE WHEN plan IN ('free','portfolio') THEN f.registered END AS free_registrations,
  CASE WHEN plan IN ('free','portfolio') THEN f.verified END AS verified_free_registrations,
  CASE WHEN plan IN ('free','portfolio') THEN f.converted END AS converted_free_registrations,
  CASE WHEN plan IN ('free','portfolio') THEN round(100.0 * f.converted / nullif(f.verified, 0), 2) END AS free_verified_conversion_pct,
  CASE WHEN plan IN ('free','portfolio') THEN coalesce(u.credits, 0) END AS free_credits_used,
  CASE WHEN plan IN ('free','portfolio') THEN round(free.free_ai / nullif(u.users, 0)) END AS free_ai_cost_per_active_free_user_micros,
  shared AS shared_chf_micros, round(ai) AS ai_chf_micros, round(ai_unresolved) AS ai_unresolved_chf_micros,
  CASE WHEN net_revenue > 0 THEN round(100 * operating_result / net_revenue, 2) END AS operating_margin_pct,
  round(operating_result - shared) AS result_after_shared_chf_micros,
  CASE
    WHEN ai_unresolved > 0 THEN 'incomplete_ai_cost'
    WHEN postings = 0 AND ai = 0 AND search_estimated IS NULL THEN 'no_commercial_data'
    WHEN net_revenue <= 0 THEN 'no_positive_net_revenue'
    WHEN operating_result < net_revenue * 0.80 THEN 'below_80_percent'
    WHEN c.month IS NULL THEN 'provisional'
    ELSE 'closed'
  END AS status,
  acquisition > new_paying_customers * 1000000 AS acquisition_above_start_scenario,
  c.month IS NOT NULL AS operator_closed
FROM margins m LEFT JOIN product_economic_closes c ON c.month = m.month
LEFT JOIN free_cohort f ON f.month = m.month
LEFT JOIN free_usage u ON u.month = m.month
LEFT JOIN (SELECT month, ai AS free_ai FROM by_plan WHERE plan = 'free') free ON free.month = m.month
LEFT JOIN payment_customers buyers ON buyers.month = m.month AND buyers.purchase_plan = m.plan
ORDER BY m.month DESC, CASE WHEN plan = 'portfolio' THEN 0 ELSE 1 END, plan;
