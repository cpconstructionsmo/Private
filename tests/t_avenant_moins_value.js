/* Avenant d'un lot en moins-value (lot carrelage, données fictives) :
   - une ligne « Moins-value … » laissée en « + Ajout » s'ajoutait au
     marché : le libellé la trahit, l'écran le signale et la corrige d'un clic ;
   - tant que l'avenant n'est pas reporté, la liste des lots le dit sous le
     montant du marché, et la fiche dit pourquoi le marché n'a pas bougé ;
   - signé, « Déduire … du budget client et du marché » baisse le HT. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Marches','EMPTY','avenantsNonReportes','AV_LIBELLE_MOINS'],{confirm:()=>true});
const lien=id=>'https://drive.google.com/file/d/'+id+'/view';
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',emailClient:'client@example.fr',tva:20,budgetClientTTC:100000};
const ART={id:'a1',nom:'SARL Carrelage Fictive',email:'artisan@example.fr'};
const AV={id:'v1',numero:1,date:'2026-12-01',contexte:'',incidenceDelai:'',
  lignes:[{id:'l1',libelle:'Moins-value chape liquide en R.D.C',qt:121,unite:'m²',pu:24,signe:1}],lien:lien('AV1'),dateSignature:'',budgetAppliqueLe:''};
const LOT={id:'m1',chantierId:'c1',lot:'Chape liquide & carrelage',artisanId:'a1',montantHT:13019,tva:20,statut:'signe',
  dateSignature:'2026-05-25',factures:[],avenants:[AV]};
let data={...M.EMPTY,chantiers:[CH],artisans:[ART],marches:[LOT],commandes:[]},tr;
const arbre=()=>React.createElement(M.Marches,{data,ch:data.chantiers[0],save:d=>{data=d;TR.act(()=>{tr.update(arbre())})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
TR.act(()=>{tr=TR.create(arbre())});
const t=()=>norm(texteInst(tr.root));
const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));

chk(M.AV_LIBELLE_MOINS.test('Moins-value chape')&&M.AV_LIBELLE_MOINS.test('moins value')&&!M.AV_LIBELLE_MOINS.test('Chape liquide'),'libellés de moins-value reconnus');
chk(/avenant n° 1 : \+ 2 904 € HT — pas encore signé/.test(t()),'liste des lots : l’avenant pas encore reporté est dit sous le montant');
TR.act(()=>{btn(/Modifier le lot/).props.onClick()});
chk(/parle d’une moins-value, mais la ligne est en « \+ Ajout »/.test(t()),'ligne « Moins-value » en « + Ajout » : signalée');
chk(/ne change qu’une fois l’avenant signé/.test(t()),'non signé : la fiche dit pourquoi le marché n’a pas bougé');
TR.act(()=>{btn(/Passer en « − Suppression »/).props.onClick()});
chk(!/parle d’une moins-value/.test(t())&&/− 2 904 €/.test(t()),'un clic la passe en « − Suppression »');
const date=tr.root.findAll(n=>n.type==='input'&&n.props.type==='date'&&norm(texteInst(n.parent)).startsWith('DATE DE SIGNATURE')).pop();
TR.act(()=>{date.props.onChange({target:{value:'2026-12-01'}})});
const ded=btn(/^Déduire .* TTC du budget client et du marché$/);
chk(!!ded,'signé : « Déduire … du budget client et du marché »');
TR.act(()=>{ded.props.onClick()});
const m=data.marches[0];
chk(m.montantHT===13019-2904&&m.avenants[0].budgetAppliqueLe,'le marché baisse de 2 904 € HT');
chk(!M.avenantsNonReportes(m).length,'reporté : plus signalé dans la liste');
fin();
