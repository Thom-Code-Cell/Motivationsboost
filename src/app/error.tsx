'use client';

import { useEffect } from 'react';
import { recordProductEvent } from '@/lib/site-telemetry';
import { useProductLanguage } from '@/components/product-language';

const copy = {
  de: ['Diese Seite konnte nicht angezeigt werden.', 'Erneut versuchen'],
  en: ['This page could not be shown.', 'Try again'],
  fr: ['Cette page n’a pas pu être affichée.', 'Réessayer'],
  it: ['Impossibile visualizzare questa pagina.', 'Riprova'],
} as const;

export default function ProductError({ reset }: { reset: () => void }) {
  const locale = useProductLanguage();
  useEffect(() => { recordProductEvent('client_error'); }, []);
  return <main lang={locale} className="mx-auto max-w-3xl space-y-4 px-5 py-10">
    <h1 className="text-xl font-semibold">{copy[locale][0]}</h1>
    <button type="button" onClick={reset} className="rounded border px-3 py-2">{copy[locale][1]}</button>
  </main>;
}
