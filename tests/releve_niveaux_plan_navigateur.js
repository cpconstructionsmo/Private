/* Plan avant / après : plusieurs niveaux (RDC, étage) — des boutons choisissent le niveau affiché. Chromium bureau, souris, plan FICTIF. */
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
  await p.click('#ajouterEtage');await p.waitForSelector('[data-etage="1"].on');
  await p.click('#ajouterPieceDessin');await p.waitForFunction(()=>document.querySelectorAll('.apercuDessin [data-piece-dessin]').length>=1);
  await p.click('.haut .lienRetour');
  await p.waitForSelector('#niveauxPlan');
  chk(await p.locator('#niveauxPlan [data-niveau-plan]').count()===2,'avec un étage, le plan propose « Niveau affiché » : deux boutons (rez-de-chaussée, étage)');
  const nb=()=>p.locator('.centreGuide svg.apercuDessin [data-piece-forme]').count();
  await p.click('#niveauxPlan [data-niveau-plan="0"]');
  await p.waitForSelector('#niveauxPlan [data-niveau-plan="0"].on');
  const n0=await nb();
  chk(n0===1,'le rez-de-chaussée s’affiche : 1 pièce ('+n0+')');
  await p.click('#niveauxPlan [data-niveau-plan="1"]');
  await p.waitForSelector('#niveauxPlan [data-niveau-plan="1"].on');
  const n1=await nb();
  chk(n1===1,'l’étage s’affiche à son tour : 1 pièce ('+n1+')');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
