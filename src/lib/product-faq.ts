import { productFacts } from './product-facts';
import type { ProductLocale } from './product-locale';

const questions = {
  de: ['Wann nutzt Motivationsboost FREE externe KI?', 'Wie lese ich ein fotografiertes Stelleninserat aus?', 'Wer entscheidet, was abgeschickt wird?'],
  en: ['When does Motivationsboost FREE use external AI?', 'How do I read a photographed vacancy?', 'Who decides what to send?'],
  fr: ['Quand Motivationsboost FREE utilise-t-il une IA externe ?', 'Comment lire une annonce photographiée ?', 'Qui décide de ce qui est envoyé ?'],
  it: ['Quando usa l’IA esterna Motivationsboost FREE?', 'Come leggo un annuncio fotografato?', 'Chi decide cosa inviare?'],
} satisfies Record<ProductLocale, string[]>;

const review = {
  de: 'Du prüfst Namen, Anforderungen und Erfahrungsbeispiele im Entwurf. Passe den Wortlaut an deine eigene Ausdrucksweise an. Du entscheidest, welche Dateien du einreichst. Motivationsboost verschickt keine Bewerbungen.',
  en: 'Check names, requirements and examples from your experience. Edit the draft in your own voice. You choose what files to submit. Motivationsboost does not send applications.',
  fr: 'Vérifiez les noms, les exigences et les exemples de votre parcours. Reformulez le brouillon avec vos propres mots. Vous choisissez les fichiers à envoyer. Motivationsboost ne transmet pas les candidatures.',
  it: 'Verifica nomi, requisiti ed esempi della tua esperienza. Adatta la bozza al tuo modo di esprimerti. Tu scegli quali documenti inviare. Motivationsboost non invia le candidature.',
};

function answers(locale: ProductLocale) {
  const { facts, topics } = productFacts[locale];
  const [free, photo, control] = questions[locale];
  return [[free, facts[1]], [photo, topics.import.sections[0][1]], [control, review[locale]]] as const;
}

export const productFaq = { de: answers('de'), en: answers('en'), fr: answers('fr'), it: answers('it') };
