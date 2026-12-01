'use client';

import { useState } from 'react';
import { CareerVoice } from './career-voice';
import type { CareerMemory } from '@/lib/career-memory';
import type { ProductLocale } from '@/lib/product-locale';

type Plan = NonNullable<CareerMemory['plan']>;
const checkpoints = [30, 90, 180, 365] as const;
const copy = {
  de: {
    interview: 'Vorstellungsgespräch üben', role: 'Zielstelle', start: 'Training starten', answer: 'Deine Antwort', review: 'Antwort prüfen und weiter',
    item: 'Frage', feedback: 'Selbstprüfung zu Situation, Aufgabe, Handlung und Ergebnis', coaching: 'Individuelles KI-Feedback im Chat vorbereiten',
    finish: 'Übung abgeschlossen', restart: 'Neue Übung', plan: 'Persönlicher Karriereplan', goal: 'Berufliches Ziel', checkpoint: 'Tage', done: 'Erledigt',
    save: 'Karriereplan lokal speichern', saved: 'Karriereplan gespeichert', delete: 'Karriereplan löschen', compare: 'Karriereplan im Chat prüfen lassen',
    prompts: ['Warum interessierst du dich für diese Stelle, und welche konkrete Erfahrung bringst du dafür mit?', 'Beschreibe eine schwierige Aufgabe, die zu dieser Rolle passt. Was genau hast du persönlich getan?', 'Wie hast du das Resultat deiner Arbeit überprüft?', 'Welche Frage möchtest du der verantwortlichen Person stellen?'],
    verify: ['Habe ich die Ausgangslage benannt?', 'Ist meine eigene Aufgabe klar?', 'Beschreibe ich eine konkrete Handlung?', 'Kann ich das genannte Ergebnis belegen?'],
    defaults: ['Eine Zielrolle festlegen und Anforderungen mit eigenen Nachweisen abgleichen.', 'Eine priorisierte Kompetenzlücke bearbeiten und einen Nachweis dafür erstellen.', 'Bewerbungen und Rückmeldungen auswerten und die Suchstrategie anpassen.', 'Das Ziel und den Fortschritt prüfen und die nächsten Schritte planen.'],
  },
  en: {
    interview: 'Practise for an interview', role: 'Target role', start: 'Start practice', answer: 'Your answer', review: 'Review answer and continue',
    item: 'Question', feedback: 'Self-check for situation, task, action and result', coaching: 'Prepare individual AI feedback in chat',
    finish: 'Practice complete', restart: 'Start another practice', plan: 'Personal career plan', goal: 'Career goal', checkpoint: 'days', done: 'Complete',
    save: 'Save career plan on this device', saved: 'Career plan saved', delete: 'Delete career plan', compare: 'Review this career plan in chat',
    prompts: ['Why are you interested in this role, and what concrete experience would you bring?', 'Describe a difficult task relevant to this role. What did you personally do?', 'How did you measure the result of your work?', 'What question would you ask the hiring team?'],
    verify: ['Did I describe the situation?', 'Was my responsibility clear?', 'Did I describe a specific action?', 'Can I substantiate the result?'],
    defaults: ['Choose a target role and compare its requirements with your evidence.', 'Address one priority skill gap and create evidence of your progress.', 'Review applications and feedback and adjust the search strategy.', 'Review your goal and progress and plan the next steps.'],
  },
  fr: {
    interview: 'S’entraîner à un entretien', role: 'Poste visé', start: 'Démarrer l’entraînement', answer: 'Votre réponse', review: 'Examiner la réponse et continuer',
    item: 'Question', feedback: 'Vérification de la situation, de la tâche, de l’action et du résultat', coaching: 'Préparer un retour IA individuel dans le chat',
    finish: 'Entraînement terminé', restart: 'Nouvel entraînement', plan: 'Plan de carrière personnel', goal: 'Objectif professionnel', checkpoint: 'jours', done: 'Terminé',
    save: 'Enregistrer le plan sur cet appareil', saved: 'Plan enregistré', delete: 'Supprimer le plan de carrière', compare: 'Examiner le plan dans le chat',
    prompts: ['Pourquoi ce poste vous intéresse-t-il et quelle expérience concrète apportez-vous ?', 'Décrivez une tâche difficile liée au poste. Qu’avez-vous fait personnellement ?', 'Comment avez-vous vérifié le résultat de votre travail ?', 'Quelle question poseriez-vous à l’équipe de recrutement ?'],
    verify: ['Ai-je décrit la situation ?', 'Ma responsabilité est-elle claire ?', 'Ai-je décrit une action concrète ?', 'Puis-je justifier le résultat ?'],
    defaults: ['Choisir un poste et comparer ses exigences avec vos justificatifs.', 'Travailler une compétence prioritaire et documenter les progrès.', 'Analyser les candidatures et les retours puis ajuster la recherche.', 'Revoir l’objectif et les progrès puis planifier la suite.'],
  },
  it: {
    interview: 'Allenati per il colloquio', role: 'Ruolo desiderato', start: 'Inizia l’allenamento', answer: 'La tua risposta', review: 'Esamina la risposta e continua',
    item: 'Domanda', feedback: 'Autoverifica di situazione, compito, azione e risultato', coaching: 'Prepara un feedback IA individuale nella chat',
    finish: 'Allenamento completato', restart: 'Nuovo allenamento', plan: 'Piano di carriera personale', goal: 'Obiettivo professionale', checkpoint: 'giorni', done: 'Completato',
    save: 'Salva il piano sul dispositivo', saved: 'Piano salvato', delete: 'Elimina il piano di carriera', compare: 'Esamina il piano nella chat',
    prompts: ['Perché ti interessa questo ruolo e quale esperienza concreta puoi offrire?', 'Descrivi un compito difficile pertinente al ruolo. Cosa hai fatto personalmente?', 'Come hai verificato il risultato del tuo lavoro?', 'Quale domanda faresti al team di selezione?'],
    verify: ['Ho descritto la situazione?', 'La mia responsabilità è chiara?', 'Ho indicato un’azione concreta?', 'Posso dimostrare il risultato?'],
    defaults: ['Scegli un ruolo e confronta i requisiti con i tuoi riscontri.', 'Colma una lacuna prioritaria e documenta i progressi.', 'Esamina candidature e riscontri e aggiorna la ricerca.', 'Rivedi obiettivo e progressi e pianifica i passi successivi.'],
  },
} as const;

export function CareerTraining({ locale, vacancy, onDraft }: {
  locale: ProductLocale; vacancy: string; onDraft: (topic: 'interview', text: string) => void;
}) {
  const t = copy[locale];
  const [role, setRole] = useState('');
  const [step, setStep] = useState(-1);
  const [answer, setAnswer] = useState('');
  const [answers, setAnswers] = useState<string[]>([]);
  const [checked, setChecked] = useState<number[]>([]);
  const question = t.prompts[step];
  const start = (role || vacancy.split('\n')[0] || '').trim().slice(0, 160);

  return <details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t.interview}</summary>
    {step === -1 ? <>
      <label className="block">{t.role}<input className="block w-full rounded border p-2" maxLength={160} placeholder={start}
        value={role} onChange={event => setRole(event.target.value)} /></label>
      <button type="button" className="rounded border px-3 py-1" disabled={!start} onClick={() => { setRole(start); setStep(0); }}>{t.start}</button>
    </> : question ? <>
      <h3 className="font-medium">{role} · {t.item} {step + 1}/{t.prompts.length}</h3>
      <p>{question}</p>
      <label className="block">{t.answer}<textarea className="block w-full rounded border p-2" maxLength={900} rows={4}
        value={answer} onChange={event => setAnswer(event.target.value)} /></label>
      <CareerVoice locale={locale} text={question} onDictate={value => setAnswer(current => [current, value].filter(Boolean).join(' ').slice(0, 900))} />
      <fieldset className="space-y-1 text-sm">
        <legend>{t.feedback}</legend>
        {t.verify.map((label, index) => <label className="block" key={label}>
          <input type="checkbox" checked={checked.includes(index)} onChange={event => setChecked(list =>
            event.target.checked ? [...list, index] : list.filter(item => item !== index))} /> {label}
        </label>)}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="rounded border px-3 py-1" disabled={!answer.trim()}
          onClick={() => { setAnswers(list => [...list, answer]); setAnswer(''); setChecked([]); setStep(step + 1); }}>{t.review}</button>
        <button type="button" className="rounded border px-3 py-1" disabled={!answer.trim()} onClick={() =>
          onDraft('interview', [t.coaching, role, question, answer].join('\n').slice(0, 2400))}>{t.coaching}</button>
      </div>
    </> : <>
      <h3 className="font-medium">{t.finish}</h3>
      <ol className="space-y-2">{answers.map((response, index) => <li key={index} className="break-words">
        <strong>{t.prompts[index]}</strong><p>{response}</p>
      </li>)}</ol>
      <button type="button" className="rounded border px-3 py-1" onClick={() => { setStep(-1); setAnswers([]); }}>{t.restart}</button>
    </>}
  </details>;
}

export function CareerPlan({ locale, savedPlan, defaultGoal, onSave, onDraft }: {
  locale: ProductLocale; savedPlan: Plan | undefined; defaultGoal: string; onSave: (plan?: Plan) => Promise<boolean>;
  onDraft: (topic: 'planning', text: string) => void;
}) {
  const t = copy[locale];
  const [edited, setEdited] = useState<Plan>();
  const [saved, setSaved] = useState(false);
  const plan = edited ?? savedPlan ?? { goal: defaultGoal.slice(0, 600), steps: t.defaults.map(text => ({ text, done: false })) };

  return <details className="space-y-3 rounded border p-4">
    <summary className="cursor-pointer font-semibold">{t.plan}</summary>
    <label className="block">{t.goal}<textarea className="block w-full rounded border p-2" rows={3} maxLength={600} value={plan.goal}
      onChange={event => { setSaved(false); setEdited({ ...plan, goal: event.target.value }); }} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      {checkpoints.map((days, index) => <fieldset className="space-y-2 rounded border p-3" key={days}>
        <legend>{days} {t.checkpoint}</legend>
        <textarea className="block w-full rounded border p-2" rows={3} maxLength={450} aria-label={days + ' ' + t.checkpoint}
          value={plan.steps[index]?.text ?? ''} onChange={event => {
            setSaved(false);
            setEdited({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, text: event.target.value } : item) });
          }} />
        <label><input type="checkbox" checked={plan.steps[index]?.done ?? false} onChange={event => {
          setSaved(false);
          setEdited({ ...plan, steps: plan.steps.map((item, i) => i === index ? { ...item, done: event.target.checked } : item) });
        }} /> {t.done}</label>
      </fieldset>)}
    </div>
    <div className="flex flex-wrap gap-3">
      <button type="button" className="rounded border px-3 py-1" disabled={!plan.goal.trim()} onClick={() => {
        void onSave(plan).then(success => { setSaved(success); if (success) setEdited(undefined); });
      }}>{t.save}</button>
      <button type="button" className="rounded border px-3 py-1" disabled={!plan.goal.trim()} onClick={() =>
        onDraft('planning', [t.compare, plan.goal, ...plan.steps.map((step, index) =>
          checkpoints[index] + ' ' + t.checkpoint + ' · ' + step.text)].join('\n').slice(0, 2400))}>{t.compare}</button>
      {savedPlan && <button type="button" className="underline" onClick={() => {
        void onSave().then(success => { if (success) { setEdited(undefined); setSaved(false); } });
      }}>{t.delete}</button>}
    </div>
    {saved && <p role="status">{t.saved}</p>}
  </details>;
}
