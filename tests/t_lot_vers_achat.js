/* Un lot qui est en fait un achat chez un fournisseur (menuiseries achetées en
   direct) passe dans les achats de matériaux, sans rien ressaisir :
   désignation, quantitatif et prix tels qu'au lot (rétrocession comprise),
   remise, TVA, notes, factures, trace du chiffrage ; fournisseur repris du
   bordereau. Un lot engagé comme un marché (avenant, marché signé, PV,
   facture répartie, avoir déduit) ne passe pas. À la reprise du chiffrage
   vendu, un poste au bordereau d'un fournisseur devient d'office un achat.
   Données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Marches','EMPTY','achatDepuisLot','lotVersAchat','lotVersAchatBlocages','lotsDepuisChiffrage','reprendreChiffrageEnLots'],{confirm:()=>true});
const art=(i,libelle,qt,pu)=>({id:'q'+i,ref:'r'+i,code:'C'+i,libelle,unite:'U',pu,qt});
const Q={bordereauId:'bF',nom:'ACHAT MENUISERIES — Fournisseur Fictif',lignes:[art(1,'Fenêtre PVC',4,540),art(2,'Porte-fenêtre',2,1080),art(3,'Baie coulissante',0,2000)]};
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',tva:20,prospectId:'p1'};
const LOT={id:'m9',chantierId:'c1',lot:'ACHAT MENUISERIES EXTÉRIEURES',artisanId:'',montantHT:4320,tva:20,statut:'consulter',
  quantitatif:Q,retroPct:8,retroPctApplique:8,notes:'Livraison sur chantier',dateSignature:'',
  factures:[{id:'f1',montant:1000,date:'2026-11-02',numero:'A-1',lien:'https://drive.google.com/file/d/f1/view'}],
  depuisProspect:{prospectId:'p1',posteId:'x2',le:'2026-12-01'}};
const base=()=>({...M.EMPTY,chantiers:[CH],commandes:[],
  artisans:[{id:'a1',nom:'SARL Maçonnerie Fictive',corps:'Maçonnerie'}],
  fournisseurs:[{id:'fo1',nom:'Menuiseries Fictives SA'}],
  bordereaux:[{id:'bF',nom:'Fournisseur Fictif',artisanIds:[],fournisseurIds:['fo1'],articles:[]},{id:'bA',nom:'Maçonnerie',artisanIds:['a1'],fournisseurIds:[],articles:[]}],
  prospects:[{id:'p1',nom:'Maison Fictive',statut:'gagne',chantierId:'c1',tva:20,postes:[
    {id:'x1',libelle:'GROS ŒUVRE',montant:1000,quantitatif:{bordereauId:'bA',nom:'Maçonnerie',lignes:[art(9,'Béton',10,100)]}},
    {id:'x2',libelle:'ACHAT MENUISERIES EXTÉRIEURES',montant:4320,quantitatif:Q}]}],
  marches:[{...LOT}]});

(async()=>{
/* 1. le moteur */
{
  const c=M.achatDepuisLot(base(),LOT);
  chk(c.designation==='ACHAT MENUISERIES EXTÉRIEURES'&&c.montant===4320&&c.tva===20&&c.fournisseur==='Menuiseries Fictives SA','désignation, montant, TVA, et le fournisseur du bordereau');
  chk(c.quantitatif.lignes.length===3&&c.retroPctApplique===8&&c.notes==='Livraison sur chantier'&&c.factures.length===1&&c.facture===1000
    &&c.statut==='a_commander'&&c.depuisProspect.posteId==='x2','quantitatif, rétrocession portée sur les prix, notes, factures, trace du chiffrage');
  const r=M.lotVersAchat(base(),CH,LOT);
  chk(!r.data.marches.length&&r.data.commandes.length===1&&r.data.commandes[0].chantierId==='c1'&&r.data.commandes[0].depuisLot.id==='m9','le lot quitte les marchés, l’achat le remplace');
  chk(M.achatDepuisLot({...base(),bordereaux:[]},LOT).fournisseur==='','sans fournisseur au bordereau : à préciser');
  const bl=(x,chx)=>{try{M.lotVersAchat(base(),chx||CH,{...LOT,...x});return ''}catch(e){return e.message}};
  chk(/il porte un avenant/.test(bl({avenants:[{id:'v1'}]}))&&/marché signé est déposé/.test(bl({signes:[{id:'s1',nom:'s',lien:'L'}]}))
    &&/PV de réception est produit/.test(bl({},{...CH,pvs:{m9:{genere:{nom:'pv'}}}}))
    &&/facture est répartie/.test(bl({factures:[{id:'f2',montant:5,repartition:{id:'r'}}]}))&&/avoir est déduit/.test(bl({avoirsDeduits:[{factureId:'f'}]})),
    'un lot engagé comme un marché ne passe pas, et la raison est dite');
}
/* 2. la reprise du chiffrage : le poste d'un fournisseur devient un achat */
{
  const data={...base(),marches:[]};
  const L=M.lotsDepuisChiffrage(data,CH,data.prospects[0]);
  const x2=L.find(x=>x.poste.id==='x2'), x1=L.find(x=>x.poste.id==='x1');
  chk(x2.achat&&x2.fournisseur==='Menuiseries Fictives SA'&&!x1.achat,'bordereau d’un fournisseur : achat d’office ; d’un artisan : lot');
  const r=M.reprendreChiffrageEnLots(data,CH,data.prospects[0],{x1:{on:true,achat:false},x2:{on:true,achat:true}});
  chk(r.lots.length===1&&r.achats.length===1&&r.data.commandes[0].designation==='ACHAT MENUISERIES EXTÉRIEURES'&&r.data.commandes[0].depuisProspect.le,
    'un lot et un achat créés');
  const L2=M.lotsDepuisChiffrage(r.data,CH,data.prospects[0]);
  chk(L2.find(x=>x.poste.id==='x2').repris&&L2.find(x=>x.poste.id==='x1').repris,'repris tous les deux : rien n’est doublé');
  const L3=M.lotsDepuisChiffrage(M.lotVersAchat(base(),CH,LOT).data,CH,data.prospects[0]);
  chk(!!L3.find(x=>x.poste.id==='x2').repris,'un lot passé en achat reste repris');
}
/* 3. à l'écran : la fiche du lot */
{
  let data=base(), tr, ouverts=[];
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd:id=>ouverts.push(id),onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/Modifier le lot/).props.onClick());
  TR.act(()=>btn(/Pas un artisan mais un fournisseur \? Passer ce lot en achat de matériaux/).props.onClick());
  chk(/Passer « ACHAT MENUISERIES EXTÉRIEURES » en achat de matériaux/.test(t())&&/le quantitatif \(2 articles\), 4 320 € HT, la TVA \(20 %\), sa facture, les notes/.test(t())
    &&/Fournisseur : Menuiseries Fictives SA \(d’après le bordereau\)/.test(t()),'l’aperçu dit ce qui suit et le fournisseur');
  TR.act(()=>btn(/^Passer en achat de matériaux$/).props.onClick());
  chk(!data.marches.length&&data.commandes.length===1&&data.commandes[0].fournisseur==='Menuiseries Fictives SA','passé : un achat, plus de lot');
  chk(/✓ « ACHAT MENUISERIES EXTÉRIEURES » est maintenant un achat de matériaux/.test(t())&&/ACHATS DE MATÉRIAUX/.test(t()),'l’écran le dit, l’achat est dans la liste');
  TR.act(()=>btn(/^Ouvrir l’achat ›$/).props.onClick());
  chk(ouverts[0]===data.commandes[0].id,'« Ouvrir l’achat » ouvre la commande');
  TR.act(()=>tr.unmount());
}
/* 4. un lot avec un avenant : refusé, la raison dite */
{
  let data={...base(),marches:[{...LOT,avenants:[{id:'v1',numero:1}]}]}, tr;
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/Modifier le lot/).props.onClick());
  TR.act(()=>btn(/Passer ce lot en achat de matériaux/).props.onClick());
  chk(btn(/^Passer en achat de matériaux$/).props.disabled&&/Impossible : il porte un avenant/.test(norm(texteInst(tr.root))),'avec un avenant : bouton grisé, raison dite');
  TR.act(()=>tr.unmount());
}
/* 5. à l'écran : la reprise du chiffrage propose l'achat */
{
  let data={...base(),marches:[]}, tr;
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/^Reprendre le chiffrage en lots de marché$/).props.onClick());
  const caseAchat=tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Achat chez un fournisseur : ACHAT MENUISERIES EXTÉRIEURES')[0];
  chk(caseAchat&&caseAchat.props.checked&&/Menuiseries Fictives SA/.test(norm(texteInst(tr.root))),'le poste du fournisseur : « Achat chez un fournisseur » coché, le fournisseur nommé');
  chk(!!btn(/^Créer 1 lot et 1 achat \(/),'le bouton dit 1 lot et 1 achat');
  TR.act(()=>btn(/^Créer 1 lot et 1 achat/).props.onClick());
  chk(data.marches.length===1&&data.commandes.length===1&&/✓ 1 lot et 1 achat de matériaux créés depuis le chiffrage vendu/.test(norm(texteInst(tr.root))),'créés, et dit');
  TR.act(()=>tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
