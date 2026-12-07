'use client';

import { guideIds, guidePath, guides } from '@/lib/career-guides';
import { guideUi } from '@/lib/guide-checks';
import { productFacts, productTopicPath, productTopics } from '@/lib/product-facts';
import { productFaq } from '@/lib/product-faq';
import { ProductComparison } from '@/components/product-facts';

import Image from 'next/image';
import Link from 'next/link';
import {
  AudioLines, BriefcaseBusiness, ClipboardList, Compass, FileCheck, FilePenLine,
  ContactRound, FileSearch, Globe2, Linkedin, ListChecks, MessagesSquare, ScanText, ShieldCheck, Wallet,
  type LucideIcon,
} from 'lucide-react';
import { billingWorkspacePath } from '@/lib/workspace-routes';
import { useProductLanguage } from '@/components/product-language';
import { legalCopy } from '@/lib/legal-translations';
import { PLANS, type PlanId } from '@/lib/plans';
import { productLanguagePaths, productSupportEmail } from '@/lib/public-product';
import { productLocales, type ProductLocale } from '@/lib/product-locale';
import { weeklyCheckoutCopy } from '@/lib/product-weekly-copy';
import { releasedLandingCopy } from '@/lib/released-landing-copy';
import { careerLandingCopy } from '@/lib/career-landing-copy';
import { careerShowcaseCopy } from '@/lib/career-showcase-copy';
import { applicationReviewCopy } from '@/lib/application-review-copy';
import { freeStartCopy } from '@/lib/free-start-copy';
import { LandingNavigation } from './landing-navigation';

const languageNames = { de: 'Deutsch', en: 'English', fr: 'Français', it: 'Italiano' };
const letterGuideExample = {
  de: 'Motivationsschreiben mit Beispiel',
  en: 'Cover letter guide with an example',
  fr: 'Guide de la lettre de motivation avec exemple',
  it: 'Guida alla lettera di motivazione con esempio',
} satisfies Record<ProductLocale, string>;

const featureIcons = {
  organise: ClipboardList,
  extract: ScanText,
  evidence: FileCheck,
  draft: FilePenLine,
  chat: MessagesSquare,
  search: BriefcaseBusiness,
  profile: ContactRound,
  cv: ListChecks,
  linkedin: Linkedin,
  interview: AudioLines,
  orientation: Compass,
  analysis: FileSearch,
  review: ShieldCheck,
} satisfies Record<string, LucideIcon>;

type FeatureCard = readonly [key: keyof typeof featureIcons, title: string, description: string];

const screenshots = [
  ['career-chat', 1029, 869],
  ['job-analysis', 1029, 996],
  ['cv-studio', 1092, 1877],
  ['applications', 1092, 1175],
] as const;
const planCopy = {
  de: { monthly: 'Monatsabo', yearly: 'Jahresabo', credits_small: 'Zusatzpaket klein', credits_large: 'Zusatzpaket gross',
    month: 'pro Monat', year: 'pro Jahr', once: 'einmalig', credits: 'KI-Credits', renew: 'Verlängert sich automatisch.',
    start: 'Im Konto auswählen', manage: 'Abo verwalten und kündigen' },
  en: { monthly: 'Monthly subscription', yearly: 'Annual subscription', credits_small: 'Small credit pack', credits_large: 'Large credit pack',
    month: 'per month', year: 'per year', once: 'one-time', credits: 'AI credits', renew: 'Renews automatically.',
    start: 'Select in your account', manage: 'Manage or cancel a subscription' },
  fr: { monthly: 'Abonnement mensuel', yearly: 'Abonnement annuel', credits_small: 'Petit pack de crédits', credits_large: 'Grand pack de crédits',
    month: 'par mois', year: 'par an', once: 'paiement unique', credits: 'crédits IA', renew: 'Renouvellement automatique.',
    start: 'Choisir dans votre compte', manage: 'Gérer ou résilier un abonnement' },
  it: { monthly: 'Abbonamento mensile', yearly: 'Abbonamento annuale', credits_small: 'Pacchetto crediti piccolo', credits_large: 'Pacchetto crediti grande',
    month: 'al mese', year: 'all’anno', once: 'pagamento unico', credits: 'crediti IA', renew: 'Rinnovo automatico.',
    start: 'Scegli nel tuo account', manage: 'Gestisci o disdici un abbonamento' },
} as const;

export function ReleasedProductHome({ offers, fixedLocale, career = false }: { offers: PlanId[]; fixedLocale?: ProductLocale; career?: boolean }) {
  const preferredLocale = useProductLanguage();
  const locale = fixedLocale ?? preferredLocale;
  const signupHref = '/app?start=signup&lang=' + locale;
  const copy = releasedLandingCopy[locale];
  const legal = legalCopy[locale];
  const weekly = weeklyCheckoutCopy[locale];
  const plans = planCopy[locale];
  const careerCopy = career ? careerLandingCopy[locale] : undefined;
  const showcase = career ? careerShowcaseCopy[locale] : undefined;
  const review = applicationReviewCopy[locale];
  const free = freeStartCopy[locale];
  const facts = productFacts[locale];
  const features: readonly FeatureCard[] = [
    ['organise', copy.organise, copy.organiseText],
    ['extract', copy.extract, copy.extractText],
    ['evidence', copy.evidenceReview, copy.evidenceReviewText],
    ['draft', copy.draft, copy.draftText],
    ...(careerCopy?.examples ?? []),
    ...(showcase?.modules ?? []),
    ['review', review.feature, review.benefit],
  ];
  return <div id="start" lang={locale} className="motivationsboost-landing">
    <a className="skip" href="#inhalt">{copy.skip}</a>
    <LandingNavigation showGuides={false} showCareerJourney={career} fixedLocale={fixedLocale} signupHref={signupHref} />
    <main id="inhalt">
      <section className="hero" aria-labelledby="hero-title">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            {showcase && <p className="eyebrow">{showcase.motto}</p>}
            <h1 id="hero-title" className="released-hero-title">{careerCopy?.title ?? copy.title}</h1>
            <p className="lead">{careerCopy?.lead ?? copy.lead}</p>
            <div className="actions">
              <Link className="button" href={signupHref}>{showcase?.start ?? copy.free}</Link>
              <Link className="button outline" href={guidePath(locale,'letter')}>{letterGuideExample[locale]}</Link>
            </div>
            {showcase && <>
              <ul className="hero-credit-assurance">{showcase.assurances.map(item => <li key={item}>{item}</li>)}</ul>
              <p className="hero-credit-eligibility">{showcase.eligibility}</p>
            </>}
            {!careerCopy && <p className="released-hero-slogan">{copy.slogan}</p>}
          </div>
          <figure className="media hero-media" data-slot="hero">
            <div className="media-art"><Image src="/landing/motivationsboost-01-hero-homeoffice.webp" width={1448} height={1086} alt={copy.heroAlt} sizes="(max-width: 610px) 100vw, 50vw" priority /></div>
          </figure>
        </div>
      </section>
      <section className="section wrap" aria-labelledby="product-facts-title">
        <h2 id="product-facts-title">{facts.heading}</h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {[ShieldCheck, Wallet, Globe2].map((Icon, index) => <li key={facts.facts[index]} className="rounded-xl border border-slate-300 p-4">
            <Icon aria-hidden="true" className="mb-2 h-6 w-6 text-emerald-800" />{facts.facts[index]}
          </li>)}
        </ul>
        <ul aria-label={facts.links} className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
          {productTopics.map(topic => <li key={topic}><Link className="underline" href={productTopicPath(locale, topic)}>{facts.topics[topic].title}</Link></li>)}
        </ul>
      </section>
      <section className="section sand" aria-labelledby="human-review-principle">
        <div className="wrap">
          <ShieldCheck aria-hidden="true" className="mb-3 h-8 w-8 text-emerald-800" />
          <h2 id="human-review-principle" className="max-w-3xl">{review.principle}</h2>
          <p className="mt-3 max-w-2xl">{review.benefit}</p>
          <div className="actions"><Link className="button outline" href={signupHref}>{copy.free}</Link></div>
        </div>
      </section>
      <section className="section wrap" id="funktionen">
        <div className="section-heading"><h2>{copy.features}</h2></div>
        <div className="features">
          {features.map(([key, title, description]) => {
            const Icon = featureIcons[key];
            return <article key={key}>
              <span aria-hidden="true"><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>;
          })}
        </div>
      </section>
      {showcase && <>
        <section className="section process" id="ablauf" aria-labelledby="career-journey-title">
          <div className="wrap">
            <h2 id="career-journey-title">{showcase.journey}</h2>
            <ol className="career-journey">
              {showcase.steps.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
            </ol>
          </div>
        </section>
        <section className="section wrap" aria-labelledby="career-screens-title">
          <div className="section-heading"><h2 id="career-screens-title">{showcase.screens}</h2><p>{showcase.examples}</p></div>
          <div className="career-screens">
            {screenshots.map(([file, width, height], index) => {
              const src = '/landing/screens/' + file + '.webp';
              const title = showcase.screenNames[index];
              return <figure key={file} data-screen={file}>
                <a href={src}>
                  <Image src={src} alt={title} width={width} height={height} sizes="(max-width: 650px) 100vw, (max-width: 1000px) 50vw, 400px" />
                </a>
                <figcaption>{title}</figcaption>
              </figure>;
            })}
          </div>
        </section>
        <section className="section sand" aria-labelledby="career-dialogue-title">
          <div className="wrap">
            <div className="section-heading"><h2 id="career-dialogue-title">{showcase.dialogue}</h2><p>{showcase.dialogueNote}</p></div>
            <div className="career-dialogues">
              {showcase.dialogues.map(messages => <ol key={messages[0]}>
                {messages.map((message, index) => <li key={message}>
                  <strong>{index % 2 === 0 ? showcase.person : showcase.assistant}</strong>
                  <p>{message}</p>
                </li>)}
              </ol>)}
            </div>
          </div>
        </section>
      </>}
      <section className="section sand" aria-labelledby="vision-title">
        <div className="wrap">
          <h2 id="vision-title" className="max-w-3xl">{copy.vision.title}</h2>
          <p className="mt-3 max-w-2xl">{copy.vision.body}</p>
          <p className="mt-4 max-w-2xl"><strong>{copy.vision.principle}</strong></p>
        </div>
      </section>
      <section className="section dark" id="datenschutz">
        <div className="wrap split privacy">
          <figure className="media landscape" data-slot="privacy">
            <div className="media-art"><Image src="/landing/motivationsboost-04-karriereplanung-zuhause.webp" width={1448} height={1086} alt={copy.privacyAlt} sizes="(max-width: 610px) 100vw, 50vw" /></div>
          </figure>
          <div><h2>{copy.privacyTitle}</h2><p>{copy.privacyBody}</p><Link href="/datenschutz">{legal.datenschutz}</Link></div>
        </div>
      </section>
      <section className="section wrap" id="preise">
        <div className="section-heading">
          <h2>{copy.pricing}</h2>
          {offers.length > 0 && <p>{copy.creditsExplanation}</p>}
        </div>
        <div className="pricing">
          <article><h3>FREE</h3><p className="price"><span>CHF</span> 0.00</p><p>{copy.freeDescription}</p><p>{free.text}</p><Link className="button outline" href={signupHref}>{copy.free}</Link></article>
          {offers.map(id => {
            const plan = PLANS[id];
            const label = id === 'weekly' ? weekly.title : id === 'poweruser' ? plan.label : plans[id];
            const period = plan.interval === 'P1Y' ? plans.year : plan.interval ? plans.month : plans.once;
            return <article key={id} className={id === 'weekly' ? 'plan-highlight' : undefined}>
              <h3>{label}</h3><p className="price"><span>CHF</span> {(plan.amount / 100).toFixed(2)}</p>
              <p>{id === 'weekly' ? weekly.description :
                <>{period} · {plan.limit} {plans.credits}{plan.interval && <> {plans.month}. {plans.renew}</>}</>}</p>
              <Link className={id === 'weekly' ? 'button gold' : 'button outline'} href={billingWorkspacePath + '#' + (id === 'weekly' ? 'wochenpass' : id)}>
                {id === 'weekly' ? copy.purchase : plans.start}
              </Link>
            </article>;
          })}
        </div>
      </section>
      <section className="section wrap" aria-labelledby="compare-title">
        <h2 id="compare-title" className="mb-4">{facts.topics.compare.title}</h2>
        <ProductComparison locale={locale} />
        <Link className="mt-4 inline-block underline" href={productTopicPath(locale, 'compare')}>{facts.topics.compare.sections[0][0]}</Link>
      </section>
      <section className="section wrap" aria-labelledby="application-review-faq">
        <h2 id="application-review-faq">FAQ</h2>
        <details className="mt-3 rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold">{review.question}</summary>
          <p className="mt-2 max-w-2xl">{review.answer}</p>
        </details>
        <details className="mt-3 rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold">{free.question}</summary>
          <p className="mt-2 max-w-2xl">{career ? free.flexibleAnswer : free.answer}</p>
        </details>
        {[...productFaq[locale], ...(showcase?.faq ?? [])].map(([question, answer]) => <details className="mt-3 rounded-lg border p-4" key={question}>
          <summary className="cursor-pointer font-semibold">{question}</summary>
          <p className="mt-2 max-w-2xl">{answer}</p>
        </details>)}
      </section>
      {showcase && <section className="section closing" aria-labelledby="career-start-title">
        <div className="wrap"><h2 id="career-start-title">{showcase.start}</h2><p>{free.text}</p>
          <Link className="button" href={signupHref}>{showcase.start}</Link></div>
      </section>}
    </main>
    <section className="wrap py-8" aria-labelledby="guides-heading">
      <h2 id="guides-heading" className="mb-4 text-2xl font-semibold">{guideUi[locale][0]}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{guideIds.map(topic =>
        <li key={topic}><Link className="underline" href={guidePath(locale,topic)}>{guides[locale][topic][1]}</Link></li>)}</ul>
    </section>
    <footer className="site-footer"><div className="wrap footer-grid">
      <div><a className="brand" href="#start"><span className="brand-icon" aria-hidden="true" />Motivations<span>boost</span></a>
        <p>{copy.support} <a href={'mailto:' + productSupportEmail}>{productSupportEmail}</a></p>
        <a href="https://th-analytica.com">TH Analytica</a>
      </div>
      <div><h2>{copy.legal}</h2><ul>
        <li><Link href="/about" lang="de">TH Analytica · Motivationsboost</Link></li>
        <li><Link href="/impressum">{legal.impressum}</Link></li>
        <li><Link href="/datenschutz">{legal.datenschutz}</Link></li>
        <li><Link href="/agb">{legal.agb}</Link></li>
        <li><Link href={billingWorkspacePath + '#abonnement'}>{plans.manage}</Link></li>
      </ul></div>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {productLocales.map(language => <li key={language}>
          <Link href={productLanguagePaths[language]} hrefLang={language} lang={language}>{languageNames[language]}</Link>
        </li>)}
      </ul>
    </div></footer>
  </div>;
}
