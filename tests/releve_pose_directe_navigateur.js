/* Étape 4 « Après travaux » : 🪟 Fenêtre et 🚪 Porte posent directement l'élément d'un toucher sur le mur (sans passer par la barre orange). Chromium iPhone, faux Supabase, plan FICTIF. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
const PHOTO=path.join(__dirname,'fixtures','portrait.jpg');
const {scan}=require('./releve_scan_fictif');
const BIBLIO=`window.__etat=window.__etat||{};${fauxSupabase.toString()};window.supabase={createClient:()=>fauxSupabase(window.__etat)};`;
const attendre=async(p,f,ms=10000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f))return true;await p.waitForTimeout(100)}return false};

const plat=s=>s.replace(/\s+/g,' ');
let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  await ctx.route('**/*',async r=>{const u=r.request().url();
    if(/supabase-js/.test(u))return r.fulfill({body:BIBLIO,contentType:'text/javascript'});
    const m=u.match(/^https:\/\/app\.local\/([^?#]*)/);
    if(m){let f=path.join(R,decodeURIComponent(m[1]));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:/\.js$/.test(f)?'text/javascript':/\.html$/.test(f)?'text/html':undefined});
      return r.fulfill({status:404,body:''})}
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=61000/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Alençon'}])});
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=53100/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Mayenne'},{nom:'Aron'},{nom:'Moulay'}])});
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{window.__etat={guideSeul:true}});
  await p.goto('https://app.local/releve/');await p.waitForSelector('#nouvelleVisite');
  const [c1]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#nouvelleVisite')]);await c1.setFiles(PHOTO);
  await p.waitForSelector('img.garde[src^="blob:"]');
  await p.tap('.progres button[aria-label^="Étape 5 "]');await p.waitForSelector('#guidePlan');
  await p.evaluate(()=>{window.__etat.fonctions={imaginer:{corps:{parties:[{nom:'RDC',pieces:[{nom:'Cuisine',longueur:4.6,largeur:4.58,x:0,y:0},{nom:'Séjour',longueur:5.5,largeur:4.3,x:4.6,y:0}]}]}}}});
  const [c2]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#guidePhoto')]);await c2.setFiles(PHOTO);
  await p.waitForSelector('[data-piece-plan]');await p.tap('#toutEstBon');await p.waitForSelector('#dupliquerApres');await p.tap('#dupliquerApres');await p.waitForSelector('#modifierApres');
  const vraies=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs:{}});
  const attendreVal=async f=>{for(let i=0;i<60;i++){const v=await vraies();if(f(v))return v;await p.waitForTimeout(150)}return await vraies()};
  /* 🪟 Fenêtre : l'éditeur s'ouvre déjà en attente du toucher */
  await p.tap('[data-outil-plan="fenetre"]');
  await p.waitForSelector('#invitePoseOuverture');
  chk(/fenêtre/i.test(await p.textContent('#invitePoseOuverture')),'🪟 Fenêtre : l’éditeur s’ouvre déjà en attente du toucher (« Touchez la pièce, près du mur… »)');
  const r=await p.locator('.apercuDessin [data-piece-dessin] rect').first().boundingBox();
  await p.touchscreen.tap(r.x+r.width/2,r.y+4);
  const v1=await attendreVal(v=>v.dessinApres&&(v.dessinApres.ouvertures||[]).length===1);
  chk((v1.dessinApres.ouvertures||[]).length===1&&v1.dessinApres.ouvertures[0].type==='fenetre'&&v1.dessinApres.ouvertures[0].cote==='haut','un toucher sur le mur du haut pose la fenêtre, dans l’après travaux');
  chk(!(v1.dessin.ouvertures||[]).length,'l’avant travaux ne bouge pas');
  chk(await p.locator('#barreOuverture').count()===1,'la barre des dimensions (largeur, hauteur, position) s’ouvre aussitôt sur cette fenêtre');
  /* retour au plan, puis 🚪 Porte */
  await p.tap('.haut .lienRetour');await p.waitForSelector('[data-outil-plan="porte"]');
  if(await p.locator('[data-outil-plan="porte"]').count()){
    await p.tap('[data-outil-plan="porte"]');await p.waitForSelector('#invitePoseOuverture');
    chk(/porte/i.test(await p.textContent('#invitePoseOuverture')),'🚪 Porte : même chose, pour une porte');
  } else chk(false,'retour à l’étape 4 depuis l’éditeur');
  chk(!erreurs.length,'aucune erreur de page '+erreurs.join('|'));
  await b.close();console.log(ko?ko+' echec(s)':'\nTout est bon.');process.exit(ko?1:0);
})().catch(async e=>{console.log('KO  exception',e.message);if(b)await b.close();process.exit(1)});
