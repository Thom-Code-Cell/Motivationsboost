import { writeFileSync } from 'node:fs';

const sha = process.env.VERCEL_GIT_COMMIT_SHA;
if (process.env.VERCEL_ENV === 'production' && sha) {
  writeFileSync('public/indexnow-pages.json', JSON.stringify({ sha }));
}
