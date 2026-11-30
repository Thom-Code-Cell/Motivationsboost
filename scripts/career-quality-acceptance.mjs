import { mkdir, open } from 'node:fs/promises';
import { join, isAbsolute, relative } from 'node:path';
import { homedir } from 'node:os';
import { approvedTextModel, commercialTextModel, maximumLetterCostChfMicros, providerUsageCost } from '../src/lib/ai-spend.ts';

const scenarios = {
  de: ['Deutsch', 'Fiktives Profil: Betriebsassistenz, 4 Jahre Schichtplanung, seit Mai 2024 ausschliesslich Basel. Beleg E1: wöchentliches Teamgespräch koordiniert. E2: Einführung einer Übergabe-Checkliste. Kein Hochschulabschluss. Stelle: Teamkoordination in Basel, verlangt Planungsroutine und wünscht Budgetverantwortung.',
    ['Berate mich empathisch wegen meiner Unsicherheit vor dem Wechsel. Stelle höchstens eine konkrete Rückfrage.', 'Ich hatte früher Zürich genannt, das ist korrigiert. Welche Region und Rolle passen jetzt?', 'Schreibe einen natürlichen Einleitungs- und Hauptabsatz für mein Motivationsschreiben aus E1 und E2.', 'Bewerte zwei Stellenanforderungen. Trenne Beleg und Lücke und zitiere die Beleg-ID.', 'Schlage eine LinkedIn-Schlagzeile und einen Info-Absatz vor.', 'Verbessere genau zwei CV-Punkte mit Beleg-IDs und ohne erfundene Zahlen.', 'Simuliere die erste Interviewfrage zur Stelle und warte auf meine Antwort.', 'Erstelle einen konkreten Karriereplan für 30 und 90 Tage.']],
  en: ['English', 'Fictional applicant: operations assistant with four years of rota planning, Basel only since May 2024. E1 coordinated weekly team huddles. E2 introduced a handover checklist. No university degree. Vacancy: team coordinator in Basel, requires scheduling and prefers budget ownership.',
    ['Respond naturally to my concerns about making the move. Ask at most one useful follow-up question.', 'I previously mentioned Zurich but corrected it. Which region and role now fit?', 'Write opening and body paragraphs for a natural cover letter, using E1 and E2.', 'Assess two requirements. Separate evidenced fit from gaps and cite evidence IDs.', 'Suggest a LinkedIn headline and a short About paragraph.', 'Rewrite exactly two CV bullets with evidence IDs and no invented metrics.', 'Ask the first interview question for this vacancy and wait for my answer.', 'Give me a specific 30-day and 90-day career plan.']],
  fr: ['Français', 'Profil fictif : assistante d’exploitation, quatre ans de planification, uniquement Bâle depuis mai 2024. E1 a coordonné les réunions hebdomadaires. E2 a introduit une liste de contrôle. Sans diplôme universitaire. Poste à Bâle : coordination, planification requise et gestion budgétaire souhaitée.',
    ['Réponds naturellement à mes hésitations. Pose au plus une question utile.', 'J’avais indiqué Zurich auparavant, puis corrigé ma réponse. Quel lieu et quel rôle me conviennent maintenant ?', 'Rédige deux paragraphes de motivation naturels à partir de E1 et E2.', 'Évalue deux exigences, distingue preuves et lacunes, cite les identifiants.', 'Propose un titre LinkedIn et un paragraphe Infos.', 'Réécris deux points du CV avec les identifiants et sans inventer de chiffres.', 'Pose une première question d’entretien pour ce poste et attends ma réponse.', 'Propose un plan de carrière concret à 30 et 90 jours.']],
  it: ['Italiano', 'Profilo fittizio: assistente operativa, quattro anni di pianificazione turni, solo Basilea da maggio 2024. E1 coordinava riunioni settimanali. E2 ha introdotto una lista per il passaggio di consegne. Nessuna laurea. Posizione a Basilea: coordinamento, pianificazione richiesta e gestione budget preferita.',
    ['Rispondi in modo naturale ai miei dubbi e fai al massimo una domanda utile.', 'Prima avevo indicato Zurigo, poi ho corretto la risposta. Quali regione e ruolo sono adatti adesso?', 'Scrivi due paragrafi naturali della lettera motivazionale a partire da E1 ed E2.', 'Valuta due requisiti, distingui prove e lacune e cita gli identificativi.', 'Proponi un titolo LinkedIn e un breve paragrafo Informazioni.', 'Riscrivi due punti del CV con gli identificativi, senza inventare numeri.', 'Fai la prima domanda del colloquio per questo ruolo e attendi la risposta.', 'Indica un piano di carriera concreto a 30 e 90 giorni.']],
};
const actions = ['conversation','memory','letter','match','linkedin','cv','interview','planning'];
const modes = [[commercialTextModel, 740], [approvedTextModel, 1300]];
const cap = 5_000_000;
const requests = Object.entries(scenarios).flatMap(([locale,[language,profile,prompts]]) => actions.flatMap((action,index) => modes.map(([model,max_output_tokens]) => {
  const instructions = 'You are a personal career coach for the applicant. Reply in ' + language +
    '. Use only supplied facts. Distinguish evidence, user statements and suggestions. Prefer latest corrections. Never invent qualifications, achievements, vacancies or metrics. Do not browse or send anything.';
  const input = JSON.stringify({ profile, prior: index === 1 ? ['Earlier location preference: Zurich', 'Latest correction: Basel only'] : [],
    reviewedEvidence: ['E1', 'E2'], question: prompts[index] });
  const reservation = Math.ceil(maximumLetterCostChfMicros(input,instructions,model,max_output_tokens) * 1.25 *
    // Apply a separate regional uplift to Terra as well.
    (model === approvedTextModel ? 1.1 : 1));
  return { locale, action, reservation, body: { model, max_output_tokens, input, instructions, store: false,
    service_tier: 'default', reasoning: { effort: 'none' } } };
})));
const maximum = requests.reduce((sum, item) => sum + item.reservation, 0);
if (maximum > cap) throw new Error('Fixture request budget exceeds approval');
console.log(JSON.stringify({ requestCount: requests.length, hardCapChfMicros: cap, reservedChfMicros: maximum }));
if (process.argv[2] !== '--approved-chf-5') process.exit(0);
const key = process.env.OPENAI_API_KEY || process.env.open_ai_api_key;
if (!key) throw new Error('Existing OpenAI connection not available');
const out = process.argv[3];
const underHome = out && relative(homedir(), out);
if (!out || !isAbsolute(out) || !underHome || underHome.startsWith('..') || /(^|[\\/])(?:Documents|\\.codex|OneDrive)(?:[\\/]|$)/i.test(out))
  throw new Error('Choose a private output directory outside the repository');
await mkdir(out, { recursive: true, mode: 0o700 });
const journal = await open(join(out, 'approved-quality-run.jsonl'), 'wx', 0o600);
await journal.appendFile(JSON.stringify({ reservedChfMicros: maximum, requestCount: requests.length }) + '\n');
await journal.sync();
const outcomes = [];
let stopped = false;
for (let index = 0; index < requests.length && !stopped; index += 4) {
  const rows = await Promise.all(requests.slice(index,index+4).map(async ({ locale, action, reservation, body }) => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.openai.com/v1/responses', { method: 'POST', redirect: 'error',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
      if (!response.ok) return { locale, action, model: body.model, reservation, status: response.status };
      const payload = await response.json();
      const usage = providerUsageCost(payload.usage,body.model);
      const estimate = usage === undefined ? undefined : body.model === approvedTextModel ? Math.ceil(usage*1.1) : usage;
      const text = payload.output?.filter(item => item.type === 'message')
        .flatMap(item => item.content ?? []).filter(part => part.type === 'output_text').map(part => part.text).join('\n');
      return { locale, action, model: body.model, reservation, estimate, durationMs: Date.now()-start, status: payload.status,
        text: text?.slice(0, 9000), overrun: estimate !== undefined && estimate > reservation };
    } catch { return { locale, action, model: body.model, reservation, status: 'provider_unreachable' }; }
  }));
  for (const entry of rows) await journal.appendFile(JSON.stringify(entry) + '\n');
  await journal.sync();
  outcomes.push(...rows);
  stopped = rows.some(row => row.overrun || [401,403,429].includes(row.status) || row.status === 'provider_unreachable');
}
await journal.close();
console.log(JSON.stringify({ attempted: outcomes.length, completed: outcomes.filter(row => row.status === 'completed' && row.text).length,
  tokenCostEstimateChfMicros: outcomes.reduce((sum,row) => sum+(row.estimate??row.reservation),0),
  issues: outcomes.filter(row => row.status !== 'completed' || !row.text || row.overrun)
    .map(({ locale, action, model, status })=>({ locale, action, model, status })) }));

