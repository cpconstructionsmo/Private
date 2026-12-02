/* Fiche d'un lot, d'après le lot carrelage d'un chantier (données fictives) :
   - un mail de plus de 3,5 Mo (marché signé scanné + plan d'exécution) part
     par l'adresse « /upload » de Gmail, en message brut : l'adresse
     ordinaire refuse plus de 5 Mo ;
   - chaque envoi se dit dans une bulle au milieu de l'écran (à qui, objet,
     pièces) ; un échec aussi, avec la raison ;
   - « Envoyer le marché signé à l'artisan » ouvre son aperçu sous le bouton ;
   - l'avenant revenu signé se dépose (glissé), se garde aussitôt et repart
     au(x) client(s) et à l'entreprise ;
   - l'avenant à signer part aussi à l'entreprise, pour signature ;
   - l'adresse « /upload » de Gmail répond sans en-têtes CORS mais envoie :
     sans réponse lisible, le mail est donné parti, sans accusé ;
   - le nom de l'entreprise ouvre et ferme la fiche du lot, sans perdre une
     saisie ; la fiche se range en rubriques repliables.
   Drive et messagerie simulés. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const envois=[];let confirme=true, demandes=[], illisibles=new Set();
const lien=id=>'https://drive.google.com/file/d/'+id+'/view';
const GROS=Buffer.concat([Buffer.from('%PDF-1.4 marché signé scanné '),Buffer.alloc(4*1024*1024,65)]);
const stock={S1:Buffer.from('%PDF marché signé'),SG:GROS,PE1:Buffer.from('%PDF plan exe'),AV1:Buffer.from('%PDF avenant à signer'),
  AVL:Buffer.from('%PDF avenant signé ancien')};
let nUp=0, uploadMuet=false;
const M=charger(['Marches','EMPTY','BulleMail','gmailEnvoyer','bulleMail','mailErreurTexte','GMAIL_ENVOI_SIMPLE_MAX','emailsClients','avenantSigneFichier'],{
  confirm:m=>{demandes.push(m);return confirme},
  drive:stock,
  fetch:async(url,init,base)=>{
    const m=url.match(/files\/([^/?]+)\?alt=media/);
    if(m&&illisibles.has(m[1]))return {ok:false,status:404,json:async()=>({error:{code:404,message:'File not found.',errors:[{reason:'notFound'}]}})};
    if(m&&stock[m[1]]){const b=stock[m[1]];return {ok:true,status:200,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}
    if(/gmail\.googleapis\.com\/gmail\/v1\/users\/me\/messages\/send/.test(url)){
      const raw=JSON.parse(init.body).raw;
      envois.push({voie:'json',mime:Buffer.from(raw.replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('latin1')});
      return {ok:true,status:200,json:async()=>({id:'g'+envois.length})};
    }
    if(/\/export\?mimeType=application\/pdf/.test(url)){const b=Buffer.from('%PDF avenant converti');return {ok:true,status:200,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}
    if(init&&init.method==='DELETE')return {ok:true,status:204,json:async()=>({})};
    if(uploadMuet&&/upload\/gmail/.test(url))throw new TypeError('Load failed');
    if(/www\.googleapis\.com\/upload\/gmail\/v1\/users\/me\/messages\/send\?uploadType=media/.test(url)){
      envois.push({voie:'upload',type:init.headers['Content-Type'],mime:Buffer.from(await init.body.arrayBuffer()).toString('latin1')});
      return {ok:true,status:200,json:async()=>({id:'g'+envois.length})};
    }
    if(/upload\/drive\/v3\/files\?uploadType=multipart/.test(url)){
      const file=init.body.get('file');const id='UP'+(++nUp);
      stock[id]=Buffer.from(await file.arrayBuffer());
      return {ok:true,status:200,json:async()=>({id,webViewLink:lien(id)})};
    }
    return base(url,init);
  }});
const b64=s=>Buffer.from(s).toString('base64');
const enTete=(mime,nom)=>(mime.match(new RegExp('^'+nom+': (.*)$','m'))||[])[1]||'';
const CH={id:'c1',nom:'Maison Fictive',client:'M. et Mme Fictif',emailClient:'client@example.fr',adresse:'1 rue Fictive',tva:20,
  docs:{plans_exe:{fichiers:[{id:'e1',nom:'Plans exe carrelage.pdf',lien:lien('PE1')}]}}};
const ART={id:'a1',nom:'SARL Carrelage Fictive',email:'artisan@example.fr'};
const AV={id:'v1',numero:1,date:'2026-12-01',contexte:'',incidenceDelai:'',lignes:[{id:'l1',libelle:'Chape liquide',qt:121,unite:'m²',pu:24,signe:-1}],
  lien:lien('AV1'),dateSignature:'',budgetAppliqueLe:''};
const LOT={id:'m1',chantierId:'c1',lot:'Chape liquide & carrelage',numeroMarche:'7',artisanId:'a1',montantHT:15000,tva:20,statut:'signe',factures:[],
  contratLien:lien('S1'),signes:[{id:'d1',nom:'Marché — signé.pdf',lien:lien('S1'),le:'2026-12-01'}],avenants:[AV]};

function monter(lot,ch){
  let data={...M.EMPTY,chantiers:[ch||CH],artisans:[ART],marches:[lot],commandes:[]}, tr;
  const arbre=()=>React.createElement(React.Fragment,null,
    React.createElement(M.Marches,{data,ch:data.chantiers[0],save:d=>{data=d;TR.act(()=>{tr.update(arbre())})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}}),
    React.createElement(M.BulleMail));
  TR.act(()=>{tr=TR.create(arbre())});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const bulle=()=>tr.root.findAll(n=>n.props&&n.props.role==='alertdialog')[0];
  return {tr,btn,bulle,data:()=>data,t:()=>norm(texteInst(tr.root)),
    ouvrir:()=>TR.act(()=>{btn(/Modifier le lot/).props.onClick()})};
}

(async()=>{
  /* 1. Gmail : petit message par l'adresse ordinaire, gros par « /upload » */
  {
    chk(M.GMAIL_ENVOI_SIMPLE_MAX===3.5*1024*1024,'seuil : 3,5 Mo de message');
    envois.length=0;
    await M.gmailEnvoyer('jeton',{destinataire:'a@example.fr',sujet:'Petit',corps:'x',pieces:[{nom:'a.pdf',type:'application/pdf',data:new Uint8Array(10)}]});
    await M.gmailEnvoyer('jeton',{destinataire:'a@example.fr',sujet:'Gros',corps:'x',pieces:[{nom:'gros.pdf',type:'application/pdf',data:new Uint8Array(GROS)}]});
    chk(envois[0].voie==='json'&&envois[1].voie==='upload'&&envois[1].type==='message/rfc822'&&/Subject: /.test(envois[1].mime)
      &&/filename="gros\.pdf"/.test(envois[1].mime),
      'un message de plus de 3,5 Mo part en message brut par l’adresse « /upload » (Content-Type message/rfc822)');
    chk(/dépassent ce que la messagerie accepte/.test(M.mailErreurTexte('Request payload size exceeds the limit: 5242880 bytes.','',6*1024*1024))
      &&/\(6 Mo\)/.test(M.mailErreurTexte('Request payload size exceeds the limit','',6*1024*1024)),'l’erreur de taille est dite avec le poids réel');
  }
  /* 1 bis. « /upload » sans réponse lisible : le mail est parti (constaté
     par CP), sans accusé de Google ; hors ligne, c'est un échec */
  {
    uploadMuet=true;let r=null,err='';
    let tr;TR.act(()=>{tr=TR.create(React.createElement(M.BulleMail))});
    await TR.act(async()=>{try{r=await M.gmailEnvoyer('jeton',{destinataire:'a@example.fr',sujet:'Gros',corps:'x',pieces:[{nom:'gros.pdf',type:'application/pdf',data:new Uint8Array(GROS)}]})}catch(e){err=e.message}});
    const t=norm(texteInst(tr.root));
    chk(r&&r.sansAccuse&&!err&&/Mail envoyé/.test(t)&&/ne renvoie pas d’accusé/.test(t),'gros mail sans réponse lisible : envoyé, sans accusé de Google, dit dans la bulle');
    TR.act(()=>tr.unmount());
    const nav=global.navigator;Object.defineProperty(global,'navigator',{value:{onLine:false},configurable:true});
    try{await M.gmailEnvoyer('jeton',{destinataire:'a@example.fr',sujet:'Gros',corps:'x',pieces:[{nom:'gros.pdf',type:'application/pdf',data:new Uint8Array(GROS)}]})}catch(e){err=e.message}
    Object.defineProperty(global,'navigator',{value:nav,configurable:true});
    uploadMuet=false;
    chk(/ne répond pas/.test(err),'hors ligne : échec, à réessayer');
  }
  /* 2. la bulle : succès, puis échec */
  {
    let tr;TR.act(()=>{tr=TR.create(React.createElement(M.BulleMail))});
    chk(!tr.root.findAll(n=>n.props&&n.props.role==='alertdialog').length,'pas de bulle sans envoi');
    TR.act(()=>{M.bulleMail({ok:true,a:'artisan@example.fr',sujet:'Marché signé n° 7',pieces:['a.pdf','b.pdf'],taille:2*1024*1024})});
    let t=norm(texteInst(tr.root));
    chk(/Mail envoyé/.test(t)&&/À : artisan@example\.fr/.test(t)&&/Objet : Marché signé n° 7/.test(t)&&/Pièces jointes \(2\) : a\.pdf · b\.pdf/.test(t)&&/2 Mo/.test(t),
      'succès : à qui, l’objet, les pièces, le poids');
    TR.act(()=>{tr.root.findAll(n=>n.type==='button'&&/^OK$/.test(norm(texteInst(n))))[0].props.onClick()});
    chk(!tr.root.findAll(n=>n.props&&n.props.role==='alertdialog').length,'« OK » ferme la bulle');
    TR.act(()=>{M.bulleMail({ok:false,a:'x@example.fr',sujet:'S',msg:'la messagerie refuse'})});
    t=norm(texteInst(tr.root));
    chk(/Le mail n’est pas parti/.test(t)&&/la messagerie refuse/.test(t),'échec : dit, avec la raison');
    TR.act(()=>tr.unmount());
  }
  /* 3. le marché signé : l'aperçu sous le bouton, l'envoi, la bulle */
  {
    envois.length=0;
    const o=monter({...LOT,signes:[{id:'d1',nom:'Marché — signé.pdf',lien:lien('SG'),le:'2026-12-01'}]});
    o.ouvrir();
    TR.act(()=>{o.btn(/Envoyer le marché signé à l’artisan \(avec le plan d’exécution\)/).props.onClick()});
    const section=o.tr.root.findAll(n=>n.props&&n.props.className==='fld'&&/MARCHÉ SIGNÉ PAR L’ENTREPRISE/.test(norm(texteInst(n))))[0];
    chk(section&&/PIÈCES JOINTES \(2\)/.test(norm(texteInst(section)))&&section.findAll(n=>n.type==='button'&&norm(texteInst(n))==='Envoyer').length===1,
      'l’aperçu s’ouvre dans la section du marché signé, sous le bouton');
    await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
    chk(envois.length===1&&envois[0].voie==='upload'&&/To: artisan@example\.fr/.test(envois[0].mime),'le marché signé lourd part par « /upload »');
    chk(/✓ Mail envoyé à artisan@example\.fr le \d\d\/\d\d\/\d{4}/.test(o.t()),'sous le bouton : « ✓ Mail envoyé »');
    chk(o.bulle()&&/Mail envoyé/.test(norm(texteInst(o.bulle())))&&/Pièces jointes \(2\) : Marché — signé\.pdf · Plans exe carrelage\.pdf/.test(norm(texteInst(o.bulle()))),
      'et la bulle le confirme, avec les pièces');
    chk(o.data().marches[0].mailSigneLe,'la date d’envoi est gardée');
    TR.act(()=>o.tr.unmount());
  }
  /* 4. une pièce illisible : la bulle dit l'échec */
  {
    envois.length=0;illisibles=new Set(['S1']);
    const o=monter(LOT);
    o.ouvrir();
    TR.act(()=>{o.btn(/Envoyer le marché signé à l’artisan/).props.onClick()});
    await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
    chk(!envois.length&&o.bulle()&&/Le mail n’est pas parti/.test(norm(texteInst(o.bulle())))&&/ne se lit pas sur le Drive/.test(norm(texteInst(o.bulle()))),
      'fichier signé illisible : rien ne part, la bulle dit pourquoi');
    illisibles=new Set();
    TR.act(()=>o.tr.unmount());
  }
  /* 5. l'avenant signé : déposé, gardé, envoyé au client et à l'entreprise */
  {
    envois.length=0;
    const o=monter(LOT);
    o.ouvrir();
    chk(!o.btn(/Envoyer l’avenant signé/)&&!!o.btn(/Envoyer au client par mail/),'avant signature : l’envoi au client pour signature, comme avant');
    const zone=o.tr.root.findAll(n=>n.type==='label'&&n.props['aria-label']==='Déposer l’avenant signé n° 1')[0];
    chk(!!zone,'la zone « Déposer l’avenant signé »');
    const file=new File([Buffer.from('%PDF avenant signé')],'Avenant 1 signé.pdf',{type:'application/pdf'});
    await TR.act(async()=>{await zone.props.onDrop({preventDefault(){},stopPropagation(){},dataTransfer:{files:[file]}})});
    for(let k=0;k<40&&!(o.data().marches[0].avenants[0].signe);k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
    const av=o.data().marches[0].avenants[0];
    chk(av.signe&&av.signe.nom==='Avenant 1 signé.pdf'&&av.lien===av.signe.lien&&av.lienRedige===lien('AV1'),
      'gardé aussitôt : le signé remplace l’avenant à signer, qui reste lié à part');
    chk(/✓ Avenant signé déposé le/.test(o.t())&&/l’avenant à signer/.test(o.t()),'l’écran le dit');
    TR.act(()=>{o.btn(/Envoyer l’avenant signé au client et à l’entreprise/).props.onClick()});
    let t=o.t();
    const cases=o.tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&/^Envoyer à /.test(n.props['aria-label']||''));
    chk(cases.length===2&&cases.every(c=>c.props.checked)&&/client@example\.fr — Client — M\. et Mme Fictif/.test(t)&&/artisan@example\.fr — Entreprise — SARL Carrelage Fictive/.test(t),
      'destinataires cochés d’office : le client et l’entreprise');
    const sujet=o.tr.root.findAll(n=>n.type==='input'&&/^Avenant n° 1 signé/.test(n.props.value||''))[0];
    chk(sujet&&sujet.props.value==='Avenant n° 1 signé — marché n° 7 — Chape liquide & carrelage — Maison Fictive'&&/Avenant 1 signé\.pdf/.test(t),
      'objet, et la pièce : le fichier signé');
    await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
    const mime=envois[0]?envois[0].mime:'';
    chk(envois.length===1&&/To: client@example\.fr, artisan@example\.fr/.test(mime)&&mime.includes(b64('%PDF avenant signé')),'un seul mail, au client et à l’entreprise, l’avenant signé joint');
    const av2=o.data().marches[0].avenants[0];
    chk(av2.signeEnvoi&&av2.signeEnvoi.a.join()==='client@example.fr,artisan@example.fr','l’envoi est gardé avec l’avenant');
    chk(/✓ Avenant signé envoyé à client@example\.fr, artisan@example\.fr/.test(o.t())&&o.bulle(),'l’écran et la bulle le confirment');
    TR.act(()=>{o.tr.root.findAll(n=>n.type==='button'&&/^OK$/.test(norm(texteInst(n))))[0].props.onClick()});
    TR.act(()=>{o.btn(/^Fermer$/).props.onClick()});
    chk(/✓ envoyé le \d\d\/\d\d\/\d{4} à client@example\.fr, artisan@example\.fr/.test(o.t()),'à côté du bouton : envoyé le…, à…');
    TR.act(()=>o.tr.unmount());
  }
  /* 6. un avenant signé avant cette distinction : envoyable, à vérifier */
  {
    envois.length=0;
    const o=monter({...LOT,avenants:[{...AV,lien:lien('AVL'),dateSignature:'2026-11-20'}]},{...CH,emailClient:''});
    o.ouvrir();
    TR.act(()=>{o.btn(/Envoyer l’avenant signé au client et à l’entreprise/).props.onClick()});
    chk(/Fichier déposé avant que l’application ne distingue l’avenant signé/.test(o.t())
      &&o.tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&/^Envoyer à /.test(n.props['aria-label']||'')).length===1,
      'ancien avenant : à vérifier ; sans e-mail client, l’entreprise seule');
    await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
    chk(envois.length===1&&/filename="Avenant 1 signe - Chape liquide & carrelage\.pdf"|Avenant 1 sign/.test(envois[0].mime),'le fichier part, nommé d’après l’avenant, extension lue');
    TR.act(()=>o.tr.unmount());
  }
  /* 6 bis. l'avenant à signer : envoyé à l'entreprise pour signature */
  {
    envois.length=0;
    const o=monter(LOT);
    o.ouvrir();
    chk(!!o.btn(/^Envoyer au client par mail$/)&&!!o.btn(/^Envoyer à l’entreprise pour signature$/),'à signer : un bouton pour le client, un pour l’entreprise');
    TR.act(()=>{o.btn(/^Envoyer à l’entreprise pour signature$/).props.onClick()});
    const t=o.t()+o.tr.root.findAll(n=>n.type==='textarea').map(n=>n.props.value).join(' ');
    chk(/DESTINATAIRE.*artisan@example\.fr — Entreprise — SARL Carrelage Fictive/.test(t)&&/pour signature, l’avenant n° 1 à votre marché de travaux n° 7/.test(t)
      &&/cachet de l’entreprise/.test(t),'aperçu : l’entreprise en destinataire, le message demande signature et cachet');
    await TR.act(async()=>{await o.btn(/^Envoyer$/).props.onClick()});
    const mime=envois[0]?envois[0].mime:'';
    chk(envois.length===1&&/To: artisan@example\.fr/.test(mime)&&mime.includes(b64('%PDF avenant converti'))&&/Avenant 1/.test(mime),
      'parti à l’entreprise, l’avenant en PDF joint');
    const av=o.data().marches[0].avenants[0];
    chk(av.entrepriseEnvoi&&av.entrepriseEnvoi.a==='artisan@example.fr'&&!av.envoyeLe,'l’envoi à l’entreprise est gardé aussitôt, sans toucher à celui du client');
    chk(/✓ Avenant envoyé à l’entreprise pour signature à artisan@example\.fr/.test(o.t()),'l’écran le confirme');
    TR.act(()=>{o.tr.root.findAll(n=>n.type==='button'&&/^OK$/.test(norm(texteInst(n))))[0].props.onClick()});
    TR.act(()=>{o.btn(/^Fermer$/).props.onClick()});
    chk(/✓ envoyé à l’entreprise le \d\d\/\d\d\/\d{4} \(artisan@example\.fr\)/.test(o.t()),'sous les boutons : envoyé à l’entreprise le…');
    TR.act(()=>o.tr.unmount());
    /* sans e-mail de l'entreprise : le bouton manque, l'écran dit où l'ajouter */
    const art=ART.email;ART.email='';
    const o2=monter(LOT);o2.ouvrir();
    chk(!o2.btn(/Envoyer à l’entreprise pour signature/)&&/Aucun e-mail enregistré pour SARL Carrelage Fictive/.test(o2.t()),'sans e-mail de l’entreprise : dit où l’ajouter');
    ART.email=art;
    TR.act(()=>o2.tr.unmount());
  }
  /* 7. la fiche du lot : rubriques, et ouverte/fermée par le nom de l'entreprise */
  {
    /* le stockage du harnais n'enregistre rien : on regarde ce qui y est écrit */
    const retenu={};global.localStorage.setItem=(k,v)=>{retenu[k]=v};
    const o=monter(LOT);
    const nomBtn=()=>o.tr.root.findAll(n=>n.type==='button'&&n.props['aria-expanded']!==undefined&&norm(texteInst(n))==='SARL Carrelage Fictive')[0];
    TR.act(()=>{nomBtn().props.onClick()});
    let t=o.t();
    chk(/1\. Le lot et son prix/.test(t)&&/2\. Le marché de travaux/.test(t)&&/3\. Avenants/.test(t)&&/4\. Réception des travaux \(PV\)/.test(t)&&/5\. Factures et notes/.test(t),
      'le nom ouvre la fiche, rangée en cinq rubriques');
    chk(/1\. Le lot et son prix15 000 € HT/.test(t)&&/Marché signé · n° 7 · marché signé déposé/.test(t)&&/1 avenant · − 2 904 € HT/.test(t)&&/0 facture — 0 €/.test(t),'chaque rubrique a son résumé');
    chk(!!o.btn(/^Enregistrer le lot$/)&&!!o.btn(/^Fermer ✕$/)&&/‹ Fermer le lot/.test(t),'en haut : Enregistrer le lot, Fermer');
    /* replier une rubrique */
    const titre=()=>o.tr.root.findAll(n=>n.type==='button'&&n.props['aria-expanded']!==undefined&&/^[▾▸]5\. Factures et notes/.test(norm(texteInst(n))))[0];
    TR.act(()=>{titre().props.onClick()});
    chk(!/FACTURES — total/.test(o.t())&&JSON.parse(retenu.cpLotRubriques||'[]').includes('factures'),'une rubrique se replie, et c’est retenu sur l’appareil');
    TR.act(()=>{titre().props.onClick()});
    chk(/FACTURES — total/.test(o.t()),'… et se rouvre');
    /* fermer sans rien changer : se ferme */
    TR.act(()=>{nomBtn().props.onClick()});
    chk(!/1\. Le lot et son prix/.test(o.t()),'sans modification : le nom referme la fiche');
    /* modifier, puis fermer : la question est posée */
    TR.act(()=>{nomBtn().props.onClick()});
    const notes=()=>o.tr.root.findAll(n=>n.type==='textarea'&&/^NOTES/.test(norm(texteInst(n.parent))))[0];
    TR.act(()=>{notes().props.onChange({target:{value:'Joints gris'}})});
    confirme=false;demandes=[];
    TR.act(()=>{nomBtn().props.onClick()});
    chk(/a des modifications non enregistrées/.test(demandes[0]||'')&&/1\. Le lot et son prix/.test(o.t()),'modifiée : la question ; refusée, la fiche reste ouverte');
    confirme=true;
    TR.act(()=>{o.btn(/^Fermer ✕$/).props.onClick()});
    chk(o.data().marches[0].notes==='Joints gris'&&!/1\. Le lot et son prix/.test(o.t()),'acceptée : enregistrée, puis fermée');
    TR.act(()=>o.tr.unmount());
  }
  fin();
})().catch(e=>{console.error(e);process.exitCode=1});
