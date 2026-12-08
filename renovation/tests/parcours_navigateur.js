// Parcours dans Chromium : client → pièce → travaux → catalogue fictif → lien → budget.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = []; p.on('pageerror', (x) => erreurs.push(x.message)); p.on('dialog', (d) => d.accept(d.defaultValue()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.fill('input[value=""] >> nth=0', 'Test Fictif'); await p.click('nav button:nth-child(2)');
  await p.click('text=＋ Ajouter une pièce');
  const champs = p.locator('input[inputmode=decimal]');
  await champs.nth(0).fill('4'); await champs.nth(0).press('Tab'); await champs.nth(1).fill('3,5'); await champs.nth(1).press('Tab');
  assert((await p.textContent('#vue')).includes('14 m²'), 'sol 14 m²');
  await p.click('nav button:nth-child(3)'); await p.locator('.carte', { hasText: 'Rénovation de sol' }).locator('button').click();
  const csv = path.join(os.tmpdir(), 'tarif_fictif.csv'); fs.writeFileSync(csv, 'Code;Désignation;Unité;PU\nT1;Carrelage fictif;m²;30,00\n');
  await p.click('nav button:nth-child(4)'); await p.setInputFiles('#fcsv', csv); await p.click('text=Importer');
  await p.click('nav button:nth-child(5)');
  assert((await p.textContent('#vue')).includes('à confirmer'), 'sans lien : à confirmer');
  await p.locator('tr', { hasText: 'carrelage' }).locator('text=Lier un article').click();
  await p.fill('#rl', 'carrelage'); await p.click('.res >> nth=0');
  const txt = await p.textContent('#vue');
  assert(txt.includes('T1'), 'article lié');
  assert(/Total HT.*?462,00/.test(txt.replace(/\s/g, ' ').replace(/ /g, ' ')) || txt.includes('462'), 'HT = 14×1,1×30 = 462 €');
  assert(txt.includes('508,20'), 'TTC à 10 % = 508,20 €');
  await p.reload(); await p.click('nav button:nth-child(5)');
  assert((await p.textContent('#vue')).includes('508,20'), 'rechargement : dossier conservé');
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : parcours navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
