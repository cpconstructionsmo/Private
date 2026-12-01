/* Aligner un mur sur celui d'une voisine, d'un toucher (dessin rapide) — Chromium de bureau, souris, plan FICTIF :
   « Aligner un mur de la pièce » : le mur du haut, du bas, de gauche ou de droite se met sur la même ligne que celui de la pièce choisie. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
const PHOTO=path.join(__dirname,'fixtures','portrait.jpg');
const {scan}=require('./releve_scan_fictif');
const BIBLIO=`window.__etat=window.__etat||{};${fauxSupabase.toString()};window.supabase={createClient:()=>fauxSupabase(window.__etat)};`;
const attendre=async(p,f,ms=10000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f))return true;await p.waitForTimeout(100)}return false};

let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:1600,height:1000},deviceScaleFactor:1});
  await ctx.route('**/*',async r=>{const u=r.request().url();
    if(/supabase-js/.test(u))return r.fulfill({body:BIBLIO,contentType:'text/javascript'});
    const m=u.match(/^https:\/\/app\.local\/([^?#]*)/);
    if(m){let f=path.join(R,decodeURIComponent(m[1]));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:/\.js$/.test(f)?'text/javascript':/\.html$/.test(f)?'text/html':undefined});
      return r.fulfill({status:404,body:''})}
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=61000/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Alençon'}])});
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=53100/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Mayenne'},{nom:'Aron'},{nom:'Moulay'}])});
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));
  const dialogues=[];p.on('dialog',d=>{dialogues.push(d.message());d.accept()});
  await p.goto('https://app.local/releve/');await p.waitForSelector('#nouvelleVisite');
  const [c1]=await Promise.all([p.waitForEvent('filechooser'),p.click('#nouvelleVisite')]);await c1.setFiles(PHOTO);
  await p.waitForSelector('img.garde[src^="blob:"]');
  await p.click('.progres button[aria-label^="Étape 5 "]');
  await p.click('#dessinRapide');await p.waitForSelector('#ajouterPieceDessin');
  await p.click('#ajouterPieceDessin');await p.waitForSelector('.apercuDessin [data-piece-dessin]');
  await p.click('#ajouterPieceDessin');await p.waitForFunction(()=>document.querySelectorAll('.apercuDessin [data-piece-dessin]').length===2);
  const etat=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs.dessin:null});
  const rect=async i=>p.evaluate(i=>{const pts=document.querySelectorAll('.apercuDessin [data-piece-forme]')[i].getAttribute('points').trim().split(/\s+/).map(q=>q.split(',').map(Number));const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)]},i);
  // la 2e pièce (choisie à l'ajout) : plus profonde que la 1re, donc ses murs du bas ne sont pas alignés
  await p.fill('input[name="dessin-largeur"]','5');await p.keyboard.press('Tab');
  await p.waitForSelector('#barreAligner');
  await p.waitForFunction(()=>{const g=document.querySelectorAll('.apercuDessin [data-piece-forme]')[1];if(!g)return false;const ys=g.getAttribute('points').trim().split(/\s+/).map(q=>+q.split(',')[1]);return Math.max(...ys)-Math.min(...ys)>4.9});
  let r1=await rect(0),r2=await rect(1);
  chk(Math.abs((r1[1]+r1[3])-(r2[1]+r2[3]))>0.5,'au départ, le mur du bas de la 2e pièce n’est pas au niveau de celui de la 1re ('+(r1[1]+r1[3]).toFixed(2)+' ≠ '+(r2[1]+r2[3]).toFixed(2)+')');
  chk(/Aligner un mur de/.test(await p.textContent('#barreAligner'))&&await p.locator('#barreAligner [data-aligner]').count()===4,'la barre « Aligner un mur » propose haut, bas, gauche, droite');
  chk(await p.locator('#barreAligner [data-aligner="haut"]').getAttribute('aria-pressed')==='true','le mur du haut est déjà aligné : le bouton est coché ✓');
  chk(await p.locator('#barreAligner [data-align-mode="mur"]').getAttribute('aria-pressed')==='true','par défaut, « Le mur seul » est choisi');
  await p.click('#barreAligner [data-align-mode="piece"]');
  await p.click('#barreAligner [data-aligner="bas"]');
  await p.waitForFunction(()=>document.querySelector('#barreAligner [data-aligner="bas"]').getAttribute('aria-pressed')==='true');
  r1=await rect(0);r2=await rect(1);
  chk(Math.abs((r1[1]+r1[3])-(r2[1]+r2[3]))<0.01,'« ↓ Bas » : le mur du bas de la 2e pièce est au niveau de celui de la 1re ('+(r1[1]+r1[3]).toFixed(2)+' = '+(r2[1]+r2[3]).toFixed(2)+')');
  chk(Math.abs(r2[3]-5)<0.01,'la pièce n’a pas changé de taille (5 m), elle a seulement bougé');
  await p.waitForFunction(()=>{const L=Object.values(window.__etat.lignes||{});const d=L[0]&&L[0].donnees.valeurs.dessin;return d&&d.pieces[1]&&d.pieces[1].libre});
  chk(!!(await etat()).pieces[1].libre,'sa nouvelle position est gardée avec la visite');
  await p.click('#barreAligner [data-aligner="gauche"]');
  await p.waitForFunction(()=>document.querySelector('#barreAligner [data-aligner="gauche"]').getAttribute('aria-pressed')==='true');
  r1=await rect(0);r2=await rect(1);
  chk(Math.abs(r1[0]-r2[0])<0.01,'« ← Gauche » : les murs de gauche sont sur la même ligne');
  /* « Le mur seul » : le mur du bas va sur celui de la voisine, la pièce change de taille, le mur du haut ne bouge pas */
  await p.click('#barreAligner [data-align-mode="mur"]');
  await p.fill('input[name="dessin-longueur"]','7');await p.keyboard.press('Tab');
  await p.waitForFunction(()=>{const g=document.querySelectorAll('.apercuDessin [data-piece-forme]')[1];const xs=g.getAttribute('points').trim().split(/\s+/).map(q=>+q.split(',')[0]);return Math.max(...xs)-Math.min(...xs)>6.9});
  await p.waitForSelector('#barreAligner');
  const av=await rect(1), cible='droite';
  chk(Math.abs(av[2]-(await rect(0))[2])>0.5,'avant : le mur de droite de la 2e pièce n’est pas sur celui de la 1re');
  await p.click('#barreAligner [data-aligner="'+cible+'"]');
  await p.waitForFunction(c=>document.querySelector('#barreAligner [data-aligner="'+c+'"]').getAttribute('aria-pressed')==='true',cible);
  const ap=await rect(1), r1b=await rect(0);
  chk(Math.abs(ap[2]-r1b[2])<0.01&&Math.abs(ap[0]-av[0])<0.01&&Math.abs(ap[1]-av[1])<0.01&&Math.abs(ap[3]-av[3])<0.01,'« Le mur seul » : le mur de droite va sur celui de la voisine, les trois autres murs ne bougent pas (la pièce change de taille : '+(av[2]-av[0]).toFixed(2)+' → '+(ap[2]-ap[0]).toFixed(2)+' m)');
  chk(Math.abs((await etat()).pieces[1].longueur-(ap[2]-ap[0]))<0.02,'sa nouvelle longueur est gardée avec la visite');
  await p.screenshot({path:SORTIE+'/releve_aligner.png'});
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
