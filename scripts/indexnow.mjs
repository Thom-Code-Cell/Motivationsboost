import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const origin = 'https://motivationsboost.th-analytica.com';
const key = '6a13aa8424ac608a3f2d50cb5a9e3cca';
const [mode, currentFile = 'current.json', previousFile = 'previous.json'] = process.argv.slice(2);
const digest = (value) => createHash('sha256').update(value).digest('hex');

function publicUrl(value) {
  const url = new URL(value);
  if (url.origin !== origin || url.search || url.hash || url.username || url.password) {
    throw new Error('IndexNow accepts only canonical URLs of the production website.');
  }
  if (/^\/(?:app|admin|android|api|beta|reset-password|success|cancel)(?:\/|$)/.test(url.pathname)) {
    throw new Error('Private and application routes are outside IndexNow scope.');
  }
  return url;
}

async function publishedPages(expected) {
  const sitemap = await fetch(new URL('/sitemap.xml', origin), { redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!sitemap.ok) throw new Error('Public Motivationsboost sitemap unavailable: HTTP ' + sitemap.status);
  const xml = await sitemap.text();
  const urls = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => publicUrl(match[1].trim()).href))];
  if (!urls.includes(origin + '/')) throw new Error('Missing homepage in the public sitemap.');

  const pages = {};
  for (let offset = 0; offset < urls.length; offset += 6) {
    await Promise.all(urls.slice(offset, offset + 6).map(async (url) => {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
      if ([301, 302, 307, 308, 404, 410].includes(response.status)) return;
      if (!response.ok) throw new Error('Could not inspect ' + url + ': HTTP ' + response.status);
      if (/\bnoindex\b/i.test(response.headers.get('x-robots-tag') ?? '')) return;
      if (!response.headers.get('content-type')?.includes('text/html')) return;
      const body = await response.text();
      if (/<meta\b[^>]*\bname=["'](?:robots|bingbot)["'][^>]*\bnoindex\b[^>]*>/i.test(body)) return;
      const html = body
        .replace(/<script\b(?![^>]*\btype=["']application\/ld\+json["'])[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<link\b[^>]*\bhref=["']\/_next\/static\/[^"']+["'][^>]*>/gi, '')
        .replace(/<input\b[^>]*\bname=["'](?:_csrf|csrf|csrfToken)["'][^>]*>/gi, '');
      pages[url] = digest(html);
    }));
  }
  if (!pages[origin + '/']) throw new Error('Could not inspect the published Motivationsboost homepage.');
  return { sha: expected, pages };
}

async function publishedManifest() {
  const expected = process.env.INDEXNOW_SHA;
  if (!/^[a-f0-9]{40}$/.test(expected ?? '')) throw new Error('Missing deployed commit.');
  const cacheBust = new URL('/indexnow-pages.json', origin);
  cacheBust.searchParams.set('deployment', expected);
  const response = await fetch(cacheBust, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Production manifest unavailable: HTTP ' + response.status);
  return response.json();
}

async function submit() {
  const expected = process.env.INDEXNOW_SHA;
  let current;
  for (let attempt = 0; attempt < 12 && current?.sha !== expected; attempt++) {
    current = await publishedManifest().catch(() => undefined);
    if (current?.sha !== expected) await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  if (current?.sha !== expected) {
    console.log('The deployed commit is no longer on the public domain or is not live yet.');
    return;
  }

  current = await publishedPages(expected);
  if ((await publishedManifest()).sha !== expected) return;

  const previous = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, 'utf8')) : null;
  const changed = previous ? Object.keys(current.pages).filter((url) => current.pages[url] !== previous.pages[url]) : [];
  if (changed.length) {
    const keyLocation = new URL('/' + key + '.txt', origin);
    const proof = await fetch(keyLocation, { redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!proof.ok || (await proof.text()).trim() !== key) throw new Error('Public IndexNow key verification failed.');
    if ((await publishedManifest()).sha !== expected) return;
    const urlList = changed.map((url) => publicUrl(url).href);
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(origin).hostname, key, keyLocation: keyLocation.href, urlList }),
      signal: AbortSignal.timeout(20000),
    });
    if (response.status !== 200 && response.status !== 202) {
      throw new Error('IndexNow rejected submission: HTTP ' + response.status);
    }
    console.log('IndexNow received ' + urlList.length + ' changed URLs; HTTP ' + response.status + '.');
  } else {
    console.log(previous ? 'No changed public pages.' : 'Saved the initial comparison baseline.');
  }
  writeFileSync(currentFile, JSON.stringify(current));
}

if (mode === 'submit') await submit();
else throw new Error('Expected submit.');
