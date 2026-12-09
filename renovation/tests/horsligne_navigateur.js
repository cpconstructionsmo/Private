// Hors ligne : l'application s'installe (service worker), puis s'ouvre et se modifie sans réseau, données conservées.
const { chromium } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs'), assert = require('assert');
const RACINE = path.resolve(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(RACINE, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(RACINE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + srv.address().port + '/renovation/';
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 800 } }), p = await ctx.newPage();
  const erreurs = []; p.on('pageerror', (x) => erreurs.push(x.message)); p.on('dialog', (d) => d.accept(d.defaultValue()));
  await ctx.route('**/unpkg.com/**', (r) => r.abort());
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); // la page est maintenant sous le contrôle du service worker
  assert(await p.evaluate(() => !!navigator.serviceWorker.controller), 'page contrôlée par le service worker');
  const mani = await p.evaluate(() => fetch(document.querySelector('link[rel=manifest]').href).then((r) => r.json()));
  assert.strictEqual(mani.display, 'standalone'); assert(mani.icons.length >= 2, 'icônes du manifeste');
  for (const i of mani.icons) assert((await ctx.request.get(new URL(i.src, url + 'manifest.webmanifest').href)).ok(), 'icône servie : ' + i.src);
  const caches = await p.evaluate(async () => { const c = await caches.open((await caches.keys()).find((k) => k.startsWith('renovation-'))); return (await c.keys()).map((r) => new URL(r.url).pathname); });
  for (const f of ['/renovation/index.html', '/renovation/moteur.js', '/renovation/sync.js', '/renovation/rapport.js', '/renovation/scan.js', '/renovation/compositions.js', '/releve/moteur/convertisseur.js'])
    assert(caches.includes(f), 'en cache : ' + f);
  // réseau coupé : l'application s'ouvre et se modifie
  await ctx.setOffline(true);
  await p.reload();
  assert((await p.textContent('header')).includes('CP'), 'application ouverte hors ligne');
  await p.fill('input[value=""] >> nth=0', 'Client Hors Ligne'); await p.press('input >> nth=0', 'Tab');
  await p.click('nav button:nth-child(2)'); await p.click('text=＋ Ajouter une pièce');
  const champs = p.locator('input[inputmode=decimal]');
  await champs.nth(0).fill('4'); await champs.nth(0).press('Tab'); await champs.nth(1).fill('3'); await champs.nth(1).press('Tab');
  assert((await p.textContent('#vue')).includes('12 m²'), 'pièce créée hors ligne');
  await p.reload(); await p.click('nav button:nth-child(2)');
  assert((await p.textContent('#vue')).includes('12 m²'), 'données conservées après rechargement hors ligne');
  await b.close(); srv.close();
  assert.deepStrictEqual(erreurs, [], 'erreurs JS : ' + erreurs);
  console.log('OK : hors ligne navigateur');
})().catch((x) => { console.error('ÉCHEC', x.message); process.exit(1); });
