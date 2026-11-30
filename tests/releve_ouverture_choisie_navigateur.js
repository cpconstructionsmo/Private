/* Choisir une fenêtre ou une porte et régler ses dimensions (dessin rapide) — Chromium de bureau, vraie souris, plan FICTIF :
   la fenêtre qu'on vient de poser, ou celle sur laquelle on clique, montre sa largeur, sa hauteur et sa position à côté du plan. */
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
  const etat=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs.dessin:null});
  const attendreOuv=async f=>{for(let i=0;i<60;i++){const d=await etat();const o=d&&d.ouvertures&&d.ouvertures[0];if(o&&f(o))return o;await p.waitForTimeout(150)}return null};
  await p.click('#ajouterPieceDessin');await p.waitForSelector('.apercuDessin [data-piece-dessin]');
  await p.waitForSelector('#barreMur');
  await p.click('#barreMur [data-mur-cote="haut"]');
  await p.waitForFunction(()=>document.querySelector('#barreMur [data-mur-cote="haut"]').classList.contains('on'));
  await p.click('#barreMur [data-mur-ajout="fenetre"]');
  await p.waitForSelector('#barreOuverture');
  chk(/Fenêtre/.test(await p.textContent('#barreOuverture'))&&await p.locator('input[name="ouv-largeur-choisie"]').count()===1&&await p.locator('input[name="ouv-hauteur-choisie"]').count()===1&&await p.locator('input[name="ouv-position-choisie"]').count()===1,'la fenêtre qu’on vient de poser montre sa largeur, sa hauteur et sa position à côté du plan');
  chk(await p.locator('input[name="ouv-largeur-choisie"]').inputValue()==='1,2','largeur de départ : 1,2 m');
  await p.click('button[aria-label="LARGEUR plus"]');
  const o1=await attendreOuv(o=>o.largeur>1.2);
  chk(o1&&Math.abs(o1.largeur-1.25)<0.001,'« + » élargit la fenêtre de 5 cm : 1,25 m, gardé avec la visite');
  await p.fill('input[name="ouv-largeur-choisie"]','2');await p.keyboard.press('Tab');
  const o2=await attendreOuv(o=>Math.abs(o.largeur-2)<0.001);
  chk(!!o2,'la largeur se tape aussi : 2 m');
  await p.fill('input[name="ouv-hauteur-choisie"]','1,5');await p.keyboard.press('Tab');
  const o3=await attendreOuv(o=>Math.abs((o.hauteur||0)-1.5)<0.001);
  chk(!!o3,'la hauteur se règle : 1,5 m');
  chk(await p.locator('.apercuDessin line[stroke="#1F6FEB"][stroke-opacity="0.35"]').count()===1,'la fenêtre choisie a un halo bleu sur le plan');
  /* OK : on lâche ; un clic de souris sur la fenêtre la choisit de nouveau */
  await p.click('#ouvChoisieOk');
  await p.waitForFunction(()=>!document.getElementById('barreOuverture'));
  const bb=await p.locator('.apercuDessin [data-ouv-drag] line[stroke="transparent"]').first().boundingBox();
  await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);
  await p.waitForSelector('#barreOuverture');
  chk(await p.locator('input[name="ouv-largeur-choisie"]').inputValue()==='2','un clic de souris sur la fenêtre, sur le plan, la choisit : ses dimensions réapparaissent (largeur 2 m)');
  await p.fill('input[name="ouv-position-choisie"]','0,3');await p.keyboard.press('Tab');
  const o4=await attendreOuv(o=>Math.abs(o.position-0.3)<0.001);
  chk(!!o4,'sa position se règle : à 0,3 m du coin');
  await p.screenshot({path:SORTIE+'/releve_ouverture_choisie.png'});
  await p.click('#retirerOuvertureChoisie');
  await p.waitForFunction(()=>!document.getElementById('barreOuverture'));
  let d5=null;for(let i=0;i<60;i++){d5=await etat();if(d5&&!(d5.ouvertures||[]).length)break;await p.waitForTimeout(150)}
  chk(d5&&!(d5.ouvertures||[]).length,'« 🗑 Retirer » retire la fenêtre choisie');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
