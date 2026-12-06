/* Marchés › statut d'un lot : « À réaliser », « Réalisé », « À signer »,
   « Signé » (liste voulue par CP Constructions). Il avance seul, jamais en
   arrière : rédiger le marché → « Réalisé » ; l'envoyer à l'artisan → « À
   signer » ; déposer le marché signé → « Signé ». Un ancien statut
   (« Devis reçu », « En cours »…) reste lisible, sans être réécrit.
   Drive et messagerie simulés ; données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const envois=[];
const M=charger(['Marches','EMPTY','STATUTS','statutMarche','avancerStatut','ajouterMarcheSigne'],{
  fetch:async(url,init,base)=>{
    if(/upload\/drive\/v3\/files\?uploadType=multipart&fields=id$/.test(url))return {ok:true,status:200,json:async()=>({id:'conv'})};
    if(/files\/conv\/export\?mimeType=application\/pdf/.test(url))return {ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode('%PDF-1.7 fictif').buffer};
    if(/gmail\/v1\/users\/me\/messages\/send/.test(url)){envois.push('mail');return {ok:true,status:200,json:async()=>({id:'g1'})}}
    if(/upload\/drive\/v3\/files\?uploadType=multipart/.test(url)){
      envois.push('drive');return {ok:true,status:200,json:async()=>({id:'up'+envois.length,webViewLink:'https://drive.google.com/file/d/up'+envois.length+'/view'})};
    }
    return base(url,init);
  }});
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',adresseClient:'2 rue Test',tva:20};
const ART={id:'a1',nom:'EURL Charpente Fictive',email:'artisan@example.fr',assureur:'Assurance Fictive',numPolice:'P-1',decennaleFin:'2099-12-31',siret:'000',adresse:'3 rue'};
const LOT=st=>({id:'m1',chantierId:'c1',lot:'CHARPENTE / COUVERTURE',artisanId:'a1',montantHT:30120.86,tva:20,statut:st,factures:[],dateSignature:'2026-12-05'});

(async()=>{
/* 1. la liste, et l'ordre */
{
  chk(M.STATUTS.map(s=>s.label).join(' | ')==='À réaliser | Réalisé | À signer | Signé','quatre statuts, dans l’ordre du marché');
  chk(M.statutMarche('devis').label==='Devis reçu'&&M.statutMarche('encours').label==='En cours'&&M.statutMarche('signe').label==='Signé','les anciens statuts restent lisibles');
  chk(M.avancerStatut('a_realiser','realise')==='realise'&&M.avancerStatut('devis','realise')==='realise'&&M.avancerStatut('','a_signer')==='a_signer'
    &&M.avancerStatut('a_signer','realise')==='a_signer'&&M.avancerStatut('signe','a_signer')==='signe'&&M.avancerStatut('receptionne','realise')==='receptionne',
    'il n’avance que vers l’avant');
  chk(M.ajouterMarcheSigne(LOT('a_signer'),{id:'s1',nom:'signé.pdf',lien:'L'}).statut==='signe'&&M.ajouterMarcheSigne(LOT('realise'),{id:'s1',nom:'s',lien:'L'}).statut==='signe'
    &&M.ajouterMarcheSigne(LOT('encours'),{id:'s1',nom:'s',lien:'L'}).statut===undefined,'déposé signé : « Signé » (un lot déjà en travaux ne recule pas)');
}
const ouvrir=lot=>{
  let data={...M.EMPTY,chantiers:[CH],artisans:[ART],marches:lot?[lot]:[],commandes:[]}, tr;
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const statut=()=>tr.root.findAll(n=>n.type==='select'&&n.findAll(o=>o.type==='option'&&o.props.value==='a_realiser').length)[0];
  if(lot)TR.act(()=>{btn(/Modifier le lot/).props.onClick()});
  return {tr,btn,statut,data:()=>data,t:()=>norm(texteInst(tr.root))};
};
/* 2. à l'écran : la liste, un nouveau lot, un ancien statut */
{
  let o=ouvrir(null);
  TR.act(()=>{o.btn(/^\+ Lot$/).props.onClick()});
  const opts=o.statut().findAll(n=>n.type==='option').map(n=>norm(texteInst(n)));
  chk(opts.join(' | ')==='À réaliser | Réalisé | À signer | Signé'&&o.statut().props.value==='a_realiser','un nouveau lot : les quatre statuts, « À réaliser » d’office');
  chk(/Il avance seul : « Réalisé » quand le marché est rédigé, « À signer » quand il est envoyé à l’artisan, « Signé » quand le marché signé est déposé/.test(o.t()),'l’écran dit qu’il avance seul');
  TR.act(()=>o.tr.unmount());
  o=ouvrir(LOT('devis'));
  const opts2=o.statut().findAll(n=>n.type==='option').map(n=>norm(texteInst(n)));
  chk(o.statut().props.value==='devis'&&opts2.includes('Devis reçu (ancien statut)')&&opts2.length===5,'un ancien statut : affiché tel quel, sans être réécrit');
  chk(/Devis reçu/.test(o.t()),'et dans la liste des lots');
  TR.act(()=>o.tr.unmount());
}
/* 3. il avance seul : rédigé, puis envoyé */
{
  envois.length=0;
  const o=ouvrir(LOT('a_realiser'));
  await TR.act(async()=>{await o.btn(/Rédiger le marché \(3 exemplaires\)/).props.onClick()});
  for(let k=0;k<60&&!/rédigé en 3 exemplaires/.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(o.statut().props.value==='realise','marché rédigé : « Réalisé »');
  TR.act(()=>{o.btn(/^Préparer l’envoi$/).props.onClick()});
  await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
  for(let k=0;k<60&&!/Mail envoyé/.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(envois.includes('mail')&&o.statut().props.value==='a_signer','envoyé à l’artisan : « À signer »');
  TR.act(()=>{o.btn(/^Enregistrer$/).props.onClick()});
  chk(o.data().marches[0].statut==='a_signer','enregistré');
  TR.act(()=>o.tr.unmount());
}
/* 4. un statut choisi plus loin ne recule pas */
{
  const o=ouvrir(LOT('a_signer'));
  await TR.act(async()=>{await o.btn(/Rédiger le marché \(3 exemplaires\)/).props.onClick()});
  for(let k=0;k<60&&!/rédigé en 3 exemplaires/.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(o.statut().props.value==='a_signer','« À signer » : rédiger de nouveau le marché ne le fait pas reculer');
  TR.act(()=>o.tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
