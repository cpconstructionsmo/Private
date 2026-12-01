/* Relevé de visite — le budget pièce par pièce : prix approximatif des travaux de chaque pièce du plan (Cuisine, Séjour fictifs), gamme, total, retrait, gardé avec la visite. Chromium iPhone, faux Supabase. */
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
  await p.tap('.progres button[aria-label^="Étape 5 "]');
  await p.waitForSelector('#guidePlan');
  await p.evaluate(()=>{window.__etat.fonctions={imaginer:{corps:{parties:[{nom:'RDC',pieces:[{nom:'Cuisine',longueur:4.6,largeur:4.58,x:0,y:0},{nom:'Séjour',longueur:5.5,largeur:4.3,x:4.6,y:0}]}]}}}});
  const [c2]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#guidePhoto')]);await c2.setFiles(PHOTO);
  await p.waitForSelector('[data-piece-plan]');
  await p.tap('#toutEstBon');await p.waitForSelector('#dupliquerApres');
  /* le budget */
  await p.tap('.progres button[aria-label^="Étape 6 "]');
  await p.waitForSelector('#totalBudget');await p.waitForSelector('[data-piece-prix]');await p.waitForFunction(()=>document.querySelectorAll('[data-piece-prix]').length===2&&document.querySelectorAll('[data-piece-ouvrage]').length>=14);
  chk(await p.locator('#parPiece').count()===1&&await p.locator('[data-piece-prix]').count()===2,'étape Budget : une carte « Pièce par pièce », une ligne par pièce du plan (Cuisine, Séjour)');
  chk(await p.locator('[data-piece-prix] [data-piece-ouvrage]').count()>=7*2-2,'chaque pièce propose ses travaux en puces');
  const cle=await p.locator('[data-piece-prix]').first().getAttribute('data-piece-prix');
  await p.waitForSelector('[data-piece-ouvrage="'+cle+'|cuisine"]');await p.tap('[data-piece-ouvrage="'+cle+'|cuisine"]');
  await p.waitForFunction(()=>/de [\d\s ]+ à [\d\s ]+ €/.test(document.querySelector('[data-piece-prix] .plagePiece')?.textContent||''));
  const plage=plat(await p.locator('[data-piece-prix]').first().locator('.plagePiece').textContent());
  chk(/16 100 à 21 800|16 100 à 21 900|16 100 à 21 8/.test(plage)||/de 16[\s ]?\d00 à 2[12][\s ]?\d00/.test(plage),'cuisine de 21,1 m² en standard : environ 16 100 à 21 800 € ('+plage+')');
  const total1=plat(await p.textContent('#totalPieces'));
  chk(/Total des pièces chiffrées/.test(total1),'le total des pièces chiffrées s’affiche : '+total1);
  /* la gamme haut de gamme monte le prix */
  await p.waitForSelector('[data-piece-gamme="'+cle+'|haut"]');await p.tap('[data-piece-gamme="'+cle+'|haut"]');
  await p.waitForSelector('[data-piece-gamme="'+cle+'|haut"][aria-pressed="true"]');await p.waitForTimeout(300);
  const total2=plat(await p.textContent('#totalPieces'));chk(total2!==total1,'« Haut de gamme » change le prix de la pièce ('+total1+' → '+total2+')');
  /* une 2e pièce, peinture du séjour */
  const cle2=await p.locator('[data-piece-prix]').nth(1).getAttribute('data-piece-prix');
  await p.tap('[data-piece-ouvrage="'+cle2+'|peinture"]');
  await p.waitForFunction(()=>document.querySelectorAll('[data-piece-prix] .plagePiece').length>=2);
  /* ce n'est pas une tuile globale */
  chk(await p.locator('[data-ouvrage-choisi="cuisine"]').count()===0,'la cuisine d’une pièce n’est pas une carte globale en double');
  /* gardé avec la visite */
  const vraies=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs:{}});
  let v;for(let i=0;i<40;i++){v=await vraies();if(v.budget&&(v.budget.ouvrages||[]).filter(c=>c.piece).length===2)break;await p.waitForTimeout(150)}
  chk((v.budget.ouvrages||[]).filter(c=>c.piece).length===2&&v.budget.ouvrages.find(c=>c.ouvrageId==='cuisine').niveau==='haut','le choix par pièce est gardé avec la visite (cuisine en haut de gamme, peinture du séjour)');
  /* retrait d'un toucher */
  await p.tap('[data-piece-ouvrage="'+cle2+'|peinture"]');
  for(let i=0;i<40;i++){v=await vraies();if((v.budget.ouvrages||[]).filter(c=>c.piece).length===1)break;await p.waitForTimeout(150)}
  chk((v.budget.ouvrages||[]).filter(c=>c.piece).length===1,'un second toucher retire le travaux de la pièce');
  await p.screenshot({path:SORTIE+'/budget_piece.png'});
  chk(erreurs.length===0,'aucune erreur de page '+erreurs.join('|'));
  await b.close();console.log(ko?ko+' echec(s)':'\nTout est bon.');process.exit(ko?1:0);
})().catch(async e=>{console.log('KO  exception',e.message);if(b)await b.close();process.exit(1)});
