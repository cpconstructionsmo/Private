// Photos et documents entre deux appareils : envoi différé, vignettes, légende, téléchargement, retrait.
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
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const connecter = async (p) => { await p.onglet(6); await p.fill('#cx_mail', 'cp@exemple.fr'); await p.fill('#cx_mdp', 'bon'); await p.click('text=Se connecter'); await p.attendre(/à jour/); };

  // le dossier existe et est partagé
  await PC.onglet(1); await PC.getByLabel('Nom', { exact: true }).fill('Durand'); await PC.getByLabel('Nom', { exact: true }).press('Tab');
  await connecter(PC); await connecter(IPHONE);
  await IPHONE.waitForFunction(() => /Durand/.test(document.getElementById('vue').textContent));
  await IPHONE.locator('.carte', { hasText: 'Durand' }).locator('text=Ouvrir').click();

  // 1. Photo prise sans réseau : gardée sur l'appareil, visible, annoncée « à envoyer »
  await PC.onglet(2); await PC.click('text=＋ Ajouter une pièce'); await PC.attendre(/à jour/);
  srv.hors_ligne = true;
  await PC.setInputFiles('input[id^=fph_]', { name: 'salon.png', mimeType: 'image/png', buffer: PNG });
  await PC.waitForSelector('img[data-m][src^="blob:"]');
  assert(/1 fichier/.test(await PC.pastille()), 'pastille : fichier en attente : ' + await PC.pastille());
  assert(/à envoyer/.test(await PC.textContent('#vue')), 'photo marquée à envoyer');
  assert.strictEqual(Object.keys(srv.fichiers).length, 0, 'rien parti sans réseau');

  // 2. Retour du réseau : la photo part dans l'espace « renovation »
  srv.hors_ligne = false; await PC.sync(); await PC.attendre(/à jour/); await PC.waitForTimeout(500);
  const cles = Object.keys(srv.fichiers);
  assert(cles.length === 1 && /^renovation\/[^/]+\/m/.test(cles[0]), 'photo envoyée : ' + cles);
  await PC.onglet(2); await PC.waitForFunction(() => !/à envoyer/.test(document.getElementById('vue').textContent));

  // 3. L'iPhone reçoit la fiche (dossier) puis le fichier (espace de fichiers) et affiche la vignette
  await IPHONE.sync(); await IPHONE.onglet(2);
  await IPHONE.waitForSelector('img[data-m][src^="blob:"]', { timeout: 9000 });
  assert(await IPHONE.evaluate(async () => { const i = document.querySelector('img[data-m]'); await i.decode(); return i.naturalWidth === 1; }), 'iPhone : l\'image téléchargée est lisible');

  // 4. La légende suit le dossier
  await PC.fill('input[placeholder="Légende"]', 'Mur nord fissuré'); await PC.press('input[placeholder="Légende"]', 'Tab'); await PC.attendre(/à jour/);
  await IPHONE.sync(); await IPHONE.onglet(2);
  assert.strictEqual(await IPHONE.inputValue('input[placeholder="Légende"]'), 'Mur nord fissuré', 'légende reçue');

  // 5. Document : ajouté sur le PC, ouvert sur l'iPhone
  await PC.onglet(1);
  await PC.setInputFiles('#fdoc', { name: 'devis-fictif.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fictif') });
  await PC.waitForSelector('text=devis-fictif.pdf'); await PC.sync(); await PC.attendre(/à jour/); await PC.waitForTimeout(500);
  assert.strictEqual(Object.keys(srv.fichiers).length, 2, 'document envoyé');
  await IPHONE.sync(); await IPHONE.onglet(1);
  const [tel] = await Promise.all([IPHONE.waitForEvent('download'), IPHONE.click('text=devis-fictif.pdf')]);
  assert.strictEqual(tel.suggestedFilename(), 'devis-fictif.pdf');
  assert.strictEqual(fs.readFileSync(await tel.path(), 'utf8'), '%PDF-1.4 fictif', 'contenu du document');

  // 6. Retirer : disparaît du dossier des deux appareils ; le serveur ne supprime rien
  await PC.onglet(2); await PC.click('.ph .b'); await PC.attendre(/à jour/);
  assert.strictEqual(await PC.locator('img[data-m]').count(), 0, 'photo retirée du PC');
  assert.strictEqual(Object.keys(srv.fichiers).length, 2, 'le serveur garde le fichier');
  await IPHONE.sync(); await IPHONE.onglet(2);
  assert.strictEqual(await IPHONE.locator('img[data-m]').count(), 0, 'photo retirée aussi sur l\'iPhone');

  // 7. Espace de fichiers pas encore installé : dit clairement, le fichier reste sur l'appareil
  srv.espace_absent = true;
  await PC.setInputFiles('input[id^=fph_]', { name: 'autre.png', mimeType: 'image/png', buffer: PNG });
  await PC.waitForSelector('img[data-m][src^="blob:"]'); await PC.sync(); await PC.waitForTimeout(500);
  assert(/espace de fichiers à installer/.test(await PC.pastille()), 'espace à installer : ' + await PC.pastille());
  srv.espace_absent = false; await PC.sync(); await PC.attendre(/à jour/); await PC.waitForTimeout(500);
  assert.strictEqual(Object.keys(srv.fichiers).length, 3, 'envoyé une fois l\'espace installé');

  await b.close();
  assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : photos et documents navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
