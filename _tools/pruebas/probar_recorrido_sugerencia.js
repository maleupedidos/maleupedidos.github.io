/* «¿QUÉ TE LLEVÁS A TU CASA?» ES UNA SUGERENCIA, NO UN PENDIENTE (4/12/2026, Organizador).
     PW=<playwright-core> [CHROME=<chrome.exe>] SBSES=<sesion.json> BASE=http://localhost:8187/app.html [APP=<otro app.html>] [ANCHO=390]
       node probar_recorrido_sugerencia.js
   Con los datos reales (solo lectura: la guarda de sbses_guarda.js corta toda escritura). Todo lo que se fuerza es en la
   página (ideales y conteos en memoria), nunca en la base. Lo que se mira:
   1. Con todo lo demás hecho y algo que pasa del ideal en Ustariz: el recorrido se pliega igual («Recorrido de hoy
      terminado»), la sugerencia va como una línea adentro («Sobran … en Ustariz: podés llevarl… a Moresco») y la
      pestaña no lleva número. Tocar la línea abre esa parada con «Me llevo N».
   2. Sin nada que sobre: no hay línea de sugerencia.
   3. La copia en memoria de OTRO día (la app abierta desde el viernes, mirada el sábado) no se muestra: se vuelve a pedir.
   4. Armado: una reserva de representante que ya se cerró (entCli) no muestra «No armar: ya la tiene …»; una viva sí.
   Con APP=<el app.html de antes> tiene que dar rojo. Sin nombres de clientes en el archivo. */
'use strict';
const fs = require('fs');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', ANCHO = Number(process.env.ANCHO || 390);
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES');
  const br = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await br.newContext(ANCHO < 500 ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' }
                                              : { viewport: { width: ANCHO, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',nombre:'Tadeo Ustariz',ts:Date.now()}));}catch(e){}
    window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SBSES, 'tadeo', []));
  await ctx.route(/\/rest\/v1\/rpc\/(mv_recorrido_extra|conteo_ultimo_base)/, async (r) => { const res = await r.fetch(); r.fulfill({ response: res }); });
  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  let pedidosRecorrido = 0;
  ctx.on('request', (q) => { if (/\/rpc\/mi_viernes_pantalla/.test(q.url())) pedidosRecorrido++; });
  const pg = await ctx.newPage();
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
  await T(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('armadoView'), null, { timeout: 120000 });
  await pg.evaluate(() => switchTab('viernes'));
  const llego = await pg.waitForFunction(() => window._mv && _mv.d && _mv.cat, null, { timeout: 120000 }).then(() => true).catch(() => false);
  await T(1500);
  chk('el recorrido llegó (datos y stock)', llego);
  if (!llego) { console.log('MAL'); await br.close(); process.exit(1); }

  /* Todo lo demás hecho, en memoria: ideal alto en todo, contado hoy todo, y un producto de Ustariz con stock libre y
     ideal 0 (sobra todo lo libre). Las paradas de proveedor y bolsas se dejan como dice la base. */
  const prep = await pg.evaluate(() => {
    const d = _mv.d, C = _mv.cat.productos; let elegido = null;
    Object.keys(C).forEach((p) => (C[p] || []).forEach((x) => { if (x) x.idl = { ustariz: 99999 }; }));
    Object.keys(C).some((p) => (C[p] || []).some((x) => {
      if (!x || !x.a) return false; const s = _mvStk(x.a);
      if (!s || s.baja || _mvEsCarne(s) || Math.floor(s.fU - s.rU) < 1) return false;
      x.idl = { ustariz: 0 }; elegido = x.a; return true;
    }));
    if (d.contados) { const ps = _mvPasos(d); ps.filter((p) => p.tipo === 'contar').forEach((P) => P.filas.forEach((f) => { d.contados[f.a + '|ustariz'] = Date.now(); })); }
    const ps = _mvPasos(d), tics = _mvTics(d.dia), H = _mvHoja(d, ps, tics), casa = ps.filter((p) => p.tipo === 'casa')[0];
    const otras = H.idx.concat(H.despues).filter((j) => ps[j].tipo !== 'casa' && !_mvPasoListo(ps[j], tics)).map((j) => ps[j].id);
    return { elegido, otras, espera: _mvEspera(d).length, hoy: H.hoy, elDia: _mvEsElDia(d), casaListo: casa ? _mvPasoListo(casa, tics) : null };
  });
  console.log('         prep: ' + JSON.stringify(prep));
  chk('hay un producto de Ustariz para forzar el sobrante y la casa queda SIN hacer', !!prep.elegido && prep.casaListo === false, prep);
  const puede = !prep.otras.length && !prep.espera && prep.hoy && prep.elDia;
  if (!puede) console.log('         (hoy no se puede mirar el plegado: lo demás todavía no pasó · ' + JSON.stringify(prep) + ')');

  /* 1. Plegado con la sugerencia. */
  if (puede) {
    const r = await pg.evaluate(() => {
      _mv.verHoja = false; mvRender(true); _mvContar();
      const b = document.getElementById('mvBody'), l = b.querySelector('.mv-fin-linea'), s = b.querySelector('.mv-sug-linea');
      return { linea: l ? l.innerText.replace(/\s+/g, ' ') : null, sug: s ? s.innerText.replace(/\s+/g, ' ') : null, badge: (document.getElementById('tabViernesCount') || {}).textContent };
    });
    console.log('         plegado: ' + JSON.stringify(r));
    chk('Con la casa sin hacer, el recorrido se pliega como terminado', /^Recorrido de hoy terminado/.test(r.linea || ''), r);
    chk('La sugerencia va como una línea adentro: «Sobran … en Ustariz: podés llevarl… a Moresco»', /^Sobran? .+ en Ustariz: podés llevarl(o|os) a Moresco$/.test(r.sug || ''), r);
    chk('La pestaña sin número', r.badge === '', r.badge);
    await pg.screenshot({ path: (process.env.OUT ? process.env.OUT + '/' : '') + 'recorrido_sugerencia_' + ANCHO + '.png' });
    if (r.sug) {
      const box = await pg.locator('.mv-sug-linea').boundingBox();
      chk('La línea se toca cómoda (alto ≥ 44 px, entra en el ancho)', box && box.height >= 44 && box.width <= ANCHO, box);
      await pg.click('.mv-sug-linea'); await T(500);
      const v = await pg.evaluate(() => ({ txt: (document.getElementById('mvBody') || {}).innerText || '', acc: (document.querySelector('.mv-pie .mv-accion') || {}).textContent }));
      chk('Tocarla abre «¿Qué te llevás a tu casa?» con «Me llevo N»', /Qué te llevás a tu casa/.test(v.txt) && /^Me llevo \d+/.test(v.acc || ''), { acc: v.acc, txt: v.txt.slice(0, 160) });
      chk('Adentro dice que es una sugerencia', /Es una sugerencia, no un pendiente/.test(v.txt), v.txt.slice(0, 300));
      await pg.screenshot({ path: (process.env.OUT ? process.env.OUT + '/' : '') + 'recorrido_casa_' + ANCHO + '.png' });
    }
    /* 2. Sin sobrante: sin línea. */
    const n = await pg.evaluate(() => {
      const C = _mv.cat.productos; Object.keys(C).forEach((p) => (C[p] || []).forEach((x) => { if (x) x.idl = { ustariz: 99999 }; }));
      _mv.verHoja = false; mvRender(true);
      return { linea: !!document.querySelector('#mvBody .mv-fin-linea'), sug: !!document.querySelector('#mvBody .mv-sug-linea') };
    });
    chk('Sin nada que sobre: plegado y sin línea de sugerencia', n.linea && !n.sug, n);
  }

  /* 3. La copia de otro día no se muestra: se vuelve a pedir. */
  const antes = pedidosRecorrido;
  const o = await pg.evaluate(() => {
    _mv.t = Date.now() - 26 * 3600 * 1000;   /* como si se hubiera pedido ayer */
    mvRender(true); _mvContar();
    return { txt: ((document.getElementById('mvBody') || {}).innerText || '').slice(0, 80), badge: (document.getElementById('tabViernesCount') || {}).textContent };
  });
  await T(6000);
  const o2 = await pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia);
    return { fresca: _mv.t > Date.now() - 60000, txt: ((document.getElementById('mvBody') || {}).innerText || '').slice(0, 80),
             verHoja: _mv.verHoja, terminada: _mvHojaTerminada(d, ps, tics, _mvHoja(d, ps, tics)), espera: _mvEspera(d).length, pendientes: ps.filter((p) => !_mvPasoListo(p, tics)).map((p) => p.tipo + ':' + p.id) };
  });
  console.log('         otro día: ' + JSON.stringify({ o, o2, pedidos: pedidosRecorrido - antes }));
  chk('Copia de ayer: no la muestra («Armando tu recorrido…») y la pestaña sin número', /^Armando tu recorrido/.test(o.txt) && o.badge === '', o);
  chk('Copia de ayer: la vuelve a pedir a la base y queda la de hoy', pedidosRecorrido > antes && o2.fresca && !/^Armando/.test(o2.txt), { o2, pedidos: pedidosRecorrido - antes });

  /* 4. La reserva cerrada no se anuncia en Armado. */
  const a = await pg.evaluate(() => {
    /* _rutReservas vive adentro de la sub-app (el build la encierra): se carga por la puerta de verdad, _sanearEntregas. */
    const base = { id: '99999', h: 'Red', c: 'Mercaderia de Prueba (a asignar)', retira: 'Prueba Robot', fe: _mvHoyIso(), p: [{ a: 'SCa', q: 2 }] };
    _sanearEntregas([Object.assign({}, base, { entCli: true })]); const cerrada = _armReservasHtml();
    _sanearEntregas([Object.assign({}, base)]); const viva = _armReservasHtml();
    _sanearEntregas([]);
    return { cerrada, viva: /No armar: ya la tiene/.test(viva) };
  });
  chk('Armado: la reserva cerrada no muestra «No armar»; la viva sí', a.cerrada === '' && a.viva, a);

  chk('sin errores de página', !err.length, err);
  console.log((mal ? 'MAL ' : 'OK ') + ok + ' ok · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
