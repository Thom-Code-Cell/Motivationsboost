import { productFacts } from '@/lib/product-facts';
import type { ProductLocale } from '@/lib/product-locale';

const externalAi = {
  de: ['Externe KI-Chatoberfläche', 'Verarbeitung und Speicherung gemäss gewähltem Dienst', 'Auftrag und Angaben selbst formulieren'],
  en: ['External AI chat', 'Processing and storage depend on the service', 'Write your own prompt and provide the details'],
  fr: ['Service de chat IA externe', 'Traitement et stockage selon le service', 'Rédigez vos consignes et fournissez les informations'],
  it: ['Chat IA esterna', 'Trattamento e archiviazione secondo il servizio', 'Scrivi le tue istruzioni e inserisci i dati'],
} as const;

export function ProductComparison({ locale }: { locale: ProductLocale }) {
  const [feature, free, manual, storage, freeStorage, manualStorage, draft, freeDraft, manualDraft] = productFacts[locale].compare;
  const [chat, chatStorage, chatDraft] = externalAi[locale];
  return <div className="overflow-x-auto rounded-xl border border-slate-300" tabIndex={0}
    role="region" aria-label={productFacts[locale].topics.compare.title}>
    <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
      <thead className="bg-emerald-950 text-white">
        <tr>{[feature, free, manual, chat].map(label => <th key={label} scope="col" className="p-3">{label}</th>)}</tr>
      </thead>
      <tbody className="bg-white">
        {[[storage, freeStorage, manualStorage, chatStorage], [draft, freeDraft, manualDraft, chatDraft]].map(([label, ...cells]) =>
          <tr key={label} className="border-t border-slate-300">
            <th scope="row" className="p-3 font-semibold">{label}</th>
            {cells.map(cell => <td key={cell} className="p-3">{cell}</td>)}
          </tr>)}
      </tbody>
    </table>
  </div>;
}
