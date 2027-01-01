/* Trésorerie : relevés de la banque (le solde repart du dernier relevé,
   l'écart dit ce qui manque au journal avant lui) et corrections préparées
   (fichier .json « cp-daf-corrections » remis à l'utilisateur, importé par
   lui après aperçu : rien ne change avant « Appliquer », une saisie déjà
   faite n'est jamais remplacée). Année affichée d'office : celle de la
   dernière activité. Données toutes fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
let REPONSE_CONFIRM=()=>true;
const M=charger(['EMPTY','dafDe','majDaf','soldeAu','ecartReleve','ancragesSolde','fluxReels','opTTC','opTVA','opSens','anneeActivite','retirerOpJournal','rapprocherFactureJournal',
  'lireCorrectionsDaf','analyserCorrectionsDaf','appliquerCorrectionsDaf','Tresorerie','FacturesEmises','EcheancesFiscales','tresorerieMois'],
  {confirm:m=>REPONSE_CONFIRM(m)});
const texte=el=>norm(texteInst(el));
const attendre=()=>new Promise(r=>setTimeout(r,5));

const op=(id,x)=>({id,src:'daf:'+id,type:'depense',tva:20,tiers:'',projet:'',description:'',...x});
const OPS=[
  {id:'o0',src:'daf:o0',date:'2026-01-10',type:'interne',categorie:'Apport en capital social',tiers:'Capital',ht:500,tva:0,payeLe:'2026-01-12'},
  {id:'o1',src:'daf:o1',date:'2026-03-02',type:'recette',categorie:'Honoraires MOE - Phase DET',tiers:'M. Témoin',projet:'Bourg Témoin',ht:1000,tva:20,payeLe:'2026-03-10'},
  {id:'o2',src:'daf:o2',date:'2026-06-15',type:'recette',categorie:'',tiers:'Fournisseur Démo',projet:'Autre Bourg',ht:300,tva:20,payeLe:'2026-06-15'},
  op('o3',{date:'2026-12-10',categorie:'Fournitures de bureau',tiers:'Papeterie Démo',ht:40,payeLe:''}),
  op('o4',{date:'2026-12-20',categorie:'Petit matériel et outillage',tiers:'Quincaillerie Démo',ht:150,payeLe:''}),
  op('o5',{date:'2026-12-01',categorie:'Frais bancaires fixes',tiers:'Banque Démo',ht:7.5,tva:0,payeLe:'2026-12-02'})];
const ECH=[{id:'e1',date:'2026-12-24',obligation:'Acompte de TVA n° 2',formulaire:'3514',periode:'2d semestre 2026',montant:0,statut:'a_faire',regleLe:'',notes:''},
  {id:'e2',date:'2026-07-24',obligation:'Acompte de TVA n° 1',formulaire:'3514',periode:'1er semestre 2026',montant:0,statut:'a_faire',regleLe:''}];
const base=extra=>M.majDaf({...M.EMPTY,chantiers:[],marches:[],commandes:[],artisans:[]},
  {operations:OPS,echeances:ECH,soldeOuverture:500,soldeLe:'2026-01-01',...(extra||{})});

(async()=>{
/* 1. relevés de la banque */
{
  const d0=base();
  /* 500 + 500 (capital) + 1200 + 360 − 7,50 = 2 552,50 : le capital compte deux fois ici, exprès */
  chk(M.soldeAu(d0,'2027-01-01',true)===2552.5,'sans relevé : ouverture + flux');
  const d1=M.majDaf(d0,{releves:[{id:'r1',date:'2027-01-01',solde:1600}]});
  chk(M.soldeAu(d1,'2027-01-01',true)===1600&&M.soldeAu(d1,'2026-12-31',true)===2552.5,
    'le solde repart du relevé ; avant lui, l’historique ne change pas');
  const e=M.ecartReleve(d1,{date:'2027-01-01',solde:1600},true);
  chk(e&&e.calcule===2552.5&&e.ecart===-952.5&&e.depuis.ouverture,'l’écart du relevé : banque − journal, depuis l’ouverture');
  const d2=M.majDaf(d1,{operations:[...OPS,op('o6',{date:'2027-01-05',categorie:'Divers',ht:100,tva:0,payeLe:'2027-01-05'})]});
  chk(M.soldeAu(d2,'2027-01-10',true)===1500,'après le relevé, les flux suivants s’y ajoutent');
  const d3=M.majDaf(d1,{releves:[{id:'r0',date:'2026-07-01',solde:2560},{id:'r1',date:'2027-01-01',solde:1600}]});
  const e3=M.ecartReleve(d3,{date:'2027-01-01',solde:1600},true);
  chk(M.ecartReleve(d3,{date:'2026-07-01',solde:2560},true).ecart===0&&e3.depuis.id==='r0'&&e3.calcule===2552.5,
    'plusieurs relevés : chacun comparé au précédent');
  chk(M.soldeAu(M.majDaf(d0,{soldeOuverture:'',soldeLe:'',releves:[{id:'r',date:'2026-06-01',solde:100}]}),'2026-06-30',true)===460,
    'sans ouverture, le relevé suffit (le 15/06, +360)');
  chk(M.ecartReleve(M.majDaf(d0,{soldeOuverture:'',soldeLe:''}),{date:'2026-06-01',solde:100},true)===null,'rien d’avant : pas d’écart');
  chk(M.tresorerieMois(d1,2026)[11].solde===2552.5&&M.tresorerieMois(d1,2027)[0].solde===1600,'mois par mois : 2026 intact, 2027 repart du relevé');

  /* à l'écran */
  let cur=d0;let tr;
  const rendre=()=>React.createElement(M.Tresorerie,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  const bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))))[0];
  chk(/Relevés de la banque/.test(texte(tr.root))&&bouton(/^Noter le relevé$/).props.disabled,'Trésorerie : la carte des relevés, bouton inactif tant que rien n’est saisi');
  chk(/\b2026\b/.test(texte(tr.root.findAll(n=>n.type==='span'&&n.props.className==='b sm')[0]||tr.root)),'mois par mois : l’année de la dernière activité (2026)');
  const dates=tr.root.findAll(n=>n.type==='input'&&n.props.type==='date');
  const dRel=dates[dates.length-1];
  /* la date d'abord, le solde, puis la date corrigée et le clic aussitôt :
     le relevé prend la date affichée (champ écrit à chaque frappe) */
  TR.act(()=>dRel.props.onChange({target:{value:'2026-12-31'}}));
  const nums=tr.root.findAll(n=>n.type==='input'&&n.props.type==='number');
  TR.act(()=>nums[nums.length-1].props.onChange({target:{value:'1600'}}));
  TR.act(()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='date').find(n=>n.props.value==='2026-12-31').props.onChange({target:{value:'2027-01-01'}}));
  TR.act(()=>bouton(/^Noter le relevé$/).props.onClick());
  chk(M.dafDe(cur).releves.length===1&&M.dafDe(cur).releves[0].solde===1600&&M.dafDe(cur).releves[0].date==='2027-01-01','relevé noté');
  chk(/écart de [-−]\s?952,50\s?€ \(le journal donnait plus : 2\s?552,50\s?€\)/.test(texte(tr.root)),'l’écart s’affiche sur le relevé');
  let q='';REPONSE_CONFIRM=m=>{q=m;return false};
  TR.act(()=>bouton(/^Retirer$/).props.onClick());
  chk(/Retirer le relevé du 01\/01\/2027/.test(q)&&M.dafDe(cur).releves.length===1,'retrait confirmé d’abord (refusé : rien ne bouge)');
  REPONSE_CONFIRM=()=>true;
  TR.act(()=>bouton(/^Retirer$/).props.onClick());
  chk(!M.dafDe(cur).releves.length,'retrait accepté');
  TR.act(()=>tr.unmount());
}

/* 2. corrections préparées : lecture */
{
  chk(M.lireCorrectionsDaf('pas du json').erreur&&M.lireCorrectionsDaf('{"format":"autre"}').erreur
    &&M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,changements:[{type:'releve'}]})).erreur
    &&/identifiant/.test(M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,changements:[{type:'releve'}]})).erreur)
    &&M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:2,id:'x',changements:[{type:'releve'}]})).erreur
    &&M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,id:'x',changements:[{type:'effacer'}]})).erreur
    &&M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,id:'x',changements:[{id:'a',type:'releve'},{id:'a',type:'releve'}]})).erreur,
    'fichier refusé : pas du JSON, autre format, sans identifiant, autre version, type inconnu, identifiants en double');
}
const FICHIER={format:'cp-daf-corrections',version:1,id:'demo-2026-12',titre:'Relevé de décembre (fictif)',prepareLe:'2027-01-01',changements:[
  {id:'c1',type:'classer',cherche:{src:'daf:o2',date:'2026-06-15',ttc:360,tiers:'Fournisseur Démo'},categorie:"Apport d'affaires - Artisan / Entreprise",note:'Commission du fournisseur.'},
  {id:'c2',type:'regler',cherche:{src:'daf:o3'},payeLe:'2026-12-23'},
  {id:'c3',type:'montant',cherche:{src:'daf:o3',ttc:48},ttc:46.2,coche:false,note:'La banque a débité 46,20 €.'},
  {id:'c4',type:'ajout',op:{date:'2026-12-28',type:'depense',categorie:'Logiciel - Bureautique',tiers:'Éditeur Démo',description:'Abonnement',ht:10,tva:20,payeLe:'2026-12-28',inconnu:'x'}},
  {id:'c5',type:'ajout',op:{date:'2026-12-31',type:'depense',categorie:'Frais bancaires fixes',tiers:'Banque Démo',description:'Remboursement des frais',ht:-7.5,tva:0,payeLe:'2026-12-31'}},
  {id:'c6',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:250,regleLe:'2026-12-24',journal:true},
  {id:'c7',type:'releve',date:'2027-01-01',solde:1100},
  {id:'c8',type:'ouverture',avant:{solde:500,le:'2026-01-01'},solde:0,le:'2026-01-01',note:'Le capital est déjà au journal.'},
  {id:'c9',type:'regler',cherche:{date:'2026-12-20',ttc:180,tiers:'Quincaillerie Démo'},payeLe:'2026-12-31',coche:false}]};
const lu=M.lireCorrectionsDaf(JSON.stringify(FICHIER));

/* 3. aperçu */
{
  const A=M.analyserCorrectionsDaf(base(),lu), a=id=>A.find(x=>x.ch.id===id);
  chk(!lu.erreur&&A.length===9&&A.every(x=>x.etat==='ok'),'aperçu : tout est applicable sur les données de départ');
  chk(A.filter(x=>x.coche).map(x=>x.ch.id).join()==='c1,c2,c4,c5,c6,c7,c8','cochées d’office : toutes sauf celles que le fichier laisse décochées');
  chk(/Classer en « Apport d'affaires - Artisan \/ Entreprise » : 15\/06\/2026 · Fournisseur Démo · 360,00/.test(norm(a('c1').libelle))
    &&/Corriger le montant de Papeterie Démo : 48,00 € → 46,20 € TTC/.test(norm(a('c3').libelle))
    &&/Échéance « Acompte de TVA n° 2 » du 24\/12\/2026 réglée le 24\/12\/2026 \(250,00 €\), reportée au journal/.test(norm(a('c6').libelle))
    &&/Solde d’ouverture : 500,00 € au 01\/01\/2026 → 0,00 € au 01\/01\/2026/.test(norm(a('c8').libelle)),
    'aperçu : chaque correction dite par l’application, avec l’avant et l’après');
  chk(a('c9').op&&a('c9').op.id==='o4','recherche par date, montant et tiers');
}

/* 4. appliquer */
let d1;
{
  const d0=base(), A=M.analyserCorrectionsDaf(d0,lu);
  const res=M.appliquerCorrectionsDaf(d0,lu,new Set(A.filter(x=>x.coche).map(x=>x.ch.id)));
  d1=res.data;const D=M.dafDe(d1), o=id=>D.operations.find(x=>x.id===id);
  chk(res.faites.join()==='c1,c2,c4,c5,c6,c7,c8','appliquées : les cochées seulement');
  chk(o('o2').categorie==="Apport d'affaires - Artisan / Entreprise"&&o('o3').payeLe==='2026-12-23'&&M.opTTC(o('o3'))===48&&!o('o4').payeLe,
    'classée, réglée ; montant et règlement décochés laissés');
  const aj=D.operations.filter(x=>/^corr:demo-2026-12:/.test(x.src));
  chk(aj.length===2&&aj.some(x=>x.src==='corr:demo-2026-12:c4'&&M.opTTC(x)===12&&x.inconnu===undefined&&x.payeLe==='2026-12-28')
    &&aj.some(x=>x.src==='corr:demo-2026-12:c5'&&M.opTTC(x)===-7.5),'ajoutées (champs connus seulement), et le règlement de l’échéance au journal');
  const e=D.echeances.find(x=>x.id==='e1'), oe=D.operations.find(x=>x.src==='echeance:e1');
  chk(e.statut==='regle'&&e.regleLe==='2026-12-24'&&e.montant===250&&oe&&M.opTTC(oe)===250&&oe.payeLe==='2026-12-24'&&oe.type==='interne',
    'échéance réglée, son montant noté, reportée au journal comme depuis Échéances fiscales');
  chk(D.releves.length===1&&D.releves[0].solde===1100&&D.soldeOuverture===0&&D.soldeLe==='2026-01-01','relevé noté, solde d’ouverture corrigé');
  /* 0 + 500 + 1200 + 360 − 7,50 − 48 − 12 + 7,50 − 250 = 1 750 au matin du 01/01/2027 ; banque : 1 100 */
  chk(M.ecartReleve(d1,D.releves[0],true).calcule===1750&&M.soldeAu(d1,'2027-01-01',true)===1100,'après : l’écart se lit sur le relevé, le solde du jour est celui de la banque');
  chk(D.corrections.length===1&&D.corrections[0].id==='demo-2026-12'&&D.corrections[0].faites.length===7,'le fichier appliqué est noté');
}

/* 5. deuxième fois : rien en double ; saisies faites entre-temps jamais remplacées */
{
  const A=M.analyserCorrectionsDaf(d1,lu), a=id=>A.find(x=>x.ch.id===id);
  chk(['c1','c2','c4','c5','c6','c7','c8'].every(id=>a(id).etat==='fait')&&!A.some(x=>x.coche&&x.etat!=='ok'),'réimporté : ce qui est fait est « déjà fait », rien à recocher');
  const res=M.appliquerCorrectionsDaf(d1,lu,new Set(A.map(x=>x.ch.id)));
  chk(res.faites.join()==='c3,c9'&&M.dafDe(res.data).operations.length===M.dafDe(d1).operations.length,'même tout coché : seules les deux restantes s’appliquent, rien en double');
  /* l'utilisateur a classé, réglé, changé le montant, réglé l'échéance, noté un autre relevé, changé l'ouverture */
  const dU=M.majDaf(base(),{operations:OPS.map(x=>x.id==='o2'?{...x,categorie:'Refacturation frais'}:x.id==='o3'?{...x,payeLe:'2026-12-22',ht:41}:x),
    echeances:ECH.map(x=>x.id==='e1'?{...x,montant:300}:x),releves:[{id:'rX',date:'2027-01-01',solde:999}],soldeOuverture:450});
  const B=M.analyserCorrectionsDaf(dU,lu), b=id=>B.find(x=>x.ch.id===id);
  chk(b('c1').etat==='conflit'&&/déjà classée « Refacturation frais »/.test(b('c1').raison)&&b('c2').etat==='conflit'&&/22\/12\/2026/.test(b('c2').raison)
    &&b('c3').etat==='conflit'&&/montant changé/.test(b('c3').raison)&&b('c6').etat==='conflit'&&/montant prévu 300,00/.test(b('c6').raison)
    &&b('c7').etat==='conflit'&&b('c8').etat==='conflit'&&B.filter(x=>x.coche).map(x=>x.ch.id).join()==='c4,c5',
    'saisies faites entre-temps : dites, jamais remplacées, décochées');
  const rU=M.appliquerCorrectionsDaf(dU,lu,new Set(B.map(x=>x.ch.id)));
  const DU=M.dafDe(rU.data);
  chk(rU.faites.join()==='c4,c5,c9'&&DU.operations.find(x=>x.id==='o2').categorie==='Refacturation frais'&&DU.soldeOuverture===450&&DU.releves[0].solde===999,
    'même coché de force : un conflit ne s’applique pas');
  /* ligne ajoutée qui ressemble à une ligne déjà au journal : proposée décochée */
  const dS=M.majDaf(base(),{operations:[...OPS,op('oS',{date:'2026-12-27',categorie:'Logiciel - Bureautique',tiers:'Éditeur Démo',ht:10,tva:20,payeLe:'2026-12-27'})]});
  const s4=M.analyserCorrectionsDaf(dS,lu).find(x=>x.ch.id==='c4');
  chk(s4.etat==='ok'&&!s4.coche&&/le journal porte déjà 27\/12\/2026 · Éditeur Démo · 12,00/.test(norm(s4.doute)),'une ligne ressemblante au journal : dite, décochée');
  /* échéance déjà payée au journal (même montant, six semaines) : non reportée en double */
  const dT=M.majDaf(base(),{operations:[...OPS,op('oT',{type:'interne',categorie:"TVA reversée à l'État",ht:250,tva:0,date:'2026-12-22',payeLe:'2026-12-22'})]});
  chk(M.analyserCorrectionsDaf(dT,lu).find(x=>x.ch.id==='c6').etat==='conflit','un règlement de même montant déjà au journal : l’échéance n’est pas reportée en double');
  /* ligne introuvable, ou plusieurs */
  const dI=M.majDaf(base(),{operations:OPS.filter(x=>x.id!=='o2')});
  chk(M.analyserCorrectionsDaf(dI,lu).find(x=>x.ch.id==='c1').etat==='introuvable','ligne introuvable : dite');
  const dP=M.majDaf(base(),{operations:[...OPS,{...OPS[4],id:'o4b',src:'daf:o4b'}]});
  chk(/2 lignes du journal y ressemblent/.test(M.analyserCorrectionsDaf(dP,lu).find(x=>x.ch.id==='c9').raison),'plusieurs lignes possibles : jamais deviner');
}

/* 6. à l'écran : déposer, lire l'aperçu, appliquer */
{
  let cur=base();let tr;
  const rendre=()=>React.createElement(M.Tresorerie,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  const bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))))[0];
  const zone=tr.root.findAll(n=>n.type==='label'&&n.props['aria-label']==='Déposer le fichier de corrections (.json)')[0];
  const champ=zone.findAll(n=>n.type==='input'&&n.props.type==='file')[0];
  await TR.act(async()=>{champ.props.onChange({target:{files:[{name:'c.json',text:async()=>'{"format":"x"}'}],value:''}});await attendre()});
  chk(/format « cp-daf-corrections » attendu/.test(texte(tr.root)),'écran : un mauvais fichier est dit');
  const champ2=tr.root.findAll(n=>n.type==='label'&&n.props['aria-label']==='Déposer le fichier de corrections (.json)')[0].findAll(n=>n.type==='input'&&n.props.type==='file')[0];
  await TR.act(async()=>{champ2.props.onChange({target:{files:[{name:'c.json',text:async()=>JSON.stringify(FICHIER)}],value:''}});await attendre()});
  chk(/Relevé de décembre \(fictif\) — préparé le 01\/01\/2027/.test(texte(tr.root))&&bouton(/^Appliquer 7 corrections$/)&&JSON.stringify(M.dafDe(cur))===JSON.stringify(M.dafDe(base())),
    'écran : l’aperçu, rien d’écrit avant « Appliquer »');
  const cases=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&n.parent&&n.parent.props&&/fin-corr/.test(n.parent.props.className||''));
  chk(cases().length===9&&cases().filter(c=>c.props.checked).length===7,'écran : 9 corrections, 7 cochées');
  TR.act(()=>cases()[7].props.onChange());
  chk(bouton(/^Appliquer 6 corrections$/),'une case décochée : le bouton suit');
  TR.act(()=>bouton(/^Appliquer 6 corrections$/).props.onClick());
  const D=M.dafDe(cur);
  chk(/6 corrections appliquées/.test(texte(tr.root))&&D.soldeOuverture===500&&D.releves.length===1&&D.corrections.length===1,'appliqué : l’ouverture décochée reste à 500 €');
  TR.act(()=>tr.unmount());
}

/* 7. année d'activité */
{
  chk(M.anneeActivite(base(),'2027-01-01',true)==='2026'&&M.anneeActivite(M.majDaf(base(),{operations:[]}),'2027-01-01',true)==='2027'
    &&M.anneeActivite(base(),'2026-12-05',true)==='2026','année affichée d’office : celle de la dernière activité');
  const dF={...base(),chantiers:[{id:'k',nom:'Maison Démo',client:'M. Démo',honoFactures:[{id:'h',montant:100,date:'2026-05-02',payeeLe:'2026-05-20'}]}]};
  let tr;TR.act(()=>{tr=TR.create(React.createElement(M.FacturesEmises,{data:dF,save(){},open(){},avecRetro:false}))});
  const sel=tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Année')[0];
  chk(sel&&sel.props.value==='2026','Factures émises : Période d’office sur la dernière année facturée');
  TR.act(()=>tr.unmount());
}
/* 8. fichiers mal formés, lignes qui ont quitté le journal, ordre des corrections */
{
  const F=(chs,id)=>M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,id:id||'f8',changements:chs}));
  const etats=(d,f)=>M.analyserCorrectionsDaf(d,f).map(a=>a.etat+(a.coche?'+':'')).join();
  /* valeurs d'un autre type que prévu : illisibles, rien d'enregistré */
  const h=F([{id:'a',type:'releve',date:['2027-01-01'],solde:500},{id:'b',type:'classer',cherche:{src:'daf:o2'},categorie:{nom:'Apport'}},
    {id:'c',type:'regler',cherche:{src:'daf:o3'},payeLe:'2026-13-45'},{id:'d',type:'montant',cherche:{src:'daf:o3',ttc:48},ttc:' '},
    {id:'e',type:'releve',date:'2027-01-02',solde:[]},{id:'f',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:-250,regleLe:'2026-12-24'},
    {id:'g',type:'ajout',op:{date:'2026-12-01',type:'depense',ht:'abc'}}]);
  chk(etats(base(),h)==='invalide,invalide,invalide,invalide,invalide,invalide,invalide','fichier mal formé : tableau, objet, date hors calendrier, vide, négatif : illisibles');
  chk(F([{type:'releve',date:'2027-01-01',solde:1}]).erreur&&/identifiant/.test(F([{type:'releve',date:'2027-01-01',solde:1}]).erreur),
    'une correction sans identifiant : fichier refusé (la position ne fait pas la clé)');
  chk(M.appliquerCorrectionsDaf(base(),F([{id:'a:b',type:'releve',date:'2027-01-01',solde:1}],'x')).data!==undefined
    &&M.dafDe(M.appliquerCorrectionsDaf(base(),F([{id:'a:b',type:'releve',date:'2027-01-01',solde:1}],'x'),new Set(['a:b'])).data).releves[0].src==='corr:x:a%3Ab',
    'les « : » d’un identifiant ne se confondent pas dans la clé');
  /* au TTC seul : le HT s'en déduit ; le sens d'un mouvement interne est gardé */
  const t=F([{id:'a',type:'ajout',op:{date:'2026-12-28',type:'depense',categorie:'Logiciel - Bureautique',tiers:'Éditeur Démo',ttc:24,tva:20,payeLe:'2026-12-28'}},
    {id:'b',type:'ajout',op:{date:'2026-12-10',type:'interne',categorie:'',description:'Prêt reçu',ht:5000,tva:0,sens:'entree',payeLe:'2026-12-10'}},
    {id:'c',type:'ajout',op:{date:'2026-12-31',type:'depense',categorie:'Frais bancaires fixes',tiers:'Banque Démo',ht:-8.6,tva:0,payeLe:'2026-12-31'}}]);
  const rt=M.appliquerCorrectionsDaf(base(),t,new Set(['a','b','c'])), ot=M.dafDe(rt.data).operations;
  const oa=ot.find(o=>o.src==='corr:f8:a'), ob=ot.find(o=>o.src==='corr:f8:b');
  chk(oa.ht===20&&M.opTVA(oa)===4&&M.opTTC(oa)===24,'ajout au TTC seul : HT et TVA déduits (charges et TVA déductible les lisent)');
  chk(ob.sens==='entree'&&M.opSens(ob)===1,'mouvement interne entrant : le sens est gardé');
  const lt=M.analyserCorrectionsDaf(base(),t);
  chk(/entrée de 5 000,00 €/.test(norm(lt[1].libelle))&&/entrée de 8,60 € .*dépense en moins : remboursement/.test(norm(lt[2].libelle))&&/sortie de 24,00 €/.test(norm(lt[0].libelle)),
    'aperçu : entrée ou sortie d’argent, jamais un montant négatif à deviner');
  /* ajoutée puis retirée du journal, ou rapprochée d'une facture : rien ne revient */
  const f1=F([{id:'a',type:'ajout',op:{date:'2026-12-28',type:'depense',categorie:'Divers',tiers:'Éditeur Démo',ht:10,tva:0,payeLe:'2026-12-28'}},
    {id:'r',type:'releve',date:'2026-12-20',solde:10}]);
  let d=M.appliquerCorrectionsDaf(base(),f1,new Set(['a','r'])).data;
  d=M.retirerOpJournal(d,M.dafDe(d).operations.find(o=>o.src==='corr:f8:a').id);
  d=M.majDaf(d,{releves:[]});
  chk(etats(d,f1)==='fait,fait','ajout retiré du journal, relevé retiré : le second import ne les repropose pas');
  let d2=M.appliquerCorrectionsDaf(base(),f1,new Set(['a'])).data;
  d2=M.majDaf(d2,{operations:M.dafDe(d2).operations.filter(o=>o.src!=='corr:f8:a'),rapprochees:['corr:f8:a']});
  chk(etats(d2,f1)==='fait,ok+','ajout rapproché d’une facture : « déjà fait », le reste toujours applicable');
  /* une ligne qui a quitté le journal n'est jamais remplacée par sa jumelle */
  const jum=[{id:'A',src:'daf:A',date:'2026-12-15',type:'recette',categorie:"Apport d'affaires - Assureur",tiers:'Assureur Démo',ht:200,tva:20,payeLe:''},
    {id:'B',src:'daf:B',date:'2026-12-15',type:'recette',categorie:"Apport d'affaires - Assureur",tiers:'Assureur Démo',ht:200,tva:20,payeLe:''}];
  let dj=base({operations:[...OPS,...jum]});dj=M.retirerOpJournal(dj,'A');
  const fj=F([{id:'a',type:'regler',cherche:{src:'daf:A',date:'2026-12-15',ttc:240,tiers:'Assureur Démo'},payeLe:'2026-12-20'}]);
  const aj=M.analyserCorrectionsDaf(dj,fj)[0];
  chk(aj.etat==='introuvable'&&/quitté le journal/.test(aj.raison),'clé sortie du journal : introuvable, la ligne jumelle n’est pas visée');
  /* ordre : un montant corrigé avant un « régler » cherché à l'ancien montant */
  const fo=F([{id:'m',type:'montant',cherche:{date:'2026-12-10',ttc:48,tiers:'Papeterie Démo'},ttc:46.2},
    {id:'g',type:'regler',cherche:{date:'2026-12-10',ttc:48,tiers:'Papeterie Démo'},payeLe:'2026-12-23'}]);
  const ro=M.appliquerCorrectionsDaf(base(),fo,new Set(['m','g'])), o3=M.dafDe(ro.data).operations.find(o=>o.id==='o3');
  chk(ro.faites.join()==='m,g'&&o3.ttc===46.2&&o3.payeLe==='2026-12-23','la ligne visée se résout avant d’écrire : montant puis règlement, les deux appliqués');
  /* une correction qui ne passe plus au dernier moment est rendue avec sa raison */
  const E2=[...ECH,{id:'e3',date:'2026-11-15',obligation:'Acompte IS n° 4',montant:0,statut:'a_faire',regleLe:''},{id:'e4',date:'2026-12-15',obligation:'CFE',montant:0,statut:'a_faire',regleLe:''}];
  const fe=F([{id:'x1',type:'echeance',cherche:{date:'2026-11-15',obligation:'Acompte IS n° 4'},montant:500,regleLe:'2026-11-15',journal:true},
    {id:'x2',type:'echeance',cherche:{date:'2026-12-15',obligation:'CFE'},montant:500,regleLe:'2026-12-10',journal:true}]);
  const re=M.appliquerCorrectionsDaf(base({echeances:E2}),fe,new Set(['x1','x2']));
  chk(re.faites.join()==='x1,x2'&&!re.sautees.length,'deux échéances de même montant : le report de l’une n’est pas le règlement de l’autre');
  const fr=F([{id:'r1',type:'releve',date:'2027-01-01',solde:100},{id:'r2',type:'releve',date:'2027-01-01',solde:200}]);
  chk(etats(base(),fr)==='ok+,ok+','deux relevés du même jour : chacun applicable seul');
  const rr=M.appliquerCorrectionsDaf(base(),fr,new Set(['r1','r2']));
  chk(rr.faites.join()==='r1'&&rr.sautees.length===1&&rr.sautees[0].id==='r2'&&/porte déjà/.test(rr.sautees[0].raison),
    'correction sautée au dernier moment : rendue avec sa raison');
  /* repousser l'ouverture après des opérations : dit, décoché */
  const fv=F([{id:'o',type:'ouverture',avant:{solde:500,le:'2026-01-01'},solde:0,le:'2027-01-01'}]);
  const av=M.analyserCorrectionsDaf(base(),fv)[0];
  chk(av.etat==='ok'&&!av.coche&&/ne sera plus calculé/.test(av.doute)&&/500,00 € au 01\/01\/2026 → 0,00 € au 01\/01\/2027/.test(norm(av.libelle)),
    'ouverture repoussée après des opérations : ancienne date dite, décochée, conséquence dite');
  /* relevé du jour même de l'ouverture : comparé à elle */
  const dm=M.majDaf(base(),{soldeOuverture:1000,soldeLe:'2027-01-01',releves:[{id:'r',date:'2027-01-01',solde:700}]});
  const em=M.ecartReleve(dm,M.dafDe(dm).releves[0],true);
  chk(em&&em.ecart===-300&&em.depuis.ouverture,'relevé du jour de l’ouverture : l’écart entre les deux est dit');
}
/* 9. à l'écran : un doute apparu après la lecture décoche la case ; le message dit ce qui a sauté */
{
  let cur=base();let tr;
  const rendre=()=>React.createElement(M.Tresorerie,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  const zone=tr.root.findAll(n=>typeof n.props.onFiles==='function'&&/corrections/.test(n.props.titre||''))[0];
  const contenu={format:'cp-daf-corrections',version:1,id:'f9',titre:'Fictif 9',changements:[
    {id:'a',type:'ajout',op:{date:'2026-12-28',type:'depense',categorie:'Divers',tiers:'Éditeur Démo',ht:20,tva:20,payeLe:'2026-12-28'}}]};
  await TR.act(async()=>{await zone.props.onFiles([{name:'c.json',text:async()=>JSON.stringify(contenu)}]);await attendre()});
  const btn=()=>tr.root.findAll(n=>n.type==='button'&&/^Appliquer/.test(norm(texteInst(n))))[0];
  chk(/Appliquer 1 correction$/.test(norm(texteInst(btn()))),'lu : la case cochée');
  /* le même achat arrive au journal entre-temps (classeur importé) */
  cur=M.majDaf(cur,{operations:[...M.dafDe(cur).operations,op('z',{date:'2026-12-28',categorie:'Divers',tiers:'Éditeur',ht:20,payeLe:'2026-12-28'})]});
  TR.act(()=>tr.update(rendre()));
  chk(/Appliquer 0 correction$/.test(norm(texteInst(btn())))&&btn().props.disabled&&/le journal porte déjà/.test(texte(tr.root)),
    'un doute apparu après la lecture : case décochée, bouton inactif');
  const caseA=tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&!n.props.disabled).pop();
  TR.act(()=>caseA.props.onChange());
  chk(/Appliquer 1 correction$/.test(norm(texteInst(btn()))),'recochée en connaissance de cause : applicable');
  TR.act(()=>caseA.props.onChange());
  chk(/Appliquer 0 correction$/.test(norm(texteInst(btn()))),'décochée de nouveau');
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&norm(texteInst(n))==='Annuler').pop().props.onClick());
  /* deux relevés du même jour : le second saute, l'écran le dit */
  const deux={format:'cp-daf-corrections',version:1,id:'f9b',titre:'Fictif 9b',changements:[
    {id:'r1',type:'releve',date:'2027-01-01',solde:100},{id:'r2',type:'releve',date:'2027-01-01',solde:200}]};
  const zone2=tr.root.findAll(n=>typeof n.props.onFiles==='function'&&/corrections/.test(n.props.titre||''))[0];
  await TR.act(async()=>{await zone2.props.onFiles([{name:'d.json',text:async()=>JSON.stringify(deux)}]);await attendre()});
  TR.act(()=>btn().props.onClick());
  chk(/1 correction appliquée \(« Fictif 9b »\)/.test(texte(tr.root))&&/Non appliquée au dernier moment .*Relevé de la banque : 200,00 € au 01\/01\/2027 .*porte déjà/.test(texte(tr.root)),
    'à l’écran : la correction sautée est dite, avec sa raison');
  TR.act(()=>tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
