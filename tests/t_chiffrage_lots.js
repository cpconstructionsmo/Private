/* Marchés › « Reprendre le chiffrage vendu en lots de marché » : chaque poste
   du prospect vendu devient un lot ordinaire du chantier (quantitatif,
   remise, rétrocession, TVA), modifiable ensuite ; l'entreprise est proposée
   quand le bordereau n'en connaît qu'une ; un poste déjà repris ou dont le
   corps d'état a déjà son lot n'est pas doublé ; la majoration de tarif par
   corps (prix de vente) n'entre pas dans le marché ; les options vendues
   sont nommées. Données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
let confirme=true;
const M=charger(['Marches','EMPTY','lotsDepuisChiffrage','reprendreChiffrageEnLots','posteMontantVente','prixAvecRetro'],{confirm:()=>confirme});
const art=(i,id,libelle,qt,pu,extra)=>({id:'q'+i,ref:id,code:'C'+i,libelle,unite:'M²',pu,qt,...(extra||{})});
const P={id:'p1',nom:'Maison Fictive',client:'M. Fictif',statut:'gagne',chantierId:'c1',tva:10,
  postes:[
    {id:'x1',libelle:'TERRASSEMENT',montant:1000,quantitatif:{bordereauId:'b1',nom:'011 TERRASSEMENT',
      lignes:[art(1,'t1','Décapage',100,4,{regle:{grandeur:'sol',pieces:[]}}),art(2,'t2','Fouilles',20,30)]}},
    {id:'x2',libelle:'GROS ŒUVRE',montant:2040.8,retroPct:2,retroPctApplique:2,quantitatif:{bordereauId:'b2',nom:'031 MAÇONNERIE',
      lignes:[{id:'t',type:'titre',libelle:'Fondations'},art(3,'g1','Béton',10,204.08)]}},
    {id:'x3',libelle:'CHARPENTE / COUVERTURE',montant:5000,retroPct:10,retroPctApplique:0,quantitatif:{bordereauId:'b3',nom:'054 CHARPENTE',
      lignes:[art(4,'c1','Fermette',10,500)]}},
    {id:'x4',libelle:'CARRELAGE',montant:1200,tva:5.5},
    {id:'x5',libelle:'PEINTURE',montant:800},
  ],
  optionsChiffrage:[{id:'o1',libelle:'Portes FUJI',montant:300,incluse:true},{id:'o2',libelle:'Non retenue',montant:50}]};
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',tva:10,prospectId:'p1'};
const base=()=>({...M.EMPTY,chantiers:[CH],prospects:[P],commandes:[],
  artisans:[{id:'a1',nom:'SARL Terrassement Fictive'},{id:'a2',nom:'SARL Maçonnerie A'},{id:'a3',nom:'SARL Maçonnerie B'},{id:'a4',nom:'SARL Peinture Fictive'}],
  bordereaux:[{id:'b1',nom:'Terrassement',artisanIds:['a1'],articles:[]},{id:'b2',nom:'Maçonnerie',artisanIds:['a2','a3'],articles:[]},
    {id:'b3',nom:'Charpente',artisanIds:[],articles:[]}],
  majorationsCorps:[{corps:'Carrelage',pct:3}],
  marches:[{id:'m0',chantierId:'c1',lot:'Peinture',artisanId:'a4',montantHT:750,statut:'signe',factures:[]}]});

(async()=>{
/* 1. le moteur */
{
  const data=base(), L=M.lotsDepuisChiffrage(data,CH,P), x=id=>L.find(y=>y.poste.id===id);
  chk(L.length===5,'un lot proposé par poste');
  chk(x('x1').lot.montantHT===1000&&x('x1').lot.artisanId==='a1'&&x('x1').articles===2&&!x('x1').lot.quantitatif.lignes[0].regle
    &&x('x1').lot.quantitatif.bordereauId==='b1'&&x('x1').lot.tva===undefined,
    'terrassement : son quantitatif (sans la règle du plan), l’entreprise du bordereau, la TVA du chantier');
  chk(x('x2').lot.artisanId===''&&x('x2').lot.retroPct===2&&x('x2').lot.retroPctApplique===2&&x('x2').lot.montantHT===2040.8
    &&x('x2').lot.quantitatif.lignes[0].type==='titre','gros œuvre : deux entreprises au bordereau, aucune imposée ; rétrocession et intertitre gardés');
  chk(x('x3').lot.retroPctApplique===10&&x('x3').lot.quantitatif.lignes[0].pu===M.prixAvecRetro(500,10)
    &&Math.abs(x('x3').lot.montantHT-M.posteMontantVente(P.postes[2]))<0.01,
    'charpente : la rétrocession de 10 % pas encore portée sur les prix l’est, au prix du chiffrage');
  chk(x('x4').lot.tva===5.5&&x('x4').lot.montantHT===1200&&!x('x4').lot.quantitatif&&x('x4').majPct===3,
    'carrelage : sa TVA (5,5 %), sans quantitatif ; la majoration de 3 % du prix de vente n’entre pas');
  chk(x('x5').memeLot&&x('x5').memeLot.id==='m0','peinture : un lot existe déjà, signalé');
  chk(L.every(y=>y.ecart===null),'chaque lot redonne le prix du chiffrage');
  const P2={...P,postes:[{...P.postes[0],montant:1500}]};
  chk(M.lotsDepuisChiffrage(data,CH,P2)[0].ecart===1500,'un quantitatif qui ne redonne pas le prix retenu : l’écart est signalé');
  const r=M.reprendreChiffrageEnLots(data,CH,P,{x1:{on:true,artisanId:'a1'},x2:{on:true,artisanId:'a3'},x5:{on:false}});
  chk(r.lots.length===2&&r.data.marches.length===3&&r.lots[1].artisanId==='a3'&&r.lots[0].chantierId==='c1'&&r.lots[0].statut==='a_realiser'
    &&r.lots[0].depuisProspect.posteId==='x1'&&r.lots[0].depuisProspect.le&&r.ht===3040.8,'création : les lots cochés, l’entreprise choisie, la trace du poste');
  const L2=M.lotsDepuisChiffrage(r.data,CH,P);
  chk(L2.find(y=>y.poste.id==='x1').repris&&!L2.find(y=>y.poste.id==='x3').repris,'un poste repris ne se reprend pas deux fois');
  P.postes[0].quantitatif.lignes[1].qt=99;
  chk(r.lots[0].quantitatif.lignes[1].qt===20,'le lot est une copie : le chiffrage du prospect ne bouge pas avec lui');
  P.postes[0].quantitatif.lignes[1].qt=20;
}
/* 2. à l'écran */
{
  let data=base(), tr;
  const props=()=>({data,ch:data.chantiers[0],save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  chk(/Le chiffrage vendu de Maison Fictive compte 4 postes pas encore repris en lots/.test(t()),'le chantier rappelle le chiffrage vendu');
  TR.act(()=>btn(/^Reprendre le chiffrage en lots de marché$/).props.onClick());
  const cases=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&/^Reprendre le poste /.test(n.props['aria-label']||''));
  chk(cases().length===5&&cases().filter(c=>c.props.checked).length===4,'cinq postes, quatre cochés (la peinture a déjà son lot)');
  chk(/Un lot « Peinture » existe déjà : décoché/.test(t())&&/Majoration de tarif de 3 % au chiffrage/.test(t())&&/Options vendues, à reporter à la main dans leur lot : Portes FUJI\./.test(t())
    &&/d’après le bordereau/.test(t()),'l’aperçu dit ce qui n’est pas repris tel quel');
  /* l'entreprise du gros œuvre, choisie ; la charpente, décochée */
  TR.act(()=>tr.root.findAll(n=>n.type==='select'&&n.props['aria-label']==='Entreprise du lot GROS ŒUVRE')[0].props.onChange({target:{value:'a2'}}));
  TR.act(()=>cases().find(c=>/CHARPENTE/.test(c.props['aria-label'])).props.onChange({target:{checked:false}}));
  chk(!!btn(/^Créer 3 lots \(/),'le bouton dit combien de lots');
  TR.act(()=>btn(/^Créer 3 lots/).props.onClick());
  const neufs=data.marches.filter(m=>m.depuisProspect);
  chk(neufs.length===3&&neufs.map(m=>m.lot).join()==='TERRASSEMENT,GROS ŒUVRE,CARRELAGE'&&neufs[1].artisanId==='a2'&&neufs[2].tva===5.5,
    'trois lots créés, à la suite, avec l’entreprise choisie et leur TVA');
  chk(/✓ 3 lots créés depuis le chiffrage vendu/.test(t())&&/TERRASSEMENT/.test(t()),'l’écran le dit, les lots sont dans la liste');
  TR.act(()=>btn(/^Fermer$/).props.onClick());
  chk(/compte 1 poste pas encore repris/.test(t()),'reste la charpente, rappelée');
  /* un lot créé s'ouvre et se modifie comme les autres */
  const ouvrirLot=tr.root.findAll(n=>n.type==='button'&&norm(texteInst(n))==='Modifier le lot ›')[1];
  TR.act(()=>ouvrirLot.props.onClick());
  chk(/1\. Le lot et son prix/.test(t())&&/2 articles servis/.test(t()),'le lot créé s’ouvre, avec son quantitatif');
  TR.act(()=>tr.unmount());
}
/* 3. un chantier sans prospect lié : le prospect se choisit */
{
  let data={...base(),chantiers:[{...CH,prospectId:''}],prospects:[{...P,chantierId:''}]}, tr;
  const props=()=>({data,ch:data.chantiers[0],save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/Reprendre le chiffrage d’un prospect en lots/).props.onClick());
  chk(/PROSPECT/.test(norm(texteInst(tr.root)))&&tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&/^Reprendre le poste /.test(n.props['aria-label']||'')).length===5,
    'sans lien : le prospect se choisit, ses postes s’affichent');
  TR.act(()=>tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
