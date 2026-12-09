// TVA par ligne dans le budget (catalogue FICTIF) : taux propre à une ligne, taux général, taux de la pièce.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
  const erreurs = []; p.on('pageerror', (x) => erreurs.push(x.message)); p.on('dialog', (d) => d.accept(d.defaultValue()));
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.click('nav button:nth-child(2)'); await p.click('text=＋ Ajouter une pièce');
  const ch = p.locator('input[inputmode=decimal]');
  await ch.nth(0).fill('4'); await ch.nth(0).press('Tab'); await ch.nth(1).fill('3,5'); await ch.nth(1).press('Tab');
  await p.click('nav button:nth-child(3)'); await p.locator('.carte', { hasText: 'Rénovation de sol' }).locator('button').click();
  const csv = path.join(os.tmpdir(), 'tarif_tva.csv'); fs.writeFileSync(csv, 'Code;Désignation;Unité;PU\nT1;Carrelage fictif;m²;30,00\n');
  await p.click('nav button:nth-child(4)'); await p.setInputFiles('#fcsv', csv); await p.click('text=Importer');
  await p.click('nav button:nth-child(5)');
  await p.locator('tr', { hasText: 'carrelage' }).locator('text=Lier un article').click();
  await p.fill('#rl', 'carrelage'); await p.click('.res >> nth=0');
  // une ligne forfaitaire saisie à la main : 1 × 100 € HT
  await p.locator('tr', { hasText: 'gravats' }).locator('input').nth(1).fill('100'); await p.locator('tr', { hasText: 'gravats' }).locator('input').nth(1).press('Tab');
  const tot = async () => (await p.textContent('#vue')).replace(/\s+/g, ' ');
  let t = await tot();
  assert(t.includes('562,00') && t.includes('618,20'), 'tout à 10 % : HT 562, TTC 618,20');
  // carrelage à 20 % : 92,40 + 10,00 de TVA
  await p.locator('tr', { hasText: 'carrelage' }).locator('select.tvasel').selectOption('20');
  t = await tot();
  assert(t.includes('TVA 20 % sur 462,00') && t.includes('TVA 10 % sur 100,00'), 'ventilation par taux affichée : ' + t.slice(-400));
  assert(t.includes('664,40'), 'TTC = 562 + 92,40 + 10 = 664,40');
  // le taux général change : la ligne à 20 % ne bouge pas
  await p.locator('label:has-text("TVA appliquée") select').selectOption('5.5');
  t = await tot();
  assert(t.includes('TVA 5,5 % sur 100,00') && t.includes('TVA 20 % sur 462,00'), 'taux de ligne conservé');
  assert(t.includes('659,90'), 'TTC = 562 + 92,40 + 5,50 = 659,90 : ' + t.slice(-300));
  // toute la pièce à 10 %
  await p.locator('select[title^="Même taux"]').selectOption('10');
  t = await tot(); assert(t.includes('618,20'), 'toute la pièce à 10 % : TTC 618,20');
  // retour au taux du projet
  await p.locator('select[title^="Même taux"]').selectOption('reset');
  t = await tot(); assert(t.includes('TVA 5,5 % sur 562,00'), 'retour au taux du projet');
  // rechargement : le taux d'une ligne est gardé
  await p.locator('tr', { hasText: 'carrelage' }).locator('select.tvasel').selectOption('20'); await p.reload(); await p.click('nav button:nth-child(5)');
  assert((await tot()).includes('TVA 20 % sur 462,00'), 'taux de ligne gardé après rechargement');
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : TVA par ligne navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
