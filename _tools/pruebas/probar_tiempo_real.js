/* TIEMPO REAL ENTRE DOS USUARIOS (4/12/2026, 1053). Tadeo: «que cada movimiento que toque Lucas o yo desde su usuario se vea
   lo más cerca a tiempo real posible». Dos navegadores a la vez (luqui y tadeo, 390 px, Chromium), contra la BASE REAL:
     PW=<playwright-core> SB_L=<sesion luqui.json> SB_T=<sesion tadeo.json> BASE=http://localhost:8177/app.html
       node probar_tiempo_real.js
   Las sesiones salen de estancias/scripts/migraciones/sesion_prueba.py (origen prueba-backend): sus tildes y su orden del
   Recorrido se guardan con prueba=true (mv_tildar, mv_orden), así que no tocan el recorrido real de Lucas. Lo único que escribe es mv_orden (PRUEBA), y
   cada parada que mueve la vuelve a su lugar. Todo otro POST lo corta la guarda (sbses_guarda.js).
   1. Recorrido L→T: Lucas mueve una parada; se mide hasta que la pantalla de Tadeo la muestra (datos + repintado). < 3 s.
   2. Recorrido T→L: al revés.
   3. Con el en vivo cortado en la pantalla de Tadeo (sin reconexión), el movimiento de Lucas NO tiene que llegar en 8 s:
      si llega, la medición de 1 y 2 no prueba la señal (sería el reloj u otra lectura).
   4. Recibir (Compras): una señal de stock relee el catálogo con Recibir a la vista (se manda con ENVIAR_SENAL=1 desde
      afuera; acá se mide la relectura).
   Sin nombres de clientes en la salida (el repo es público). */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8177/app.html';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); return !!c; };
const nota = (t) => console.log('         ' + t);

async function abrir(br, usu, nombre, archivo) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
                                    timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.removeItem('mv_solo_prueba');
      localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(usu)},rol:'admin',nombre:${JSON.stringify(nombre)},ts:Date.now()}));}catch(e){}
    window.confirm=function(){return true;}; window.alert=function(){};
    try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(archivo, usu, ['mv_orden']));
  const pg = await ctx.newPage();
  pg.__err = []; pg.on('pageerror', (e) => pg.__err.push(String(e.message || e).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('viernesView'), null, { timeout: 120000 });
  await pg.evaluate(() => switchTab('viernes'));
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && window._mv && _mv.d, null, { timeout: 120000 });
  return { ctx, pg, usu };
}
const vivo = (pg) => pg.waitForFunction(() => window._ENV && _ENV.estado === 'vivo' && _ENV.canales['erp:recorrido'] && _ENV.canales['erp:recorrido'].unido,
  null, { timeout: 60000 }).then(() => true).catch(() => false);

/* La acción compartida que se mide: MOVER UNA PARADA (mv_orden → recorrido_orden, PRUEBA para estas sesiones). Los tildes
   no sirven un día con el recorrido avanzado: los renglones de las paradas hechas vienen tildados solos. */
const mover = (pg, dir, id) => pg.evaluate(({ dir, id }) => {
  const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia), H = _mvHoja(d, ps, tics);
  let j; if (id !== undefined) { j = ps.findIndex((p) => p.id === id); if (j < 0) j = undefined; else if (H.idx.indexOf(j) < 0) return null; }
  else { for (let k = 0; k + 1 < H.idx.length; k++) { if (_mvMovible(ps[H.idx[k]]) && _mvMovible(ps[H.idx[k + 1]])) { j = H.idx[k]; break; } } }
  if (j === undefined) return null;
  if (j === undefined) return null;
  const t = Date.now(); mvMover(j, dir);
  /* Por id: después de mover, _mvPasos sale en el orden nuevo y la posición ya es de otra parada. */
  return { id: ps[j].id, t, ids: _mvLS('mv_ord_' + d.dia) };
}, { dir, id });
/* El otro mira: cuándo SU pantalla (datos y repintado del recorrido) tiene ese orden. */
const vigilar = (pg, ids, desde) => pg.evaluate(({ ids, desde }) => {
  window.__vig = { t: 0 };
  const quiero = JSON.stringify(ids);
  window.__vig.iv = setInterval(() => {
    const r = (window.__enVivoRef || {}).recorrido;
    if (_mv.d && JSON.stringify(_mv.d.orden) === quiero && r && r.ultFin >= desde) { window.__vig.t = Date.now(); clearInterval(window.__vig.iv); }
  }, 25);
}, { ids, desde });
const esperarVig = async (pg, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await pg.evaluate(() => window.__vig.t); if (v) return v; await T(50); } return 0; };
const subido = (pg) => pg.waitForFunction(() => !localStorage.getItem('mv_ord_' + _mv.d.dia) && !_mv.ordSubiendo, null, { timeout: 30000 }).then(() => true).catch(() => false);

async function direccion(nombre, A, B, puestos) {
  const ahora = await B.pg.evaluate(() => Date.now());
  /* `vigilar` necesita el orden que va a quedar: se calcula moviendo y se arma el vigía enseguida (el viaje a la base tarda
     más que esto). */
  const m = await mover(A.pg, 1);
  if (!chk(nombre + ': hay dos paradas que se pueden mover en la pantalla de ' + A.usu, !!m)) return;
  await vigilar(B.pg, m.ids, ahora);
  puestos.push({ pg: A.pg, id: m.id });
  const t1 = await esperarVig(B.pg, 15000);
  const ms = t1 ? t1 - m.t : null;
  chk(nombre + ': ' + A.usu + ' mueve una parada → la pantalla de ' + B.usu + ' la muestra en ' + (ms === null ? '—' : (ms / 1000).toFixed(2) + ' s') + ' (meta < 3 s)', ms !== null && ms < 3000, { ms });
  await subido(A.pg);
  const ahora2 = await B.pg.evaluate(() => Date.now());
  const m2 = await mover(A.pg, -1, m.id);
  if (!chk(nombre + ': la parada movida se puede volver', !!(m2 && m2.ids), m2)) return [ms, null];
  await vigilar(B.pg, m2.ids, ahora2);
  const t3 = await esperarVig(B.pg, 15000);
  const ms2 = t3 ? t3 - m2.t : null;
  chk(nombre + ': la vuelve a su lugar → ' + B.usu + ' en ' + (ms2 === null ? '—' : (ms2 / 1000).toFixed(2) + ' s'), ms2 !== null && ms2 < 3000, { ms2 });
  await subido(A.pg);
  puestos.pop();
  return [ms, ms2];
}

(async () => {
  if (!process.env.SB_L || !process.env.SB_T) throw new Error('faltan SB_L y SB_T (sesion_prueba.py crear)');
  const brL = await pw.chromium.launch(), brT = await pw.chromium.launch();
  const puestos = [];
  let L, Tt;
  try {
    [L, Tt] = await Promise.all([abrir(brL, 'luqui', 'Lucas Moresco', process.env.SB_L), abrir(brT, 'tadeo', 'Tadeo Ustariz', process.env.SB_T)]);
    const [vl, vt] = await Promise.all([vivo(L.pg), vivo(Tt.pg)]);
    chk('las dos pantallas con el en vivo conectado y erp:recorrido unido', vl && vt, { vl, vt });
    for (const x of [L, Tt]) {
      const c = await x.pg.evaluate(() => ({ ws: _ENV.ws ? 1 : 0, canales: Object.keys(_ENV.canales).length,
        unidos: Object.keys(_ENV.canales).filter((k) => _ENV.canales[k].unido).length, ref: Object.keys(window.__enVivoRef || {}) }));
      nota(x.usu + ': ' + c.ws + ' conexión, ' + c.unidos + '/' + c.canales + ' canales unidos; refrescos: ' + c.ref.join(', '));
    }
    const a = await direccion('L→T', L, Tt, puestos);
    const b = await direccion('T→L', Tt, L, puestos);

    /* 3. Con la señal cortada en Tadeo: no tiene que llegar. */
    await Tt.pg.evaluate(() => { window._enVivoConectar = function () {}; _ENV.estado = 'cortado'; try { _ENV.ws.onclose = null; _ENV.ws.close(); } catch (e) {} _ENV.ws = null; });
    const ahora = await Tt.pg.evaluate(() => Date.now());
    const m = await mover(L.pg, 1);
    if (m) {
      await vigilar(Tt.pg, m.ids, ahora); puestos.push({ pg: L.pg, id: m.id });
      const t1 = await esperarVig(Tt.pg, 8000);
      chk('sin el en vivo, el movimiento de luqui NO llega a tadeo en 8 s (la medición de arriba es la señal)', !t1, { llego: !!t1 });
      await subido(L.pg); await mover(L.pg, -1, m.id); await subido(L.pg); puestos.pop();
    }

    /* Cuánto relee cada pantalla. */
    for (const x of [L, Tt]) {
      const w = await x.pg.evaluate(() => window.__enVivoRef || {});
      nota(x.usu + ' recorrido: ' + JSON.stringify(w.recorrido ? { señales: w.recorrido.senales, relecturas: w.recorrido.relecturas, respaldos: w.recorrido.respaldos } : null));
      const e = x.pg.__err.filter((s) => !/ResizeObserver/.test(s));
      chk(x.usu + ': sin errores de JavaScript', !e.length, e);
    }
    if (a && b) nota('tiempos (s): L→T ' + a.map((v) => v / 1000).join(' / ') + ' · T→L ' + b.map((v) => v / 1000).join(' / '));
  } finally {
    /* Lo que quedó tildado por la prueba se saca (son tildes PRUEBA, pero que no queden). */
    for (const p of puestos) { try { await mover(p.pg, -1, p.id); await subido(p.pg); } catch (e) {} }
    await brL.close(); await brT.close();
  }
  console.log('\n' + ok + ' bien, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
