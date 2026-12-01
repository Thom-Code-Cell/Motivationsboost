'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { useProductLanguage } from '@/components/product-language';
import { publicTelemetryPath, sanitizeWebsiteTelemetry } from '@/lib/site-telemetry';

const consentText = {
  de: ['Optionale Website-Messung', 'Wir messen öffentliche Besuche, Ladezeiten und Kurzchecks. Mit deiner Zustimmung können wir den Einstieg einer Registrierung und späteren Käufen zuordnen. Bewerbungstexte bleiben davon getrennt.', 'Messung erlauben', 'Messung ausschalten'],
  en: ['Optional website measurement', 'We measure public visits, loading times and quick checks. With consent we can connect the entry page to a signup and later purchases. Application contents are excluded.', 'Allow measurement', 'Turn measurement off'],
  fr: ['Mesure facultative du site', 'Nous mesurons les visites publiques, les temps de chargement et les contrôles rapides. Avec votre accord, la page d’entrée peut être reliée à une inscription et aux achats ultérieurs. Les contenus des candidatures sont exclus.', 'Autoriser la mesure', 'Désactiver la mesure'],
  it: ['Misurazione facoltativa del sito', 'Misuriamo visite pubbliche, tempi di caricamento e controlli rapidi. Con il consenso possiamo collegare la pagina di ingresso alla registrazione e agli acquisti successivi. I contenuti delle candidature sono esclusi.', 'Consenti la misurazione', 'Disattiva la misurazione'],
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
    if (!next) {
      try { localStorage.removeItem('motivationsboost.guide-source'); } catch { /* Storage can be unavailable. */ }
      window.location.reload();
    }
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
