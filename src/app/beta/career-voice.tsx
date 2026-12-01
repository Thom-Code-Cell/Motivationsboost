'use client';

import { useEffect, useRef, useState } from 'react';
import type { ProductLocale } from '@/lib/product-locale';

type LocalRecognizer = {
  lang: string; processLocally: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start(): void; abort(): void;
};
type Recognizer = {
  new(): LocalRecognizer;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
};
const locales: Record<ProductLocale, string> = { de: 'de-CH', en: 'en-GB', fr: 'fr-CH', it: 'it-CH' };
const copy = {
  de: ['Lokal diktieren', 'Vorlesen', 'Wiedergabe stoppen', 'Lokale Spracheingabe oder Stimme auf diesem Gerät nicht verfügbar.', 'Mikrofon wird verwendet'],
  en: ['Dictate locally', 'Read aloud', 'Stop playback', 'On-device dictation or voice is unavailable on this device.', 'Using microphone'],
  fr: ['Dicter localement', 'Lire à voix haute', 'Arrêter la lecture', 'La dictée ou la voix locale est indisponible sur cet appareil.', 'Microphone utilisé'],
  it: ['Detta in locale', 'Leggi ad alta voce', 'Interrompi la lettura', 'Dettatura o voce locale non disponibile su questo dispositivo.', 'Microfono in uso'],
} as const;

export function CareerVoice({ locale, text, onDictate }: { locale: ProductLocale; text: string; onDictate: (value: string) => void }) {
  const t = copy[locale];
  const [usingMic, setUsingMic] = useState(false);
  const [error, setError] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const recognition = useRef<LocalRecognizer | null>(null);

  useEffect(() => {
    setEnabled(Boolean(window.speechSynthesis || (window as typeof window & { SpeechRecognition?: Recognizer }).SpeechRecognition));
    return () => {
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  async function dictate() {
    setError(false);
    const constructor = (window as typeof window & { SpeechRecognition?: Recognizer }).SpeechRecognition;
    const language = locales[locale];
    if (!constructor?.available || usingMic) { setError(true); return; }
    try {
      const status = await constructor.available({ langs: [language], processLocally: true });
      if (status !== 'available') { setError(true); return; }
      const instance = new constructor();
      instance.lang = language;
      instance.processLocally = true;
      instance.maxAlternatives = 1;
      instance.onresult = event => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) onDictate(transcript);
      };
      instance.onerror = () => setError(true);
      instance.onend = () => { recognition.current = null; setUsingMic(false); };
      recognition.current = instance;
      setUsingMic(true);
      instance.start();
    } catch {
      setUsingMic(false);
      setError(true);
    }
  }

  function speak() {
    setError(false);
    const speech = window.speechSynthesis;
    const voice = speech?.getVoices().find(item => item.localService && item.lang.toLowerCase().startsWith(locale));
    if (!text || !voice) { setError(true); return; }
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 4000));
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onerror = event => { if (event.error !== 'interrupted' && event.error !== 'canceled') setError(true); };
    speech.speak(utterance);
  }

  if (!enabled) return null;
  return <div className="flex flex-wrap items-center gap-3 text-sm">
    <button type="button" className="underline" disabled={usingMic} onClick={() => void dictate()}>{t[0]}</button>
    {text && <>
      <button type="button" className="underline" onClick={speak}>{t[1]}</button>
      <button type="button" className="underline" onClick={() => window.speechSynthesis?.cancel()}>{t[2]}</button>
    </>}
    {usingMic && <span role="status">{t[4]}</span>}
    {error && <span role="status">{t[3]}</span>}
  </div>;
}
