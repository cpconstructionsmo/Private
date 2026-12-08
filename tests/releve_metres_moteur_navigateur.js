/* Les métrés (releve/metres.js) comparés au moteur de relevé : même dessin, « Créer le plan », mêmes murs nets, plinthes et volume. Chromium bureau, plan FICTIF. */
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
  await p.fill('input[name="dessin-longueur"]','4');await p.keyboard.press('Tab');
  await p.fill('input[name="dessin-largeur"]','3');await p.keyboard.press('Tab');
  await p.waitForSelector('#barreMur');
  await p.click('#barreMur [data-mur-cote="bas"]');await p.click('#barreMur [data-mur-ajout="porte"]');
  await p.waitForFunction(()=>document.querySelectorAll('.ouvDessin').length===1);
  await p.click('.apercuDessin [data-piece-dessin]');await p.waitForSelector('#barreMur');
  await p.click('#barreMur [data-mur-cote="haut"]');await p.click('#barreMur [data-mur-ajout="fenetre"]');
  await p.waitForFunction(()=>document.querySelectorAll('.ouvDessin').length===2);
  await p.click('#creerPlanDessinHaut');
  await p.waitForSelector('#cadrePlan');await p.waitForTimeout(4000);
  await p.click('#fermerPlan');   /* le moteur enregistre son résumé (murs nets, plinthes) à la fermeture */
  const lu=async()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});const v=L[0]&&L[0].donnees.valeurs;return v&&v.plan&&v.plan.resume&&v.plan.resume.detail&&v.plan.resume.detail.length&&v.plan.resume.detail[0].plinthes!==undefined?{detail:v.plan.resume.detail,dessin:v.dessin}:null});   /* le résumé du moteur (avec plinthes), pas celui du dessin */
  let r=null;for(let i=0;i<120&&!r;i++){r=await lu();if(!r)await p.waitForTimeout(250)}
  chk(!!r,'le plan est créé dans le moteur : ses métrés sont enregistrés (plan.resume.detail)');
  if(r){
    const moteur=r.detail[0];
    const mt=await p.evaluate(async d=>{const DR=await import('/releve/dessin.js'),MT=await import('/releve/metres.js');
      const R=DR.releveDepuisDessin(d.pieces,{hauteur:d.hauteur,etages:d.etages,ouvertures:d.ouvertures,symboles:d.symboles,toiture:d.toiture});return MT.metresDepuisReleve(R.donnees)[0]},r.dessin);
    console.log('   moteur :',JSON.stringify({sol:moteur.sol,murs:moteur.murs,plinthes:moteur.plinthes,hauteur:moteur.hauteur}),'| metres.js :',JSON.stringify({sol:mt.sol,murs:mt.murs,plinthes:mt.plinthes,hauteur:mt.hauteur,volume:mt.volume}));
    chk(Math.abs(mt.sol-moteur.sol)<0.011&&Math.abs(mt.hauteur-moteur.hauteur)<0.011,'sol et hauteur : identiques au moteur');
    chk(Math.abs(mt.murs-moteur.murs)<0.02,'murs nets : identiques au moteur ('+mt.murs+' m² contre '+moteur.murs+' m²)');
    chk(Math.abs(mt.plinthes-moteur.plinthes)<0.02,'plinthes : identiques au moteur ('+mt.plinthes+' ml contre '+moteur.plinthes+' ml)');
  }
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
