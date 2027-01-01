/* FINANCES recentré sur les factures émises par CP Constructions (honoraires
   et rétrocessions), le prévisionnel mois par mois et la trésorerie tenue
   dans l'application (le tableau DAF) : factures et leur statut, rétrocession
   exigible, échéancier des honoraires daté par le planning, frais fixes,
   solde réel et prévu, synthèse, reprise du classeur DAF (lu par ses titres
   de colonnes, rapproché des factures déjà saisies), masquage pour les
   comptes qui ne voient pas les rétrocessions. Données toutes fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Bilan','Honoraires','EMPTY','utilisateurConnecte','retroFacturesDe','retroFactureHT','avecRetroFactures','factureEcheance',
  'factureStatut','facturesEmisesCP','majFactureEmise','retirerFactureEmise','ajouterFactureHono','ajouterFactureRetro','retroSituation',
  'facturationHonoPrevue','facturationRetroPrevue','choisirDateFacturation','dateFinLot','moisPeriodicite','fraisMois','fraisCoutAnnuel',
  'occurrencesFrais','opTTC','opTVA','opSens','opEstCA','soldeAu','fluxReels','caFactureHT','tresorerieMois','creancesDettes','syntheseDaf',
  'previsionnel','dateCellule','tauxCellule','dafDepuisClasseur','rapprocherRecettesDaf','appliquerImportDaf','lireXlsx','zipEcrire',
  'xlsxGrille','achatDepuisLot','majDaf','dafDe','facturesEmisesXlsx','journalDafXlsx','today','categorieEcheance']);
const MOI='patron@example.fr', AUTRE='collegue@example.fr';
const JOUR='2027-01-15';
const chA={id:'cA',nom:'Maison Fictive A',client:'M. Fictif',tva:10,honorairesMontant:10000,typeTravaux:'neuf',
  docs:{contrat_moe:{fait:true,date:'2026-10-01'}},
  honoFactures:[{id:'f1',montant:1000,date:'2027-01-05',numero:'F-2027-0001',libelle:'Phase 1'},
    {id:'f2',montant:1000,date:'2026-11-01',numero:'F-2026-0009',payeeLe:'2026-11-20'}],
  jalons:[
    {id:'j1',label:'Obtention du permis de construire',prevue:'2027-03-10'},
    {id:'j2',label:'Ouverture de chantier (DROC)',prevue:'2027-04-01',duree:1},
    {id:'j3',label:'Élévation des murs',corps:'Gros œuvre',prevue:'2027-05-01',duree:10},
    {id:'j4',label:'Réseaux électriques',corps:'Électricité',prevue:'2027-06-01',duree:4},
    {id:'j5',label:"Hors d'eau — hors d'air",prevue:'2027-07-01',duree:1},
    {id:'j6',label:'Cloisons de distribution',corps:'Cloisons / plâtrerie',prevue:'2027-08-01',duree:5},
    {id:'j7',label:'Finitions électriques',corps:'Électricité',prevue:'2027-09-20',duree:1},
    {id:'j8',label:'Nettoyage de fin de chantier',prevue:'2027-10-01',duree:1},
    {id:'j9',label:'Réception des travaux',prevue:'2027-10-15',duree:1}]};
const chB={id:'cB',nom:'Rénovation Fictive B',client:'Mme Fictive',honorairesMontant:5000,typeTravaux:'renovation',
  dateOuverture:'2027-02-01',delaiPrevu:120,honoFactures:[]};
const ART={id:'a1',nom:'SARL Électro Fictive'};
const m1={id:'m1',chantierId:'cA',lot:'ÉLECTRICITÉ',artisanId:'a1',montantHT:20000,retroPct:5,statut:'signe',
  factures:[{id:'af1',montant:8000,date:'2027-01-10'}],facture:8000};
const m2={id:'m2',chantierId:'cA',lot:'PLOMBERIE',montantHT:10000,retroPct:4,retroFacture:150,retroLien:'https://drive.google.com/file/d/ancien/view',factures:[]};
const base=extra=>({...M.EMPTY,chantiers:[chA,chB],artisans:[ART],marches:[m1,m2],commandes:[],...(extra||{})});
const texte=el=>norm(texteInst(el));
const somme=(L,f)=>Math.round(L.reduce((s,x)=>s+f(x),0)*100)/100;

(async()=>{
/* 1. les factures de rétrocession d'un lot : l'ancienne saisie reste lisible */
{
  const L=M.retroFacturesDe(m2);
  chk(L.length===1&&L[0].avant&&L[0].montant===150&&L[0].date===''&&L[0].lien===m2.retroLien,
    'rétrocession facturée d’avant : une ligne « saisie d’avant », non datée, avec son fichier');
  chk(M.retroFacturesDe(m1).length===0&&M.retroFactureHT(m2)===150,'sans facture : rien ; total d’avant : 150 €');
  const d=M.ajouterFactureRetro(base(),'marche','m2',{montant:200,date:'2027-01-12',numero:'R-1'});
  const x=d.marches.find(y=>y.id==='m2');
  chk(x.retroFactures.length===2&&x.retroFactures[0].avant&&x.retroFacture===350&&M.retroFactureHT(x)===350,
    'une nouvelle facture : l’ancienne saisie passe dans la liste, le total retroFacture suit (350 €)');
  const fe=M.facturesEmisesCP(d,true).find(f=>f.nature==='retro'&&f.numero==='R-1');
  const d2=M.retirerFactureEmise(d,fe);
  chk(d2.marches.find(y=>y.id==='m2').retroFacture===150,'retirer une facture : le total redescend');
}
/* 2. échéance et statut */
{
  chk(M.factureEcheance({date:'2027-01-05'},15)==='2027-01-20'&&M.factureEcheance({date:'2027-01-05',echeanceLe:'2027-02-01'},15)==='2027-02-01',
    'échéance : date + 15 jours d’office, celle saisie sinon');
  chk(M.factureStatut({date:'2027-01-05'},15,JOUR)==='attente'&&M.factureStatut({date:'2026-12-01'},15,JOUR)==='retard'
    &&M.factureStatut({date:'2026-12-01',payeeLe:'2026-12-10'},15,JOUR)==='encaissee'&&M.factureStatut({},15,JOUR)==='nondatee',
    'statut : en attente, en retard, encaissée, non datée');
}
/* 3. toutes les factures émises par CP */
{
  const L=M.facturesEmisesCP(base(),true), S=M.facturesEmisesCP(base(),false);
  chk(L.length===3&&S.length===2&&S.every(f=>f.nature==='honoraires'),'3 factures (2 d’honoraires, 1 rétrocession d’avant) ; sans rétro : les honoraires seuls');
  const f1=L.find(f=>f.id==='f1');
  chk(f1.taux===20&&f1.ttc===1200&&f1.echeance==='2027-01-20','honoraires à 20 % même si le chantier est à 10 % ; échéance à 15 jours');
  chk(L[0].date>=L[1].date&&L[L.length-1].date==='','la plus récente d’abord, la saisie non datée à la fin');
  const d=M.majFactureEmise(base(),f1,{payeeLe:'2027-01-12'});
  chk(d.chantiers[0].honoFactures.find(f=>f.id==='f1').payeeLe==='2027-01-12'&&d.chantiers[0].honoFactures.find(f=>f.id==='f2').payeeLe==='2026-11-20',
    'encaisser une facture : seule sa date d’encaissement change');
}
/* 4. la rétrocession : due, exigible, à venir */
{
  const s=M.retroSituation(m1);
  chk(s.du===1000&&s.exigible===400&&s.maintenant===400&&s.aVenir===600&&s.reste===1000,
    'rétrocession : 5 % de 20 000 = 1 000 dus, 400 exigibles (8 000 déjà facturés par l’entreprise), 600 à venir');
  const s2=M.retroSituation({...m1,retroFactures:[{id:'r',montant:500,date:'2027-01-12'}]});
  chk(s2.maintenant===0&&s2.aVenir===500&&s2.reste===500,'déjà facturée au-delà de l’exigible : rien tout de suite, le reste à venir');
}
/* 5. l'échéancier des honoraires, daté par le planning */
{
  const L=M.facturationHonoPrevue(chA,base(),JOUR);
  chk(L.length===8&&somme(L,x=>x.ht)===8000,'10 000 € d’honoraires, 2 000 facturés : les 8 phases suivantes, 8 000 € à facturer');
  chk(L[0].libelle.startsWith('Phase 3/10')&&L[0].date==='2027-04-01'&&/ouverture de chantier/.test(L[0].source),
    'phase 3 (OS de démarrage) : à l’ouverture de chantier du planning');
  const p=n=>L.find(x=>x.libelle.startsWith('Phase '+n+'/'));
  chk(p(6).date==='2027-05-10'&&p(7).date==='2027-07-01'&&p(8).date==='2027-08-05'&&p(9).date==='2027-10-01'&&p(9).ht===1500&&p(10).date==='2027-10-15'&&p(10).ht===500,
    'fin de maçonnerie, hors d’eau, cloisons, achèvement (15 %) et réception (5 %) : fins de jalons du planning');
  const L2=M.facturationHonoPrevue({...chA,honoFactures:[...chA.honoFactures,{id:'f3',montant:500,date:'2027-01-10'}]},base(),JOUR);
  chk(L2[0].libelle.startsWith('Phase 3/10')&&L2[0].ht===500,'le déjà facturé couvre les premières phases dans l’ordre (phase 3 : reste 500)');
  const d=M.choisirDateFacturation(base(),'cA','h2','2027-03-15');
  const L3=M.facturationHonoPrevue(d.chantiers[0],d,JOUR);
  chk(L3[0].date==='2027-03-15'&&L3[0].source==='date choisie','une date choisie à la main l’emporte, gardée sur le chantier');
  const d2=M.choisirDateFacturation(d,'cA','h2','');
  chk(!('h2' in d2.chantiers[0].facturationDates),'effacer la date choisie : retour au planning');
  const B=M.facturationHonoPrevue(chB,base(),JOUR);
  chk(somme(B,x=>x.ht)===5000,'rénovation : 5 000 € répartis');
  chk(B[0].date===JOUR&&B[0].source==='contrat signé','signature sans date de contrat : à facturer maintenant');
  chk(B.filter(x=>!x.date).length===3,'avant-projet, dépôt, signature des marchés : rien pour les dater, « à dater »');
  const pr=B.filter(x=>/Direction de l/.test(x.libelle));
  chk(pr.length===5&&pr.every(x=>x.ht===600)&&pr[0].date==='2027-02-28'&&pr[4].date==='2027-06-30',
    'direction des travaux (60 %) : au prorata, fin de chaque mois de l’ouverture à la réception');
  chk(B[B.length-1].date==='2027-06-01','réception : fin des travaux prévue (ouverture + délai)');
}
/* 6. les rétrocessions à facturer */
{
  const R=M.facturationRetroPrevue(base(),JOUR);
  const rx=R.find(x=>x.cle==='rx:m1'), rv=R.find(x=>x.cle==='rv:m1'), r2=R.find(x=>x.cle==='rv:m2');
  chk(rx&&rx.ht===400&&rx.date===JOUR&&rv&&rv.ht===600&&rv.date==='2027-09-20'&&/fin du lot/.test(rv.source),
    'rétro : 400 exigibles tout de suite, 600 à la fin du lot ÉLECTRICITÉ (dernier jalon de son corps d’état)');
  chk(r2&&r2.ht===250&&r2.date==='2027-10-15','lot sans jalon : le reste à la réception du chantier');
  chk(M.dateFinLot(chA,'Électricité')==='2027-09-20'&&M.dateFinLot(chA,'Couverture')==='','fin d’un lot : par son corps d’état');
}
/* 7. frais fixes */
{
  chk(M.moisPeriodicite('trimestrielle',2).join()==='2,5,8,11'&&M.moisPeriodicite('annuelle',6).join()==='6'&&M.moisPeriodicite('mensuelle').length===12,
    'périodicités : trimestrielle depuis février, annuelle, mensuelle');
  const f={montant:100,jour:31,mois:[1,2,3,4,5,6,7,8,9,10]};
  chk(M.fraisCoutAnnuel(f)===1000,'10 prélèvements par an : 1 000 €');
  const O=M.occurrencesFrais(f,'2027-01-15','2027-12-31');
  chk(O.length===10&&O[0].date==='2027-01-31'&&O[1].date==='2027-02-28'&&O[9].date==='2027-10-31','jour 31 : fin février le 28 ; pas de novembre ni décembre');
  chk(M.occurrencesFrais({...f,fin:'2027-03-31'},'2027-01-15','2027-12-31').length===3,'frais arrêté fin mars : 3 prélèvements');
}
/* 8. journal, solde réel */
{
  const ops=[{id:'o1',date:'2027-01-08',type:'depense',categorie:'Fournitures de bureau',ht:100,tva:20,payeLe:'2027-01-10'},
    {id:'o2',date:'2027-01-09',type:'depense',categorie:'Restauration professionnelle',ht:50,tva:10,tvaMontant:6.5,payeLe:'2027-01-09'},
    {id:'o3',date:'2027-01-02',type:'interne',categorie:'Apport compte courant associé',ht:2000,tva:0,payeLe:'2027-01-02'},
    {id:'o4',date:'2027-01-03',type:'recette',categorie:'Apport compte courant associé',ht:500,tva:0,payeLe:'2027-01-03'},
    {id:'o5',date:'2027-01-11',type:'recette',categorie:'Subvention',ht:300,tva:0,payeLe:'2027-01-11'},
    {id:'o6',date:'2027-01-12',type:'depense',categorie:'Étude thermique RE2020',ht:800,tva:20,echeanceLe:'2027-02-10'}];
  chk(M.opTTC(ops[0])===120&&M.opTTC(ops[1])===56.5&&M.opSens(ops[2])===1&&M.opSens({type:'interne',categorie:"TVA reversée à l'État"})===-1,
    'opération : TTC au taux, TVA réelle d’un ticket, sens d’un mouvement interne');
  chk(!M.opEstCA(ops[3])&&M.opEstCA(ops[4]),'un apport en compte courant, même saisi « Recette », n’est pas du chiffre d’affaires');
  let d=M.majDaf(base(),{soldeOuverture:10000,soldeLe:'2027-01-01',operations:ops});
  const f1=M.facturesEmisesCP(d,true).find(f=>f.id==='f1');
  d=M.majFactureEmise(d,f1,{payeeLe:'2027-01-12'});
  chk(M.soldeAu(d,'2027-01-31')===10000-120-56.5+2000+500+300+1200,'solde fin janvier : ouverture + entrées − sorties (la facture encaissée comprise, celle de novembre avant le solde non)');
  chk(M.soldeAu(d,'2026-12-31')===null&&M.soldeAu(M.majDaf(base(),{}),JOUR)===null,'avant la date du solde, ou sans solde saisi : inconnu');
  const T=M.tresorerieMois(d,2027);
  chk(T[0].entrees===4000&&T[0].sorties===176.5&&T[0].solde===M.soldeAu(d,'2027-01-31')&&T[0].ca===1300,
    'mois par mois : encaissé, payé, solde de fin de mois, CA HT facturé (honoraires 1 000 + subvention 300)');
  chk(T[0].tvaCollectee===200&&Math.abs(T[0].tvaDeductible-26.5)<0.001,'TVA collectée sur les encaissements, déductible sur les paiements');
  const cd=M.creancesDettes(d,JOUR);
  chk(cd.dettes===960&&cd.creances===0,'dettes : la dépense en attente (960 TTC) ; créances : aucune (f1 encaissée)');
  const S=M.syntheseDaf(d,'2027-01-01','2027-12-31');
  chk(S.ca===1300&&S.achats===800&&S.variables===150&&S.resultat===350&&S.provision===87.5&&S.net===262.5,
    'synthèse : CA, achats directs, charges variables, résultat, provision de 25 % d’office');
}
/* 9. le prévisionnel */
{
  let d=M.majDaf(base(),{soldeOuverture:10000,soldeLe:'2027-01-01',
    operations:[{id:'o6',date:'2027-01-12',type:'depense',categorie:'Étude thermique RE2020',ht:800,tva:20,echeanceLe:'2027-02-10'}],
    fraisFixes:[{id:'ff1',libelle:'Logiciel fictif',montant:100,jour:5,mois:[1,2,3,4,5,6,7,8,9,10,11,12]}],
    echeances:[{id:'e1',date:'2027-03-24',obligation:'Acompte de TVA',montant:500,statut:'a_faire'},
      {id:'e2',date:'2027-02-15',obligation:'Déjà réglée',montant:300,statut:'regle',regleLe:'2027-02-10'}]});
  const P=M.previsionnel(d,JOUR,12);
  chk(P.mois.length===12&&P.mois[0].cle==='2027-01'&&P.mois[11].cle==='2027-12'&&P.soldeActuel===10000,'12 mois à partir de ce mois-ci, depuis le solde d’aujourd’hui');
  const jan=P.mois[0], fev=P.mois[1], mar=P.mois[2];
  chk(jan.items.some(x=>x.genre==='encaissement'&&x.fe&&x.fe.id==='f1'&&x.dateEffet==='2027-01-20'),'la facture en attente : encaissée à son échéance');
  chk(jan.items.some(x=>x.genre==='facturation'&&x.prev.cle==='rx:m1'&&x.montant===400),'la rétrocession exigible : à facturer ce mois-ci');
  chk(fev.items.some(x=>x.frais&&x.dateEffet==='2027-02-05')&&!jan.items.some(x=>x.frais),'frais fixe du 5 : rien en janvier (déjà passé), le 5 février');
  chk(fev.items.some(x=>x.op&&x.montant===960)&&mar.items.some(x=>x.ech&&x.montant===500)&&!P.mois.some(m=>m.items.some(x=>x.ech&&x.ech.id==='e2')),
    'dépense en attente à son échéance, échéance fiscale à payer, pas celle déjà réglée');
  chk(P.nonDates.length===3&&P.nonDates.every(x=>x.chantierId==='cB'),'les échéances sans date sont à part, « à dater »');
  let s=10000,ok=true;for(const m of P.mois){s=Math.round((s+m.entrees-m.sorties)*100)/100;if(m.solde!==s)ok=false}
  chk(ok,'le solde de chaque mois enchaîne les entrées et sorties prévues');
  const avril=P.mois[3];
  const encAvril=avril.items.filter(x=>x.genre==='encaissement'&&x.prev&&x.prev.chantierId==='cA'&&/Phase [345]\//.test(x.prev.libelle));
  chk(somme(avril.items.filter(x=>x.genre==='facturation'&&x.prev.chantierId==='cA'),x=>x.montant)===3000&&encAvril.length===3&&encAvril.every(x=>x.dateEffet==='2027-04-16'),
    'avril : 3 phases de la maison A à facturer le 1er (3 000 HT), encaissées le 16 avril');
  const enc=P.mois.flatMap(m=>m.items).filter(x=>x.genre==='encaissement'&&x.prev&&/Phase 3\//.test(x.prev.libelle));
  chk(enc.length===1&&enc[0].dateEffet==='2027-04-16'&&enc[0].montant===1200,'phase 3 : facturée le 1er avril, encaissée à 15 jours, TTC à 20 %');
}
/* 10. la grille Excel : une cellule vide mise en forme ne prend plus la valeur de sa voisine */
{
  const g=M.xlsxGrille('<sheetData><row r="1"><c r="A1" s="1"/><c r="B1" t="s"><v>0</v></c></row><row r="2" s="3"/><row r="3"><c r="C3"><v>5</v></c></row></sheetData>',['Texte']);
  chk(g[0][0]===''&&g[0][1]==='Texte'&&g[1].length===0&&g[2][2]==='5','cellule et ligne vides fermées sur elles-mêmes : lues vides, la voisine garde sa valeur');
}
/* 11. reprendre le tableau DAF */
const enc=new TextEncoder();
const cell=(ref,v,style)=>v===null?'<c r="'+ref+'" s="'+(style||4)+'"/>':typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>'
  :'<c r="'+ref+'" t="inlineStr"><is><t>'+String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</t></is></c>';
const feuille=lignes=>'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
  +lignes.map(([r,cells])=>cells?'<row r="'+r+'">'+cells.map(([c,v])=>cell(c+r,v)).join('')+'</row>':'<row r="'+r+'" s="2"/>').join('')+'</sheetData></worksheet>';
const classeur=feuilles=>M.zipEcrire([
  {nom:'[Content_Types].xml',data:enc.encode('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')},
  {nom:'xl/workbook.xml',data:enc.encode('<?xml version="1.0"?><workbook><sheets>'+feuilles.map((f,i)=>'<sheet name="'+f.nom.replace(/&/g,'&amp;')+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>')},
  ...feuilles.map((f,i)=>({nom:'xl/worksheets/sheet'+(i+1)+'.xml',data:enc.encode(feuille(f.lignes))}))],{utf8:true});
const ser=iso=>{const[y,m,d]=iso.split('-').map(Number);return (Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000};
const DAF=classeur([
  {nom:'Sommaire',lignes:[[1,[['A','Fictif']]]]},
  {nom:'Journal des Opérations',lignes:[[1,[['A','JOURNAL']]],[3],
    [4,[['A','ID'],['B','Date'],['C','Client / Fournisseur'],['D','Projet / Mission'],['E','Type'],['F','Catégorie'],['G','Description'],['H','Montant HT'],
      ['I','Taux TVA'],['J','Montant TVA'],['K','Montant TTC'],['L',"Date d'échéance"],['M','Statut paiement'],['N','Date encaissement / décaissement réel'],
      ['O','Nature de charge'],['P','TVA réelle (€)\nTickets multi-taux']]],
    [5,[['A',1],['B',ser('2027-01-02')],['C','Associé fictif'],['D',null],['E','Mouvement interne'],['F','Apport en capital social'],['G','Capital'],['H',1000],['I',0],['J',0],['K',1000],['L',null],['M','Payé'],['N',ser('2027-01-02')],['O','Mouvement interne']]],
    [6,[['A',2],['B',ser('2027-01-08')],['C','Papeterie fictive'],['E','Dépense'],['F','Fournitures de bureau'],['H',100],['I',0.2],['J',20],['K',120],['M','Payé'],['N',ser('2027-01-09')],['O','Charge variable']]],
    [7,[['A',3],['B',ser('2027-01-09')],['C','Restaurant fictif'],['E','Dépense'],['F','Restauration professionnelle'],['H',50],['I',0.1],['J',5],['K',56.5],['M','Payé'],['N',ser('2027-01-09')],['O','Charge variable'],['P',6.5]]],
    [8,[['A',4],['B',ser('2027-01-10')],['C','M. Fictif'],['D','Maison Fictive A'],['E','Recette'],['F','Honoraires MOE - Phase PRO/DCE'],['G','F-2027-0001 - phase 1'],['H',1000],['I',0.2],['J',200],['K',1200],['L',ser('2027-01-20')],['M','Payé'],['N',ser('2027-01-18')]]],
    [9,[['A',5],['B',ser('2026-11-03')],['C','M. Fictif'],['E','Recette'],['F','Honoraires MOE - Phase DET'],['H',1000],['I',0.2],['K',1200],['M','Payé'],['N',ser('2026-11-21')]]],
    [10,[['A',6],['B',ser('2027-01-11')],['C','Région fictive'],['E','Recette'],['F','Subvention'],['H',300],['I',0],['K',300],['M','En attente'],['L',ser('2027-02-11')]]],
    [11,[['A',7],['B',ser('2027-01-12')],['E','Dépense'],['F','Divers'],['H',0],['K',0]]],
    [12,[['A','TOTAL'],['H',2450]]]]},
  {nom:'Frais & IK',lignes:[[1,[['A','FRAIS FIXES']]],[3,[['A','1 — ÉCHÉANCIER DES FRAIS FIXES']]],
    [4,[['A','Libellé'],['B','Catégorie'],['C','Périodicité'],['D','Jour prélèvement'],['E','Montant unitaire'],['F','Nb / an'],['G','Coût annuel']]],
    [5,[['A','Assurance fictive'],['B','Assurance'],['C','Mensuelle'],['D',6],['E',300],['F',10],['G',3000]]],
    [6,[['A','Logiciel fictif'],['B','Logiciel'],['C','Mensuelle'],['D',1],['E',50],['F',12],['G',600]]],
    [7,[['A','Cotisation fictive'],['B','Cotisations'],['C','Annuelle'],['D',15],['E',400],['F',1]]],
    [8],[20,[['A','TOTAL FRAIS FIXES ANNUELS'],['G',4000]]],[23,[['A','2 — SUIVI KILOMÉTRIQUE']]]]},
  {nom:'Suivi de Trésorerie',lignes:[[1,[['A','SUIVI']]],[3,[['A','Année :'],['B',2027],['C',null],['D',"Solde bancaire d'ouverture :"],['E',5000]]]]},
  {nom:'TVA',lignes:[[32,[['A','Exercice du'],['C',ser('2027-01-02')],['D','au'],['E',ser('2027-12-31')]]]]},
  {nom:'Échéancier Fiscal',lignes:[[5,[['A','Date limite'],['B','Obligation'],['C','Formulaire'],['D','Période concernée'],['E','Montant'],['F','Statut'],['G','Date règlement'],['H','Notes']]],
    [6,[['A',ser('2027-07-24')],['B','Acompte de TVA n° 1'],['C','3514'],['D','1er semestre'],['E',0],['F','À faire'],['G',null],['H','Note fictive']]],
    [7,[['A',ser('2027-12-15')],['B','Cotisation CFE'],['C','Avis en ligne'],['E',450],['F','À faire']]]]},
  {nom:'Synthèse & Fiscalité',lignes:[[3,[['A','Taux provision sociale & fiscale :'],['C',0.25],['J','Objectif CA annuel :'],['L',80000]]]]},
]);
{
  const F=await M.lireXlsx(new File([Buffer.from(DAF)],'daf_fictif.xlsx'));
  const lu=M.dafDepuisClasseur(F);
  chk(lu.operations.length===6,'journal : 6 opérations (ligne à zéro et ligne TOTAL ignorées)');
  const o=n=>lu.operations[n];
  chk(o(0).date==='2027-01-02'&&o(0).type==='interne'&&o(0).payeLe==='2027-01-02'&&o(0).tiers==='Associé fictif'&&o(0).projet==='',
    'date Excel lue en jour exact, type, payé le ; une cellule vide mise en forme reste vide');
  chk(o(1).tva===20&&o(1).ht===100&&M.opTTC(o(1))===120&&o(2).tvaMontant===6.5&&M.opTTC(o(2))===56.5,'taux 0,2 → 20 % ; TVA réelle d’un ticket gardée');
  chk(o(5).payeLe===''&&o(5).echeanceLe==='2027-02-11','recette en attente : pas de date d’encaissement, son échéance');
  chk(lu.fraisFixes.length===3&&lu.fraisFixes[0].mois.join()==='1,2,3,4,5,6,7,8,9,10'&&lu.fraisFixes[1].mois.length===12&&lu.fraisFixes[2].periodicite==='annuelle',
    'frais fixes : 10 prélèvements par an, mensuel, annuel (le tableau s’arrête au TOTAL)');
  chk(lu.alertes.some(a=>/Assurance fictive.*10 prélèvements/.test(a))&&lu.alertes.some(a=>/Cotisation fictive.*annuelle/.test(a)),'ce qui est supposé est dit, à vérifier');
  chk(lu.echeances.length===2&&lu.echeances[0].date==='2027-07-24'&&lu.echeances[0].formulaire==='3514'&&lu.echeances[0].statut==='a_faire'&&lu.echeances[1].montant===450&&lu.echeances[0].notes==='Note fictive',
    'échéancier fiscal : date, formulaire, montant, statut, notes');
  chk(lu.reglages.soldeOuverture===5000&&lu.reglages.soldeLe==='2027-01-01'&&lu.reglages.provisionPct===25&&lu.reglages.objectifCA===80000
    &&lu.reglages.exerciceDebut==='2027-01-02'&&lu.reglages.exerciceFin==='2027-12-31','réglages : solde d’ouverture de l’année, provision, objectif, exercice');
  const R=M.rapprocherRecettesDaf(base(),lu.operations);
  chk(R.length===2&&R.some(r=>r.fe.id==='f1'&&r.mode==='numero')&&R.some(r=>r.fe.id==='f2'&&r.mode==='montant')&&!R.some(r=>r.op.categorie==='Subvention'),
    'recettes rapprochées des factures saisies : par numéro, sinon par montant à un mois près ; la subvention reste au journal');
  lu.rapprochements=R;
  const d0=M.majDaf(base(),{provisionPct:30});
  const choix={rapprocher:new Set(R.map(r=>r.op.id)),operations:true,frais:true,echeances:true,reglages:true};
  const {data:d1,bilan}=M.appliquerImportDaf(d0,lu,choix);
  const D=M.dafDe(d1);
  chk(D.operations.length===4&&!D.operations.some(x=>/^Honoraires/.test(x.categorie)),'journal : 4 opérations ajoutées, les 2 recettes d’honoraires n’y vont pas (déjà des factures)');
  chk(d1.chantiers[0].honoFactures.find(f=>f.id==='f1').payeeLe==='2027-01-18'&&d1.chantiers[0].honoFactures.find(f=>f.id==='f2').payeeLe==='2026-11-20',
    'la facture rapprochée prend la date d’encaissement du classeur ; celle qui en avait une la garde');
  chk(D.soldeOuverture===5000&&D.provisionPct===30&&bilan.gardes.includes('taux de provision')&&D.objectifCA===80000&&D.fraisFixes.length===3&&D.echeances.length===2,
    'réglages repris seulement là où rien n’est saisi (la provision à 30 % reste) ; frais et échéances ajoutés');
  const lu2=M.dafDepuisClasseur(F);lu2.rapprochements=M.rapprocherRecettesDaf(d1,lu2.operations);
  const {data:d2,bilan:b2}=M.appliquerImportDaf(d1,lu2,{...choix,rapprocher:new Set(lu2.rapprochements.map(r=>r.op.id))});
  const D2=M.dafDe(d2);
  chk(b2.frais===0&&b2.echeances===0&&D2.fraisFixes.length===3&&D2.echeances.length===2,'second import du même classeur : ni frais ni échéance en double');
  chk(D2.operations.length===4&&b2.operations===0,'second import : les opérations déjà importées sont reconnues, les recettes encore rapprochées de leurs factures ; rien en double');
  const nonCoche=M.appliquerImportDaf(d0,lu,{...choix,rapprocher:new Set()});
  chk(M.dafDe(nonCoche.data).operations.length===6,'rapprochement décoché : la recette va au journal');
  chk(M.dafDepuisClasseur([{nom:'Autre',lignes:[['x']]}]).operations.length===0,'un autre classeur : rien n’est lu');
}
/* 12. exports Excel */
{
  const x=M.facturesEmisesXlsx(M.facturesEmisesCP(base(),true),JOUR), j=M.journalDafXlsx([{date:'2027-01-08',type:'depense',categorie:'Divers',ht:10,tva:20}]);
  const F=await M.lireXlsx(new File([Buffer.from(x)],'f.xlsx')), G=await M.lireXlsx(new File([Buffer.from(j)],'j.xlsx'));
  chk(F[0].lignes.length===4&&F[0].lignes[0][0]==='Date'&&F[0].lignes.some(l=>l[11]==='Saisie d’avant, non datée'),'export des factures : une ligne par facture, avec son statut');
  chk(G[0].lignes[1][9]==='12','export du journal : TTC calculé');
}
/* 13. l'écran : comptes et masquage */
{
  const d=base({retroReservees:[MOI]});
  const rendre=(qui,data)=>{M.utilisateurConnecte(qui);let tr;let cur=data;
    const props=()=>({data:cur,open(){},save:x=>{cur=x;TR.act(()=>tr.update(React.createElement(M.Bilan,props())))}});
    TR.act(()=>{tr=TR.create(React.createElement(M.Bilan,props()))});return {tr,get data(){return cur}}};
  const a=rendre(AUTRE,d), ta=texte(a.tr.root);
  chk(/FACTURES ÉMISES/.test(ta)&&!/rétrocession|Rétrocession|Trésorerie|Prévisionnel|Journal/.test(ta),'un autre compte : les factures d’honoraires seules, ni rétrocession, ni trésorerie, ni prévisionnel');
  chk(!/Budget client|Total engagé|Coût de l’ouvrage|Engagé auprès des artisans/.test(ta),'les chiffres des chantiers ont quitté l’onglet');
  TR.act(()=>a.tr.unmount());
  const b=rendre(MOI,d), tb=texte(b.tr.root);
  chk(/Rétrocession/.test(tb)&&['Factures émises','Prévisionnel','Trésorerie','Journal','Frais fixes','Échéances fiscales'].every(l=>tb.includes(l)),
    'le compte autorisé : rétrocessions et les six rubriques');
  const bouton=re=>b.tr.root.findAll(n=>n.type==='button'&&re.test(texteInst(n)));
  TR.act(()=>bouton(/^Encaissée aujourd’hui$/)[0].props.onClick());
  const payees=b.data.chantiers[0].honoFactures.filter(f=>f.payeeLe===M.today());
  chk(payees.length===1,'« Encaissée aujourd’hui » : la facture prend la date du jour');
  for(const l of ['Prévisionnel','Trésorerie','Journal','Frais fixes','Échéances fiscales']){
    TR.act(()=>bouton(new RegExp('^'+l+'$'))[0].props.onClick());
    const t=texte(b.tr.root);
    chk(t.length>200,'rubrique « '+l+' » : s’affiche');
  }
  TR.act(()=>bouton(/^Trésorerie$/)[0].props.onClick());
  chk(/Reprendre le tableau DAF/.test(texte(b.tr.root))&&/solde à saisir/.test(texte(b.tr.root)),'Trésorerie : reprise du tableau DAF proposée ; sans solde, « solde à saisir »');
  TR.act(()=>b.tr.unmount());
  /* ajouter une facture de rétrocession depuis FINANCES */
  const c=rendre(MOI,base());
  const bc=re=>c.tr.root.findAll(n=>n.type==='button'&&re.test(texteInst(n)));
  TR.act(()=>bc(/^\+ Rétrocession$/)[0].props.onClick());
  chk(/exigible maintenant/.test(texte(c.tr.root)),'nouvelle facture de rétrocession : l’exigible est dit');
  const montant=c.tr.root.findAll(n=>n.type==='input'&&n.props.type==='number'&&n.props.step==='0.01')[0];
  chk(montant.props.value==='400','montant proposé : la rétrocession exigible (400)');
  TR.act(()=>bc(/^Enregistrer la facture$/)[0].props.onClick());
  const x1=c.data.marches.find(m=>m.id==='m1');
  chk(x1.retroFactures.length===1&&x1.retroFacture===400&&x1.retroFactures[0].date===M.today(),'enregistrée sur le lot, total retroFacture tenu');
  TR.act(()=>c.tr.unmount());
}
/* 14. l'onglet Honoraires du chantier : échéance et encaissement */
{
  M.utilisateurConnecte(MOI);
  let tr;TR.act(()=>{tr=TR.create(React.createElement(M.Honoraires,{data:base(),ch:chA,save(){}}))});
  const t=texte(tr.root);
  chk(/ÉCHÉANCE \(À 15 JOURS\)/.test(t)&&/ENCAISSÉE LE/.test(t)&&!/Encaissé :/.test(t),'Honoraires : échéance à 15 jours et date d’encaissement par facture ; « Encaissé » (faux) devient « Facturé »');
  const champs=tr.root.findAll(n=>n.type==='input'&&n.props.type==='date');
  chk(champs.some(n=>n.props.value==='2027-01-20'),'échéance proposée : date + 15 jours');
  TR.act(()=>tr.unmount());
  const d=M.ajouterFactureRetro(base(),'marche','m1',{montant:100,date:'2027-01-12'});
  TR.act(()=>{tr=TR.create(React.createElement(M.Honoraires,{data:d,ch:chA,save(){}}))});
  chk(/1 facture/.test(texte(tr.root)),'rétrocession facturée facture par facture : le total se lit, le nombre de factures est dit');
  TR.act(()=>tr.unmount());
}
/* 15. un lot passé en achat garde ses factures de rétrocession */
{
  const m={...m1,retroFactures:[{id:'r1',montant:100,date:'2027-01-12'}],retroFacture:100,retroLien:'https://x'};
  const c=M.achatDepuisLot(base(),m);
  chk(c.retroFactures.length===1&&c.retroFacture===100&&c.retroLien==='https://x','lot → achat : rétrocession facturée et fichier suivent');
}
/* 16. une échéance fiscale reportée au journal */
{
  chk(M.categorieEcheance('Acompte de TVA n° 1').categorie==="TVA reversée à l'État"&&M.categorieEcheance("Solde d'IS").categorie==='Acompte IS'
    &&M.categorieEcheance('Cotisation CFE').type==='depense','échéance → catégorie du journal : TVA, IS, autre');
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
