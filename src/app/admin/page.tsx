import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { metricsAdminAllowed, readAdminMetrics } from '@/lib/server/admin-telemetry';
import { ProductMetrics } from './product-metrics';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Motivationsboost | Interne Kennzahlen', robots: { index: false, follow: false } };

export default async function MetricsPage() {
  if (!await metricsAdminAllowed()) notFound();
  const metrics = await readAdminMetrics().catch(() => null);
  return <ProductMetrics metrics={metrics} />;
}
