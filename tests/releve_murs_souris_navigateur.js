/* « 📐 Mur par mur » à la souris (dessin rapide, croquis) — Chromium de bureau, vraie souris, plan FICTIF :
   des clics sur les angles, des murs droits et d'équerre (jamais à main levée), fermeture sur le 1er point,
   Retour arrière, Entrée, et l'accrochage aux murs du rez-de-chaussée pour l'étage. */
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
  chk(await p.getAttribute('#outilCroquis-murs','aria-pressed')==='true','à la souris, l’outil de départ est « 📐 Mur par mur » (pas la main levée)');
  chk(/Cliquez chaque angle/.test(await p.textContent('#aideCroquis')),'l’aide dit : « Cliquez chaque angle de la pièce »');
  /* un rectangle : 4 clics un peu de travers, un 5e sur le point de départ */
  await cliquer([2.03,1.97]);
  await survol([8.1,2.2]);
  const bande=await p.evaluate(()=>{const b=document.querySelector('#bandeMur'),t=document.querySelector('#etiqMur');return {v:b.getAttribute('visibility'),y1:b.getAttribute('y1'),y2:b.getAttribute('y2'),txt:t.textContent}});
  chk(bande.v==='visible'&&bande.y1===bande.y2&&/équerre/.test(bande.txt),'au survol : un fil élastique droit, calé à l’horizontale, avec sa longueur et « équerre » ('+bande.txt+')');
  await cliquer([8.1,2.2]);
  await cliquer([7.9,6.1]);
  await survol([2.2,6.0]);
  chk(await p.locator('#equerreMur').getAttribute('visibility')==='visible','le carré d’angle droit apparaît au 3e angle');
  await cliquer([2.2,6.0]);
  chk(await p.locator('#fermerMurs').isEnabled(),'« ✓ Fermer la pièce » est proposé (4 angles posés)');
  chk(await p.locator('svg.apercuDessin [data-mur-depart]').count()===1,'le point de départ est en vert');
  await cliquer([2.1,2.1]);   // sur le point de départ
  await p.waitForSelector('[data-piece-forme]');
  const d1=await dessinSync(d=>d.pieces.length===1);
  const P=d1.pieces[0].poly, droit=poly=>poly.every((a,i)=>{const b=poly[(i+1)%poly.length];return Math.abs(a[0]-b[0])<1e-9||Math.abs(a[1]-b[1])<1e-9});
  chk(P.length===4&&droit(P),'cliquer le point vert ferme la pièce : 4 murs, tous exactement horizontaux ou verticaux ('+JSON.stringify(P)+')');
  if(await p.locator('#echellePlusTard').count())await p.click('#echellePlusTard');
  /* Retour arrière retire le dernier point, Entrée ferme */
  await p.click('#outilCroquis-murs');
  await cliquer([10,1]);await cliquer([14,1]);await cliquer([14,5]);
  chk(await p.evaluate(()=>(document.querySelectorAll('svg.apercuDessin circle[data-mur-depart]').length))===1,'trois angles posés pour une 2e pièce');
  await p.keyboard.press('Backspace');
  await p.waitForTimeout(150);
  chk((await p.locator('#fermerMurs').isDisabled()),'Retour arrière retire le dernier point (il n’en reste que 2 : fermer est grisé)');
  await cliquer([14,5]);await cliquer([10,5]);
  await p.keyboard.press('Enter');
  const d2=await dessinSync(d=>d.pieces.length===2);
  chk(d2.pieces.length===2&&d2.pieces[1].poly.length===4&&droit(d2.pieces[1].poly),'Entrée ferme la pièce : 2e pièce à 4 murs droits');
  chk(/tous les angles sont droits/.test(await p.textContent('#infoCroquis')),'le message dit « tous les angles sont droits »');
  /* double-clic */
  await cliquer([16,1]);await cliquer([19,1]);await cliquer([19,4]);
  const [dx,dy]=await px([16,4]);await p.mouse.move(dx,dy);await p.mouse.dblclick(dx,dy);
  const d3=await dessinSync(d=>d.pieces.length>=3);
  chk(d3.pieces.length===3,'un double-clic ferme aussi la pièce (le dernier clic est un angle)');
  /* l'étage : les murs du rez-de-chaussée accrochent les points */
  await p.click('#ajouterEtage');await p.waitForFunction(()=>document.querySelector('[data-etage="1"].on'));
  if(await p.getAttribute('#croquisDessin','aria-pressed')!=='true')await p.click('#croquisDessin');
  if(await p.getAttribute('#outilCroquis-murs','aria-pressed')!=='true')await p.click('#outilCroquis-murs');
  await cliquer([2.12,2.06]);await cliquer([8.07,2.03]);await cliquer([8.05,6.08]);await cliquer([2.14,6.04]);await cliquer([2.1,2.1]);
  const d4=await dessinSync(d=>d.pieces.some(q=>q.etage===1));
  const E=(d4.pieces.find(q=>q.etage===1)||{poly:[]}).poly, b4=poly=>[Math.min(...poly.map(q=>q[0])),Math.min(...poly.map(q=>q[1])),Math.max(...poly.map(q=>q[0])),Math.max(...poly.map(q=>q[1]))].map(v=>Math.round(v*100)/100);
  chk(JSON.stringify(b4(E))===JSON.stringify(b4(P)),'à l’étage, les clics se calent sur les murs du rez-de-chaussée : '+JSON.stringify(b4(E))+' = '+JSON.stringify(b4(P)));
  await p.screenshot({path:SORTIE+'/releve_murs_souris.png'});
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
