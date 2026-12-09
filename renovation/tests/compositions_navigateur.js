// Compositions dans Chromium (catalogue FICTIF) : pack, TVA d'un poste, retrait, ligne libre, menuiseries.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 900 } });
  const erreurs = [], boites = [], saisies = []; p.on('pageerror', (x) => erreurs.push(x.message));
  p.on('dialog', (d) => { boites.push(d.message()); d.accept(d.type() === 'prompt' && saisies.length ? saisies.shift() : d.defaultValue()); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  const tot = async () => (await p.textContent('#vue')).replace(/\s+/g, ' ');
  // deux pièces
  await p.click('nav button:nth-child(2)');
  await p.click('text=＋ Ajouter une pièce'); await p.click('text=＋ Ajouter une pièce');
  const ch = p.locator('input[inputmode=decimal]'), noms = p.locator('input[style*="font-weight"]');
  await noms.nth(0).fill('Chambre'); await noms.nth(0).press('Tab');
  await ch.nth(0).fill('4'); await ch.nth(0).press('Tab'); await ch.nth(1).fill('3,5'); await ch.nth(1).press('Tab');
  await noms.nth(1).fill('Salle de bains'); await noms.nth(1).press('Tab');
  await ch.nth(5).fill('2'); await ch.nth(5).press('Tab'); await ch.nth(6).fill('2'); await ch.nth(6).press('Tab');
  await p.locator('text=＋ Fenêtre').first().click(); // 1,2 × 1,2, une fenêtre (valeurs proposées)
  // pack : aperçu puis ajout
  await p.click('nav button:nth-child(3)');
  await p.click('text=Appliquer à toutes les pièces');
  assert(boites.some((m) => /Chambre : .*Peinture.*Rénovation de sol.*électrique/s.test(m) && /Salle de bains : Salle de bains complète/.test(m)), 'aperçu du pack : ' + boites.join('|'));
  assert((await p.locator('.carte', { hasText: 'Rénovation de sol' }).locator('button', { hasText: 'Retirer' }).count()) === 1, 'sol ajouté à la chambre');
  boites.length = 0; await p.click('text=Appliquer à toutes les pièces');
  assert(boites.some((m) => /rien à ajouter/.test(m)), 'second clic : rien à ajouter, rien de dupliqué');
  // menuiseries sur la chambre (une fenêtre saisie)
  await p.locator('.carte', { hasText: 'Menuiseries (fenêtres' }).locator('button').click();
  // TVA du poste « sol » à 5,5 %
  await p.locator('.carte', { hasText: 'Rénovation de sol' }).locator('select.tvasel').selectOption('5.5');
  // catalogue fictif, lien du carrelage
  const csv = path.join(os.tmpdir(), 'tarif_compo.csv'); fs.writeFileSync(csv, 'Code;Désignation;Unité;PU\nT1;Carrelage fictif;m²;30,00\n');
  await p.click('nav button:nth-child(4)'); await p.setInputFiles('#fcsv', csv); await p.click('text=Importer');
  await p.click('nav button:nth-child(5)');
  await p.locator('tr', { hasText: 'Fourniture et pose de carrelage' }).locator('text=Lier un article').click();
  await p.fill('#rl', 'carrelage'); await p.click('.res >> nth=0');
  let t = await tot();
  assert(t.includes('Fourniture et pose de fenêtres') , 'menuiseries : fenêtre issue de la pièce');
  assert(t.includes('TVA 5,5 % sur 462,00'), 'TVA du poste appliquée au carrelage : ' + t.slice(-350));
  // retirer puis rétablir une ligne
  await p.locator('tr', { hasText: 'Carrelage fictif' }).locator('text=Retirer').click();
  t = await tot(); assert(!t.includes('462,00') && /Retirées : Carrelage fictif/.test(t), 'ligne retirée, rétablissable');
  await p.locator('text=Rétablir').click(); assert((await tot()).includes('462,00'), 'ligne rétablie');
  // ligne libre à 200 € HT sur la chambre (TVA du projet : 10 %)
  saisies.push('Dépose chaudière', 'forfait', '1', '200');
  await p.locator('.carte', { hasText: 'Chambre' }).locator('text=＋ Ligne libre').first().click();
  t = await tot();
  assert(t.includes('Dépose chaudière') && t.includes('Divers'), 'ligne libre ajoutée au lot Divers');
  assert(t.includes('Total HT662,00') && t.includes('TVA 5,5 % sur 462,00') && t.includes('TVA 10 % sur 200,00') && t.includes('707,41'), 'totaux : ' + t.slice(-420));
  // rechargement : tout est gardé
  await p.reload(); await p.click('nav button:nth-child(5)');
  t = await tot(); assert(t.includes('Dépose chaudière') && t.includes('707,41'), 'dossier conservé');
  await p.locator('tr', { hasText: 'Dépose chaudière' }).locator('text=Supprimer').click();
  assert(!(await tot()).includes('Dépose chaudière'), 'ligne libre supprimée');
  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : compositions navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
