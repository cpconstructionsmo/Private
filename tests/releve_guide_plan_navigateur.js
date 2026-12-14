/* L'écran du plan en 4 étapes (maquette validée par CP) — Chromium au format iPhone, faux Supabase, plan FICTIF :
   1 photo du plan → 2 vérifier les pièces → 3 avant travaux → 4 après travaux (copie modifiable, l'avant ne change pas) ;
   menu à gauche, plan au centre, « Dossier client » en haut à droite ; les anciens outils restent sous « Autres outils ». */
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
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));
  const dialogues=[];p.on('dialog',d=>{dialogues.push(d.message());d.accept()});
  await p.addInitScript(()=>{window.__etat={guideSeul:true}});
  await p.goto('https://app.local/releve/');await p.waitForSelector('#nouvelleVisite');
  const [c1]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#nouvelleVisite')]);await c1.setFiles(PHOTO);
  await p.waitForSelector('img.garde[src^="blob:"]');
  await p.tap('.progres button[aria-label^="Étape 5 "]');
  await p.waitForSelector('#guidePlan');
  const vraies=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs:{}});
  const attendreVal=async f=>{for(let i=0;i<60;i++){const v=await vraies();if(f(v))return v;await p.waitForTimeout(150)}return await vraies()};
  chk(await p.locator('#guidePlan [data-etape-plan]').count()===4&&/Photo du plan/.test(await p.textContent('#guidePlan'))&&await p.locator('#guideDossier').count()===1,'l’écran du plan : 4 gros boutons à gauche, « 📄 Dossier client » en haut à droite');
  chk(await p.locator('#guidePlan [data-etape-plan="2"]').isDisabled()&&await p.locator('#guidePlan [data-etape-plan="4"]').isDisabled(),'sans plan, seule l’étape 1 se touche');
  chk(await p.locator('#outilsAvances').evaluate(d=>!d.open),'les anciens outils (scan iPhone, plans à côté, annotations) sont repliés sous « Autres outils »');
  chk(await p.locator('#dessinRapide').isHidden(),'les trois anciens boutons ne sont plus devant : une seule action, la photo');
  /* 1. la photo : les pièces sont lues */
  await p.evaluate(()=>{window.__etat.fonctions={imaginer:{corps:{parties:[{nom:'RDC',pieces:[{nom:'Cuisine',longueur:4.6,largeur:4.58,x:0,y:0},{nom:'Séjour',longueur:5.5,largeur:4.3,x:4.6,y:0}]}]}}}});
  const [c2]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#guidePhoto')]);await c2.setFiles(PHOTO);
  await p.waitForSelector('[data-piece-plan]');
  chk(await p.locator('[data-piece-plan]').count()===2&&/Cuisine/.test(await p.textContent('#guidePlan'))&&/21,1 m²/.test(await p.textContent('#guidePlan')),'après la photo, on arrive à « Vérifier les pièces » : Cuisine 21,1 m² et Séjour, chacun avec « ✓ Correct »');
  chk(await p.locator('#guidePlan [data-etape-plan="2"]').getAttribute('aria-current')==='true','le menu montre l’étape 2');
  /* 2 → 3 */
  /* plan mal lu : la surface de la pièce se saisit directement (celle écrite sur le plan) et remplace celle des cotes */
  {const sp=p.locator('[data-piece-plan] [data-surface-saisie]').first();
   await sp.fill('18,5');await sp.dispatchEvent('change');
   await p.waitForFunction(()=>/18,5 m²/.test(document.querySelector('#guidePlan').textContent));
   chk(/18,5 m²/.test(await p.textContent('#guidePlan')),'surface saisie à la main : la pièce affiche 18,5 m² au lieu de celle des cotes');
   await sp.fill('');await sp.dispatchEvent('change');
   await p.waitForFunction(()=>!/18,5 m²/.test(document.querySelector('#guidePlan').textContent));
   chk(true,'surface effacée : la surface des cotes revient');}
  await p.tap('#toutEstBon');
  await p.waitForSelector('#dupliquerApres');
  chk(await p.locator('.centreGuide svg.apercuDessin').count()===1&&/Avant travaux/.test(await p.textContent('.centreGuide h2')),'étape 3 « Avant travaux » : le plan de l’existant au centre');
  await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:SORTIE+'/guide_3.png'});
  /* 3 → 4 : dupliquer */
  const v3=await attendreVal(v=>v.dessin&&v.dessin.pieces&&v.dessin.pieces.length===2);
  await p.tap('#dupliquerApres');
  await p.waitForSelector('#modifierApres');
  const v4=await attendreVal(v=>v.dessinApres&&v.dessinApres.pieces&&v.dessinApres.pieces.length===2);
  chk(v4.dessinApres&&v4.dessinApres.pieces.length===2&&JSON.stringify(v4.dessinApres.pieces.map(q=>q.nom))===JSON.stringify(v4.dessin.pieces.map(q=>q.nom)),'« Dupliquer » : l’après est une copie de l’avant (mêmes pièces), gardée avec la visite');
  chk(await p.locator('[data-vue-plan="apres"]').getAttribute('aria-pressed')==='true','l’étape 4 s’ouvre sur l’après travaux');
  await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:SORTIE+'/guide_4.png'});
  await p.tap('[data-vue-plan="cote"]');
  await p.waitForFunction(()=>document.querySelectorAll('.deuxPlans svg.apercuDessin').length===2);
  chk(true,'« Côte à côte » : l’avant et l’après sont montrés ensemble');
  await p.tap('[data-vue-plan="avant"]');
  chk(/ne se modifie pas ici/.test(await p.textContent('.centreGuide')),'« Avant travaux » : on regarde seulement, rien à modifier');
  /* 4 : modifier l'après */
  await p.tap('[data-vue-plan="apres"]');
  await p.tap('[data-outil-plan="mur"]');
  await p.waitForSelector('#bandeauApres');
  chk(/APRÈS travaux/.test(await p.textContent('#bandeauApres'))&&await p.locator('#creerPlanDessin').count()===0&&await p.locator('#retourPlan').count()===1,'« 🧱 Mur » ouvre le dessin de l’après : bandeau « Vous modifiez l’APRÈS travaux », pas de « Créer le plan » (il écraserait l’avant)');
  chk(await p.getAttribute('#outilCroquis-murs','aria-pressed')==='true','on arrive directement en « Mur par mur »');
  await p.tap('#croquisDessin');   // quitter le croquis : retour aux gestes de base
  await p.waitForSelector('#ajouterPieceDessin');
  await p.tap('#ajouterPieceDessin');
  await p.waitForFunction(()=>document.querySelectorAll('.apercuDessin [data-piece-dessin]').length===3);
  const v5=await attendreVal(v=>v.dessinApres&&v.dessinApres.pieces.length===3);
  chk(v5.dessinApres.pieces.length===3&&v5.dessin.pieces.length===2,'une pièce ajoutée à l’après : l’après en a 3, l’avant en a toujours 2 (il ne change pas)');
  await p.tap('#retourPlan');
  await p.waitForSelector('#modifierApres');
  chk(/Après travaux/.test(await p.textContent('.centreGuide h2')),'« ✓ Retour au plan » ramène à l’étape 4');
  /* l'avant, retouché, garde son propre bouton de création du plan */
  await p.tap('[data-etape-plan="3"]');
  await p.tap('#retoucherAvant');
  await p.waitForSelector('#creerPlanDessin');
  chk(await p.locator('#bandeauApres').count()===0&&await p.locator('.apercuDessin [data-piece-dessin]').count()===2,'« ✏ Retoucher l’avant » ouvre l’avant (2 pièces) avec « Créer le plan 2D coté et la 3D »');
  await p.tap('.lienRetour');
  await p.waitForSelector('#guidePlan');
  /* dossier client en haut à droite */
  await p.tap('#guideDossier');
  await p.waitForSelector('#etatSync');
  chk(/Dossier/i.test(await p.textContent('header')+await p.textContent('h1')),'« 📄 Dossier client » ouvre le dossier client');
  await p.screenshot({path:SORTIE+'/releve_guide_plan.png',fullPage:false});
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
