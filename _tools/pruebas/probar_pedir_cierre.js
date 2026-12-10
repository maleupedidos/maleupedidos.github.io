/* COMPRAS › PEDIR POR CIERRE Y CLASE (10/12/2026, auditoría de Compras; flujo «Compras Proveedores» k02, kA, kB, kC, k05).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [W=390] node _tools/pruebas/probar_pedir_cierre.js
   Sesión real de solo lectura (sbses_guarda): ninguna escritura llega a la base. El reloj del navegador se fija (clock.setFixedTime)
   en tres momentos y se mira lo que ve Lucas:
     · jueves 10/12 11:30 → los A arriba con «Cierra hoy a las 12 h · categoría A»; un B que cerró el martes sin pedido NO está
       en Falta pedir (va en «Ya cerraron sin pedido»); los C abajo; ningún «Faltan N» del tramo de precio; cada sugerido con
       «Ideal N · stock N»; el proveedor de la carne sin tarjeta por unidades (su chorizo/morcilla adentro de la tarjeta Carne);
       en Faltan para entregar, lo de un B cerrado dice «Pedírselo igual», lo de un A abierto «Agregar a la compra».
     · jueves 10/12 13:00 → los A pasan a «Cerró hoy a las 12 h» y su faltante a «Pedírselo igual».
     · lunes 14/12 10:00 → el B vuelve a Falta pedir con «Cierra mañana».
   Los nombres de proveedor salen de la base (categoría), no están fijos: la prueba busca «un A», «un B», «un C». */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const LEE = ['demanda_por_deposito', 'oc_cubre_base', 'tienda_cuentas', 'tienda_zonas'];   /* lecturas STABLE que la guarda no conoce */
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); return c; };

async function abrir(br, cuando, sem) {
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' } : { viewport: { width: W, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.clock.setFixedTime(new Date(cuando));
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));localStorage.setItem('maleu_busqueda_sem','` + (sem || 'actual') + `');}catch(e){} window.confirm=function(){return false;}; window.alert=function(){}; window.prompt=function(){return null;};`
    + sbses(process.env.SBSES, 'luqui', LEE));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('proveedores'));
  /* Hasta que estén la categoría de los proveedores (pc-clase), el catálogo (algún sugerido) y el cartel de faltantes. */
  await pg.waitForFunction(() => document.querySelector('#provList .pc-clase') && document.querySelector('#provList .pc-l small'), null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(5000);
  return { ctx, pg, err };
}

/* Lo que se ve: el orden de títulos y tarjetas de Falta pedir, las secciones plegadas, la tarjeta Carne y los faltantes. */
function leer(pg) {
  return pg.evaluate(() => {
    const L = document.getElementById('provList'), out = { orden: [], plegadas: {}, carne: '', sugTxt: [], tramo: [], falt: [], cartas: [] };
    let enPedir = false;
    Array.from(L.children).forEach((el) => {
      if (el.classList.contains('aba-sec-t')) { enPedir = /Falta pedir/i.test(el.textContent); return; }
      if (el.classList.contains('aba-cierre-t')) { out.orden.push({ t: 'grupo', g: el.textContent.trim() }); return; }
      if (el.classList.contains('cp-card')) { out.carne += el.textContent + ' '; return; }
      if (el.tagName === 'DETAILS' && el.classList.contains('pc-sec')) {
        const s = el.querySelector('summary').textContent.replace(/\d+\s*$/, '').trim();
        out.plegadas[s] = Array.from(el.querySelectorAll('.pc-fila-n')).map((x) => x.textContent.trim());
        return;
      }
      if (enPedir && el.classList.contains('prov-card')) {
        const n = (el.querySelector('.pc-n') || {}).textContent || '', cl = ((el.querySelector('.pc-clase') || {}).textContent || '').replace('Categoría ', '').trim();
        out.orden.push({ t: 'prov', n: n.trim(), cl });
      }
    });
    L.querySelectorAll('.prov-card:not(.cp-card) .pc-l small').forEach((s) => out.sugTxt.push(s.textContent));
    L.querySelectorAll('.pc-encaja').forEach((s) => out.tramo.push(s.textContent));
    L.querySelectorAll('.prov-card:not(.cp-card) .pc-n').forEach((s) => { out.cartas.push(s.textContent.trim()); const c = s.closest('.prov-card'); out.cartasSug = out.cartasSug || {}; out.cartasSug[s.textContent.trim()] = c ? c.querySelectorAll('.pc-l small').length : 0; });
    document.querySelectorAll('#abaFaltBox .aba-falt-it').forEach((it) => {
      const b = it.querySelector('.aba-falt-btn');
      out.falt.push({ n: (it.querySelector('.aba-falt-n') || {}).textContent, b: b ? b.textContent : '', sec: !!(b && b.classList.contains('aba-falt-btn-sec')) });
    });
    return out;
  });
}
const provDe = (v, cl) => v.orden.filter((x) => x.t === 'prov' && x.cl === cl).map((x) => x.n);
const grupoDe = (v, n) => { let g = null; for (const x of v.orden) { if (x.t === 'grupo') g = x.g; else if (x.n === n) return g; } return null; };

(async () => {
  const br = await pw.chromium.launch();
  /* ── jueves 10/12 11:30 ── */
  console.log('── jueves 10/12 11:30 · ' + W + ' px');
  let { ctx, pg, err } = await abrir(br, '2026-12-10T11:30:00-03:00');
  let v = await leer(pg);
  console.log('     por unidad (Carne):', JSON.stringify(await pg.evaluate(() => { const u = document.querySelector('#provList .cp-uni'); return u ? u.innerText : null; })));
  const A = provDe(v, 'A'), C = provDe(v, 'C');
  if (!A.length) console.log('     (ningún A queda en Falta pedir: ya se les pidió; los chequeos de los A no muerden)');
  chk('los A van bajo «Cierra hoy a las 12 h · categoría A»', A.every((n) => grupoDe(v, n) === 'Cierra hoy a las 12 h · categoría A'), A.map((n) => grupoDe(v, n)));
  chk('el primer grupo de Falta pedir es el de los A', !A.length || v.orden[0] && v.orden[0].t === 'grupo' && /categoría A/.test(v.orden[0].g), v.orden[0]);
  chk('ningún B en Falta pedir el jueves (cerró el martes)', provDe(v, 'B').length === 0, provDe(v, 'B'));
  chk('los B cerrados sin pedido van en «Ya cerraron sin pedido» (o no queda ninguno sin pedir)', (v.plegadas['Ya cerraron sin pedido'] || []).length > 0 || provDe(v, 'B').length === 0, v.plegadas);
  chk('los C, después de los A', !C.length || v.orden.findIndex((x) => x.n === C[0]) > v.orden.findIndex((x) => x.n === A[A.length - 1]), v.orden.map((x) => x.n || x.g));
  chk('ningún tramo de precio dice «Faltan N»', v.tramo.every((t) => !/Faltan \d/.test(t)), v.tramo);
  if (!v.sugTxt.length) console.log('     (sin sugeridos en las tarjetas: todo pedido; los rótulos no muerden)');
  chk('cada sugerido rotula el stock', v.sugTxt.every((t) => /\b[Ss]tock -?\d/.test(t)), v.sugTxt.slice(0, 3));
  chk('los sugeridos con ideal lo dicen («Ideal N»)', !v.sugTxt.length || v.sugTxt.some((t) => /^Ideal \d/.test(t)), v.sugTxt.slice(0, 3));
  chk('el proveedor de la carne no tiene sugerido por unidades en su tarjeta', v.cartas.filter((n) => /Carm[ií]n/i.test(n)).every((n) => !(v.cartasSug || {})[n]), v.cartasSug);
  if (!/Por unidad/i.test(v.carne)) console.log('     (sin sugerido por unidad de la carne hoy: las OC en camino lo cubren)');
  chk('lo que vende por unidad, si hay, va adentro de la tarjeta Carne (o dice que cerró)', !/Por unidad/i.test(v.carne) || /Chorizo|Morcilla|cerró/.test(v.carne), v.carne.slice(0, 200));
  /* El día de pedirle la carne sale del cierre cargado del proveedor (jueves 11:30 → el del miércoles «cerró ayer»), no de
     un texto fijo. Solo se ve con la tarjeta «Sin cargar». */
  if (/Sin cargar/.test(v.carne)) chk('la tarjeta Carne dice el cierre cargado, no «martes o miércoles»', !/martes o miércoles/.test(v.carne) && /Se le pide por WhatsApp \((cerró|cierra) |Hoy se retira la carne|El retiro de esta semana fue/.test(v.carne), v.carne.slice(0, 220));
  else console.log('     (la carne ya está cargada: el texto del cierre no se ve)');
  const fB = v.falt.filter((x) => /Pedírselo igual/.test(x.b)), fA = v.falt.filter((x) => /Agregar a la compra/.test(x.b));
  console.log('     faltantes:', JSON.stringify(v.falt));
  chk('faltante de un B cerrado: «Pedírselo igual», secundario', !fB.length || fB.every((x) => x.sec), fB);
  chk('faltante de un A abierto: «Agregar a la compra»', fA.every((x) => !x.sec && A.some((n) => x.b.indexOf(n) >= 0)), fA);
  /* Un proveedor con OC que ya sabe cuándo llega (llega_el) no dice «Elegir día de retiro». */
  const ret = await pg.evaluate(() => {
    const L = (typeof _comprasLlegadasYa === 'function' && _comprasLlegadasYa()) || {}, ll = L.llegan || {}, out = [];
    document.querySelectorAll('#provList details').forEach((d) => { d.open = true; });
    document.querySelectorAll('#provList .prov-card.pc').forEach((c) => {
      const n = ((c.querySelector('.pc-n') || {}).dataset || {}).prov, r = c.querySelector('.pc-ret');
      if (n && ll[n] && ll[n].llega && ll[n].llega >= new Date().toISOString().slice(0, 10) && r) out.push({ n, ret: r.textContent.trim(), llega: ll[n].llega });
    });
    return out;
  });
  chk('con OC que dice cuándo llega, la tarjeta dice el retiro (' + ret.length + ' proveedores mirados)', ret.length > 0 && ret.every((x) => /^Retiro:/.test(x.ret)), ret);
  /* k11: el costo no se ofrece cambiar con la OC sin recibir. Se mira RECIBIR (#abaCdo) y, de control, cuántas líneas
     «Pedido» con otro costo trae la base: si no hay ninguna, el chequeo no prueba nada y lo dice. */
  await pg.evaluate(() => abaSwitchTab('recibir'));
  await pg.waitForTimeout(7000);
  const cdo = await pg.evaluate(() => { const b = document.getElementById('abaCdo'); return b ? b.textContent : null; });
  const pedidosConOtroCosto = await pg.evaluate(() => _baseRpc('costo_oc_diferencias_pantalla', { p: {} }).then((d) => ((d && d.items) || []).filter((x) => x.estado === 'Pedido').length, () => -1));
  console.log('     la base trae ' + pedidosConOtroCosto + ' línea(s) «Pedido» con otro costo');
  chk('k11: ningún «Actualizar» de una OC sin recibir', cdo !== null && !/sin recibir/.test(cdo), (cdo || '').slice(0, 200));
  if (!(pedidosConOtroCosto > 0)) console.log('     (sin casos «Pedido» hoy: el chequeo k11 no mordió)');
  chk('sin errores de JS', !err.length, err);
  await ctx.close();

  /* ── jueves 10/12 13:00 ── */
  console.log('── jueves 10/12 13:00');
  ({ ctx, pg, err } = await abrir(br, '2026-12-10T13:00:00-03:00'));
  v = await leer(pg);
  const A2 = provDe(v, 'A');
  chk('los A que quedan en Falta pedir, bajo «Cerró hoy a las 12 h»', A2.every((n) => grupoDe(v, n) === 'Cerró hoy a las 12 h · categoría A'), A2.map((n) => grupoDe(v, n)));
  chk('faltante de un A cerrado: «Pedírselo igual»', v.falt.every((x) => !/Agregar a la compra de (Sevuchitas|Bernardo Pisano)/.test(x.b)), v.falt);
  /* + Nueva OC › «Qué comprar para reponer» respeta el mismo cierre: ningún «Armar OC» para un A o B ya cerrado. */
  await pg.evaluate(() => abaSwitchTab('nuevo')); await pg.waitForTimeout(4000);
  const nu = await pg.evaluate(() => {
    const provs = [...document.querySelectorAll('#abaNuevoView .np-sugres-f .np-sugres-p b')].map((b) => b.textContent.trim());
    const todos = (typeof _npSugResumen === 'function' ? _npSugResumen() : []).map((x) => x.prov);
    const cerr = (p) => { const c = _abaCierre(p); return !!(c && c.pasado && (c.clase === 'A' || c.clase === 'B')); };
    return { provs, cerrados: provs.filter(cerr), sugCerrados: todos.filter(cerr), nota: ((document.querySelector('#abaNuevoView .np-sugres-cerr') || {}).textContent || '') };
  });
  chk('+ Nueva OC no ofrece «Armar OC» a un proveedor ya cerrado', nu.cerrados.length === 0, nu);
  if (nu.sugCerrados.length) chk('y los nombra en «Ya cerraron esta semana»', nu.sugCerrados.every((p) => nu.nota.indexOf(p) >= 0), nu.nota.slice(0, 200));
  else console.log('     (ningún cerrado con sugerido: el chequeo de + Nueva OC no mordió)');
  chk('sin errores de JS', !err.length, err);
  await ctx.close();

  /* ── jueves 10/12 15:00 (captura de Tadeo, 14:52): cada semana con SU carne; nada por unidad tras el cierre; «Todo pedido» ── */
  console.log('── jueves 10/12 15:00 · esta semana');
  ({ ctx, pg, err } = await abrir(br, '2026-12-10T15:00:00-03:00'));
  v = await leer(pg);
  const carneJ = await pg.evaluate(() => { const c = document.querySelector('#provList .cp-card'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  const todoJ = await pg.evaluate(() => { const c = document.querySelector('#provList .aba-todo-ok'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  console.log('     carne: ' + carneJ.slice(0, 260));
  chk('«Esta semana» no muestra el retiro de la semana que viene (17/12)', carneJ.length > 0 && !/17\/12/.test(carneJ), carneJ.slice(0, 200));
  if (/Sin cargar/i.test(carneJ)) chk('sin pedido cargado, el día del retiro: «Cargar el remito» primero y el pedido igual aparte', /Hoy se retira la carne/.test(carneJ) && /Cargar el remito/.test(carneJ) && /Cargar el pedido igual/.test(carneJ) && carneJ.indexOf('Cargar el remito') < carneJ.indexOf('Cargar el pedido igual'), carneJ.slice(0, 260));
  /* «Cuándo llega» de una compra a Carmín (busca el jueves): hoy jueves, no el viernes «que le suele llegar». */
  const llega = await pg.evaluate(async () => { abaSwitchTab('nuevo'); await new Promise((r) => setTimeout(r, 1500)); const sel = document.getElementById('npProv'); const o = [...sel.options].find((x) => /Carm[ií]n/.test(x.value)); if (!o) return { sin: true }; sel.value = o.value; onNpProvChange(); await new Promise((r) => setTimeout(r, 5000)); const res = { f: document.getElementById('npLlegaEl').value, h: document.getElementById('npLlegaHint').textContent, chips: [...document.querySelectorAll('#abaNuevoView .np-cls')].map((c) => c.textContent) }; abaSwitchTab('proveedores'); await new Promise((r) => setTimeout(r, 1500)); return res; });
  console.log('     cuándo llega (Carmín):', JSON.stringify(llega));
  if (!llega.sin) chk('una compra a Carmín propone el jueves de hoy (su día de búsqueda)', llega.f === '2026-12-10' && /se lo busca/.test(llega.h), llega);
  if (!llega.sin) chk('el chip del producto no usa A/B/C', llega.chips.every((t) => !/^[ABC]$/.test(t.trim())), llega.chips.slice(0, 5));
  chk('por unidad no sugiere comprarle tras su cierre', !/Morcilla|Chorizo/.test(carneJ.split(/Por unidad/i)[1] || '') || /cerró/.test(carneJ.split(/Por unidad/i)[1] || ''), carneJ.split(/Por unidad/i)[1]);
  if (!provDe(v, 'A').length && !provDe(v, 'B').length && !provDe(v, 'C').length) chk('sin nada en Falta pedir, lo dice («Todo pedido» o «Nada más para pedir»)', /Todo pedido esta semana ✓|Nada más para pedir esta semana/.test(todoJ), todoJ);
  else console.log('     (queda algo en Falta pedir: el cartel de «todo pedido» no corresponde)');
  chk('sin errores de JS', !err.length, err);
  await ctx.close();
  console.log('── jueves 10/12 15:00 · próxima semana');
  ({ ctx, pg, err } = await abrir(br, '2026-12-10T15:00:00-03:00', 'prox'));
  const carneP = await pg.evaluate(() => { const c = document.querySelector('#provList .cp-card'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  console.log('     carne: ' + carneP.slice(0, 260));
  chk('«Próxima semana» tiene la tarjeta Carne con el retiro del 17/12', /17\/12/.test(carneP), carneP.slice(0, 200));
  chk('sin errores de JS', !err.length, err);
  await ctx.close();

  /* ── lunes 14/12 10:00 ── */
  console.log('── lunes 14/12 10:00');
  ({ ctx, pg, err } = await abrir(br, '2026-12-14T10:00:00-03:00'));
  v = await leer(pg);
  const B3 = provDe(v, 'B');
  const carneL = await pg.evaluate(() => { const c = document.querySelector('#provList .cp-card'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
  if (/Sin cargar/i.test(carneL)) chk('el lunes, la carne de esa semana se retira el jue 17/12 (no «hoy»)', /17\/12/.test(carneL) && !/Hoy se retira/.test(carneL), carneL.slice(0, 200));
  if (!B3.length) console.log('     (ningún B con sugerido el lunes: lo en camino cubre el ideal)');
  chk('el lunes los B con sugerido vuelven a Falta pedir, «Cierra mañana · categoría B»', B3.every((n) => grupoDe(v, n) === 'Cierra mañana · categoría B'), B3.map((n) => grupoDe(v, n)));
  chk('el lunes, el B va antes que los A (cierra antes)', !B3.length || (v.orden.findIndex((x) => x.cl === 'A') < 0 || v.orden.findIndex((x) => x.n === B3[0]) < v.orden.findIndex((x) => x.cl === 'A')), v.orden.map((x) => x.n || x.g));
  chk('sin errores de JS', !err.length, err);
  await ctx.close();

  /* ── la carne no llega (la lectura falla): la tarjeta lo dice y NO repide sin parar ── */
  console.log('── la lectura de la carne falla');
  {
    const ctx2 = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' } : { viewport: { width: W, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
    let pedidos = 0;
    await ctx2.route('**/rest/v1/rpc/compras_carne_pantalla', (r) => { pedidos++; r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"cortado por la prueba"}' }); });
    await ctx2.route(/script\.google(usercontent)?\.com\/.*comprasCarne/, (r) => { pedidos++; r.fulfill({ status: 500, body: 'cortado' }); });
    await ctx2.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));localStorage.setItem('maleu_busqueda_sem','actual');Object.keys(localStorage).forEach(function(k){if(/carne|_cc/i.test(k))localStorage.removeItem(k);});}catch(e){} window.confirm=function(){return false;}; window.alert=function(){}; window.prompt=function(){return null;};`
      + sbses(process.env.SBSES, 'luqui', LEE));
    const pg2 = await ctx2.newPage(); const err2 = []; pg2.on('pageerror', (e) => err2.push(e.message.slice(0, 200)));
    await pg2.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg2.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
    await pg2.waitForTimeout(2500);
    await pg2.evaluate(() => go('busqueda')); await pg2.waitForTimeout(1500);
    await pg2.evaluate(() => abaSwitchTab('proveedores'));
    const txt = await pg2.waitForFunction(() => { const c = document.querySelector('#provList .cp-card'); return c && /No pude traer/.test(c.textContent) ? c.textContent : null; }, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
    chk('la tarjeta Carne dice que no pudo traer el pedido', !!txt, txt && txt.slice(0, 120));
    const p0 = pedidos; await pg2.waitForTimeout(10000);
    chk('no repide sin parar (≤1 pedido más en 10 s)', pedidos - p0 <= 1, { antes: p0, despues: pedidos });
    chk('sin errores de JS', !err2.length, err2);
    await ctx2.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
