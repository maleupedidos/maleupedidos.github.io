/* Las condiciones del proveedor que hace cumplir la PANTALLA (1129, 9/12/2026; flujo «Compras · Negocio»).
   La parte de la base la prueba estancias/scripts/diagnostico/probar_condiciones_proveedor.py.
     node _tools/pruebas/probar_condiciones_proveedor.js
   Saca las funciones de busqueda.html y bq_motor.js (las mismas que corren en el ERP) y las corre con casos armados.
   Cada regla en las dos direcciones. Sale con código 1 si una se rompió. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.join(__dirname, '..', '..');
const BUS = fs.readFileSync(path.join(RAIZ, 'busqueda.html'), 'utf8');
const MOT = fs.readFileSync(path.join(RAIZ, 'bq_motor.js'), 'utf8');

/* El texto de `function nombre(...) {...}` con las llaves balanceadas (salteando strings y comentarios). */
function sacar(src, nombre) {
  const i = src.indexOf('function ' + nombre + '(');
  if (i < 0) throw new Error('no está la función ' + nombre);
  let j = src.indexOf('{', i), n = 0, q = null;
  for (let k = j; k < src.length; k++) {
    const c = src[k], d = src[k + 1];
    if (q) { if (c === '\\') { k++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && d === '*') { k = src.indexOf('*/', k + 2) + 1; continue; }
    if (c === '/' && d === '/') { k = src.indexOf('\n', k); continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') n++;
    else if (c === '}') { n--; if (n === 0) return src.slice(i, k + 1); }
  }
  throw new Error('llaves sin cerrar en ' + nombre);
}

let mal = 0, total = 0;
function ok(nombre, cond, detalle) { total++; if (!cond) mal++; console.log((cond ? 'OK  ' : 'MAL ') + nombre + (detalle && !cond ? ' → ' + detalle : '')); }

/* ── La pantalla de Abastecimiento ─────────────────────────────────────────────────────────────────────────────────── */
const ctx = { catalogo: { proveedores: [], productos: {} }, _abaCla: {}, Number, String, Math, Date, isFinite, Object };
vm.createContext(ctx);
vm.runInContext([
  'function _abaClaDe(n) { return _abaCla[String(n || "").trim().toLowerCase()] || null; }',
  'var _npProvDeA = null;',
  sacar(BUS, '_abaTramoAviso'), sacar(BUS, '_abaDeudaVieja'), sacar(BUS, '_npCajaDe'),
].join('\n'), ctx);

// T1 · Tramo por volumen (Cuverry: con 25 o más por mes, $22.400; con menos, $23.072).
const cuv = { n: 'Cuverry', tramoMinimo: 25, tramoPrecio: 22400, tramoPrecioMenos: 23072 };
let a = ctx._abaTramoAviso(Object.assign({}, cuv, { mesUnidades: 18 }));
ok('T1 con 18 de 25 avisa (faltan 7, rige $23.072)', a && a.falta === 7 && a.menos === 23072 && a.precio === 22400, JSON.stringify(a));
ok('T1 con 25 no avisa', ctx._abaTramoAviso(Object.assign({}, cuv, { mesUnidades: 25 })) === null);
ok('T1 con 0 en el mes avisa', (ctx._abaTramoAviso(Object.assign({}, cuv, { mesUnidades: 0 })) || {}).falta === 25);
ok('T1 sin tramo no avisa', ctx._abaTramoAviso({ n: 'Sevuchitas', mesUnidades: 3 }) === null);

// T2 · Plazo de pago (k10: hasta 7 días después de recibir). La semana con deuda y su recepción más vieja.
const hoy = '2026-12-09';
const deuda = (frec, pendiente) => ({ n: 'Sevuchitas', semanas: [{ sem: '49', pendiente: pendiente, items: [{ frec: frec }, { frec: '2026-12-08' }] }] });
let v = ctx._abaDeudaVieja(deuda('2026-11-30', 100000), 7, hoy);
ok('T2 recibido hace 9 días y sin pagar: avisa', v && v.dias === 9 && v.monto === 100000 && v.desde === '2026-11-30', JSON.stringify(v));
ok('T2 recibido hace 7 días: todavía en plazo', ctx._abaDeudaVieja(deuda('2026-12-02', 100000), 7, hoy) === null);
ok('T2 recibido hace 9 días pero pagado: no avisa', ctx._abaDeudaVieja(deuda('2026-11-30', 0), 7, hoy) === null);
ok('T2 el plazo sale del dato (con 10 días, 9 no es tarde)', ctx._abaDeudaVieja(deuda('2026-11-30', 100000), 10, hoy) === null);
ok('T2 sin dato de plazo, 7', (ctx._abaDeudaVieja(deuda('2026-11-30', 100000), null, hoy) || {}).plazo === 7);
ok('T2 la consignación tiene su propio vencimiento: no entra', ctx._abaDeudaVieja(Object.assign(deuda('2026-11-01', 100000), { consig: { debe: 1 } }), 7, hoy) === null);

// T3 · Unidad mínima: la caja del producto, o la del proveedor si el producto no tiene.
ctx.catalogo.proveedores = ['Claudia Benedetti', 'Sevuchitas'];
ctx.catalogo.productos = { 'Claudia Benedetti': [{ a: 'F', caja: 24 }, { a: 'FX', caja: 0 }], 'Sevuchitas': [{ a: 'PPM', caja: 0 }] };
ctx._abaCla = { 'claudia benedetti': { n: 'Claudia Benedetti', unidadMinima: 24 }, 'sevuchitas': { n: 'Sevuchitas' } };
ok('T3 la del producto', ctx._npCajaDe({ a: 'F', caja: 24 }) === 24);
ok('T3 sin caja propia, la del proveedor', ctx._npCajaDe({ a: 'FX', caja: 0 }) === 24);
ok('T3 proveedor sin unidad mínima: sin caja', ctx._npCajaDe({ a: 'PPM', caja: 0 }) === 0);
ctx._abaCla['claudia benedetti'].unidadMinima = null; ctx._npProvDeA = null;
ok('T3 sacando el dato, deja de redondear', ctx._npCajaDe({ a: 'FX', caja: 0 }) === 0);

/* ── El motor de Pagos: Estilo Oliva en consignación (962, por CAJA ABIERTA) ───────────────────────────────────────── */
const mctx = { _CONSIG: ['Estilo Oliva'], _CONSIGV: {}, Number, String, Math, Date, Object, isNaN };
vm.createContext(mctx);
vm.runInContext([
  'function _consigDatos_() { return _CONSIG || []; }', 'function _consigVence_() { return _CONSIGV || {}; }',
  'var _ST = {}; var SS = { getSheetByName: function (n) { if (n !== "Productos") return null; var f = Object.keys(_ST).map(function (a) { return ["", "", a, "", "", _ST[a], "", ""]; });',
  '  return { getLastRow: function () { return f.length + 1; }, getRange: function () { return { getValues: function () { return f; } }; } }; } };',
  sacar(MOT, '_consigIso_'), sacar(MOT, '_consigMasMes_'), sacar(MOT, '_consigAplicar_'),
].join('\n'), mctx);
// Recibidas el 13/11: 2 cajas de Coupage 1 L ($142.200) y 2 de Arbequina ($98.165 c/u). Se debe lo que se abrió.
const recibido = () => ({ 'Estilo Oliva': { total: 338530 + 142200, semanas: { '46': 338530 + 142200 }, rows: [
  { r: 1, abbr: 'AdO1LCou', prod: 'Coupage 1 L', q: 1, costoU: 142200, costo: 142200, oc: 'OC-1', frec: '2026-11-13', sem: '46' },
  { r: 2, abbr: 'AdO1LCou', prod: 'Coupage 1 L', q: 1, costoU: 142200, costo: 142200, oc: 'OC-2', frec: '2026-11-13', sem: '46' },
  { r: 3, abbr: 'AdO1LAr', prod: 'Arbequina 1 L', q: 1, costoU: 98165, costo: 98165, oc: 'OC-3', frec: '2026-11-13', sem: '46' },
  { r: 4, abbr: 'AdO1LAr', prod: 'Arbequina 1 L', q: 1, costoU: 98165, costo: 98165, oc: 'OC-4', frec: '2026-11-13', sem: '46' }] } });
mctx._ST = { AdO1LCou: 2, AdO1LAr: 2 };
let d = recibido(), info = mctx._consigAplicar_(d)['Estilo Oliva'];
ok('T4 todo cerrado en el depósito: no se debe nada', d['Estilo Oliva'].total === 0 && info.cerradas === 4, JSON.stringify(d['Estilo Oliva'].total));
mctx._ST = { AdO1LCou: 1, AdO1LAr: 2 };
d = recibido(); info = mctx._consigAplicar_(d)['Estilo Oliva'];
ok('T4 se abrió una caja de Coupage: se debe esa caja, no lo recibido', d['Estilo Oliva'].total === 142200 && info.abiertas === 1 && info.cerradas === 3, JSON.stringify(d['Estilo Oliva'].total));
ok('T4 vence a la recepción + 1 mes', info.vence === '2026-12-13', info.vence);
mctx._CONSIG = [];
d = recibido(); mctx._consigAplicar_(d);
ok('T4 sin la marca de consignación, se debe todo lo recibido', d['Estilo Oliva'].total === 338530 + 142200);

/* ── (1130) El sugerido es al ideal (k03): ideal − (lo libre de los dos depósitos) − lo pedido para el depósito ───── */
const sctx = { catalogo: { proveedores: ['Sevuchitas', 'Claudia Benedetti'], productos: { 'Sevuchitas': [{ a: 'PPM', caja: 0 }], 'Claudia Benedetti': [{ a: 'F', caja: 24 }] } },
  _abaCla: { 'sevuchitas': { n: 'Sevuchitas' }, 'claudia benedetti': { n: 'Claudia Benedetti', unidadMinima: 24 } }, NP_COBERTURA: 1.5,
  busqueda: { ocs: [] }, Number, String, Math, Date, isFinite, Object };
vm.createContext(sctx);
vm.runInContext([
  'function _abaClaDe(n) { return _abaCla[String(n || "").trim().toLowerCase()] || null; }',
  'function _esOcDep(oc) { return oc.ch === "Depósito"; }',
  'var _npProvDeA = null;',
  sacar(BUS, '_npCajaDe'), sacar(BUS, '_npIdeal'), sacar(BUS, 'npSugerido'), sacar(BUS, 'npEnCamino'), sacar(BUS, 'npFaltaSolo'), sacar(BUS, '_npTope'),
].join('\n'), sctx);
// PPM: ideal 24, libres 9 entre los dos depósitos, 5 ya pedidas al depósito y 3 por pasamanos a un cliente → 24 − 9 − 5 = 10.
sctx.busqueda.ocs = [{ abbr: 'PPM', q: 5, est: 'Pendiente', ch: 'Depósito' }, { abbr: 'PPM', q: 3, est: 'Pendiente', ch: 'Home' }];
const ppm = { a: 'PPM', caja: 0, dem: 20, s: 9, cls: 'A', tope: 6, idl: { ustariz: 24 } };
ok('T5 con ideal: ideal − libre − pedido al depósito (el pasamanos no descuenta)', sctx.npSugerido(ppm) === 10, sctx.npSugerido(ppm));
ok('T5 con ideal no lo corta el tope de la semana', sctx.npSugerido(ppm) > ppm.tope);
ok('T5 sin ideal vuelve a la demanda × 1,5 (con su tope)', sctx.npSugerido(Object.assign({}, ppm, { idl: {} })) === 6, sctx.npSugerido(Object.assign({}, ppm, { idl: {} })));
ok('T5 con el ideal cubierto no pide', sctx.npSugerido(Object.assign({}, ppm, { s: 30 })) === 0);
ok('T5 con ideal y caja: cajas enteras', sctx.npSugerido({ a: 'F', caja: 24, dem: 5, s: 2, idl: { ustariz: 10 } }) === 24);

console.log((mal ? 'FALLAN ' + mal : 'TODO OK') + ': ' + total + ' casos');
process.exit(mal ? 1 : 0);
