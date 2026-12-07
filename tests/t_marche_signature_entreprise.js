/* Marchés › le marché signé et tamponné pour l'entreprise, avec son accord :
   sa signature et son cachet (déposés une fois sur sa fiche, les mêmes que
   pour le PV) s'apposent sur les trois exemplaires et le fichier à imprimer,
   seulement si l'accord est noté sur le lot (daté) ; le visa de CP
   Constructions peut s'y ajouter. Sans accord, rien ne change ; une image
   illisible laisse la case à signer à la main, et l'écran le dit. Drive et
   stockage des photos simulés ; données fictives. */
const fs=require('fs');const path=require('path');
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const JPG=fs.readFileSync(path.join(__dirname,'fixtures','portrait.jpg'));
const PNG=fs.readFileSync(path.join(__dirname,'..','assets','logo.png'));
const envois=[];
const photos={sigE:JPG,cacE:PNG,sigCp:JPG};
const M=charger(['Marches','EMPTY','marcheSignataires','signaturesMarcheImages','pvChargerImages','genererMarcheDocx',
  'genererMarcheImpressionDocx','zipEntree','lignesDocumentXml'],{photos,
  fetch:async(url,init,base)=>{
    if(/upload\/drive\/v3\/files\?uploadType=multipart&fields=id$/.test(url))return {ok:true,status:200,json:async()=>({id:'conv'})};
    if(/files\/conv\/export\?mimeType=application\/pdf/.test(url))return {ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode('%PDF-1.7 fictif').buffer};
    if(/upload\/drive\/v3\/files\?uploadType=multipart/.test(url)){
      const file=init.body.get('file');
      envois.push({nom:file.name,data:new Uint8Array(await file.arrayBuffer())});
      const n=envois.length;
      return {ok:true,status:200,json:async()=>({id:'up'+n,webViewLink:'https://drive.google.com/file/d/up'+n+'/view'})};
    }
    return base(url,init);
  }});
const ab=u=>u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength);
const xmlDe=async u=>new TextDecoder().decode(await M.zipEntree(ab(u),'word/document.xml'));
const texteDocx=async u=>norm(String(M.lignesDocumentXml(await xmlDe(u))));
const media=async(u,nom)=>{try{return await M.zipEntree(ab(u),'word/media/'+nom)}catch(e){return null}};
const lire=async id=>{if(!photos[id])throw new Error('introuvable');return new Uint8Array(photos[id])};

const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',adresseClient:'2 rue Test',tva:20};
const VISA={signature:{id:'sigE',w:800,h:1200},cachet:{id:'cacE',w:767,h:505}};
const ART={id:'a1',nom:'EURL Charpente Fictive',email:'artisan@example.fr',assureur:'Assurance Fictive',numPolice:'P-1',
  decennaleFin:'2099-12-31',siret:'000',adresse:'3 rue',visa:VISA};
const LOT=x=>({id:'m1',chantierId:'c1',lot:'CHARPENTE',artisanId:'a1',montantHT:12004,tva:20,statut:'a_realiser',factures:[],dateSignature:'2026-12-05',...(x||{})});
const D={lot:'CHARPENTE',lotDetail:'CHARPENTE',numero:'3',date:'05/12/2026',entreprise:ART.nom,adresse:'3 rue',siret:'000',decennale:'P-1',
  compagnie:'Assurance Fictive',decennaleFin:'31/12/2099',client:'M. Fictif',clientAdresse:'2 rue Test',clientTel:'',chantierAdresse:'1 rue Fictive',
  chantierNom:'Maison Fictive',mapsUrl:'',planExeUrl:'',ht:12004,brut:12004,remise:0,tva:20,tvaMontant:2400.8,ttc:14404.8,lignes:[]};

(async()=>{
/* 1. qui signe : seulement avec l'accord noté */
{
  const s0=M.marcheSignataires(LOT(),ART,{});
  chk(!s0.entreprise&&!s0.cachetEntreprise&&!s0.moe,'sans accord noté : aucune signature apposée');
  const s1=M.marcheSignataires(LOT({accordSignature:{le:'2026-12-05'}}),ART,{});
  chk(s1.entreprise&&s1.entreprise.id==='sigE'&&s1.entreprise.date==='2026-12-05'&&s1.cachetEntreprise.id==='cacE','accord noté : sa signature et son cachet');
  const s2=M.marcheSignataires(LOT({accordSignature:{le:'2026-12-05'}}),{...ART,visa:{cachet:{id:'cacE'}}},{});
  chk(s2.entreprise.id==='cacE'&&s2.entreprise.ensemble&&!s2.cachetEntreprise,'un cachet signé seul : apposé tel quel, une seule image');
  chk(!M.marcheSignataires(LOT({accordSignature:{le:'2026-12-05'}}),{...ART,visa:null},{}).entreprise,'rien de déposé : rien d’apposé');
  const s3=M.marcheSignataires(LOT({visaCp:{le:'2026-12-06'}}),ART,{cpVisa:{signature:{id:'sigCp'}}});
  chk(!s3.entreprise&&s3.moe&&s3.moe.id==='sigCp','le visa de CP Constructions, coché sur le lot');
}
/* 2. le Word : l'image dans la case de l'entreprise, avec la mention */
{
  const sig=M.marcheSignataires(LOT({accordSignature:{le:'2026-12-05'},visaCp:{le:'2026-12-06'}}),ART,{cpVisa:{signature:{id:'sigCp'}}});
  const {images,manquantes}=await M.pvChargerImages(sig,lire);
  chk(!manquantes.length,'images lues');
  const doc=await M.genererMarcheDocx({...D,signatures:images});
  const x=await xmlDe(doc), t=await texteDocx(doc);
  chk(/r:embed="rId60"/.test(x)&&/r:embed="rId61"/.test(x)&&/r:embed="rId62"/.test(x),'signature, cachet et visa dans le document');
  chk(/Signature et cachet apposés avec l’accord de l’entreprise, donné le 05\/12\/2026/.test(t)&&/Visa apposé le 06\/12\/2026/.test(t),
    'la mention dit l’accord et sa date, et le visa');
  chk((await media(doc,'signature-entreprise.jpeg')||[]).length===JPG.length&&!!(await media(doc,'signature-cachetEntreprise.png')),'les images, à l’octet près');
  const nu=await M.genererMarcheDocx(D);
  chk(!/rId60/.test(await xmlDe(nu))&&!/apposés avec l’accord/.test(await texteDocx(nu)),'sans signature : la case reste blanche, comme avant');
  const seul=M.signaturesMarcheImages({cachetEntreprise:{data:new Uint8Array(PNG)}});
  chk(!seul.sigImg.cachetEntreprise&&!seul.extra.length,'un cachet sans signature ne s’appose pas');
  const imp=await M.genererMarcheImpressionDocx({...D,signatures:images},[]);
  const xi=await xmlDe(imp);
  /* les dessins de signature (800 et suivants, +1 000 par exemplaire) : un numéro chacun */
  const ids=(xi.match(/<wp:docPr id="(\d+)"/g)||[]).map(x=>+x.replace(/\D/g,'')).filter(n=>n%1000>=800);
  chk((xi.match(/r:embed="rId60"/g)||[]).length===3&&ids.length===9&&new Set(ids).size===9,'fichier à imprimer : signé sur les 3 exemplaires, dessins bien numérotés');
}
/* 3. à l'écran : noter l'accord, rédiger, enregistrer */
const ouvrir=(lot,art,extra)=>{
  let data={...M.EMPTY,chantiers:[CH],artisans:[art],marches:[lot],commandes:[],...(extra||{})}, tr;
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  TR.act(()=>{btn(/Modifier le lot/).props.onClick()});
  const caseAccord=()=>tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox'&&n.parent&&/a donné son accord : apposer sa signature/.test(norm(texteInst(n.parent))))[0];
  return {tr,btn,caseAccord,data:()=>data,t:()=>norm(texteInst(tr.root))};
};
{
  envois.length=0;
  const o=ouvrir(LOT(),ART);
  chk(o.caseAccord()&&!o.caseAccord().props.disabled&&!o.caseAccord().props.checked,'la case de l’accord, décochée, au-dessus de « Rédiger »');
  TR.act(()=>o.caseAccord().props.onChange({target:{checked:true}}));
  const date=o.tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Date de l’accord de l’entreprise')[0];
  chk(!!date&&/reste la signature du client/.test(o.t()),'cochée : la date de l’accord, et ce qu’il reste à faire');
  TR.act(()=>date.props.onChange({target:{value:'2026-12-05'}}));
  await TR.act(async()=>{await o.btn(/Rédiger le marché \(3 exemplaires\)/).props.onClick()});
  for(let k=0;k<80&&!/rédigé en 3 exemplaires/.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(/signés et tamponnés pour EURL Charpente Fictive, avec son accord — reste la signature du client/.test(o.t()),'l’écran dit ce que portent les exemplaires');
  const docx=envois.filter(e=>/\.docx$/.test(e.nom));
  let tous=docx.length===3;
  for(const e of docx)tous=tous&&!!(await media(e.data,'signature-entreprise.jpeg'));
  chk(tous,'les 3 exemplaires portent la signature');
  TR.act(()=>{o.btn(/^Enregistrer$/).props.onClick()});
  const m=o.data().marches[0];
  chk(m.accordSignature&&m.accordSignature.le==='2026-12-05'&&m.exemplaires.signatureEntreprise==='2026-12-05','enregistré : l’accord et sa date, sur le lot et ses exemplaires');
  TR.act(()=>o.tr.unmount());
  /* rouvert : la case cochée ; décochée, les exemplaires sortis ne suivent pas */
  const o2=ouvrir(m,ART);
  chk(o2.caseAccord().props.checked&&/signés et tamponnés pour l’entreprise \(accord du 05\/12\/2026\)/.test(o2.t()),'rouvert : l’accord coché, les exemplaires le disent');
  TR.act(()=>o2.caseAccord().props.onChange({target:{checked:false}}));
  chk(/Les exemplaires déjà sortis ne portent pas ce choix : rédigez de nouveau le marché/.test(o2.t()),'décochée : rédiger de nouveau le marché');
  TR.act(()=>o2.tr.unmount());
}
/* 4. rien de déposé : la case attend le cachet */
{
  const o=ouvrir(LOT(),{...ART,visa:null});
  chk(o.caseAccord().props.disabled&&/Déposez d’abord le cachet et la signature de EURL Charpente Fictive/.test(o.t()),'sans cachet ni signature déposés : la case attend, et le dit');
  TR.act(()=>o.tr.unmount());
}
/* 5. une image illisible : le marché sort quand même, la case à la main */
{
  envois.length=0;
  const o=ouvrir(LOT({accordSignature:{le:'2026-12-05'}}),{...ART,visa:{signature:{id:'perdue'},cachet:{id:'cacE'}}});
  await TR.act(async()=>{await o.btn(/Rédiger le marché \(3 exemplaires\)/).props.onClick()});
  for(let k=0;k<80&&!/rédigé en 3 exemplaires/.test(o.t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(/Image illisible, case laissée à signer à la main : signature de l’entreprise/.test(o.t())&&!/signés et tamponnés pour/.test(o.t()),
    'signature illisible : dit, et le marché sort sans');
  TR.act(()=>{o.btn(/^Enregistrer$/).props.onClick()});
  chk(!o.data().marches[0].exemplaires.signatureEntreprise,'les exemplaires ne se disent pas signés');
  TR.act(()=>o.tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
