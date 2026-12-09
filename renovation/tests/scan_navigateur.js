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
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : scan navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
