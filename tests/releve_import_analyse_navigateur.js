/* Relevé de visite — l'import d'une analyse « cp-releve » (bouton de l'étape Pièces et photos), dans Chromium au format iPhone, faux Supabase, fichier FICTIF :
   un fichier refusé dit pourquoi ; un bon fichier complète le client (cases vides), ajoute les pièces et les notes de visite ; le réimporter ne double rien. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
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
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto('https://app.local/releve/');
  await p.waitForSelector('#nouvelleVisite');
  const [c1]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#nouvelleVisite')]);await c1.setFiles(PHOTO);
  await p.waitForSelector('img.garde[src^="blob:"]');
  await p.tap('#suivant');
  await p.fill('input[name="client.nom"]','DEJA');
  await p.tap('.progres button[aria-label="Étape 4 : Pièces et photos"]');
  await p.waitForSelector('#importerAnalyse');
  const ANALYSE={format:'cp-releve',version:1,titre:'Fictif Anne – Ville',notes:'Contexte :\n- Client : Mme Anne Fictif, 3 rue Imaginaire, 61000 Alençon.\n\nPoints de vigilance :\n- Vérifier le linteau.\n\nQuestions à poser :\n- Quel budget ?',
    postes:[{poste:'carrelage',pieces:[{nom:'CH_1',l:4,w:3},{nom:'DGT',l:2.5,w:1.5}],quantite:null,note:'Partout.'}]};
  const envoyer=async(contenu)=>{const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#importerAnalyse')]);await fc.setFiles({name:'analyse.json',mimeType:'application/json',buffer:Buffer.from(contenu)})};
  await envoyer('{"format":"autre"}');
  await p.waitForFunction(()=>/Ce n’est pas une analyse/.test(document.getElementById('raccourcisIA').textContent));
  chk(true,'un fichier d’un autre format est refusé, avec la raison');
  await envoyer(JSON.stringify(ANALYSE));
  await p.waitForSelector('text=Analyse importée.');
  const ok=await attendre(p,()=>{const L=Object.values(window.__etat.lignes||{});const v=L[0]&&L[0].donnees;return v&&v.valeurs['client.ville']==='Alençon'&&/QUESTIONS À POSER/.test(v.valeurs.notes||'')});
  chk(ok,'analyse rangée dans la visite et partie sur le serveur');
  const d=await p.evaluate(()=>Object.values(window.__etat.lignes)[0].donnees);
  chk(d.valeurs['client.nom']==='DEJA'&&d.valeurs['client.prenom']==='Anne','le nom déjà saisi reste, le prénom vide est complété');
  chk(Object.values(d.pieces).some(x=>x.nom==='Chambre 1'&&/carrelage/.test(x.note))&&Object.values(d.pieces).some(x=>x.nom==='Dégagement'),'pièces créées avec leur note');
  const noms=await p.evaluate(()=>[...document.querySelectorAll('input')].map(i=>i.value));
  chk(noms.includes('Chambre 1')&&noms.includes('Dégagement'),'les pièces s’affichent dans l’étape');
  await envoyer(JSON.stringify(ANALYSE));
  await p.waitForSelector('text=Analyse importée.');
  await p.waitForTimeout(800);
  const d2=await p.evaluate(()=>Object.values(window.__etat.lignes)[0].donnees);
  chk(Object.values(d2.pieces).length===Object.values(d.pieces).length&&d2.valeurs.notes.split('ANALYSE IMPORTÉE (cp-releve)').length===2,'réimporter ne double ni les pièces ni le bloc de notes');
  await p.screenshot({path:SORTIE+'/releve_import_analyse.png',fullPage:true});

  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
