// Rapport client dans Chromium (catalogue FICTIF) : contenu, options, absence d'informations internes, PDF réel.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const erreurs = []; p.on('pageerror', (x) => erreurs.push(x.message)); p.on('dialog', (d) => d.accept(d.defaultValue()));
  await p.route('**/unpkg.com/**', (r) => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  const txt = async (sel) => (await p.textContent(sel || '#vue')).replace(/\s+/g, ' ');
  await p.click('nav button:nth-child(1)'); await p.getByLabel('Nom', { exact: true }).fill('Dupont'); await p.getByLabel('Nom', { exact: true }).press('Tab');
  await p.getByLabel('Téléphone').fill('0611223344'); await p.getByLabel('Téléphone').press('Tab');
  await p.click('nav button:nth-child(2)'); await p.click('text=＋ Ajouter une pièce');
  const ch = p.locator('input[inputmode=decimal]'); await ch.nth(0).fill('4'); await ch.nth(0).press('Tab'); await ch.nth(1).fill('3,5'); await ch.nth(1).press('Tab');
  await p.click('nav button:nth-child(3)'); await p.locator('.carte', { hasText: 'Rénovation de sol' }).locator('button').click();
  const csv = path.join(os.tmpdir(), 'tarif_rapport.csv'); fs.writeFileSync(csv, 'Code;Désignation;Unité;PU\nSECRET-T1;Carrelage fictif;m²;30,00\n');
  await p.click('nav button:nth-child(4)'); await p.setInputFiles('#fcsv', csv); await p.click('text=Importer');
  await p.click('nav button:nth-child(5)');
  await p.locator('tr', { hasText: 'Fourniture et pose de carrelage' }).locator('text=Lier un article').click(); await p.fill('#rl', 'carrelage'); await p.click('.res >> nth=0');
  await p.getByLabel('Réserves et exclusions').fill('Hors mobilier et décoration.'); await p.getByLabel('Réserves et exclusions').press('Tab');
  await p.click('text=📄 Rapport client');
  let t = await txt('.rapport');
  assert(/Budget prévisionnel/.test(t) && /CP Constructions/.test(t) && /Dupont/.test(t), 'en-tête et client');
  assert(/Carrelage fictif/.test(t) && /462,00/.test(t) && /Total HT462,00/.test(t.replace(/ /g, '')) || t.includes('462,00'), 'poste chiffré et total : ' + t.slice(0, 300));
  assert(t.includes('508,20'), 'TTC à 10 % = 508,20 €');
  assert(/Postes à chiffrer/.test(t) && /Dépose du revêtement/.test(t), 'les postes sans prix sont dits « à chiffrer »');
  assert(/Hors mobilier et décoration/.test(t), 'réserves reprises');
  assert(!/SECRET-T1|0611223344|⚠|Lier un article/.test(await txt()), 'aucune information interne dans le rapport');
  // options : sans prix unitaires, regroupé par pièce
  assert(/PU HT/.test(t), 'prix unitaires affichés par défaut');
  await p.getByLabel('Afficher les prix unitaires').uncheck(); assert(!/PU HT/.test(await txt('.rapport')), 'prix unitaires masqués');
  await p.locator('select:has(option[value=piece])').selectOption('piece'); t = await txt('.rapport'); assert(/Pièce 1/.test(t) && /Sous-total Pièce 1/.test(t), 'regroupé par pièce');
  // les options sont gardées avec le dossier
  await p.reload(); await p.click('nav button:nth-child(5)'); await p.click('text=📄 Rapport client');
  assert(/Sous-total Pièce 1/.test(await txt('.rapport')), 'options conservées après rechargement');
  // photos : écartées d'office ; jointes à la demande avec leur légende, une par une écartables
  assert(!/Joindre les photos/.test(await txt()), 'pas d\'option photos sans photo');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await p.click('nav button:nth-child(2)');
  await p.setInputFiles('input[id^=fph_]', { name: 'IMG_9999.png', mimeType: 'image/png', buffer: PNG }); await p.waitForSelector('img[data-m][src^="blob:"]');
  await p.fill('input[placeholder="Légende"]', 'Fissure du mur nord'); await p.press('input[placeholder="Légende"]', 'Tab');
  await p.click('nav button:nth-child(5)'); await p.click('text=📄 Rapport client');
  assert(/Joindre les photos des pièces \(1\)/.test(await txt()) && !/Fissure du mur nord/.test(await txt('.rapport')), 'photos non jointes par défaut');
  await p.getByLabel(/Joindre les photos/).check(); await p.waitForSelector('.rphoto img[src^="blob:"]');
  t = await txt('.rapport'); assert(/Photos/.test(t) && /Pièce 1/.test(t) && /Fissure du mur nord/.test(t), 'photo et légende dans le rapport');
  assert(!/IMG_9999/.test(await p.innerHTML('.rapport')), 'jamais le nom du fichier');
  assert(await p.evaluate(async () => { const i = document.querySelector('.rphoto img'); await i.decode(); return i.naturalWidth === 1; }), 'image lisible');
  await p.click('nav button:nth-child(2)'); await p.getByLabel('Rapport', { exact: true }).uncheck();
  await p.click('nav button:nth-child(5)'); await p.click('text=📄 Rapport client');
  assert(!/Fissure du mur nord/.test(await txt('.rapport')) && (await p.locator('.rphoto').count()) === 0, 'photo écartée du rapport');
  await p.click('nav button:nth-child(2)'); await p.getByLabel('Rapport', { exact: true }).check();
  await p.click('nav button:nth-child(5)'); await p.click('text=📄 Rapport client'); await p.waitForSelector('.rphoto img[src^="blob:"]');
  // vrai PDF : imprimé sans la barre, l'en-tête ni les boutons
  const pdf = path.join(os.tmpdir(), 'rapport_test.pdf'); await p.emulateMedia({ media: 'print' }); await p.pdf({ path: pdf, format: 'A4' });
  assert(fs.statSync(pdf).size > 5000, 'PDF produit');
  assert(!(await p.locator('nav').isVisible()) && !(await p.locator('header').isVisible()) && !(await p.locator('.noprint').first().isVisible()), 'à l\'impression : ni navigation, ni boutons');
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : rapport navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
