/* Annexe en option (garage indépendant) — dans le suivi, sur la fiche d'un
   prospect : « + Annexe », ses cotes, les corps d'état repris de la maison
   (même bordereau), une ligne qui prend sa quantité dans les cotes, le
   montant qui suit, l'enregistrement, puis la lecture des options.
   (Bâti sur tva_poste_navigateur.js.) Chromium, faux Supabase, prospect,
   bordereau et prix FICTIFS. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium}=require('playwright-core');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..'), NM=__dirname+'/node_modules', SORTIE=require('os').tmpdir()+'/cp-tests';
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};

const BORD={id:'b1',nom:'101 GROS ŒUVRE (fictif)',corps:'Gros œuvre',articles:[
  {id:'a1',code:'GO_SEM',libelle:'Semelle filante (fictif)',unite:'ML',pu:100},{id:'a2',code:'GO_MUR',libelle:'Mur agglos de 20 (fictif)',unite:'M²',pu:50}]};
const DATA={chantiers:[],artisans:[],commandes:[],marches:[],bordereaux:[BORD],prospects:[
  {id:'pA',nom:'Maison Fictif - Alençon',categorie:'renovation',civilite:'Mme',client:'Anne Fictif',telClient:'06 12 34 56 78',
   statut:'demande',demandeLe:'2026-11-01',margePct:12,tva:20,decouverte:{},
   postes:[{id:'po1',libelle:'GROS ŒUVRE',montant:0,retroPct:5,retroPctApplique:5,quantitatif:{bordereauId:'b1',nom:BORD.nom,lignes:[]}},
     {id:'po2',libelle:'PLOMBERIE / SANITAIRE',montant:5000}]}]};
const VISITES=[];

const FAUX=`window.__ecrits=[];window.supabase={createClient:()=>{
 const repondre=st=>{const op=st.ops.find(o=>o[0]==='update'||o[0]==='upsert');
  if(st.table==='app_data'&&op){window.__ecrits.push(op[1][0].data);return {data:[{updated_at:op[1][0].updated_at}],error:null}}
  if(st.table==='app_data')return {data:{data:${JSON.stringify(DATA)},updated_at:'2026-11-18T08:00:00Z'},error:null};
  if(st.table==='releve_visites')return {data:[],error:null};
  return {data:[],error:null}};
 const from=table=>{const st={table,ops:[]};const q={};
  ['select','eq','order','limit','insert','update','upsert','single','maybeSingle','in','gte','lte','neq'].forEach(k=>{q[k]=(...a)=>{st.ops.push([k,a]);return q}});
  q.then=(ok,ko)=>Promise.resolve(repondre(st)).then(ok,ko);return q};
 return {auth:{getSession:()=>Promise.resolve({data:{session:{user:{email:'cp@x.fr'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>Promise.resolve({})},
  from,channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},
  storage:{from:()=>({createSignedUrl:()=>Promise.resolve({data:null,error:{message:'absent'}})})},functions:{invoke:()=>Promise.resolve({error:null})}}}};`;

let b;
(async()=>{
  b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  const ctx=await b.newContext({viewport:{width:1440,height:900}});
  await ctx.route('**/*',r=>{const u=r.request().url();
    if(/react\.production/.test(u))return r.fulfill({path:NM+'/react/umd/react.production.min.js',contentType:'text/javascript'});
    if(/react-dom\.production/.test(u))return r.fulfill({path:NM+'/react-dom/umd/react-dom.production.min.js',contentType:'text/javascript'});
    if(/babel\.min\.js/.test(u))return r.fulfill({path:NM+'/@babel/standalone/babel.min.js',contentType:'text/javascript'});
    if(/supabase-js/.test(u))return r.fulfill({body:FAUX,contentType:'text/javascript'});
    if(/pdf\.min\.js/.test(u))return r.fulfill({body:'',contentType:'text/javascript'});
    const m=u.match(/^https:\/\/app\.local\/([^?#]*)/);
    if(m){const f=path.join(R,decodeURIComponent(m[1]||'index.html'));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,body:''})}
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto('https://app.local/index.html',{timeout:60000});await p.waitForSelector('text=TABLEAU DE BORD',{timeout:30000});
  await p.mouse.move(4,450);await p.waitForTimeout(300);await p.click('nav.bot >> text=PROSPECTS');
  await p.click('button:has-text("Rénovation (1)")');
  await p.click('text=Maison Fictif - Alençon');
  await p.waitForSelector('text=3. VOTRE CHIFFRAGE');
  await p.locator('.card').filter({hasText:'3. VOTRE CHIFFRAGE'}).locator('button:has-text("Modifier")').first().click();
  await p.click('button:has-text("+ Annexe (garage…)")');
  await p.waitForSelector('.annexe-option');
  chk(await p.isVisible('text=COTES DE L’ANNEXE'),'« + Annexe » ouvre les cotes de l’annexe');
  await p.fill('input[aria-label="Longueur, sens du faîtage (m) de l’annexe"]','6');
  await p.fill('input[aria-label="Largeur, côté pignons (m) de l’annexe"]','3.5');
  const gr=(await p.textContent('.annexe-grandeurs')).replace(/[\s\u202f\u00a0]+/g,' ');
  chk(/Emprise au sol, hors tout \(m²\) ?21/.test(gr)&&/pente comprise \(m²\) ?33,03/.test(gr),'les quantités s’affichent : emprise 21 m², toiture 33,03 m²');
  await p.click('button:has-text("Reprendre des corps d’état de la maison")');
  chk(await p.isChecked('input[aria-label="Reprendre le corps d’état GROS ŒUVRE"]')&&!(await p.isChecked('input[aria-label="Reprendre le corps d’état PLOMBERIE / SANITAIRE"]')),
    'aperçu : gros œuvre coché, plomberie non');
  await p.click('button:has-text("Ajouter 1 corps d’état")');
  await p.waitForSelector('.annexe-option .annexe-cotes');
  const ann=p.locator('.annexe-option');
  await ann.locator('button:has-text("Saisir les quantités")').first().click().catch(()=>{});
  const rangee=ann.locator('tr').filter({hasText:'Mur agglos de 20 (fictif)'}).first();
  await rangee.locator('button[title="Modifier cette ligne"]').click();
  await ann.locator('button:has-text("Prendre cette quantité")').click();
  await p.waitForSelector('.annexe-option .regle-annexe');
  chk(await ann.locator('.regle-annexe').count()===1,'la ligne des murs suit les cotes (📏)');
  const tot=(await p.textContent('.annexe-total')).replace(/[\s\u202f\u00a0]+/g,' ');
  chk(/2 4\d\d € HT/.test(tot),'le total de l’annexe suit la surface des murs ('+tot+')');
  await p.fill('input[aria-label="Longueur, sens du faîtage (m) de l’annexe"]','8');
  const tot2=(await p.textContent('.annexe-total')).replace(/[\s\u202f\u00a0]+/g,' ');
  chk(tot2!==tot,'8 m de long : le total change ('+tot2+')');
  await p.screenshot({path:SORTIE+'/option_annexe_edition.png',fullPage:false});
  await p.click('button:has-text("Enregistrer")');
  await p.waitForFunction(()=>window.__ecrits.length>0);
  const ecrit=await p.evaluate(()=>window.__ecrits.at(-1));
  const pp=ecrit.prospects.find(x=>x.id==='pA'), o=(pp.optionsChiffrage||[])[0];
  chk(o&&Array.isArray(o.corps)&&o.corps.length===1&&+o.annexe.L===8,'l’annexe est enregistrée, avec ses cotes et son corps d’état');
  const mur=o&&o.corps[0].quantitatif.lignes.find(l=>l.code==='GO_MUR');
  chk(mur&&mur.regleAnnexe&&mur.regleAnnexe.grandeur==='murs'&&mur.qt>0&&o.montant===o.corps[0].montant,'la règle et la quantité sont enregistrées, le montant de l’option est celui de ses corps');
  await p.waitForSelector('.options-lecture');
  const lec=(await p.textContent('.options-lecture')).replace(/[\s\u202f\u00a0]+/g,' ');
  chk(/GARAGE INDÉPENDANT — 8,00 × 3,50 m, 28 m² au sol · en option/.test(lec)&&/GROS ŒUVRE/.test(lec),'la fiche lit l’option, ses cotes et ses corps ('+lec.slice(0,160)+')');
  await p.screenshot({path:SORTIE+'/option_annexe_lecture.png'});
  chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | ').slice(0,400):''));
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(async e=>{console.error('KO  '+e.stack);process.exitCode=1;if(b)await b.close().catch(()=>{})});
