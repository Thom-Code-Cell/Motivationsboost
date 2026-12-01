import { test, expect } from '@playwright/test';

test('public guides offer a local, responsive check and link to the matched workspace', async ({ page, request }) => {
  const leaked: string[] = [];
  page.on('request', outgoing => {
    if ((outgoing.postData() ?? '').includes('SYNTHETIC_PRIVATE_GUIDE_TEXT')) leaked.push(outgoing.url());
  });
  await page.goto('/ratgeber/de/ats-lebenslauf-check');
  await expect(page.getByRole('heading',{name:'ATS-Lebenslauf-Check',exact:true})).toBeVisible();
  await page.getByLabel('Text einfügen').fill('SYNTHETIC_PRIVATE_GUIDE_TEXT     Ausbildung');
  await page.getByRole('button',{name:'Prüfen',exact:true}).click();
  await expect(page.getByText('Mehrspaltige Abstände oder Tabulatoren')).toBeVisible();
  expect(leaked).toHaveLength(0);
  expect(await page.getByRole('link',{name:'Werkzeug kostenlos öffnen'}).getAttribute('href')).toContain('tool=ats#workspace-cv');
  await page.getByRole('link',{name:'FR',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Vérifier la lisibilité ATS du CV'})).toBeVisible();
  expect(await page.locator('link[rel=canonical]').getAttribute('href')).toContain('/ratgeber/fr/verifier-cv-ats');
  expect(await page.locator('link[hreflang=it]').getAttribute('href')).toContain('/ratgeber/it/controllo-cv-ats');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await request.get('/ratgeber/fr/ungültiger-pfad')).status()).toBe(404);
});
