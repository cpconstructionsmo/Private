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
  'xlsxGrille','achatDepuisLot','majDaf','dafDe','facturesEmisesXlsx','journalDafXlsx','today','categorieEcheance',
  'analyserRecettesDaf','dateFinTravaux','lotVersAchat','suiviChantiersCsvLignes','JournalDaf','EcheancesFiscales','ChampDate','FacturesEmises',
  'ImportDaf','dafLignesModifiees','dafDejaRepris','facturesAvantCreation','facturesDuJournal','doublonsJournal','rapprocherFactureJournal',
  'planEncaissementRetard','appliquerEncaissementRetard','recettesAClasser','dateCreationCP','opEcheance','honoFactureHT','Tresorerie'],{confirm:m=>REPONSE_CONFIRM(m)});
/* confirm accepte d'office ; un test peut le faire refuser et lire la question */
let REPONSE_CONFIRM=()=>true;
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
  chk(pr.length===5&&pr.every(x=>x.ht===600)&&pr[0].date==='2027-02-28'&&pr[4].date==='2027-06-01',
    'direction des travaux (60 %) : au prorata, fin de chaque mois de l’ouverture à la réception (le dernier, le jour de la réception)');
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
  const onglets=b.tr.root.findAll(n=>n.type==='button'&&n.props.role==='tab').map(n=>texteInst(n));
  chk(/Rétrocession/.test(tb)&&['Factures émises','Trésorerie','Journal','Frais fixes','Échéances fiscales'].every(l=>onglets.includes(l)),
    'le compte autorisé : rétrocessions et les cinq rubriques');
  chk(onglets.length===5&&!onglets.includes('Prévisionnel'),'le prévisionnel est retiré des rubriques (pas au point)');
  const bouton=re=>b.tr.root.findAll(n=>n.type==='button'&&re.test(texteInst(n)));
  TR.act(()=>bouton(/^Encaissée aujourd’hui$/)[0].props.onClick());
  const payees=b.data.chantiers[0].honoFactures.filter(f=>f.payeeLe===M.today());
  chk(payees.length===1,'« Encaissée aujourd’hui » : la facture prend la date du jour');
  for(const l of ['Trésorerie','Journal','Frais fixes','Échéances fiscales']){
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
/* 17. relecture : les honoraires d'avenant — couverts par les factures qui les nomment, sinon à la suite du contrat */
{
  const av={id:'av1',statut:'valide',lignes:[],hono:{mode:'forfait',forfaitHT:1000,sens:1,taux:20,reporteLe:'2026-11-05'}};
  /* rénovation au prorata, avenant facturé sous son nom : rien d'avenant dû, les mensualités suivent */
  const mois=['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
  const chR={id:'cR',nom:'Réno',honorairesMontant:10000,typeTravaux:'renovation',dateOuverture:'2026-07-01',delaiPrevu:365,
    docs:{contrat_moe:{fait:true,date:'2026-03-01'}},avenantsClient:[av],
    honoFactures:[{id:'a',montant:3000,date:'2026-06-01',payeeLe:'2026-06-10'},
      ...mois.map((m,i)=>({id:'m'+i,montant:461.54,date:m+'-28',payeeLe:m+'-28'})),
      {id:'av',montant:1000,date:'2026-11-10',payeeLe:'2026-11-20',libelle:'Honoraires avenant n° 1'}]};
  const L=M.facturationHonoPrevue(chR,base({chantiers:[chR]}),JOUR);
  chk(!L.some(x=>x.choixCle==='hav')&&L[0].choixCle==='h4:2027-01'&&Math.abs(L[0].ht-461.54)<0.01&&L[1].choixCle==='h4:2027-02',
    'avenant déjà facturé sous son nom : plus dû ; janvier puis février au prorata (461,54 €)');
  /* neuf, phase 2 facturée sans date de jalon, avenant pas facturé : il est dû maintenant, la phase 2 n'est pas « à dater » */
  const avJ={...av,hono:{...av.hono,reporteLe:'2027-01-05'}};
  const chN={id:'cN',nom:'Neuf',honorairesMontant:10000,typeTravaux:'neuf',avenantsClient:[avJ],dateOuverture:'2027-04-01',
    docs:{contrat_moe:{fait:true,date:'2026-09-01'}},jalons:[{id:'j',label:'Obtention du permis',prevue:''}],
    honoFactures:[{id:'a',montant:1000,date:'2026-09-05'},{id:'b',montant:1000,date:'2026-11-05'}]};
  const N=M.facturationHonoPrevue(chN,base({chantiers:[chN]}),JOUR);
  chk(N[0].choixCle==='hav'&&N[0].ht===1000&&N[0].date===JOUR&&!N.some(x=>/^Phase 2\//.test(x.libelle)),
    'avenant non facturé : dû aujourd’hui, en tête ; les 2 000 € facturés couvrent les phases 1 et 2');
  /* facture d'avenant sans libellé (« Lire des factures »), postérieure au report : elle règle l'avenant */
  const chL={...chN,honoFactures:[...chN.honoFactures,{id:'c',montant:1000,date:'2027-01-08',numero:'F-2027-001',libelle:''}]};
  const NL=M.facturationHonoPrevue(chL,base({chantiers:[chL]}),JOUR);
  chk(!NL.some(x=>x.choixCle==='hav')&&/^Phase 3\//.test(NL[0].libelle)&&NL[0].date==='2027-04-01','facture sans libellé après le report : l’avenant est réglé, la phase 3 reste en avril');
  const chA2={...chN,honoFactures:[...chN.honoFactures,{id:'c',montant:1000,date:'2026-12-01',libelle:'Honoraires AV-001'}]};
  chk(!M.facturationHonoPrevue(chA2,base({chantiers:[chA2]}),JOUR).some(x=>x.choixCle==='hav'),'« AV-001 » nomme l’avenant, même avant son report');
  /* une facture d'avenant annulée par un avoir qui ne la nomme pas : l'avenant redevient dû */
  const chV={...chN,honoFactures:[{id:'c',montant:1000,date:'2027-01-06',libelle:'Honoraires avenant n° 1'},{id:'d',montant:-1000,date:'2027-01-08',libelle:'Avoir sur F-2027-001'}]};
  const V=M.facturationHonoPrevue(chV,base({chantiers:[chV]}),JOUR);
  chk(V.some(x=>x.choixCle==='hav'&&x.ht===1000)&&Math.abs(somme(V,x=>x.ht)-11000)<0.01,'avoir qui annule la facture d’avenant : avenant dû, total prévu = reste à facturer (11 000 €)');
}
/* 18. le prorata : l'avancement des mois écoulés est dû maintenant ; une date par mois */
{
  const ren={id:'cR',nom:'Réno R',honorairesMontant:10000,typeTravaux:'renovation',dateOuverture:'2026-07-01',delaiPrevu:365,honoFactures:[]};
  const L=M.facturationHonoPrevue(ren,base({chantiers:[ren]}),JOUR).filter(x=>/Direction de l/.test(x.libelle));
  const acq=L.find(x=>/déjà acquis/.test(x.libelle));
  chk(acq&&acq.date==='2026-12-31'&&Math.abs(acq.ht-6*6000/13)<0.02,'rénovation ouverte en juillet : 6 mois sur 13 acquis, dus (datés fin décembre, donc en retard)');
  const der=L[L.length-1];
  chk(der.date==='2026-07-01'.replace('2026','2027')&&Math.abs(somme(L,x=>x.ht)-6000)<0.02,'la dernière mensualité tombe le jour de la réception ; total 6 000');
  const mars=L.find(x=>x.choixCle==='h4:2027-03');
  const d=M.choisirDateFacturation(base({chantiers:[ren]}),'cR',mars.choixCle,'2027-03-15');
  const L2=M.facturationHonoPrevue(d.chantiers[0],d,JOUR).filter(x=>/Direction de l/.test(x.libelle));
  chk(L2.length===L.length&&L2.find(x=>x.choixCle==='h4:2027-03').date==='2027-03-15'&&L2.find(x=>x.choixCle==='h4:2027-04').date==='2027-04-30',
    'la date d’une mensualité ne déplace qu’elle');
}
/* 19. le prévisionnel : une date à venir d'encaissement ou de paiement compte à cette date ; « au-delà » une fois */
{
  const d=M.majDaf(base({chantiers:[{...chA,honoFactures:[{id:'x',montant:1000,date:'2027-01-05',payeeLe:'2027-02-10'}]}],marches:[]}),
    {soldeOuverture:10000,soldeLe:'2027-01-01',operations:[{id:'o',date:'2027-01-10',type:'depense',categorie:'Divers',ht:1000,tva:20,payeLe:'2027-02-05'}]});
  const P=M.previsionnel(d,JOUR,3);
  chk(P.soldeActuel===10000&&P.mois[1].entrees===1200&&P.mois[1].items.some(x=>x.op&&x.montant===1200&&x.genre==='decaissement')
    &&P.mois[1].solde===M.soldeAu(d,'2027-02-28'),'encaissement et paiement notés à une date à venir : dans le prévisionnel à cette date, même solde que la trésorerie');
  const lointain={id:'cL',nom:'Loin',honorairesMontant:1000,typeTravaux:'neuf',honoFactures:[{id:'a',montant:100,date:'2026-10-01'}],jalons:[{id:'j',label:'Obtention du permis',prevue:'2028-06-10'}]};
  const P2=M.previsionnel(M.majDaf(base({chantiers:[lointain],marches:[]}),{}),JOUR,12);
  chk(P2.auDela===P2.auDela&&!P2.mois.some(m=>m.items.some(x=>x.prev&&x.prev.date==='2028-06-10')),'une échéance au-delà de l’horizon n’est pas dans les mois affichés');
  const uneSeule={...lointain,honorairesMontant:100,honoFactures:[]};
}
{
  const E={id:'cU',nom:'U',honorairesMontant:100,typeTravaux:'neuf',honoFactures:[],docs:{contrat_moe:{fait:true,date:'2028-06-10'}}};
  const P=M.previsionnel(M.majDaf(base({chantiers:[E],marches:[]}),{}),JOUR,12);
  const n=M.facturationHonoPrevue(E,base(),JOUR).filter(x=>x.date>'2027-12-31').length;
  chk(P.auDela===n,'« au-delà de l’horizon » : un mouvement par échéance (l’encaissement), pas deux ('+P.auDela+' pour '+n+')');
}
/* 20. frais fixes : tous les mois décochés, aucun prélèvement */
{
  chk(M.fraisMois({periodicite:'mensuelle',mois:[]}).length===0&&M.fraisCoutAnnuel({periodicite:'annuelle',montant:300,mois:[]})===0
    &&M.fraisMois({periodicite:'trimestrielle'}).length===4,'liste de mois vide : aucun prélèvement ; sans liste : la périodicité');
}
/* 21. dates Excel avec heure, texte avec heure */
{
  chk(M.dateCellule('46402.6')==='2027-01-15'&&M.dateCellule('46402.4')==='2027-01-15'&&M.dateCellule('46401.9999999')==='2027-01-15'
    &&M.dateCellule('31/01/2027 18:00')==='2027-01-31','date avec heure : le jour même (ni arrondi au lendemain, ni ligne perdue)');
}
/* 22. lecture du classeur : clé de ligne stable, type et statut, « Payé » sans date */
{
  const J=(lignes)=>classeur([{nom:'Journal des Opérations',lignes:[[4,[['A','Date'],['B','Type'],['C','Catégorie'],['D','Montant HT'],['E','Taux TVA'],
    ['F',"Date d'échéance"],['G','Statut paiement'],['H','Date encaissement / décaissement réel']]],...lignes]}]);
  const L1=[[5,[['A',ser('2027-01-05')],['B','Dépense'],['C','Loyer bureau'],['D',500],['E',0.2],['G','Payé'],['H',ser('2027-01-05')]]],
    [6,[['A',ser('2027-02-05')],['B','Dépense'],['C','Loyer bureau'],['D',500],['E',0.2],['G','Payé'],['H',ser('2027-02-05')]]]];
  const L0=[[5,[['A',ser('2026-12-05')],['B','Dépense'],['C','Loyer bureau'],['D',500],['E',0.2],['G','Payé'],['H',ser('2026-12-05')]]],
    ...L1.map(([r,c])=>[r+1,c])];
  const a=M.dafDepuisClasseur(await M.lireXlsx(new File([Buffer.from(J(L1))],'a.xlsx')));
  const b=M.dafDepuisClasseur(await M.lireXlsx(new File([Buffer.from(J(L0))],'b.xlsx')));
  const srcA=new Set(a.operations.map(o=>o.src));
  chk(b.operations.filter(o=>!srcA.has(o.src)).length===1,'une ligne insérée en tête : au second import, seule elle est nouvelle (clé tenue au contenu)');
  const c=M.dafDepuisClasseur(await M.lireXlsx(new File([Buffer.from(J([
    [5,[['A',ser('2027-01-10')],['B',null],['C','Subvention'],['D',300],['E',0],['G','Payé'],['H',ser('2027-01-10')]]],
    [6,[['A',ser('2027-01-11')],['B','Recette'],['C','Honoraires MOE - Phase DET'],['D',1000],['E',0.2],['G','Encaissé']]],
    [7,[['A',ser('2027-01-05')],['B','Dépense'],['C','Divers'],['D',100],['E',0.2],['F',ser('2099-02-05')],['G','Payé']]],
    [8,[['A',ser('2027-01-05')],['B','Dépense'],['C','Divers'],['D',100],['E',0.2],['F',ser('2099-02-05')],['G','Payé']]]]))],'c.xlsx')));
  chk(c.operations[0].type==='recette'&&c.alertes.some(x=>/type vide, repris de la catégorie/.test(x)),'type vide : celui de la catégorie (subvention = recette), et c’est dit');
  chk(c.operations[1].payeLe==='2027-01-11','statut « Encaissé » sans date réelle : réglé, à la date de la ligne');
  chk(c.operations[2].payeLe==='2027-01-05','« Payé » avec une échéance à venir : payé à la date de la ligne, jamais dans le futur');
  chk(c.operations[2].src!==c.operations[3].src,'deux lignes identiques : deux clés');
}
/* 23. le rapprochement, cas difficiles */
{
  const F=(id,ch,montant,date,numero,payeeLe)=>({id,montant,date,numero:numero||'',...(payeeLe?{payeeLe}:{})});
  const ch1={id:'k1',nom:'Maison Alpha',client:'M. Alpha',honorairesMontant:10000,honoFactures:[F('a1','k1',1000,'2027-01-31','F-10'),F('a2','k1',1000,'2027-02-28','F-11')]};
  const ch2={id:'k2',nom:'Maison Beta',client:'Mme Beta',honorairesMontant:10000,honoFactures:[F('b1','k2',2000,'2027-01-10','F-20'),F('b2','k2',500,'2027-01-20','F-21'),
    F('b3','k2',1000,'2027-01-05','F-30','2027-01-15')]};
  const d=base({chantiers:[ch1,ch2],marches:[]});
  const op=(id,extra)=>({id,src:'daf:'+id,type:'recette',date:'2027-02-10',payeLe:'2027-02-10',ht:1000,tva:20,categorie:'Honoraires MOE - Phase DET',...extra});
  const A=M.analyserRecettesDaf(d,[op('r1'),op('r2',{categorie:'Subvention',ht:1200,tva:0,date:'2027-02-05',payeLe:'2027-02-05'}),
    op('r3',{ht:500,description:'Acompte sur facture F-20',date:'2027-01-25',payeLe:'2027-01-25'}),
    op('r4',{categorie:'Portage commercial',date:'2027-01-28',payeLe:'2027-01-28'}),
    op('r5',{description:'Virement Maison Alpha',date:'2027-03-05',payeLe:'2027-03-05'})]);
  chk(A.ambigus.some(a=>a.op.id==='r1'&&a.candidats.length===2),'deux factures de même montant : la recette attend un choix (ambiguë), rien d’office');
  chk(!A.rapprochements.some(r=>r.op.id==='r2')&&!A.ambigus.some(a=>a.op.id==='r2'),'une subvention de 1 200 € sans TVA n’est pas rapprochée d’une facture de 1 000 € HT / 1 200 € TTC');
  chk(A.ambigus.some(a=>a.op.id==='r3'&&a.candidats[0].numero==='F-20')&&!A.rapprochements.some(r=>r.op.id==='r3'),'numéro cité, montant différent : à vérifier, jamais une autre facture');
  chk(!A.rapprochements.some(r=>r.op.id==='r4'),'une recette d’une autre nature n’est pas rapprochée par le montant (la facture déjà encaissée non plus)');
  chk(A.rapprochements.some(r=>r.op.id==='r5'&&r.fe.id==='a2'),'plusieurs candidates : le chantier cité départage');
  const lu={operations:[op('r1'),op('r6',{ht:750,date:'2027-02-01'})],fraisFixes:[],echeances:[],reglages:{},alertes:[],feuilles:[]};
  Object.assign(lu,M.analyserRecettesDaf(d,lu.operations));
  chk(lu.sansFacture.some(x=>x.op.id==='r6'),'recette d’honoraires sans facture correspondante : dite');
  const choixBase={operations:true,frais:true,echeances:true,reglages:true,rapprocher:new Set()};
  const sans=M.appliquerImportDaf(d,lu,{...choixBase,ambigus:{},sansFacture:new Set(['r6'])});
  chk(M.dafDe(sans.data).operations.length===1&&sans.bilan.ecartees===1,'sans choix, la recette ambiguë n’est pas importée ; celle sans facture va au journal');
  const avec=M.appliquerImportDaf(d,lu,{...choixBase,ambigus:{r1:'h:k1:a1'},sansFacture:new Set()});
  chk(avec.data.chantiers[0].honoFactures.find(f=>f.id==='a1').payeeLe==='2027-02-10'&&M.dafDe(avec.data).operations.length===0
    &&M.dafDe(avec.data).rapprochees.includes('daf:r1'),'facture choisie : rapprochée (encaissée le 10/02), rien au journal, ligne retenue comme reprise');
  const j=M.appliquerImportDaf(d,lu,{...choixBase,ambigus:{r1:'journal'},sansFacture:new Set(['r6'])});
  chk(M.dafDe(j.data).operations.length===2,'« l’ajouter au journal » : au journal');
  /* second import après un rapprochement et une nouvelle facture : rien en double */
  const lu2={...lu,operations:[op('r1')]};Object.assign(lu2,M.analyserRecettesDaf(avec.data,[]));
  const re=M.appliquerImportDaf(avec.data,lu2,{...choixBase,ambigus:{},sansFacture:new Set()});
  chk(M.dafDe(re.data).operations.length===0,'second import : une recette déjà rapprochée ne revient pas au journal');
  /* journal décoché : les rapprochements n'écrivent rien */
  const lu3={operations:[op('r5')],fraisFixes:[],echeances:[],reglages:{},alertes:[],feuilles:[]};Object.assign(lu3,M.analyserRecettesDaf(d,lu3.operations));
  const off=M.appliquerImportDaf(d,lu3,{...choixBase,operations:false,rapprocher:new Set(['r5'])});
  chk(!off.data.chantiers[0].honoFactures.find(f=>f.id==='a2').payeeLe&&off.bilan.rapprochees===0,'journal décoché : aucune facture modifiée');
}
/* 24. fin des travaux : pas de délai par défaut inventé ; lot → achat garde la date de facturation choisie */
{
  chk(M.dateFinTravaux({dateOuverture:'2026-09-01'})===''&&M.dateFinTravaux({dateOuverture:'2026-09-01',delaiPrevu:200})==='2027-03-20',
    'fin des travaux : ouverture + délai seulement si le délai est saisi');
  const d=M.choisirDateFacturation(base(),'cA','r:m2','2027-03-15');
  const {data:d2,commande}=M.lotVersAchat(d,d.chantiers[0],d.marches.find(m=>m.id==='m2'));
  chk(d2.chantiers[0].facturationDates['r:'+commande.id]==='2027-03-15'&&!('r:m2' in d2.chantiers[0].facturationDates),'lot passé en achat : la date de facturation de la rétrocession suit');
}
/* 25. onglet HONORAIRES : la rétrocession facturée se lit dans ses factures (même si le total stocké diverge après une fusion) */
{
  M.utilisateurConnecte(MOI);
  const d=base({marches:[{...m1,retroFactures:[{id:'r1',montant:1000,date:'2027-01-10'},{id:'r2',montant:500,date:'2027-01-11'}],retroFacture:1000}]});
  let tr;TR.act(()=>{tr=TR.create(React.createElement(M.Honoraires,{data:d,ch:chA,save(){}}))});
  const t=texte(tr.root);TR.act(()=>tr.unmount());
  chk(/1 500 €/.test(t)&&!/Recette totale[^]*encaissé 1 000/.test(t),'total facturé : 1 500 € (la somme des factures), pas le total stocké périmé');
}
/* 26. l'export CSV du suivi des chantiers, toujours là */
{
  const R=M.suiviChantiersCsvLignes(base(),true), S=M.suiviChantiersCsvLignes(base(),false);
  chk(R[0].length===16&&S[0].length===14&&R.length===4&&R[3][0]==='TOTAL'&&/Rétrocessions facturées/.test(R[0][15]),'export CSV : budget, engagé, facturé ; rétrocessions retirées pour les autres comptes');
}
/* 27. lecture d'un classeur : une feuille de graphique intercalée ne décale pas les noms */
{
  const x=M.zipEcrire([
    {nom:'[Content_Types].xml',data:enc.encode('<?xml version="1.0"?><Types/>')},
    {nom:'xl/workbook.xml',data:enc.encode('<?xml version="1.0"?><workbook><sheets><sheet name="Graphique" sheetId="1" r:id="rId1"/><sheet name="Journal des Opérations" sheetId="2" r:id="rId2"/></sheets></workbook>')},
    {nom:'xl/_rels/workbook.xml.rels',data:enc.encode('<?xml version="1.0"?><Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chartsheet" Target="chartsheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')},
    {nom:'xl/chartsheets/sheet1.xml',data:enc.encode('<chartsheet/>')},
    {nom:'xl/worksheets/sheet1.xml',data:enc.encode(feuille([[1,[['A','Date'],['B','Type'],['C','Catégorie'],['D','Montant HT']]],[2,[['A',ser('2027-01-05')],['B','Dépense'],['C','Divers'],['D',10]]]]))}],{utf8:true});
  const F=await M.lireXlsx(new File([Buffer.from(x)],'g.xlsx'));
  chk(F.length===1&&F[0].nom==='Journal des Opérations'&&M.dafDepuisClasseur(F).operations.length===1,'feuille de graphique ignorée, le journal garde son nom');
}
/* 28. l'écran : dates plausibles seulement, journal, échéance reportée */
{
  let recu=[];let tr;
  const attendre=()=>new Promise(r=>setTimeout(r,5));
  TR.act(()=>{tr=TR.create(React.createElement(M.ChampDate,{value:'2027-01-05',onChange:v=>recu.push(v)}))});
  const inp=()=>tr.root.findByType('input');
  const frappe=(v,bad)=>TR.act(()=>inp().props.onChange({target:{value:v,validity:{badInput:!!bad}}}));
  const sortie=async(v,bad)=>{TR.act(()=>inp().props.onBlur({target:{value:v,validity:{badInput:!!bad}}}));await TR.act(async()=>{await attendre()})};
  frappe('0002-12-12');frappe('2027-01-20');frappe('',true);
  chk(!recu.length,'champ date : rien n’est enregistré pendant la frappe (0002, 20/01 en route vers le 20/11, partie incomplète)');
  frappe('2027-11-20');await sortie('2027-11-20');
  chk(recu.join()==='2027-11-20','la date complète s’enregistre en sortant du champ');
  TR.act(()=>tr.update(React.createElement(M.ChampDate,{value:'2027-11-20',onChange:v=>recu.push(v)})));
  frappe('',true);await sortie('',true);
  chk(recu.length===1&&inp().props.value==='2027-11-20','partie effacée (date incomplète) à la sortie : l’ancienne revient, rien d’effacé');
  frappe('0020-12-12');await sortie('0020-12-12');
  chk(recu.length===1&&inp().props.value==='2027-11-20','année impossible à la sortie : l’ancienne revient');
  frappe('');await sortie('');
  chk(recu[1]==='','champ vraiment vidé : la date est retirée');
  /* vidée, mais une date d'office s'applique (échéance à 15 jours) : elle revient à l'écran */
  chk(inp().props.value==='2027-11-20','valeur reçue inchangée après l’écriture (date d’office) : le champ la réaffiche');
  /* une date venue d'un autre appareil pendant qu'on est dans le champ, sans frappe : pas remplacée */
  recu=[];
  TR.act(()=>tr.update(React.createElement(M.ChampDate,{value:'',onChange:v=>recu.push(v)})));
  TR.act(()=>tr.update(React.createElement(M.ChampDate,{value:'2027-01-10',onChange:v=>recu.push(v)})));
  await sortie('');
  chk(!recu.length&&inp().props.value==='2027-01-10','sortie sans frappe : rien d’écrit, la date arrivée d’ailleurs s’affiche');
  frappe('2027-02-02');TR.act(()=>inp().props.onKeyDown({key:'Enter',target:{value:'2027-02-02',validity:{badInput:false}}}));
  chk(recu.join()==='2027-02-02','Entrée enregistre la date aussitôt');
  TR.act(()=>tr.update(React.createElement(M.ChampDate,{value:'2027-02-02',onChange:v=>recu.push(v)})));
  frappe('2027-03-03');TR.act(()=>tr.unmount());await attendre();
  chk(recu.join()==='2027-02-02','champ retiré en pleine saisie sans en sortir (mise à jour d’ailleurs) : rien d’écrit sur des données dépassées');
  /* sorti d'un clic qui ferme l'écran : écrit quand même */
  TR.act(()=>{tr=TR.create(React.createElement(M.ChampDate,{value:'2027-02-02',onChange:v=>recu.push(v)}))});
  frappe('2027-04-04');TR.act(()=>inp().props.onBlur({target:{value:'2027-04-04',validity:{badInput:false}}}));TR.act(()=>tr.unmount());
  await attendre();
  chk(recu.join()==='2027-02-02,2027-04-04','sorti du champ par un clic qui ferme l’écran : la date s’écrit');
  /* journal : vider la TVA réelle, corriger le HT d'un TTC repris */
  let cur=M.majDaf(base(),{operations:[{id:'o1',date:'2027-01-08',type:'depense',categorie:'Divers',ht:100,tva:20,tvaMontant:15.5,ttc:115.5,payeLe:'2027-01-08'}]});
  const rendre=()=>React.createElement(M.JournalDaf,{data:cur,save:x=>{cur=x;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&/Divers/.test(texteInst(n)))[0].props.onClick());
  const champ=ph=>tr.root.findAll(n=>n.type==='input'&&n.props.placeholder===ph)[0];
  TR.act(()=>champ('facultatif').props.onChange({target:{value:''}}));
  TR.act(()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='number'&&n.props.step==='0.01'&&n.props.placeholder!=='facultatif')[0].props.onChange({target:{value:'200'}}));
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Enregistrer')[0].props.onClick());
  const o=M.dafDe(cur).operations[0];
  chk(!('tvaMontant' in o)&&!('ttc' in o)&&o.ht===200&&M.opTTC(o)===240,'journal : TVA réelle vidée et HT corrigé — ni l’ancienne TVA ni l’ancien TTC ne reviennent');
  TR.act(()=>tr.unmount());
  /* catégorie choisie après un taux : le taux reste */
  cur=M.majDaf(base(),{});
  TR.act(()=>{tr=TR.create(rendre())});
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&/\+ Opération/.test(texteInst(n)))[0].props.onClick());
  const selects=()=>tr.root.findAll(n=>n.type==='select');
  TR.act(()=>selects().find(n=>n.props.children&&String(texteInst(n)).includes('5,5 %')).props.onChange({target:{value:'10'}}));
  TR.act(()=>selects().find(n=>String(texteInst(n)).includes('Note de frais - Repas')).props.onChange({target:{value:'Note de frais - Repas'}}));
  chk(selects().find(n=>String(texteInst(n)).includes('5,5 %')).props.value==='10','catégorie choisie après le taux de TVA : le taux choisi reste');
  TR.act(()=>selects().find(n=>String(texteInst(n)).includes('Note de frais - Repas')).props.onChange({target:{value:'Indemnités kilométriques'}}));
  chk(selects().find(n=>String(texteInst(n)).includes('5,5 %')).props.value==='10','même pour les IK : un taux choisi à la main n’est pas remis à 0');
  TR.act(()=>tr.unmount());
  /* échéance reportée puis décochée : l'opération du journal part aussi */
  cur=M.majDaf(base(),{operations:[{id:'x',src:'echeance:e1',date:'2027-01-10',payeLe:'2027-01-10',type:'interne',categorie:"TVA reversée à l'État",ht:500,tva:0}],
    echeances:[{id:'e1',date:'2027-01-15',obligation:'TVA CA3',montant:500,statut:'regle',regleLe:'2027-01-10'}]});
  const rendreE=()=>React.createElement(M.EcheancesFiscales,{data:cur,save:x=>{cur=x;TR.act(()=>tr.update(rendreE()))}});
  TR.act(()=>{tr=TR.create(rendreE())});
  TR.act(()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox')[0].props.onChange({target:{checked:false}}));
  chk(M.dafDe(cur).operations.length===0&&M.dafDe(cur).echeances[0].statut==='a_faire','échéance reportée puis décochée (confirmée) : l’opération du journal est retirée aussi');
  TR.act(()=>tr.unmount());
  /* le détail ouvert d'une facture reste affiché quand elle passe encaissée */
  M.utilisateurConnecte(MOI);
  cur=base();
  const rendreF=()=>React.createElement(M.FacturesEmises,{data:cur,open(){},avecRetro:true,save:x=>{cur=typeof x==='function'?x(cur):x;TR.act(()=>tr.update(rendreF()))}});
  TR.act(()=>{tr=TR.create(rendreF())});
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Détail')[0].props.onClick());
  const enc2=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='date');
  TR.act(()=>enc2()[enc2().length-1].props.onChange({target:{value:'2027-01-14',validity:{badInput:false}}}));
  TR.act(()=>enc2()[enc2().length-1].props.onBlur({target:{value:'2027-01-14',validity:{badInput:false}}}));
  await TR.act(async()=>{await new Promise(r=>setTimeout(r,5))});
  chk(tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Fermer').length===1,'facture passée encaissée depuis son détail : la carte reste ouverte');
  TR.act(()=>tr.unmount());
}
/* 29. seconde relecture : centimes, ordre, import, écran */
{
  /* 7 mensualités facturées arrondies au centime inférieur : pas de ligne « 0,07 € » */
  const ren={id:'cR',nom:'Réno R',honorairesMontant:10000,typeTravaux:'renovation',dateOuverture:'2026-07-01',delaiPrevu:365,
    honoFactures:[{id:'a',montant:3000,date:'2026-06-01'},...Array.from({length:7},(_,i)=>({id:'m'+i,montant:461.53,date:'2026-0'+(7+Math.min(i,2))+'-28'}))]};
  const L=M.facturationHonoPrevue(ren,base({chantiers:[ren]}),JOUR);
  chk(L.every(x=>x.ht>=0.5)&&Math.abs(somme(L.filter(x=>/Direction/.test(x.libelle)),x=>x.ht)-(6000-7*461.53))<0.02,
    'centimes non couverts reportés au mois suivant : aucune ligne de quelques centimes, total juste');
  /* la ligne « avancement déjà acquis » vient après une phase d'avant encore due */
  const ren2={...ren,honoFactures:[{id:'a',montant:2000,date:'2026-06-01'}]};
  const L2=M.facturationHonoPrevue(ren2,base({chantiers:[ren2]}),JOUR);
  chk(/^Phase 4\//.test(L2[0].libelle)&&/déjà acquis/.test(L2[1].libelle),'ordre du contrat : la phase 4 due avant l’avancement acquis de la direction des travaux');
}
{
  const F=(id,montant,date,numero,payeeLe)=>({id,montant,date,numero:numero||'',...(payeeLe?{payeeLe}:{})});
  const k1={id:'k1',nom:'Maison Roux',client:'M. Roux',honorairesMontant:10000,honoFactures:[F('a1',1000,'2027-01-31','F-10','2027-02-01')]};
  const k2={id:'k2',nom:'Maison Petit',client:'Mme Petit',honorairesMontant:10000,honoFactures:[F('b1',800,'2027-02-01','F-40'),F('b2',800,'2027-02-03','F-41')]};
  const k3={id:'k3',nom:'Maison Roux',client:'M. Roux',honorairesMontant:10000,honoFactures:[F('c1',800,'2027-02-02','F-50')]};
  const d=base({chantiers:[k1,k2],marches:[]});
  const op=(id,extra)=>({id,src:'daf:'+id,type:'recette',date:'2027-02-01',payeLe:'2027-02-10',ht:1000,tva:20,categorie:'Honoraires MOE - Phase DET',...extra});
  const A=M.analyserRecettesDaf(d,[op('p1'),op('p2',{payeLe:''}),op('p3',{categorie:'Rétrocession honoraires confrère',ht:800,date:'2027-02-05'})]);
  chk(A.ambigus.some(a=>a.op.id==='p1'&&/déjà notée encaissée le 01\/02\/2027/.test(a.raison))&&A.ambigus.some(a=>a.op.id==='p2')&&!A.sansFacture.length,
    'facture du même montant déjà encaissée (autre date, ou ligne non réglée) : à vérifier, jamais au journal d’office');
  chk(!A.rapprochements.some(r=>r.op.id==='p3')&&!A.ambigus.some(a=>a.op.id==='p3')&&!A.sansFacture.some(x=>x.op.id==='p3'),
    '« Rétrocession honoraires confrère » : ni rapprochée ni dite sans facture (ce n’est pas une facture de l’application)');
  const d3=base({chantiers:[k2,k3],marches:[]});
  const B=M.analyserRecettesDaf(d3,[op('p4',{ht:800,projet:'Maison Rouxel',tiers:'M. Rouxel',date:'2027-02-05'})]);
  chk(!B.rapprochements.length&&B.ambigus.length===1&&B.ambigus[0].candidats.length===3,'« Maison Rouxel » ne désigne pas « Maison Roux » : trois candidates, rien d’office');
  const C=M.analyserRecettesDaf(d3,[op('p5',{ht:800,projet:'Maison Roux',date:'2027-02-05'})]);
  chk(C.rapprochements.length===1&&C.rapprochements[0].fe.numero==='F-50','le chantier cité en mots entiers départage encore');
  /* une recette sans facture décochée reste écartée au second import */
  const lu={operations:[op('p6',{ht:750})],fraisFixes:[],echeances:[],reglages:{},alertes:[],feuilles:[]};
  Object.assign(lu,M.analyserRecettesDaf(d,lu.operations));
  const ch0={operations:true,frais:true,echeances:true,reglages:true,rapprocher:new Set(),ambigus:{}};
  const e1=M.appliquerImportDaf(d,lu,{...ch0,sansFacture:new Set()});
  chk(M.dafDe(e1.data).ecartees.includes('daf:p6'),'recette sans facture décochée : retenue comme écartée');
  const e2=M.appliquerImportDaf(e1.data,lu,ch0);
  chk(M.dafDe(e2.data).operations.length===0,'second import (choix par défaut) : l’écartée ne revient pas au journal');
  const e3=M.appliquerImportDaf(e1.data,lu,{...ch0,sansFacture:new Set(['p6'])});
  chk(M.dafDe(e3.data).operations.length===1&&!M.dafDe(e3.data).ecartees.includes('daf:p6'),'recochée : au journal, plus écartée');
  /* une ligne corrigée dans Excel après import : signalée, pas ajoutée d'office */
  const imp=M.majDaf(base(),{operations:[{id:'x',src:'daf:ancienne',date:'2027-01-10',type:'depense',categorie:'Divers',description:'Loyer janvire',ht:500,tva:20}]});
  const neuve={id:'n',src:'daf:neuve',date:'2027-01-10',type:'depense',categorie:'Loyer bureau',description:'Loyer janvier',ht:500,tva:20};
  const autre={id:'n2',src:'daf:autre',date:'2027-02-10',type:'depense',categorie:'Loyer bureau',ht:500,tva:20};
  const mod=M.dafLignesModifiees(M.dafDe(imp),[neuve,autre],[neuve,autre]);
  chk(mod.length===1&&mod[0].op.id==='n'&&mod[0].ancienne.id==='x','ligne de même date et même montant qu’une opération importée disparue du classeur : signalée');
  chk(!M.dafLignesModifiees(M.dafDe(imp),[{...neuve,src:'daf:ancienne'},neuve],[neuve]).length,'l’opération importée encore dans le classeur : rien de signalé');
  const imp2=M.majDaf(base(),{operations:[{id:'x',src:'daf:ancienne',date:'2027-01-10',type:'depense',categorie:'Loyer bureau',description:'Loyer janvier',ht:500,tva:20},
    {id:'y',src:'daf:ancienne2',date:'2027-02-10',type:'depense',categorie:'Logiciel',description:'Abonnement',ht:50,tva:20}]});
  const montant={id:'n3',src:'daf:n3',date:'2027-01-10',type:'depense',categorie:'Loyer bureau',description:'Loyer janvier',ht:550,tva:20};
  const date={id:'n4',src:'daf:n4',date:'2027-02-12',type:'depense',categorie:'Logiciel',description:'Abonnement',ht:50,tva:20};
  const mod2=M.dafLignesModifiees(M.dafDe(imp2),[montant,date],[montant,date]);
  chk(mod2.length===2&&mod2[0].ancienne.id==='x'&&mod2[1].ancienne.id==='y','montant corrigé (même date, même catégorie) ou date corrigée (même contenu, à une semaine près) : signalés');
  const lu4={operations:[neuve,autre],fraisFixes:[],echeances:[],reglages:{},alertes:[],feuilles:[],modifiees:mod,rapprochements:[],ambigus:[],sansFacture:[]};
  const g1=M.appliquerImportDaf(imp,lu4,{...ch0,modifiees:new Set()});
  chk(M.dafDe(g1.data).operations.length===2&&g1.bilan.modifiees===1,'non cochée : pas ajoutée (le loyer de janvier n’est pas compté deux fois)');
  const g2=M.appliquerImportDaf(imp,lu4,{...ch0,modifiees:new Set(['n'])});
  chk(M.dafDe(g2.data).operations.length===3,'cochée : ajoutée');
}
/* l'écran de reprise : un rapprochement recoché reprend sa facture */
{
  M.utilisateurConnecte(MOI);
  const k={id:'k',nom:'Maison Alpha',client:'M. Alpha',honorairesMontant:10000,
    honoFactures:[{id:'f12',montant:500,date:'2027-01-20',numero:'F-12'},{id:'f13',montant:500,date:'2027-01-22',numero:'F-13'}]};
  let cur=base({chantiers:[k],marches:[]});
  const X=classeur([{nom:'Journal des Opérations',lignes:[[4,[['A','Date'],['B','Type'],['C','Catégorie'],['D','Description'],['E','Montant HT'],['F','Taux TVA'],
      ['G','Statut paiement'],['H','Date encaissement / décaissement réel']]],
    [5,[['A',ser('2027-01-26')],['B','Recette'],['C','Honoraires MOE - Phase DET'],['D','Virement'],['E',500],['F',0.2],['G','Payé'],['H',ser('2027-01-26')]]],
    [6,[['A',ser('2027-01-25')],['B','Recette'],['C','Honoraires MOE - Phase DET'],['D','Règlement F-12'],['E',500],['F',0.2],['G','Payé'],['H',ser('2027-01-25')]]]]}]);
  let tr;const rendre=()=>React.createElement(M.ImportDaf,{data:cur,save:x=>{cur=x}});
  TR.act(()=>{tr=TR.create(rendre())});
  const zone=tr.root.findAll(n=>typeof n.props.onFiles==='function')[0];
  await TR.act(async()=>{await zone.props.onFiles([new File([Buffer.from(X)],'daf.xlsx')])});
  const cases=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox');
  const caseR=()=>cases().find(n=>/Règlement F-12/.test(texteInst(n.parent))||/F-12/.test(texteInst(n.parent))&&!/Virement/.test(texteInst(n.parent)));
  const liste=()=>tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Facture réglée par cette recette')[0];
  chk(caseR()&&liste(),'aperçu : « Règlement F-12 » rapprochée, « Virement » à choisir');
  TR.act(()=>caseR().props.onChange());
  TR.act(()=>liste().props.onChange({target:{value:'h:k:f12'}}));
  chk(liste().props.value==='h:k:f12','F-12 libérée : choisie pour le virement');
  TR.act(()=>caseR().props.onChange());
  chk(liste().props.value==='','rapprochement recoché : le virement revient à « ne pas importer », l’écran dit ce qui sera fait');
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Importer')[0].props.onClick());
  const fk=cur.chantiers[0].honoFactures;
  chk(fk.find(f=>f.id==='f12').payeeLe==='2027-01-25'&&!fk.find(f=>f.id==='f13').payeeLe&&M.dafDe(cur).operations.length===0,
    'import : F-12 encaissée par son règlement, rien d’autre');
  TR.act(()=>tr.unmount());
}
/* écran : fichier joint d'avant visible ; filtre qui referme le détail et export de la sélection */
{
  M.utilisateurConnecte(MOI);
  const lot={...m1,retroLien:'https://drive.google.com/file/d/avant/view',retroFacture:'',retroFactures:[{id:'r1',montant:500,date:'2027-01-10',lien:''}]};
  const d=base({marches:[lot]});
  let tr;TR.act(()=>{tr=TR.create(React.createElement(M.Honoraires,{data:d,ch:chA,save(){}}))});
  chk(tr.root.findAll(n=>n.type==='a'&&n.props.href==='https://drive.google.com/file/d/avant/view').length===1,'HONORAIRES : le fichier joint avant le suivi une à une reste lisible (« Voir »)');
  TR.act(()=>tr.unmount());
  let cur=base();
  const rendreF=()=>React.createElement(M.FacturesEmises,{data:cur,open(){},avecRetro:true,save:x=>{cur=typeof x==='function'?x(cur):x;TR.act(()=>tr.update(rendreF()))}});
  TR.act(()=>{tr=TR.create(rendreF())});
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Détail')[0].props.onClick());
  chk(tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Fermer').length===1,'détail ouvert');
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&/^Encaissées/.test(texteInst(n)))[0].props.onClick());
  chk(!tr.root.findAll(n=>n.type==='button'&&texteInst(n)==='Fermer').length,'autre filtre : le détail se referme (la facture en attente ne se mêle pas aux encaissées)');
  TR.act(()=>tr.unmount());
}
/* 30. la société créée le 8 janvier 2026 ; les factures notées au journal ; les factures aussi au journal */
{
  M.utilisateurConnecte(MOI);
  const kL={id:'kL',nom:'Maison Fictive - Bourg Fictif',client:'M. Fictif',honorairesMontant:20000,
    honoFactures:[{id:'a0',montant:500,date:'2025-10-06',numero:'F-01',libelle:'Acompte'},{id:'a1',montant:1200,date:'2025-12-15',numero:'F-02'},
      {id:'a2',montant:1833.33,date:'2026-05-11',numero:'F-31'},{id:'a3',montant:916.67,date:'2026-05-19',numero:'F-32'},
      {id:'a4',montant:2750,date:'2026-05-25',numero:'F-33',payeeLe:'2026-05-27'},{id:'a5',montant:1250,date:'2026-09-01',numero:'F-34'}]};
  const d0=base({chantiers:[kL],marches:[]});
  const L=M.facturesEmisesCP(d0,true), A=M.facturesAvantCreation(d0,true);
  chk(L.length===4&&A.length===2&&A.every(f=>f.date<'2026-01-08'),'factures d’avant le 08/01/2026 : hors des factures de la société, listées à part');
  chk(M.dateCreationCP(d0)==='2026-01-08'&&M.facturesEmisesCP(M.majDaf(d0,{creationLe:'2025-01-01'}),true).length===6
    &&M.dateCreationCP(M.majDaf(d0,{creationLe:''}))==='2026-01-08','date de création réglable ; vidée, celle d’office revient');
  chk(Math.abs(M.honoFactureHT(kL)-8450)<0.01,'elles restent dans les honoraires facturés du chantier (l’échéancier du contrat les compte)');
  const P=M.previsionnel(M.majDaf(d0,{soldeOuverture:1000,soldeLe:'2026-01-08'}),'2027-01-01',3);
  chk(![...P.retard.items,...P.mois.flatMap(m=>m.items)].some(x=>x.fe&&['a0','a1'].includes(x.fe.id))&&P.retard.items.some(x=>x.fe&&x.fe.id==='a2'),
    'prévisionnel : pas d’encaissement attendu pour les factures d’avant la société');
  chk(M.caFactureHT(d0,'2025-01-01','2025-12-31',true)===0,'chiffre d’affaires : pas celui de l’activité précédente');
  const op=(id,extra)=>({id,src:'daf:'+id,type:'recette',tva:20,tiers:'M. Fictif',projet:'Bourg Fictif',...extra});
  const ops=[
    op('j1',{date:'2026-02-16',categorie:"Apport d'affaires - Artisan / Entreprise",tiers:'Assureur Fictif',description:'Assureur Fictif',ht:200,payeLe:'2026-02-16'}),
    op('j2',{date:'2026-07-13',categorie:'',tiers:'Fournisseur Fictif',projet:'Autre Bourg',ht:410.5,payeLe:'2026-07-13'}),
    op('j3',{date:'2026-01-21',categorie:'Honoraires MOE - Phase PRO/DCE',ht:916.67,payeLe:'2026-01-26'}),
    op('j4',{date:'2026-03-18',categorie:'Honoraires MOE - Phase DET',ht:1833.33,payeLe:'2026-03-23'}),
    op('j5',{date:'2026-06-10',categorie:'Honoraires MOE - Phase DET',ht:1833.33,payeLe:'2026-06-15'}),
    {id:'j6',date:'2026-03-01',type:'recette',categorie:'Rétrocession honoraires confrère',tiers:'Confrère',ht:300,tva:20,payeLe:'2026-03-01'},
    {id:'j7',date:'2026-03-17',type:'interne',categorie:'Apport compte courant associé',ht:200,tva:0,payeLe:'2026-03-17'},
    {id:'j8',date:'2026-11-10',type:'recette',categorie:"Apport d'affaires - Artisan / Entreprise",tiers:'Assureur Fictif',projet:'Troisième Bourg',ht:200,tva:20},
    op('j9',{date:'2026-05-25',categorie:'Honoraires MOE - Phase DET',ht:2750,payeLe:'2026-05-29'}),
    op('j10',{date:'2026-01-21',categorie:'Honoraires MOE - Phase DET',tiers:'Mme Autre',projet:'Ailleurs',ht:916.67,payeLe:'2026-01-27'}),
    op('j11',{date:'2026-09-02',categorie:'Honoraires MOE - Phase DET',ht:1250,payeLe:'2026-09-12'})];
  const d1=M.majDaf(d0,{operations:ops});
  const J=M.facturesDuJournal(d1);
  chk(J.map(x=>x.opId).sort().join()==='j1,j10,j11,j3,j4,j5,j8,j9','au journal : apports d’affaires et honoraires ; ni le confrère, ni un mouvement interne, ni une recette sans catégorie');
  const a1=J.find(x=>x.opId==='j1'), a8=J.find(x=>x.opId==='j8');
  chk(a1.nature==='apport'&&a1.ttc===240&&a1.chantierId==='kL'&&M.factureStatut(a1.f,a1.delai,JOUR)==='encaissee',
    'apport d’affaires : 240 € TTC, encaissé, chantier retrouvé par son projet');
  chk(a8.echeance==='2026-12-10'&&M.opEcheance(ops[7])==='2026-12-10'&&!a8.chantierId&&M.factureStatut(a8.f,a8.delai,JOUR)==='retard',
    'sans échéance : à 30 jours (convention), au journal comme ici ; projet inconnu : pas de chantier');
  chk(M.recettesAClasser(d1).map(o=>o.id).join()==='j2','recette sans catégorie : proposée à classer');
  /* factures aussi au journal */
  const D=M.doublonsJournal(d1), fe=id=>M.facturesEmisesCP(d1,true).find(f=>f.id===id);
  chk(D.get(fe('a3').cle).map(j=>j.opId).join()==='j3','facture à encaisser : sa recette au journal (même montant, même chantier), à toute date ; pas celle d’un autre chantier');
  chk(D.get(fe('a2').cle).map(j=>j.opId).join()==='j5,j4','deux recettes possibles : la plus proche de la date de facture d’abord');
  chk(D.get(fe('a4').cle).map(j=>j.opId).join()==='j9'&&D.size===4,'facture déjà encaissée et recette encaissée à 2 jours : comptée deux fois');
  chk(!M.doublonsJournal(M.majDaf(d0,{operations:[{...ops[8],payeLe:'2026-07-29'}]})).size,'facture encaissée, recette du même montant deux mois plus tard : pas un doublon');
  const avec=d=>M.majDaf(d,{soldeOuverture:0,soldeLe:'2026-01-08'});
  const r=M.rapprocherFactureJournal(d1,fe('a3'),D.get(fe('a3').cle)[0]);
  chk(r.chantiers[0].honoFactures.find(f=>f.id==='a3').payeeLe==='2026-01-26'&&!M.dafDe(r).operations.some(o=>o.id==='j3')
    &&M.dafDejaRepris(M.dafDe(r)).has('daf:j3'),'rapprocher : la facture prend l’encaissement, la ligne quitte le journal (et ne revient pas à l’import)');
  chk(M.soldeAu(avec(r),JOUR,true)===M.soldeAu(avec(d1),JOUR,true),'le solde ne bouge pas : le même argent, une seule fois');
  chk(Math.abs(M.caFactureHT(d1,'2026-01-01','2026-12-31',true)-M.caFactureHT(r,'2026-01-01','2026-12-31',true)-916.67)<0.01,
    'le chiffre d’affaires ne compte plus la facture deux fois');
  /* « ces factures en retard sont réglées » */
  const retard=[...M.facturesEmisesCP(d1,true),a8].filter(f=>M.factureStatut(f.f,f.delai,JOUR)==='retard');
  const plan=M.planEncaissementRetard(retard,D,JOUR), mode=id=>(plan.find(p=>p.fe.id===id)||{}).mode;
  chk(mode('a5')==='journal'&&mode('a2')==='plusieurs'&&mode('j8')==='echeance','encaissement groupé : par sa recette, à rapprocher une à une, ou à l’échéance');
  chk(mode('a3')==='plusieurs','une recette encaissée des mois avant la facture n’est pas prise d’office (à rapprocher sur la facture)');
  const d2=M.appliquerEncaissementRetard(d1,plan), h2=d2.chantiers[0].honoFactures;
  chk(h2.find(f=>f.id==='a5').payeeLe==='2026-09-12'&&!h2.find(f=>f.id==='a2').payeeLe&&!h2.find(f=>f.id==='a3').payeeLe&&!M.dafDe(d2).operations.some(o=>o.id==='j11')
    &&M.dafDe(d2).operations.find(o=>o.id==='j8').payeLe==='2026-12-10','appliqué : F-34 par sa recette (retirée du journal), F-31 et F-32 laissées, l’apport encaissé à l’échéance');
  /* modifier, supprimer une facture notée au journal */
  const o8=M.dafDe(M.majFactureEmise(d1,a8,{montant:'250',tva:'10'})).operations.find(o=>o.id==='j8');
  chk(o8.ht==='250'&&o8.tva==='10'&&M.opTTC(o8)===275,'modifier une facture du journal : sa ligne change, le TTC suit');
  const x=M.retirerFactureEmise(d1,a1);
  chk(!M.dafDe(x).operations.some(o=>o.id==='j1')&&M.dafDejaRepris(M.dafDe(x)).has('daf:j1'),'supprimer : la ligne part du journal et ne revient pas à l’import');
  /* l'écran */
  let cur=d1, tr;
  const rendre=()=>React.createElement(M.FacturesEmises,{data:cur,open(){},avecRetro:true,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
  TR.act(()=>{tr=TR.create(rendre())});
  const t=()=>texte(tr.root), bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))))[0];
  chk(/2 factures d’avant la création de CP Constructions \(le 08\/01\/2026\)/.test(t())&&bouton(/^Aussi au journal \(4\)$/),
    'écran : les 2 factures d’avant la société dites à part ; 4 factures aussi au journal');
  chk(/Recette du journal sans catégorie \(1\)/.test(t()),'écran : la recette sans catégorie à classer');
  TR.act(()=>bouton(/^Apport d’affaires$/).props.onClick());
  chk(M.dafDe(cur).operations.find(o=>o.id==='j2').categorie==="Apport d'affaires - Artisan / Entreprise"&&!/sans catégorie/.test(t()),
    'classée « apport d’affaires » : elle rejoint les factures émises');
  const carte=re=>tr.root.findAll(n=>n.props&&typeof n.props.className==='string'&&n.props.className.includes('fin-facture')&&re.test(norm(texteInst(n))))[0];
  TR.act(()=>carte(/n° F-32/).findAll(n=>n.type==='button'&&norm(texteInst(n))==='C’est elle')[0].props.onClick());
  chk(cur.chantiers[0].honoFactures.find(f=>f.id==='a3').payeeLe==='2026-01-26'&&!M.dafDe(cur).operations.some(o=>o.id==='j3'),'« C’est elle » : rapprochée');
  TR.act(()=>bouton(/^Encaissées$/).props.onClick());
  TR.act(()=>tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Année')[0].props.onChange({target:{value:'2026'}}));
  chk(/Apport d’affaires — Bourg Fictif/.test(t())&&/noté au journal/.test(t()),'encaissées : l’apport d’affaires noté au journal y est');
  TR.act(()=>bouton(/^\+ Apport d’affaires$/).props.onClick());
  const champ=l=>tr.root.findAll(n=>n.type==='input'&&n.parent&&/./.test(l)&&norm(texteInst(n.parent.parent||n.parent)).startsWith(l))[0];
  TR.act(()=>champ('FACTURÉE À').props.onChange({target:{value:'Assureur Fictif'}}));
  TR.act(()=>champ('MONTANT HT').props.onChange({target:{value:'200'}}));
  TR.act(()=>bouton(/^Enregistrer la facture$/).props.onClick());
  const nv=M.dafDe(cur).operations.find(o=>!ops.some(p=>p.id===o.id));
  const fnv=nv&&M.facturesDuJournal(cur).find(x=>x.opId===nv.id);
  chk(nv&&nv.type==='recette'&&/^Apport d'affaires/.test(nv.categorie)&&nv.tiers==='Assureur Fictif'&&nv.ht===200&&nv.tva===20&&!nv.payeLe&&!nv.echeanceLe
    &&(Date.parse(fnv.echeance)-Date.parse(nv.date))===30*86400000,'+ Apport d’affaires : une recette du journal, à 30 jours (échéance non figée), à encaisser');
  const redatee=M.facturesDuJournal(M.majFactureEmise(cur,fnv,{date:'2026-10-01'})).find(x=>x.opId===nv.id);
  chk(redatee.echeance==='2026-10-31','redatée : son échéance suit');
  TR.act(()=>tr.unmount());
  /* un compte qui ne voit pas les rétrocessions : ni journal, ni apports */
  let tr2;TR.act(()=>{tr2=TR.create(React.createElement(M.FacturesEmises,{data:d1,open(){},avecRetro:false,save(){}}))});
  chk(!/journal|Apport d’affaires/.test(texte(tr2.root))&&/2 factures d’avant la création/.test(texte(tr2.root)),'sans rétrocessions : ni journal, ni apports d’affaires ; les factures d’avant la société dites à part');
  TR.act(()=>tr2.unmount());
  /* relecture : les cas où la recette n'est pas celle de la facture */
  {
    const kD={id:'kD',nom:'Maison Durand',client:'Mme Marie Durand',honorairesMontant:9000,
      honoFactures:[{id:'b1',montant:1500,date:'2026-03-01',numero:'F-70',payeeLe:'2026-03-20'},{id:'b2',montant:1500,date:'2026-10-01',numero:'F-71'},
        {id:'b0',montant:800,date:'2025-12-15',numero:'F-60'},{id:'b3',montant:800,date:'2026-06-01',numero:'F-72'}]};
    const lot={id:'mL',chantierId:'kD',lot:'ÉLECTRICITÉ',artisanId:'a1',montantHT:10000,retroPct:2,retroFactures:[{id:'rL',montant:200,date:'2026-06-01',numero:'R-01'}]};
    const dd=ops=>M.majDaf(base({chantiers:[kD],marches:[lot]}),{operations:ops});
    const rec=(id,extra)=>({id,src:'daf:'+id,type:'recette',tva:20,categorie:'Honoraires MOE - Phase DET',...extra});
    const fk=(d,id)=>M.facturesEmisesCP(d,true).find(f=>f.id===id);
    /* la ligne cite le numéro d'une autre facture */
    let d=dd([rec('q1',{date:'2026-03-18',ht:1500,projet:'Maison Durand',description:'Règlement F-70',payeLe:'2026-03-21'})]);
    let D=M.doublonsJournal(d);
    chk(D.has(fk(d,'b1').cle)&&!D.has(fk(d,'b2').cle),'une ligne qui cite F-70 n’est pas proposée pour F-71');
    /* sans numéro : candidate d'une facture encaissée aussi, jamais prise d'office pour l'autre */
    d=dd([rec('q2',{date:'2026-03-18',ht:1500,projet:'Maison Durand',payeLe:'2026-03-21'})]);D=M.doublonsJournal(d);
    const p2=M.planEncaissementRetard([{...fk(d,'b2'),st:'retard'}],D,JOUR);
    chk(D.has(fk(d,'b1').cle)&&p2[0].mode==='plusieurs','recette aussi candidate de la facture déjà encaissée : F-71 à rapprocher à la main');
    /* un autre client au prénom commun, un autre projet */
    d=dd([rec('q3',{date:'2026-10-05',ht:1500,tiers:'Mme Marie Dupont',payeLe:'2026-10-10'}),rec('q4',{date:'2026-10-05',ht:1500,tiers:'Mme Marie Durand',projet:'Villa Dupont',payeLe:'2026-10-10'})]);
    chk(!M.doublonsJournal(d).size,'« Mme Marie Dupont » n’est pas « Mme Marie Durand » ; un autre projet, un autre dossier');
    d=dd([rec('q5',{date:'2026-10-05',ht:1500,tiers:'Mme Marie Durand',payeLe:'2026-10-10'})]);
    chk(M.doublonsJournal(d).has(fk(d,'b2').cle),'sans projet, le client nommé en entier suffit');
    /* la commission d'un assureur n'est pas la rétrocession de l'artisan */
    d=dd([{id:'q6',type:'recette',tva:20,categorie:"Apport d'affaires - Artisan / Entreprise",tiers:'Assureur Fictif',projet:'Maison Durand',date:'2026-06-05',ht:200,payeLe:'2026-06-10'},
      {id:'q7',type:'recette',tva:20,categorie:'',tiers:'SARL Électro Fictive',projet:'Maison Durand',date:'2026-06-05',ht:200,payeLe:'2026-06-10'}]);
    D=M.doublonsJournal(d);
    chk(D.get('r:marche:mL:rL').map(j=>j.opId).join()==='q7','rétrocession : la recette de l’entreprise du lot, pas l’apport d’un assureur');
    chk(!M.recettesAClasser(d,D).length,'une recette sans catégorie qui est peut-être le règlement d’une facture : rapprochée sur la facture, pas proposée à classer');
    /* « pas une facture » : encore le règlement possible d'une facture */
    chk(M.doublonsJournal(M.majDaf(d,{operations:M.dafDe(d).operations.map(o=>o.id==='q7'?{...o,pasFacture:true}:o)})).size===1,'« pas une facture » reste candidate au rapprochement');
    /* import : la recette d'une facture d'avant la société n'est ni donnée à une autre, ni versée au journal d'office */
    const imp=o=>M.analyserRecettesDaf(base({chantiers:[kD],marches:[]}),[o]);
    const Ai=[imp(rec('q8',{date:'2026-01-10',ht:800,projet:'Maison Durand',description:'Facture F-60',payeLe:'2026-01-10'})),
      imp(rec('q9',{date:'2026-01-05',ht:800,projet:'Maison Durand',payeLe:'2026-01-05'}))];
    chk(Ai.every(A=>!A.rapprochements.length&&!A.sansFacture.length&&A.ambigus.length===1&&A.ambigus[0].candidats.map(c=>c.id).join()==='b0'
      &&/d’avant la création de la société/.test(A.ambigus[0].raison)),'import : la recette d’une facture d’avant la société est à choisir, jamais rapprochée d’office ni versée au journal');
    /* une ligne rapprochée puis corrigée dans Excel : signalée, pas reversée */
    d=dd([rec('q10',{date:'2026-10-05',ht:1500,projet:'Maison Durand',payeLe:'2026-10-10'})]);D=M.doublonsJournal(d);
    const r=M.rapprocherFactureJournal(d,fk(d,'b2'),D.get(fk(d,'b2').cle)[0]);
    const corrigee={...rec('q10b',{date:'2026-10-05',ht:1500,projet:'Maison Durand',tiers:'Mme Durand',payeLe:'2026-10-10'})};
    chk(M.dafLignesModifiees(M.dafDe(r),[corrigee],[corrigee]).length===1,'rapprochée puis corrigée dans Excel : signalée « modifiée », pas reversée au journal');
    const sansFacture={...d,chantiers:[{...kD,honoFactures:kD.honoFactures.filter(f=>f.id!=='b2')}]};
    chk(M.rapprocherFactureJournal(sansFacture,fk(d,'b2'),D.get(fk(d,'b2').cle)[0])===sansFacture,'facture supprimée entre-temps : la ligne reste au journal');
    /* une facture du journal : TVA vidée = 20 %, HT retouché d'une ligne à TVA réelle */
    const dj=M.majDaf(base(),{operations:[{id:'t1',type:'recette',categorie:"Apport d'affaires - Artisan / Entreprise",tiers:'Assureur Fictif',date:'2026-06-01',ht:200,tva:0,tvaMontant:40}]});
    const fj=M.facturesDuJournal(dj)[0];
    const o1=M.dafDe(M.majFactureEmise(dj,fj,{montant:'250'})).operations[0];
    chk(M.opTTC(o1)===300&&o1.tvaMontant===undefined,'HT retouché : la TVA réelle reprise du classeur tombe, le taux s’applique (300 TTC)');
    const o2=M.dafDe(M.majFactureEmise(dj,fj,{tva:''})).operations[0];
    chk(o2.tva===20&&M.opTTC(o2)===240,'TVA vidée : 20 %, comme l’indique le champ');
  }
  /* l'écran : filtre « Aussi au journal » vidé, facture redatée d'avant la société */
  {
    const kE={id:'kE',nom:'Maison Fictive - Bourg Fictif',client:'M. Fictif',honorairesMontant:9000,honoFactures:[{id:'e1',montant:916.67,date:'2026-05-19',numero:'F-32'}]};
    let cur=M.majDaf(base({chantiers:[kE],marches:[]}),{operations:[{id:'z1',src:'daf:z1',type:'recette',tva:20,categorie:'Honoraires MOE - Phase DET',projet:'Bourg Fictif',date:'2026-05-20',ht:916.67,payeLe:'2026-05-30'}]});
    let tr;const rendre=()=>React.createElement(M.FacturesEmises,{data:cur,open(){},avecRetro:true,save:v=>{cur=typeof v==='function'?v(cur):v;TR.act(()=>tr.update(rendre()))}});
    TR.act(()=>{tr=TR.create(rendre())});
    const bouton=re=>tr.root.findAll(n=>n.type==='button'&&re.test(norm(texteInst(n))))[0];
    let question='';REPONSE_CONFIRM=m=>{question=m;return false};
    TR.act(()=>bouton(/^Encaissée aujourd’hui$/).props.onClick());
    REPONSE_CONFIRM=()=>true;
    chk(/déjà au journal/.test(question)&&/C’est elle/.test(question)&&!cur.chantiers[0].honoFactures[0].payeeLe,
      '« Encaissée aujourd’hui » d’une facture aussi au journal : la question d’abord, rien si on refuse');
    TR.act(()=>bouton(/^Aussi au journal \(1\)$/).props.onClick());
    TR.act(()=>bouton(/^C’est elle$/).props.onClick());
    chk(!bouton(/^Aussi au journal/)&&bouton(/^À encaisser/).props.className==='btn s','dernier rapprochement : le filtre revient à « À encaisser », sélectionné');
    TR.act(()=>bouton(/^Encaissées$/).props.onClick());
    TR.act(()=>tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Année')[0].props.onChange({target:{value:'2026'}}));
    TR.act(()=>bouton(/^Détail$/).props.onClick());
    const inp=v=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='date'&&n.props.value===v)[0];
    TR.act(()=>inp('2026-05-19').props.onChange({target:{value:'2025-05-19'}}));
    TR.act(()=>inp('2025-05-19').props.onBlur({target:{value:'2025-05-19',validity:{badInput:false}}}));
    await TR.act(async()=>{await new Promise(r=>setTimeout(r,5))});
    chk(cur.chantiers[0].honoFactures[0].date==='2025-05-19'&&bouton(/^Fermer$/)&&/Datée d’avant la création de CP Constructions/.test(texte(tr.root)),
      'redatée d’avant la société : son détail reste ouvert et le dit');
    TR.act(()=>bouton(/^Fermer$/).props.onClick());
    chk(!bouton(/^Fermer$/)&&/1 facture d’avant la création/.test(texte(tr.root)),'refermé : elle rejoint les factures d’avant la société');
    TR.act(()=>tr.unmount());
  }
  /* HONORAIRES et Trésorerie */
  let tr3;TR.act(()=>{tr3=TR.create(React.createElement(M.Honoraires,{data:d0,ch:kL,save(){}}))});
  chk((texte(tr3.root).match(/Facture d’avant la création de CP Constructions/g)||[]).length===2,'HONORAIRES : les 2 factures d’avant la société le disent');
  TR.act(()=>tr3.unmount());
  let tr4;TR.act(()=>{tr4=TR.create(React.createElement(M.Tresorerie,{data:d0,save(){}}))});
  chk(/SOCIÉTÉ CRÉÉE LE/.test(texte(tr4.root))&&tr4.root.findAll(n=>n.type==='input'&&n.props.type==='date'&&n.props.value==='2026-01-08').length===1,
    'Trésorerie : la date de création, d’office le 08/01/2026');
  TR.act(()=>tr4.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
