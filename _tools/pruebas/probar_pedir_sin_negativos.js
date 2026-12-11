/* PEDIR nunca muestra un stock negativo (11/12/2026): un disponible bajo 0 son bolsas comprometidas de más, no un
   negativo del freezer. Uso: node _tools/pruebas/probar_pedir_sin_negativos.js [busqueda.html]. Falla con la v1598. */
const fs=require('fs'); const src=fs.readFileSync(process.argv[2] || require('path').join(__dirname, '..', '..', 'busqueda.html'),'utf8');
const grab=(n)=>{const i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',i);for(let k=j;;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(i,k+1);}};
eval(grab('_abaCant')); eval(grab('_abaPorqueTxt'));
const casos=[{s:-1,cam:12,dem:3,idl:6},{s:-3,cam:0,dem:2},{s:-5,cam:2},{s:4,cam:12,idl:6}];
let mal=0; casos.forEach(c=>{const t=_abaPorqueTxt(c); const neg=/-\d|−\d/.test(t); if(neg)mal++; console.log((neg?'MAL ':'ok  ')+t);});
console.log(mal?mal+' MAL':'0 MAL'); process.exit(mal?1:0);
