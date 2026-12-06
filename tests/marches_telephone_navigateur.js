/* Vérification dans Chromium, à la largeur d'un iPhone : à l'onglet Marchés,
   l'entreprise et le marché restent côte à côte, les factures passent dessous
   sur toute la largeur. Le volet d'une facture et l'aperçu de son mail (« Viser
   et envoyer au client ») s'y lisent sans écraser le texte mot par mot, et la
   page ne déborde plus sur le côté (elle faisait 477 points de large pour un
   écran de 390). Achats et honoraires suivent la même mise en page. Sur
   ordinateur, les trois colonnes ne changent pas. Données fictives. */
require('fs').mkdirSync(require('os').tmpdir()+'/cp-tests',{recursive:true});
const {chromium,devices}=require('playwright-core');const fs=require('fs');const path=require('path');
const R=require('path').resolve(__dirname,'..'), NM=__dirname+'/node_modules';
const F=(id,montant,numero,date,lien)=>({id,montant,numero,date,...(lien?{lien}:{})});
const DATA={chantiers:[{id:'c1',nom:'Maison Fictive',client:'Client Fictif',emailClient:'client.fictif.adresse.longue@example.com',
    adresse:'Commune fictive',statut:'travaux',map:{},budgetClientTTC:180000,tva:20,docs:{},honorairesMontant:5000}],
  commandes:[{id:'k1',chantierId:'c1',fournisseur:'Négoce Fictif',designation:'Carrelage',montant:2500,statut:'commande',
    factures:[F('kf1',1200,'N-1','2026-11-02','https://drive.google.com/file/d/kf1/view')]}],prospects:[],
  artisans:[{id:'a1',nom:'SARL Terrassement Fictive',email:'terrassement@example.fr',lienRib:'https://drive.google.com/file/d/rib1/view'},
    {id:'a2',nom:'SASU Gros Œuvre Fictive',email:'gros.oeuvre.fictive.adresse@example.com',lienRib:'https://drive.google.com/file/d/rib2/view'}],
  marches:[{id:'m1',chantierId:'c1',lot:'TERRASSEMENT',artisanId:'a1',montantHT:7083,tva:20,statut:'signe',dateSignature:'2025-12-17',
      factures:[F('f1',1697.79,'61250','2026-11-11','https://drive.google.com/file/d/f1/view')]},
    {id:'m2',chantierId:'c1',lot:'GROS ŒUVRE',artisanId:'a2',montantHT:33373,tva:20,statut:'signe',dateSignature:'2025-12-15',
      factures:[F('f2',7356,'1042','2026-10-23','https://drive.google.com/file/d/f2/view'),F('f3',16813,'FA01057','2026-12-04','https://drive.google.com/file/d/f3/view')]}]};
const FAUX_SUPA=`window.supabase={createClient:()=>{const q={select:()=>q,eq:()=>q,single:()=>Promise.resolve({data:{data:${JSON.stringify(DATA)}},error:null}),
 update:()=>q,upsert:()=>Promise.resolve({error:null})};return {auth:{getSession:()=>Promise.resolve({data:{session:{user:{email:'cp@x.fr'}}}}),
 onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:()=>Promise.resolve({})},from:()=>q,
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},storage:{from:()=>({})}}}};`;
let ko=0;const chk=(c,m)=>{console.log((c?'OK  ':'KO  ')+m);if(!c)ko++};
async function ouvrir(b,options,bureau){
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
  await p.goto('http://app.local/index.html');await p.waitForSelector('text=TABLEAU DE BORD',{timeout:30000});
  if(bureau){await p.mouse.move(4,450);await p.waitForTimeout(300)}
  await p.click('nav.bot >> text=CHANTIERS');await p.waitForTimeout(300);
  await p.click('text=Maison Fictive');await p.click('button.tab:has-text("MARCHÉS")');
  await p.waitForSelector('text=SARL Terrassement Fictive');
  return {ctx,p,erreurs};
}
/* la place des trois cellules de la ligne d'un lot */
const cellules=(p,nom)=>p.evaluate(n=>{
  const tr=[...document.querySelectorAll('table.tab-lots tr')].find(x=>x.textContent.includes(n));
  const T=tr.closest('table').getBoundingClientRect();
  return {table:T.width,td:[...tr.children].map(td=>{const r=td.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width}})};
},nom);
const deborde=p=>p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
(async()=>{
  const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});
  /* 1. sur un iPhone */
  {
    const {ctx,p,erreurs}=await ouvrir(b,{...devices['iPhone 13']});
    const c=await cellules(p,'SASU Gros Œuvre Fictive');
    chk(Math.abs(c.td[0].y-c.td[1].y)<2&&c.td[1].x>c.td[0].x,'l’entreprise et le marché restent côte à côte');
    chk(c.td[2].y>c.td[0].y+20&&c.td[2].w>c.table-10,'les factures passent dessous, sur toute la largeur');
    chk(await p.isHidden('table.tab-lots thead'),'l’en-tête des trois colonnes ne s’affiche plus');
    chk(await p.evaluate(()=>getComputedStyle(document.querySelector('table.tab-lots td.col-fac'),'::before').content)==='"Factures"',
      'les factures gardent leur intitulé');
    /* le volet de la facture FA01057, puis l'aperçu du mail au client */
    await p.click('button[title="Voir le justificatif"] >> nth=2');
    await p.click('button:has-text("Viser et envoyer au client")');
    await p.waitForSelector('text=EN COPIE');
    chk(await deborde(p)<=0,'l’aperçu du mail ouvert, la page ne déborde pas sur le côté');
    const objet=await p.locator('input.in').evaluateAll(L=>{const i=L.find(x=>/^Facture visée/.test(x.value));return i?i.getBoundingClientRect().width:0});
    chk(objet>280,'l’objet du mail a la largeur de l’écran ('+Math.round(objet)+' points)');
    const message=await p.locator('textarea.in').evaluateAll(L=>{const t=L.find(x=>/^Bonjour/.test(x.value));return t?t.getBoundingClientRect().width:0});
    chk(message>280,'le message aussi ('+Math.round(message)+' points)');
    if(process.env.CAPTURE_TEL)await p.screenshot({path:process.env.CAPTURE_TEL,fullPage:true});
    /* achats de matériaux et honoraires : même mise en page */
    const k=await cellules(p,'Négoce Fictif');
    chk(Math.abs(k.td[0].y-k.td[1].y)<2&&k.td[2].w>k.table-10,'achats de matériaux : même mise en page');
    chk(await p.locator('table.tab-lots').count()===3,'marchés, achats et honoraires');
    chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | '):''));
    await ctx.close();
  }
  /* 2. sur ordinateur : rien ne change */
  {
    const {ctx,p,erreurs}=await ouvrir(b,{viewport:{width:1280,height:900}},true);
    const c=await cellules(p,'SASU Gros Œuvre Fictive');
    chk(c.td.length===3&&Math.abs(c.td[0].y-c.td[2].y)<2&&c.td[2].x>c.td[1].x&&c.td[2].w<c.table/2,'sur ordinateur, les trois colonnes côte à côte');
    chk(await p.isVisible('table.tab-lots thead'),'avec leur en-tête');
    chk(!erreurs.length,'aucune erreur dans la page'+(erreurs.length?' : '+erreurs.join(' | '):''));
    await ctx.close();
  }
  await b.close();
  console.log(ko?('\n'+ko+' echec(s)'):'\nTout est bon.');
  process.exitCode=ko?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
