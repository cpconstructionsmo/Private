/* Lance tous les tests t_*.js (un processus chacun : le chargeur garde le
   code de l'application en mémoire) et fait le compte. Avec --navigateur,
   lance aussi les vérifications dans Chromium (*_navigateur.js). */
const {spawnSync}=require('child_process');const fs=require('fs');const path=require('path');

/* Les fichiers à lancer, d'après les options :
   --navigateur : aussi les parcours dans Chromium ;
   --releve : seulement les tests du relevé de visite (t_releve_*.js et releve_*_navigateur.js), pour une pull request qui ne touche que releve/ ;
   --groupe=k/n : seulement le k-ième de n groupes. La CI lance les n groupes en même temps, chacun sur sa machine : une
   demi-heure de tests passe à une dizaine de minutes. Chaque sorte de test (tests unitaires, parcours du relevé, autres
   parcours dans Chromium, de durées très différentes) est distribuée à tour de rôle entre les groupes, qui durent ainsi à peu
   près autant ; les n groupes réunis redonnent exactement la liste entière, sans doublon (t_lancer_groupes.js le vérifie). */
function selection(argv,liste){
  const avecNavigateur=argv.includes('--navigateur'), seulReleve=argv.includes('--releve');
  const opt=argv.find(a=>/^--groupe/.test(a));
  const m=opt&&/^--groupe=(\d+)\/(\d+)$/.exec(opt);
  if(opt&&!(m&&+m[2]>=1&&+m[1]>=1&&+m[1]<=+m[2]))throw new Error('option '+opt+' : --groupe=k/n attendu, avec 1 ≤ k ≤ n');
  const k=m?+m[1]:1, n=m?+m[2]:1;
  const tous=liste.filter(f=>(/^t_.*\.js$/.test(f)||(avecNavigateur&&/_navigateur\.js$/.test(f)))&&(!seulReleve||/^(t_)?releve/.test(f))).sort();
  if(n===1)return tous;
  const sortes=[f=>!/_navigateur\.js$/.test(f),f=>/^releve.*_navigateur\.js$/.test(f),f=>/_navigateur\.js$/.test(f)&&!/^releve/.test(f)];
  /* le tour de rôle reprend où la sorte précédente s'est arrêtée : le groupe 1 ne prend pas chaque fois le fichier en trop */
  let decalage=0;const choisis=[];
  sortes.forEach(sorte=>{const L=tous.filter(sorte);L.forEach((f,i)=>{if((i+decalage)%n===k-1)choisis.push(f)});decalage=(decalage+L.length)%n});
  return choisis;
}

if(require.main===module){
  let fichiers;
  try{fichiers=selection(process.argv.slice(2),fs.readdirSync(__dirname))}
  catch(e){console.error(e.message);process.exit(2)}
  const groupe=process.argv.find(a=>/^--groupe=/.test(a));
  if(groupe)console.log('Groupe '+groupe.replace('--groupe=','')+' : '+fichiers.length+' fichiers\n');
  let ko=[];const debut=Date.now();
  for(const f of fichiers){
    const t0=Date.now();
    const r=spawnSync(process.execPath,[path.join(__dirname,f)],{cwd:__dirname,encoding:'utf8',maxBuffer:1e8,timeout:300000});
    const sortie=(r.stdout||'')+(r.stderr||'');
    const bon=r.status===0&&/Tout est bon\./.test(sortie);
    /* la durée de chacun : de quoi rééquilibrer les groupes si l'un traîne */
    console.log((bon?'OK  ':'KO  ')+f+'  ('+Math.round((Date.now()-t0)/1000)+' s)');
    if(!bon){ko.push(f);console.log(sortie.split('\n').filter(l=>/^KO|Error|echec/.test(l)).slice(0,8).map(l=>'      '+l).join('\n'))}
  }
  console.log('\n'+(fichiers.length-ko.length)+' / '+fichiers.length+' fichiers de test réussis'+(ko.length?' — échecs : '+ko.join(', '):'')
    +' — '+Math.round((Date.now()-debut)/60000)+' min');
  process.exitCode=ko.length?1:0;
}
module.exports={selection};
