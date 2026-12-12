/* Marchés › « Envoyer les marchés signés aux artisans » : une fois les
   marchés revenus signés déposés, ils repartent à leurs artisans en une fois,
   avec les plans d'exécution du chantier — un mail par entreprise (ses deux
   lots dans le même mail, les plans une seule fois), l'envoi noté sur chaque
   lot. Un marché déjà envoyé reste proposé, décoché ; une entreprise sans
   e-mail est dite. Drive et Gmail simulés ; données fictives. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const lien=id=>'https://drive.google.com/file/d/'+id+'/view';
const stock={SC:Buffer.from('%PDF charpente signée'),SV:Buffer.from('%PDF couverture signée'),SM:Buffer.from('%PDF menuiserie signée'),
  SX:Buffer.from('%PDF sans email'),PE1:Buffer.from('%PDF plan exe')};
const envois=[];
const M=charger(['Marches','EMPTY','envoisMarchesSignes','mailMarchesSignes'],{
  drive:stock,
  fetch:async(url,init,base)=>{
    if(/gmail\.googleapis\.com\/gmail\/v1\/users\/me\/messages\/send/.test(url)){
      const raw=JSON.parse(init.body).raw;
      envois.push(Buffer.from(raw.replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('latin1'));
      return {ok:true,status:200,json:async()=>({id:'g'+envois.length})};
    }
    return base(url,init);
  }});
const enTete=(mime,nom)=>(mime.match(new RegExp('^'+nom+': (.*)$','m'))||[])[1]||'';
/* chaque pièce jointe porte son nom deux fois (simple, puis accentué en filename*) : on prend le second */
const pj=mime=>(mime.match(/filename\*=UTF-8''[^\r\n;]+/g)||[]).map(x=>decodeURIComponent(x.replace(/^filename\*=UTF-8''/,'')));
const CH={id:'c1',nom:'Maison Fictive',client:'M. Fictif',adresse:'1 rue Fictive',tva:20,
  docs:{plans_exe:{fichiers:[{id:'e1',nom:'Plans exe.pdf',lien:lien('PE1')}]}}};
const A1={id:'a1',nom:'SARL Charpente Fictive',email:'charpente@example.fr'};
const A2={id:'a2',nom:'EURL Menuiserie Fictive',email:'menuiserie@example.fr'};
const A3={id:'a3',nom:'SAS Sans Mail Fictive',email:''};
const lot=(id,nom,a,fichier,extra)=>({id,chantierId:'c1',lot:nom,artisanId:a,montantHT:1000,tva:20,statut:'signe',factures:[],numeroMarche:id.slice(1),
  signes:[{id:'s'+id,nom:nom+' — signé.pdf',lien:lien(fichier),le:'2026-12-10'}],...(extra||{})});
const base=()=>({...M.EMPTY,chantiers:[CH],artisans:[A1,A2,A3],commandes:[],
  marches:[lot('m1','CHARPENTE','a1','SC'),lot('m2','COUVERTURE','a1','SV'),lot('m3','MENUISERIES','a2','SM',{mailSigneLe:'2026-12-01'}),
    lot('m4','PEINTURE','a3','SX'),{id:'m5',chantierId:'c1',lot:'CARRELAGE',artisanId:'a2',montantHT:500,statut:'a_signer',factures:[]}]});

(async()=>{
/* 1. le moteur */
{
  const G=M.envoisMarchesSignes(base(),CH), g=cle=>G.find(x=>x.cle===cle);
  chk(G.length===3&&g('a1').lots.length===2&&g('a1').aEnvoyer.length===2&&g('a2').envoyeLe==='2026-12-01'&&!g('a2').aEnvoyer.length&&g('a3').email==='',
    'un groupe par entreprise : ses lots signés, ce qui reste à envoyer ; un lot sans marché signé n’y est pas');
  const t=M.mailMarchesSignes(CH,g('a1'),true);
  chk(t.sujet==='Marchés signés — CHARPENTE, COUVERTURE — Maison Fictive'&&/vos marchés de travaux signés \(CHARPENTE, COUVERTURE\) ainsi que les plans d'exécution pour le chantier Maison Fictive \(1 rue Fictive\)\./.test(t.corps),
    'deux lots : un mail, les deux marchés nommés, les plans d’exécution annoncés');
  const t1=M.mailMarchesSignes(CH,{lots:[base().marches[2]]},false);
  chk(t1.sujet==='Marché signé n° 3 — MENUISERIES — Maison Fictive'&&/votre marché de travaux signé pour le chantier/.test(t1.corps),'un lot, sans plan : le texte habituel');
}
/* 2. à l'écran */
{
  let data=base(), tr;
  const props=()=>({data,ch:CH,save:d=>{data=d;TR.act(()=>{tr.update(React.createElement(M.Marches,props()))})},eng:0,fac:0,onFacturerCmd(){},onFacturerHono(){}});
  TR.act(()=>{tr=TR.create(React.createElement(M.Marches,props()))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const caseDe=nom=>tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Envoyer à '+nom)[0];
  chk(/2 marchés signés déposés, pas encore envoyés à l’artisan \(SARL Charpente Fictive\)/.test(t()),'le rappel : ce qui reste à envoyer, et à qui');
  TR.act(()=>btn(/^Envoyer les marchés signés \(avec les plans d’exécution\)$/).props.onClick());
  chk(caseDe('SARL Charpente Fictive').props.checked&&!caseDe('EURL Menuiserie Fictive').props.checked&&caseDe('SAS Sans Mail Fictive').props.disabled,
    'à envoyer : coché ; déjà envoyé : décoché ; sans e-mail : grisé');
  chk(/✓ déjà envoyé le 01\/12\/2026/.test(t())&&/pas d’e-mail sur sa fiche/.test(t())&&/Plans exe\.pdf/.test(t())&&!!btn(/^Envoyer 1 mail$/),
    'l’écran dit tout, le bouton compte les mails');
  /* le message se relit et se retouche */
  TR.act(()=>btn(/^Voir le message$/).props.onClick());
  const objet=tr.root.findAll(n=>n.type==='input'&&/^Marchés signés — CHARPENTE, COUVERTURE/.test(n.props.value||''))[0];
  TR.act(()=>objet.props.onChange({target:{value:'Vos marchés signés — Maison Fictive'}}));
  await TR.act(async()=>{await btn(/^Envoyer 1 mail$/).props.onClick()});
  for(let k=0;k<60&&!/✓ 1 mail envoyé/.test(t());k++)await TR.act(()=>new Promise(r=>setTimeout(r,5)));
  chk(envois.length===1&&enTete(envois[0],'To')==='charpente@example.fr','un seul mail, à l’entreprise des deux lots');
  chk(/Vos marchés signés/.test(Buffer.from(enTete(envois[0],'Subject').replace(/=\?UTF-8\?B\?|\?=/g,''),'base64').toString('utf8'))||/Vos march/.test(enTete(envois[0],'Subject')),
    'avec l’objet retouché');
  const noms=pj(envois[0]).join(' | ');
  chk(/CHARPENTE — signé\.pdf/.test(noms)&&/COUVERTURE — signé\.pdf/.test(noms)&&/Plans exe\.pdf/.test(noms)&&pj(envois[0]).length===3,
    'les deux marchés signés et le plan d’exécution, une fois ('+noms+')');
  const ms=data.marches;
  chk(ms.find(m=>m.id==='m1').mailSigneLe&&ms.find(m=>m.id==='m2').mailSigneLe&&ms.find(m=>m.id==='m3').mailSigneLe==='2026-12-01'&&!ms.find(m=>m.id==='m4').mailSigneLe,
    'l’envoi est noté sur chacun de ses lots, rien sur les autres');
  chk(/✓ 1 mail envoyé : marchés signés et plans d’exécution/.test(t()),'l’écran le dit');
  TR.act(()=>btn(/^Fermer$/).props.onClick());
  chk(!/pas encore envoyés/.test(t()),'plus rien à envoyer : le rappel disparaît');
  TR.act(()=>tr.unmount());
}
fin();
})().catch(e=>{console.error(e);process.exitCode=1});
