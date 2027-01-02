/* Vérification dans Chromium de l'onglet FINANCES recentré sur les factures
   émises par CP Constructions : les six rubriques, « Encaissée aujourd'hui »
   enregistré, une facture de rétrocession ajoutée, une opération au journal,
   le solde saisi qui fait le prévisionnel, la reprise d'un tableau DAF
   (classeur fictif), et sur iPhone une page qui ne déborde pas sur le côté ;
   sur iPhone encore, les factures d'avant la création de la société mises à
   part, un apport d'affaires noté au journal, une recette à classer et une
   facture aussi notée au journal, rapprochée ; dans Trésorerie, un fichier
   de corrections préparées importé après aperçu et le relevé de la banque
   avec son écart. Données toutes fictives. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium,devices}=require('playwright-core');const fs=require('fs');const path=require('path');
const {charger}=require('./harness');
const R=path.resolve(__dirname,'..'), NM=__dirname+'/node_modules', OUT=require('os').tmpdir()+'/cp-tests/';
const M=charger(['zipEcrire']);
const AUJ=new Date().toISOString().slice(0,10);
const DATA={chantiers:[{id:'c1',nom:'Maison Fictive',client:'Client Fictif',statut:'travaux',map:{},tva:20,docs:{},honorairesMontant:8000,
    honoFactures:[{id:'h1',montant:800,date:'2026-11-02',numero:'F-2026-0101'},{id:'h2',montant:800,date:'2026-12-01',numero:'F-2026-0102',payeeLe:'2026-12-12'}],
    jalons:[{id:'j1',label:'Ouverture de chantier (DROC)',prevue:'2027-03-01',duree:1},{id:'j2',label:'Réception des travaux',prevue:'2027-09-15',duree:1}]}],
  artisans:[{id:'a1',nom:'SARL Électro Fictive'}],commandes:[],prospects:[],
  marches:[{id:'m1',chantierId:'c1',lot:'ÉLECTRICITÉ',artisanId:'a1',montantHT:20000,retroPct:5,statut:'signe',
    factures:[{id:'af1',montant:6000,date:'2026-12-10'}],facture:6000}]};
/* un second jeu : une facture d'avant la société (08/01/2026), des lignes du journal reprises d'un classeur */
const DATA2={chantiers:[{id:'c2',nom:'Maison Témoin - Bourg Témoin',client:'M. Témoin',statut:'travaux',map:{},tva:20,docs:{},honorairesMontant:9000,
    honoFactures:[{id:'x0',montant:500,date:'2025-10-06',numero:'F-01',libelle:'Acompte'},{id:'x1',montant:916.67,date:'2026-05-19',numero:'F-32'}]}],
  artisans:[],commandes:[],prospects:[],marches:[],
  daf:{operations:[
    {id:'o1',src:'daf:o1',date:'2026-02-16',type:'recette',categorie:"Apport d'affaires - Artisan / Entreprise",tiers:'Assureur Démo',projet:'Bourg Témoin',ht:200,tva:20,payeLe:'2026-02-16'},
    {id:'o2',src:'daf:o2',date:'2026-07-13',type:'recette',categorie:'',tiers:'Fournisseur Démo',projet:'Autre Bourg',ht:410.5,tva:20,payeLe:'2026-07-13'},
    {id:'o3',src:'daf:o3',date:'2026-01-21',type:'recette',categorie:'Honoraires MOE - Phase PRO/DCE',tiers:'M. Témoin',projet:'Bourg Témoin',ht:916.67,tva:20,payeLe:'2026-01-26'}]}};
const fauxSupa=data=>`window.__sauve=[];window.supabase={createClient:()=>{const q={select:()=>q,eq:()=>q,single:()=>Promise.resolve({data:{data:${JSON.stringify(data)}},error:null}),
 update:p=>{window.__sauve.push(p);const u={eq:()=>u,select:()=>Promise.resolve({data:[{updated_at:p.updated_at}],error:null})};return u},
 upsert:p=>{window.__sauve.push(p);return {select:()=>Promise.resolve({data:[{updated_at:p.updated_at}],error:null})}}};return {auth:{getSession:()=>Promise.resolve({data:{session:{user:{email:'cp@x.fr'}}}}),
 onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>Promise.resolve({})},from:()=>q,
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},storage:{from:()=>({})}}}};`;
/* un tableau DAF fictif, aux mêmes titres de colonnes que le vrai */
const enc=new TextEncoder();
const cell=(ref,v)=>typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+v+'</t></is></c>';
const feuille=L=>'<?xml version="1.0"?><worksheet><sheetData>'+L.map(([r,cs])=>'<row r="'+r+'">'+cs.map(([c,v])=>cell(c+r,v)).join('')+'</row>').join('')+'</sheetData></worksheet>';
const ser=iso=>{const[y,m,d]=iso.split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000};
const FEUILLES=[
  {nom:'Journal des Opérations',L:[[4,[['A','ID'],['B','Date'],['C','Client / Fournisseur'],['E','Type'],['F','Catégorie'],['G','Description'],['H','Montant HT'],['I','Taux TVA'],
    ['M','Statut paiement'],['N','Date encaissement / décaissement réel']]],
    [5,[['A',1],['B',ser('2027-01-05')],['C','Papeterie fictive'],['E','Dépense'],['F','Fournitures de bureau'],['H',50],['I',0.2],['M','Payé'],['N',ser('2027-01-05')]]],
    [6,[['A',2],['B',ser('2026-12-01')],['C','Client Fictif'],['E','Recette'],['F','Honoraires MOE - Phase DET'],['G','F-2026-0102 phase DET'],['H',800],['I',0.2],['M','Payé'],['N',ser('2026-12-12')]]]]},
  {nom:'Frais & IK',L:[[4,[['A','Libellé'],['B','Catégorie'],['C','Périodicité'],['D','Jour prélèvement'],['E','Montant unitaire'],['F','Nb / an']]],
    [5,[['A','Logiciel fictif'],['B','Logiciel'],['C','Mensuelle'],['D',3],['E',40],['F',12]]],[6,[['A','TOTAL FRAIS FIXES ANNUELS']]]]},
  {nom:'Échéancier Fiscal',L:[[5,[['A','Date limite'],['B','Obligation'],['C','Formulaire'],['E','Montant'],['F','Statut']]],
    [6,[['A',ser('2027-12-15')],['B','Cotisation CFE'],['C','Avis en ligne'],['E',300],['F','À faire']]]]}];
const XLSX=Buffer.from(M.zipEcrire([
  {nom:'[Content_Types].xml',data:enc.encode('<?xml version="1.0"?><Types/>')},
  {nom:'xl/workbook.xml',data:enc.encode('<?xml version="1.0"?><workbook><sheets>'+FEUILLES.map((f,i)=>'<sheet name="'+f.nom.replace(/&/g,'&amp;')+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>')},
  ...FEUILLES.map((f,i)=>({nom:'xl/worksheets/sheet'+(i+1)+'.xml',data:enc.encode(feuille(f.L))}))],{utf8:true}));
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
async function ouvrir(b,options,bureau,data){
  const FAUX_SUPA=fauxSupa(data||DATA);
  const ctx=await b.newContext(options);
  await ctx.route('**/*',r=>{const u=r.request().url();
    if(/react\.production/.test(u))return r.fulfill({path:NM+'/react/umd/react.production.min.js',contentType:'text/javascript'});
    if(/react-dom\.production/.test(u))return r.fulfill({path:NM+'/react-dom/umd/react-dom.production.min.js',contentType:'text/javascript'});
    if(/babel\.min\.js/.test(u))return r.fulfill({path:NM+'/@babel/standalone/babel.min.js',contentType:'text/javascript'});
    if(/supabase-js/.test(u))return r.fulfill({body:FAUX_SUPA,contentType:'text/javascript'});
    if(/pdf\.min\.js/.test(u))return r.fulfill({body:'',contentType:'text/javascript'});
    const m=u.match(/^http:\/\/app\.local\/(.*?)(\?.*)?$/);
    if(m){const f=path.join(R,decodeURIComponent(m[1]||'index.html'));if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f});return r.fulfill({status:404,body:''})}
    return r.fulfill({status:204,body:''});});
  const p=await ctx.newPage();const erreurs=[];p.on('pageerror',e=>erreurs.push(String(e)));
  p.on('dialog',d=>d.accept());
  await p.goto('http://app.local/index.html');await p.waitForSelector('text=TABLEAU DE BORD',{timeout:30000});
  if(bureau){await p.mouse.move(4,450);await p.waitForTimeout(300)}
  await p.click('nav.bot >> text=FINANCES');await p.waitForSelector('text=FACTURES ÉMISES');
  return {ctx,p,erreurs};
}
const dernier=async p=>{await p.waitForTimeout(900);return p.evaluate(()=>{const s=window.__sauve[window.__sauve.length-1];return s&&s.data})};
const onglet=async(p,l)=>{await p.click('main [role=tab]:text-is("'+l+'")');await p.waitForTimeout(250)};
const deborde=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
(async()=>{
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  /* 1. sur ordinateur */
  {
    const {ctx,p,erreurs}=await ouvrir(b,{viewport:{width:1280,height:900}},true);
    const t=await p.textContent('main');
    chk(['Factures émises','Prévisionnel','Trésorerie','Journal','Frais fixes','Échéances fiscales'].every(l=>t.includes(l)),'les six rubriques');
    chk(!/Budget client|Total engagé|Coût de l’ouvrage/.test(t),'plus de chiffres de chantier (budget, engagé, coût de l’ouvrage) dans l’onglet');
    chk(/Rétrocessions/.test(t)&&/exigibles dès maintenant/.test(t),'rétrocessions : dues, facturées, exigibles (l’entreprise a déjà facturé)');
    await p.screenshot({path:OUT+'finances_factures.png',fullPage:true});
    /* encaisser la facture en attente */
    await p.click('main button:text-is("Encaissée aujourd’hui")');await p.waitForTimeout(400);
    let d=await dernier(p);
    chk(d&&d.chantiers[0].honoFactures.find(f=>f.id==='h1').payeeLe===AUJ,'« Encaissée aujourd’hui » : enregistré avec la date du jour');
    /* une facture de rétrocession, proposée à l'exigible */
    await p.click('main button:text-is("+ Rétrocession")');
    chk(await p.inputValue('main .card >> input[type=number][step="0.01"] >> nth=0')==='300','rétrocession : montant proposé = l’exigible (5 % de 6 000)');
    await p.fill('main .card >> text=N° DE FACTURE >> xpath=.. >> input','R-2027-01');
    await p.click('main button:text-is("Enregistrer la facture")');await p.waitForTimeout(400);
    d=await dernier(p);
    chk(d&&d.marches[0].retroFactures&&d.marches[0].retroFactures[0].numero==='R-2027-01'&&d.marches[0].retroFacture===300,'facture de rétrocession enregistrée sur le lot');
    /* le solde fait le prévisionnel */
    await onglet(p,'Prévisionnel');
    chk(/solde à saisir|à saisir/.test(await p.textContent('main')),'prévisionnel sans solde : « à saisir »');
    await onglet(p,'Trésorerie');
    await p.fill('main >> text=SOLDE DU COMPTE (€) >> xpath=.. >> input','15000');
    await p.fill('main >> text=AU (DÉBUT DE JOURNÉE) >> xpath=.. >> input',AUJ.slice(0,8)+'01');
    await p.waitForTimeout(400);
    d=await dernier(p);
    chk(d&&d.daf&&d.daf.soldeOuverture===15000,'solde du compte enregistré dans les données de trésorerie');
    await onglet(p,'Prévisionnel');
    const tp=await p.textContent('main');
    chk(!/solde à saisir/.test(tp)&&/Solde fin/.test(tp)&&(await p.locator('main tr.fin-mois').count())===12,'prévisionnel : 12 mois avec le solde de fin de mois');
    await p.locator('main tr.fin-mois').nth(1).click();await p.waitForTimeout(200);
    await p.screenshot({path:OUT+'finances_previsionnel.png',fullPage:true});
    /* une opération au journal */
    await onglet(p,'Journal');
    await p.click('main button:text-is("+ Opération")');
    await p.selectOption('main >> text=CATÉGORIE >> xpath=.. >> select','Fournitures de bureau');
    await p.fill('main >> text=MONTANT HT (€) >> xpath=.. >> input','100');
    chk(/120,00/.test(await p.textContent('main')),'journal : TTC calculé (100 HT à 20 %)');
    await p.click('main button:text-is("Enregistrer")');await p.waitForTimeout(400);
    d=await dernier(p);
    chk(d&&d.daf.operations.length===1&&d.daf.operations[0].categorie==='Fournitures de bureau'&&d.daf.operations[0].ht===100,'opération enregistrée au journal');
    /* reprendre un tableau DAF */
    await onglet(p,'Trésorerie');
    await p.setInputFiles('main >> text=Déposer le tableau DAF (.xlsx) >> xpath=ancestor::*[.//input[@type="file"]][1] >> input[type=file]',
      {name:'daf_fictif.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:XLSX});
    await p.waitForSelector('main button:text-is("Importer")',{timeout:10000});
    const ti=await p.textContent('main');
    chk(/Journal des Opérations/.test(ti)&&/Recettes déjà saisies comme factures/.test(ti)&&/F-2026-0102/.test(ti),'aperçu de l’import : feuilles lues, la recette d’honoraires rapprochée de sa facture');
    await p.screenshot({path:OUT+'finances_import.png',fullPage:true});
    await p.click('main button:text-is("Importer")');await p.waitForTimeout(400);
    d=await dernier(p);
    chk(d&&d.daf.operations.length===2&&d.daf.fraisFixes.length===1&&d.daf.echeances.length===1&&d.daf.soldeOuverture===15000&&d.daf.importeLe===AUJ,
      'importé : 1 opération de plus (la recette rapprochée n’y va pas), frais fixe, échéance ; le solde saisi reste');
    chk(/Importé : 1 opération/.test(await p.textContent('main')),'le bilan de l’import est dit');
    await onglet(p,'Frais fixes');
    chk(/Logiciel fictif|480,00/.test(await p.textContent('main'))||(await p.locator('main input[value="Logiciel fictif"]').count())===1,'frais fixes : celui du tableau DAF');
    await onglet(p,'Échéances fiscales');
    chk((await p.locator('main input[value="Cotisation CFE"]').count())===1,'échéances fiscales : celle du tableau DAF');
    chk(!erreurs.length,'aucune erreur JavaScript '+erreurs.join(' | '));
    await ctx.close();
  }
  /* 2. sur un iPhone */
  {
    const {ctx,p,erreurs}=await ouvrir(b,{...devices['iPhone 13']});
    const large=async()=>p.evaluate(()=>{const W=document.documentElement.clientWidth;return [...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>W+1&&!e.closest('[style*="overflow"]')}).slice(0,6).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)+' '+e.textContent.slice(0,40))});
    if(await deborde(p)>1)console.log(await large());
    chk(await deborde(p)<=1,'factures émises : la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone.png',fullPage:true});
    for(const l of ['Prévisionnel','Trésorerie','Journal','Frais fixes','Échéances fiscales']){
      await onglet(p,l);if(await deborde(p)>1)console.log(await large());chk(await deborde(p)<=1,'« '+l+' » : la page ne déborde pas sur le côté');
    }
    await onglet(p,'Prévisionnel');await p.screenshot({path:OUT+'finances_iphone_prev.png',fullPage:true});
    chk(!erreurs.length,'aucune erreur JavaScript (iPhone) '+erreurs.join(' | '));
    await ctx.close();
  }
  /* 3. sur un iPhone : la société créée le 08/01/2026, les factures notées au journal */
  {
    const {ctx,p,erreurs}=await ouvrir(b,{...devices['iPhone 13']},false,DATA2);
    const t=await p.textContent('main');
    chk(/1 facture d’avant la création de CP Constructions/.test(t)&&/Recette du journal sans catégorie \(1\)/.test(t)&&/Aussi au journal \(1\)/.test(t),
      'factures d’avant la société à part, recette à classer, facture aussi au journal');
    chk(await deborde(p)<=1,'la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone_journal.png',fullPage:true});
    await p.click('main .fin-facture:has-text("n° F-32") >> button:text-is("C’est elle")');
    let d=await dernier(p);
    chk(d&&d.chantiers[0].honoFactures.find(f=>f.id==='x1').payeeLe==='2026-01-26'&&!d.daf.operations.some(o=>o.id==='o3')&&d.daf.rapprochees.includes('daf:o3'),
      '« C’est elle » : la facture encaissée à la date de sa recette, la ligne retirée du journal');
    await p.click('main button:text-is("Apport d’affaires")');
    d=await dernier(p);
    chk(d&&d.daf.operations.find(o=>o.id==='o2').categorie==="Apport d'affaires - Artisan / Entreprise",'recette sans catégorie classée en apport d’affaires');
    await p.selectOption('main select[aria-label="Année"]','2026');
    await p.click('main button:text-is("Encaissées")');await p.waitForTimeout(250);
    const te=await p.textContent('main');
    chk(/Apport d’affaires — Bourg Témoin/.test(te)&&/Apport d’affaires — Autre Bourg/.test(te)&&/noté au journal/.test(te),'encaissées en 2026 : les apports d’affaires notés au journal');
    chk(await deborde(p)<=1,'encaissées : la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone_apports.png',fullPage:true});
    chk(!erreurs.length,'aucune erreur JavaScript (iPhone, journal) '+erreurs.join(' | '));
    await ctx.close();
  }
  /* 4. sur un iPhone : corrections préparées et relevé de la banque */
  {
    const D3={...DATA2,daf:{...DATA2.daf,soldeOuverture:100,soldeLe:'2026-01-01'}};
    const {ctx,p,erreurs}=await ouvrir(b,{...devices['iPhone 13']},false,D3);
    await onglet(p,'Trésorerie');
    const fichier={format:'cp-daf-corrections',version:1,id:'demo-navigateur',titre:'Relevé fictif',changements:[
      {id:'a',type:'classer',cherche:{src:'daf:o2'},categorie:"Apport d'affaires - Artisan / Entreprise"},
      {id:'b',type:'ajout',op:{date:'2026-12-28',type:'depense',categorie:'Logiciel - Bureautique',tiers:'Éditeur Démo',description:'Abonnement à préciser, avec un libellé assez long pour passer à la ligne sur un téléphone',ht:10,tva:20,payeLe:'2026-12-28'}},
      {id:'c',type:'releve',date:'2027-01-01',solde:2000,note:'Solde du compte au soir du 31/12.'}]};
    await p.setInputFiles('main >> text=Déposer le fichier de corrections (.json) >> xpath=ancestor::*[.//input[@type="file"]][1] >> input[type=file]',
      {name:'corrections.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fichier))});
    await p.waitForSelector('main button:has-text("Appliquer 3 corrections")');
    chk(await deborde(p)<=1,'aperçu des corrections : la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone_corrections.png',fullPage:true});
    await p.click('main button:has-text("Appliquer 3 corrections")');
    const d=await dernier(p);
    chk(d&&d.daf.operations.find(o=>o.id==='o2').categorie==="Apport d'affaires - Artisan / Entreprise"&&d.daf.operations.some(o=>o.src==='corr:demo-navigateur:b')
      &&d.daf.releves.length===1&&d.daf.releves[0].solde===2000,'appliqué : classée, ajoutée, relevé noté');
    const t=await p.textContent('main');
    chk(/3 corrections appliquées/.test(t)&&/01\/01\/2027 · 2\s?000,00\s?€ — écart de/.test(t),'l’écart du relevé s’affiche');
    chk(await deborde(p)<=1,'relevé : la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone_releve.png',fullPage:true});
    chk(!erreurs.length,'aucune erreur JavaScript (iPhone, corrections) '+erreurs.join(' | '));
    await ctx.close();
  }
  /* 5. sur un iPhone : règlement groupé, prévisionnel « En retard », recette d'honoraires rattachée */
  {
    const D5={chantiers:[{id:'c5',nom:'Maison Démo',client:'M. Démo',adresse:'Bourg Démo',statut:'travaux',map:{},tva:20,docs:{contrat_moe:{fait:true,date:'2026-02-01'}},honorairesMontant:6000,
        honoFactures:[{id:'y1',montant:1000,date:'2026-04-02',numero:'F-2026-0201',tva:20},{id:'y2',montant:500,date:'2026-04-20',numero:'F-2026-0202',tva:20}],
        jalons:[{id:'j1',label:'Obtention du permis de construire',prevue:'2026-10-10'}]}],
      artisans:[],commandes:[],prospects:[],marches:[],
      daf:{soldeOuverture:1000,soldeLe:'2026-01-08',operations:[
        {id:'g1',src:'daf:g1',date:'2026-05-05',type:'recette',categorie:'Honoraires MOE - Phase DET',tiers:'M. Démo',projet:'Bourg Démo',ht:1500,tva:20,payeLe:'2026-05-06'},
        {id:'r1',src:'daf:r1',date:'2026-09-10',type:'recette',categorie:'Honoraires MOE - Phase PRO/DCE',tiers:'M. Démo',projet:'Bourg Démo',ht:1250,tva:20,payeLe:'2026-09-15',description:'F-2026-0250 - Phase PRO'},
        {id:'x1',src:'daf:x1',date:'2026-10-20',type:'depense',categorie:'Fournitures de bureau',tiers:'Papeterie Démo',ht:100,tva:20,payeLe:'',echeanceLe:'2026-10-31'}]}};
    const {ctx,p,erreurs}=await ouvrir(b,{...devices['iPhone 13']},false,D5);
    let t=await p.textContent('main');
    chk(/Aussi au journal \(2\)/.test(t)&&/en un seul virement/.test(t),'règlement groupé : « Aussi au journal (2) », la carte du virement');
    await p.screenshot({path:OUT+'finances_iphone_groupe.png',fullPage:true});
    await p.click('main .fin-facture:has-text("n° F-2026-0201") >> button:text-is("Ce sont elles")');
    let d=await dernier(p);
    chk(d&&d.chantiers[0].honoFactures.every(f=>f.payeeLe==='2026-05-06')&&!d.daf.operations.some(o=>o.id==='g1'),'« Ce sont elles » : les deux factures encaissées, la ligne retirée du journal');
    await onglet(p,'Prévisionnel');
    t=await p.textContent('main');
    chk(/En retard \(\d+\)/.test(t)&&/Comment le lire/.test(t)&&/Recettes d’honoraires au journal seulement \(1\)/.test(t),'prévisionnel : la ligne « En retard », l’aide, la recette à rattacher');
    await p.click('main tr.fin-retard');await p.waitForTimeout(200);
    chk(/Des dates déjà passées/.test(await p.textContent('main')),'« En retard » dépliée : ce qu’il faut faire, ligne par ligne');
    chk(await deborde(p)<=1,'prévisionnel : la page ne déborde pas sur le côté');
    await p.screenshot({path:OUT+'finances_iphone_prev_retard.png',fullPage:true});
    await p.click('main button:text-is("Les voir et les rattacher")');
    await p.click('main button:text-is("Rattacher 1 recette")');
    d=await dernier(p);
    chk(d&&d.chantiers[0].honoFactures.some(f=>f.depuisJournal==='daf:r1'&&f.numero==='F-2026-0250'&&f.payeeLe==='2026-09-15')&&!d.daf.operations.some(o=>o.id==='r1'),
      'rattachée : la recette devient une facture du chantier, encaissée, et quitte le journal');
    chk(!erreurs.length,'aucune erreur JavaScript (iPhone, prévisionnel) '+erreurs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');process.exitCode=ko?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
