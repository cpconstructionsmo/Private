/* Copie annotée : un texte tapé mais pas « Placé » n'est jamais perdu en quittant l'écran. Chromium bureau, souris, plan FICTIF. */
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


  const elems=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});const a=L[0]&&L[0].donnees.valeurs.annotations;return a&&a.elements||[]});
  await p.click('#dessinRapide');await p.waitForSelector('#ajouterPieceDessin');
  await p.click('#ajouterPieceDessin');await p.waitForSelector('.apercuDessin [data-piece-dessin]');
  await p.click('#avantApresDessin');
  await p.waitForFunction(()=>{const c=document.querySelector('#toileAnnot');return c&&c.width>0});
  const bo=await p.locator('#toileAnnot').boundingBox();
  await p.click('[data-outil="texte"]');
  await p.mouse.click(bo.x+bo.width*.4,bo.y+bo.height*.4);
  await p.waitForSelector('textarea[name="texteAnnot"]');
  await p.fill('textarea[name="texteAnnot"]','Démolir ce mur');
  /* on quitte SANS « Placer » : le texte tapé ne doit pas se perdre */
  await p.click('#terminerAnnot');
  await p.waitForSelector('#croquisDessin,#ajouterPieceDessin');
  let e=[];for(let i=0;i<40;i++){e=await elems();if(e.length)break;await p.waitForTimeout(150)}
  chk(e.length===1&&e[0].type==='texte'&&e[0].t==='Démolir ce mur','un texte tapé mais pas « Placé » est placé d’office en quittant : '+JSON.stringify(e.map(x=>x.t)));
  await p.click('#avantApresDessin');await p.waitForFunction(()=>{const c=document.querySelector('#toileAnnot');return c&&c.width>0});
  chk(/1 texte/.test(await p.textContent('#compteAnnot')),'et il est toujours là à la réouverture');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
