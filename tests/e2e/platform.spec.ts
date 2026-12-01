import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { test, expect, type Page } from '@playwright/test';
import { openTestDatabase } from './setup';
import { parseDocument } from '../../src/lib/server/document-parser';

test.use({ locale: 'de-CH' });
test.beforeEach(async () => {
  // Separate tests share one loopback IP. Each scenario starts with a fresh test rate window.
  const database = openTestDatabase();
  try {
    await database.query('DELETE FROM "rateLimit"');
  } finally {
    await database.end();
  }
});

async function createAccount(page: Page) {
  await page.goto('/app');
  await page.getByRole('button', { name: 'Neues Konto erstellen' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Synthetisches Konto');
  const email = `e2e-${randomUUID()}@example.test`;
  await page.getByLabel('E-Mail', { exact: true }).fill(email);
  await page.getByLabel(/^Passwort/).fill('Synthetic-only-passphrase-25');
  await page.getByRole('button', { name: 'Konto erstellen', exact: true }).click();
  await expect(page.getByText('Angemeldet als Synthetisches Konto')).toBeVisible();
  return email;
}

test('applications and billing are separate pages and old payment links still work', async ({ page }) => {
  await page.route('**/api/payrexx/checkout*', route => route.fulfill({ json: {
    enabled: true, sandbox: false, termsVersion: 'synthetic-terms',
    active: false, canResume: false, canReconcile: false,
  } }));
  await page.route('**/api/payrexx/subscription', route => route.fulfill({ json: {
    offers: [{ plan: 'monthly', termsVersion: 'synthetic-terms' }],
  } }));

  const sessionCheck = page.waitForResponse(response => new URL(response.url()).pathname === '/api/auth/get-session');
  await page.goto('/app/tarife');
  expect((await sessionCheck).ok()).toBe(true);
  await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Wochenpass' })).toHaveCount(0);

  await createAccount(page);
  await expect(page.getByRole('heading', { name: 'Meine Bewerbungen' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Wochenpass' })).toHaveCount(0);
  const draft = page.getByRole('textbox', { name: 'Lebenslauf und nachgewiesene Erfahrungen' });
  await draft.fill('Synthetische Erfahrungen, die beim Seitenwechsel erhalten bleiben.');

  const navigation = page.getByRole('navigation', { name: 'Arbeitsbereich' });
  await navigation.getByRole('link', { name: 'Tarife & Credits' }).click();
  await expect(page).toHaveURL(/\/app\/tarife$/);
  await expect(navigation.getByRole('link', { name: 'Tarife & Credits' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Wochenpass' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Zusatzpaket klein' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Monatsabo' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meine Bewerbungen' })).toHaveCount(0);

  await navigation.getByRole('link', { name: 'Bewerbungen', exact: true }).click();
  await expect(draft).toHaveValue('Synthetische Erfahrungen, die beim Seitenwechsel erhalten bleiben.');

  await page.goto('/app#monthly');
  await expect(page).toHaveURL(/\/app\/tarife#monthly$/);
  await expect(page.getByRole('heading', { name: 'Monatsabo' })).toBeVisible();

  await page.goto('/app?payment=pending&lang=de');
  await expect(page).toHaveURL(/\/app\/tarife\?payment=pending&lang=de$/);
  await expect(page.getByRole('heading', { name: 'Wochenpass' })).toBeVisible();
});

test('account session persists and exposes only its own application data', async ({ page, browser, baseURL }, testInfo) => {
  const email = await createAccount(page);
  await page.getByLabel('Stelle', { exact: true }).fill('Betriebsleitung');
  await page.getByLabel('Unternehmen', { exact: true }).fill('Test AG');
  await page.getByLabel('Link zum Inserat').fill('https://example.test/job');
  await page.getByLabel('Bewerbungsfrist (optional)').fill('2026-12-15');
  await page.getByRole('button', { name: 'Bewerbung hinzufügen' }).click();
  await expect(page.getByText('Betriebsleitung · Test AG')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Betriebsleitung · Test AG')).toBeVisible();
  await expect(page.getByLabel('Frist für Betriebsleitung')).toHaveValue('2026-12-15');
  const application = page.getByRole('listitem').filter({ hasText: 'Betriebsleitung · Test AG' });
  await application.getByRole('combobox', { name: 'Status' }).selectOption('Zweites Gespräch');
  await application.getByText('Kontaktperson · Notizen · Bewerbungsverlauf').click();
  await application.getByRole('textbox', { name: 'Kontaktperson' }).fill('Synthetischer Kontakt');
  await application.getByRole('textbox', { name: 'Notizen' }).fill('Zweites Gespräch vorbereiten');
  await application.getByRole('button', { name: 'Details speichern' }).click();
  await expect(application.getByRole('paragraph').filter({ hasText: 'Zweites Gespräch vorbereiten' })).toBeVisible();
  await expect(application.getByRole('listitem').filter({ hasText: 'Zweites Gespräch' })).toBeVisible();
  await page.getByLabel('Datei lokal hinzufügen').setInputFiles({
    name: 'synthetischer-lebenslauf.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Reiner Testinhalt für die lokale Ablage.'),
  });
  await expect(page.getByText('synthetischer-lebenslauf.txt · Lebenslauf')).toBeVisible();
  await page.reload();
  await expect(page.getByText('synthetischer-lebenslauf.txt · Lebenslauf')).toBeVisible();
  const camera = page.getByLabel('Unterlage fotografieren');
  await expect(camera).toHaveAttribute('capture', 'environment');
  await page.getByRole('combobox', { name: 'Kategorie', exact: true }).selectOption('Arbeitszeugnis');
  await camera.setInputFiles({ name: 'kamera-test.heic', mimeType: 'image/heic', buffer: Buffer.from('synthetic local file') });
  const evidence = page.getByLabel('Datei lokal hinzufügen');
  await evidence.setInputFiles(['seite-1.txt', 'seite-2.txt'].map(name => ({ name, mimeType: 'text/plain', buffer: Buffer.from('synthetic') })));
  await expect(page.getByText('seite-2.txt · Arbeitszeugnis')).toBeVisible();
  await page.reload();
  for (const name of ['kamera-test.heic', 'seite-1.txt', 'seite-2.txt']) {
    await expect(page.getByText(name + ' · Arbeitszeugnis')).toBeVisible();
  }
  const legacyBefore = await page.request.get('/api/v2/applications');
  expect((await legacyBefore.json()).applications).toEqual([]);
  expect((await page.request.post('/api/v2/applications', {
    headers: { Origin: baseURL! }, data: { jobTitle: 'No central write' },
  })).status()).toBe(410);
  const database = openTestDatabase();
  try {
    await database.query(
      `INSERT INTO applications (id, user_id, job_title, company, notes)
       SELECT $1, id, 'Ältere Bewerbung', 'Synthetik AG', 'Erhaltene Notiz' FROM "user" WHERE email = $2`,
      [randomUUID(), email],
    );
  } finally {
    await database.end();
  }
  await expect(page.getByText('Ältere Bewerbung · Synthetik AG')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bisherige Serverdaten übernehmen' }).click();
  await expect(page.getByText('Ältere Bewerbung · Synthetik AG')).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: 'Erhaltene Notiz' })).toBeVisible();
  await page.getByRole('button', { name: 'Bisherige Serverdaten übernehmen' }).click();
  await expect(page.getByText('Ältere Bewerbung · Synthetik AG')).toHaveCount(1);
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Berufliche Ziele' }).fill('Synthetisches Karriereziel');
  await page.getByRole('button', { name: 'Profil und Suchpräferenzen speichern' }).click();
  await expect(page.getByText('Auf diesem Gerät gespeichert.')).toBeVisible();
  const passphrase = randomUUID();
  await page.getByLabel('Sicherungs-Passphrase, optional').fill(passphrase);
  const exportedWorkspace = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Arbeitsplatz sichern', exact: true }).click();
  const backup = await exportedWorkspace;
  expect(backup.suggestedFilename()).toBe('motivationsboost-arbeitsplatz.mbbackup');
  if (testInfo.project.name === 'desktop' && process.env.MOTIVATIONS_LANDING_SCREENSHOT) {
    await page.getByRole('heading', { name: 'Meine Bewerbungen' }).locator('..').screenshot({
      path: process.env.MOTIVATIONS_LANDING_SCREENSHOT,
      animations: 'disabled',
    });
  }
  const other = await browser.newContext({ baseURL });
  try {
    const otherPage = await other.newPage();
    await createAccount(otherPage);
    await expect(otherPage.getByText('Noch keine Bewerbungen erfasst.')).toBeVisible();
    await expect(otherPage.getByText('synthetischer-lebenslauf.txt · Lebenslauf')).toHaveCount(0);
    const exported = await otherPage.request.get('/api/v2/account/export');
    expect(exported.ok()).toBe(true);
    expect((await exported.json()).applications).toEqual([]);
    await otherPage.getByRole('button', { name: 'Bisherige Serverdaten übernehmen' }).click();
    await expect(otherPage.getByRole('status')).toContainText('Vorhandene Serverdaten wurden');
    await expect(otherPage.getByText('Noch keine Bewerbungen erfasst.')).toBeVisible();
    await otherPage.getByLabel('Sicherungs-Passphrase, optional').fill(randomUUID());
    await otherPage.getByLabel('Arbeitsplatz wiederherstellen').setInputFiles((await backup.path())!);
    await expect(otherPage.getByText('Sicherung konnte nicht gelesen werden. Prüfe Datei und Passphrase.')).toBeVisible();
    await expect(otherPage.getByText('Noch keine Bewerbungen erfasst.')).toBeVisible();
    await otherPage.getByLabel('Sicherungs-Passphrase, optional').fill(passphrase);
    otherPage.once('dialog', dialog => void dialog.accept());
    await otherPage.getByLabel('Arbeitsplatz wiederherstellen').setInputFiles((await backup.path())!);
    await expect(otherPage.getByText('Betriebsleitung · Test AG')).toBeVisible();
    await expect(otherPage.getByText('synthetischer-lebenslauf.txt · Lebenslauf')).toBeVisible();
    await otherPage.getByText('Mein Karriereprofil', { exact: true }).click();
    await expect(otherPage.getByRole('textbox', { name: 'Berufliche Ziele' })).toHaveValue('Synthetisches Karriereziel');
  } finally {
    await other.close();
  }
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
  expect((await page.request.get('/api/v2/account/export')).status()).toBe(401);
  await createAccount(page);
  await expect(page.getByText('Noch keine Bewerbungen erfasst.')).toBeVisible();
  await expect(page.getByText('synthetischer-lebenslauf.txt · Lebenslauf')).toHaveCount(0);
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Berufliche Ziele' })).toHaveValue('');
});

test('shows source directories in all four languages across desktop, tablet and mobile', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'This browser scenario explicitly sets all three viewport widths.');
  await createAccount(page);
  const labels = [
    ['de', 'Weitere Stellenquellen direkt öffnen', 'Schweizer und internationale Kurskataloge', 1440],
    ['en', 'Open more vacancy sources', 'Swiss and international course catalogues', 768],
    ['fr', 'Ouvrir d’autres sources d’offres', 'Catalogues de formation suisses et internationaux', 390],
    ['it', 'Apri altre fonti di offerte', 'Cataloghi di formazione svizzeri e internazionali', 360],
  ] as const;
  for (const [locale, jobs, training, width] of labels) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('select').filter({ has: page.locator('option[value="it"]') }).first().selectOption(locale);
    const jobDirectory = page.getByText(jobs, { exact: true });
    const trainingDirectory = page.getByText(training, { exact: true });
    await expect(jobDirectory).toBeVisible();
    await expect(trainingDirectory).toBeVisible();
    const jobGroup = jobDirectory.locator('..');
    if (!await jobGroup.evaluate(element => (element as HTMLDetailsElement).open)) await jobDirectory.click();
    await expect(page.getByRole('link', { name: 'Stellenportal des Bundes' })).toHaveAttribute('href', 'https://www.stelle.admin.ch/');
    const trainingGroup = trainingDirectory.locator('..');
    if (!await trainingGroup.evaluate(element => (element as HTMLDetailsElement).open)) await trainingDirectory.click();
    await expect(page.getByRole('link', { name: 'ETH Zürich' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('blocks anonymous access and cross-site application writes', async ({ request }) => {
  expect((await request.get('/api/admin-stats')).status()).toBe(404);
  expect((await request.post('/api/session', { data: {} })).status()).toBe(410);
  expect((await request.get('/api/v2/applications')).status()).toBe(401);
  expect((await request.post('/api/v2/applications', {
    headers: { Origin: 'https://untrusted.example' }, data: {},
  })).status()).toBe(403);
});

test('keeps visitor analytics out of private pages and denies metrics to non-admin accounts', async ({ page }) => {
  await createAccount(page);
  await expect(page.locator('script[src*="insights"]')).toHaveCount(0);
  const api = await page.request.get('/api/admin-stats');
  expect(api.status()).toBe(404);
  expect(api.headers()['cache-control']).toContain('no-store');
  expect(api.headers()['x-robots-tag']).toContain('noindex');
  const admin = await page.goto('/admin');
  expect(admin?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Interne Produktkennzahlen' })).toHaveCount(0);
});

test('shows the verified FREE balance and offers chat without payment information', async ({ page }) => {
  let remaining = 3;
  await page.route('**/api/v2/letter', route => route.fulfill({ json: {
    available: true, cost: 3, paidBalance: 0, paidPass: false,
    starterBalance: remaining, starterFlexible: true, balance: remaining,
  }}));
  await page.route('**/api/v2/career', async route => {
    expect(route.request().postDataJSON()).toMatchObject({ action: 'chat', starter: true, creditCost: 1 });
    remaining--;
    await route.fulfill({ json: { reply: 'Antwort im synthetischen Guthabentest.' } });
  });
  await createAccount(page);
  await expect(page.getByText('Verbleibende einmalige FREE-KI-Credits · 3')).toBeVisible();
  await expect(page.getByText('Stellenanalyse mit Belegen')).toBeVisible();
  for (const expected of [2, 1, 0]) {
    await page.getByRole('textbox', { name: 'Deine Frage oder dein Text zur Analyse' }).fill('Was kann ich an meiner Bewerbung verbessern?');
    await page.getByRole('checkbox', { name: /OpenAI darf die aktuelle Nachricht/ }).check();
    await page.getByRole('button', { name: 'Senden · 1 Credit', exact: true }).click();
    await expect(page.getByText('Verbleibende einmalige FREE-KI-Credits · ' + expected)).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Kostenpflichtige Angebote ansehen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Motivationsschreiben erstellen', exact: true })).toBeVisible();
});

test('FREE review settings persist and export a visible notice to selected documents', async ({ page, context }) => {
  await createAccount(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const externalRequests: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST' && /\/api\/v2\/(letter|career)$/.test(request.url())) externalRequests.push(request.url());
  });
  await page.getByLabel('Lebenslauf und nachgewiesene Erfahrungen').fill('Ich habe mehrere Jahre ein kleines Team koordiniert und Arbeitsabläufe dokumentiert.');
  await page.getByLabel('Text der Stellenanzeige').fill('Gesucht wird eine verantwortungsvolle Person für die Koordination des Betriebs.');
  await page.getByLabel('Warum interessiert dich diese Stelle?').fill('ich die praktische Teamarbeit unterstütze');
  await page.getByLabel('Ein konkretes Beispiel aus deiner Erfahrung').fill('Ich habe eine Schichtplanung eingeführt');
  await page.getByLabel('Was möchtest du zum Unternehmen beitragen?').fill('Die Abläufe gemeinsam mit dem Team verbessern');
  await page.getByRole('button', { name: 'Motivationsschreiben erstellen' }).click();
  await expect(page.getByText(/Vorlagenentwurf erstellt/)).toBeVisible();
  expect(externalRequests).toEqual([]);
  const draft = page.getByLabel('Motivationsschreiben bearbeiten');
  await expect(draft).toHaveValue(/Schichtplanung/);
  const originalDraft = await draft.inputValue();
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  const profile = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: /^Mein Karriereprofil$/ }) });
  const settings = profile.getByRole('region', { name: 'Hinweis zur Bewerbungsprüfung', exact: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const viewport = page.viewportSize();
  if (viewport && viewport.width > 768) {
    await page.setViewportSize({ width: 768, height: 900 });
    await expect(settings).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize(viewport);
  }
  const notice = settings.getByRole('textbox', { name: 'Text des Prüfhinweises' });
  const activation = settings.getByRole('checkbox', { name: 'Hinweis zur menschlichen Prüfung hinzufügen' });
  await expect(activation).not.toBeChecked();
  const germanNotice = await notice.inputValue();
  expect(germanNotice).toContain('Ich bitte darum, meine Bewerbungsunterlagen');
  await settings.getByRole('combobox', { name: 'Sprache des Hinweises' }).selectOption('en');
  await expect(notice).not.toHaveValue(germanNotice);
  await expect(page.getByText('Vorschau des angehängten Hinweises')).toHaveCount(0);
  const custom = 'Human review requested for this synthetic application.';
  await notice.fill(custom);
  await settings.getByRole('button', { name: 'Hinweis kopieren' }).click();
  await expect(settings.getByText('Hinweis kopiert.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(custom);
  await activation.check();
  await settings.getByRole('checkbox', { name: 'Lebenslauf', exact: true }).check();
  await settings.getByRole('checkbox', { name: 'Bewerbungs-E-Mail', exact: true }).check();
  await expect(settings.getByRole('region', { name: 'Live-Dokumentenvorschau' })).toContainText(custom);
  await expect(page.getByText('Vorschau des angehängten Hinweises')).toBeVisible();
  await expect(draft).toHaveValue(originalDraft);
  await page.getByRole('textbox', { name: 'Eigene Bewerbungs-E-Mail' }).fill('Synthetic email for the vacancy.');
  for (const [format, label] of [['txt', 'Als Textdatei herunterladen'], ['pdf', 'Als PDF herunterladen'], ['docx', 'Als Word-Datei herunterladen']]) {
    const pendingDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: label, exact: true }).click();
    const download = await pendingDownload;
    expect(download.suggestedFilename()).toBe('motivationsschreiben.' + format);
    const data = await readFile(await download.path());
    const text = format === 'txt' ? data.toString() : await parseDocument(data, format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect(text).toContain('Schichtplanung');
    expect(text.replace(/\s+/g, ' ')).toContain(custom);
  }
  for (const [label, filename] of [['Lebenslauf', 'lebenslauf'], ['Bewerbungs-E-Mail', 'bewerbungs-email']]) {
    for (const [format, title, mime] of [['pdf', 'Als PDF herunterladen', 'application/pdf'],
      ['docx', 'Als Word-Datei herunterladen', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']]) {
      const pendingDownload = page.waitForEvent('download');
      await page.getByRole('button', { name: label + ' · ' + title, exact: true }).click();
      const download = await pendingDownload;
      expect(download.suggestedFilename()).toBe(filename + '.' + format);
      const text = await parseDocument(await readFile(await download.path()), mime);
      expect(text.replace(/\s+/g, ' ')).toContain(custom);
    }
  }
  expect(externalRequests).toEqual([]);
  await page.reload();
  await expect(page.getByLabel('Motivationsschreiben bearbeiten')).toHaveValue(originalDraft);
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  await expect(activation).toBeChecked();
  await expect(notice).toHaveValue(custom);
  const emailEditor = page.getByRole('region', { name: 'Lebenslauf und Bewerbungs-E-Mail exportieren' });
  await emailEditor.locator('summary').filter({ hasText: 'Hinweis zur Bewerbungsprüfung' }).click();
  const emailSettings = emailEditor.getByRole('region', { name: 'Hinweis zur Bewerbungsprüfung', exact: true });
  await expect(emailSettings.getByRole('region', { name: 'Live-Dokumentenvorschau' })).toContainText(custom);
  await emailSettings.getByRole('checkbox', { name: 'Bewerbungs-E-Mail', exact: true }).uncheck();
  await expect(settings.getByRole('checkbox', { name: 'Bewerbungs-E-Mail', exact: true })).not.toBeChecked();
  await expect(emailSettings.getByRole('region', { name: 'Live-Dokumentenvorschau' })).not.toContainText(custom);
  await emailSettings.getByRole('checkbox', { name: 'Hinweis zur menschlichen Prüfung hinzufügen' }).uncheck();
  await expect(activation).not.toBeChecked();
  await expect(page.getByText('Vorschau des angehängten Hinweises')).toHaveCount(0);
});

test('reviews local documents and LinkedIn data, builds a CV and saves a career plan', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The module flow is also covered by responsive inspect at a narrow viewport.');
  await page.setViewportSize({ width: 768, height: 900 });
  await page.route('**/api/v2/letter', route => route.fulfill({ json: {
    available: true, cost: 3, paidBalance: 0, paidPass: false, starterBalance: 3, starterFlexible: true, balance: 3,
  }}));
  await createAccount(page);
  const files = page.getByLabel('Datei lokal hinzufügen');
  await files.setInputFiles({ name: 'cv.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Berufserfahrung\n2019–2022 Serviceleitung Muster AG') });
  await page.getByRole('combobox', { name: 'Kategorie', exact: true }).selectOption('Arbeitszeugnis');
  await files.setInputFiles({ name: 'zeugnis.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Berufserfahrung\n2020–2022 Serviceleitung Muster AG') });
  await page.getByText('Unterlagen strukturiert auswerten', { exact: true }).click();
  await page.getByRole('button', { name: 'Lesbare Unterlagen auswerten' }).click();
  await expect(page.getByRole('heading', { name: 'Abweichende Zeitangaben prüfen' })).toBeVisible();

  const cv = page.locator('details').filter({ has: page.getByText('Lebenslauf und ATS-Prüfung', { exact: true }) });
  await cv.getByText('Lebenslauf und ATS-Prüfung', { exact: true }).click();
  await cv.getByRole('textbox', { name: 'Name', exact: true }).fill('Alex Test');
  await cv.getByRole('textbox', { name: 'Berufserfahrung', exact: true }).fill('Fiktive Serviceleitung');
  const file = page.waitForEvent('download');
  await cv.getByRole('button', { name: 'Lebenslauf exportieren · Word' }).click();
  const output = await JSZip.loadAsync(await readFile((await (await file).path())!));
  const xml = await output.file('word/document.xml')!.async('string');
  expect(xml).toContain('Alex Test');
  expect(xml).toContain('Fiktive Serviceleitung');

  const data = new JSZip();
  data.file('Profile.csv', 'Headline,Summary\nProjektleitung,Umsetzung im Testlabor');
  data.file('Positions.csv', 'Company Name,Title,Description\nTest AG,Projektleitung,Ein Projekt umgesetzt');
  data.file('Connections.csv', 'First Name,Email Address\nPRIVATE,hidden@example.test');
  await page.getByText('LinkedIn-Profil prüfen', { exact: true }).click();
  await page.getByLabel('LinkedIn-Datenexport (ZIP)').setInputFiles({ name: 'LinkedIn.zip', mimeType: 'application/zip', buffer: await data.generateAsync({ type: 'nodebuffer' }) });
  await expect(page.getByText('Umsetzung im Testlabor', { exact: true })).toBeVisible();
  await expect(page.getByText('hidden@example.test')).toHaveCount(0);
  const linkedin = page.locator('details').filter({ has: page.getByText('LinkedIn-Profil prüfen', { exact: true }) });
  const profileText = linkedin.getByRole('textbox', { name: 'Profiltext oder überprüfte Auszüge' });
  await expect(profileText).toHaveValue(/Projektleitung/);
  await expect(profileText).not.toHaveValue(/hidden@example.test/);
  const screenshot = await page.evaluate(() => {
    const image = document.createElement('canvas');
    image.width = 900;
    image.height = 200;
    const context = image.getContext('2d')!;
    context.fillStyle = 'white';
    context.fillRect(0, 0, image.width, image.height);
    context.fillStyle = 'black';
    context.font = '48px Arial';
    context.fillText('Projektleitung und Teamentwicklung', 30, 90);
    return image.toDataURL('image/png').split(',')[1];
  });
  let requests = 0;
  await page.route('**/api/v2/career', route => {
    requests++;
    return route.fulfill({ json: { reply: 'Synthetische Antwort' } });
  });
  await linkedin.getByLabel('Profil-Screenshot (JPG oder PNG)').setInputFiles({
    name: 'profil.png', mimeType: 'image/png', buffer: Buffer.from(screenshot, 'base64'),
  });
  await expect(profileText).toHaveValue(/Teamentwicklung/, { timeout: 45000 });
  await profileText.fill('Teamentwicklung und Prozessplanung');
  await linkedin.getByRole('textbox', { name: 'Zielrolle oder Anlass' }).fill('Projektleitung Industrie');
  await linkedin.getByRole('combobox', { name: 'Was möchtest du vorbereiten?' }).selectOption({ label: 'Recruiter-Nachricht und Kontaktanfrage' });
  await linkedin.getByRole('button', { name: 'Auszüge für eine LinkedIn-Beratung im Chat vorbereiten' }).click();
  const question = page.getByRole('textbox', { name: 'Deine Frage oder dein Text zur Analyse' });
  await expect(question).toHaveValue(/Recruiter-Nachricht[\s\S]*Projektleitung Industrie[\s\S]*Teamentwicklung und Prozessplanung/);
  await expect(question).toBeFocused();
  await expect(page.getByRole('button', { name: 'Senden · 1 Credit' })).toBeDisabled();
  expect(requests).toBe(0);


  await page.getByText('Persönlicher Karriereplan', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Berufliches Ziel', exact: true }).fill('Projektleitung in der Industrie');
  await page.getByRole('button', { name: 'Karriereplan lokal speichern' }).click();
  await expect(page.getByText('Karriereplan gespeichert', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByText('Persönlicher Karriereplan', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Berufliches Ziel', exact: true })).toHaveValue('Projektleitung in der Industrie');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
});

test('legal pages render without horizontal overflow', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dein nächster Schritt.');
  const menu = page.getByRole('button', { name: 'Menü' });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Kostenlos ausprobieren' })).toHaveAttribute('href', '/app');
  await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    if (overflow <= 1) return { overflow: false };
    const outsideViewport = [...document.querySelectorAll('body *')].filter(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && bounds.right > window.innerWidth + 1;
    }).slice(0, 8).map(element => ({
      element: element.tagName,
      className: element.getAttribute('class'),
      right: Math.round(element.getBoundingClientRect().right),
    }));
    return { overflow: true, viewportWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, outsideViewport };
  })).toEqual({ overflow: false });
  const productImages = page.getByRole('main').getByRole('img');
  for (const productImage of await productImages.all()) {
    await productImage.scrollIntoViewIfNeeded();
    await expect.poll(() => productImage.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  for (const [slug, heading] of [['impressum', 'Impressum'], ['datenschutz', 'Datenschutzhinweise'], ['agb', 'Nutzungsbedingungen']]) {
    await page.goto('/' + slug);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole('main')).toContainText('thomas@th-analytica.com');
    await expect(page.getByRole('link', { name: 'TH Analytica' }).first()).toHaveAttribute('href', 'https://th-analytica.com');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: 'Über Motivationsboost' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'TH Analytica' })).toHaveAttribute('href', 'https://th-analytica.com');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  expect(await page.locator('script[type="application/ld+json"]').textContent()).toContain('SoftwareApplication');
  expect((await page.request.get('/llms.txt')).status()).toBe(404);
  expect(await (await page.request.get('/robots.txt')).text()).toContain('Disallow: /');
});

test('landing page fits a landscape tablet and its application link opens the auth route', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Separate tablet viewport in the desktop browser.');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Menü' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Kostenlos ausprobieren' }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole('button', { name: 'Anmelden', exact: true })).toBeVisible();
});

test('checkout stays disabled with the approved offers in the catalogue', async ({ request }) => {
  for (const path of ['/api/stripe/checkout-session', '/api/stripe/create-portal-session', '/api/stripe/webhook', '/api/payrexx/checkout']) {
    expect((await request.post(path, { data: { plan: 'monthly' } })).status()).toBe(503);
  }
  const result = await request.get('/api/payrexx/plans');
  expect(result.ok()).toBe(true);
  const data = await result.json();
  expect(data.enabled).toBe(false);
  expect(data.plans.map(({ id }: { id: string }) => id)).toEqual(['weekly', 'monthly', 'yearly', 'poweruser', 'credits_small', 'credits_large']);
});

test('uses the browser language until an explicit setting overrides it', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'fr-CH' });
  try {
    const page = await context.newPage();
    await page.goto('/app');
    await expect(page.getByRole('button', { name: 'Se connecter', exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Langue', exact: true }).selectOption('it');
    await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Lingua', exact: true }).selectOption('');
    await expect(page.getByRole('button', { name: 'Se connecter', exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('localizes the signed-in workspace and keeps the reset link language', async ({ page }) => {
  await createAccount(page);
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  const translations = [
    ['Sprache', 'en', 'My applications', 'Create cover letter', 'Notice language', 'Human review notice text'],
    ['Language', 'fr', 'Mes candidatures', 'Créer une lettre de motivation', 'Langue de la demande', 'Texte de la demande d’examen humain'],
    ['Langue', 'it', 'Le mie candidature', 'Crea la lettera di motivazione', 'Lingua della richiesta', 'Testo della richiesta di revisione umana'],
  ];
  for (const [picker, locale, applications, draft, privacy, noticeText] of translations) {
    await page.getByRole('combobox', { name: picker, exact: true }).selectOption(locale);
    await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { name: applications, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: draft, exact: true })).toBeVisible();
    await expect(page.getByRole('combobox', { name: privacy, exact: true })).toHaveValue('');
    await expect(page.getByRole('textbox', { name: noticeText, exact: true })).toHaveAttribute('lang', locale);
  }
  await page.goto('/reset-password?lang=fr&token=synthetic');
  await expect(page.getByRole('heading', { name: 'Choisir un nouveau mot de passe' })).toBeVisible();
  await expect(page.getByLabel('Nouveau mot de passe')).toHaveAttribute('type', 'password');
});

test('recognises and reviews a synthetic scan on the device', async ({ page, baseURL }) => {
  await createAccount(page);
  const canvas = await page.evaluate(() => {
    const image = document.createElement('canvas');
    image.width = 1100;
    image.height = 350;
    const context = image.getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, image.width, image.height);
    context.fillStyle = '#111';
    context.font = '48px Arial';
    context.fillText('Arbeitszeugnis Musterbetrieb', 40, 90);
    context.fillText('Koordination der Schichtplanung', 40, 170);
    return image.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Datei lokal hinzufügen').setInputFiles({
    name: 'synthetisches-zeugnis.png', mimeType: 'image/png', buffer: Buffer.from(canvas, 'base64'),
  });
  const outside = new Set<string>();
  page.context().on('request', request => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== new URL(baseURL!).origin) outside.add(url.origin);
    if (request.method() === 'POST') outside.add(request.method() + ' ' + url.pathname);
  });
  await page.getByRole('button', { name: 'Texterkennung öffnen', exact: true }).click();
  await page.getByRole('button', { name: 'Text erkennen', exact: true }).click();
  const recognised = page.getByRole('textbox', { name: 'Erkannter Text' });
  await expect(recognised).toHaveValue(/Schichtplanung/, { timeout: 45000 });
  await page.getByRole('button', { name: 'Text speichern', exact: true }).click();
  await expect(page.getByText('Der Text wurde gespeichert.')).toBeVisible();
  await page.getByRole('button', { name: 'Als Beleg in den Entwurf übernehmen', exact: true }).click();
  await expect(page.getByLabel('Lebenslauf und nachgewiesene Erfahrungen')).toHaveValue(/Schichtplanung/);
  expect([...outside]).toEqual([]);
  await page.reload();
  await page.getByRole('button', { name: 'Texterkennung öffnen', exact: true }).click();
  await expect(recognised).toHaveValue(/Schichtplanung/);
  const pdf = new jsPDF({ orientation: 'landscape' });
  for (let index = 0; index < 2; index++) {
    if (index) pdf.addPage();
    pdf.addImage('data:image/png;base64,' + canvas, 'PNG', 15, 15, 250, 80);
  }
  await page.getByLabel('Datei lokal hinzufügen').setInputFiles({
    name: 'synthetischer-scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf.output('arraybuffer')),
  });
  const scanRow = page.getByRole('listitem').filter({ hasText: 'synthetischer-scan.pdf' });
  await scanRow.getByRole('button', { name: 'Texterkennung öffnen', exact: true }).click();
  await scanRow.getByRole('button', { name: 'Text erkennen', exact: true }).click();
  await expect(scanRow.getByRole('textbox', { name: 'Erkannter Text' })).toHaveValue(/Schichtplanung[\s\S]*Schichtplanung/, { timeout: 45000 });
  expect([...outside]).toEqual([]);
});

test('automatically reconciles an open weekly test payment', async ({ page }) => {
  let checked = false;
  await page.route('**/api/payrexx/checkout', route => route.fulfill({
    json: {
      enabled: true, termsVersion: 'synthetic-test', canReconcile: true,
      orderStatus: checked ? 'paid' : 'gateway-created', active: checked, canResume: !checked,
    },
  }));
  await page.route('**/api/payrexx/checkout/reconcile', async route => {
    expect(route.request().method()).toBe('POST');
    checked = true;
    await route.fulfill({ json: { ok: true } });
  });

  await createAccount(page);
  await page.goto('/app?payment=pending');
  await expect(page.getByText(/Dein Testzugang ist aktiv/)).toBeVisible();
  expect(checked).toBe(true);
});

test('legal documents follow the selected language across all three pages', async ({ page }) => {
  const expected = {
    de: ['Impressum', 'Datenschutzhinweise', 'Nutzungsbedingungen'],
    en: ['Legal notice', 'Privacy notice', 'Terms of use'],
    fr: ['Mentions légales', 'Avis de confidentialité', 'Conditions d’utilisation'],
    it: ['Note legali', 'Informativa sulla privacy', 'Condizioni d’uso'],
  };
  const slugs = ['impressum', 'datenschutz', 'agb'];
  await page.goto('/impressum');
  for (const [language, titles] of Object.entries(expected)) {
    await page.getByRole('combobox').selectOption(language);
    for (const [index, slug] of slugs.entries()) {
      await page.goto('/' + slug);
      await expect(page.getByRole('heading', { level: 1, name: titles[index], exact: true })).toBeVisible();
      await expect(page.locator('div[lang="' + language + '"]').filter({ has: page.getByRole('main') })).toBeVisible();
      await expect(page.getByRole('link', { name: 'thomas@th-analytica.com' }).first()).toBeVisible();
    }
    await page.goto('/impressum');
  }
});

test('Android workspace imports a vacancy, completes the dossier and downloads selected attachments', async ({ page }, testInfo) => {
  await page.route('**/api/v2/letter', route => route.fulfill({ json: {
    available: true, cost: 3, balance: 20, paidBalance: 20, starterBalance: 0, paidPass: true,
  } }));
  const job = {
    id: 123, board: 'proton', title: 'Teamkoordination', location: 'Zurich, Switzerland', employer: 'Synthetic employer',
    url: 'https://example.test/careers/1',
    description: 'Teamkoordination und Schichtplanung für einen synthetischen Betrieb im Raum Zürich.',
  };
  await page.route('**/api/v2/career/jobs', route => route.fulfill({ json: {
    jobs: [job], sources: [{ employer: 'Synthetic employer', available: true }, { employer: 'Offline feed', available: false }],
  } }));
  await page.route('**/api/v2/career/jobs?id=123&board=proton', route => route.fulfill({
    json: { job: { ...job, description: job.description + ' Der Volltext enthält auch die geregelte Übergabe.' } },
  }));
  await createAccount(page);
  await page.goto('/android');
  await expect(page.getByRole('heading', { name: 'Stellensuche und Bewerbungscoach' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Payrexx|Wochenpass|Preise/i })).toHaveCount(0);
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  await page.getByLabel('Berufliche Ziele').fill('Teamkoordination im Testbetrieb');
  await page.getByRole('button', { name: 'Profil und Suchpräferenzen speichern' }).click();
  await expect(page.getByText('Auf diesem Gerät gespeichert.')).toBeVisible();
  await page.getByLabel('Berufliche Ziele').fill('');
  await page.getByRole('button', { name: 'Profil und Suchpräferenzen speichern' }).click();
  await page.getByLabel('Regionen, mit Kommas getrennt').fill('Bern');
  await page.getByRole('button', { name: 'Stellen suchen' }).click();
  await expect(page.getByText('Derzeit keine passenden Stellen aus diesen Arbeitgeberfeeds.')).toBeVisible();
  await page.getByLabel('Regionen, mit Kommas getrennt').fill('Zürich');
  await page.getByRole('button', { name: 'Stellen suchen' }).click();
  await expect(page.getByText(/1\/2.*Offline feed/)).toBeVisible();
  await page.getByRole('combobox', { name: 'Suche wiederholen' }).selectOption('daily');
  await page.getByRole('button', { name: 'Profil und Suchpräferenzen speichern' }).click();
  await expect(page.getByText(/Letzte Prüfung/)).toBeVisible();
  if (testInfo.project.name === 'mobile' && process.env.MOTIVATIONS_ANDROID_ASSETS_DIR) {
    await page.locator('section').filter({ has: page.getByRole('heading', { name: 'Stellensuche und Bewerbungscoach' }) })
      .screenshot({ path: join(process.env.MOTIVATIONS_ANDROID_ASSETS_DIR, 'Stellensuche.png'), scale: 'device' });
  }
  await page.getByRole('button', { name: 'Inserat übernehmen' }).click();
  await expect(page.getByLabel('Text der Stellenanzeige')).toHaveValue(/Der Volltext enthält auch die geregelte Übergabe/);
  await page.getByLabel('Sprache der Bewerbungsunterlagen').selectOption('fr');
  await page.getByLabel('Lebenslauf und nachgewiesene Erfahrungen').fill('Ich habe mehrere Jahre ein kleines Team koordiniert und Arbeitsabläufe dokumentiert.');
  await page.getByLabel(/Warum interessiert dich diese Stelle/).fill('Die Schichtplanung aus dem Inserat passt zu meiner Erfahrung.');
  await page.getByLabel(/Ein konkretes Beispiel/).fill('Im laufenden Betrieb musste die Übergabe verbessert werden.');
  await page.getByLabel('Was hast du selbst getan?').fill('Ich führte eine gemeinsame Liste für Übergaben ein.');
  await page.getByLabel(/Was kam dabei heraus/).fill('Das Team fand offene Punkte direkt in der Liste.');
  await page.getByLabel('Was möchtest du zum Unternehmen beitragen?').fill('Ich möchte gemeinsam mit dem Team Übergaben strukturieren.');
  await page.getByLabel('Datei lokal hinzufügen').setInputFiles(['gewählt.txt', 'privat.txt'].map(name => ({
    name, mimeType: 'text/plain', buffer: Buffer.from('synthetic attachment'),
  })));
  await expect(page.getByText('gewählt.txt · Lebenslauf')).toBeVisible();
  let chatCalls = 0;
  await page.route('**/api/v2/career', async route => {
    const body = route.request().postDataJSON();
    expect(body.consent).toBe(true);
    if (body.action === 'chat') {
      expect(body.creditCost).toBe(2);
      expect(body).not.toHaveProperty('cv');
      expect(body).not.toHaveProperty('profile');
      expect(body.history).toHaveLength(++chatCalls === 1 ? 1 : 3);
      await route.fulfill({ json: { reply: 'Welche Handlung hat dir bei der Übergabe geholfen?' } });
    } else {
      expect(body.creditCost).toBe(6);
      expect(body.language).toBe('fr');
      expect(body.application.job).toContain('Teamkoordination');
      await route.fulfill({ json: { dossier: {
        cv: 'Synthetischer Lebenslauf', letter: 'Par la présente, je vous adresse ma candidature.',
        email: 'Synthetische E-Mail', review: 'Stellenbezeichnung prüfen',
      } } });
    }
  });
  const consent = page.getByRole('checkbox', { name: /OpenAI darf die aktuelle Nachricht/ });
  await page.getByLabel(/Deine Frage oder dein Text/).fill('Was sollte ich zu meinen Erfahrungen ergänzen?');
  await expect(page.getByRole('button', { name: /Senden.*2 Credits/ })).toBeDisabled();
  await consent.check();
  await page.getByRole('button', { name: /Senden.*2 Credits/ }).click();
  await expect(page.getByText(/Welche Handlung hat dir/)).toBeVisible();
  await expect(consent).not.toBeChecked();
  await page.getByRole('checkbox', { name: /Ich erlaube OpenAI/ }).check();
  await page.getByRole('button', { name: /Bewerbungsmappe entwerfen.*6 Credits/ }).click();
  await expect(page.getByRole('textbox', { name: 'Bewerbungs-E-Mail', exact: true })).toHaveValue('Synthetische E-Mail');
  if (testInfo.project.name === 'mobile' && process.env.MOTIVATIONS_ANDROID_ASSETS_DIR) {
    await page.getByRole('textbox', { name: 'Bewerbungs-E-Mail', exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(process.env.MOTIVATIONS_ANDROID_ASSETS_DIR, 'Bewerbungsmappe.png'), scale: 'device' });
  }
  await page.getByRole('checkbox', { name: 'gewählt.txt', exact: true }).check();
  const profileSummary = page.getByText('Mein Karriereprofil', { exact: true });
  const expandedProfile = page.getByRole('region', { name: 'Hinweis zur Bewerbungsprüfung', exact: true });
  if (!await expandedProfile.isVisible()) await profileSummary.click();
  await expandedProfile.getByRole('checkbox', { name: 'Hinweis zur menschlichen Prüfung hinzufügen' }).check();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'ZIP mit Word-Dateien herunterladen' }).click();
  const zip = await JSZip.loadAsync(await readFile(await (await pending).path()));
  expect(Object.keys(zip.files).filter(name => name.endsWith('.docx'))).toHaveLength(4);
  expect(Object.keys(zip.files).some(name => name.endsWith('-gewählt.txt'))).toBe(true);
  expect(Object.keys(zip.files).some(name => name.endsWith('-privat.txt'))).toBe(false);
  expect(await zip.file('2-letter.docx')?.async('uint8array').then(async doc => {
    const word = await JSZip.loadAsync(doc);
    return word.file('word/document.xml')?.async('string');
  })).toContain('personne responsable');
  await page.reload();
  await expect(page.getByLabel('Sprache der Bewerbungsunterlagen')).toHaveValue('fr');
  await expect(page.getByText(/Welche Handlung hat dir/)).toBeVisible();
  await page.getByLabel(/Deine Frage oder dein Text/).fill('Ich habe eine Liste erstellt. Wie formuliere ich das?');
  await page.getByRole('checkbox', { name: /Passende und letzte Chatnachrichten/ }).check();
  await consent.check();
  await page.getByRole('button', { name: /Senden.*2 Credits/ }).click();
  await expect(page.getByRole('list', { name: 'Chatverlauf' }).getByText(/Ich habe eine Liste erstellt/)).toBeVisible();
  await page.getByText('Mein Karriereprofil', { exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Karriereprofil und Chat löschen' }).click();
  await expect(page.getByText(/Welche Handlung hat dir/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Welche Handlung hat dir/)).toHaveCount(0);
});
