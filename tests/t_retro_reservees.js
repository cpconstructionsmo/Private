/* Rétrocessions réservées à certains comptes (RÉGLAGES › Rétrocessions,
   data.retroReservees) : pour les autres comptes, rien ne s'affiche — champ
   du lot, total du quantitatif, Honoraires › Rétrocessions, chiffrage des
   prospects, bordereaux — et le chiffrage interne sort sans elles, sauf si
   un compte autorisé coche de les inclure. Sans réservation, tout est comme
   avant. Masquage à l'écran seulement. Comptes et données fictifs. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Marches','Honoraires','Donnees','SortirChiffrageInterne','PostesChiffrage','EMPTY','utilisateurConnecte','voitRetro',
  'retroReservees','chiffrageInterneLignes','chiffrageInterneDocumentXml','lignesDocumentXml']);
const MOI='patron@example.fr', AUTRE='collegue@example.fr';
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',tva:20,honorairesMontant:5000};
const ART={id:'a1',nom:'SARL Fictive',corps:'Maçonnerie'};
const LOT={id:'m1',chantierId:'c1',lot:'GROS ŒUVRE',artisanId:'a1',montantHT:10000,tva:20,statut:'signe',retroPct:8,retroPctApplique:8,prixBase:9200,factures:[]};
const P={id:'p1',nom:'Maison Fictive',client:'M. Fictif',tva:20,margePct:10,
  postes:[{id:'x1',libelle:'GROS ŒUVRE',montant:10000,retroPct:8},{id:'x2',libelle:'PEINTURE',montant:2000}]};
const base=extra=>({...M.EMPTY,chantiers:[CH],artisans:[ART],marches:[{...LOT}],commandes:[],prospects:[P],...(extra||{})});
const texte=el=>norm(texteInst(el));
const voir=(el,props)=>{let tr;TR.act(()=>{tr=TR.create(React.createElement(el,props))});const t=texte(tr.root);TR.act(()=>tr.unmount());return t};

(async()=>{
/* 1. qui voit */
{
  M.utilisateurConnecte(AUTRE);
  chk(M.voitRetro(base()),'sans réservation : tout le monde les voit, comme avant');
  const d=base({retroReservees:[' Patron@Example.fr ']});
  chk(M.retroReservees(d).join()===MOI&&M.voitRetro(d,MOI)&&!M.voitRetro(d,AUTRE)&&!M.voitRetro(d,''),
    'réservées : le compte autorisé (casse et espaces ignorés), pas les autres ni un compte inconnu');
}
/* 2. la fiche du lot et l'onglet Honoraires */
{
  const ouvrirLot=(d,qui)=>{
    M.utilisateurConnecte(qui);let data=d, tr;
    const props=()=>({data,ch:CH,save:x=>{data=x;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
    TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
    TR.act(()=>tr.root.findAll(n=>n.type==='button').find(n=>/Modifier le lot/.test(texteInst(n))).props.onClick());
    const t=texte(tr.root);TR.act(()=>tr.unmount());return t;
  };
  const d=base({retroReservees:[MOI]});
  chk(/RÉTROCESSION — INTERNE/.test(ouvrirLot(base(),AUTRE)),'sans réservation : le champ du lot, pour tous');
  chk(/RÉTROCESSION — INTERNE/.test(ouvrirLot(d,MOI)),'réservées : le compte autorisé voit le champ du lot');
  chk(!/RÉTROCESSION|rétrocession/i.test(ouvrirLot(d,AUTRE)),'un autre compte : plus rien sur la rétrocession dans la fiche du lot');
  M.utilisateurConnecte(MOI);
  chk(/RÉTROCESSIONS/.test(voir(M.Honoraires,{data:d,ch:CH,save(){}}))&&/Recette totale du chantier — honoraires \+ rétrocessions/.test(voir(M.Honoraires,{data:d,ch:CH,save(){}})),
    'Honoraires : la section et la recette totale, pour le compte autorisé');
  M.utilisateurConnecte(AUTRE);
  const h=voir(M.Honoraires,{data:d,ch:CH,save(){}});
  chk(!/rétrocession/i.test(h)&&/MES FACTURES/.test(h),'Honoraires, un autre compte : les factures d’honoraires, aucune rétrocession');
}
/* 3. le chiffrage d'un prospect */
{
  const d=base({retroReservees:[MOI]});
  const postes=qui=>{M.utilisateurConnecte(qui);return voir(M.PostesChiffrage,{data:d,save(){},p:P,postes:P.postes,onChange(){}})};
  chk(/Rétrocession/.test(postes(MOI)),'postes du chiffrage : le taux, pour le compte autorisé');
  chk(!/Rétrocession|rétrocession/.test(postes(AUTRE)),'postes du chiffrage, un autre compte : ni taux ni forfait');
}
/* 4. le chiffrage interne */
{
  const L=M.chiffrageInterneLignes(P,[]), S=M.chiffrageInterneLignes(P,[],true);
  chk(L[0].includes('Rétrocession')&&L.some(l=>l[0]==='Rétrocession totale'),'Excel : la colonne et le total, d’ordinaire');
  chk(!S[0].includes('Rétrocession')&&!S.some(l=>l[0]==='Rétrocession totale')&&S.every(l=>l.length===9),'Excel sans rétrocession : ni colonne ni total');
  const avec=norm(String(M.lignesDocumentXml(M.chiffrageInterneDocumentXml(P,null,[])))), sans=norm(String(M.lignesDocumentXml(M.chiffrageInterneDocumentXml(P,null,[],true))));
  chk(/Rétrocession totale prévue/.test(avec)&&!/Rétro|rétrocession/i.test(sans)&&/Marge maîtrise d’œuvre/.test(sans),'Word sans rétrocession : la marge reste, la rétrocession disparaît');
  const carte=(d,qui)=>{M.utilisateurConnecte(qui);let tr;TR.act(()=>{tr=TR.create(React.createElement(M.SortirChiffrageInterne,{data:d,p:{...P,commercial:'Commercial Fictif'},maj(){}}))});return tr};
  let tr=carte(base({retroReservees:[MOI]}),MOI);
  const cases=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&/Inclure les rétrocessions/.test(texteInst(n.parent)));
  chk(cases().length===1&&!cases()[0].props.checked&&/Détail des postes et des options, marge/.test(texte(tr.root)),
    'réservées, compte autorisé : « Inclure les rétrocessions », décochée d’office');
  TR.act(()=>cases()[0].props.onChange({target:{checked:true}}));
  chk(/avec rétrocession, marge/.test(texte(tr.root)),'cochée : le document les porte');
  TR.act(()=>tr.unmount());
  tr=carte(base({retroReservees:[MOI]}),AUTRE);
  chk(!cases().length&&!/rétrocession/i.test(texte(tr.root)),'un autre compte : ni la case, ni le mot');
  TR.act(()=>tr.unmount());
  tr=carte(base(),AUTRE);
  chk(!cases().length&&/avec rétrocession, marge/.test(texte(tr.root)),'sans réservation : comme avant');
  TR.act(()=>tr.unmount());
}
/* 5. le réglage */
{
  M.utilisateurConnecte(MOI);
  let data=base(), tr;
  const props=()=>({data,save:x=>{data=x;TR.act(()=>{tr.update(React.createElement(M.Donnees,props()))})},session:{user:{email:MOI}}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Donnees,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  chk(/Visibles par tous les comptes connectés/.test(texte(tr.root))&&!!btn(/^Les réserver à mon compte \(patron@example\.fr\)$/),'réglage : visibles par tous, « Les réserver à mon compte »');
  TR.act(()=>btn(/^Les réserver à mon compte/).props.onClick());
  chk(data.retroReservees.join()===MOI&&/Réservées à :/.test(texte(tr.root)),'réservées à mon compte');
  const champ=tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Autre adresse autorisée')[0];
  TR.act(()=>champ.props.onChange({target:{value:'Associe@Example.fr'}}));
  TR.act(()=>btn(/^Ajouter$/).props.onClick());
  chk(data.retroReservees.join()===MOI+',associe@example.fr','une autre adresse ajoutée');
  TR.act(()=>btn(/^Les rendre visibles à tous$/).props.onClick());
  chk(!data.retroReservees.length&&M.voitRetro(data,AUTRE),'de nouveau visibles par tous');
  TR.act(()=>tr.unmount());
  M.utilisateurConnecte(AUTRE);
  data=base({retroReservees:[MOI]});
  TR.act(()=>{tr=TR.create(React.createElement(M.Donnees,{data,save(){},session:{user:{email:AUTRE}}}))});
  /* (la carte « Version » peut citer la mise à jour : on cherche le réglage lui-même) */
  chk(!/Les réserver à mon compte|Réservées à :|Visibles par tous les comptes|Les rendre visibles à tous/.test(texte(tr.root)),'un autre compte : le réglage n’apparaît pas');
  TR.act(()=>tr.unmount());
}
M.utilisateurConnecte('');
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
