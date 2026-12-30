/* Une annexe en option : un garage indépendant, chiffré en plusieurs corps
   d'état (terrassement, gros œuvre, charpente…), chacun comme un poste
   (montant ou quantitatif d'un bordereau, rétrocession, majoration par
   corps), à la TVA et aux honoraires de l'option. Ses cotes donnent les
   quantités d'un métré (emprise, fondations, murs, toiture pente
   comprise…) qu'une ligne du quantitatif peut suivre. Elle se reprend des
   corps de la maison ou d'une annexe déjà chiffrée, se lit dans les
   documents (au client : cotes et corps compris, sans prix par corps ni
   rétrocession) et, vendue, se reprend corps par corps en lots à part.
   Prospect, bordereaux et prix fictifs. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
let confirme=true;
const M=charger(['grandeursAnnexe','annexeNeuve','grandeursAnnexeListe','qteAnnexe','appliquerAnnexeCorps','corpsDepuisBordereau',
  'grandeurSuggeree','annexeDesignation','corpsDepuisPoste','annexeCotes','copieAnnexe','annexesDesProspects','optionComposee','sommeMontantsCorps',
  'optionMontant','optionRetro','optionPrix','optionAvecInitiale','posteMontantMajore','posteMontantVente','posteRetro','retroTauxAffiche',
  'prospectCoutHT','prospectMargeHT','prospectPrixHT','prospectPrixTTC','prospectCoutTTC','prospectVentilationTva','prospectTauxUnique',
  'prospectPostesRetro','impactOption','detailPostesClient','chiffrageInterneLignes','genererChiffrageInterneDocx','genererDossierDocx',
  'lireDocumentLignes','lotsDepuisChiffrage','reprendreChiffrageEnLots','nouveauChiffrageClient','PostesChiffrage','Quantitatif','EMPTY'],
  {confirm:()=>confirme});
const {chk,fin}=verif();
const proche=(a,b)=>Math.abs((+a||0)-(+b||0))<0.006;

/* ---------- 1. les quantités tirées des cotes ---------- */
{
  const a={...M.annexeNeuve(),L:6,l:3.5,h:2.5,e:0.2,toit:'2pans',pente:35,debord:0.3,pg:{nb:1,w:2.4,h:2},ps:{nb:1,w:0.9,h:2.15},fe:{nb:0,w:1,h:1}};
  const g=M.grandeursAnnexe(a);
  chk(g.emprise===21&&g.interieure===17.36&&g.decapage===44,'6 × 3,50 : emprise 21 m², dalle 17,36 m² (murs de 0,20), décapage 44 m² (1 m autour)');
  chk(g.perimetre===19&&g.fondations===18.2,'périmètre extérieur 19 ml, fondations à l’axe 18,20 ml');
  chk(g.pignons===4.29&&g.mursBruts===51.79,'deux pignons à 35° : 3,5² × tan 35° / 2 = 4,29 m² ; murs bruts 19 × 2,50 + 4,29 = 51,79 m²');
  chk(g.ouvertures===6.74&&g.murs===45.05,'ouvertures 2,40 × 2 + 0,90 × 2,15 = 6,74 m², déduites : 45,05 m² de murs');
  chk(g.toiture===33.03&&g.egout===13.2&&g.faitage===6.6&&g.rives===10.01,'toiture (6,60 × 4,10) / cos 35° = 33,03 m², égout 2 × 6,60, faîtage 6,60, rives 10,01 ml');
  chk(g.portesGarage===1&&g.portesService===1&&g.fenetres===0,'portes et fenêtres comptées');
  chk(M.grandeursAnnexe({...a,L:''})===null&&M.grandeursAnnexe({...a,l:0})===null,'sans longueur ou largeur : aucune quantité inventée');
  const g1=M.grandeursAnnexe({...a,toit:'1pan',pente:10});
  chk(proche(g1.mursBruts,19*2.5+3.5*3.5*Math.tan(10*Math.PI/180)+6*3.5*Math.tan(10*Math.PI/180))&&g1.egout===6.6&&g1.pignons>0,
    'monopente : mur haut et pignons montent de l × tan(pente), une seule gouttière');
  const g4=M.grandeursAnnexe({...a,toit:'4pans'});
  chk(g4.pignons===0&&g4.egout===2*6.6+2*4.1&&g4.faitage===2.5&&g4.aretiers>0&&g4.rives===0,'4 pans : pas de pignon, égout tout autour, faîtage L − l, arêtiers');
  const g4b=M.grandeursAnnexe({...a,toit:'4pans',L:3.5,l:6});
  chk(g4b.faitage===g4.faitage&&g4b.aretiers===g4.aretiers&&g4b.toiture===g4.toiture,'4 pans : même faîtage et mêmes arêtiers si largeur et longueur sont saisies dans l’autre ordre');
  const gp=M.grandeursAnnexe({...a,toit:'plat'});
  chk(gp.toiture===21&&gp.acrotere===19&&gp.egout===0&&gp.mursBruts===47.5,'toit plat : étanchéité sur l’emprise, acrotère sur le périmètre, pas de pente');
  chk(!M.grandeursAnnexeListe({toit:'plat'}).some(x=>x[0]==='faitage')&&M.grandeursAnnexeListe({toit:'plat'}).some(x=>x[0]==='acrotere'),
    'les grandeurs sans objet pour ce toit ne se proposent pas');
  chk(M.qteAnnexe({grandeur:'toiture'},g)===33.03&&M.qteAnnexe({grandeur:'murs',coef:'2'},g)===90.1&&M.qteAnnexe({grandeur:'murs'},null)===null,
    'une règle : la grandeur, multipliée par son coefficient (deux faces d’enduit) ; rien sans cotes');
  chk(M.grandeurSuggeree({libelle:'Couverture tuiles terre cuite',unite:'m²'},a)==='toiture'
    &&M.grandeurSuggeree({libelle:'Semelle filante béton armé',unite:'ml'},a)==='fondations'
    &&M.grandeurSuggeree({libelle:'Gouttière zinc',unite:'ML'},a)==='egout'
    &&M.grandeurSuggeree({libelle:'Mur en agglos de 20',unite:'M2'},a)==='murs'
    &&M.grandeurSuggeree({libelle:'Porte sectionnelle motorisée',unite:'U'},a)==='portesGarage'
    &&M.grandeurSuggeree({libelle:'Couverture tuiles',unite:'ml'},a)===null
    &&M.grandeurSuggeree({libelle:'Faîtage',unite:'ml'},{toit:'plat'})===null,
    'une grandeur suggérée d’après le libellé et l’unité, jamais une grandeur sans objet pour ce toit');
}

/* ---------- 2. le calcul : une option, plusieurs corps d'état ---------- */
const lignesGO=()=>[{id:'g1',ref:'a1',code:'GO1',libelle:'Semelle filante (fictif)',unite:'ml',pu:100,qt:18.2,regleAnnexe:{grandeur:'fondations'}},
  {id:'g2',ref:'a2',code:'GO2',libelle:'Mur agglos de 20 (fictif)',unite:'m²',pu:50,qt:45.05,regleAnnexe:{grandeur:'murs'}},
  {id:'g3',ref:'a3',code:'GO3',libelle:'Seuil (fictif)',unite:'U',pu:200,qt:1}];
const annexe=()=>({...M.annexeNeuve(),L:6,l:3.5,ps:{nb:1,w:0.9,h:2.15}});
const garage=extra=>({id:'an1',libelle:'GARAGE INDÉPENDANT',montant:6272.5,retroPct:'',annexe:annexe(),
  corps:[{id:'c1',libelle:'GROS ŒUVRE',montant:4272.5,retroPct:5,retroPctApplique:5,quantitatif:{bordereauId:'b1',nom:'GO (fictif)',lignes:lignesGO()}},
    {id:'c2',libelle:'CHARPENTE',montant:2000,retroMontant:150}],...(extra||{})});
const base={id:'p1',nom:'Maison Fictive',client:'M. Fictif',margePct:10,tva:20,navette:{},chiffrages:[],plans:[],pieces:[],pj:{},
  postes:[{id:'go',libelle:'GROS ŒUVRE',montant:100000,retroPct:5},{id:'pl',libelle:'PLOMBERIE / SANITAIRE',montant:10000}]};
{
  const x=garage();
  chk(M.optionComposee(x)&&!M.optionComposee({id:'o',libelle:'CLÔTURE',montant:3000}),'une option avec des corps d’état est une annexe ; une option ordinaire ne l’est pas');
  chk(M.posteMontantMajore(x)===6272.5&&M.optionMontant(x,undefined,{...base,optionsChiffrage:[x]})===6272.5,'l’annexe vaut la somme de ses corps : 4 272,50 + 2 000');
  chk(M.posteRetro(x)===Math.round(4272.5*5)/100+150&&M.optionRetro(x)===M.posteRetro(x),'sa rétrocession : celle de chaque corps (5 % du gros œuvre, forfait de 150 € en charpente)');
  chk(M.retroTauxAffiche(x)==='Par corps d’état','le taux affiché : par corps d’état');
  const maj=[{corps:'GROS ŒUVRE',pct:10},{corps:'GARAGE INDÉPENDANT',pct:50}];
  chk(M.posteMontantMajore(x,maj)===Math.round(4272.5*1.1*100)/100+2000,'la majoration de tarif suit le corps d’état (gros œuvre + 10 %), jamais le nom de l’annexe');
  chk(!M.optionAvecInitiale({...x,initiale:{type:'montant',montant:1000}})&&M.optionMontant({...x,initiale:{type:'montant',montant:1000}})===6272.5,
    'une annexe ne remplace pas une prestation : une prestation initiale restée dans les données ne déduit rien');
  chk(M.posteMontantVente({...x,corps:[{...x.corps[0],retroPct:10},x.corps[1]]})>M.posteMontantVente(x),'le prix de vente suit un taux changé sur un corps, même pas encore porté sur les prix');
  const nonInc={...base,optionsChiffrage:[x]}, inc={...base,optionsChiffrage:[{...x,incluse:true}]};
  chk(M.prospectCoutHT(nonInc)===110000&&M.prospectCoutHT(inc)===116272.5,'non incluse, rien ne change ; incluse, le coût prend l’annexe');
  chk(M.prospectPostesRetro(inc)===Math.round((5000+M.posteRetro(x))*100)/100,'la rétrocession prévue compte ses corps');
  const im=M.impactOption(nonInc,x);
  chk(im.coutHT===6272.5&&im.margeHT===627.25,'l’impact sur la marge se lit comme pour toute option');
  /* une rénovation à 10 % : l'annexe neuve à 20 %, pour tous ses corps */
  const reno={...base,tva:10,optionsChiffrage:[{...x,incluse:true,tva:20}]};
  const G=M.prospectVentilationTva(reno);
  chk(M.prospectTauxUnique(reno)===null&&G.some(v=>v.taux===20&&v.coutHT===6272.5),'la TVA est celle de l’annexe, pour tous ses corps : TVA mixte à 20 % sur 6 272,50');
  const vide={id:'an2',libelle:'ABRI',annexe:annexe(),corps:[]};
  chk(M.optionMontant(vide)===0&&M.posteRetro(vide)===0,'une annexe encore sans corps vaut 0');
  chk(M.optionMontant({id:'o',libelle:'CLÔTURE',montant:3000,retroPct:10})===3000&&M.posteRetro({id:'o',montant:3000,retroPct:10})===300,
    'une option ordinaire se calcule exactement comme avant');
}

/* ---------- 3. les cotes changent : les lignes qui les suivent, et elles seules ---------- */
{
  const x=garage();
  const a2={...x.annexe,L:8};
  const C=M.appliquerAnnexeCorps(x.corps,M.grandeursAnnexe(a2));
  const g2=M.grandeursAnnexe(a2), L1=C[0].quantitatif.lignes;
  chk(L1[0].qt===g2.fondations&&L1[1].qt===g2.murs&&L1[2].qt===1,'8 m de long : fondations et murs suivent, le seuil saisi à la main ne bouge pas');
  chk(C[0].montant===Math.round((g2.fondations*100+g2.murs*50+200)*100)/100,'le montant du corps suit son quantitatif');
  chk(C[1]===x.corps[1],'un corps sans ligne liée aux cotes reste tel quel');
  const neg={...x.corps[0],quantitatif:{...x.corps[0].quantitatif,lignes:[{...lignesGO()[0],qt:-18.2}]}};
  chk(M.appliquerAnnexeCorps([neg],g2)[0].quantitatif.lignes[0].qt===-g2.fondations,'une ligne en moins-value garde son signe');
  /* une déduction réglée au coefficient −1 : elle reste une déduction quand les cotes changent */
  const ded=L=>({id:'f',libelle:'FAÇADE',quantitatif:{lignes:[{id:'d1',libelle:'Déduction ouvertures (fictif)',unite:'m²',pu:30,qt:-4.8,regleAnnexe:{grandeur:'ouvertures',coef:'-1',signe:1}}]}});
  let c=[ded()];
  [7,8,9].forEach(L=>{c=M.appliquerAnnexeCorps(c,M.grandeursAnnexe({...a2,L}))});
  chk(c[0].quantitatif.lignes[0].qt===-M.grandeursAnnexe(a2).ouvertures,'coefficient −1 : la déduction reste négative (− ouvertures) quand la longueur change trois fois');
  /* une ligne en moins dont la grandeur passe par 0 (nombre de portes effacé, puis 2) garde son sens */
  const moins={id:'m',libelle:'MENUISERIES',quantitatif:{lignes:[{id:'p',libelle:'Porte déduite (fictif)',unite:'u',pu:100,qt:-1,regleAnnexe:{grandeur:'portesGarage',signe:-1}}]}};
  let c2=M.appliquerAnnexeCorps([moins],M.grandeursAnnexe({...a2,pg:{nb:'',w:2.4,h:2}}));
  c2=M.appliquerAnnexeCorps(c2,M.grandeursAnnexe({...a2,pg:{nb:2,w:2.4,h:2}}));
  chk(c2[0].quantitatif.lignes[0].qt===-2,'la grandeur repasse par 0 : la ligne en moins revient à −2, pas +2');
}

/* ---------- 4. un corps repris d'un bordereau ---------- */
const BORD_GO={id:'b1',nom:'101 GROS ŒUVRE (fictif)',corps:'Gros œuvre',aleasPct:2,retroPct:5,
  articles:[{id:'a1',code:'GO1',libelle:'Semelle filante (fictif)',unite:'ml',pu:100},{id:'a2',code:'GO2',libelle:'Mur agglos de 20 (fictif)',unite:'m²',pu:50}]};
const BORD_PL={id:'b2',nom:'201 PLOMBERIE (fictif)',corps:'Plomberie',articles:[{id:'p1',code:'PL1',libelle:'WC (fictif)',unite:'U',pu:300}]};
{
  const c=M.corpsDepuisBordereau(BORD_GO,'GROS ŒUVRE','10');
  chk(c.quantitatif.bordereauId==='b1'&&c.quantitatif.lignes.length===2&&c.quantitatif.lignes.every(l=>l.qt===''),'tous les articles du bordereau, quantités à saisir');
  chk(c.quantitatif.lignes[0].pu===Math.round(102/0.9*100)/100&&String(c.retroPct)==='10'&&c.retroPctApplique===10,
    'prix aléas compris (100 → 102), relevés tout de suite du taux du poste de la maison (10 %)');
  const c2=M.corpsDepuisBordereau(BORD_GO,'GROS ŒUVRE','');
  chk(c2.retroPct===5&&c2.retroPctApplique===5,'sans taux sur le poste : celui du bordereau, porté sur les prix');
}

/* ---------- 4 bis. un corps repris d'un poste de la maison ---------- */
{
  const po={id:'ch',libelle:'Charpente',retroPct:8,retroPctApplique:8,remisePct:3,quantitatif:{bordereauId:'bX',nom:'301 CHARPENTE (fictif)',piecesEcartees:['CUI'],lignes:[
    {id:'t0',type:'titre',libelle:'SÉJOUR',piece:true},
    {id:'l1',ref:'x1',code:'CH1',libelle:'Fermette (fictif)',unite:'u',pu:120,qt:9,regle:{grandeur:'sol'}},
    {id:'t1',type:'titre',libelle:'401 COUVERTURE (fictif)'},
    {id:'l2',ref:'y1',code:'CO1',libelle:'Tuile (fictif)',unite:'m²',pu:40,qt:110}]}};
  const c=M.corpsDepuisPoste(po,[]);
  const L=c.quantitatif.lignes;
  chk(L.length===3&&L.filter(l=>l.type!=='titre').every(l=>l.qt===''&&!l.regle)&&L[2].pu===40&&L[1].libelle==='401 COUVERTURE (fictif)',
    'repris du poste : tous ses articles (second bordereau compris, bordereau supprimé ou non), mêmes prix, quantités vidées, sans règle du plan');
  chk(!L.some(l=>l.piece)&&!c.quantitatif.piecesEcartees&&L.every(l=>!['t0','l1','t1','l2'].includes(l.id)),'sans les intertitres de pièce de la maison, nouveaux identifiants');
  chk(c.retroPct===8&&c.retroPctApplique===8&&c.libelle==='CHARPENTE'&&!c.remisePct&&c.montant===0,'même taux de rétrocession, déjà porté sur les prix ; pas la remise négociée de la maison');
  chk(po.quantitatif.lignes[1].qt===9,'le poste de la maison n’est pas touché');
  chk(M.corpsDepuisPoste({id:'z',libelle:'ÉLECTRICITÉ',retroPct:''},[]).montant===''&&!M.corpsDepuisPoste({id:'z',libelle:'ÉLECTRICITÉ'},[]).quantitatif,'sans quantitatif ni bordereau : un corps à chiffrer');
}

/* ---------- 5. l'écran ---------- */
{
  const data={...M.EMPTY,bordereaux:[BORD_GO,BORD_PL]};
  const autre={id:'p9',nom:'Dossier Voisin (fictif)',postes:[],optionsChiffrage:[garage()]};
  const dataAutre={...data,prospects:[autre]};
  const prospect={...base,postes:[{id:'go',libelle:'GROS ŒUVRE',montant:0,retroPct:5,retroPctApplique:5,quantitatif:{bordereauId:'b1',nom:BORD_GO.nom,lignes:[]}},
    {id:'pl',libelle:'PLOMBERIE / SANITAIRE',montant:10000}]};
  let L=[], tr;
  const Hote=({d})=>{const [v,setV]=React.useState(L);L=v;
    return React.createElement(M.PostesChiffrage,{data:d,save(){},p:{...prospect,optionsChiffrage:v},postes:v,onChange:setV,options:true})};
  TR.act(()=>{tr=TR.create(React.createElement(Hote,{d:dataAutre}))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const champ=lab=>tr.root.findAll(n=>(n.type==='input'||n.type==='select')&&n.props['aria-label']===lab)[0];
  TR.act(()=>{btn(/^\+ Annexe \(garage…\)$/).props.onClick()});
  chk(L.length===1&&M.optionComposee(L[0])&&L[0].libelle==='GARAGE INDÉPENDANT'&&L[0].corps.length===0,'« + Annexe » crée une option garage, encore sans corps');
  chk(/COTES DE L’ANNEXE/.test(t())&&/Saisissez la longueur et la largeur/.test(t()),'ses cotes se saisissent d’abord');
  chk(!champ('Prestation initiale à déduire'),'pas de prestation initiale pour une annexe');
  TR.act(()=>{champ('Longueur, sens du faîtage (m) de l’annexe').props.onChange({target:{value:'6'}})});
  TR.act(()=>{champ('Largeur, côté pignons (m) de l’annexe').props.onChange({target:{value:'3.5'}})});
  chk(/Toiture, pente comprise \(m²\)\s*33,03/.test(t())&&/Fondations et chaînages, à l’axe des murs \(ml\)\s*18,2/.test(t()),'les quantités s’affichent dès les cotes saisies');
  chk(/reportez-y les 17,36 m² intérieurs/.test(t()),'les surfaces annexes du projet ne changent pas d’elles-mêmes : c’est dit');
  /* repartir d'une annexe déjà chiffrée ailleurs */
  chk(champ('Annexe déjà chiffrée dans un autre dossier').findAll(n=>n.type==='option').some(n=>/Dossier Voisin \(fictif\) — GARAGE INDÉPENDANT/.test(norm(texteInst(n)))),
    'les annexes des autres dossiers se proposent');
  /* reprendre les corps de la maison */
  TR.act(()=>{btn(/^Reprendre des corps d’état de la maison$/).props.onClick()});
  const caseCorps=lib=>champ('Reprendre le corps d’état '+lib);
  chk(caseCorps('GROS ŒUVRE').props.checked===true&&caseCorps('PLOMBERIE / SANITAIRE').props.checked===false,'aperçu : le gros œuvre coché d’office, la plomberie non');
  chk(/bordereau « 101 GROS ŒUVRE \(fictif\) »/.test(t())&&/sans quantitatif, à chiffrer/.test(t()),'chaque corps dit d’où il repart');
  TR.act(()=>{btn(/^Ajouter 1 corps d’état$/).props.onClick()});
  const go=()=>L[0].corps[0];
  chk(L[0].corps.length===1&&go().libelle==='GROS ŒUVRE'&&go().quantitatif.bordereauId==='b1'&&go().retroPctApplique===5,'le corps repart du bordereau du poste, au même taux');
  chk(/CORPS D’ÉTAT DE L’ANNEXE/.test(t())&&/Cotes de l’annexe : 6,00 × 3,50 m, 21 m² au sol/.test(t()),'le quantitatif du corps rappelle les cotes de l’annexe');
  chk(!champ('TVA du poste — GROS ŒUVRE'),'un corps n’a pas sa propre TVA : c’est celle de l’annexe');
  /* une ligne prend sa quantité dans les cotes */
  TR.act(()=>{btn(/^Saisir les quantités$/).props.onClick()});
  /* le « + » de la ligne : celui de la rangée du tableau qui porte ce libellé */
  const plus=lib=>tr.root.findAll(n=>n.type==='button'&&n.props.title==='Modifier cette ligne').find(b=>{
    let q=b;while(q&&q.type!=='tr')q=q.parent;return q&&norm(texteInst(q)).includes(lib)});
  TR.act(()=>{plus('Mur agglos de 20 (fictif)').props.onClick({stopPropagation(){}})});
  chk(/Suggestion d’après le libellé : Murs, ouvertures déduites \(m²\) \(45,05\)/.test(t())||/Suggestion d’après le libellé : Murs, ouvertures déduites \(m²\) \(46,99\)/.test(t()),
    'une grandeur suggérée d’après le libellé');
  TR.act(()=>{btn(/^Prendre cette quantité$/).props.onClick()});
  const mur=()=>go().quantitatif.lignes.find(l=>l.code==='GO2');
  const gNow=()=>M.grandeursAnnexe(L[0].annexe);
  chk(mur().regleAnnexe&&mur().regleAnnexe.grandeur==='murs'&&mur().qt===gNow().murs,'la ligne prend la surface des murs');
  const puMur=mur().pu;
  chk(proche(go().montant,Math.round(gNow().murs*puMur*100)/100),'le montant du corps suit');
  TR.act(()=>{champ('Coefficient — Mur agglos de 20 (fictif)').props.onChange({target:{value:'2'}})});
  chk(mur().qt===Math.round(gNow().murs*2*100)/100,'un coefficient (deux faces) multiplie la quantité');
  TR.act(()=>{champ('Coefficient — Mur agglos de 20 (fictif)').props.onChange({target:{value:''}})});
  /* les cotes changent : la ligne suit, le montant aussi */
  TR.act(()=>{champ('Longueur, sens du faîtage (m) de l’annexe').props.onChange({target:{value:'8'}})});
  chk(mur().qt===gNow().murs&&gNow().emprise===28&&proche(go().montant,Math.round(gNow().murs*puMur*100)/100),'8 m de long : la quantité et le montant suivent');
  chk(L[0].montant===go().montant,'le montant de l’option garde la somme de ses corps');
  chk(/ANNEXE/.test(t())&&new RegExp(M.posteMontantMajore(L[0]).toLocaleString('fr-FR',{maximumFractionDigits:0}).replace(/\s/g,'\\s')+' € HT').test(t()),
    'l’annexe affiche son total');
  /* une quantité tapée arrête la règle */
  const qte=champ('Quantité — Mur agglos de 20 (fictif)');
  TR.act(()=>{qte.props.onChange({target:{value:'50'}})});
  chk(mur().qt===50&&!mur().regleAnnexe,'une quantité tapée à la main retire la règle');
  TR.act(()=>{champ('Longueur, sens du faîtage (m) de l’annexe').props.onChange({target:{value:'7'}})});
  chk(mur().qt===50,'et ne bouge plus quand les cotes changent');
  /* la rétrocession d'un corps se règle sur lui */
  chk(tr.root.findAll(n=>n.type==='input'&&n.props.placeholder==='%'&&n.props.step==='0.1').length>=1,'la rétrocession se règle par corps d’état');
  /* retirer l'annexe demande confirmation */
  confirme=false;
  TR.act(()=>{tr.root.findAll(n=>n.type==='button'&&n.props['aria-label']==='Retirer GARAGE INDÉPENDANT')[0].props.onClick()});
  chk(L.length===1,'retirer une annexe chiffrée demande confirmation (refusée : elle reste)');
  confirme=true;
  TR.act(()=>{tr.unmount()});
  /* repartir d'une annexe d'un autre dossier */
  L=[{id:'an3',libelle:'GARAGE INDÉPENDANT',montant:0,retroPct:'',annexe:M.annexeNeuve(),corps:[]}];
  TR.act(()=>{tr=TR.create(React.createElement(Hote,{d:dataAutre}))});
  TR.act(()=>{champ('Annexe déjà chiffrée dans un autre dossier').props.onChange({target:{value:'0'}})});
  TR.act(()=>{btn(/^Repartir de cette annexe$/).props.onClick()});
  chk(L[0].corps.length===2&&L[0].corps[0].id!=='c1'&&L[0].corps[0].quantitatif.lignes.length===3&&+L[0].annexe.L===6,
    'les corps (nouveaux identifiants), quantités et cotes de l’autre dossier sont repris');
  chk(L[0].montant===6272.5&&/Repartie de l’annexe « GARAGE INDÉPENDANT » du dossier Dossier Voisin \(fictif\)/.test(t()),'au même prix, à vérifier : c’est dit');
  chk(autre.optionsChiffrage[0].corps[0].id==='c1','l’autre dossier n’est pas touché');
  TR.act(()=>{tr.unmount()});
  /* des cotes déjà saisies ici sont gardées ; les lignes réglées sur les cotes s'y recalculent ; le nom par défaut prend celui d'origine */
  L=[{id:'an4',libelle:'GARAGE INDÉPENDANT',montant:0,retroPct:'',annexe:{...M.annexeNeuve(),L:9,l:6},corps:[]}];
  const autre2={...autre,optionsChiffrage:[{...garage(),libelle:'ABRI'}]};
  TR.act(()=>{tr=TR.create(React.createElement(Hote,{d:{...data,prospects:[autre2]}}))});
  TR.act(()=>{champ('Annexe déjà chiffrée dans un autre dossier').props.onChange({target:{value:'0'}})});
  chk(/Vos cotes seront gardées/.test(t()),'avant le clic : les cotes saisies seront gardées');
  TR.act(()=>{btn(/^Repartir de cette annexe$/).props.onClick()});
  const g96=M.grandeursAnnexe(L[0].annexe), sem=L[0].corps[0].quantitatif.lignes.find(l=>l.code==='GO1');
  chk(+L[0].annexe.L===9&&+L[0].annexe.l===6&&sem.qt===g96.fondations&&L[0].corps[0].quantitatif.lignes.find(l=>l.code==='GO3').qt===1,
    'cotes 9 × 6 gardées, fondations recalculées sur elles, le seuil saisi à la main tel quel');
  chk(L[0].libelle==='ABRI'&&/les cotes saisies ici sont gardées/.test(t()),'le nom par défaut prend celui de l’annexe d’origine ; le bandeau le dit');
  /* toit passé en plat : une ligne réglée sur les rives garde sa grandeur, dite sans objet */
  TR.act(()=>{champ('Toiture de l’annexe').props.onChange({target:{value:'plat'}})});
  TR.act(()=>{tr.unmount()});
  L=[{...L[0],corps:[{...L[0].corps[0],quantitatif:{...L[0].corps[0].quantitatif,lignes:[...L[0].corps[0].quantitatif.lignes,
    {id:'rv',ref:'a9',code:'RV',libelle:'Rive (fictif)',unite:'ml',pu:10,qt:0,regleAnnexe:{grandeur:'rives',signe:1}}]}}]}];
  TR.act(()=>{tr=TR.create(React.createElement(Hote,{d:data}))});
  TR.act(()=>{btn(/^Saisir les quantités$/)&&btn(/^Saisir les quantités$/).props.onClick()});
  TR.act(()=>{plus('Rive (fictif)').props.onClick({stopPropagation(){}})});
  const sel=champ('Quantité d’après les cotes de l’annexe — Rive (fictif)');
  chk(sel.props.value==='rives'&&sel.findAll(n=>n.type==='option').some(n=>n.props.value==='rives'&&/sans objet pour ce toit/.test(norm(texteInst(n)))),
    'une règle sur une grandeur sans objet pour ce toit reste choisie dans le menu, dite « sans objet »');
  TR.act(()=>{sel.props.onChange({target:{value:''}})});
  chk(!L[0].corps[0].quantitatif.lignes.find(l=>l.id==='rv').regleAnnexe,'et se retire en choisissant « saisie à la main »');
  TR.act(()=>{tr.unmount()});
}

/* ---------- 6. les documents ---------- */
(async()=>{
  const x=garage({incluse:true,honoPct:8});
  const p={...base,optionsChiffrage:[x,{id:'o2',libelle:'CLÔTURE',montant:3000}]};
  /* le détail par corps d'état, au client */
  const d=M.detailPostesClient(p);
  const lgo=d.lignes.find(l=>/GARAGE INDÉPENDANT — GROS ŒUVRE \(option\)/.test(l.libelle));
  chk(lgo&&lgo.ttc===Math.round(4272.5*1.2*100)/100&&d.lignes.some(l=>/GARAGE INDÉPENDANT — CHARPENTE \(option\)/.test(l.libelle)),'le détail par corps d’état donne chaque corps de l’annexe');
  chk(proche(d.lignes.reduce((t,l)=>t+l.ttc,0),M.prospectCoutTTC(p)),'et sa somme reste le coût prévisionnel annoncé');
  /* l'Excel interne */
  const X=M.chiffrageInterneLignes(p);
  const iOpt=X.findIndex(r=>/^Option : GARAGE INDÉPENDANT/.test(r[0]));
  chk(iOpt>0&&X[iOpt][1]==='6,00 × 3,50 m, 21 m² au sol'&&X[iOpt][5]===6272.5,'Excel : la ligne de l’annexe, ses cotes et son montant');
  chk(X.some(r=>/^\s+GROS ŒUVRE$/.test(r[0])&&r[5]===4272.5&&r[6]===''&&r[7]===''&&r[8]===''&&/rétrocession 213,63 €/.test(r[1]))&&X.some(r=>r[1]==='Mur agglos de 20 (fictif)'&&r[9]==='cotes de l’annexe : Murs, ouvertures déduites (m²)'),
    'puis chaque corps en sous-détail (montant HT, rétrocession dite ; TVA, TTC et rétrocession restent sur la ligne de l’annexe) et son quantitatif, la règle des cotes dite');
  const XS=M.chiffrageInterneLignes(p,undefined,true);
  chk(!XS.some(r=>r.length!==9)&&!XS.some(r=>/rétrocession/i.test(r[1])),'rétrocessions réservées : ni la colonne, ni le détail des corps');
  const lire=async out=>{const ab=out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
    return norm((await M.lireDocumentLignes({name:'d.docx',type:'',arrayBuffer:async()=>ab})).txt)};
  const interne=await lire(await M.genererChiffrageInterneDocx(p));
  chk(/GARAGE INDÉPENDANT \(annexe\)/.test(interne)&&/GARAGE INDÉPENDANT — 6,00 × 3,50 m, 21 m² au sol : corps d’état/.test(interne),'Word interne : l’annexe et le tableau de ses corps');
  chk(/Par corps d’état/.test(interne)&&/GARAGE INDÉPENDANT — GO \(FICTIF\)|GARAGE INDÉPENDANT — GROS ŒUVRE/.test(interne)&&/Mur agglos de 20 \(fictif\)/.test(interne),
    'avec le quantitatif de chaque corps');
  const interneMaj=await lire(await M.genererChiffrageInterneDocx(p,[{corps:'GROS ŒUVRE',pct:10}]));
  const go2=interneMaj.split('GARAGE INDÉPENDANT — GROS ŒUVRE').pop();
  chk(/TOTAL DU LOT H\.T\.\s*4\s?699,75/.test(go2.replace(/\u202f|\u00a0/g,' ')),'Word interne : le quantitatif d’un corps majoré finit sur son total majoré (4 272,50 + 10 %)');
  const client=await lire(await M.genererDossierDocx(p,{}));
  const opts=client.split('Options proposées')[1]||'';
  chk(/GARAGE INDÉPENDANT — 6,00 × 3,50 m, 21 m² au sol ; comprend : gros œuvre, charpente/.test(opts),'dossier client : les cotes et les corps compris');
  chk(new RegExp(M.optionPrix(x,undefined,p).toLocaleString('fr-FR',{minimumFractionDigits:2}).replace(/\s/g,'\\s')).test(opts)&&!/4 272/.test(opts)&&!/Rétro/.test(opts),
    'un seul prix, honoraires compris : ni prix par corps, ni rétrocession');

  /* ---------- 7. vendue : reprise en lots, corps par corps ---------- */
  const CH={id:'ch1',nom:'Chantier Fictif',prospectId:'p1',tva:'20'};
  const dataL={...M.EMPTY,bordereaux:[BORD_GO],chantiers:[CH],prospects:[p],
    marches:[{id:'m0',chantierId:'ch1',lot:'GROS ŒUVRE',montantHT:100000}]};
  const props=M.lotsDepuisChiffrage(dataL,CH,p);
  const pgo=props.find(z=>z.poste.id==='c1');
  chk(pgo&&pgo.lot.lot==='GROS ŒUVRE — GARAGE INDÉPENDANT'&&pgo.annexe&&pgo.annexe.id==='an1','chaque corps de l’annexe vendue devient un lot à part : « GROS ŒUVRE — GARAGE INDÉPENDANT »');
  chk(!pgo.memeLot&&props.find(z=>z.poste.id==='go').memeLot,'jamais confondu avec le lot gros œuvre de la maison (lui, déjà là, est décoché)');
  chk(pgo.lot.quantitatif.lignes.every(l=>!l.regleAnnexe)&&pgo.lot.montantHT===4272.5&&pgo.lot.depuisProspect.optionId==='an1','quantitatif repris sans la règle des cotes, au prix du chiffrage, trace de l’annexe');
  chk(!props.some(z=>z.poste.id==='o2'),'une option ordinaire n’est pas proposée en lot (toujours à reporter à la main)');
  const pNonInc={...p,optionsChiffrage:[{...x,incluse:false}]};
  chk(!M.lotsDepuisChiffrage(dataL,CH,pNonInc).some(z=>z.annexe),'une annexe non retenue n’est pas proposée');
  const choix=Object.fromEntries(props.map(z=>[z.poste.id,{on:!!z.annexe,artisanId:''}]));
  const r=M.reprendreChiffrageEnLots(dataL,CH,p,choix);
  chk(r.lots.length===2&&r.lots.some(m=>m.lot==='CHARPENTE — GARAGE INDÉPENDANT'&&m.montantHT===2000),'les corps cochés deviennent des lots du chantier');
  chk(M.lotsDepuisChiffrage(r.data,CH,p).filter(z=>z.annexe).every(z=>z.repris),'repris une fois, ils ne se reproposent plus');
  const reno={...p,tva:10,optionsChiffrage:[{...x,tva:20}]};
  chk(M.lotsDepuisChiffrage(dataL,{...CH,tva:'10'},reno).find(z=>z.poste.id==='c1').lot.tva===20,'à la TVA de l’annexe quand elle diffère du chantier');

  /* ---------- 8. un deuxième chiffrage la recopie, indépendante ---------- */
  const p2=M.nouveauChiffrageClient(p,{nom:'Maison Fictive — chiffrage 2',repartir:true,le:'2026-12-30'});
  chk(p2&&M.optionComposee(p2.optionsChiffrage[0])&&p2.optionsChiffrage[0].corps.length===2&&p2.optionsChiffrage[0].corps!==p.optionsChiffrage[0].corps,
    'un deuxième chiffrage reprend l’annexe, ses corps et ses cotes');
  fin();
})().catch(e=>{console.error('ERREUR NON CAPTURÉE',e);process.exitCode=1});
