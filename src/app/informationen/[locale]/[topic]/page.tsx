import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { guidePath } from '@/lib/career-guides';
import { legalCopy } from '@/lib/legal-translations';
import { isProductLocale, productLocales } from '@/lib/product-locale';
import { productFacts, productTopicPath, productTopics } from '@/lib/product-facts';
import { productLanguagePaths, productOrigin, productTopicAlternates, publicProductApproved } from '@/lib/public-product';
import { ProductComparison } from '@/components/product-facts';

type Props = { params: Promise<{ locale: string; topic: string }> };

async function readTopic(params: Props['params']) {
  const { locale, topic } = await params;
  if (!isProductLocale(locale)) notFound();
  const id = productTopics.find(id => productFacts[locale].topics[id].slug === topic);
  if (!id) notFound();
  return { locale, id, copy: productFacts[locale].topics[id] };
}

export function generateStaticParams() {
  return productLocales.flatMap(locale => productTopics.map(id => ({ locale, topic: productFacts[locale].topics[id].slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id, copy } = await readTopic(params);
  const url = productOrigin + productTopicPath(locale, id);
  const title = copy.title + ' | Motivationsboost';
  const index = publicProductApproved();
  return {
    title, description: copy.summary, robots: { index, follow: index },
    alternates: { canonical: url, languages: productTopicAlternates(id) },
    openGraph: { title, description: copy.summary, url, type: 'article', siteName: 'Motivationsboost' },
  };
}

const labels = {
  de: ['Preise', 'Motivationsschreiben verfassen', 'Bewerbungen organisieren', 'Bewerbungstipps des Kantons Bern'],
  en: ['Prices', 'Write a cover letter', 'Track applications', 'Application guidance from the canton of Bern (German)'],
  fr: ['Tarifs', 'Rédiger une lettre', 'Suivre les candidatures', 'Conseils de candidature du canton de Berne'],
  it: ['Prezzi', 'Scrivere una lettera', 'Gestire le candidature', 'Consigli del Canton Berna (tedesco)'],
} as const;

export default async function ProductInformation({ params }: Props) {
  const { locale, id, copy } = await readTopic(params);
  const home = productLanguagePaths[locale];
  const [prices, letter, manage, sourceLabel] = labels[locale];
  const source = 'https://www.bst.bkd.be.ch/' + (locale === 'fr'
    ? 'fr/start/themen/berufseinstieg-laufbahn/berufseinstieg/bewerbung.html'
    : 'de/start/themen/berufseinstieg-laufbahn/berufseinstieg/bewerbung.html');
  return <main lang={locale} className="min-h-screen bg-[#faf7f1] text-slate-950">
    <div className="mx-auto max-w-4xl space-y-9 px-5 py-8 sm:px-8 sm:py-14">
      <nav className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-5">
        <Link href={home} className="font-bold underline-offset-4 hover:underline">Motivationsboost</Link>
        <ul className="flex gap-4">{productLocales.map(language =>
          <li key={language}><Link className="underline" href={productTopicPath(language, id)} lang={language} hrefLang={language}
            aria-current={language === locale ? 'page' : undefined}>{language.toUpperCase()}</Link></li>)}</ul>
      </nav>
      <article className="space-y-8">
        <header className="space-y-4">
          <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-6xl">{copy.title}</h1>
          <p className="text-lg text-slate-700 sm:text-xl">{copy.summary}</p>
        </header>
        {id === 'compare' && <ProductComparison locale={locale} />}
        {copy.sections.map(([heading, text]) => <section key={heading} className="space-y-2">
          <h2 className="text-2xl font-semibold">{heading}</h2>
          <p className="max-w-2xl leading-relaxed">{text}</p>
        </section>)}
        {id === 'swiss' && <a className="underline" href={source}>{sourceLabel}</a>}
      </article>
      <nav aria-label={productFacts[locale].links} className="border-t border-slate-300 pt-5">
        <ul className="flex flex-wrap gap-x-6 gap-y-3">
          {productTopics.filter(topic => topic !== id).map(topic => <li key={topic}>
            <Link className="underline" href={productTopicPath(locale, topic)}>{productFacts[locale].topics[topic].title}</Link></li>)}
          <li><Link className="underline" href={guidePath(locale, 'letter')}>{letter}</Link></li>
          <li><Link className="underline" href={guidePath(locale, 'manage')}>{manage}</Link></li>
          <li><Link className="underline" href={home + '#preise'}>{prices}</Link></li>
          <li><Link className="underline" href="/datenschutz">{legalCopy[locale].datenschutz}</Link></li>
        </ul>
      </nav>
      <Link className="inline-flex rounded-lg bg-emerald-900 px-4 py-2 font-semibold text-white"
        href={'/app?start=signup&lang=' + locale}>FREE</Link>
    </div>
  </main>;
}
