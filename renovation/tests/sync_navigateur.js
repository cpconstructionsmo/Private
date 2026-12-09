// Deux appareils (PC et iPhone) dans Chromium, un serveur simulé partagé : connexion, reprise d'un dossier,
// modifications des deux côtés, coupure réseau, conflit, catalogue partagé, reprise de l'ancien dossier unique.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const { creerClient, creerServeur } = require('./faux_supabase.js');

// Le faux Supabase injecté dans la page : mêmes requêtes que le vrai, envoyées au serveur de Node.
const faux = `
${creerClient.toString()}
window.__session = JSON.parse(localStorage.getItem('__sess') || 'null');
window.supabase = { createClient: () => {
  const c = creerClient((op) => window.__srv(JSON.stringify(op)).then(JSON.parse), () => window.__session);
  c.auth = {
    getSession: async () => ({ data: { session: window.__session } }),
    signInWithPassword: async ({ email, password }) => {
      if (password !== 'bon') return { error: { message: 'Invalid login credentials' } };
      window.__session = { user: { email } }; localStorage.setItem('__sess', JSON.stringify(window.__session));
      (window.__cb || []).forEach((f) => f('SIGNED_IN', window.__session)); return { error: null };
    },
    signOut: async () => { window.__session = null; localStorage.removeItem('__sess'); return {}; },
    onAuthStateChange: (f) => { (window.__cb = window.__cb || []).push(f); return {}; },
  };
  return c;
} };`;

(async () => {
  const srv = creerServeur(), b = await chromium.launch(), erreurs = [];
  async function appareil(nom, avant) {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }), p = await ctx.newPage();
    await ctx.route('**/unpkg.com/**', (r) => r.abort());
    await p.exposeFunction('__srv', async (j) => JSON.stringify(srv.executer(JSON.parse(j))));
    p.on('pageerror', (x) => erreurs.push(nom + ' : ' + x.message));
    p.on('dialog', (d) => d.accept(d.defaultValue()));
    await p.addInitScript(faux); if (avant) await p.addInitScript(avant);
    await p.goto('file://' + path.resolve(__dirname, '../index.html'));
    p.onglet = (i) => p.click('nav button:nth-child(' + i + ')');
    p.pastille = async () => (await p.textContent('#pastille')).replace(/\s+/g, ' ').trim();
    p.attendre = (re, t) => p.waitForFunction((s) => new RegExp(s).test(document.getElementById('pastille').textContent), re.source, { timeout: t || 9000 });
    p.sync = async () => { await p.onglet(6); await p.click('text=Synchroniser maintenant'); await p.waitForTimeout(400); };
    return p;
  }
  const PC = await appareil('PC'), IPHONE = await appareil('iPhone');

  // 1. Non connecté : tout s'enregistre quand même, et la pastille le dit
  await PC.onglet(1); await PC.getByLabel('Nom', { exact: true }).fill('Dupont'); await PC.getByLabel('Nom', { exact: true }).press('Tab');
  assert(/non connecté · 1 en attente/.test(await PC.pastille()), 'hors connexion : en attente : ' + await PC.pastille());
  assert.strictEqual((srv.tables.renovation_dossiers || []).length, 0, 'rien n\'est parti sans connexion');
  // mauvais mot de passe, puis bon
  await PC.onglet(6); await PC.fill('#cx_mail', 'cp@exemple.fr'); await PC.fill('#cx_mdp', 'mauvais'); await PC.click('text=Se connecter');
  assert(/non connecté/.test(await PC.pastille()), 'connexion refusée');
  await PC.fill('#cx_mdp', 'bon'); await PC.click('text=Se connecter'); await PC.attendre(/à jour/);
  assert.strictEqual(srv.tables.renovation_dossiers.length, 1, 'le dossier est parti au serveur après la connexion');
  assert.strictEqual(srv.tables.renovation_dossiers[0].donnees.client.nom, 'Dupont', 'avec sa saisie');

  // 2. L'iPhone se connecte et reprend le dossier
  await IPHONE.onglet(6); await IPHONE.fill('#cx_mail', 'cp@exemple.fr'); await IPHONE.fill('#cx_mdp', 'bon'); await IPHONE.click('text=Se connecter'); await IPHONE.attendre(/à jour/);
  await IPHONE.waitForFunction(() => /Dupont/.test(document.getElementById('vue').textContent)); // arrivé avec la reprise
  await IPHONE.locator('.carte', { hasText: 'Dupont' }).locator('text=Ouvrir').click();
  assert.strictEqual(await IPHONE.getByLabel('Nom', { exact: true }).inputValue(), 'Dupont', 'dossier repris sur l\'iPhone');

  // 3. L'iPhone ajoute une pièce, le PC la reçoit
  await IPHONE.onglet(2); await IPHONE.click('text=＋ Ajouter une pièce');
  await IPHONE.locator('input[style*="font-weight"]').fill('Salon'); await IPHONE.locator('input[style*="font-weight"]').press('Tab');
  await IPHONE.locator('input[inputmode=decimal]').nth(0).fill('4'); await IPHONE.locator('input[inputmode=decimal]').nth(0).press('Tab');
  await IPHONE.attendre(/à jour/);
  await PC.sync(); await PC.onglet(2);
  assert.strictEqual(await PC.inputValue('input[style*="font-weight"]'), 'Salon', 'le PC reçoit la pièce');

  // 4. Réseau coupé : chacun modifie la même adresse ; au retour, un conflit est signalé et rien n'est perdu
  srv.hors_ligne = true;
  await PC.onglet(1); await PC.getByLabel('Adresse du chantier').fill('1 rue du PC'); await PC.getByLabel('Adresse du chantier').press('Tab');
  await IPHONE.onglet(1); await IPHONE.getByLabel('Adresse du chantier').fill('2 rue de l\'iPhone'); await IPHONE.getByLabel('Adresse du chantier').press('Tab');
  await PC.sync(); await IPHONE.sync();
  assert(/hors ligne · 1 en attente/.test(await PC.pastille()), 'PC hors ligne : ' + await PC.pastille());
  assert.strictEqual(await IPHONE.getByLabel('Adresse du chantier').inputValue().catch(() => '2 rue de l\'iPhone'), '2 rue de l\'iPhone', 'la saisie reste sur l\'appareil');
  srv.hors_ligne = false;
  await PC.sync(); await PC.attendre(/à jour/);
  await IPHONE.sync(); await IPHONE.attendre(/conflit/);
  assert(/⚠ 1 conflit/.test(await IPHONE.pastille()), 'conflit annoncé sur l\'iPhone');
  await IPHONE.onglet(6);
  const carte = await IPHONE.textContent('#vue');
  assert(/1 rue du PC/.test(carte) && /2 rue de l'iPhone/.test(carte), 'le conflit montre les deux valeurs : ' + carte.slice(0, 300));
  assert.strictEqual(srv.tables.renovation_dossiers[0].donnees.client.adresse, '2 rue de l\'iPhone', 'le serveur garde la valeur de l\'appareil qui envoie en second');
  await IPHONE.click('text=Prendre l\'autre'); await IPHONE.attendre(/à jour/);
  await IPHONE.onglet(1); assert.strictEqual(await IPHONE.getByLabel('Adresse du chantier').inputValue(), '1 rue du PC', 'l\'iPhone a repris la valeur du PC');
  assert.strictEqual(srv.tables.renovation_dossiers[0].donnees.client.adresse, '1 rue du PC', 'et le serveur aussi');
  assert(!/conflit/.test(await IPHONE.pastille()), 'conflit réglé');

  // 5. Le catalogue importé sur le PC arrive sur l'iPhone (jamais dans le dépôt : serveur réservé aux connectés)
  const csv = path.join(os.tmpdir(), 'tarif_sync.csv'); fs.writeFileSync(csv, 'Code;Désignation;Unité;PU\nT1;Carrelage fictif;m²;30,00\nT2;Peinture fictive;m²;12\n');
  await PC.onglet(4); await PC.setInputFiles('#fcsv', csv); await PC.click('text=Importer'); await PC.attendre(/à jour/); await PC.waitForTimeout(500);
  assert.strictEqual(srv.tables.renovation_reglages[0].id, 'tarif', 'catalogue envoyé');
  await IPHONE.sync(); await IPHONE.onglet(4);
  assert(/2<\/b> articles chargés/.test(await IPHONE.innerHTML('#vue')), 'catalogue reçu sur l\'iPhone');

  // 6. Les dossiers se rangent sans jamais disparaître ; un nouveau dossier ne remplace rien
  await PC.onglet(6); await PC.click('text=＋ Nouveau dossier'); await PC.onglet(6);
  assert.strictEqual(await PC.locator('#vue .carte', { hasText: 'Dupont' }).count(), 1, 'l\'ancien dossier est toujours là');
  await PC.locator('.carte', { hasText: 'Dupont' }).locator('text=Ranger').click();
  assert.strictEqual(await PC.locator('#vue .carte', { hasText: 'Dupont' }).count(), 0, 'rangé : masqué');
  await PC.click('text=Voir les 1 dossier'); assert.strictEqual(await PC.locator('#vue .carte', { hasText: 'Dupont' }).count(), 1, 'retrouvable');

  // 7. Reprise de l'ancien dossier unique (avant la synchronisation) : intact, devenu un dossier comme les autres
  const vieux = { client: { nom: 'Ancien client', adresse: '', tel: '', email: '', rdv: '2026-01-01', notes: '' }, tva: 10, pieces: [{ id: 'p1', nom: 'Cave', longueur: '3', largeur: '3', hauteur: 2.5, ouvertures: [] }], travaux: {}, liens: {}, surcharges: {}, reserves: '' };
  const V = await appareil('ancien', `if (!localStorage.getItem('cpRenovation:dossier') && !localStorage.getItem('cpRenovation:dossiers')) localStorage.setItem('cpRenovation:dossier', ${JSON.stringify(JSON.stringify(vieux))});`);
  await V.onglet(1); assert.strictEqual(await V.getByLabel('Nom', { exact: true }).inputValue(), 'Ancien client', 'ancien dossier repris');
  await V.onglet(2); assert.strictEqual(await V.inputValue('input[style*="font-weight"]'), 'Cave', 'avec ses pièces');
  assert(await V.evaluate(() => !!localStorage.getItem('cpRenovation:dossier')), 'l\'ancienne clé reste intacte');

  await b.close(); assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : synchronisation navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
