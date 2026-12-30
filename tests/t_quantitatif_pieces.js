/* Les intertitres de pièce du quantitatif (« Extérieur », « Entrée »,
   « Cuisine »…) : demandés pour localiser chaque article d'un poste
   ÉLECTRICITÉ posé depuis un bordereau, qui n'en apporte aucun. La pièce se
   lit dans le code (D_17CUI_5P16 : la cuisine), l'aperçu les propose, rien
   d'autre ne change (ordre, quantités, prix, montant) ; « + Intertitre
   dessus » insère vraiment au-dessus ; en « servis seuls », une pièce garde
   son intertitre ; le marché imprime « CUISINE : » sans répéter l'en-tête des
   colonnes et n'imprime pas une pièce sans article servi ; le plan électrique
   relit ces pièces. Bordereau, prospect et prix FICTIFS. */
const {charger,texteInst,norm,verif}=require('./harness');
const React=require('react');const TR=require('react-test-renderer');
const {chk,fin}=verif();
const M=charger(['Quantitatif','PostesChiffrage','EMPTY','ligneType','estArticle','quantitatifNet','pieceDuCode','titresPiecesProposes',
  'poserTitresPieces','lignesImprimees','lignesServiesVues','estTitrePiece','titrePieceImprime','quantitatifMarche','elecLireDQE',
  'elecTitreDQE','elecAffecterPieces','elecBaseDepuisDQE','piecesAProposer','elecMemeDQE']);

/* ---------- 1. la pièce lue dans le code ---------- */
{
  const p=c=>M.pieceDuCode(c);
  chk(p('D_11EXT_2ASA').nom==='Extérieur'&&p('D_13EXT_5P16').cle==='EXT','D_11EXT et D_13EXT : l’extérieur, une seule pièce (le nombre ne la nomme pas)');
  chk(p('D_13ENT_1CVV').nom==='Entrée'&&p('D_17CUI_5P16').nom==='Cuisine'&&p('D_23SEJ_5P16').nom==='Séjour','entrée, cuisine, séjour');
  chk(p('D_15DG7_1CVV').nom==='Dégagement'&&p('D_15DG7_1CVV').cle==='DG7','D_15DG7 : dégagement');
  chk(p('D_19BA1_1CSA').nom==='Salle de bains'&&p('D_25CH1_5P16').cle==='CH1'&&p('F_17GAR_1CVV').nom==='Garage','salle de bains, chambre, garage (préfixe F)');
  chk(p('X_CUI_P16').nom==='Cuisine'&&p('d_23sej_5p16').nom==='Séjour','code sans nombre, code en minuscules');
  chk(['B_1TYPE_5CEI','B_2TAB','L_17VR','M_12_7TV','Z_12_CONSU','B_1FF_5SEMEL','I_11HB*_5S18','J_B_VENT_3H','L_14CHAUD_A','',null].every(c=>p(c)===null),
    'tableau, volets, TV, consuel, gros œuvre, ventilation, code vide : pas de pièce');
}

/* ---------- 2. les intertitres proposés, sur une liste posée depuis un bordereau ---------- */
let n=0;
const A=(code,libelle,pu,qt)=>({id:'l'+(n++),type:'article',ref:'r'+n,code,libelle,unite:'U',pu,qt:qt===undefined?'':qt});
const T=(libelle,o)=>({id:'t'+(n++),type:'titre',libelle,...(o||{})});
const BASE=()=>{n=0;return [
  A('B_1TYPE_5CEI','Tableau et distribution (fictif)',1200,1),A('B_2TAB','Tableau communication (fictif)',400,1),
  A('D_11EXT_2ASA','Applique extérieure SA (fictif)',73.5,2),A('D_11EXT_3ASA','Applique extérieure détecteur (fictif)',90),
  A('D_13EXT_5P16','Prise extérieure étanche (fictif)',63,1),
  A('D_13ENT_1CVV','Point lumineux entrée (fictif)',94.5),A('D_13ENT_5P16','Prise entrée (fictif)',52.5),
  A('D_15DG7_1CVV','Point lumineux dégagement (fictif)',94.5,1),
  A('D_17CUI_5P16','Prise cuisine (fictif)',52.5,7),A('D_19BA1_1CSA','Point lumineux salle de bains (fictif)',73.5,1),
  A('D_23SEJ_5P16','Prise séjour (fictif)',52.5,10),A('D_25CH1_5P16','Prise chambres (fictif)',52.5,9),
  A('L_17VR','Alimentation volet roulant (fictif)',52.5,6),A('M_12_7TV','Prise TV (fictif)',73.5,2),
  A('','Ligne ajoutée à la main (fictif)',10,1)]};
{
  const L=BASE();
  const r=M.titresPiecesProposes(L,['151 ELECTRICITE (fictif)']);
  chk(r.ajouts.map(a=>a.libelle).join('|')==='Extérieur|Entrée|Dégagement|Cuisine|Salle de bains|Séjour|Chambres|Autres',
    'pièces proposées dans l’ordre du bordereau, « Autres » avant le volet roulant et la TV : '+r.ajouts.map(a=>a.libelle).join(', '));
  chk(r.ajouts[0].avant===L[2].id&&r.ajouts[0].articles===3&&r.ajouts[0].codes.join(',')==='D_11EXT,D_13EXT',
    'Extérieur au-dessus de D_11EXT_2ASA, pour ses 3 articles (D_11EXT, D_13EXT)');
  chk(!r.ajouts.some(a=>a.avant===L[0].id||a.avant===L[1].id),'rien au-dessus du tableau (B_), qui sert tout le logement');
  chk(r.ajouts[7].articles===3,'« Autres » couvre aussi la ligne sans code, qui suit la pièce en cours');
  chk(r.revient.length===0,'aucune pièce ne revient plus loin');

  const avant=JSON.stringify(L);
  const P=M.poserTitresPieces(L,r.ajouts);
  chk(JSON.stringify(L)===avant,'la liste d’origine n’est pas modifiée');
  chk(P.length===L.length+8&&P.filter(M.estArticle).map(l=>l.id).join()===L.map(l=>l.id).join(),
    '8 intertitres ajoutés, les articles restent dans le même ordre');
  chk(P.filter(M.estArticle).every((l,i)=>l===L[i]),'chaque article est repris tel quel (quantités, prix, codes)');
  chk(M.quantitatifNet(P,0)===M.quantitatifNet(L,0),'le montant ne change pas ('+M.quantitatifNet(L,0)+' €)');
  const iCui=P.findIndex(l=>l.code==='D_17CUI_5P16');
  chk(P[iCui-1].type==='titre'&&P[iCui-1].piece===true&&P[iCui-1].libelle==='Cuisine','« Cuisine » juste au-dessus de la prise cuisine, marqué pièce');
  const again=M.titresPiecesProposes(P,['151 ELECTRICITE (fictif)']);
  chk(again&&again.ajouts.length===0,'une fois posés, plus rien à proposer (pas de doublon)');

  /* libellés corrigés et cases décochées dans l'aperçu */
  const choix=r.ajouts.map(a=>a.libelle==='Chambres'?{...a,libelle:'Chambres 1, 2 et 3'}:a).filter(a=>a.libelle!=='Autres');
  const P2=M.poserTitresPieces(L,choix);
  chk(P2.some(l=>l.libelle==='Chambres 1, 2 et 3')&&!P2.some(l=>l.libelle==='Autres')&&P2.length===L.length+7,'nom corrigé gardé, intertitre décoché non posé');
}

/* ---------- 3. ce qui est déjà là est gardé ---------- */
{
  const L=BASE();
  /* un intertitre saisi à la main au-dessus de la cuisine, et un titre de lot en tête */
  L.splice(8,0,T('Cuisine ouverte'));
  L.unshift(T('151 ELECTRICITE (fictif)'));
  const r=M.titresPiecesProposes(L,['151 ELECTRICITE (fictif)']);
  chk(!r.ajouts.some(a=>a.libelle==='Cuisine'),'un intertitre saisi à la main reste seul au-dessus de sa pièce');
  chk(r.ajouts[0].libelle==='Extérieur'&&r.ajouts.some(a=>a.libelle==='Salle de bains'),'les autres pièces sont toujours proposées');
  /* un second corps d'état (intertitre au nom de son bordereau) : rien d'« Autres » sous lui */
  const L2=[...BASE(),T('153 VENTILATION (fictif)'),A('H_3SANIT','VMC hygro (fictif)',835,1),T('Plomberie Fictive'),A('E_1ALIM_EF','Alimentation (fictif)',50,1)];
  const r2=M.titresPiecesProposes(L2,['151 ELECTRICITE (fictif)','Plomberie Fictive']);
  chk(r2.ajouts.filter(a=>a.libelle==='Autres').length===1,'sous un titre de lot ou de second corps d’état, rien n’est ajouté');
  /* l'intertitre saisi n'est pas juste au-dessus (ligne sans code, hors pièce ou
     précision glissée entre les deux) : il compte quand même pour la pièce */
  for(const entre of [A('','Hotte fournie client (fictif)',0,1),A('L_17VR','Volet (fictif)',52.5,1),{id:'nn',type:'note',libelle:'Précision (fictif)'}]){
    n=100;const L5=[A('D_11EXT_2ASA','a',1,1),T('Cuisine',{piece:true}),entre,A('D_17CUI_5P16','b',1,1),A('D_23SEJ_5P16','c',1,1)];
    const r5=M.titresPiecesProposes(L5);
    chk(r5.ajouts.map(a=>a.libelle).join('|')==='Extérieur|Séjour','intertitre déjà là, '+(entre.type==='note'?'une précision':entre.code||'une ligne sans code')+' entre les deux : pas de second « Cuisine »');
  }
  /* une pièce déjà titrée qui revient plus loin : dite */
  n=0;const L6=[T('Extérieur',{piece:true}),A('D_11EXT_2ASA','a',1),A('D_13ENT_1CVV','b',1),A('D_13EXT_5P16','c',1)];
  chk(M.titresPiecesProposes(L6).revient.join()==='Extérieur','l’extérieur, déjà titré, revient après l’entrée : signalé');
  /* sous un intertitre déjà là, un article hors pièce reste dessous (pas d'« Autres ») */
  n=0;const L7=[T('Garage',{piece:true}),A('F_17GAR_1CVV','a',1),A('L_19PORTE_GA','b',1),A('D_17CUI_5P16','c',1)];
  chk(M.titresPiecesProposes(L7).ajouts.map(a=>a.libelle).join('|')==='Cuisine','la porte de garage reste sous « Garage » : seule la cuisine est proposée');
  /* un intertitre général (« Autres », « Généralités ») ou d'une autre pièce n'est jamais adopté */
  n=0;const L8=[T('Extérieur',{piece:true}),A('D_11EXT_2ASA','a',1),T('Autres',{piece:true}),A('L_17VR','b',1),A('M_12_7TV','c',1),A('D_27CH2_5P16','d',1)];
  chk(M.titresPiecesProposes(L8).ajouts.map(a=>a.libelle).join('|')==='Chambres','une prise de chambre ajoutée après « Autres » : « Chambres » proposé');
  n=0;const L9=[T('Généralités',{piece:true}),A('B_1TYPE_5CEI','a',1),A('D_11EXT_2ASA','b',1),A('D_13ENT_1CVV','c',1),A('D_13EXT_5P16','d',1)];
  const r9=M.titresPiecesProposes(L9);
  chk(r9.ajouts.map(a=>a.libelle).join('|')==='Extérieur|Entrée|Extérieur'&&r9.revient.join()==='Extérieur','sous « Généralités », l’extérieur a son intertitre');
  n=0;const L10=[T('Séjour',{piece:true}),A('D_17CUI_5P16','a',1),A('D_23SEJ_5P16','b',1)];
  chk(M.titresPiecesProposes(L10).ajouts.map(a=>a.libelle).join('|')==='Cuisine|Séjour','« Séjour » au-dessus d’une prise cuisine : pas adopté par la cuisine');
  n=0;const L11=[T('Rez-de-chaussée',{piece:true}),A('D_11EXT_2ASA','a',1),A('D_13ENT_1CVV','b',1)];
  chk(M.titresPiecesProposes(L11).ajouts.map(a=>a.libelle).join('|')==='Entrée','un intertitre sans nom de pièce juste au-dessus : adopté (rien n’est doublé)');
  /* un intertitre qui nomme deux pièces est adopté par l'une ou l'autre */
  n=0;const L12=[A('D_11EXT_2ASA','a',1),T('Cuisine ouverte sur séjour',{piece:true}),A('D_17CUI_5P16','b',1),A('D_23SEJ_5P16','c',1)];
  chk(M.titresPiecesProposes(L12).ajouts.map(a=>a.libelle).join('|')==='Extérieur|Séjour','« Cuisine ouverte sur séjour » adopté par la cuisine (pas de second « Cuisine »)');
  /* une pièce qui revient : dite, jamais regroupée en silence */
  n=0;const L3=[A('D_11EXT_2ASA','a',1),A('D_13ENT_1CVV','b',1),A('D_13EXT_5P16','c',1)];
  const r3=M.titresPiecesProposes(L3);
  chk(r3.ajouts.length===3&&r3.revient.join()==='Extérieur','l’extérieur revient après l’entrée : signalé, l’ordre ne bouge pas');
  /* chaque chambre son code : « Chambre 1 », « Chambre 2 » */
  n=0;const L4=[A('D_25CH1_5P16','a',1),A('D_27CH2_5P16','b',1),A('D_29BA1_1CSA','c',1),A('D_31BA2_1CSA','d',1)];
  chk(M.titresPiecesProposes(L4).ajouts.map(a=>a.libelle).join('|')==='Chambre 1|Chambre 2|Salle de bains 1|Salle de bains 2','chambres et salles de bains numérotées');
  /* une seule pièce, ou des codes d'un autre corps d'état : rien à proposer */
  n=0;
  chk(M.titresPiecesProposes([A('D_17CUI_5P16','a',1),A('D_17CUI_1CVV','b',1)])===null,'une seule pièce : rien à proposer');
  chk(M.titresPiecesProposes([A('B_1FF_BINDPERT','a',1),A('B_1FF_5SEMEL','b',1)])===null,'gros œuvre : rien à proposer');
}

/* ---------- 4. ce qui s'imprime, et ce qui se montre en « servis seuls » ---------- */
{
  const L=BASE();
  const P=M.poserTitresPieces(L,M.titresPiecesProposes(L).ajouts);
  /* une précision sous la prise cuisine, et un ancien intertitre (sans marque de pièce) */
  const iCui=P.findIndex(l=>l.code==='D_17CUI_5P16');
  P.splice(iCui+1,0,{id:'note1',type:'note',libelle:'Dont 4 sur plan de travail (fictif)'});
  P.push(T('Ancien intertitre (fictif)'));
  const I=M.lignesImprimees(P);
  chk(!I.some(l=>l.libelle==='Entrée'),'l’entrée, sans article servi, n’est pas imprimée');
  chk(I.some(l=>l.libelle==='Extérieur')&&I.some(l=>l.libelle==='Cuisine')&&I.some(l=>l.id==='note1'),'pièces servies et précision imprimées');
  chk(I.some(l=>l.libelle==='Ancien intertitre (fictif)'),'un intertitre d’avant (sans marque) s’imprime comme avant, même vide');
  chk(!I.some(l=>M.estArticle(l)&&!(+l.qt)),'aucun article non servi');
  const V=M.lignesServiesVues(P);
  chk(V.some(l=>l.libelle==='Cuisine')&&V.some(l=>l.id==='note1')&&!V.some(l=>l.libelle==='Entrée'),
    'en « servis seuls » : la cuisine garde son intertitre et sa précision, l’entrée vide disparaît');
  chk(!V.some(l=>l.code==='D_11EXT_3ASA'),'en « servis seuls », un article non servi reste caché');
  /* une précision sous une pièce sans article servi : la pièce reste imprimée au-dessus d'elle */
  n=0;const Pn=[T('Entrée',{piece:true}),A('D_13ENT_1CVV','PL (fictif)',94.5,1),T('Cuisine',{piece:true}),A('D_17CUI_5P16','Prise (fictif)',52.5,0),
    {id:'nc',type:'note',libelle:'Dont 4 sur plan de travail (fictif)'}];
  const In=M.lignesImprimees(Pn);
  chk(In.map(l=>l.libelle).join('|')==='Entrée|PL (fictif)|Cuisine|Dont 4 sur plan de travail (fictif)','la précision de la cuisine ne passe pas sous l’entrée');
  /* deux intertitres à la suite : celui du dessus les chapeaute, il reste */
  n=0;const Pc=[T('Étage',{piece:true}),T('Chambre 1',{piece:true}),A('D_25CH1_5P16','Prise (fictif)',52.5,3),T('Chambre 2',{piece:true}),A('D_27CH2_5P16','Prise (fictif)',52.5,0)];
  chk(M.lignesImprimees(Pc).map(l=>l.libelle).join('|')==='Étage|Chambre 1|Prise (fictif)','« Étage » au-dessus de « Chambre 1 » reste imprimé, « Chambre 2 » vide non');
  chk(M.lignesServiesVues(Pc).map(l=>l.libelle).join('|')==='Étage|Chambre 1|Prise (fictif)','et reste affiché en « servis seuls »');
  /* une pièce vidée juste au-dessus d'une autre n'est pas un chapeau */
  n=0;const Pv=[T('Extérieur',{piece:true}),A('D_11EXT_2ASA','App (fictif)',1,1),T('Entrée',{piece:true}),T('Dégagement',{piece:true}),A('D_15DG7_1CVV','PL (fictif)',1,1),
    T('Autres',{piece:true}),T('Cuisine',{piece:true}),A('D_17CUI_5P16','Prise (fictif)',1,3)];
  chk(M.lignesImprimees(Pv).map(l=>l.libelle).join('|')==='Extérieur|App (fictif)|Dégagement|PL (fictif)|Cuisine|Prise (fictif)','l’entrée et « Autres », vidés, ne s’impriment pas');
  /* une pièce découpée en zones : la pièce chapeaute sa zone */
  n=0;const Pz=[T('Cuisine',{piece:true}),T('Îlot central',{piece:true}),A('D_17CUI_5P16','Prise îlot (fictif)',1,2),T('Séjour',{piece:true}),A('D_23SEJ_5P16','Prise (fictif)',1,0)];
  chk(M.lignesImprimees(Pz).map(l=>l.libelle).join('|')==='Cuisine|Îlot central|Prise îlot (fictif)','« Cuisine » au-dessus de « Îlot central » reste imprimé, le séjour vide non');
  /* une pièce vidée suivie d'une rubrique saisie à la main : la pièce ne s'imprime pas */
  n=0;const Po=[T('Extérieur',{piece:true}),A('D_11EXT_2ASA','App (fictif)',1,1),T('Garage',{piece:true}),A('F_17GAR_1CVV','PL (fictif)',1,0),
    T('Options',{piece:true}),A('','Prise USB (fictif)',1,2)];
  chk(M.lignesImprimees(Po).map(l=>l.libelle).join('|')==='Extérieur|App (fictif)|Options|Prise USB (fictif)','le garage vide ne s’imprime pas au-dessus des options');
  /* un niveau au-dessus d'une pièce découpée en zones, ou d'une pièce non reconnue : il reste */
  n=0;const Pn2=[T('Rez-de-chaussée',{piece:true}),T('Cuisine',{piece:true}),T('Îlot central',{piece:true}),A('D_17CUI_5P16','Prise îlot (fictif)',1,2),
    T('Étage',{piece:true}),T('Suite parentale',{piece:true}),A('D_25CH1_5P16','Prise (fictif)',1,0),T('Chambre 2',{piece:true}),A('D_27CH2_5P16','Prise 2 (fictif)',1,1)];
  chk(M.lignesImprimees(Pn2).map(l=>l.libelle).join('|')==='Rez-de-chaussée|Cuisine|Îlot central|Prise îlot (fictif)|Étage|Chambre 2|Prise 2 (fictif)',
    'niveaux gardés ; la suite parentale vide disparaît, l’étage reste pour la chambre 2 : '+M.lignesImprimees(Pn2).map(l=>l.libelle).join(', '));

  /* le Word du marché : « CUISINE : », un seul en-tête de colonnes */
  const xml=M.quantitatifMarche({lotDetail:'151 ELECTRICITE (fictif)',lignes:I,ht:M.quantitatifNet(I,0)});
  const nbEntetes=(xml.match(/>Article</g)||[]).length;
  chk(/>CUISINE :</.test(xml)&&/>EXTÉRIEUR :</.test(xml)&&/>AUTRES :</.test(xml),'les pièces s’impriment en capitales, terminées par « : »');
  chk(!/>ENTRÉE :</.test(xml),'pas de pièce vide dans le marché');
  chk(nbEntetes===2,'l’en-tête des colonnes n’est pas répété sous chaque pièce (une fois en tête, une fois sous l’ancien intertitre : '+nbEntetes+')');
  const sansAncien=M.quantitatifMarche({lotDetail:'151 ELECTRICITE (fictif)',lignes:I.filter(l=>l.libelle!=='Ancien intertitre (fictif)'),ht:0});
  chk((sansAncien.match(/>Article</g)||[]).length===1,'pièces seules : un seul en-tête de colonnes');
  chk(M.titrePieceImprime('Cuisine :')==='CUISINE :'&&M.titrePieceImprime('salle d’eau')==='SALLE D’EAU :'&&M.titrePieceImprime('  ')==='',
    '« Cuisine : » ne prend pas deux fois les deux-points');

  /* le plan électrique relit ces pièces depuis le marché */
  const D=M.elecLireDQE(I.filter(l=>l.libelle!=='Ancien intertitre (fictif)'),{nom:'Marché fictif'});
  chk(D.pieces.map(p=>p.type).join('|')==='Extérieur|Dégagement|Cuisine|Salle de bains|Séjour|Chambre',
    'le DQE électrique lit les pièces posées : '+D.pieces.map(p=>p.type).join(', '));
  const vr=D.lignes.find(l=>l.article==='L_17VR');
  chk(vr&&vr.pieceCle==='','« Autres » : le volet roulant reste au logement, pas dans les chambres');
  /* « Chambres » (un seul code pour toutes) : réparti entre toutes les chambres du plan, à valider */
  const ch=D.pieces.find(p=>p.type==='Chambre');
  chk(ch.toutes===true&&M.elecTitreDQE('Chambres 1, 2 et 3').toutes===undefined&&M.elecTitreDQE('Chambre').toutes===undefined,
    '« Chambres » sans numéro : toutes les chambres ; « Chambres 1, 2 et 3 » et « Chambre » comme avant');
  const plan=[{id:'c1',type:'Chambre'},{id:'c2',type:'Chambre'},{id:'c3',type:'Chambre'},{id:'pC',type:'Cuisine'}];
  const aff=M.elecAffecterPieces(D,plan);
  chk(aff[ch.cle].join()==='c1,c2,c3','les prises des chambres vont aux trois chambres du plan');
  const base=M.elecBaseDepuisDQE(D,aff).lignes||M.elecBaseDepuisDQE(D,aff);
  const prisesCh=(Array.isArray(base)?base:[]).filter(l=>l.article==='D_25CH1_5P16');
  chk(prisesCh.length===3&&prisesCh.every(l=>/à valider/.test(l.repartition||'')),'9 prises réparties 3 / 3 / 3, répartition à valider');
  /* « CHAMBRES ENFANTS » puis « CHAMBRE PARENTALE » : la parentale garde la sienne */
  n=0;const De=M.elecLireDQE([T('CHAMBRES ENFANTS :'),A('D_25CH1_5P16','Prise (fictif)',52.5,6),T('CHAMBRE PARENTALE :'),A('D_27CH2_5P16','Prise (fictif)',52.5,5)],{nom:'Marché fictif'});
  const affE=M.elecAffecterPieces(De,plan);
  const [pe,pp]=De.pieces;
  chk(affE[pp.cle].length===1&&affE[pe.cle].length===2&&[...affE[pe.cle],...affE[pp.cle]].sort().join()==='c1,c2,c3',
    'les chambres des enfants prennent celles que la parentale ne réclame pas');
  /* un DQE lu avant la pose des intertitres : le plan électrique le dit « changé » */
  const avantPieces=M.elecLireDQE(M.lignesImprimees(BASE()),{nom:'Marché fictif'});
  chk(!M.elecMemeDQE(D,avantPieces)&&M.elecMemeDQE(D,M.elecLireDQE(I.filter(l=>l.libelle!=='Ancien intertitre (fictif)'),{nom:'Marché fictif'})),
    'intertitres posés après la lecture : le DQE est signalé changé ; relu, il est pareil');
}

/* ---------- 5. à l'écran : fiche prospect, poste ÉLECTRICITÉ ---------- */
{
  const art=(id,code,libelle,pu)=>({id,code,libelle,unite:'U',pu});
  const BORD={id:'b151',nom:'151 ELECTRICITE (fictif)',corps:'Électricité',articles:[
    art('a1','B_1TYPE_5CEI','Tableau et distribution (fictif)',1200),art('a2','D_11EXT_2ASA','Applique extérieure SA (fictif)',73.5),
    art('a3','D_13EXT_5P16','Prise extérieure étanche (fictif)',63),art('a4','D_13ENT_1CVV','Point lumineux entrée (fictif)',94.5),
    art('a5','D_15DG7_1CVV','Point lumineux dégagement (fictif)',94.5),art('a6','D_17CUI_5P16','Prise cuisine (fictif)',52.5),
    art('a7','D_19BA1_1CSA','Point lumineux salle de bains (fictif)',73.5),art('a8','D_23SEJ_5P16','Prise séjour (fictif)',52.5),
    art('a9','D_25CH1_5P16','Prise chambres (fictif)',52.5),art('a10','L_17VR','Alimentation volet roulant (fictif)',52.5)]};
  const DATA={...M.EMPTY,bordereaux:[BORD]};
  const P={id:'pA',nom:'Maison Fictive',client:'M. Fictif',statut:'demande',tva:20,margePct:10,visites:[],
    postes:[{id:'po1',corps:'Électricité',libelle:'ÉLECTRICITÉ',montant:'',retroPct:''}]};
  let L=P.postes, tr;
  const rendre=()=>React.createElement(M.PostesChiffrage,{data:DATA,save(){},p:{...P,postes:L},postes:L,
    onChange:v=>{L=v;TR.act(()=>{tr.update(rendre())})}});
  TR.act(()=>{tr=TR.create(rendre())});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const lignes=()=>L[0].quantitatif.lignes;
  const rangee=lib=>tr.root.findAll(n=>n.type==='tr'&&norm(texteInst(n)).includes(lib))[0];
  const plus=lib=>rangee(lib).findAll(n=>n.type==='button'&&n.props.title==='Modifier cette ligne')[0];
  const qte=lib=>tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Quantité — '+lib)[0];
  const champsTitre=()=>tr.root.findAll(n=>n.type==='input'&&n.props.placeholder==='Séjour, cuisine, chambre 1…');

  const sel=tr.root.findAll(n=>n.type==='select'&&n.findAll(c=>c.type==='option'&&c.props.value==='b151').length)[0];
  TR.act(()=>{sel.props.onChange({target:{value:'b151'}})});
  TR.act(()=>{btn(/^Chiffrer$/).props.onClick()});
  chk(lignes().length===10&&lignes().every(l=>M.ligneType(l)==='article'),'posé depuis le bordereau : rien n’est ajouté sans le demander');
  TR.act(()=>{qte('Prise cuisine (fictif)').props.onChange({target:{value:'7'}})});
  TR.act(()=>{qte('Prise séjour (fictif)').props.onChange({target:{value:'10'}})});
  TR.act(()=>{qte('Applique extérieure SA (fictif)').props.onChange({target:{value:'2'}})});
  const montant=L[0].montant;
  chk(/3 articles servis sur 10(?!\d)/.test(t()),'le compte ne parle que des articles');
  chk(/Les codes des articles nomment les pièces : Extérieur, Entrée, Dégagement, Cuisine, Salle de bains, Séjour, Chambres, Autres\./.test(t()),
    'la proposition nomme les pièces lues dans les codes');

  /* l'aperçu : nom corrigé, une case décochée */
  TR.act(()=>{btn(/^Ajouter les intertitres des pièces$/).props.onClick()});
  chk(/INTERTITRES DES PIÈCES — D'APRÈS LES CODES/.test(t())&&/Poser 8 intertitres/.test(t()),'l’aperçu s’ouvre, 8 intertitres prêts');
  chk(lignes().length===10,'rien n’est posé avant le clic');
  const champApercu=re=>tr.root.findAll(n=>n.type==='input'&&re.test(n.props['aria-label']||''))[0];
  TR.act(()=>{champApercu(/^Intertitre proposé — D_25CH1$/).props.onChange({target:{value:'Chambres 1, 2 et 3'}})});
  TR.act(()=>{champApercu(/^Garder l’intertitre — Autres$/).props.onChange({target:{checked:false}})});
  chk(/Poser 7 intertitres/.test(t()),'une case décochée : 7 intertitres');
  TR.act(()=>{btn(/^Poser 7 intertitres$/).props.onClick()});
  const T7=lignes().filter(l=>l.type==='titre');
  chk(T7.length===7&&T7.every(l=>l.piece===true),'7 intertitres de pièce posés');
  chk(T7.some(l=>l.libelle==='Chambres 1, 2 et 3')&&!T7.some(l=>l.libelle==='Autres'),'le nom corrigé est gardé, « Autres » n’est pas posé');
  chk(L[0].montant===montant&&lignes().filter(M.estArticle).length===10,'montant et articles inchangés ('+montant+' €)');
  chk(!/Les codes des articles nomment les pièces/.test(t()),'plus de proposition une fois posés');
  chk(/3 articles servis sur 10(?!\d)/.test(t()),'le compte ignore les intertitres');

  chk(L[0].quantitatif.piecesEcartees&&L[0].quantitatif.piecesEcartees.length===1,'« Autres » décoché : écarté avec le quantitatif, pour ne pas revenir');
  /* « servis seuls » : les pièces servies gardent leur intertitre */
  const caseServis=tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox')[0];
  TR.act(()=>{caseServis.props.onChange({target:{checked:true}})});
  const vus=champsTitre().map(n=>n.props.value);
  chk(vus.join('|')==='Extérieur|Cuisine|Séjour','en « servis seuls » : Extérieur, Cuisine, Séjour restent ('+vus.join(', ')+')');
  TR.act(()=>{caseServis.props.onChange({target:{checked:false}})});

  /* la liste des pièces sur le champ d'un intertitre */
  const liste=tr.root.findAll(n=>n.type==='datalist')[0];
  chk(liste&&champsTitre().every(c=>c.props.list===liste.props.id),'chaque intertitre propose la liste des pièces');
  chk(liste.findAll(n=>n.type==='option').map(o=>o.props.value).filter(v=>['Cuisine','Chambre 1','Salle d’eau','Autres'].includes(v)).length===4,
    'la liste propose cuisine, chambre 1, salle d’eau, autres…');

  /* « + Intertitre dessus » : au-dessus de la ligne, marqué pièce */
  TR.act(()=>{plus('Alimentation volet roulant (fictif)').props.onClick({stopPropagation(){}})});
  TR.act(()=>{btn(/^\+ Intertitre dessus$/).props.onClick()});
  const i=lignes().findIndex(l=>l.code==='L_17VR');
  chk(lignes()[i-1].type==='titre'&&lignes()[i-1].piece===true&&lignes()[i-1].libelle==='','« + Intertitre dessus » insère au-dessus de la ligne');
  chk(lignes()[i+1]===undefined||lignes()[i+1].type!=='titre','et plus dessous');
  /* « + Intertitre » en bas : marqué pièce lui aussi */
  TR.act(()=>{btn(/^\+ Intertitre$/).props.onClick()});
  chk(lignes()[lignes().length-1].type==='titre'&&lignes()[lignes().length-1].piece===true,'« + Intertitre » pose un intertitre de pièce');
  TR.act(()=>{tr.unmount()});
}

/* ---------- 5 bis. l'aperçu suit les lignes du moment ---------- */
{
  n=0;
  const L0=[A('D_13ENT_1CVV','PL entrée (fictif)',94.5,1),A('D_17CUI_5P16','Prise cuisine 1 (fictif)',52.5,2),A('D_17CUI_5P20','Prise cuisine 2 (fictif)',94.5,1),
    A('D_23SEJ_5P16','Prise séjour (fictif)',52.5,3)];
  let F={id:'po1',libelle:'ÉLECTRICITÉ',montant:M.quantitatifNet(L0,0),quantitatif:{bordereauId:'x',nom:'151 ELECTRICITE (fictif)',lignes:L0}}, tr;
  const Hote=()=>{const [x,setX]=React.useState(F);F=x;return React.createElement(M.Quantitatif,{data:M.EMPTY,f:x,setF:setX,save(){},champ:'montant'})};
  TR.act(()=>{tr=TR.create(React.createElement(Hote))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const plus=lib=>tr.root.findAll(n=>n.type==='tr'&&norm(texteInst(n)).includes(lib))[0].findAll(n=>n.type==='button'&&n.props.title==='Modifier cette ligne')[0];
  TR.act(()=>{btn(/^Saisir les quantités$/).props.onClick()});
  TR.act(()=>{btn(/^Ajouter les intertitres des pièces$/).props.onClick()});
  chk(/Poser 3 intertitres/.test(t()),'aperçu : Entrée, Cuisine, Séjour');
  /* pendant l'aperçu : la 1re prise cuisine est retirée */
  TR.act(()=>{plus('Prise cuisine 1 (fictif)').props.onClick({stopPropagation(){}})});
  TR.act(()=>{btn(/^Retirer la ligne$/).props.onClick()});
  chk(/Poser 3 intertitres/.test(t())&&/1 article — D_17CUI/.test(t()),'l’aperçu suit : la cuisine s’ancre sur la prise restante');
  /* pendant l'aperçu : un intertitre « Cuisine » saisi à la main au-dessus de la prise cuisine */
  TR.act(()=>{plus('Prise cuisine 2 (fictif)').props.onClick({stopPropagation(){}})});
  TR.act(()=>{btn(/^\+ Intertitre dessus$/).props.onClick()});
  const champ=tr.root.findAll(n=>n.type==='input'&&n.props.placeholder==='Séjour, cuisine, chambre 1…'&&n.props.value==='')[0];
  TR.act(()=>{champ.props.onChange({target:{value:'Cuisine'}})});
  chk(/Poser 2 intertitres/.test(t()),'l’aperçu suit : la cuisine a déjà son intertitre, 2 à poser');
  TR.act(()=>{btn(/^Poser 2 intertitres$/).props.onClick()});
  const titres=F.quantitatif.lignes.filter(l=>l.type==='titre').map(l=>l.libelle);
  chk(titres.join('|')==='Entrée|Cuisine|Séjour','une seule fois chaque pièce : '+titres.join(', '));
  const lib=F.quantitatif.lignes.map(l=>l.libelle);
  chk(lib.indexOf('Cuisine')===lib.indexOf('Prise cuisine 2 (fictif)')-1&&lib.indexOf('Entrée')===0,'chaque intertitre au-dessus de sa pièce');
  TR.act(()=>{tr.unmount()});
}

/* ---------- 5 ter. refus gardé par pièce ; aperçu refermé ; « servis seuls » après Retirer ---------- */
{
  n=0;
  const L0=[A('D_11EXT_2ASA','App inutile (fictif)',73.5,''),A('D_13EXT_5P16','Prise ext (fictif)',63,1),A('D_17CUI_5P16','Prise cuisine (fictif)',52.5,2),
    A('D_23SEJ_5P16','Prise séjour (fictif)',52.5,3)];
  const BORD={id:'b2',nom:'152 AUTRE (fictif)',corps:'Électricité',articles:[{id:'z1',code:'X_1',libelle:'Article (fictif)',unite:'U',pu:10}]};
  let F={id:'po1',libelle:'ÉLECTRICITÉ',montant:M.quantitatifNet(L0,0),quantitatif:{bordereauId:'x',nom:'151 ELECTRICITE (fictif)',lignes:L0}}, tr;
  const Hote=()=>{const [x,setX]=React.useState(F);F=x;return React.createElement(M.Quantitatif,{data:{...M.EMPTY,bordereaux:[BORD]},f:x,setF:setX,save(){},champ:'montant'})};
  TR.act(()=>{tr=TR.create(React.createElement(Hote))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  const plus=lib=>tr.root.findAll(n=>n.type==='tr'&&norm(texteInst(n)).includes(lib))[0].findAll(n=>n.type==='button'&&n.props.title==='Modifier cette ligne')[0];
  TR.act(()=>{btn(/^Non merci$/).props.onClick()});
  chk((F.quantitatif.piecesEcartees||[]).sort().join()==='CUI,EXT,SEJ','refus gardé par pièce (EXT, CUI, SEJ)');
  TR.act(()=>{btn(/^Saisir les quantités$/).props.onClick()});
  TR.act(()=>{plus('App inutile (fictif)').props.onClick({stopPropagation(){}})});
  TR.act(()=>{btn(/^Retirer la ligne$/).props.onClick()});
  chk(!/nomment les pièces/.test(t()),'une ligne retirée ne défait pas le refus');
  TR.act(()=>{btn(/^Reproposer les intertitres de pièce écartés \(3\)$/).props.onClick()});
  /* l'aperçu ouvert, les pièces titrées à la main : il se referme, et ne revient pas seul */
  TR.act(()=>{btn(/^Ajouter les intertitres des pièces$/).props.onClick()});
  for(const lib of ['Prise ext (fictif)','Prise cuisine (fictif)','Prise séjour (fictif)']){
    TR.act(()=>{plus(lib).props.onClick({stopPropagation(){}})});
    TR.act(()=>{btn(/^\+ Intertitre dessus$/).props.onClick()});
    const champ=tr.root.findAll(n=>n.type==='input'&&n.props.placeholder==='Séjour, cuisine, chambre 1…'&&n.props.value==='')[0];
    TR.act(()=>{champ.props.onChange({target:{value:lib.split(' ')[1]==='ext'?'Extérieur':lib.split(' ')[1]==='cuisine'?'Cuisine':'Séjour'}})});
  }
  chk(!/INTERTITRES DES PIÈCES — D'APRÈS LES CODES/.test(t())&&!/nomment les pièces/.test(t()),'tout est titré à la main : aperçu refermé');
  const xSej=tr.root.findAll(n=>n.type==='input'&&n.props.value==='Séjour')[0];
  const ligneSej=tr.root.findAll(n=>n.type==='tr'&&n.findAll(c=>c===xSej).length)[0];
  TR.act(()=>{ligneSej.findAll(n=>n.type==='button'&&norm(texteInst(n))==='✕')[0].props.onClick()});
  chk(/Les codes des articles nomment les pièces : Séjour\./.test(t())&&!/INTERTITRES DES PIÈCES — D'APRÈS LES CODES/.test(t()),
    'intertitre du séjour retiré : le bandeau revient, pas l’ancien aperçu');
  /* « servis seuls » coché, puis Retirer et Chiffrer un autre bordereau : les lignes se voient */
  const caseServis=tr.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox')[0];
  TR.act(()=>{caseServis.props.onChange({target:{checked:true}})});
  TR.act(()=>{btn(/^Retirer$/).props.onClick()});
  const sel=tr.root.findAll(n=>n.type==='select')[0];
  TR.act(()=>{sel.props.onChange({target:{value:'b2'}})});
  TR.act(()=>{btn(/^Chiffrer$/).props.onClick()});
  chk(tr.root.findAll(n=>n.type==='input'&&n.props['aria-label']==='Quantité — Article (fictif)').length===1,'après Retirer, le nouveau quantitatif montre ses lignes');
  TR.act(()=>{tr.unmount()});
}

/* ---------- 6. « Non merci » : la proposition se retire ---------- */
{
  n=0;
  const Q={bordereauId:'x',nom:'151 ELECTRICITE (fictif)',lignes:[A('D_11EXT_2ASA','Applique (fictif)',73.5,1),A('D_17CUI_5P16','Prise (fictif)',52.5,2)]};
  let F={id:'po1',libelle:'ÉLECTRICITÉ',montant:M.quantitatifNet(Q.lignes,0),quantitatif:Q}, tr;
  const Hote=()=>{const [x,setX]=React.useState(F);F=x;return React.createElement(M.Quantitatif,{data:M.EMPTY,f:x,setF:setX,save(){},champ:'montant'})};
  TR.act(()=>{tr=TR.create(React.createElement(Hote))});
  const t=()=>norm(texteInst(tr.root));
  const btn=re=>tr.root.findAll(n=>n.type==='button').find(n=>re.test(norm(texteInst(n))));
  chk(/Les codes des articles nomment les pièces : Extérieur, Cuisine\./.test(t()),'quantitatif enregistré, replié : la proposition se voit');
  TR.act(()=>{btn(/^Non merci$/).props.onClick()});
  chk(!/nomment les pièces/.test(t())&&F.quantitatif.lignes.length===2,'« Non merci » : la proposition se retire, rien n’est ajouté');
  chk((F.quantitatif.piecesEcartees||[]).length===2,'le refus est gardé avec le quantitatif');
  TR.act(()=>{tr.unmount()});
  TR.act(()=>{tr=TR.create(React.createElement(Hote))});
  chk(!/nomment les pièces/.test(t()),'rouvert : la proposition ne revient pas');
  TR.act(()=>{btn(/^Saisir les quantités$/).props.onClick()});
  TR.act(()=>{btn(/^Reproposer les intertitres de pièce écartés \(2\)$/).props.onClick()});
  chk(/Les codes des articles nomment les pièces : Extérieur, Cuisine\./.test(t())&&!F.quantitatif.piecesEcartees,'« Reproposer… » : la proposition revient');
  TR.act(()=>{tr.unmount()});
  /* rouvert plus tard : les pièces posées, seul « Autres » reste — rien n'est reproposé */
  const L=BASE(), r=M.titresPiecesProposes(L);
  F={id:'po1',libelle:'ÉLECTRICITÉ',montant:M.quantitatifNet(L,0),
    quantitatif:{bordereauId:'x',nom:'151 ELECTRICITE (fictif)',lignes:M.poserTitresPieces(L,r.ajouts.filter(a=>a.libelle!=='Autres'))}};
  TR.act(()=>{tr=TR.create(React.createElement(Hote))});
  chk(!/nomment les pièces/.test(t()),'seul « Autres » à poser : rien n’est reproposé');
  TR.act(()=>{tr.unmount()});
}

fin();
