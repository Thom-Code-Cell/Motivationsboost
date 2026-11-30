'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { useProductLanguage } from '@/components/product-language';
import { publicTelemetryPath, sanitizeWebsiteTelemetry } from '@/lib/site-telemetry';

const consentText = {
  de: ['Optionale Website-Messung', 'Vercel misst öffentliche Seitenaufrufe und Ladezeiten. Deine Bewerbungsdaten bleiben davon getrennt.', 'Messung erlauben', 'Messung ausschalten'],
  en: ['Optional website measurement', 'Vercel measures public page views and loading times. Your application data is excluded.', 'Allow measurement', 'Turn measurement off'],
  fr: ['Mesure facultative du site', 'Vercel mesure les visites des pages publiques et les temps de chargement. Vos candidatures sont exclues.', 'Autoriser la mesure', 'Désactiver la mesure'],
  it: ['Misurazione facoltativa del sito', 'Vercel misura le visite delle pagine pubbliche e i tempi di caricamento. I dati delle candidature sono esclusi.', 'Consenti la misurazione', 'Disattiva la misurazione'],
} as const;
const preference = 'motivationsboost.public-measurement';

export function PublicTelemetry({ analytics, speed }: { analytics: boolean; speed: boolean }) {
  const path = usePathname();
  const language = useProductLanguage();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    try { setAllowed(localStorage.getItem(preference) === 'yes'); } catch { /* Storage can be unavailable. */ }
  }, []);
  if ((!analytics && !speed) || !publicTelemetryPath(path)) return null;
  const [title, detail, allow, decline] = consentText[language];
  function changeConsent(next: boolean) {
    try { localStorage.setItem(preference, next ? 'yes' : 'no'); } catch { /* Use a browser-only choice for this view. */ }
    setAllowed(next);
    if (!next) window.location.reload();
  }
  function filter<T extends { url: string }>(event: T) {
    if (!publicTelemetryPath(window.location.pathname)) return null;
    try { if (localStorage.getItem(preference) !== 'yes') return null; } catch { return null; }
    return sanitizeWebsiteTelemetry(event, window.location.origin, document.referrer);
  }
  return <>
    {allowed && analytics && <Analytics beforeSend={filter} />}
    {allowed && speed && <SpeedInsights sampleRate={0.1} beforeSend={filter} />}
    <aside className="mx-auto max-w-6xl px-4 py-3 text-sm">
      <details>
        <summary className="cursor-pointer underline">{title}</summary>
        <p className="my-2">{detail}</p>
        <button type="button" className="rounded border px-3 py-1 font-medium" onClick={() => changeConsent(!allowed)}>{allowed ? decline : allow}</button>
      </details>
    </aside>
  </>;
}
