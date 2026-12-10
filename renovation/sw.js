/* Le service worker de « CP RENOVATION » : il garde l'application sur
   l'iPhone et le PC pour qu'elle s'ouvre sans réseau (chez le client, en
   cave, en chantier). Les données, elles, vivent déjà sur l'appareil
   (localStorage) et partent à Supabase au retour du réseau (sync.js).

   Portée : le seul dossier renovation/ — ni le suivi de chantiers, ni le
   relevé ne passent par lui. Les appels à Supabase (données, connexion)
   ne sont jamais mis en cache.

   Stratégie : réseau d'abord (on a toujours la dernière version quand le
   réseau est là), cache sinon. Monter VERSION à chaque livraison de
   renovation/ fait le ménage des anciens caches. */
const VERSION = 'renovation-2026-12-10-1';
const COQUILLE = ['./', 'index.html', 'moteur.js', 'sync.js', 'medias.js', 'rapport.js', 'scan.js', 'compositions.js',
  'manifest.webmanifest',
  // lecteur d'export OpenPlan 3D / RoomPlan, réutilisé tel quel du relevé
  '../releve/moteur/convertisseur.js',
  // icônes de l'application : celles, déjà publiées, du relevé CP (aucun logo nouveau)
  '../releve/icone-180.png', '../releve/icone-192.png', '../releve/icone-512.png'];
const BIBLIO = 'https://unpkg.com/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(COQUILLE);
    try { await c.add(new Request(BIBLIO, { mode: 'cors' })); } catch (err) { /* reprise au prochain passage */ }
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('renovation-') && n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const racine = new URL('./', self.location).pathname;
  const memeSite = url.origin === self.location.origin;
  const deLApp = memeSite && (url.pathname.startsWith(racine) || /\/releve\/(moteur\/convertisseur\.js|icone-\d+\.png)$/.test(url.pathname));
  // seulement l'application et sa bibliothèque ; jamais Supabase
  if (!deLApp && req.url !== BIBLIO) return;
  // « no-cache » : le navigateur redemande toujours au serveur s'il y a plus récent
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(rep => {
    if (rep && rep.ok) { const copie = rep.clone(); caches.open(VERSION).then(c => c.put(req, copie)); }
    return rep;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
