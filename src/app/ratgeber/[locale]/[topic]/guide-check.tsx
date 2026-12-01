'use client';

import { useState, type FormEvent } from 'react';
import { rememberGuide } from '@/components/guide-entry';
import { track } from '@vercel/analytics';
import { type CheckId } from '@/lib/career-guides';
import { checkSignals, compareTerms, guideUi, indicators } from '@/lib/guide-checks';
import type { ProductLocale } from '@/lib/product-locale';

const notice = {
 de: 'Ich bitte darum, meine Bewerbungsunterlagen persönlich zu prüfen und Entscheidungen nicht ausschliesslich automatisiert zu treffen.',
 en: 'I would appreciate an individual review of my application and ask that decisions are not made solely by automated means.',
 fr: 'Je souhaite que mon dossier soit examiné par une personne et que la décision ne repose pas uniquement sur un traitement automatisé.',
 it: 'Chiedo che una persona esamini la mia candidatura e che la decisione non si basi esclusivamente su procedure automatizzate.',
};
const control = 'rounded-lg border border-slate-800 px-4 py-2 font-semibold focus-visible:outline-2';

function recordCheck(kind: CheckId, locale: ProductLocale) {
  if (process.env.NODE_ENV !== 'production') return;
  try {
    if (localStorage.getItem('motivationsboost.public-measurement') !== 'yes') return;
    const seenKey = 'motivationsboost.guide-check.' + locale + '.' + kind;
    if (!sessionStorage.getItem(seenKey)) {
      track('guide_check_completed', { check: kind, locale });
      sessionStorage.setItem(seenKey,'1');
    }
    rememberGuide(kind,true);
  } catch { /* Keep the check available without analytics. */ }
}

export function GuideCheck({ kind, locale }: { kind: CheckId; locale: ProductLocale }) {
  const ui = guideUi[locale];
  const labels = indicators[locale];
  const [text, setText] = useState('');
  const [requirements, setRequirements] = useState('');
  const [checked, setChecked] = useState([false,false,false,false]);
  const [result, setResult] = useState<React.ReactNode>(null);
  const [invalid, setInvalid] = useState(false);
  const [copied, setCopied] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (kind === 'human') return;
    if (kind === 'manage') {
      setResult(<p>{labels[14]}: {checked.filter(value => !value).length}</p>);
    } else if (!text.trim() || (kind === 'jobs' && !requirements.trim())) {
      setInvalid(true);
      setResult(null);
      return;
    } else if (kind === 'jobs') {
      setResult(<ul className="list-disc space-y-1 pl-5">{compareTerms(requirements, text).map(({ line, matches }, index) =>
        <li key={index}><strong>{line}</strong><br />{labels[9]}: {matches.join(', ') || '—'}</li>)}</ul>);
    } else {
      const flags = checkSignals(kind, text);
      const offset = { reference: 0, cv: 3, ats: 6 }[kind];
      setResult(kind === 'ats' && !flags.some(Boolean) ? <p>{ui[15]}</p> : <ul className="space-y-2">
        {flags.map((flag,index) => <li key={index}>{kind === 'ats' ? flag ? '⚠ ' : '· ' : flag ? '✓ ' : '– '}{labels[offset+index]}</li>)}
      </ul>);
    }
    setInvalid(false);
    recordCheck(kind, locale);
  }

  return <section aria-labelledby="guide-check-title" className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 sm:p-7">
    <h2 id="guide-check-title" className="text-2xl font-semibold">{ui[7]}</h2><p>{ui[8]}</p>
    {kind === 'human' ? <>
      <textarea spellCheck={false} autoComplete="off" aria-label={ui[7]} className="min-h-28 w-full rounded border border-slate-400 p-3" readOnly value={notice[locale]} />
      <button type="button" className={control} onClick={async () => {
        try { await navigator.clipboard.writeText(notice[locale]); setCopied(true); recordCheck(kind,locale); }
        catch { setCopied(false); }
      }}>{ui[12]}</button>
      {copied && <p role="status">{ui[13]}</p>}
    </> : <form className="space-y-4" onSubmit={submit}>
      {kind === 'manage' ? labels.slice(10,14).map((label,index) =>
        <label key={label} className="flex items-center gap-3"><input type="checkbox" checked={checked[index]} onChange={event =>
          setChecked(previous => previous.map((value,i) => i === index ? event.target.checked : value))} />{label}</label>)
        : <>
          {kind === 'jobs' && <label className="block">{ui[10]}<textarea spellCheck={false} autoComplete="off" className="mt-1 block w-full rounded border border-slate-400 p-3"
            value={requirements} maxLength={1500} rows={4} onChange={event => setRequirements(event.target.value)} /></label>}
          <label className="block">{ui[9]}<textarea spellCheck={false} autoComplete="off" className="mt-1 block w-full rounded border border-slate-400 p-3"
            value={text} maxLength={12000} rows={6} onChange={event => setText(event.target.value)} /></label>
        </>}
      <button className={control}>{ui[11]}</button>
      {invalid && <p role="alert">{ui[16]}</p>}
      {result && <div aria-live="polite" className="space-y-2 break-words rounded-lg bg-slate-50 p-4">
        {(kind === 'reference' || kind === 'cv') && <p>{ui[14]}</p>}{result}
      </div>}
    </form>}
  </section>;
}
