/* Relevé de visite — le tableur de chiffrage (releve/tableur.js, releve/xlsx.js) et le rendu commercial (chiffrage.js : etatNeuf,
   rendu, suppléments). Catalogue et prix FICTIFS : le dépôt est public. */
const {verif}=require('./harness');
const {chk,fin}=verif();
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const D=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','chiffrage_fictif.json'),'utf8'));
(async()=>{
  const C=await import('../releve/chiffrage.js'), T=await import('../releve/tableur.js'), X=await import('../releve/xlsx.js');
  const pieces=[{id:'p1',nom:'Séjour',sol:100,etage:0}];
  const sans=C.etatNeuf(D,{},pieces,0);
  chk(sans&&sans.ttc>0&&sans.supTTC===0,'état du chiffrage d’une visite sans réponse ni supplément : '+(sans&&sans.ttc));
  const b={reponses:{fond:'radier'},supplements:[{id:'1',libelle:'Toiture complexe',ttc:3500},{id:'2',libelle:'Sans montant',ttc:0},{id:'3',libelle:'',ttc:500}]};
  const e=C.etatNeuf(D,b,pieces,0);
  chk(e.supplements.length===1&&e.supTTC===3500,'seuls les suppléments avec libellé et montant comptent (3 500 €)');
  chk(e.min-C.etatNeuf(D,{reponses:b.reponses},pieces,0).min===3500&&e.ttc>sans.ttc,'les suppléments s’ajoutent au total et à la fourchette, sans écart sur eux');
  const r=C.rendu(D,e);
  chk(r.reponses.length===1&&r.reponses[0].reponse==='Radier'&&r.supplements[0].ttc===3500,'rendu commercial : les réponses en clair et les suppléments');
  chk(r.lots.length>=3&&!JSON.stringify(r).match(/artisan|marge|retro/i),'rendu commercial : un montant par lot, ni marge ni prix d’artisan');
  const o=T.tableurChiffrage(e,{client:'Client fictif',adresse:'1 rue Fictive',date:new Date('2026-12-15')});
  chk(o[0]===0x50&&o[1]===0x4B,'le tableur est un zip');
  // lecture du zip : fin de répertoire, puis chaque entrée avec son CRC
  const dv=new DataView(o.buffer,o.byteOffset,o.byteLength);let eocd=o.length-22;
  chk(dv.getUint32(eocd,true)===0x06054b50,'fin de répertoire du zip');
  const n=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);const noms=[];let crcOk=true;
  for(let i=0;i<n;i++){const crc=dv.getUint32(p+16,true),taille=dv.getUint32(p+24,true),ln=dv.getUint16(p+28,true),off=dv.getUint32(p+42,true);
    noms.push(Buffer.from(o.subarray(p+46,p+46+ln)).toString());
    const lloc=30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true);crcOk=crcOk&&zlib.crc32(o.subarray(off+lloc,off+lloc+taille))===crc;p+=46+ln;}
  chk(n===7&&noms.includes('xl/worksheets/sheet1.xml')&&noms.includes('xl/styles.xml'),'les parties du classeur : '+noms.join(', '));
  chk(crcOk,'les sommes de contrôle (CRC) de chaque partie sont justes');
  const sheet=Buffer.from(o.buffer,o.byteOffset,o.byteLength).toString('latin1');
  chk(/Total du lot H\.T\./.test(Buffer.from(o).toString('utf8'))&&/Toiture complexe/.test(Buffer.from(o).toString('utf8')),'blocs par lot avec « Total du lot H.T. » et suppléments');
  chk(/<f>SUM\(H\d+:H\d+\)<\/f>/.test(sheet),'les totaux de lot sont des formules');
  // le dossier du client : le chiffrage commercial remplace la fourchette au m² ; sans l'option « estimation », rien
  const M=await import('../releve/modele.js'),B=await import('../releve/budget.js'),DS=await import('../releve/dossier.js');
  let v=M.nouvelleVisite();v=M.modifier(v,'client.nom','FICTIF');
  const avec=DS.dossierClient(v,{estimation:true,table:B.OUVRAGES,rendu:r});
  chk(avec.chiffrage&&avec.chiffrage.total===r.total&&!avec.estimation,'dossier : le chiffrage commercial est repris (montant, lots, choix, suppléments)');
  chk(!DS.dossierClient(v,{estimation:false,table:B.OUVRAGES,rendu:r}).chiffrage,'dossier : option « estimation » décochée, pas de chiffrage');
  chk(!JSON.stringify(avec.chiffrage).match(/artisan|marge|retro/i),'dossier : ni marge ni prix d’artisan');
  fin();
})();
