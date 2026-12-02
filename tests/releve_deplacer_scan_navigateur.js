/* Relevé de visite — déplacer un scan où l'on veut (✥ Déplacer un scan) et le tourner d'un quart de tour, dans le moteur de relevé (Chromium, scans FICTIFS au format RoomPlan). */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const {mat,mur,scan}=require('./releve_scan_fictif');
const R=path.resolve(__dirname,'..'), SORTIE=require('os').tmpdir()+'/cp-tests';
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};

/* le second scan : une pièce de 3,00 × 2,50 m, dans son propre repère */
const scan2={walls:[mur('N1',1,0,21.5,20,3),mur('N2',1,0,21.5,22.5,3),mur('N3',0,1,20,21.25,2.5),mur('N4',0,1,23,21.25,2.5)],
  doors:[],windows:[],openings:[],floors:[{identifier:'S2',transform:mat(1,0,21.5,0,21.25),dimensions:[3,2.5,0]}]};

let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext({viewport:{width:900,height:900},deviceScaleFactor:1,hasTouch:true});
  await ctx.route('**/*',r=>{const u=r.request().url();const m=u.match(/^https:\/\/app\.local\/([^?#]*)/);
    if(m){const f=path.join(R,decodeURIComponent(m[1]));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,body:''})}
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));
  await p.goto('https://app.local/releve/moteur/index.html');
  await p.setInputFiles('#fichier',{name:'piece1.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(scan([])))});
  await p.waitForFunction(()=>window.__releve.donnees()&&window.__releve.donnees().pieces.length===1);

  /* sans second scan, « Relier » explique quoi faire */
  await p.click('#btnRelier');
  chk(/Ajoutez d'abord le scan d'une autre pièce/.test(await p.textContent('#msg')),'un seul scan : « Relier » dit d’ajouter d’abord un scan');

  await p.setInputFiles('#fichierScan',{name:'piece2.json',mimeType:'',buffer:Buffer.from(JSON.stringify(scan2))});
  await p.waitForFunction(()=>window.__releve.donnees().pieces.length===2);
  const D=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__releve.donnees())));
  const bx=pc=>({x0:Math.min(...pc.pointsScan.map(q=>q[0])),x1:Math.max(...pc.pointsScan.map(q=>q[0])),y0:Math.min(...pc.pointsScan.map(q=>q[1])),y1:Math.max(...pc.pointsScan.map(q=>q[1]))});
  /* la liaison démarre d'elle-même après « ＋ Scan » : on la quitte, on veut déplacer */
  await p.click('#btnAnnulerLiaison');
  let d0=await D();const A0=bx(d0.pieces[0]),B0=bx(d0.pieces[1]);
  chk(await p.locator('#btnDeplacerScan').count()===1,'un bouton « ✥ Déplacer un scan » est proposé');
  await p.click('#btnDeplacerScan');
  chk(await p.isVisible('#barreDeplace')&&/Glissez une pièce scannée/.test(await p.textContent('#barreDeplace')),'la barre explique : « Glissez une pièce scannée où vous voulez »');
  const px=async(x,y)=>p.evaluate(([x,y])=>{const s=window.__releve.planVersPx([x,y]),r=document.getElementById('plan').getBoundingClientRect();return [r.left+s[0],r.top+s[1]]},[x,y]);
  const [cx,cy]=await px((B0.x0+B0.x1)/2,(B0.y0+B0.y1)/2);
  /* glisser la 2e pièce d'environ 80 px vers le bas */
  await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx,cy+40,{steps:6});await p.mouse.move(cx,cy+80,{steps:6});
  await p.waitForTimeout(200);
  const [fx,fy]=await px(...await p.evaluate(()=>{const P=window.__releve.donnees().pieces[1].points,xs=P.map(q=>q[0]),ys=P.map(q=>q[1]);return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]}));
  chk(Math.abs(fx-cx)<4&&Math.abs((fy-cy)-80)<4,'pendant le glissé, la pièce reste sous le doigt (écart : '+(fx-cx).toFixed(1)+' ; '+(fy-cy-80).toFixed(1)+' px)');
  await p.mouse.up();
  await p.waitForTimeout(400);
  let d1=await D();const A1=bx(d1.pieces[0]),B1=bx(d1.pieces[1]);
  chk(B1.y0>B0.y0+0.3&&Math.abs((B1.x1-B1.x0)-(B0.x1-B0.x0))<1e-6&&Math.abs((B1.y1-B1.y0)-(B0.y1-B0.y0))<1e-6,'la 2e pièce a bougé dans le plan sans changer de taille');
  chk(JSON.stringify(A1)===JSON.stringify(A0),'la 1re pièce (autre scan) ne bouge pas');
  chk(/Scan déplacé/.test(await p.textContent('#msg')),'le message dit « Scan déplacé »');
  /* annuler (↶) ramène la pièce */
  await p.click('#btnUndo,#annuler,[title*="Annuler"]').catch(()=>{});
  /* un quart de tour */
  const w0=B1.x1-B1.x0,h0=B1.y1-B1.y0;
  await p.click('#btnScanD');await p.waitForTimeout(300);
  const B2=bx((await D()).pieces[1]);
  chk(Math.abs((B2.x1-B2.x0)-h0)<1e-6&&Math.abs((B2.y1-B2.y0)-w0)<1e-6,'« ⟳ 90° » : la pièce tourne d’un quart de tour ('+w0.toFixed(2)+' × '+h0.toFixed(2)+' → '+(B2.x1-B2.x0).toFixed(2)+' × '+(B2.y1-B2.y0).toFixed(2)+')');
  await p.screenshot({path:SORTIE+'/releve_deplacer_scan.png'});
  await p.click('#btnFinDeplace');
  chk(!(await p.isVisible('#barreDeplace')),'« Terminé » ferme la barre');
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,300):''));
  await b.close();console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
