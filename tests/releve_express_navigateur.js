/* Relevé de visite — la « ⚡ Visite express » : quatre gros boutons (Note, Plan, Scan, Terrain) et un résultat (pièces, surfaces, budget, dossier).
   Chromium au format iPhone, faux Supabase, dictée, plan et scan FICTIFS. Chaque outil ramène à l'express. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
const {scan}=require('./releve_scan_fictif');
const F=require('./fixtures/terrain_fictif');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
const PHOTO=path.join(__dirname,'fixtures','portrait.jpg');
const IMAGE=fs.readFileSync(PHOTO).toString('base64');          /* l'« image imaginée » renvoyée par le faux serveur */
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
    const json=o=>r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(o)});
    if(/data\.geopf\.fr\/geocodage\/search/.test(u))return json(F.geocodage);
    if(/apicarto\.ign\.fr\/api\/cadastre\/parcelle/.test(u))return json(F.parcelle);
    const g=u.match(/apicarto\.ign\.fr\/api\/gpu\/([a-z-]+)/);
    if(g)return json({'zone-urba':F.zone,'document':F.document,'assiette-sup-s':F.servitudes,'info-surf':F.informations,'prescription-surf':F.prescriptions,'municipality':F.commune}[g[1]]||{features:[]});
    if(/georisques\.gouv\.fr\/api\/v1\/resultats_rapport_risque/.test(u))return json(F.rapport);
    if(/georisques\.gouv\.fr\/api\/v1\/rga/.test(u))return json(F.argile);
    if(/georisques\.gouv\.fr\/api\/v1\/zonage_sismique/.test(u))return json(F.seisme);
    return r.fulfill({status:204,body:''});});

  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{window.__etat={simple:true}});   /* comme un vrai utilisateur : outils de dessin cachés */
  await p.goto('https://app.local/releve/');
  await p.waitForSelector('#visiteExpress');
  chk(await p.locator('#nouvelleVisite').count()===1&&await p.locator('#visiteExpress').count()===1,'l’accueil garde « Nouvelle visite » et ajoute « ⚡ Visite express »');
  await p.tap('#visiteExpress');
  await p.waitForSelector('#expressNote');
  chk(await p.locator('.expressBouton').count()===4,'quatre gros boutons : Note, Plan, Scan pièce par pièce, Terrain');
  chk(await p.locator('.expressBouton[data-fait="true"]').count()===0&&/Pas encore de plan/.test(await p.textContent('#resultatExpress')),'au départ : rien de fait, « Pas encore de plan »');
  const vraies=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs:{}});
  const attendreVal=async f=>{for(let i=0;i<60;i++){const v=await vraies();if(f(v))return v;await p.waitForTimeout(150)}return await vraies()};

  /* 1. Note */
  await p.tap('#expressNote');await p.waitForSelector('textarea[name="assistant.texte"]');
  chk(/Express/.test(await p.textContent('header .lienRetour')),'l’assistant propose « ‹ Express » pour revenir');
  await p.fill('textarea[name="assistant.texte"]','Monsieur et Madame Fictif, 06 11 11 11 11, 3 rue Imaginaire à Alençon. Ils veulent ouvrir la cuisine, budget 40 000 euros.');
  await p.evaluate(()=>{window.__etat.fonctions={imaginer:{corps:{modele:'fictif',fiche:{client:{civilite:'M. et Mme',nom:'Fictif',prenom:null,telephone:'06 11 11 11 11',email:null,adresse:'3 rue Imaginaire',codePostal:null,ville:'Alençon'},
    projet:{categories:['Rénovation partielle'],types:['Cuisine'],situation:null,souhaits:'Ouvrir la cuisine.',delai:null,enveloppe:40000},pieces:[{nom:'Cuisine',note:'À ouvrir sur le séjour.'}],notes:null}}}}});
  await p.tap('#remplirFiche');await p.waitForSelector('.propositions');
  await p.tap('#appliquerAssistant');
  await p.waitForSelector('#expressNote');
  chk(await p.locator('#expressNote').getAttribute('data-fait')==='true','« Ranger dans la fiche » ramène à l’express : Note ✓ ('+(await p.textContent('.message')).slice(0,60)+'…)');
  const v1=await attendreVal(x=>/fictif/i.test(x['client.nom']||''));
  chk(/fictif/i.test(v1['client.nom']||'')&&v1['projet.enveloppe']===40000,'la fiche est remplie (client, budget)');

  /* 2. Plan : photo lue, vérifiée et corrigée sur place, surfaces dans le résultat */
  await p.evaluate(()=>{window.__etat.fonctions={imaginer:{corps:{parties:[{nom:'RDC',pieces:[{nom:'Cuisine',longueur:4.6,largeur:4.58,x:0,y:0},{nom:'Séjour',longueur:5.5,largeur:4.3,x:4.6,y:0},{nom:'Cellier',longueur:2,largeur:1.5,x:0,y:4.58}]}]}}}});
  const [c2]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#expressPlan')]);await c2.setFiles(PHOTO);
  await p.waitForSelector('[data-piece-plan]');
  chk(await p.locator('#retourExpress').count()===1,'après la photo, on arrive sur les pièces lues, avec « ⚡ Retour à la visite express »');
  chk(await p.locator('#guidePlan [data-etape-plan]').count()===2&&await p.locator('[data-etape-plan="3"],[data-etape-plan="4"]').count()===0,'le plan n’a plus que deux étapes : photo, vérifier les pièces (plus d’avant / après travaux)');
  chk(await p.locator('#corrigerPieces,[onclick*="ouvrirDessinPlan"]').count()===0&&await p.locator('[data-piece-plan]').count()===3,'trois pièces lues, sans bouton vers l’éditeur de plan');
  /* corriger sur place : longueur de la cuisine, nom du séjour, suppression du cellier */
  await p.fill('[data-piece-champ$="|longueur"] >> nth=0','5');await p.keyboard.press('Tab');
  await p.waitForFunction(()=>/22,9 m²/.test(document.getElementById('guidePlan').textContent));
  chk(true,'longueur de la cuisine passée à 5 m : sa surface devient 22,9 m²');
  await p.fill('[data-piece-nom] >> nth=1','Salon');await p.keyboard.press('Tab');
  await p.waitForFunction(()=>[...document.querySelectorAll('[data-piece-nom]')].some(i=>i.value==='Salon'));
  chk(true,'le séjour est renommé « Salon »');
  await p.tap('[data-supprimer-piece] >> nth=2');
  await p.waitForFunction(()=>document.querySelectorAll('[data-piece-plan]').length===2);
  chk(await p.locator('[data-piece-nom]').evaluateAll(l=>l.map(i=>i.value).join()==='Cuisine,Salon'),'« Supprimer cette pièce » retire le cellier (confirmation acceptée), les deux autres restent');
  /* la hauteur sous plafond : 2,60 m pour toutes les pièces */
  chk(await p.inputValue('[data-hauteur-plan]')==='2.5','hauteur sous plafond proposée : 2,50 m');
  await p.fill('[data-hauteur-plan]','2.6');await p.keyboard.press('Tab');
  await p.waitForFunction(()=>document.querySelector('[data-hauteur-plan]').value==='2.6');
  await p.tap('#toutEstBon');await p.waitForSelector('#expressPlan');
  chk(await p.locator('#expressPlan').getAttribute('data-fait')==='true','« Tout est bon » ramène à l’express : Plan ✓');
  chk(await p.locator('[data-piece-express]').count()===2&&/Cuisine/.test(await p.textContent('#resultatExpress'))&&/Salon/.test(await p.textContent('#resultatExpress'))&&/22,9 m²/.test(await p.textContent('#resultatExpress')),'le résultat liste les deux pièces corrigées (Cuisine 22,9 m², Salon)');
  const total=await p.textContent('#totalExpress');
  chk(/m²/.test(total),'le total des surfaces s’affiche : '+total.trim());

  /* les métrés : sol, murs nets, plafond, plinthes, volume, avec la hauteur choisie */
  await p.evaluate(()=>{document.querySelector('#metresExpress').open=true});
  const metre=async(piece,k)=>parseFloat((await p.textContent('[data-metre-piece="'+piece+'"] [data-metre="'+k+'"]')).replace(/\s/g,'').replace(',','.'));
  await p.locator('#metresExpress').screenshot({path:SORTIE+'/releve_metres.png'});
  chk(/2,6 m/.test(await p.textContent('#metresExpress')),'les métrés annoncent la hauteur sous plafond : 2,6 m');
  const cs=await metre('Cuisine','sol'),cm=await metre('Cuisine','murs'),cv=await metre('Cuisine','volume'),cp=await metre('Cuisine','plafond'),cl=await metre('Cuisine','plinthes');
  chk(Math.abs(cs-22.9)<0.011&&Math.abs(cp-22.9)<0.011,'Cuisine : sol et plafond 22,9 m²');
  chk(Math.abs(cv-22.9*2.6)<0.02,'Cuisine : volume = 22,9 × 2,6 = 59,54 m³ (trouvé '+cv+')');
  chk(Math.abs(cm-2*(5+4.58)*2.6)<0.02&&Math.abs(cl-2*(5+4.58))<0.02,'Cuisine : murs = tour 19,16 m × 2,6 = 49,82 m², plinthes 19,16 ml (sans porte ni fenêtre)');
  chk(/Total/.test(await p.textContent('#metresExpress'))&&await p.locator('#metresExpress [data-metre="murs"]').count()===3,'une ligne par pièce et un total');

  /* 3. Scan : l'étape Scan s'ouvre avec « Autres outils » */
  await p.tap('#expressScan');await p.waitForSelector('#outilsAvances');
  chk(await p.locator('#outilsAvances').evaluate(d=>d.open)&&await p.locator('#importerScan').count()===1,'« Scan pièce par pièce » ouvre l’étape Scan, « Autres outils » dépliés, « Importer un scan » à portée');
  chk(await p.locator('#dessinRapide').count()===0&&await p.locator('#importerPlan2D').count()===1,'l’étape Scan ne propose plus « Dessiner les pièces » (photo d’un plan et scan restent)');
  /* annotations : seulement ce que vous gardez */
  await p.tap('[data-fond="planPapier"]');
  await p.waitForFunction(()=>{const c=document.querySelector('#toileAnnot');return c&&c.width>0});
  chk(await p.locator('[data-outil="main"]').count()===0&&await p.locator('#modifierExistant').count()===0,'annotations : plus d’outil « Plan » ni de « Modifier le plan actuel »');
  await p.tap('[data-outil="symbole"]');
  chk(await p.locator('#paletteSymboles [data-symbole]').count()===5&&await p.locator('#paletteSymboles [data-symbole="accolade"]').count()===0,'annotations : cinq symboles (fenêtre, porte, baie, ouverture, démolition), plus d’accolade ni de cote');
  await p.tap('[data-outil="fleche"]');
  chk(await p.locator('#paletteFleches').isHidden(),'annotations : pas de choix de forme ni de grosseur de flèche');
  await p.tap('#terminerAnnot');await p.waitForSelector('#retourExpress');
  await p.tap('#retourExpress');await p.waitForSelector('#expressTerrain');

  /* 4. Terrain : écran dédié, même en rénovation */
  await p.tap('#expressTerrain');await p.waitForSelector('#localiserAdresse');
  chk(await p.locator('#terrainTermine').count()===1&&/Express/.test(await p.textContent('header .lienRetour')),'« Terrain » ouvre l’étude du terrain (adresse, localiser…), avec retour à l’express');
  chk(await p.locator('#terrainExpressResultat').count()===0,'avant la localisation, le résultat ne montre pas de bloc Terrain');
  await p.fill('input[name="terrain.adresse"]','12 rue Fictive');await p.fill('input[name="terrain.codePostal"]','61000');await p.fill('input[name="terrain.ville"]','Alençon');
  await p.tap('#localiserAdresse');
  await p.waitForSelector('#pointsAttention');
  await p.tap('#terrainTermine');await p.waitForSelector('#terrainExpressResultat');
  chk(await p.locator('#expressTerrain').getAttribute('data-fait')==='true','la localisation faite, Terrain ✓ fait');
  const tx=await p.textContent('#terrainExpressResultat');
  chk(/12 rue Fictive/.test(tx)&&!/3 rue Imaginaire/.test(tx),'l’adresse du terrain saisie (12 rue Fictive) est celle affichée, pas celle du client');
  chk(/Section/.test(tx)&&/zone UB/.test(tx),'le résultat montre la parcelle (section, numéro) et la zone du PLU (UB)');
  chk(await p.locator('[data-terrain-risques]').count()===1&&/Argiles/i.test(await p.textContent('[data-terrain-risques]')),'les risques (argiles…) apparaissent');
  chk(await p.locator('[data-terrain-point]').count()>=1,'les points d’attention sont listés ('+await p.locator('[data-terrain-point]').count()+')');
  chk(/indicatif, à vérifier/.test(tx),'la mention « indicatif, à vérifier » est là');

  /* 5. résultat : budget et dossier client */
  await p.tap('#expressBudget');await p.waitForSelector('#totalBudget');
  chk(await p.locator('#parPiece').count()===1,'« Budget, pièce par pièce » ouvre l’étape Budget (carte « Pièce par pièce »)');
  await p.tap('#retourExpress');await p.waitForSelector('#expressDossier');
  await p.tap('#expressDossier');await p.waitForSelector('.sansImpression');
  chk(/Express/.test(await p.textContent('header .lienRetour')),'« Dossier client » s’ouvre, avec retour à l’express');
  await p.tap('header .lienRetour');await p.waitForSelector('#expressNote');
  await p.screenshot({path:SORTIE+'/releve_express.png',fullPage:true});

  /* la visite complète reste accessible, et l'accueil classique inchangé */
  await p.tap('#expressComplet');await p.waitForSelector('.progres');
  chk(await p.locator('.progres button').count()===7,'« Ouvrir la visite complète » : les 7 étapes habituelles');
  /* l'interrupteur de l'accueil */
  await p.tap('header .lienRetour');await p.waitForSelector('#visiteExpress');
  await p.evaluate(()=>{document.querySelector('#reglagesPatron').open=true});
  chk(/Afficher les outils de dessin/.test(await p.textContent('#outilsDessinBascule')),'accueil › réglages : « Afficher les outils de dessin (avancé) » (éteint d’office)');
  await p.tap('#outilsDessinBascule');await p.waitForSelector('#visiteExpress');
  chk(await p.evaluate(()=>localStorage.getItem('releve:outilsDessin'))==='1','l’interrupteur allume les outils de dessin (réversible)');
  await p.evaluate(()=>{document.querySelector('#reglagesPatron').open=true});
  await p.tap('#outilsDessinBascule');await p.waitForSelector('#visiteExpress');
  chk(await p.evaluate(()=>localStorage.getItem('releve:outilsDessin'))==='0','et les éteint de nouveau');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
