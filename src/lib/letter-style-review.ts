import { checkLetterQuality, genericLetterMatches } from './letter-quality';
import type { ProductLocale } from './product-locale';

export const letterReviewCopy = {
  de: {
    connection: 'Nenne eine konkrete Aufgabe, ein Projekt oder eine Arbeitsweise aus dem Inserat und erkläre deinen Bezug dazu.',
    situation: 'Beschreibe eine echte Situation. Wo und wann war das, und worum ging es?',
    action: 'Was hast du selbst getan?', result: 'Was kam dabei heraus? Beschreibe, was du beobachten konntest.',
    missingDetails: 'Ergänze im Beispiel deine eigene Handlung und das beobachtete Ergebnis.',
    heading: 'Vor dem Export überarbeiten',
    stock: 'Ersetze «{text}» durch einen konkreten Bezug aus dem Inserat oder deiner Erfahrung.',
    repeated: 'Die Wendung «{text}» kommt mehrfach vor. Prüfe, welche Stelle du kürzen kannst.',
    opening: 'Mehrere Sätze beginnen mit «{text}». Beginne einen davon mit der Situation oder dem Ergebnis.',
    starter: '{n} einmalige Startcredits für eine KI-Belegauswahl.',
    budget: 'Die KI-Belegauswahl ist wegen des Monatsbudgets vorübergehend pausiert. Dein Guthaben bleibt erhalten.',
  },
  en: {
    connection: 'Name a specific responsibility, project or working practice in the posting and explain your connection to it.',
    situation: 'Describe a real situation. Where and when did it happen, and what was at stake?',
    action: 'What did you do yourself?', result: 'What happened as a result? Describe what you observed.',
    missingDetails: 'Add your own action and the outcome you observed.',
    heading: 'Edits to consider before export',
    stock: 'Replace “{text}” with a detail from the posting or your experience.',
    repeated: '“{text}” appears more than once. See where you can shorten the text.',
    opening: 'Several sentences begin with “{text}”. Try starting one with the situation or the outcome.',
    starter: '{n} one-time starter credits for one AI evidence selection.',
    budget: 'The monthly budget has temporarily paused AI evidence selection. Your credits remain available.',
  },
  fr: {
    connection: 'Citez une tâche, un projet ou une méthode de travail de l’annonce et expliquez votre lien avec cet élément.',
    situation: 'Décrivez une situation réelle. Où, quand et dans quel contexte ?',
    action: 'Qu’avez-vous fait personnellement ?', result: 'Quel résultat avez-vous observé ?',
    missingDetails: 'Ajoutez votre propre action et le résultat observé.',
    heading: 'À revoir avant l’export',
    stock: 'Remplacez « {text} » par un détail tiré de l’annonce ou de votre expérience.',
    repeated: '« {text} » revient plusieurs fois. Voyez quel passage vous pouvez raccourcir.',
    opening: 'Plusieurs phrases commencent par « {text} ». Essayez de commencer par la situation ou le résultat.',
    starter: '{n} crédits de départ utilisables une fois pour la sélection par IA.',
    budget: 'Le budget mensuel suspend temporairement la sélection par IA. Vos crédits restent disponibles.',
  },
  it: {
    connection: 'Cita un compito, un progetto o un metodo indicato nell’annuncio e spiega il tuo legame con quel punto.',
    situation: 'Descrivi una situazione reale. Dove e quando è successa, e qual era il contesto?',
    action: 'Che cosa hai fatto personalmente?', result: 'Quale risultato hai osservato?',
    missingDetails: 'Aggiungi la tua azione e il risultato che hai osservato.',
    heading: 'Da rivedere prima dell’esportazione',
    stock: 'Sostituisci «{text}» con un dettaglio dell’annuncio o della tua esperienza.',
    repeated: '«{text}» ricorre più volte. Controlla dove puoi accorciare il testo.',
    opening: 'Più frasi iniziano con «{text}». Prova a iniziare dalla situazione o dal risultato.',
    starter: '{n} crediti iniziali una tantum per una selezione di evidenze con l’IA.',
    budget: 'Il budget mensile sospende temporaneamente la selezione con l’IA. I tuoi crediti restano disponibili.',
  },
} as const;

const commonPhrases: Record<Exclude<ProductLocale, 'de'>, string[]> = {
  en: ['i am writing to express my interest', 'i am a team player', 'i am the ideal candidate'],
  fr: ['je me permets de vous adresser', 'je suis la personne idéale', 'je suis très motivé'],
  it: ['con la presente', 'sono il candidato ideale', 'sono fortemente motivato'],
};

export function letterStyleHints(letter: string, language: ProductLocale) {
  const copy = letterReviewCopy[language];
  const normalized = letter.normalize('NFC').toLocaleLowerCase(language).replaceAll('ß', 'ss');
  const stock = language === 'de' ? genericLetterMatches(normalized)
    : commonPhrases[language].filter(phrase => normalized.includes(phrase));
  const hints = stock.map(phrase => copy.stock.replace('{text}', phrase));
  if (language === 'de') {
    const figures = checkLetterQuality(letter).find(finding => finding.code === 'UNVERIFIED_FIGURES');
    if (figures) hints.push(figures.guidance);
  }
  const segments = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter(language, { granularity: 'sentence' }).segment(letter)].map(({ segment }) => segment)
    : letter.split(/[.!?\n]+/);
  const sentences = segments.map(segment => segment.toLocaleLowerCase(language).match(/[\p{L}]+/gu) ?? []);
  const starts = new Map<string, number>();
  const phrases = new Map<string, number>();
  for (const words of sentences) {
    if (words.length < 4) continue;
    const start = words.slice(0, 2).join(' ');
    starts.set(start, (starts.get(start) ?? 0) + 1);
    for (let index = 2; index + 3 < words.length; index++) {
      const phrase = words.slice(index, index + 4).join(' ');
      phrases.set(phrase, (phrases.get(phrase) ?? 0) + 1);
    }
  }
  const repeated = [...phrases].find(([, count]) => count > 1);
  if (repeated) hints.push(copy.repeated.replace('{text}', repeated[0]));
  for (const [start, count] of starts) {
    if (count > 1) hints.push(copy.opening.replace('{text}', start));
  }
  return hints.slice(0, 5);
}
