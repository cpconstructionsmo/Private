/* « ▬ Cloison » : un mur seul posé en deux clics (symbole « cloison »), épaisseur réglable ; « ✖ Abandonner ce tracé » en Mur par mur. Chromium bureau, souris, plan FICTIF. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
const SOURIS=true;
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
const PHOTO=path.join(__dirname,'fixtures','portrait.jpg');
const {scan}=require('./releve_scan_fictif');
const BIBLIO=`window.__etat=window.__etat||{};${fauxSupabase.toString()};window.supabase={createClient:()=>fauxSupabase(window.__etat)};`;
const attendre=async(p,f,ms=10000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f))return true;await p.waitForTimeout(100)}return false};

let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext(SOURIS?{serviceWorkers:'block',viewport:{width:1280,height:900},deviceScaleFactor:1}:{serviceWorkers:'block',viewport:{width:1280,height:900},deviceScaleFactor:1});
  await ctx.route('**/*',async r=>{const u=r.request().url();
    if(/supabase-js/.test(u))return r.fulfill({body:BIBLIO,contentType:'text/javascript'});
    const m=u.match(/^https:\/\/app\.local\/([^?#]*)/);
    if(m){let f=path.join(R,decodeURIComponent(m[1]));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f,contentType:/\.js$/.test(f)?'text/javascript':/\.html$/.test(f)?'text/html':undefined});
      return r.fulfill({status:404,body:''})}
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=61000/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Alençon'}])});
    if(/geo\.api\.gouv\.fr\/communes\?codePostal=53100/.test(u))return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify([{nom:'Mayenne'},{nom:'Aron'},{nom:'Moulay'}])});
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();if(SOURIS)p.tap=(s,o)=>p.click(s,o);p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto('https://app.local/releve/');
  await p.waitForSelector('#nouvelleVisite');
  const cdp=await ctx.newCDPSession(p);
  const [c1]=await Promise.all([p.waitForEvent('filechooser'),p.tap('#nouvelleVisite')]);await c1.setFiles(PHOTO);
  await p.waitForSelector('img.garde[src^="blob:"]');
  await p.tap('.progres button[aria-label^="Étape 5 "]');
  await p.tap('#dessinRapide');
  await p.waitForSelector('#croquisDessin');
  const etat=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs.dessin:null});
  const dessinSync=async cond=>{let d=null;for(let i=0;i<60;i++){d=await etat();if(d&&cond(d))return d;await p.waitForTimeout(150)}return d};
  /* mètres du plan → pixels de l'écran, à l'instant du clic (la page peut avoir défilé ou s'être redessinée) */
  const px=async([x,y])=>p.evaluate(([x,y])=>{const svg=document.querySelector('svg.apercuDessin'),m=svg.getScreenCTM(),q=svg.createSVGPoint();q.x=x;q.y=y;const r=q.matrixTransform(m);return [r.x,r.y]},[x,y]);
  const cliquer=async pt=>{const [x,y]=await px(pt);await p.mouse.move(x,y,{steps:3});await p.mouse.click(x,y)};
  const survol=async pt=>{const [x,y]=await px(pt);await p.mouse.move(x,y,{steps:3});await p.waitForTimeout(80)};
  await p.click('#croquisDessin');
  await p.waitForSelector('.cadreZoomDessin.modeCroquis');
  /* Mur par mur : un tracé commencé s'abandonne d'un bouton */
  await cliquer([1,1]);await cliquer([4,1]);
  await p.waitForFunction(()=>!document.getElementById('abandonnerMurs').disabled);
  chk(await p.locator('#abandonnerMurs').count()===1,'« ✖ Abandonner ce tracé » est proposé dès que des points sont posés');
  await p.click('#abandonnerMurs');
  await p.waitForFunction(()=>document.getElementById('abandonnerMurs').disabled);
  chk(!((await etat())||{pieces:[]}).pieces.length,'aucune pièce n’a été créée');
  /* la cloison */
  await p.click('#outilCroquis-cloison');
  chk(/Cloison : cliquez le point de départ/.test(await p.textContent('#aideCroquis')),'l’outil Cloison explique le geste (départ, arrivée, Terminé)');
  await cliquer([1,1]);
  await p.waitForSelector('#departCloison');
  await survol([4.2,1.3]);
  chk(await p.locator('#traitCloison').count()===1,'après le 1er clic, un trait orange suit la souris');
  await cliquer([4.2,1.3]);
  const d1=await dessinSync(d=>(d.symboles||[]).length===1);
  const c=d1&&d1.symboles&&d1.symboles[0];
  chk(c&&c.type==='cloison'&&c.rot===0&&Math.abs(c.l-3.2)<0.06&&c.w===0.1&&Math.abs(c.y-1)<0.01,'deux clics : une cloison horizontale (la pente est redressée) de 3,2 m, 10 cm d’épaisseur, au milieu : '+JSON.stringify(c));
  await cliquer([6,1]);await cliquer([6.05,4]);
  const d2=await dessinSync(d=>(d.symboles||[]).length===2);
  const v=d2&&d2.symboles&&d2.symboles[1];
  chk(v&&v.rot===90&&Math.abs(v.l-3)<0.06,'une autre, verticale (quart de tour) de 3 m');
  /* annuler un départ avec Échap */
  await cliquer([8,1]);await p.waitForSelector('#departCloison');await p.keyboard.press('Escape');
  await p.waitForFunction(()=>!document.getElementById('departCloison'));
  chk(((await etat()).symboles||[]).length===2,'Échap abandonne un départ sans rien poser');
  await cliquer([8,1]);await cliquer([8.1,1.1]);
  await p.waitForSelector('#infoCroquis');
  chk(/trop courte/.test(await p.textContent('#infoCroquis'))&&((await etat()).symboles||[]).length===2,'une cloison de moins de 30 cm est refusée, avec le pourquoi');
  /* terminé, puis l'épaisseur */
  await p.keyboard.press('Escape');
  await p.click('#finCroquis');
  chk(await p.locator('#croquisDessin').getAttribute('aria-pressed')==='false','« ✓ Terminé » arrête le tracé');
  await p.click('#ajouterPieceDessin');await p.waitForSelector('[data-symbole="'+c.id+'"]');
  const [sx,sy]=await px([c.x,c.y]);
  await p.mouse.click(sx,sy);
  await p.waitForSelector('#epaisseurCloison');
  await p.click('#epaisseurCloison [data-epaisseur="0.2"]');
  const d3=await dessinSync(d=>d.symboles&&d.symboles.some(s=>s.w===0.2));
  chk(!!(d3&&d3.symboles.some(s=>s.w===0.2&&s.type==='cloison')),'l’épaisseur se choisit (20 cm), gardée avec la visite');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
