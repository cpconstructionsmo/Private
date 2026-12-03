/* Relevé de visite — le dossier client (releve/dossier.js) : ce qu'il
   contient, ce qu'il ne contient jamais (notes de visite, marge), les
   options. Visite et prix FICTIFS. */
const {verif}=require('./harness');
const {chk,fin}=verif();
(async()=>{
  const M=await import('../releve/modele.js'), B=await import('../releve/budget.js'), D=await import('../releve/dossier.js');
  let v=M.nouvelleVisite();
  const poser=(k,x)=>{v=M.modifier(v,k,x)};
  poser('client.civilite','Mme');poser('client.nom','FICTIF');poser('client.prenom','Anne');poser('client.telephone','06 00 00 00 00');
  poser('client.adresse','1 rue Imaginaire');poser('client.codePostal','61000');poser('client.ville','Alençon');
  poser('client.nbAcheteurs',2);poser('acheteur2.civilite','M.');poser('acheteur2.nom','FICTIF');poser('acheteur2.prenom','Paul');
  poser('acheteur2.domicileIdem',false);poser('acheteur2.domicile','5 place Fictive 72000 Le Mans');
  poser('bien.usage','Locatif');poser('projet.categories',['Rénovation partielle']);poser('projet.types',['Cuisine','Autre']);poser('projet.typeAutre','Véranda');
  poser('projet.situation','Cuisine des années 80.');poser('projet.souhaits','Cuisine ouverte.');poser('projet.enveloppe',30000);
  poser('notes','Client pressé, négocier la marge.');
  v=M.ajouterPiece(v,'Cuisine',undefined,'pc');v=M.majElement(v,'pieces','pc',{note:'Garder le carrelage.'});
  v=M.ajouterPhoto(v,{id:'ph1',pieceId:'pc',role:'piece',legende:'Plan de travail abîmé'});
  v=M.majElement(M.ajouterPhoto(v,{id:'im1',pieceId:'pc',role:'imagine',legende:'blanc et bois'}),'photos','im1',{source:'ph1',consigne:'blanc et bois'});
  v=M.ajouterPhoto(v,{id:'g',role:'garde'});poser('photoGarde','g');
  v=M.ajouterPiece(v,'Vide',undefined,'pv');
  poser('plan',{releve:{},resume:{pieces:1,surface:12.5,detail:[{id:'p1',nom:'Cuisine',sol:12.5,hauteur:2.5,etage:0}]}});
  poser('budget',{ouvrages:[{id:'o1',ouvrageId:'cuisine',surface:null,niveau:'standard'}],lignes:[],ajust:{}});

  /* un travail chiffré pour une pièce porte le nom de la pièce dans l'estimation du dossier */
  { const vp=M.modifier(v,'budget',{ouvrages:[{id:'o9',ouvrageId:'cuisine',piece:'p1',surface:null,niveau:'standard'}],lignes:[],ajust:{}});
    const e=D.dossierClient(vp,{table:B.OUVRAGES}).estimation;
    chk(e&&e.lignes.length===1&&e.lignes[0].libelle==='Cuisine — Cuisine'&&/12,5 m²/.test(e.lignes[0].quantite),'estimation du dossier : « Cuisine — <pièce> », surface de la pièce'); }
  /* la page « Le terrain » : l'adresse du terrain saisie l'emporte, même si la case « même adresse » n'a jamais été touchée */
  { const terr=(nature,extra)=>{let w=M.modifier(M.nouvelleVisite(),'projet.nature',nature);
      [['client.adresse','1 rue Imaginaire'],['client.codePostal','61000'],['client.ville','Alençon'],['terrain.surface',812],...extra].forEach(([k,x])=>{w=M.modifier(w,k,x)});
      return D.dossierClient(w,{table:B.OUVRAGES}).terrain};
    chk(terr('construction',[['terrain.adresse','12 rue du Terrain'],['terrain.codePostal','53100'],['terrain.ville','Mayenne']]).adresse==='12 rue du Terrain, 53100 Mayenne','construction, case jamais touchée : l’adresse du terrain saisie (pas celle du client)');
    chk(terr('construction',[]).adresse==='1 rue Imaginaire, 61000 Alençon','construction sans adresse de terrain saisie : celle du client (rien de vide)');
    chk(terr('construction',[['terrain.adresseIdem',true],['terrain.adresse','12 rue du Terrain']]).adresse==='1 rue Imaginaire, 61000 Alençon','« même adresse » cochée : celle du client, même si une autre est tapée');
    chk(terr('agrandissement',[['terrain.adresse','12 rue du Terrain']]).adresse==='1 rue Imaginaire, 61000 Alençon','agrandissement : « même adresse » est cochée d’office (celle du client)');
    chk(terr('agrandissement',[['terrain.adresseIdem',false],['terrain.adresse','12 rue du Terrain'],['terrain.ville','Mayenne']]).adresse==='12 rue du Terrain, Mayenne','agrandissement, case décochée : l’adresse du terrain'); }
  const d=D.dossierClient(v,{table:B.OUVRAGES});
  const tout=JSON.stringify(d);
  chk(d.client==='Mme Anne FICTIF'&&d.adresse==='1 rue Imaginaire, 61000 Alençon'&&d.garde&&d.garde.id==='g','page de garde : client, adresse des travaux, photo de garde');
  chk(d.personnes.length===2&&d.personnes[1].nom==='M. Paul FICTIF'&&/Le Mans/.test(d.personnes[1].detail),'les deux acheteurs, avec le domicile du second');
  chk(d.bien.usage==='Locatif'&&d.bien.surface===12.5&&d.projet.types.join()==='Cuisine,Véranda'&&d.projet.situation&&d.projet.souhaits,'le bien et le projet (« Autre » remplacé par sa précision)');
  chk(!/négocier|pressé/.test(tout)&&!/marge/i.test(tout),'jamais les notes de visite ni la marge');
  chk(d.pieces.length===1&&d.pieces[0].note===''&&d.pieces[0].photos.length===1&&d.pieces[0].photos[0].legende==='Plan de travail abîmé','pièces avec photos et légendes ; une pièce sans photo n’apparaît pas ; notes des pièces non cochées : absentes');
  chk(d.pieces[0].photos[0].imagines.length===1&&d.pieces[0].photos[0].imagines[0].consigne==='blanc et bois','l’image imaginée accompagne sa photo d’origine');
  chk(d.plan.length===1&&d.plan[0].surface===12.5,'le relevé : pièces et surfaces');
  chk(d.estimation&&d.estimation.lignes.length===1&&d.estimation.lignes[0].quantite==='12,5 m²'&&d.estimation.total.min===Math.round(765*12.5/100)*100,'l’estimation : cuisine 12,5 m² standard, à la centaine');
  chk(d.projet.enveloppe===null,'le budget envisagé par le client n’y est que si on le coche');

  const d2=D.dossierClient(v,{table:B.OUVRAGES,estimation:false,imagines:false,notesPieces:true,enveloppe:true});
  chk(d2.estimation===null&&d2.pieces[0].photos[0].imagines.length===0&&d2.pieces[0].note==='Garder le carrelage.'&&d2.projet.enveloppe===30000,'options : sans estimation, sans images imaginées, avec notes des pièces et budget envisagé');

  /* la vue 3D du plan : dans le dossier d'office, retirée si l'option est décochée */
  let v3=M.modifier(M.ajouterPhoto(v,{id:'v3',role:'dessin3d'}),'plan3dImage',{id:'v3',empreinte:'x'});
  chk(D.dossierClient(v3,{table:B.OUVRAGES}).vue3d.id==='v3'&&D.dossierClient(v3,{table:B.OUVRAGES,vue3d:false}).vue3d===null&&D.dossierClient(v,{table:B.OUVRAGES}).vue3d===null,'vue 3D : dans le dossier d’office, retirée si décochée, absente sans image');
  let vr=M.modifier(M.ajouterPhoto(v,{id:'pr',role:'planRendu'}),'planRendu',{id:'pr'});
  chk(D.dossierClient(vr,{table:B.OUVRAGES}).planRendu.id==='pr'&&D.dossierClient(vr,{table:B.OUVRAGES,planRendu:false}).planRendu===null&&D.OPTIONS_DEFAUT.planRendu===true,'plan en couleur (IA) : dans le dossier d’office, retiré si décoché');
  chk(D.OPTIONS_DEFAUT.vue3d===true&&D.OPTIONS_DEFAUT.planAnnote===false,'options par défaut : vue 3D cochée, plan annoté décoché (comme avant)');
  /* une société */
  let s=M.nouvelleVisite();s=M.modifier(s,'client.type','societe');s=M.modifier(s,'societe.raisonSociale','FICTIVE IMMO');s=M.modifier(s,'societe.forme','SCI');s=M.modifier(s,'client.nom','GÉRANT');
  const ds=D.dossierClient(s,{table:B.OUVRAGES});
  chk(ds.client==='SCI FICTIVE IMMO'&&ds.personnes[0].role==='Société'&&ds.personnes[1].nom==='GÉRANT','société : raison sociale et représentant');
  chk(ds.estimation===null&&ds.pieces.length===0&&ds.plan.length===0,'visite presque vide : pas de section vide, pas d’erreur');
  fin();
})();
