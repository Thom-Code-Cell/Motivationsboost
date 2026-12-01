import 'server-only';
import { randomUUID } from 'node:crypto';
import { rankCareerJobs } from '@/lib/career-assistant';
import type { RadarHit, RadarSettings } from '@/lib/background-radar';
import { productOrigin, publicProductApproved } from '@/lib/public-product';
import { fetchCareerJobFeeds } from './career-jobs';
import { thaSources } from './tha-job-feed';
import { sendTransactionalEmail } from './email';
import { productionGmailConfiguration } from './gmail-api-mail';
import { databasePool } from './postgres';
import { takeRequestSlot } from './request-rate';

export function backgroundRadarEnabled() {
  return process.env.MOTIVATIONS_BACKGROUND_RADAR_ENABLED === 'true' && publicProductApproved();
}

export function backgroundRadarEmailEnabled() {
  return process.env.MOTIVATIONS_BACKGROUND_RADAR_EMAIL_ENABLED === 'true' &&
    process.env.EMAIL_TRANSPORT === 'gmail-api' && Boolean(productionGmailConfiguration());
}

type RadarRow = {
  user_id: string; keywords: string; region: string; frequency: RadarSettings['frequency'];
  locale: RadarSettings['locale']; email_opt_in: boolean; revision: string; seen: string[];
  checked_at: Date | null; latest: RadarHit[];
};

export async function readRadar(userId: string) {
  const { rows: [row] } = await databasePool().query<RadarRow>(`
    SELECT keywords, region, frequency, email_opt_in, checked_at, latest FROM career_radar_subscriptions WHERE user_id = $1`, [userId]);
  if (!row) return null;
  const approved = new Set<string>(thaSources().map(source => source.board));
  const now = Date.now();
  const latest = row.latest.filter(hit => !hit.board?.startsWith('tha:') ||
    (approved.has(hit.board) && hit.sourceAvailable !== false && !!hit.validThrough && Date.parse(hit.validThrough) > now));
  return { keywords: row.keywords, region: row.region, frequency: row.frequency, emailOptIn: row.email_opt_in,
    checkedAt: row.checked_at, latest };
}

export async function saveRadar(userId: string, values: RadarSettings) {
  if (values.emailOptIn && !backgroundRadarEmailEnabled()) return false;
  await databasePool().query(`
    INSERT INTO career_radar_subscriptions (user_id, keywords, region, frequency, locale, email_opt_in, revision)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (user_id) DO UPDATE SET keywords = EXCLUDED.keywords, region = EXCLUDED.region,
      frequency = EXCLUDED.frequency, locale = EXCLUDED.locale, email_opt_in = EXCLUDED.email_opt_in,
      revision = EXCLUDED.revision,
      next_check = CASE WHEN (EXCLUDED.keywords, EXCLUDED.region, EXCLUDED.frequency) <> (career_radar_subscriptions.keywords, career_radar_subscriptions.region, career_radar_subscriptions.frequency)
        THEN now() ELSE career_radar_subscriptions.next_check END,
      seen = CASE WHEN (EXCLUDED.keywords, EXCLUDED.region) <> (career_radar_subscriptions.keywords, career_radar_subscriptions.region)
        THEN '{}' ELSE career_radar_subscriptions.seen END,
      latest = CASE WHEN (EXCLUDED.keywords, EXCLUDED.region) <> (career_radar_subscriptions.keywords, career_radar_subscriptions.region)
        THEN '[]' ELSE career_radar_subscriptions.latest END
    `, [userId, values.keywords, values.region, values.frequency, values.locale, values.emailOptIn, randomUUID()]);
  return true;
}

export async function deleteRadar(userId: string) {
  await databasePool().query('DELETE FROM career_radar_subscriptions WHERE user_id = $1', [userId]);
}

const notices = {
  de: ['Neue Stellen in deinem Job-Radar', 'Öffne Motivationsboost, um deine neuen Stellen zu sehen. Den Radar und den E-Mail-Versand kannst du dort jederzeit ausschalten.'],
  en: ['New vacancies in your job radar', 'Open Motivationsboost to see your new vacancies. You can turn off the radar and email notices in your workspace.'],
  fr: ['Nouvelles offres dans votre radar', 'Ouvrez Motivationsboost pour voir vos nouvelles offres. Vous pouvez désactiver le radar et les e-mails dans votre espace.'],
  it: ['Nuove offerte nel tuo radar', 'Apri Motivationsboost per vedere le nuove offerte. Puoi disattivare il radar e le e-mail nell’area di lavoro.'],
} as const;

async function emailRadar(row: RadarRow) {
  if (!row.email_opt_in || !row.checked_at || !backgroundRadarEmailEnabled()) return;
  const pool = databasePool();
  const { rows: [account] } = await pool.query<{ email: string }>(`
    SELECT u.email FROM "user" u JOIN career_radar_subscriptions r ON r.user_id = u.id
    WHERE u.id = $1 AND u."emailVerified" AND r.email_opt_in AND r.revision = $2
      AND (SELECT count(*) FROM transactional_email_attempts WHERE attempted_at > now() - interval '1 day') < 180`, [row.user_id, row.revision]);
  if (!account || !await takeRequestSlot('motivationsboost:radar-email-global', 12, 86_400_000)) return;
  const [subject, text] = notices[row.locale];
  await sendTransactionalEmail({ to: account.email, subject, text: text + '\n\n' + productOrigin + '/app',
    idempotencyKey: 'radar:' + row.user_id + ':' + new Date().toISOString().slice(0, 10) });
}

export async function runBackgroundRadar() {
  const pool = databasePool();
  const due = await pool.query('SELECT 1 FROM career_radar_subscriptions WHERE next_check <= now() LIMIT 1');
  if (!due.rowCount) return { checked: 0, alerts: 0 };
  const index = await fetchCareerJobFeeds();
  if (!index.sources.some(source => source.available)) throw new Error('No job feeds available');
  const { rows } = await pool.query<RadarRow>(`
    WITH due AS (
      SELECT user_id FROM career_radar_subscriptions
      WHERE next_check <= now() ORDER BY next_check, user_id LIMIT 24 FOR UPDATE SKIP LOCKED
    )
    UPDATE career_radar_subscriptions r SET next_check = now() + interval '55 minutes'
    FROM due WHERE r.user_id = due.user_id RETURNING r.*`);
  const unavailableThaBoards = new Set<string>(index.sources.flatMap(source =>
    'board' in source && !source.available ? [source.board] : []));
  const currentThaJobs = new Map(index.jobs.filter(job => job.board?.startsWith('tha:')).map(job => [job.url, job]));
  let checked = 0;
  let alerts = 0;
  const pendingEmails: RadarRow[] = [];
  for (const row of rows) {
    const results = rankCareerJobs(index.jobs, '', row.keywords, row.region);
    const seen = new Set(row.seen);
    const hits = results.filter(({ job }) => !seen.has(job.url)).map(({ job }) => ({
      title: job.title, employer: job.employer, location: job.location, url: job.url,
      ...(job.board?.startsWith('tha:') ? { board: job.board, validThrough: job.validThrough } : {}),
    }));
    // Keep recent URLs when a source is briefly unavailable.
    const nowSeen = [...new Set([...results.map(item => item.job.url), ...row.seen])].slice(0, 150);
    const previousHits = row.latest.flatMap(item => {
      if (hits.some(hit => hit.url === item.url)) return [];
      if (!item.board?.startsWith('tha:')) return [item];
      const current = currentThaJobs.get(item.url);
      if (current?.board === item.board) {
        return [{ ...item, title: current.title, location: current.location, employer: current.employer,
          validThrough: current.validThrough, sourceAvailable: true }];
      }
      return unavailableThaBoards.has(item.board) ? [{ ...item, sourceAvailable: false }] : [];
    });
    const latest = [...hits, ...previousHits].slice(0, 12);
    const { rowCount } = await pool.query(`
      UPDATE career_radar_subscriptions SET checked_at = now(), seen = $3, latest = $4,
        next_check = now() + CASE frequency WHEN 'daily' THEN interval '24 hours' ELSE interval '7 days' END
      WHERE user_id = $1 AND revision = $2`, [row.user_id, row.revision, nowSeen, JSON.stringify(latest)]);
    if (!rowCount) continue;
    checked++;
    if (!hits.length) continue;
    alerts++;
    if (pendingEmails.length < 3 && row.email_opt_in && row.checked_at) pendingEmails.push(row);
  }
  await Promise.allSettled(pendingEmails.map(emailRadar));
  return { checked, alerts };
}
