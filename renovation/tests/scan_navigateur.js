// Import d'un scan OpenPlan 3D dans Chromium (scan fictif, fichier SANS extension comme sur iPhone).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const F = require('../../tests/releve_scan_fictif.js');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 800 } });
  const erreurs = [], boites = []; p.on('pageerror', (x) => erreurs.push(x.message));
  let accepter = true; p.on('dialog', (d) => { boites.push(d.message()); accepter ? d.accept() : d.dismiss(); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  await p.click('nav button:nth-child(2)');
  const bon = path.join(os.tmpdir(), 'scan_fictif'); fs.writeFileSync(bon, JSON.stringify(F.scan(F.portesAuCoin())));
  const mauvais = path.join(os.tmpdir(), 'pas_un_scan'); fs.writeFileSync(mauvais, 'bonjour');
  // fichier invalide : message, aucune pièce créée
  await p.setInputFiles('#fscan', mauvais); await p.waitForTimeout(300);
  assert(boites.some((m) => /n'est pas un export/.test(m)), 'fichier invalide refusé : ' + boites);
  assert(!(await p.textContent('#vue')).includes('Sol'), 'aucune pièce créée');
  // refus de l'aperçu : rien n'est ajouté
  accepter = false; await p.setInputFiles('#fscan', bon); await p.waitForTimeout(300);
  assert(!(await p.textContent('#vue')).includes('Sol'), 'refusé : rien ajouté');
  // acceptation : la pièce arrive avec ses alertes
  accepter = true; await p.setInputFiles('#fscan', bon); await p.waitForTimeout(300);
  const t = await p.textContent('#vue');
  assert(t.includes('Sol'), 'pièce ajoutée'); assert(/une seule porte/.test(t), 'alerte de porte affichée');
  assert(/Pièce 1/.test(await p.inputValue('input[style*="font-weight"]')), 'nom de pièce');
  await p.setInputFiles('#fscan', bon); await p.waitForTimeout(300);
  assert((await p.locator('input[style*="font-weight"]').count()) === 2, 'un 2e scan s\'ajoute sans rien écraser');
  // un scan sur deux niveaux : deux pièces, chacune à son étage, distinguées partout (onglets des travaux, budget)
  const hauts = (o, dy) => Object.assign({}, o, { identifier: o.identifier + 'h', transform: o.transform.map((v, i) => (i === 13 ? v + dy : v)) });
  const base = F.scan([]);
  const deux = { walls: base.walls.concat(base.walls.map((w) => hauts(w, 3))), doors: [], windows: [], openings: [], floors: base.floors.concat(base.floors.map((f) => hauts(f, 3))) };
  const f2 = path.join(os.tmpdir(), 'scan_deux_niveaux'); fs.writeFileSync(f2, JSON.stringify(deux));
  boites.length = 0; await p.setInputFiles('#fscan', f2); await p.waitForTimeout(400);
  assert(boites.some((m) => /2 niveaux détectés/.test(m) && /RDC · /.test(m) && /Étage 1 · /.test(m)), 'aperçu : niveaux annoncés : ' + boites);
  const etages = await p.locator('input[list=etages]').evaluateAll((l) => l.map((i) => i.value));
  assert.deepStrictEqual(etages.filter(Boolean), ['RDC', 'Étage 1'], 'étage de chaque pièce : ' + etages);
  await p.fill('input[list=etages] >> nth=0', 'Sous-sol'); await p.press('input[list=etages] >> nth=0', 'Tab');
  await p.click('nav button:nth-child(3)');
  assert(/Sous-sol|Étage 1/.test(await p.textContent('#vue')), 'étage dans les onglets des travaux');
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : scan navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
