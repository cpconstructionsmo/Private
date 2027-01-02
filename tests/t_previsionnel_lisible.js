/* Prévisionnel lisible : ce qui est en retard à part (pas mêlé aux mois), une
   facture dont la recette est peut-être déjà au journal pas comptée deux fois,
   les chantiers clos à part ; une recette du journal qui règle plusieurs
   factures d'un seul virement (« Ce sont elles ») ; les recettes d'honoraires
   notées au journal seulement, rattachées à leur chantier ; la date de
   règlement d'une échéance fiscale (d'office sa date limite passée, la ligne
   du journal suit) ; la piste d'un relevé qui ne concorde pas ; les
   corrections « regler » (avant) et « echeance » (deplacer). Données toutes
   fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
let REPONSE_CONFIRM=()=>true, QUESTIONS=[];
const M=charger(['EMPTY','dafDe','majDaf','previsionnel','facturesEmisesCP','facturesEmisesToutes','doublonsJournal','reglementsGroupes',
  'rapprocherGroupeJournal','planEncaissementRetard','recettesAClasser','recettesARattacher','rattacherRecettes','factureDepuisRecette',
  'numeroFactureTexte','honoFactureHT','facturationHonoPrevue','regleDefaut','majRegleEcheance','ecartReleve','soldeAu','opTTC',
  'lireCorrectionsDaf','analyserCorrectionsDaf','appliquerCorrectionsDaf','FacturesEmises','Previsionnel','PREVISIONNEL_VISIBLE','EcheancesFiscales','Tresorerie'],
  {confirm:m=>{QUESTIONS.push(m);return REPONSE_CONFIRM(m)}});
const texte=el=>norm(texteInst(el));
const JOUR=M.today?M.today():new Date().toISOString().slice(0,10);

/* un chantier, deux factures d'honoraires à encaisser (1 000 + 500 HT,
   20 %), réglées par UNE recette du journal de 1 800 TTC */
const chA={id:'cA',nom:'Maison Témoin',client:'M. Témoin',adresse:'Bourg Témoin',honorairesMontant:6000,typeTravaux:'neuf',
  docs:{contrat_moe:{fait:true,date:'2026-02-01'}},
  jalons:[{id:'j1',label:'Obtention du permis de construire',prevue:'2026-10-10'},{id:'j2',label:'Ouverture de chantier (DROC)',prevue:'2026-11-02',duree:1}],
  honoFactures:[{id:'h1',montant:1000,date:'2026-04-02',numero:'F-2026-0101',libelle:'Phase 1',tva:20},
    {id:'h2',montant:500,date:'2026-04-20',numero:'F-2026-0102',libelle:'Phase 2',tva:20}]};
const chB={id:'cB',nom:'Maison Autre',client:'Mme Autre',adresse:'Autre Bourg',honorairesMontant:4000,typeTravaux:'neuf',statut:'clos',
  docs:{contrat_moe:{fait:true,date:'2026-02-01'}},honoFactures:[]};
const rec=(id,x)=>({id,src:'daf:'+id,type:'recette',tva:20,categorie:'Honoraires MOE - Phase DET',tiers:'M. Témoin',projet:'Bourg Témoin',description:'',...x});
const base=(ops,extra)=>M.majDaf({...M.EMPTY,chantiers:[chA,chB],marches:[],commandes:[],artisans:[]},
  {operations:ops,soldeOuverture:1000,soldeLe:'2026-01-08',...(extra||{})});

(async()=>{
/* 1. une recette = deux factures */
{
  const g1=rec('g1',{date:'2026-05-05',ht:1500,payeLe:'2026-05-06',description:'Honoraires phases 1 et 2'});
  const d=base([g1]);
  const D=M.doublonsJournal(d), G=M.reglementsGroupes(d,D);
  const fe1=M.facturesEmisesCP(d,true).find(f=>f.id==='h1');
  chk(!D.size&&G.has(fe1.cle)&&G.get(fe1.cle)[0].factures.length===2&&G.get(fe1.cle)[0].opId==='g1','1 800 TTC = 1 200 + 600 : le règlement groupé est trouvé, pas un doublon simple');
  chk(M.planEncaissementRetard(M.facturesEmisesCP(d,true),D,JOUR,G).every(p=>p.mode==='plusieurs'),'« Les marquer encaissées » : jamais d’office à l’échéance (le même argent compterait deux fois)');
  chk(!M.recettesAClasser(M.majDaf(d,{operations:[{...g1,categorie:''}]})).some(o=>o.id==='g1'),'sans catégorie, elle n’est pas « à classer » : elle se rapproche sur les factures');
  const d2=M.rapprocherGroupeJournal(d,G.get(fe1.cle)[0]);
  const F2=M.facturesEmisesCP(d2,true), D2=M.dafDe(d2);
  chk(F2.every(f=>f.payeeLe==='2026-05-06')&&!D2.operations.length&&D2.rapprochees.includes('daf:g1')&&D2.sorties.some(s=>s.src==='daf:g1'),
    '« Ce sont elles » : les deux factures encaissées à la date de la recette, la ligne quitte le journal, sa clé gardée');
  chk(M.soldeAu(d2,'2026-12-31',true)===M.soldeAu(d,'2026-12-31',true),'le solde ne change pas');
  const sansH2={...d,chantiers:[{...chA,honoFactures:[chA.honoFactures[0]]},chB]};
  chk(M.rapprocherGroupeJournal(sansH2,G.get(fe1.cle)[0])===sansH2,'une facture supprimée entre-temps : rien ne bouge');
  /* un numéro cité qui n'est pas dans le groupe : pas de groupe */
  chk(!M.reglementsGroupes(base([{...g1,description:'F-2026-0999'}])).size,'une recette qui cite une autre facture ne vise pas ce groupe');
  chk(M.reglementsGroupes(base([{...g1,description:'F-2026-0101 et F-2026-0102'}])).size===2,'les numéros cités dans le groupe : trouvé');
  /* une recette d'avant les factures : pas leur règlement */
  chk(!M.reglementsGroupes(base([{...g1,date:'2026-03-01',payeLe:'2026-03-01'}])).size,'une recette antérieure aux factures n’est pas leur règlement');
  /* un autre chantier : pas mêlé */
  chk(!M.reglementsGroupes(base([{...g1,projet:'Autre Bourg',tiers:'Mme Autre'}])).size,'une recette d’un autre chantier ne regroupe pas ces factures');
  /* factures déjà encaissées à la date de la recette : la ligne fait doublon */
  const dEnc={...d,chantiers:[{...chA,honoFactures:chA.honoFactures.map(f=>({...f,payeeLe:'2026-05-07'}))},chB]};
  const Ge=M.reglementsGroupes(dEnc);
  chk(Ge.size===2,'déjà encaissées à 5 jours de la recette : la ligne est signalée (elle compterait deux fois)');
  const de2=M.rapprocherGroupeJournal(dEnc,[...Ge.values()][0][0]);
  chk(M.facturesEmisesCP(de2,true).every(f=>f.payeeLe==='2026-05-07')&&!M.dafDe(de2).operations.length,'retirée du journal, l’encaissement des factures gardé');
  /* une recette seule candidate d'une facture n'est pas cherchée en groupe */
  chk(!M.reglementsGroupes(base([rec('s1',{date:'2026-04-25',ht:500,payeLe:'2026-04-28'})])).size,'une recette du montant d’une seule facture : rapprochement simple, pas de groupe');

  /* une facture dont une recette cite le numéro a déjà son règlement : jamais dans un groupe */
  const dCite=base([rec('p1',{date:'2026-04-05',ht:1000,payeLe:'2026-04-06',description:'Virement F-2026-0101'}),g1]);
  chk(!M.reglementsGroupes(dCite).size,'une facture réglée par sa propre recette (qui cite son numéro) n’entre pas dans un règlement groupé');
  /* le montant d'une facture d'avant la société : son règlement, pas celui des autres */
  const dAv={...d,chantiers:[{...chA,honoFactures:[{id:'h0',montant:1500,date:'2025-12-15',numero:'F-2025-0099',tva:20},...chA.honoFactures]},chB]};
  chk(!M.reglementsGroupes(dAv).size,'la recette a le montant d’une facture d’avant la société : pas de groupe');
  /* plusieurs regroupements possibles : douteux, rien n'est retiré du prévisionnel */
  const h4=[1,2,3,4].map(i=>({id:'q'+i,montant:1000,date:'2026-0'+(3+i)+'-02',numero:'F-2026-030'+i,tva:20}));
  const dAmb={...base([rec('a1',{date:'2026-09-20',ht:2000,payeLe:'2026-09-20'})]),chantiers:[{...chA,honoFactures:h4},chB]};
  const Pa=M.previsionnel(dAmb,'2027-01-10',6);
  chk([...M.reglementsGroupes(dAmb).values()].flat().every(g=>g.ambigu)&&!Pa.nonComptees.length&&Pa.retard.items.filter(x=>x.fe).length===4,
    'plusieurs regroupements possibles : douteux, les 4 factures restent attendues');
  /* une recette candidate de plusieurs factures égales : n'en sort qu'une */
  const dUne={...base([rec('u1',{date:'2026-09-20',ht:1000,payeLe:'2026-09-20'})]),chantiers:[{...chA,honoFactures:h4},chB]};
  const Pu=M.previsionnel(dUne,'2027-01-10',6);
  chk(Pu.nonComptees.length===1&&Pu.retard.items.filter(x=>x.fe).length===3,'une recette de 1 200 TTC, quatre factures de 1 200 : une seule non comptée, les trois autres attendues');

  /* à l'écran : la carte et « Ce sont elles » */
  let cur=d;let tr;QUESTIONS=[];
  const rendre=()=>React.createElement(M.FacturesEmises,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))},open:()=>{},avecRetro:true});
  TR.act(()=>{tr=TR.create(rendre())});
  const bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))));
  chk(/Aussi au journal \(2\)/.test(texte(tr.root))&&/en un seul virement/.test(texte(tr.root))&&/1 200,00 € \+ 600,00 €/.test(texte(tr.root)),
    'Factures émises : « Aussi au journal (2) », la carte dit le virement et le détail de la somme');
  REPONSE_CONFIRM=()=>false;
  TR.act(()=>bouton(/^Ce sont elles$/)[0].props.onClick());
  chk(QUESTIONS.length===1&&/passeront encaissées le 06\/05\/2026/.test(QUESTIONS[0])&&M.dafDe(cur).operations.length===1,'la question d’abord ; refusée, rien ne bouge');
  REPONSE_CONFIRM=()=>true;
  TR.act(()=>bouton(/^Ce sont elles$/)[0].props.onClick());
  chk(!M.dafDe(cur).operations.length&&M.facturesEmisesCP(cur,true).every(f=>f.payeeLe==='2026-05-06')&&!/en un seul virement/.test(texte(tr.root)),'acceptée : rapprochées, la carte disparaît');
  /* « Encaissée aujourd'hui » sur une facture d'un règlement groupé : la question d'abord */
  cur=d;TR.act(()=>tr.update(rendre()));QUESTIONS=[];REPONSE_CONFIRM=()=>false;
  TR.act(()=>bouton(/^Encaissée aujourd’hui$/)[0].props.onClick());
  chk(QUESTIONS.length===1&&/Ce sont elles/.test(QUESTIONS[0])&&M.facturesEmisesCP(cur,true).every(f=>!f.payeeLe),'« Encaissée aujourd’hui » : la question d’abord, rien si on refuse');
  REPONSE_CONFIRM=()=>true;
}

/* 2. le prévisionnel : les retards à part */
{
  const jour='2027-01-10';
  const d=base([rec('x1',{date:'2026-12-20',type:'depense',categorie:'Fournitures de bureau',tiers:'Papeterie',projet:'',ht:100,payeLe:'',echeanceLe:'2026-12-31'}),
    rec('x2',{date:'2027-01-05',type:'depense',categorie:'Fournitures de bureau',tiers:'Papeterie',projet:'',ht:50,payeLe:'',echeanceLe:'2027-02-05'})]);
  const P=M.previsionnel(d,jour,6);
  const tous=P.mois.flatMap(m=>m.items);
  chk(P.retard.items.some(x=>x.op&&x.op.id==='x1'&&x.retard)&&!tous.some(x=>x.op&&x.op.id==='x1'),'une dépense en retard : dans « En retard », pas dans janvier');
  chk(P.mois[1].items.some(x=>x.op&&x.op.id==='x2'),'celle à venir : à son échéance, en février');
  chk(!tous.some(x=>x.enRetard)&&P.retard.items.every(x=>x.enRetard),'les mois ne montrent que le prévu');
  const encR=tous.filter(x=>x.genre==='encaissement'&&x.issuRetard);
  chk(P.retard.items.some(x=>x.genre==='facturation'&&x.prev.chantierId==='cA')&&!P.retard.items.some(x=>x.issuRetard)
    &&encR.length&&encR.every(x=>x.dateEffet==='2027-01-25'&&x.mois==='2027-01'),
    'une phase à facturer en retard : dans « En retard » ; son encaissement à sa date (facture partie aujourd’hui + 15 jours), dans son mois');
  const P2=M.previsionnel(d,'2027-01-20',6), enc2=P2.mois.flatMap(m=>m.items).filter(x=>x.issuRetard);
  chk(enc2.length&&enc2.every(x=>x.mois==='2027-02')&&!P2.mois[0].items.some(x=>x.issuRetard),'le 20 du mois : l’encaissement tombe en février, pas avant le mois en cours');
  chk(P.retard.solde===Math.round((P.soldeActuel+P.retard.entrees-P.retard.sorties)*100)/100,'le solde après les retards');
  let s=P.retard.solde,ok=true;for(const m of P.mois){s=Math.round((s+m.entrees-m.sorties)*100)/100;if(m.solde!==s)ok=false}
  chk(ok,'les mois enchaînent depuis le solde après les retards');
  chk(P.clos.length&&P.clos.every(x=>x.chantierId==='cB')&&![...P.retard.items,...tous].some(x=>x.prev&&x.prev.chantierId==='cB')&&!P.nonDates.some(x=>x.chantierId==='cB'),
    'un chantier clos : ce que le contrat laisse à facturer est à part, jamais compté');
  /* une facture dont la recette est au journal (règlement groupé) : pas comptée */
  const dg=M.majDaf(d,{operations:[...M.dafDe(d).operations,rec('g1',{date:'2026-05-05',ht:1500,payeLe:'2026-05-06'})]});
  const Pg=M.previsionnel(dg,jour,6);
  chk(Pg.nonComptees.length===2&&Pg.nonComptees.every(x=>x.groupe)&&![...Pg.retard.items,...Pg.mois.flatMap(m=>m.items)].some(x=>x.fe),
    'factures réglées d’un seul virement déjà au journal : « peut-être déjà encaissées », non comptées');
  const Pd=M.previsionnel(M.majDaf(d,{operations:[...M.dafDe(d).operations,rec('s1',{date:'2026-04-25',ht:500,payeLe:'2026-04-28'})]}),jour,6);
  chk(Pd.nonComptees.some(x=>x.fe.id==='h2'&&!x.groupe)&&Pd.retard.items.some(x=>x.fe&&x.fe.id==='h1'),'une recette du montant d’une facture : celle-là non comptée, l’autre attendue (en retard)');

  /* à l'écran : retiré de FINANCES (PREVISIONNEL_VISIBLE), l'écran reste dans
     le code pour être remis une fois au point, il doit donc toujours marcher */
  chk(M.PREVISIONNEL_VISIBLE===false,'le prévisionnel est retiré de l’écran (pas au point)');
  const tr=TR.create(React.createElement(M.Previsionnel,{data:d,save:()=>{}}));
  const t=texte(tr.root);
  chk(/En retard \(\d+\)/.test(t)&&/Comment le lire/.test(t)&&/Chantiers clos — non comptés/.test(t)&&/Maison Autre/.test(t),'Prévisionnel : la ligne « En retard », l’aide, les chantiers clos');
}

/* 3. les recettes d'honoraires notées au journal seulement */
{
  const r1=rec('r1',{date:'2026-09-10',ht:1250,payeLe:'2026-09-15',description:'F-2026-0150 - Phase PRO'});
  const rAvant=rec('r0',{date:'2026-01-02',ht:300,payeLe:'2026-01-03'});
  const rAutre=rec('r2',{date:'2026-10-01',ht:700,payeLe:'2026-10-02',projet:'Lieu inconnu',tiers:'M. Inconnu'});
  const d=base([r1,rAvant,rAutre]);
  const L=M.recettesARattacher(d);
  chk(L.length===2&&L[0].op.id==='r1'&&L[0].chantierId==='cA'&&L[1].chantierId==='','proposées : celle du chantier (reconnu), celle à choisir ; pas celle d’avant la société');
  chk(M.numeroFactureTexte('F-2026-0150 - Phase PRO')==='F-2026-0150'&&M.factureDepuisRecette(r1).libelle==='Phase PRO','numéro lu dans la description, libellé nettoyé');
  const avantHT=M.honoFactureHT(d.chantiers[0]), avantPrev=M.facturationHonoPrevue(d.chantiers[0],d,'2027-01-10').reduce((s,x)=>s+x.ht,0);
  const r=M.rattacherRecettes(d,[{opId:'r1',chantierId:'cA'},{opId:'r2',chantierId:'cB'},{opId:'nul',chantierId:'cA'}]);
  const cA=r.data.chantiers[0], f=cA.honoFactures.find(x=>x.depuisJournal==='daf:r1');
  chk(r.faites.length===2&&f&&f.montant===1250&&f.date==='2026-09-10'&&f.numero==='F-2026-0150'&&f.payeeLe==='2026-09-15'&&f.tva===20,
    'rattachée : une facture du chantier, même date, montant, numéro, TVA, encaissée à la même date');
  chk(M.honoFactureHT(cA)===avantHT+1250&&M.facturationHonoPrevue(cA,r.data,'2027-01-10').reduce((s,x)=>s+x.ht,0)===avantPrev-1250,
    'l’échéancier du chantier la compte : 1 250 € de moins à facturer');
  const D=M.dafDe(r.data);
  chk(D.operations.length===1&&D.operations[0].id==='r0'&&D.rapprochees.includes('daf:r1')&&D.sorties.some(s=>s.src==='daf:r2'),'elles quittent le journal, leur clé gardée (un import ne les reverse pas)');
  chk(M.soldeAu(r.data,'2026-12-31',true)===M.soldeAu(d,'2026-12-31',true),'le solde ne change pas');
  chk(!M.recettesARattacher(base([rec('s1',{date:'2026-04-25',ht:500,payeLe:'2026-04-28'})])).length,'la recette peut-être règlement d’une facture du chantier : à rapprocher, pas à rattacher');

  /* une recette au TTC seul ou à la TVA réelle : le taux lu sur le TTC ; illisible, elle ne se rattache pas */
  const dT=base([rec('t1',{date:'2026-09-10',ht:1300,ttc:1430,payeLe:'2026-09-15'}),rec('t2',{date:'2026-09-11',ht:1300,ttc:1477,payeLe:'2026-09-15'})]);
  const LT=M.recettesARattacher(dT);
  chk(LT.find(x=>x.op.id==='t1').bloque===''&&M.factureDepuisRecette(LT[0].op).tva===10&&/TVA illisible/.test(LT.find(x=>x.op.id==='t2').bloque),
    'TTC 1 430 pour 1 300 HT : 10 % ; TTC 1 477 : TVA illisible, à noter à la main');
  const rT=M.rattacherRecettes(dT,[{opId:'t1',chantierId:'cA'},{opId:'t2',chantierId:'cA'}]);
  chk(rT.faites.length===1&&M.soldeAu(rT.data,'2026-12-31',true)===M.soldeAu(dT,'2026-12-31',true),'rattachée au bon taux : le solde ne change pas ; l’illisible reste au journal');
  /* peut-être le règlement d'une facture déjà notée : proposée avec son doute */
  const dD={...base([rec('v1',{date:'2026-11-10',ht:700,payeLe:'2026-11-12',description:'Solde F-2026-0102'}),rec('v2',{date:'2026-11-20',ht:1000,payeLe:'2026-11-22'})]),
    chantiers:[{...chA,honoFactures:[{...chA.honoFactures[0],payeeLe:'2026-04-10'},chA.honoFactures[1]]},chB]};
  const LD=M.recettesARattacher(dD);
  chk(/cite la facture n° F-2026-0102/.test(LD.find(x=>x.op.id==='v1').doute)&&/même montant est déjà sur ce chantier \(n° F-2026-0101/.test(LD.find(x=>x.op.id==='v2').doute),
    'une recette qui cite une facture notée, ou du montant d’une facture du chantier : le doute est dit');

  /* à l'écran, dans Factures émises (le prévisionnel est retiré de l'écran) */
  let cur=d;let tr;QUESTIONS=[];
  const rendre=()=>React.createElement(M.FacturesEmises,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))},open:()=>{},avecRetro:true});
  TR.act(()=>{tr=TR.create(rendre())});
  const bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))));
  chk(/Recettes d’honoraires notées au journal seulement \(2\)/.test(texte(tr.root)),'Factures émises : la carte des recettes à rattacher');
  TR.act(()=>bouton(/^Les voir et les rattacher$/)[0].props.onClick());
  chk(bouton(/^Rattacher 1 recette$/).length===1,'la recette sans chantier reconnu attend son chantier : 1 à rattacher');
  const sel=tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Chantier');
  TR.act(()=>sel[1].props.onChange({target:{value:'cA'}}));
  TR.act(()=>bouton(/^Rattacher 2 recettes$/)[0].props.onClick());
  chk(QUESTIONS.length===1&&/Le solde ne change pas/.test(QUESTIONS[0])&&cur.chantiers[0].honoFactures.length===4&&/2 recettes rattachées/.test(texte(tr.root)),
    'chantier choisi, confirmé : rattachées, c’est dit');
}

/* 4. la date de règlement d'une échéance */
{
  const e={id:'e1',date:'2026-12-24',obligation:'Acompte de TVA n° 2',montant:250,statut:'a_faire',regleLe:''};
  chk(M.regleDefaut(e,'2027-01-02')==='2026-12-24'&&M.regleDefaut({...e,date:'2027-02-01'},'2027-01-02')==='2027-01-02'&&M.regleDefaut({...e,regleLe:'2026-12-26'},'2027-01-02')==='2026-12-26',
    'cocher « Réglée » : la date limite passée, sinon aujourd’hui ; une date déjà saisie reste');
  const op={id:'o',src:'echeance:e1',date:'2027-01-02',payeLe:'2027-01-02',type:'depense',categorie:'TVA payée',ht:250,tva:0};
  const d=base([op],{echeances:[{...e,statut:'regle',regleLe:'2027-01-02'}]});
  const r=M.majRegleEcheance(d,'e1','2026-12-24');
  const D=M.dafDe(r.data);
  chk(r.deplace&&D.echeances[0].regleLe==='2026-12-24'&&D.operations[0].payeLe==='2026-12-24'&&D.operations[0].date==='2026-12-24','la ligne reportée au journal suit la nouvelle date');
  const d2=base([{...op,payeLe:'2027-01-03'}],{echeances:[{...e,statut:'regle',regleLe:'2027-01-02'}]});
  const r2=M.majRegleEcheance(d2,'e1','2026-12-24');
  chk(!r2.deplace&&M.dafDe(r2.data).operations[0].payeLe==='2027-01-03'&&M.dafDe(r2.data).echeances[0].regleLe==='2026-12-24','retouchée au journal depuis : elle garde sa date (dit)');
  /* à l'écran : cocher « Réglée » d'une échéance passée */
  let cur=base([],{echeances:[e]});let tr;
  const rendre=()=>React.createElement(M.EcheancesFiscales,{data:cur,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  const caseR=tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox')[0];
  TR.act(()=>caseR.props.onChange({target:{checked:true}}));
  chk(M.dafDe(cur).echeances[0].regleLe==='2026-12-24','Échéances fiscales : cochée, réglée à sa date limite (pas aujourd’hui)');

  /* 5. la piste d'un relevé : le règlement noté après lui */
  const dr=M.majDaf(d,{releves:[{id:'r1',date:'2027-01-01',solde:850}],operations:[op]});
  const er=M.ecartReleve(dr,{date:'2027-01-01',solde:750},true);
  chk(er.ecart===-250&&er.pistes.length===1&&er.pistes[0].f.op.id==='o'&&er.pistes[0].apres&&er.pistes[0].reste===0,'relevé : le paiement noté le lendemain est la piste, l’écart tomberait à 0');
  const tt=TR.create(React.createElement(M.Tresorerie,{data:M.majDaf(dr,{releves:[{id:'r1',date:'2027-01-01',solde:750}]}),save:()=>{}}));
  chk(/Piste : « Acompte de TVA n° 2 »|Piste : « TVA payée »/.test(texte(tt.root))&&/Réglée le/.test(texte(tt.root))&&/l’écart tomberait à 0,00 €/.test(texte(tt.root)),
    'Trésorerie : la piste dite, avec où corriger');
}

/* 6. corrections : « regler » avec avant, « echeance » deplacer */
{
  const l1={id:'l1',src:'daf:l1',date:'2026-12-18',type:'depense',categorie:'Fournitures de bureau',tiers:'Papeterie Témoin',ht:40,tva:20,payeLe:'2026-12-23'};
  const opE={id:'o',src:'echeance:e1',date:'2027-01-02',payeLe:'2027-01-02',type:'depense',categorie:'TVA payée',ht:250,tva:0};
  const e={id:'e1',date:'2026-12-24',obligation:'Acompte de TVA n° 2',montant:250,statut:'regle',regleLe:'2027-01-02'};
  const d=base([l1,opE],{echeances:[e]});
  const F=M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,id:'essai-b',changements:[
    {id:'date',type:'regler',cherche:{src:'daf:l1',date:'2026-12-18',ttc:48},avant:['2026-12-23',''],payeLe:'2026-12-21'},
    {id:'attente',type:'regler',cherche:{src:'daf:l1'},avant:'2026-12-21',payeLe:''},
    {id:'mauvais',type:'regler',cherche:{src:'daf:l1'},avant:'2026-12-01',payeLe:'2026-12-02'},
    {id:'sansAvant',type:'regler',cherche:{src:'daf:l1'},payeLe:''},
    {id:'tva',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:250,regleLe:'2026-12-24',journal:true,deplacer:true,avant:['2027-01-01','2027-01-02']},
    {id:'tvaSansAvant',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:250,regleLe:'2026-12-24',journal:true,deplacer:true},
    {id:'tvaAutre',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:250,regleLe:'2026-12-24',journal:true,deplacer:true,avant:'2027-01-05'},
    {id:'ligneEch',type:'regler',cherche:{src:'echeance:e1'},avant:'2027-01-02',payeLe:'2026-12-24'}]}));
  const A=M.analyserCorrectionsDaf(d,F), par=id=>A.find(x=>x.ch.id===id);
  chk(par('date').etat==='ok'&&/Date de règlement : 23\/12\/2026 → 21\/12\/2026/.test(par('date').libelle),'regler avec « avant » : une date déjà posée se change, dit « 23/12 → 21/12 »');
  chk(par('mauvais').etat==='conflit'&&par('sansAvant').etat==='invalide','une date qui n’est pas celle attendue : rien ; effacer sans « avant » : refusé');
  chk(par('tvaSansAvant').etat==='invalide'&&par('tvaAutre').etat==='conflit'&&par('ligneEch').etat==='conflit',
    'déplacer exige la date attendue (retouchée à la main : rien) ; la ligne reportée d’une échéance ne se corrige pas seule');
  chk(par('tva').etat==='ok'&&/date de règlement 02\/01\/2027 → 24\/12\/2026 \(250,00 €\), ligne du journal comprise/.test(par('tva').libelle),'échéance réglée à une autre date : déplacée, ligne du journal comprise');
  const R=M.appliquerCorrectionsDaf(d,F,new Set(['date','tva']));
  const D=M.dafDe(R.data);
  chk(R.faites.length===2&&D.operations.find(o=>o.id==='l1').payeLe==='2026-12-21'&&D.operations.find(o=>o.id==='o').payeLe==='2026-12-24'&&D.echeances[0].regleLe==='2026-12-24',
    'appliquées : la ligne réglée le 21/12, l’échéance et sa ligne du journal le 24/12');
  const A2=M.analyserCorrectionsDaf(R.data,F);
  chk(A2.find(x=>x.ch.id==='date').etat==='fait'&&A2.find(x=>x.ch.id==='tva').etat==='fait'&&A2.find(x=>x.ch.id==='attente').etat==='ok'
    &&/Remettre en attente \(réglée le 21\/12\/2026 → non réglée\)/.test(A2.find(x=>x.ch.id==='attente').libelle),'au second passage : « déjà fait » ; la remise en attente est proposée, dite');
  const R2=M.appliquerCorrectionsDaf(R.data,F,new Set(['attente']));
  chk(M.dafDe(R2.data).operations.find(o=>o.id==='l1').payeLe==='','remise en attente');
  /* la ligne du journal retouchée : conflit */
  const d3=base([l1,{...opE,payeLe:'2027-01-03'}],{echeances:[e]});
  chk(M.analyserCorrectionsDaf(d3,F).find(x=>x.ch.id==='tva').etat==='conflit','ligne du journal retouchée depuis : rien n’est remplacé');
  /* sans deplacer : une échéance déjà réglée reste « déjà réglée » */
  const F4=M.lireCorrectionsDaf(JSON.stringify({format:'cp-daf-corrections',version:1,id:'essai-c',changements:[
    {id:'tva',type:'echeance',cherche:{date:'2026-12-24',obligation:'Acompte de TVA n° 2'},montant:250,regleLe:'2026-12-24',journal:true}]}));
  chk(M.analyserCorrectionsDaf(d,F4)[0].etat==='fait','sans « deplacer » : rien ne change (comme avant)');
}
fin();
})();
