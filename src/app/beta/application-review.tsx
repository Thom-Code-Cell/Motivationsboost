'use client';

import { useId, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { applicationReviewCopy } from '@/lib/application-review-copy';
import {
  applicationPrivacyNotices, maximumNoticeLength, reviewDocumentKinds, reviewForDocument, reviewNoticeText,
  type ApplicationReview, type ReviewDocumentKind,
} from '@/lib/application-privacy-notice';
import { productLocales, isProductLocale, type ProductLocale } from '@/lib/product-locale';

const languageNames = { de: 'Deutsch', en: 'English', fr: 'Français', it: 'Italiano' };

type SettingsProps = {
  locale: ProductLocale;
  documentLanguage: ProductLocale;
  value: ApplicationReview;
  onChange: (next: ApplicationReview) => void;
  documents: Record<ReviewDocumentKind, string>;
};

export function ApplicationReviewEditor(props: SettingsProps & { kind: ReviewDocumentKind }) {
  return <details className="rounded-lg border">
    <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
      {applicationReviewCopy[props.locale].title}
    </summary>
    <ApplicationReviewSettings {...props} compact />
  </details>;
}

export function ApplicationReviewSettings({ locale, documentLanguage, value, onChange, documents, kind, compact = false }:
  SettingsProps & { kind?: ReviewDocumentKind; compact?: boolean }) {
  const titleId = useId();
  const copy = applicationReviewCopy[locale];
  const language = value.language ?? documentLanguage;
  const [previewKind, setPreviewKind] = useState<ReviewDocumentKind>('letter');
  const [copyStatus, setCopyStatus] = useState<'noticeCopied' | 'copyFailed'>();
  const activePreview = kind ?? previewKind;
  const preview = reviewForDocument(documents[activePreview], activePreview, value, documentLanguage);
  const note = reviewNoticeText(value, documentLanguage);

  function toggle(kind: ReviewDocumentKind, checked: boolean) {
    const enabled = checked ? [...new Set([...value.enabled, kind])] : value.enabled.filter(item => item !== kind);
    onChange({ ...value, enabled });
  }

  return <section className={compact ? 'space-y-3 border-t p-3' : 'space-y-3 rounded-xl border p-4 sm:p-5'} aria-labelledby={titleId}>
    <h3 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
      <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0 text-emerald-700" />{copy.title}
    </h3>
    <p className="text-sm">{copy.limits}</p>
    <label className="flex items-start gap-2 rounded-lg bg-slate-100 p-3 font-medium">
      <input type="checkbox" className="mt-1" checked={value.active}
        onChange={event => onChange({ ...value, active: event.target.checked })} />{copy.activate}
    </label>
    <label className="block">{copy.language}
      <select className="ml-2 max-w-full rounded border p-1" value={value.language ?? ''} onChange={event => {
        const selected = event.target.value;
        onChange({ ...value, language: isProductLocale(selected) ? selected : undefined });
      }}>
        <option value="">{copy.sameLanguage}</option>
        {productLocales.map(locale => <option key={locale} value={locale} lang={locale}>{languageNames[locale]}</option>)}
      </select>
    </label>
    <label className="block">{copy.text}
      <textarea lang={language} className="block w-full rounded-lg border p-3 text-sm" rows={5} maxLength={maximumNoticeLength}
        value={value.customText[language] ?? applicationPrivacyNotices[language]}
        onChange={event => {
          setCopyStatus(undefined);
          onChange({ ...value, customText: { ...value.customText, [language]: event.target.value } });
        }} />
    </label>
    {value.customText[language] !== undefined && <button type="button" className="text-sm underline"
      onClick={() => onChange({ ...value, customText: { ...value.customText, [language]: undefined } })}>{copy.reset}</button>}
    <button type="button" className="mr-3 rounded border px-3 py-2 text-sm" disabled={!note} onClick={async () => {
      try {
        await navigator.clipboard.writeText(note);
        setCopyStatus('noticeCopied');
      } catch {
        setCopyStatus('copyFailed');
      }
    }}>{copy.noticeCopy}</button>
    {copyStatus && <p role="status" className="text-sm">{copy[copyStatus]}</p>}
    <fieldset disabled={!value.active} className="flex flex-wrap gap-x-4 gap-y-2 text-sm disabled:opacity-60">
      <legend className="sr-only">{copy.title}</legend>
      {reviewDocumentKinds.map((item, index) => (!kind || kind === item) && <label key={item} className="flex items-center gap-2">
        <input type="checkbox" checked={value.enabled.includes(item)} onChange={event => toggle(item, event.target.checked)} />{copy.kinds[index]}
      </label>)}
    </fieldset>
    <div className="space-y-2">
      {kind ? <p className="text-sm font-semibold">{copy.preview}</p> : <label className="block text-sm font-semibold">{copy.preview}
        <select className="ml-2 max-w-full rounded border p-1 font-normal" value={activePreview}
          onChange={event => setPreviewKind(event.target.value as ReviewDocumentKind)}>
          {reviewDocumentKinds.map((item, index) => <option key={item} value={item}>{copy.kinds[index]}</option>)}
        </select>
      </label>}
      <div role="region" aria-label={copy.preview} className="max-h-52 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border bg-slate-50 p-3 text-sm">
        {preview || copy.previewEmpty}
      </div>
    </div>
    <p className="text-sm">{copy.legalContext}</p>
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
      <a href="https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_21" target="_blank" rel="noreferrer" className="underline">{copy.sources[0]}</a>
      <a href="https://eur-lex.europa.eu/eli/reg/2016/679/oj" target="_blank" rel="noreferrer" className="underline">{copy.sources[1]}</a>
    </div>
  </section>;
}
