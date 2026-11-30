/* Dessiner l'étage sur le rez-de-chaussée (dessin rapide, croquis) — Chromium au format iPhone, vrais gestes tactiles, plan FICTIF :
   le rez-de-chaussée reste visible sous l'étage avec sa vraie forme et ses angles (en bleu) ;
   un mur d'étage tracé à main levée près d'un mur du rez-de-chaussée s'y accroche ;
   la pièce dit si tous ses angles sont droits. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {fauxSupabase}=require('./releve_faux_supabase');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
const SOURIS=!!process.env.SOURIS;
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
const PHOTO=path.join(__dirname,'fixtures','portrait.jpg');
const {scan}=require('./releve_scan_fictif');
const BIBLIO=`window.__etat=window.__etat||{};${fauxSupabase.toString()};window.supabase={createClient:()=>fauxSupabase(window.__etat)};`;
const attendre=async(p,f,ms=10000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f))return true;await p.waitForTimeout(100)}return false};

let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext(SOURIS?{serviceWorkers:'block',viewport:{width:1280,height:900},deviceScaleFactor:1}:{serviceWorkers:'block',viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});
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

  /* --- outillage : un tracé du doigt, en mètres du plan, converti en pixels de l'écran à l'instant du tracé --- */
  let g=4242;const alea=()=>{g=(g*1103515245+12345)&0x7fffffff;return g/0x7fffffff-0.5};
  const versEcran=async pts=>p.evaluate(pts=>{document.querySelector('.cadreZoomDessin').scrollIntoView({block:'center'});const svg=document.querySelector('svg.apercuDessin'),m=svg.getScreenCTM();return pts.map(([x,y])=>{const q=svg.createSVGPoint();q.x=x;q.y=y;const r=q.matrixTransform(m);return [r.x,r.y]})},pts);
  const toucher=SOURIS?async(type,pts)=>{const [x,y]=pts[0]||[0,0];if(type==='touchStart'){await p.mouse.move(x,y);await p.mouse.down()}else if(type==='touchMove')await p.mouse.move(x,y);else await p.mouse.up()}
    :async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],i)=>({x,y,id:i+1,radiusX:2,radiusY:2,force:0.5}))});
  const tracer=async(contour,{bruit=0.03,ferme=true,pas=0.06}={})=>{   // contour en mètres : parcouru à pas de 6 cm, tremblant
    const P=ferme?contour.concat([contour[0]]):contour,mes=[];
    for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<L;s+=pas){const t=s/L;mes.push([a[0]+(b[0]-a[0])*t+alea()*2*bruit,a[1]+(b[1]-a[1])*t+alea()*2*bruit])}}
    if(ferme)mes.push([P[0][0]+0.12,P[0][1]+0.1]);else mes.push(P[P.length-1]);
    const E=await versEcran(mes);
    await toucher('touchStart',[E[0]]);for(let i=1;i<E.length;i++)await toucher('touchMove',[E[i]]);await toucher('touchEnd',[]);
    await p.waitForTimeout(250);};
  const etat=()=>p.evaluate(()=>{const L=Object.values(window.__etat.lignes||{});return L[0]?L[0].donnees.valeurs.dessin:null});
  const attendreDessin=async f=>attendre(p,f,8000);
  const aire=poly=>Math.abs(poly.reduce((t,q,i)=>{const n=poly[(i+1)%poly.length];return t+q[0]*n[1]-n[0]*q[1]},0))/2;

  await p.tap('#croquisDessin');
  await p.waitForSelector('.cadreZoomDessin.modeCroquis');
  if(process.env.TEST_SANS_TOUCH_ACTION)await p.addStyleTag({content:'*,*::before,*::after{touch-action:auto!important}'});   // contre-épreuve : sans la protection, le test doit échouer
  chk(await p.locator('#barreCroquis').count()===1&&await p.getAttribute('#croquisDessin','aria-pressed')==='true','« ✏️ Croquis » : le mode est actif, la barre d’outils apparaît');
  chk(await p.evaluate(()=>getComputedStyle(document.querySelector('.cadreZoomDessin')).touchAction)==='none','pendant le dessin : touch-action: none sur le cadre (pas de défilement ni de zoom du navigateur)');
  /* le rez-de-chaussée : une pièce en L, tracée à main levée */
  await tracer([[1,1],[7,1],[7,3],[4,3],[4,6],[1,6]]);
  await p.waitForSelector('[data-piece-forme]');
  if(await p.locator('#echellePlusTard').count())await p.tap('#echellePlusTard');
  const dessinSync=async cond=>{let d=null;for(let i=0;i<60;i++){d=await etat();if(d&&cond(d))return d;await p.waitForTimeout(150)}return d};
  const d1=await dessinSync(d=>d.pieces.length===1);
  const L0=d1.pieces[0].poly;
  chk(L0.length===6,'la pièce en L tracée à main levée a 6 murs');
  chk(await p.locator('svg.apercuDessin path[stroke="#2B9348"]').count()===6,'la pièce choisie montre un carré vert dans chacun de ses angles droits (6)');

  /* un étage de plus : le rez-de-chaussée reste visible dessous, en vraie forme */
  await p.tap('#ajouterEtage');
  await p.waitForFunction(()=>document.querySelector('[data-etage="1"].on'));
  const calque=await p.evaluate(()=>{const g=[...document.querySelectorAll('svg.apercuDessin polygon')].filter(e=>e.getAttribute('stroke')==='#1F6FEB');return {formes:g.length,points:g[0]&&g[0].getAttribute('points').trim().split(/\s+/).length,coins:[...document.querySelectorAll('svg.apercuDessin circle')].filter(e=>e.getAttribute('fill')==='#1F6FEB').length,epaisseur:g[0]&&parseFloat(g[0].getAttribute('stroke-width'))}});
  chk(calque.formes===1&&calque.points===6,'étage 1 : le rez-de-chaussée est dessiné dessous avec sa vraie forme en L (6 sommets), pas un rectangle ('+JSON.stringify(calque)+')');
  chk(calque.coins===6&&calque.epaisseur>=0.09,'ses 6 angles sont marqués par un point bleu et son trait est bien visible ('+calque.epaisseur+' m)');

  /* on trace l'étage décalé de ~12 cm et de travers : il s'accroche aux murs du rez-de-chaussée */
  if(!(await p.getAttribute('#croquisDessin','aria-pressed')==='true'))await p.tap('#croquisDessin');
  await tracer([[1.12,1.1],[7.1,1.12],[7.08,3.1],[4.1,3.08],[4.12,6.1],[1.1,6.08]],{bruit:0.04});
  const d2=await dessinSync(d=>d.pieces.length===2);
  const P1=d2.pieces[1].poly, bornes=poly=>[Math.min(...poly.map(q=>q[0])),Math.min(...poly.map(q=>q[1])),Math.max(...poly.map(q=>q[0])),Math.max(...poly.map(q=>q[1]))].map(v=>Math.round(v*100)/100);
  chk(d2.pieces.length===2&&d2.pieces[1].etage===1,'la pièce de l’étage est créée à l’étage 1');
  chk(JSON.stringify(bornes(P1))===JSON.stringify(bornes(L0)),'ses murs se sont accrochés à ceux du rez-de-chaussée : '+JSON.stringify(bornes(P1))+' = '+JSON.stringify(bornes(L0)));
  chk(P1.length===6&&P1.every((a,i)=>{const b=P1[(i+1)%6];return Math.abs(a[0]-b[0])<1e-9||Math.abs(a[1]-b[1])<1e-9}),'et tous ses murs sont d’équerre (horizontaux ou verticaux)');
  const msg=await p.textContent('#infoCroquis');
  chk(/tous les angles sont droits/.test(msg)&&/Les murs du rez-de-chaussée vous guident/.test(msg),'le message dit « tous les angles sont droits » et « Les murs du rez-de-chaussée vous guident » ('+msg.slice(0,90)+')');
  await p.screenshot({path:SORTIE+'/releve_etage_calque.png'});
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
