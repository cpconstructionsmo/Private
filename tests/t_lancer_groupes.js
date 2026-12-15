/* La CI lance les tests du CRM en 4 groupes, en même temps (lancer.js
   --groupe=k/4) : réunis, les groupes doivent redonner exactement la liste
   entière, sans doublon ni oubli, aussi pour le relevé seul ; sans
   --groupe, rien ne change. Les groupes ont une taille voisine pour chaque
   sorte de test. */
const fs=require('fs');const {selection}=require('./lancer');
const {verif}=require('./harness');
const {chk,fin}=verif();
const liste=fs.readdirSync(__dirname);
const memes=(a,b)=>a.length===b.length&&[...a].sort().every((x,i)=>x===[...b].sort()[i]);

for(const base of [['--navigateur'],[],['--navigateur','--releve']]){
  const entiere=selection(base,liste);
  for(const n of [2,3,4]){
    const G=[];for(let k=1;k<=n;k++)G.push(selection([...base,'--groupe='+k+'/'+n],liste));
    const reunis=[].concat(...G);
    chk(memes(reunis,entiere)&&new Set(reunis).size===reunis.length,
      (base.join(' ')||'(unitaires)')+' en '+n+' groupes : '+entiere.length+' fichiers, chacun une fois ('+G.map(g=>g.length).join(' + ')+')');
    const nav=G.map(g=>g.filter(f=>/_navigateur\.js$/.test(f)).length), uni=G.map(g=>g.filter(f=>!/_navigateur\.js$/.test(f)).length);
    chk(Math.max(...nav)-Math.min(...nav)<=1&&Math.max(...uni)-Math.min(...uni)<=1,'les groupes ont presque autant de parcours Chromium ('+nav.join(', ')+') et de tests unitaires ('+uni.join(', ')+')');
  }
}
chk(memes(selection(['--navigateur','--groupe=1/1'],liste),selection(['--navigateur'],liste)),'--groupe=1/1 : la liste entière');
chk(selection(['--navigateur'],liste).some(f=>/_navigateur\.js$/.test(f))&&!selection([],liste).some(f=>/_navigateur\.js$/.test(f))&&selection([],liste).includes('t_lancer_groupes.js'),
  'sans --navigateur, pas de parcours Chromium ; ce test est dans la liste');
let erreur='';try{selection(['--groupe=5/4'],liste)}catch(e){erreur=e.message}
chk(/--groupe=k\/n attendu/.test(erreur),'un groupe hors limites est refusé, pas ignoré');
erreur='';try{selection(['--groupe'],liste)}catch(e){erreur=e.message}
chk(!!erreur,'--groupe sans valeur est refusé');
fin();
