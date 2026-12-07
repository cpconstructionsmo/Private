/* Un deuxième client sur la fiche du chantier (un couple, deux acheteurs) :
   il se saisit (« + Ajouter un deuxième client ») ou se reprend du 2e
   acheteur du prospect d'un clic, passe tout seul d'un prospect signé au
   chantier, reçoit les mails envoyés au client, et figure à côté du client
   comme maître d'ouvrage sur les documents (« X et Y »). Sans second client,
   rien ne change. Données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Fiche','Prospects','Chantiers','EMPTY','nomsClients','emailsDuChantier','emailsClients','clientsAvecEmail',
  'pvMaitreOuvrage','avenantClientDonnees','contratPourChantier','crIntervenants','ViserFacture'],{confirm:()=>true});
const CH={id:'c1',nom:'Maison Fictive',client:'Dupont Paul',telClient:'0600000001',emailClient:'paul@example.fr',
  adresse:'Lotissement Fictif',adresseClient:'1 rue Fictive',statut:'travaux',docs:{},jalons:[],tva:20,budgetClientTTC:100000};
const AVEC2={...CH,client2:'Martin Julie',telClient2:'0600000002',emailClient2:'julie@example.fr',adresseClient2:''};
const P={id:'p1',nom:'Maison Fictive',client:'Dupont Paul',civilite:'M.',client2:'Martin Julie',civilite2:'Mme',afficherClient2:true,
  telClient2:'0600000002',emailClient2:'julie@example.fr',emailClient:'paul@example.fr',statut:'chiffre',demandeLe:'2026-09-01',postes:[],produits:[]};

(async()=>{
/* 1. les noms et les adresses */
{
  chk(M.nomsClients(CH)==='Dupont Paul'&&M.nomsClients(AVEC2)==='Dupont Paul et Martin Julie','sur les documents : « X et Y », et le client seul sans second');
  chk(M.emailsDuChantier(CH).join()==='paul@example.fr'&&M.emailsDuChantier(AVEC2).join()==='paul@example.fr,julie@example.fr','les mails au client partent aux deux adresses');
  chk(M.emailsDuChantier({...AVEC2,emailClient2:'Paul@Example.fr'}).length===1,'une même adresse n’est comptée qu’une fois');
  const data={...M.EMPTY,prospects:[P]};
  chk(M.emailsClients({...CH,emailClient:'',prospectId:'p1'},data).join()==='paul@example.fr,julie@example.fr','sans e-mail sur le chantier : ceux du prospect, 2e acheteur compris');
  chk(M.clientsAvecEmail(AVEC2,data).map(x=>x.nom).join()==='Dupont Paul,Martin Julie','chaque adresse garde le nom de son client');
}
/* 2. les documents */
{
  const data={...M.EMPTY,prospects:[P]};
  chk(M.pvMaitreOuvrage(CH,{...M.EMPTY})==='Dupont Paul','PV sans second client : inchangé');
  chk(M.pvMaitreOuvrage(AVEC2,{...M.EMPTY})==='Dupont Paul et Martin Julie','PV : le second client du chantier');
  chk(M.pvMaitreOuvrage({...AVEC2,prospectId:'p1'},data)==='M. Dupont Paul et Mme Martin Julie','PV : avec les civilités du prospect quand les noms concordent');
  chk(M.pvMaitreOuvrage({...CH,prospectId:'p1'},data)==='M. Dupont Paul et Mme Martin Julie','PV : à défaut, le 2e acheteur du prospect, comme avant');
  const av={id:'a1',numero:'AV-001',date:'2026-12-01',objet:'Fictif',lignes:[]};
  chk(M.avenantClientDonnees(AVEC2,av,{...M.EMPTY}).client==='Dupont Paul et Martin Julie'&&M.avenantClientDonnees(CH,av,{...M.EMPTY}).client==='Dupont Paul',
    'avenant client : les deux maîtres d’ouvrage');
  const k=M.contratPourChantier(AVEC2,{...M.EMPTY});
  chk(k.client==='Dupont Paul'&&k.client2==='Martin Julie'&&!M.contratPourChantier(CH,{...M.EMPTY}).client2,'contrat de maîtrise d’œuvre du chantier : le second client y figure');
  chk(M.crIntervenants(AVEC2,{...M.EMPTY}).filter(x=>x.qualite==='Maître d’ouvrage').map(x=>x.nom).join()==='Dupont Paul,Martin Julie',
    'premier compte rendu : chacun sa ligne de présence');
}
/* 3. la fiche du chantier : ajouter, retirer, reprendre du prospect */
{
  let data={...M.EMPTY,chantiers:[{...CH,prospectId:'p1'}],prospects:[{...P,statut:'gagne',chantierId:'c1'}]}, tr;
  const props=()=>({data,ch:data.chantiers[0],save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Fiche,props()))})},back(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Fiche,props()))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const champ=lbl=>tr.root.findAll(n=>n.props&&n.props.label===lbl)[0].findAll(n=>n.type==='input')[0];
  TR.act(()=>btn(/^Modifier$/).props.onClick());
  chk(!!btn(/^\+ Ajouter un deuxième client$/)&&!/CLIENT 2/.test(t()),'replié tant qu’il n’est pas saisi');
  chk(!!btn(/^Reprendre le 2e acheteur du prospect : Mme Martin Julie$/),'le 2e acheteur du prospect se propose');
  TR.act(()=>btn(/^Reprendre le 2e acheteur du prospect/).props.onClick());
  chk(champ('CLIENT 2').props.value==='Martin Julie'&&champ('E-MAIL CLIENT 2').props.value==='julie@example.fr'&&champ('TÉL. CLIENT 2').props.value==='0600000002',
    'repris : nom, e-mail et téléphone');
  chk(data.chantiers[0].client2===undefined,'rien n’est enregistré avant « Enregistrer »');
  TR.act(()=>champ('ADRESSE DU CLIENT 2').props.onChange({target:{value:'5 rue Autre'}}));
  TR.act(()=>btn(/^Enregistrer$/).props.onClick());
  const c=data.chantiers[0];
  chk(c.client2==='Martin Julie'&&c.emailClient2==='julie@example.fr'&&c.adresseClient2==='5 rue Autre'&&c.client==='Dupont Paul','enregistré sur le chantier, le client inchangé');
  chk(/Dupont Paul et Martin Julie — Lotissement Fictif/.test(t()),'la fiche montre les deux clients');
  const ecrire=tr.root.findAll(n=>n.type==='a'&&/^Écrire aux clients$/.test(norm(texteInst(n))))[0];
  chk(ecrire&&ecrire.props.href==='mailto:paul@example.fr,julie@example.fr','« Écrire aux clients » : les deux adresses');
  chk(tr.root.findAll(n=>n.type==='a'&&n.props.href==='tel:0600000002').length===1,'le téléphone du second client');
  /* le retirer */
  TR.act(()=>btn(/^Modifier$/).props.onClick());
  chk(champ('CLIENT 2').props.value==='Martin Julie','à la modification, il s’affiche déplié');
  TR.act(()=>btn(/^Retirer$/).props.onClick());
  TR.act(()=>btn(/^Enregistrer$/).props.onClick());
  chk(data.chantiers[0].client2===''&&M.nomsClients(data.chantiers[0])==='Dupont Paul','retiré : le client seul');
  TR.act(()=>tr.unmount());
}
/* 4. un nouveau chantier, saisi à la main */
{
  let data={...M.EMPTY,chantiers:[]}, tr;
  /* le formulaire de création vit dans la liste des chantiers */
  const props=()=>({data,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Chantiers,props()))})},open(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Chantiers,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/^\+ Chantier$/).props.onClick());
  chk(!!btn(/^\+ Ajouter un deuxième client$/)&&!btn(/^Reprendre le 2e acheteur/),'création : le bouton, sans prospect à reprendre');
  TR.act(()=>btn(/^\+ Ajouter un deuxième client$/).props.onClick());
  const champ=lbl=>tr.root.findAll(n=>n.props&&n.props.label===lbl)[0].findAll(n=>n.type==='input')[0];
  TR.act(()=>champ('NOM DU CHANTIER').props.onChange({target:{value:'Maison Neuve Fictive'}}));
  TR.act(()=>champ('CLIENT').props.onChange({target:{value:'Durand Luc'}}));
  TR.act(()=>champ('CLIENT 2').props.onChange({target:{value:'Durand Anne'}}));
  TR.act(()=>champ('E-MAIL CLIENT 2').props.onChange({target:{value:'anne@example.fr'}}));
  TR.act(()=>btn(/^Enregistrer$/).props.onClick());
  const c=data.chantiers[0];
  chk(c&&c.client2==='Durand Anne'&&c.emailClient2==='anne@example.fr'&&M.nomsClients(c)==='Durand Luc et Durand Anne','créé avec ses deux clients');
  TR.act(()=>tr.unmount());
}
/* 5. un prospect signé devient un chantier : le 2e acheteur suit */
{
  let data={...M.EMPTY,prospects:[{...P}],chantiers:[]}, tr;
  const rendre=()=>React.createElement(M.Prospects,{data,save:d=>{data=d;TR.act(()=>{tr.update(rendre())})},cible:'p1'});
  TR.act(()=>{tr=TR.create(rendre())});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>btn(/^Transformer en chantier$/).props.onClick());
  const c=data.chantiers[0];
  chk(c&&c.client==='Dupont Paul'&&c.client2==='Martin Julie'&&c.emailClient2==='julie@example.fr'&&c.telClient2==='0600000002',
    'le chantier créé porte le second client');
  let data2={...M.EMPTY,prospects:[{...P,client2:'',afficherClient2:false,emailClient2:'',telClient2:''}],chantiers:[]};
  data=data2;TR.act(()=>{tr.update(rendre())});
  TR.act(()=>btn(/^Transformer en chantier$/).props.onClick());
  chk(data.chantiers[0]&&data.chantiers[0].client2===undefined,'sans 2e acheteur : rien de plus');
  TR.act(()=>tr.unmount());
}
/* 6. la facture visée part aux deux clients */
{
  let tr;
  const art={id:'a1',nom:'SARL Fictive',email:'artisan@example.fr',lienRib:'https://drive.google.com/file/d/rib/view'};
  const f={id:'f1',montant:1000,numero:'F-1',date:'2026-12-01',lien:'https://drive.google.com/file/d/f1/view'};
  const m={id:'m1',chantierId:'c1',lot:'LOT FICTIF',artisanId:'a1',montantHT:5000,factures:[f]};
  TR.act(()=>{tr=TR.create(React.createElement(M.ViserFacture,{f,ch:AVEC2,art,lot:'LOT FICTIF',data:{...M.EMPTY,artisans:[art],marches:[m]},marche:m,save(){}}))});
  TR.act(()=>tr.root.findAll(n=>n.type==='button'&&/Viser et envoyer au client/.test(texteInst(n)))[0].props.onClick());
  chk(/DESTINATAIRE\s*paul@example\.fr, julie@example\.fr/.test(norm(texteInst(tr.root))),'facture visée : les deux clients en destinataires');
  TR.act(()=>tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
