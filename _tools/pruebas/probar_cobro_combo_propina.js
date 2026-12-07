// DEPLOY: corre sola
/* COBRO COMBINADO CON PROPINA EN EFECTIVO (7/12/2026, v1528). Caride pagó Home #2692 + #2693 con UNA transferencia de
   98.166 (54.000 + 44.166) y dio $3.000 de propina en mano. `_rutMixtoEfTr` comparaba la transferencia de TODO el combo
   contra el total de UN pedido (98.166 > 44.166) y la propina salía «Transferencia»: Galicia quedó con $3.000 de más.
   Ahora compara lo que queda de transferencia para ese pedido (`pool`). Saca la función de ruta.html y la corre en node.
     node _tools/pruebas/probar_cobro_combo_propina.js [ruta.html]                                             */
'use strict';
const fs = require('fs'), path = require('path');
const archivo = process.argv[2] || path.join(__dirname, '../../ruta.html');
const src = fs.readFileSync(archivo, 'utf8').replace(/\r\n/g, '\n');
const m = src.match(/function _rutMixtoEfTr\([\s\S]*?\n}\n/);
if (!m) { console.error('no encontré _rutMixtoEfTr en ' + archivo); process.exit(1); }
const _rutMixtoEfTr = new Function(m[0] + '; return _rutMixtoEfTr;')();
const casos = [
  ['combo, pedido chico (#2693): la propina en mano va a Efectivo', _rutMixtoEfTr(44166, 3000, 98166, 44166), { ef: 0, tr: 44166, propMet: 'Efectivo' }],
  ['combo, pedido grande (#2692): sin propina, todo por transferencia', _rutMixtoEfTr(54000, 3000, 98166, 98166), { ef: 0, tr: 54000, propMet: 'Transferencia' }],
  ['suelto: 80.000 en mano + 5.100 transferidos por 85.090', _rutMixtoEfTr(85090, 80000, 5100), { ef: 79990, tr: 5100, propMet: 'Efectivo' }],
  ['suelto: transfirió de más (50.000 por 49.000, 1.000 en mano)', _rutMixtoEfTr(49000, 1000, 50000), { ef: 0, tr: 49000, propMet: 'Transferencia' }],
  ['sin efectivo', _rutMixtoEfTr(30000, 0, 31000), { ef: 0, tr: 30000, propMet: 'Transferencia' }],
];
let mal = 0;
casos.forEach(([n, v, e]) => { const ok = v.ef === e.ef && v.tr === e.tr && v.propMet === e.propMet; if (!ok) mal++; console.log((ok ? 'ok  ' : 'MAL ') + n + ' → ' + JSON.stringify(v)); });
console.log(mal ? mal + ' MAL' : casos.length + ' de ' + casos.length + ' bien');
process.exit(mal ? 1 : 0);
