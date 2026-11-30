export const guideUi = {
 de: ['Bewerbungsratgeber','So gehst du vor','Fiktives Beispiel','Häufige Frage','Passende Werkzeuge','Werkzeug kostenlos öffnen','Drei einmalige KI-Credits nach E-Mail-Bestätigung.','Kostenloser Kurzcheck','Texte werden für diesen Check nur in diesem Browser verarbeitet. Keine Registrierung erforderlich.','Text einfügen','Anforderungen aus dem Inserat, eine pro Zeile','Prüfen','Hinweis kopieren','Kopiert','Diese Zeichen und Abschnitte wurden erkannt. Prüfe fehlende Punkte im Original.','Keine Warnzeichen nach diesen einfachen Regeln gefunden. Prüfe auch Reihenfolge und Darstellung selbst.','Bitte füge den benötigten Text ein.','Freiwilliges Feedback','Bitte sende keine Unterlagen oder Bewerbungsdaten. Eine Veröffentlichung erfolgt nur nach separater Zustimmung.','Weiter zur passenden Funktion'],
 en: ['Application guides','What to do','Fictional example','Common question','Related tools','Open the free workspace','Three one-time AI credits after email verification.','Free quick check','Text for this check is processed in this browser. No account is needed.','Paste text','Requirements from the vacancy, one per line','Check','Copy notice','Copied','These features were detected. Check any missing points against the original.','These simple rules found no warning signs. Review order and appearance yourself.','Paste the text needed for the check.','Voluntary feedback','Leave out documents and application details. Publication requires separate consent.','Continue to the relevant tool'],
 fr: ['Guides de candidature','Étapes pratiques','Exemple fictif','Question fréquente','Outils associés','Ouvrir l’espace gratuit','Trois crédits IA offerts une seule fois après confirmation de l’e-mail.','Contrôle rapide gratuit','Pour ce contrôle, le texte est traité dans ce navigateur. Aucun compte requis.','Coller le texte','Exigences de l’annonce, une par ligne','Vérifier','Copier le texte','Copié','Ces éléments ont été repérés. Vérifiez les éléments manquants dans l’original.','Ces règles simples n’ont trouvé aucun signal. Vérifiez vous-même l’ordre et la présentation.','Collez le texte requis pour le contrôle.','Retour facultatif','Ne transmettez ni documents ni données de candidature. Toute publication nécessite un accord séparé.','Accéder à l’outil correspondant'],
 it: ['Guide per candidarsi','Come procedere','Esempio fittizio','Domanda frequente','Strumenti correlati','Apri lo spazio gratuito','Tre crediti IA una tantum dopo la verifica dell’e-mail.','Controllo rapido gratuito','Il testo per questo controllo viene elaborato nel browser. Non serve un account.','Incolla il testo','Requisiti dell’annuncio, uno per riga','Controlla','Copia la richiesta','Copiato','Sono stati rilevati questi elementi. Verifica gli elementi mancanti nell’originale.','Queste regole non hanno trovato segnali critici. Controlla l’ordine e l’aspetto.','Incolla il testo necessario.','Feedback facoltativo','Ometti documenti e dati della candidatura. La pubblicazione richiede un consenso separato.','Apri lo strumento corrispondente'],
} as const;

export const indicators = {
 de: ['Zeitangabe','Aufgaben oder Funktion','Beurteilungsabschnitt','Berufserfahrung','Ausbildung','Kompetenzen','Mehrspaltige Abstände oder Tabulatoren','Unlesbare Ersatzzeichen','Sehr kurze oder fehlende Textebene','Gefundene Wörter','Frist notiert','Anforderungen geprüft','Belege geprüft','PDF- oder Word-Export kontrolliert','Offene Punkte'],
 en: ['Date or year','Duties or role','Assessment section','Work experience','Education','Skills','Wide gaps or tabs','Unreadable replacement characters','Very short or missing text layer','Words found','Deadline noted','Requirements reviewed','Evidence reviewed','PDF or Word export checked','Open items'],
 fr: ['Date ou année','Missions ou fonction','Section d’évaluation','Expérience professionnelle','Formation','Compétences','Espaces larges ou tabulations','Caractères de remplacement illisibles','Couche de texte très courte ou absente','Mots repérés','Délai noté','Exigences vérifiées','Justificatifs vérifiés','Export PDF ou Word vérifié','Points ouverts'],
 it: ['Data o anno','Mansioni o ruolo','Sezione di valutazione','Esperienza professionale','Formazione','Competenze','Spazi ampi o tabulazioni','Caratteri sostitutivi illeggibili','Livello di testo molto breve o assente','Parole rilevate','Scadenza annotata','Requisiti verificati','Prove verificate','Esportazione PDF o Word controllata','Punti aperti'],
} as const;

export function checkSignals(kind: 'reference'|'cv'|'ats', text: string) {
  const value = text.normalize('NFC');
  const rules = {
    reference: [
      /\b(?:19|20)\d{2}\b/u,
      /aufgaben|funktion|tätigkeit|responsibilit|duties|fonction|missions|mansioni|ruolo/iu,
      /leistung|verhalten|beurteilung|performance|appréciation|évaluation|valutazione|prestazioni/iu,
    ],
    cv: [
      /berufserfahrung|work experience|employment history|expérience|esperienza/iu,
      /ausbildung|bildung|education|formation|formazione|istruzione/iu,
      /kompetenzen|kenntnisse|skills|compétences|competenze/iu,
    ],
    ats: [/\t|[^\s] {5,}[^\s]/u, /\uFFFD|\u0000/u, /^[\s\S]{0,80}$/u],
  };
  return rules[kind].map(rule => rule.test(value));
}

export function compareTerms(requirements: string, profile: string) {
  const words = (value: string) => value.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const known = new Set(words(profile));
  return requirements.split(/\r?\n/u).map(line => line.trim()).filter(Boolean).slice(0,8).map(line => ({
    line,
    matches: [...new Set(words(line).filter(word => word.length >= 4 && known.has(word)))],
  }));
}
