'use client';

import { guides, isGuideId } from '@/lib/career-guides';
import { useProductLanguage } from '@/components/product-language';
import type { readAdminMetrics } from '@/lib/server/admin-telemetry';

const labels = {
  de: ['Interne Produktkennzahlen', 'Laufender Monat', 'Besucher', 'Seitenaufrufe', 'Registrierungen', 'Aktive Konten heute', 'Verifizierte FREE-Konten', 'Zahlende Kunden', 'FREE zu bezahlt', 'MRR brutto', 'OpenAI-Kosten', 'Kosten der FREE-Nutzung', 'Payrexx-Gebühren', 'Deckungsbeitragsmarge', 'Technische Fehler', 'Kaufabschlüsse', 'Tarifwechsel', 'Verbrauchte FREE-Credits', 'Herkunft der Besuche', 'Nutzung nach Funktion', 'Wirtschaftlichkeit je Tarif', 'Nettoerlös', 'Marge', '80-%-Schwelle unterschritten', 'Auswertung derzeit nicht verfügbar.', 'Messung oder Datenquelle noch nicht verfügbar.', 'Offene KI-Reservierungen', 'Verifizierte Neuregistrierungen', 'Zahlende aus dem Registrierungsmonat', 'Akquisitionskosten je Neukunde', 'Nettoerlös je kaufenden Kunden', 'KI-Kosten je aktivem FREE-Nutzer', 'Vorläufig oder unvollständig'],
  en: ['Internal product metrics', 'Current month', 'Visitors', 'Page views', 'Registrations', 'Active accounts today', 'Verified FREE accounts', 'Paying customers', 'FREE to paid', 'Gross MRR', 'OpenAI cost', 'FREE usage cost', 'Payrexx fees', 'Contribution margin', 'Technical errors', 'Purchases', 'Plan changes', 'FREE credits used', 'Visit sources', 'Usage by feature', 'Economics by plan', 'Net revenue', 'Margin', 'Below the 80% threshold', 'Metrics are currently unavailable.', 'Measurement or its data source is unavailable.', 'Pending AI reservations', 'Verified new registrations', 'Paying customers from signup month', 'Acquisition cost per new customer', 'Net revenue per purchasing customer', 'AI cost per active FREE user', 'Provisional or incomplete'],
  fr: ['Indicateurs internes du produit', 'Mois en cours', 'Visiteurs', 'Pages vues', 'Inscriptions', 'Comptes actifs aujourd’hui', 'Comptes FREE vérifiés', 'Clients payants', 'Conversion FREE vers payant', 'MRR brut', 'Coût OpenAI', 'Coût de l’offre FREE', 'Frais Payrexx', 'Marge contributive', 'Erreurs techniques', 'Achats', 'Changements d’offre', 'Crédits FREE utilisés', 'Origine des visites', 'Utilisation par fonction', 'Rentabilité par offre', 'Revenu net', 'Marge', 'Seuil de 80 % non atteint', 'Indicateurs momentanément indisponibles.', 'Mesure ou source momentanément indisponible.', 'Réservations IA en attente', 'Nouvelles inscriptions vérifiées', 'Clients payants du mois d’inscription', 'Coût d’acquisition par nouveau client', 'Revenu net par client acheteur', 'Coût IA par utilisateur FREE actif', 'Provisoire ou incomplet'],
  it: ['Indicatori interni del prodotto', 'Mese in corso', 'Visitatori', 'Visualizzazioni', 'Registrazioni', 'Account attivi oggi', 'Account FREE verificati', 'Clienti paganti', 'Conversione da FREE a pagamento', 'MRR lordo', 'Costi OpenAI', 'Costi dell’offerta FREE', 'Commissioni Payrexx', 'Margine di contribuzione', 'Errori tecnici', 'Acquisti', 'Modifiche del piano', 'Crediti FREE usati', 'Origine delle visite', 'Utilizzo per funzione', 'Redditività per piano', 'Ricavi netti', 'Margine', 'Sotto la soglia dell’80%', 'Indicatori momentaneamente non disponibili.', 'Misurazione o fonte non disponibile.', 'Riserve IA in sospeso', 'Nuove registrazioni verificate', 'Clienti paganti del mese di registrazione', 'Costo di acquisizione per nuovo cliente', 'Ricavi netti per cliente acquirente', 'Costo IA per utente FREE attivo', 'Provvisorio o incompleto'],
} as const;
const financeLabels = {
  de: { gross: 'Bestätigter Bruttoumsatz', search: 'Gebuchte Suchkosten', searchEstimate: 'Suchkosten · konservative Schätzung',
    infrastructure: 'Gebuchte Infrastrukturkosten', profit: 'Ergebnis nach erfassten Betriebskosten', missing: 'Nicht verfügbar' },
  en: { gross: 'Confirmed gross sales', search: 'Booked search costs', searchEstimate: 'Search costs · conservative estimate',
    infrastructure: 'Booked infrastructure costs', profit: 'Result after recorded operating costs', missing: 'Unavailable' },
  fr: { gross: 'Chiffre d’affaires brut confirmé', search: 'Coûts de recherche comptabilisés', searchEstimate: 'Coûts de recherche · estimation prudente',
    infrastructure: 'Coûts d’infrastructure comptabilisés', profit: 'Résultat après charges d’exploitation saisies', missing: 'Indisponible' },
  it: { gross: 'Ricavi lordi confermati', search: 'Costi di ricerca contabilizzati', searchEstimate: 'Costi di ricerca · stima prudenziale',
    infrastructure: 'Costi infrastrutturali contabilizzati', profit: 'Risultato dopo i costi operativi registrati', missing: 'Non disponibile' },
} as const;

const guideMetrics = {
  de: ['Ratgeber-Einstiege · erfasste Zuordnung', 'Thema', 'Verifizierte Registrierungen', 'Davon nach Kurzcheck', 'FREE-Credits', 'Kaufende Konten', 'Bruttoumsatz'],
  en: ['Guide entries · recorded attribution', 'Topic', 'Verified signups', 'After a quick check', 'FREE credits', 'Purchasing accounts', 'Gross sales'],
  fr: ['Entrées via les guides · attributions relevées', 'Sujet', 'Inscriptions vérifiées', 'Après un contrôle rapide', 'Crédits FREE', 'Comptes acheteurs', 'Revenu brut'],
  it: ['Ingressi dalle guide · attribuzione rilevata', 'Tema', 'Iscrizioni verificate', 'Dopo un controllo', 'Crediti FREE', 'Account acquirenti', 'Ricavi lordi'],
} as const;
const features = {
  ocr: ['OCR', 'OCR', 'OCR', 'OCR'],
  review_export: ['Export mit Prüfhinweis', 'Human-review export', 'Export avec demande d’examen', 'Esportazione con richiesta di revisione'],
  application_add: ['Bewerbung erfasst', 'Application added', 'Candidature ajoutée', 'Candidatura aggiunta'],
  web_job_search: ['Stellensuche im Web', 'Web job search', 'Recherche d’emploi sur le web', 'Ricerca di lavoro sul web'],
  job_search: ['Manuelle Stellensuche', 'Manual job search', 'Recherche d’emploi manuelle', 'Ricerca di lavoro manuale'],
  job_radar: ['Job-Radar', 'Job radar', 'Radar d’emploi', 'Radar lavoro'],
  client_error: ['Oberflächenfehler', 'Interface errors', 'Erreurs d’interface', 'Errori dell’interfaccia'],
  ai_error: ['KI-Fehler', 'AI errors', 'Erreurs IA', 'Errori IA'],
  margin_below_target: ['Margenwarnungen nach Tarif und Tag', 'Margin warnings by plan and day', 'Alertes de marge par offre et par jour', 'Avvisi di margine per piano e giorno'],
  evidence: ['KI-Belegauswahl', 'AI evidence selection', 'Sélection IA des justificatifs', 'Selezione IA dei riscontri'],
  chat: ['Karrierechat', 'Career chat', 'Conseils de carrière', 'Chat di carriera'],
  match: ['Stellenanalyse', 'Job analysis', 'Analyse d’offre', 'Analisi dell’offerta'],
  dossier: ['Bewerbungsmappe', 'Application pack', 'Dossier de candidature', 'Fascicolo di candidatura'],
} as const;
const planNames = { free: 'FREE', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly', poweruser: 'PLUS', credits_small: 'Credits S', credits_large: 'Credits L', portfolio: 'Portfolio' };
const vercelAnalyticsLabel = {
  de: 'Besucherzahlen in Vercel öffnen',
  en: 'Open visitor metrics in Vercel',
  fr: 'Ouvrir les statistiques de visites dans Vercel',
  it: 'Apri le statistiche sulle visite in Vercel',
} as const;

export function ProductMetrics({ metrics }: { metrics: Awaited<ReturnType<typeof readAdminMetrics>> | null }) {
  const locale = useProductLanguage();
  const t = labels[locale];
  const finance = financeLabels[locale];
  const languageIndex = ['de', 'en', 'fr', 'it'].indexOf(locale);
  const number = new Intl.NumberFormat(locale + '-CH', { maximumFractionDigits: 2 });
  const currency = new Intl.NumberFormat(locale + '-CH', { currency: 'CHF', style: 'currency' });
  const n = (value?: number | string | null) => value == null ? finance.missing : number.format(Number(value));
  const money = (value?: number | string | null) => value == null ? finance.missing : currency.format(Number(value) / 1_000_000);
  const percent = (value?: string | null) => value == null ? finance.missing : n(value) + ' %';
  const planName = (plan: string) => planNames[plan as keyof typeof planNames] ?? plan;

  if (!metrics) return <main lang={locale} className="mx-auto max-w-6xl space-y-4 px-5 py-10">
    <h1 className="text-3xl font-semibold">{t[0]}</h1><p role="status">{t[24]}</p>
  </main>;

  const portfolio = metrics.economics.find(row => row.plan === 'portfolio');
  const free = metrics.economics.find(row => row.plan === 'free');
  const freeCosts = free && free.status !== 'no_commercial_data' ? Number(free.ai_chf_micros) + Number(free.operations_chf_micros) + Number(free.acquisition_chf_micros) + Number(free.support_chf_micros) : null;
  const errors = Number(metrics.counters.payment_errors) + metrics.functions
    .filter(row => row.event === 'client_error' || row.event === 'ai_error').reduce((total, row) => total + Number(row.total), 0);
  const gross = metrics.counters.gross_per_plan;
  const grossTotal = Object.values(gross).reduce((total, cents) => total + Number(cents), 0);
  const profit = portfolio && (portfolio.operator_closed || Number(portfolio.revenue_chf_micros) > 0)
    ? portfolio.result_after_shared_chf_micros : null;
  const cards = [
    [t[2], n(metrics.traffic.status === 'available' ? metrics.traffic.visitors : null)],
    [t[3], n(metrics.traffic.status === 'available' ? metrics.traffic.pageviews : null)],
    [t[4], n(portfolio?.free_registrations)], [t[27], n(portfolio?.verified_free_registrations)],
    [t[5], n(metrics.collectionEnabled ? metrics.activity.today : null)],
    [t[6], n(metrics.counters.free_accounts)], [t[7], n(metrics.counters.paid_customers)],
    [t[8], percent(portfolio?.free_verified_conversion_pct)], [t[28], n(portfolio?.converted_free_registrations)],
    [t[9], money(Number(metrics.counters.mrr_cents) * 10_000)],
    [t[10], money(portfolio?.ai_chf_micros)], [t[11], money(freeCosts)],
    [t[12], money(Number(portfolio?.fee_entries) > 0 ? portfolio?.payment_fee_chf_micros : null)],
    [finance.gross, money(grossTotal * 10_000)], [finance.search, money(portfolio?.search_booked_chf_micros)],
    [finance.searchEstimate, money(portfolio?.search_estimated_chf_micros)],
    [finance.infrastructure, money(portfolio?.infrastructure_chf_micros)], [finance.profit, money(profit)],
    [t[13], percent(portfolio?.operating_margin_pct)], [t[14], n(errors)], [t[15], n(metrics.counters.purchases)],
    [t[16], n(metrics.counters.plan_changes)], [t[17], n(portfolio?.free_credits_used)], [t[26], money(portfolio?.ai_unresolved_chf_micros)],
    [t[29], money(portfolio?.acquisition_per_new_payer_chf_micros)],
    [t[30], money(portfolio?.revenue_per_transacting_customer_chf_micros)],
    [t[31], money(free?.free_ai_cost_per_active_free_user_micros)],
  ];
  return <main lang={locale} className="mx-auto max-w-6xl space-y-8 px-5 py-10">
    <header className="space-y-2"><h1 className="text-3xl font-semibold">{t[0]}</h1><p>{t[1]} · {metrics.month.slice(0, 7)}</p></header>
    {!!metrics.alerts.length && <p role="alert" className="rounded-lg border border-amber-500 bg-amber-50 p-4 text-amber-950">
      <strong>{t[23]}</strong> · {metrics.alerts.map(planName).join(', ')}
    </p>}
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(([label, value]) => <div key={label} className="rounded-xl border p-4">
        <dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd>
        {((label === t[13] && portfolio?.operating_margin_pct != null) || (label === finance.profit && profit != null)) && !portfolio?.operator_closed && <p className="text-xs text-slate-600">{t[32]}</p>}
      </div>)}
    </dl>
    <div className="grid gap-6 sm:grid-cols-2">
      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="text-lg font-semibold">{t[18]}</h2>
        {metrics.traffic.status === 'available' && metrics.traffic.referrers ? <ul className="space-y-2">
          {metrics.traffic.referrers.map(({ source, pageviews }, index) => <li className="flex justify-between gap-3" key={index}><span className="break-all">{source}</span><strong>{n(pageviews)}</strong></li>)}
        </ul> : <div className="space-y-2">
          <p>{t[25]}</p>
          <a className="underline" href="https://vercel.com/thomas-hullins-projects/motivationsboost-preview/analytics">{vercelAnalyticsLabel[locale]}</a>
        </div>}
      </section>
      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="text-lg font-semibold">{t[19]}</h2>
        {metrics.functions.length ? <ul className="space-y-2">{metrics.functions.map(({ event, total }) => <li className="flex justify-between gap-3" key={event}>
          <span>{features[event as keyof typeof features]?.[languageIndex] ?? event}</span><strong>{n(total)}</strong>
        </li>)}</ul> : <p>{t[25]}</p>}
      </section>
    </div>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{guideMetrics[locale][0]}</h2>
      {metrics.guides?.length ? <div className="overflow-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead><tr className="bg-slate-100">{guideMetrics[locale].slice(1).map(label =>
            <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr></thead>
          <tbody>{metrics.guides.map(row => <tr key={row.topic} className="border-t">
            <th scope="row" className="px-3 py-2">{isGuideId(row.topic) ? guides[locale][row.topic][1] : row.topic}</th>
            {[n(row.signups),n(row.after_check),n(row.starter_credits),n(row.buyers),money(Number(row.gross_cents)*10_000)].map((value,index) =>
              <td className="px-3 py-2" key={index}>{value}</td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p>{t[25]}</p>}
    </section>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{t[20]}</h2>
      <div className="overflow-auto rounded-lg border"><table className="w-full text-left text-sm">
        <thead><tr className="bg-slate-100">{['', finance.gross, t[21], t[12], t[10], t[22]].map((value, index) => <th key={index} scope="col" className="px-3 py-2">{value}</th>)}</tr></thead>
        <tbody>{metrics.economics.map(row => <tr className="border-t" key={row.plan}>
          <th scope="row" className="px-3 py-2">{planName(row.plan)}</th>
          <td className="px-3 py-2">{money((row.plan === 'portfolio' ? grossTotal : Number(gross[row.plan] ?? 0)) * 10_000)}</td>
          <td className="px-3 py-2">{money(Number(row.sales_entries) > 0 ? row.revenue_chf_micros : null)}</td>
          <td className="px-3 py-2">{money(Number(row.fee_entries) > 0 ? row.payment_fee_chf_micros : null)}</td><td className="px-3 py-2">{money(row.ai_chf_micros)}</td>
          <td className="px-3 py-2">{percent(row.operating_margin_pct)}
            {row.operating_margin_pct != null && !row.operator_closed && <div className="text-xs text-slate-600">{t[32]}</div>}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </main>;
}
