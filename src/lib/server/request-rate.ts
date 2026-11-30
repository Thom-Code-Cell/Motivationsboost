import 'server-only';
import { databasePool } from './postgres';

export async function takeRequestSlot(key: string, limit: number, windowMs = 60_000) {
  const { rowCount } = await databasePool().query(
    `INSERT INTO "rateLimit" (id, key, count, "lastRequest") VALUES ($1, $1, 1, $2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN "rateLimit"."lastRequest" <= $2::bigint - $3::bigint THEN 1 ELSE "rateLimit".count + 1 END,
       "lastRequest" = CASE WHEN "rateLimit"."lastRequest" <= $2::bigint - $3::bigint THEN $2 ELSE "rateLimit"."lastRequest" END
     WHERE "rateLimit"."lastRequest" <= $2::bigint - $3::bigint OR "rateLimit".count < $4
     RETURNING count`,
    [key, Date.now(), windowMs, limit],
  );
  return rowCount === 1;
}
