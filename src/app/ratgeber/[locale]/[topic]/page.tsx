import { guideSecondFaq } from '@/lib/guide-faq';
import { GuideEntryLink } from '@/components/guide-entry';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { GuideCheck } from './guide-check';
import { checkIds, guideAlternates, guideIds, guidePath, guides, guideWorkspaceAnchors, type GuideId } from '@/lib/career-guides';
import { productFacts, productTopicPath } from '@/lib/product-facts';
import { guideUi } from '@/lib/guide-checks';
import { isProductLocale, productLocales, type ProductLocale } from '@/lib/product-locale';
import { productLanguagePaths, productOrigin, productSupportEmail, publicProductApproved } from '@/lib/public-product';

type Props = { params: Promise<{ locale: string; topic: string }> };
const screens: Partial<Record<GuideId,string>> = {
  cv: 'cv-studio', ats: 'cv-studio', change: 'career-chat', interview: 'career-chat', jobs: 'job-search', manage: 'applications',
};
const review = {
  de: ['Erfahrung als Bewertung anbieten','Bitte fragt mich vor einer Veröffentlichung separat nach dem freigegebenen Wortlaut und der Namensangabe.'],
  en: ['Offer an experience as a review','Please ask me separately to approve the wording and name before publication.'],
  fr: ['Proposer un retour comme avis','Merci de demander séparément mon accord sur le texte et le nom avant publication.'],
  it: ['Proponi la tua esperienza come recensione','Prima della pubblicazione, chiedetemi separatamente di approvare il testo e il nome.'],
} as const;
const related: Record<GuideId,[GuideId,GuideId]> = {
 reference:['cv','letter'], letter:['jobs','human'], cv:['ats','over50'], ats:['cv','reference'], linkedin:['change','cv'],
 over50:['cv','interview'], change:['jobs','linkedin'], interview:['change','jobs'], jobs:['letter','manage'],
 human:['letter','manage'], manage:['jobs','interview'],
};

async function article(params: Props['params']) {
  const { locale, topic } = await params;
  if (!isProductLocale(locale)) notFound();
  const id = guideIds.find(id => guides[locale][id][0] === topic);
  if (!id) notFound();
  return { locale, id, copy: guides[locale][id] };
}

export function generateStaticParams() {
  return productLocales.flatMap(locale => guideIds.map(id => ({ locale, topic: guides[locale][id][0] })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id, copy: [,label,description] } = await article(params);
  const url = productOrigin + guidePath(locale,id);
  const index = publicProductApproved();
  const title = label + ' | Motivationsboost';
  return { title, description, robots: { index, follow: index },
    alternates: { canonical: url, languages: guideAlternates(id) },
    openGraph: { title, description, type: 'article', url, siteName: 'Motivationsboost' } };
}

function workspaceUrl(id: GuideId, locale: ProductLocale) {
  return '/app?start=signup&lang=' + locale + '&tool=' + id + '#' + guideWorkspaceAnchors[id];
}

export default async function GuidePage({ params }: Props) {
  const { locale, id, copy: [,title,summary,steps,example,question,answer] } = await article(params);
  const ui = guideUi[locale];
  const [question2,answer2] = guideSecondFaq[locale][guideIds.indexOf(id)];
  const kind = checkIds.find(check => check === id);
  const productTopic = id === 'jobs' ? 'import' : id === 'manage' ? 'privacy' : id === 'letter' ? 'free' : undefined;
  const url = productOrigin + guidePath(locale,id);
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type':'Article', '@id':url+'#article', url, headline:title, description:summary, inLanguage:locale,
        mainEntityOfPage:url, author:{'@type':'Organization',name:'TH Analytica',url:'https://th-analytica.com/'},
        publisher:{'@type':'Organization',name:'TH Analytica',url:'https://th-analytica.com/'} },
      { '@type':'BreadcrumbList', itemListElement:[
        {'@type':'ListItem',position:1,name:'Motivationsboost',item:productOrigin+productLanguagePaths[locale]},
        {'@type':'ListItem',position:2,name:title,item:url},
      ] },
    ],
  };
  const entry = <section className="space-y-3 border-y border-slate-300 py-5">
          <h2 className="text-2xl font-semibold">{ui[19]}</h2>
          <GuideEntryLink topic={id} href={workspaceUrl(id,locale)}>{ui[5]}</GuideEntryLink>
          <p className="text-sm text-slate-700">{ui[6]}</p>
        </section>;
  return <main lang={locale} className="min-h-screen bg-[#faf7f1] text-slate-950">
    <div className="mx-auto max-w-4xl space-y-10 px-5 py-8 sm:px-8 sm:py-14">
      {publicProductApproved() && <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(schema).replace(/</g,'\\u003c')}} />}
      <nav className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-5">
        <Link href={productLanguagePaths[locale]} className="font-bold tracking-tight underline-offset-4 hover:underline">Motivationsboost</Link>
        <ul className="flex gap-4">{productLocales.map(language =>
          <li key={language}><Link className="underline" href={guidePath(language,id)} lang={language} hrefLang={language}
            aria-current={language === locale ? 'page' : undefined}>{language.toUpperCase()}</Link></li>)}</ul>
      </nav>
      {productTopic && <Link className="underline" href={productTopicPath(locale, productTopic)}>
        {productFacts[locale].topics[productTopic].title}
      </Link>}
      <article className="space-y-9">
        <header className="space-y-4"><p className="text-sm font-semibold text-[#853c27]">{ui[0]}</p>
          <h1 className="max-w-3xl font-serif text-4xl leading-tight tracking-tight sm:text-6xl">{title}</h1>
          <p className="max-w-2xl text-lg text-slate-700 sm:text-xl">{summary}</p></header>
        <section className="space-y-3" aria-labelledby="guide-steps"><h2 id="guide-steps" className="text-2xl font-semibold">{ui[1]}</h2>
          <ol className="list-decimal space-y-2 pl-6">{steps.split('|').map(step => <li key={step}>{step}</li>)}</ol></section>
        <section className="space-y-3 rounded-2xl bg-[#f2e7db] p-5 sm:p-7"><h2 className="text-xl font-semibold">{ui[2]}</h2><p>{example}</p></section>
        {id === 'letter' && entry}
        {kind && <GuideCheck kind={kind} locale={locale} />}
        {screens[id] && <figure className="overflow-hidden rounded-2xl border border-slate-300 bg-white">
          <Image src={'/landing/screens/'+screens[id]+'.webp'} alt={title+' · '+ui[2]} width={1200} height={740}
            sizes="(max-width: 800px) 95vw, 800px" className="h-auto w-full" />
          <figcaption className="px-4 py-2 text-sm text-slate-600">{ui[2]}</figcaption>
        </figure>}
        <section className="space-y-3"><h2 className="text-2xl font-semibold">{ui[3]}</h2><h3 className="font-semibold">{question}</h3><p>{answer}</p>
          <h3 className="font-semibold">{question2}</h3><p>{answer2}</p></section>
        {id !== 'letter' && entry}
      </article>
      <nav aria-label={ui[4]} className="space-y-3"><h2 className="text-xl font-semibold">{ui[4]}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">{related[id].map(topic =>
          <li key={topic}><Link href={guidePath(locale,topic)} className="underline">{guides[locale][topic][1]}</Link></li>)}</ul>
      </nav>
      <footer className="space-y-2 border-t border-slate-300 pt-5 text-sm">
        <a href={'mailto:'+productSupportEmail+'?subject='+encodeURIComponent(ui[17]+' · Motivationsboost')} className="font-semibold underline">{ui[17]}</a>
        <p>{ui[18]}</p>
        <a href={'mailto:'+productSupportEmail+'?subject='+encodeURIComponent(review[locale][0])+'&body='+encodeURIComponent(review[locale][1])}
          className="mr-4 underline">{review[locale][0]}</a>
        <a href="https://th-analytica.com/referenzen" className="underline">TH Analytica</a>
      </footer>
    </div>
  </main>;
}
