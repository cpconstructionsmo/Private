/* PIÈCES du chantier, d'après les plans d'exécution d'un dossier (données
   fictives) :
   - « Remplacer » change le contenu du même fichier du Drive : même lien,
     même partage « sans compte Google » (le QR des marchés mène au nouveau
     plan), l'ancien contenu dans l'historique des versions du Drive ; un
     fichier que ce compte ne peut pas réécrire : le nouveau est déposé à
     côté, l'ancien reste, et c'est dit ;
   - ✕ supprime : retiré de la pièce et mis à la corbeille du Drive, sauf un
     fichier qui sert ailleurs dans l'application ou un lien saisi à la
     main ; supprimer le plan ouvert à tous prévient ; un refus du Drive est
     dit. Drive simulé. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
let confirme=true, demandes=[];
const appels={remplace:[],corbeille:[],depot:[],partage:[]};
const refuses=new Set(['AUTRE']);
const lien=id=>'https://drive.google.com/file/d/'+id+'/view';
let n=0;
const refus=()=>({ok:false,status:404,json:async()=>({error:{code:404,message:'File not found.',errors:[{reason:'notFound'}]}})});
const M=charger(['Docs','EMPTY','lienPdfDirect','fichierDriveUtiliseAilleurs'],{
  confirm:m=>{demandes.push(m);return confirme},
  fetch:async(url,init,base)=>{
    let m=url.match(/upload\/drive\/v3\/files\/([^/?]+)\?uploadType=multipart/);
    if(m&&init&&init.method==='PATCH'){
      if(refuses.has(m[1]))return refus();
      appels.remplace.push({id:m[1],meta:JSON.parse(await init.body.get('metadata').text()),nom:init.body.get('file').name});
      return {ok:true,status:200,json:async()=>({id:m[1],name:'x',webViewLink:lien(m[1])})};
    }
    m=url.match(/drive\/v3\/files\/([^/?]+)\?fields=id,trashed/);
    if(m&&init&&init.method==='PATCH'){
      if(refuses.has(m[1]))return refus();
      appels.corbeille.push({id:m[1],corps:JSON.parse(init.body)});
      return {ok:true,status:200,json:async()=>({id:m[1],trashed:true})};
    }
    m=url.match(/drive\/v3\/files\/([^/?]+)\/permissions/);
    if(m){appels.partage.push(m[1]);return {ok:true,status:200,json:async()=>({})}}
    if(/upload\/drive\/v3\/files\?uploadType=multipart/.test(url)){
      const id='NEUF'+(++n);appels.depot.push({id,nom:init.body.get('file').name});
      return {ok:true,status:200,json:async()=>({id,webViewLink:lien(id)})};
    }
    return base(url,init);
  }});
const VIEUX='DUB_Dossier_EXE_2026-11-28.pdf', NOUVEAU='DUB_Dossier_EXE_2026-12-04.pdf';
const CH0=()=>({id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',tva:10,docs:{
  plans_exe:{fait:true,date:'2026-11-29',fichiers:[{id:'f1',nom:VIEUX,lien:lien('P1')}],lienPublic:M.lienPdfDirect('P1')},
  plans_pc:{fait:true,date:'2026-10-01',fichiers:[{id:'g1',nom:'Plan de masse.pdf',lien:lien('PC1')},{id:'g2',nom:'Façades.pdf',lien:lien('PC2')}]},
  pv:{fait:false,fichiers:[{id:'h1',nom:'PV signé.pdf',lien:lien('PV1')}]},
  sol:{fait:true,date:'2026-09-01',lien:'https://exemple.fr/etude-sol.pdf'}}});
function monter(ch,extra){
  let data={...M.EMPTY,chantiers:[ch],...(extra||{})}, tr;
  const props=()=>({data,ch:data.chantiers[0],save:d=>{data=d;rendre()},
    up:patch=>{data={...data,chantiers:data.chantiers.map(c=>c.id===ch.id?{...c,...patch}:c)};rendre()}});
  const rendre=()=>TR.act(()=>{tr.update(React.createElement(M.Docs,props()))});
  TR.act(()=>{tr=TR.create(React.createElement(M.Docs,props()))});
  const ch_=()=>data.chantiers[0];
  return {tr,ch:ch_,data:()=>data,t:()=>norm(texteInst(tr.root)),
    zone:nom=>tr.root.findAll(x=>x.type==='label'&&x.props['aria-label']==='Remplacer '+nom)[0],
    croix:nom=>tr.root.findAll(x=>x.type==='button'&&x.props['aria-label']==='Supprimer '+nom)[0]};
}
const deposer=async(o,nom,file)=>{await TR.act(async()=>{await o.zone(nom).props.onDrop({preventDefault(){},stopPropagation(){},dataTransfer:{files:[file]}})})};
const attendre=async(o,re)=>{for(let k=0;k<60&&!re.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)))};
const pdf=nom=>new File([Buffer.from('%PDF nouveau plan')],nom,{type:'application/pdf'});

(async()=>{
/* 1. remplacer le plan ouvert à tous : même fichier, même lien, même QR */
{
  const o=monter(CH0());demandes=[];
  chk(!!o.zone(VIEUX)&&!!o.croix(VIEUX),'chaque fichier : « Remplacer » et ✕');
  await deposer(o,VIEUX,pdf(NOUVEAU));
  await attendre(o,/remplacé par/);
  const d=o.ch().docs.plans_exe, f=d.fichiers[0];
  chk(/Remplacer « DUB_Dossier_EXE_2026-11-28\.pdf » par « DUB_Dossier_EXE_2026-12-04\.pdf »/.test(demandes[0]||'')
    &&/le QR code des marchés et les liens déjà envoyés mèneront au nouveau contenu/.test(demandes[0]||''),'avant : la question, et ce que deviennent les liens');
  chk(appels.remplace.length===1&&appels.remplace[0].id==='P1'&&appels.remplace[0].meta.name===NOUVEAU&&!appels.depot.length,
    'le contenu du même fichier du Drive est remplacé (renommé), rien n’est déposé à côté');
  chk(d.fichiers.length===1&&f.id==='f1'&&f.nom===NOUVEAU&&f.lien===lien('P1')&&d.lienPublic===M.lienPdfDirect('P1')
    &&f.precedents[0].nom===VIEUX&&f.precedents[0].remplaceLe&&d.date!=='2026-11-29',
    'la pièce : le nouveau nom, le même lien, toujours lisible sans compte ; l’ancien nom gardé ; reçu ce jour');
  chk(/✓ « DUB_Dossier_EXE_2026-11-28\.pdf » remplacé par « DUB_Dossier_EXE_2026-12-04\.pdf » — même lien sur le Drive/.test(o.t()),'l’écran le dit');
  TR.act(()=>o.tr.unmount());
}
/* 2. supprimer : retiré, et à la corbeille du Drive */
{
  const o=monter(CH0());demandes=[];appels.corbeille=[];
  await TR.act(async()=>{await o.croix('Façades.pdf').props.onClick()});
  await attendre(o,/mis à la corbeille du Drive\./);
  chk(/Il est retiré de cette pièce et mis à la corbeille du Google Drive \(récupérable 30 jours/.test(demandes[0]||'')&&!/QR/.test(demandes[0]||''),'avant : la question, la corbeille du Drive');
  chk(appels.corbeille.length===1&&appels.corbeille[0].id==='PC2'&&appels.corbeille[0].corps.trashed===true,'mis à la corbeille (pas supprimé définitivement)');
  chk(o.ch().docs.plans_pc.fichiers.map(f=>f.nom).join()==='Plan de masse.pdf'&&/✓ « Façades\.pdf » supprimé de la pièce et mis à la corbeille du Drive/.test(o.t()),
    'retiré de la pièce, et c’est dit');
  /* refusé : rien ne bouge */
  confirme=false;appels.corbeille=[];
  await TR.act(async()=>{await o.croix('Plan de masse.pdf').props.onClick()});
  chk(!appels.corbeille.length&&o.ch().docs.plans_pc.fichiers.length===1,'question refusée : rien ne bouge');
  confirme=true;
  TR.act(()=>o.tr.unmount());
}
/* 3. le plan ouvert à tous : on prévient, le partage tombe */
{
  const o=monter(CH0());demandes=[];appels.corbeille=[];
  await TR.act(async()=>{await o.croix(VIEUX).props.onClick()});
  await attendre(o,/corbeille/);
  chk(/Attention : c’est le plan ouvert à tous — le QR code des marchés déjà sortis y mène/.test(demandes[0]||'')&&/utilisez plutôt « Remplacer »/.test(demandes[0]||''),
    'supprimer le plan du QR : prévenu, « Remplacer » conseillé');
  chk(!o.ch().docs.plans_exe.lienPublic&&appels.corbeille[0].id==='P1','le lien public tombe avec le fichier');
  TR.act(()=>o.tr.unmount());
}
/* 4. un fichier qui sert ailleurs, un lien saisi à la main : restent sur le Drive */
{
  const marches=[{id:'m1',chantierId:'c1',lot:'GROS ŒUVRE',signes:[{id:'s1',nom:'PV signé.pdf',lien:lien('PV1')}],factures:[]}];
  const o=monter(CH0(),{marches});demandes=[];appels.corbeille=[];
  chk(M.fichierDriveUtiliseAilleurs({marches},'PV1')&&!M.fichierDriveUtiliseAilleurs({marches},'PC2'),'repérer un fichier encore utilisé');
  await TR.act(async()=>{await o.croix('PV signé.pdf').props.onClick()});
  chk(/Ce fichier sert aussi ailleurs dans l’application : il reste sur le Drive/.test(demandes[0]||'')&&!appels.corbeille.length
    &&!(o.ch().docs.pv.fichiers||[]).length,'sert ailleurs : retiré de la pièce seulement');
  demandes=[];
  await TR.act(async()=>{await o.croix('Document').props.onClick()});
  chk(/Lien saisi à la main : rien n’est supprimé sur le Drive/.test(demandes[0]||'')&&!appels.corbeille.length&&!o.ch().docs.sol.lien,
    'lien saisi à la main : retiré, rien sur le Drive');
  TR.act(()=>o.tr.unmount());
}
/* 5. un fichier que ce compte ne peut pas réécrire, ni mettre à la corbeille */
{
  const ch=CH0();ch.docs.plans_exe={fait:true,date:'2026-11-29',fichiers:[{id:'f1',nom:VIEUX,lien:lien('AUTRE')}],lienPublic:M.lienPdfDirect('AUTRE')};
  const o=monter(ch);appels.depot=[];appels.partage=[];
  await deposer(o,VIEUX,pdf(NOUVEAU));
  await attendre(o,/déposé à la place/);
  const d=o.ch().docs.plans_exe;
  chk(appels.depot.length===1&&d.fichiers[0].lien===lien(appels.depot[0].id)&&d.fichiers[0].precedents[0].lien===lien('AUTRE'),
    'non réécrit : le nouveau déposé à côté ; l’ancien gardé en mémoire');
  chk(appels.partage[0]===appels.depot[0].id&&d.lienPublic===M.lienPdfDirect(appels.depot[0].id)&&/comme l’ancien, lisible sans compte Google/.test(o.t()),
    'le nouveau reprend l’ouverture à tous de l’ancien');
  chk(/L’ancien fichier n’a pas pu être réécrit \(fichier introuvable sur le Drive, ou illisible avec ce compte Google/.test(o.t()),'et la raison est dite');
  /* la corbeille refusée */
  const ch2=CH0();ch2.docs.plans_pc.fichiers[1].lien=lien('AUTRE');
  TR.act(()=>o.tr.unmount());
  const o2=monter(ch2);
  await TR.act(async()=>{await o2.croix('Façades.pdf').props.onClick()});
  await attendre(o2,/pas mis à la corbeille/);
  chk(/« Façades\.pdf » est retiré de la pièce, mais le Drive ne l’a pas mis à la corbeille — fichier introuvable/.test(o2.t())&&o2.ch().docs.plans_pc.fichiers.length===1,
    'corbeille refusée : retiré de la pièce, et le Drive est nommé');
  TR.act(()=>o2.tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
