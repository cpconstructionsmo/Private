/* Un deuxième chiffrage pour le même client : depuis la fiche prospect,
   « ＋ Nouveau chiffrage pour ce client » crée une nouvelle fiche (aperçu
   d'abord). Elle reprend le client, la découverte, le terrain, les pièces et
   les visites ; le chiffrage se recopie ou repart de zéro ; ce qui appartient
   au premier chiffrage (statut, réponse, PDF remis, dates, notes, contrat)
   reste sur lui, et la première fiche n'est pas réécrite. Les chiffrages du
   client se retrouvent sur chacune. Données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Prospects','EMPTY','nouveauChiffrageClient','nomNouveauChiffrage','chiffragesDuClient','prospectPrixTTC']);

const P1={id:'p1',categorie:'neuf',nom:'FICTIF - VILLE FICTIVE',civilite:'M.',client:'M. Fictif',client2:'Mme Fictive',afficherClient2:true,
  telClient:'0600000000',emailClient:'fictif@example.fr',adresseClient:'1 rue Fictive',commune:'Ville Fictive',
  commercial:'Commercial Fictif',demandeLe:'2026-11-02',statut:'chiffre',remisLe:'2026-11-20',reponse:'Chiffrage remis',
  valideLe:'2026-11-21',avisEnvoyeLe:'2026-11-21',dossierLe:'2026-11-22',contratMoeLe:'2026-11-23',
  surfaceHabitable:99,nbChambres:3,niveaux:'Plain-pied',decouverte:{style:'Traditionnel'},
  postes:[{id:'po1',libelle:'MAÇONNERIE',montant:50000,retroPct:5},{id:'po2',libelle:'CHARPENTE',montant:20000}],
  optionsChiffrage:[{id:'o1',libelle:'CARRELAGE',montant:3000,incluse:false,initiale:{type:'poste',posteId:'po2'}}],
  margePct:15,tva:20,produits:['pr1'],pj:{bornage:{fichiers:[{id:'b1',nom:'Bornage.pdf',lien:'https://drive.google.com/file/d/B1/view'}]}},
  visites:[{id:'v1',le:'2026-11-01'}],chiffrages:[{id:'c1',nom:'Chiffrage.pdf',lien:'https://drive.google.com/file/d/C1/view'}],
  notesDossier:[{id:'n1',texte:'Rappeler',rappel:'2026-12-20',creeLe:'2026-11-02T10:00:00Z'}],
  contratTravauxTTC:180000,contratDoCout:4000,contratAleasPct:3,dossierDetailPostes:true};
const autre={id:'p9',nom:'AUTRE CLIENT FICTIF',client:'M. Autre',statut:'demande',demandeLe:'2026-11-01',postes:[],produits:[]};

/* 1. le moteur */
{
  const data={...M.EMPTY,prospects:[P1,autre]};
  chk(M.nomNouveauChiffrage(data,P1)==='FICTIF - VILLE FICTIVE — chiffrage 2','le nom proposé : celui de la fiche, « — chiffrage 2 »');
  const q=M.nouveauChiffrageClient(P1,{nom:'FICTIF - VILLE FICTIVE — chiffrage 2',repartir:true,le:'2026-12-15'});
  chk(q.id&&q.id!=='p1'&&q.client==='M. Fictif'&&q.client2==='Mme Fictive'&&q.emailClient==='fictif@example.fr'&&q.commune==='Ville Fictive'
    &&q.decouverte.style==='Traditionnel'&&q.surfaceHabitable===99&&q.visites.length===1&&q.pj.bornage.fichiers.length===1&&q.produits[0]==='pr1',
    'repris : le client et le 2e acheteur, la découverte, le terrain, les pièces, les visites, les produits');
  chk(q.postes.length===2&&q.postes[0].retroPct===5&&q.optionsChiffrage[0].initiale.posteId==='po2'&&q.margePct===15&&q.tva===20&&q.dossierDetailPostes===true&&q.contratAleasPct===3,
    '« Repartir de ce chiffrage » : postes, options (et leur prestation initiale), marge, TVA, réglages recopiés');
  chk(q.statut==='demande'&&q.demandeLe==='2026-12-15'&&q.remisLe===''&&q.reponse===''&&!q.chiffrages.length&&!q.notesDossier.length
    &&q.valideLe===undefined&&q.avisEnvoyeLe===undefined&&q.dossierLe===undefined&&q.contratMoeLe===undefined
    &&q.contratTravauxTTC===undefined&&q.contratDoCout===undefined&&!q.archive&&!q.chantierId,
    'non repris : statut, réponse, PDF remis, dates de remise, validation, envoi et documents, notes, montants du contrat');
  chk(q.chiffrageRacine==='p1'&&q.chiffrageDe.id==='p1'&&q.chiffrageDe.repris===true&&q.chiffrageDe.le==='2026-12-15','la nouvelle fiche sait d’où elle vient');
  q.postes[0].montant=1;q.decouverte.style='Contemporain';
  chk(P1.postes[0].montant===50000&&P1.decouverte.style==='Traditionnel','une copie : la modifier ne touche pas la première fiche');
  const v=M.nouveauChiffrageClient(P1,{nom:'',repartir:false,le:'2026-12-15'});
  chk(!v.postes.length&&!v.optionsChiffrage.length&&v.margePct===15&&v.client==='M. Fictif'&&v.nom==='FICTIF - VILLE FICTIVE'&&v.chiffrageDe.repris===false,
    '« Chiffrage vierge » : postes et options vides, le client et le taux de marge gardés');
  const d2={...data,prospects:[P1,{...q,nom:'FICTIF - VILLE FICTIVE — chiffrage 2'},autre]};
  chk(M.chiffragesDuClient(d2,P1).length===2&&M.chiffragesDuClient(d2,q).length===2&&M.chiffragesDuClient(d2,autre).length===1,
    'les chiffrages d’un client se retrouvent depuis chacun, pas ceux d’un autre');
  chk(M.nomNouveauChiffrage(d2,q)==='FICTIF - VILLE FICTIVE — chiffrage 3','depuis le 2e, le suivant est le 3e, au nom de la première fiche');
}

/* 2. à l'écran */
{
  let data={...M.EMPTY,prospects:[JSON.parse(JSON.stringify(P1)),autre]}, tr;
  const rendre=cible=>React.createElement(M.Prospects,{data,save:d=>{data=d;TR.act(()=>{tr.update(rendre(cible))})},cible});
  TR.act(()=>{tr=TR.create(rendre('p1'))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const avant=JSON.stringify(data.prospects[0]);
  chk(!!btn(/^＋ Nouveau chiffrage pour ce client$/)&&!/CHIFFRAGES DE CE CLIENT/.test(t()),'un seul chiffrage : le bouton, pas encore de liste');
  TR.act(()=>btn(/^＋ Nouveau chiffrage pour ce client$/).props.onClick());
  const champ=tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Nom de la nouvelle fiche')[0];
  chk(champ&&champ.props.value==='FICTIF - VILLE FICTIVE — chiffrage 2'&&/NOUVEAU CHIFFRAGE POUR M\. FICTIF ET MME FICTIVE/.test(t())
    &&/Repartir de ce chiffrage/.test(t())&&/Chiffrage vierge/.test(t())&&/Cette fiche-ci ne change pas/.test(t())&&data.prospects.length===2,
    'l’aperçu : le nom proposé, les deux façons de partir, ce qui est repris ou non ; rien d’enregistré');
  TR.act(()=>champ.props.onChange({target:{value:'FICTIF - VILLE FICTIVE — à étage'}}));
  TR.act(()=>btn(/^Créer le chiffrage$/).props.onClick());
  const q=data.prospects.find(x=>x.chiffrageRacine==='p1');
  chk(data.prospects.length===3&&q&&q.nom==='FICTIF - VILLE FICTIVE — à étage'&&q.postes.length===2&&q.statut==='demande',
    'la nouvelle fiche est créée, au nom saisi, chiffrage recopié, « Chiffrage demandé »');
  chk(JSON.stringify(data.prospects.find(x=>x.id==='p1'))===avant,'la première fiche n’est pas réécrite');
  chk(/FICTIF - VILLE FICTIVE — à étage/.test(t())&&/Nouveau chiffrage créé le .* depuis « FICTIF - VILLE FICTIVE » \(chiffrage recopié\)/.test(t())
    &&/CHIFFRAGES DE CE CLIENT \(2\)/.test(t())&&/fiche ouverte/.test(t()),'la nouvelle fiche s’ouvre, dit d’où elle vient et liste les chiffrages du client');
  TR.act(()=>btn(/^Ouvrir ›$/).props.onClick());
  chk(/Chiffré — remis au commercial/.test(t())&&/CHIFFRAGES DE CE CLIENT \(2\)/.test(t())&&/FICTIF - VILLE FICTIVE — à étage/.test(t())&&!/Nouveau chiffrage créé le/.test(t()),
    '« Ouvrir › » ramène à la première fiche, qui liste aussi le second chiffrage');
}
fin();
