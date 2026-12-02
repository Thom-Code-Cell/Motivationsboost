import type { ProductLocale } from './product-locale';

export const productTopics = ['free', 'privacy', 'import', 'compare', 'swiss'] as const;
export type ProductTopic = (typeof productTopics)[number];

type Topic = {
  slug: string;
  title: string;
  summary: string;
  sections: readonly (readonly [heading: string, text: string])[];
};
type Facts = {
  heading: string;
  links: string;
  facts: readonly [string, string, string];
  topics: Record<ProductTopic, Topic>;
  compare: readonly [string, string, string, string, string, string, string, string, string];
};

const topic = (slug: string, title: string, summary: string, ...sections: Topic['sections']): Topic =>
  ({ slug, title, summary, sections });

export const productFacts = {
  de: {
    heading: 'So arbeitest du mit Motivationsboost',
    links: 'Produktinformationen',
    facts: ['Bewerbungen, Unterlagen und geführte Entwürfe bleiben in deiner Browser-Ablage.',
      'FREE kostet CHF 0.00 ohne Abo. Die geführte Vorlage läuft lokal ohne externe KI. Nach E-Mail-Bestätigung kannst du einmalige Startcredits für freiwillige Aktionen mit externer KI einsetzen.',
      'Für Bewerbungen in der Schweiz. Die Oberfläche ist auf Deutsch, Englisch, Französisch und Italienisch verfügbar.'],
    topics: {
      free: topic('kostenlos', 'Kostenlos bewerben mit FREE', 'Organisiere deine Bewerbungen und verfasse einen eigenen Briefentwurf für CHF 0.00.',
        ['Geführter Entwurf ohne externe KI', 'Erstelle ein Konto und öffne den Arbeitsbereich. Übernimm die wichtigsten Anforderungen aus dem Inserat. Ergänze ein konkretes Beispiel aus deiner Laufbahn, bearbeite den Entwurf und lade ihn herunter. Diese Schritte brauchen keine KI-Credits.'],
        ['Freiwillige Startcredits', 'Nach E-Mail-Bestätigung sind einmalig drei Startcredits vorgesehen. Externe KI wird erst für eine ausdrücklich gestartete Aktion eingesetzt. Die Credits erneuern sich nicht. FREE erfordert weder ein Abo noch Zahlungsdaten.']),
      privacy: topic('datenschutz-technologie', 'Wo deine Bewerbungsdaten verarbeitet werden', 'Browser-Ablage, Kontodaten, Linkimport und freiwillige KI haben unterschiedliche Datenwege.',
        ['Auf deinem Gerät', 'Neue Bewerbungen und Dateien sowie geführte Entwürfe bleiben im Browser. Auch die Texterkennung läuft dort. Löschen von Browserdaten oder Wechsel des Browserprofils kann die Ablage unzugänglich machen. Exportiere eine Sicherung und verwahre sie an einem geeigneten Ort.'],
        ['Konto und Stellenlink', 'Anmeldung und Bestätigung erfordern Kontodaten auf dem Server. Beim Linkimport ruft der Server die von dir eingegebene öffentliche HTTPS-Adresse auf. Nutze dafür keine Anmeldelinks oder Links mit persönlichen Zugangsdaten.'],
        ['Externe KI und Messung', 'Wenn du eine KI-Aktion ausdrücklich startest, verarbeitet OpenAI die für diese Aktion ausgewählten Angaben. Das gilt für Startcredits und gekaufte Credits. Die optionale Website-Messung erfasst mit Zustimmung bereinigte Seitenaufrufe und Ladezeiten. Die Datenschutzhinweise beschreiben zusätzlich interne Betriebskennzahlen und gegebenenfalls gespeicherte Radar-Einstellungen.']),
      import: topic('stelleninserate-erfassen', 'Stelleninserate als Foto, PDF, Text oder Link erfassen', 'Hole die wichtigsten Angaben aus einem Stelleninserat in deinen Bewerbungsentwurf.',
        ['Foto oder PDF', 'Wähle im Arbeitsbereich eine unterstützte Datei für die Texterkennung im Browser. Fotografiere die ganze Anzeige möglichst gerade und bei guter Beleuchtung. Prüfe den erkannten Text, besonders Stellenbezeichnung, Arbeitgeber, Frist und Referenznummer.'],
        ['Öffentlicher Link oder kopierter Text', 'Der Linkimport versucht, eine öffentliche HTTPS-Seite abzurufen. Inhalte hinter einem Login oder auf gesperrten Seiten können fehlen. Kopiere in diesem Fall den relevanten Text selbst und überprüfe ihn anhand des Originalinserats.']),
      compare: topic('vergleich', 'Wie sich Bewerbungsabläufe unterscheiden', 'Vergleiche konkrete Arbeitsweisen bei Ablage, Briefentwurf und Versand.',
        ['So prüfst du ein Angebot', 'Frag vor dem Einfügen eines Lebenslaufs, wo Dokumente verarbeitet werden, wann Kosten entstehen und ob du deinen Entwurf exportieren kannst. Prüfe die Tarif- und Datenschutzhinweise des jeweiligen Anbieters.']),
      swiss: topic('bewerben-schweiz', 'Bewerben in der Schweiz', 'Richte Schreiben, Dossier und Einreichung auf die konkrete Ausschreibung aus.',
        ['Sprache und Anrede', 'Orientiere dich an der Sprache des Inserats und der gewünschten Anrede. In einem deutschsprachigen Schweizer Schreiben ist «Freundliche Grüsse» eine gängige Schlussformel. Erkläre mit einem überprüfbaren Beispiel, wie deine Erfahrung zu einer konkreten Aufgabe passt.'],
        ['Dossier und Versand', 'Prüfe, welche Beilagen der Arbeitgeber wünscht und wie du sie einreichen sollst. Häufig relevant sind Lebenslauf und passende Zeugnisse oder Diplome. Prüfe Dateinamen, Frist und Empfänger im Originalinserat. Du entscheidest selbst, was du einreichst.']),
    },
    compare: ['Merkmal', 'Motivationsboost FREE', 'Eigene Dokumente und Tabelle', 'Ablage', 'Browser mit Sicherungsexport', 'Speicherort hängt von deiner Einstellung ab', 'Briefentwurf', 'Geführte Vorlage mit eigenen Beispielen', 'Eigene Vorlage und manuelles Übertragen'],
  },
  en: {
    heading: 'How Motivationsboost works',
    links: 'Product information',
    facts: ['Application records, supporting documents and guided drafts stay in your browser storage.',
      'FREE costs CHF 0.00 with no subscription. Guided drafting runs locally without external AI. After verifying your email, you can use one-time starter credits for optional actions with external AI.',
      'Designed for job applications in Switzerland. The interface is available in German, English, French and Italian.'],
    topics: {
      free: topic('free', 'Apply for jobs with FREE', 'Track applications and draft a cover letter for CHF 0.00.',
        ['Guided drafting without external AI', 'Create an account and open the workspace. Note the main requirements in the advert, add a concrete example from your experience, then edit and download the draft. These steps use no AI credits.'],
        ['Optional starter credits', 'Email verification makes you eligible for three one-time credits. External AI runs only for an action you explicitly start. The credits do not renew. FREE requires no subscription or payment details.']),
      privacy: topic('privacy-technology', 'Where your application data is processed', 'Browser storage, account details, link imports and optional AI follow different paths.',
        ['On your device', 'New application records, files and guided drafts stay in the browser, which also handles text recognition. Clearing browser data or switching profiles can make your workspace unavailable. Export a backup and store it somewhere appropriate.'],
        ['Account and vacancy link', 'Sign-in and verification require server-side account data. For link import, the server requests the public HTTPS URL you provide. Avoid sign-in links or URLs containing personal credentials.'],
        ['External AI and measurement', 'When you explicitly start an AI action, OpenAI processes the data selected for it. This applies to starter and purchased credits. With your permission, optional website measurement covers cleaned page views and loading times. The privacy notice also explains internal operational metrics and any saved radar settings.']),
      import: topic('capture-job-adverts', 'Capture job adverts from photos, PDFs, text or links', 'Bring the key details of a vacancy into your application draft.',
        ['Photo or PDF', 'Select a supported file for text recognition in the workspace. Photograph the entire advert straight on in good light. Check the extracted text, especially the job title, employer, deadline and reference number.'],
        ['Public link or copied text', 'Link import tries to retrieve a public HTTPS page. Pages that block requests or require sign-in may be unavailable. If so, paste the relevant text and check it against the original advert.']),
      compare: topic('compare', 'Compare application workflows', 'Compare how you store documents, draft a letter and submit an application.',
        ['What to look for', 'Before entering CV details, check where documents are processed, what incurs a charge and whether you can export drafts. See each provider’s pricing and privacy notice.']),
      swiss: topic('applying-in-switzerland', 'Applying for jobs in Switzerland', 'Tailor your letter, documents and submission to the vacancy.',
        ['Language and greeting', 'Follow the language and form of address used in the advert. A common sign-off in German-speaking Switzerland is “Freundliche Grüsse”. Use a verifiable example to show how your experience relates to a specific duty.'],
        ['Documents and submission', 'Check which attachments the employer asks for and how to submit them. A CV and relevant references or diplomas are common. Confirm filenames, deadline and recipient against the original advert. You decide what to send.']),
    },
    compare: ['Feature', 'Motivationsboost FREE', 'Your own documents and spreadsheet', 'Storage', 'Browser with backup export', 'Storage depends on your settings', 'Cover letter draft', 'Guided template with your examples', 'Your template and manual copying'],
  },
  fr: {
    heading: 'Comment fonctionne Motivationsboost',
    links: 'Informations sur le produit',
    facts: ['Les candidatures, pièces jointes et brouillons guidés restent dans le stockage de votre navigateur.',
      'FREE coûte CHF 0.00 sans abonnement. La rédaction guidée se fait localement sans IA externe. Après vérification de votre e-mail, vous pouvez utiliser des crédits de départ uniques pour des actions facultatives avec IA externe.',
      'Pour les candidatures en Suisse. Interface en allemand, anglais, français et italien.'],
    topics: {
      free: topic('gratuit', 'Postuler gratuitement avec FREE', 'Suivez vos candidatures et préparez une lettre de motivation pour CHF 0.00.',
        ['Rédaction guidée sans IA externe', 'Créez un compte et ouvrez votre espace de travail. Relevez les exigences de l’annonce, ajoutez un exemple de votre parcours, puis corrigez et téléchargez le brouillon. Ces étapes ne consomment aucun crédit IA.'],
        ['Crédits de départ facultatifs', 'Après vérification de votre adresse e-mail, trois crédits sont prévus une seule fois. L’IA externe intervient uniquement si vous lancez une action. Les crédits ne se renouvellent pas. FREE ne demande ni abonnement ni données de paiement.']),
      privacy: topic('technologie-confidentialite', 'Où sont traitées vos données de candidature', 'Le navigateur, le compte, l’import par lien et l’IA facultative suivent des circuits distincts.',
        ['Sur votre appareil', 'Les nouvelles candidatures, les fichiers et les brouillons guidés restent dans le navigateur, qui effectue aussi la reconnaissance de texte. Effacer ses données ou changer de profil peut rendre le dossier inaccessible. Exportez une sauvegarde et conservez-la dans un endroit approprié.'],
        ['Compte et lien vers une offre', 'La connexion et la vérification d’adresse nécessitent des données de compte sur le serveur. Pour importer un lien, le serveur interroge l’adresse HTTPS publique saisie. Évitez les liens de connexion ou contenant des identifiants personnels.'],
        ['IA externe et mesure', 'Lorsque vous lancez une action IA, OpenAI traite les données sélectionnées pour cette action, avec les crédits de départ ou achetés. Avec votre accord, la mesure facultative couvre les visites publiques filtrées et les temps de chargement. La notice décrit aussi les statistiques internes et les paramètres de veille éventuellement enregistrés.']),
      import: topic('saisir-offres', 'Saisir une offre depuis une photo, un PDF, un texte ou un lien', 'Récupérez les éléments essentiels de l’annonce pour votre candidature.',
        ['Photo ou PDF', 'Sélectionnez un fichier compatible dans votre espace de travail. Photographiez toute l’annonce de face et avec un bon éclairage. Vérifiez le texte reconnu, surtout le poste, l’employeur, le délai et la référence.'],
        ['Lien public ou texte copié', 'L’import tente de récupérer une page HTTPS publique. Certaines pages bloquent l’accès ou nécessitent une connexion. Dans ce cas, copiez le texte utile et vérifiez-le dans l’annonce originale.']),
      compare: topic('comparaison', 'Comparer des façons de préparer ses candidatures', 'Comparez le stockage, la rédaction et la préparation de l’envoi.',
        ['Critères à vérifier', 'Avant de saisir votre CV, vérifiez où les documents sont traités, quelles actions sont payantes et si vous pouvez exporter vos brouillons. Consultez les tarifs et la notice de confidentialité de chaque service.']),
      swiss: topic('postuler-en-suisse', 'Postuler en Suisse', 'Adaptez votre lettre, votre dossier et votre envoi à l’offre.',
        ['Langue et formule d’appel', 'Suivez la langue de l’annonce et le registre utilisé. En Suisse alémanique, «Freundliche Grüsse» est une formule de clôture courante. Montrez avec un exemple vérifiable comment votre expérience répond à une tâche du poste.'],
        ['Dossier et envoi', 'Vérifiez les pièces requises et le mode d’envoi. Un CV et les certificats ou diplômes pertinents sont souvent utiles. Contrôlez les noms de fichiers, le délai et le destinataire. Vous décidez ce que vous envoyez.']),
    },
    compare: ['Critère', 'Motivationsboost FREE', 'Vos documents et votre tableur', 'Stockage', 'Navigateur avec export de sauvegarde', 'Lieu selon vos réglages', 'Brouillon de lettre', 'Modèle guidé avec vos exemples', 'Votre modèle avec saisie manuelle'],
  },
  it: {
    heading: 'Come funziona Motivationsboost',
    links: 'Informazioni sul prodotto',
    facts: ['Le candidature, i documenti e le bozze guidate restano nella memoria del browser.',
      'FREE costa CHF 0.00 senza abbonamento. La bozza guidata si prepara in locale senza IA esterna. Dopo la verifica dell’e-mail puoi usare i crediti iniziali una tantum per azioni facoltative con IA esterna.',
      'Per le candidature in Svizzera. Interfaccia in tedesco, inglese, francese e italiano.'],
    topics: {
      free: topic('gratis', 'Candidarsi gratis con FREE', 'Organizza le candidature e prepara una lettera di motivazione per CHF 0.00.',
        ['Bozza guidata senza IA esterna', 'Crea un account e apri l’area di lavoro. Annota i requisiti principali, aggiungi un esempio della tua esperienza, poi modifica e scarica la bozza. Questi passaggi non consumano crediti IA.'],
        ['Crediti iniziali facoltativi', 'Dopo la verifica dell’e-mail sono previsti tre crediti una tantum. L’IA esterna interviene solo per le azioni che avvii esplicitamente. I crediti non si rinnovano. FREE non richiede abbonamenti o dati di pagamento.']),
      privacy: topic('tecnologia-privacy', 'Dove vengono trattati i dati delle candidature', 'Memoria del browser, account, importazione da link e IA facoltativa seguono percorsi diversi.',
        ['Sul tuo dispositivo', 'Le nuove candidature, i file e le bozze guidate restano nel browser, che riconosce anche il testo. Cancellare i dati del browser o cambiare profilo può rendere l’archivio inaccessibile. Esporta una copia di sicurezza e salvala in un luogo adatto.'],
        ['Account e link all’offerta', 'Per accedere e verificare l’e-mail servono dati dell’account sul server. Per importare un link, il server richiama l’indirizzo HTTPS pubblico inserito. Evita link di accesso o contenenti credenziali personali.'],
        ['IA esterna e misurazione', 'Quando avvii un’azione IA, OpenAI tratta i dati selezionati per quell’azione. Vale per i crediti iniziali e acquistati. Con il tuo consenso la misurazione facoltativa rileva visite pubbliche filtrate e tempi di caricamento. L’informativa descrive anche le metriche interne e le eventuali impostazioni del radar salvate.']),
      import: topic('acquisire-annunci', 'Acquisire annunci da foto, PDF, testo o link', 'Porta i dati principali dell’annuncio nella bozza di candidatura.',
        ['Foto o PDF', 'Seleziona un file compatibile nell’area di lavoro. Fotografa l’intero annuncio, frontalmente e con una buona luce. Verifica il testo riconosciuto, soprattutto ruolo, datore di lavoro, scadenza e riferimento.'],
        ['Link pubblico o testo copiato', 'L’importazione tenta di leggere una pagina HTTPS pubblica. Alcune pagine bloccano le richieste o richiedono un accesso. In tal caso, copia il testo utile e confrontalo con l’annuncio originale.']),
      compare: topic('confronto', 'Confrontare diversi modi di candidarsi', 'Confronta come archivi i documenti, prepari una bozza e organizzi l’invio.',
        ['Cosa controllare', 'Prima di inserire i dati del curriculum, verifica dove vengono trattati i documenti, quali azioni sono a pagamento e se puoi esportare le bozze. Consulta i prezzi e l’informativa del servizio.']),
      swiss: topic('candidarsi-in-svizzera', 'Candidarsi in Svizzera', 'Adatta lettera, documenti e invio all’offerta di lavoro.',
        ['Lingua e saluto', 'Segui la lingua e il registro dell’annuncio. Nella Svizzera tedesca «Freundliche Grüsse» è una formula di chiusura comune. Mostra con un esempio verificabile come la tua esperienza risponde a un compito concreto.'],
        ['Documenti e invio', 'Verifica quali allegati sono richiesti e come inviarli. Spesso servono un curriculum e attestati o diplomi pertinenti. Controlla nomi dei file, scadenza e destinatario nell’annuncio originale. Decidi tu cosa inviare.']),
    },
    compare: ['Criterio', 'Motivationsboost FREE', 'Documenti e foglio di calcolo propri', 'Archivio', 'Browser con esportazione di sicurezza', 'Posizione a seconda delle impostazioni', 'Bozza della lettera', 'Modello guidato con i tuoi esempi', 'Modello proprio e inserimento manuale'],
  },
} satisfies Record<ProductLocale, Facts>;

export function productTopicPath(locale: ProductLocale, id: ProductTopic) {
  return '/informationen/' + locale + '/' + productFacts[locale].topics[id].slug;
}
