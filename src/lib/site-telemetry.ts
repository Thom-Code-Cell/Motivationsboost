import { guidePaths } from './career-guides';

export const telemetryPublicPaths = ['/', '/en', '/fr', '/it', '/about', ...guidePaths] as const;
export const productTelemetryEvents = ['ocr', 'review_export', 'application_add', 'job_search', 'job_radar', 'client_error', 'ai_error'] as const;
export type ProductTelemetryEvent = (typeof productTelemetryEvents)[number];
export const browserTelemetryEvents = ['active', 'ocr', 'review_export', 'application_add', 'job_search', 'job_radar', 'client_error'] as const;
export type BrowserTelemetryEvent = (typeof browserTelemetryEvents)[number];

export function publicTelemetryPath(path: string) {
  return telemetryPublicPaths.some(allowed => allowed === path);
}

export function sanitizeWebsiteTelemetry<T extends { url: string }>(event: T, siteOrigin: string, referrer: string): T | null {
  try {
    const page = new URL(event.url, siteOrigin);
    if (page.origin !== siteOrigin || !publicTelemetryPath(page.pathname) || page.username || page.password) return null;
    if (referrer) {
      const source = new URL(referrer);
      if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password || source.search || source.hash ||
          (source.origin === siteOrigin ? !publicTelemetryPath(source.pathname) : source.pathname !== '/')) return null;
    }
    return { ...event, url: siteOrigin + page.pathname };
  } catch {
    return null;
  }
}

export function recordProductEvent(event: BrowserTelemetryEvent) {
  if (process.env.NEXT_PUBLIC_MOTIVATIONS_INTERNAL_TELEMETRY_ENABLED !== 'true') return;
  void fetch('/api/telemetry', { method: 'POST', credentials: 'same-origin', keepalive: true,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event }) }).catch(() => {});
}
