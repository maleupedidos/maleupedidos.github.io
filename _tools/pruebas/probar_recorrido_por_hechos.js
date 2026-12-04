/* EL RECORRIDO SE DA POR TERMINADO POR LOS HECHOS DE LA BASE, NO POR LOS TILDES (4/12/2026).
     PW=<playwright-core> [CHROME=<chrome.exe>] SBSES=<sesion.json> BASE=http://localhost:8187/app.html [APP=<otro app.html>] [ANCHO=390]
       node probar_recorrido_por_hechos.js
   Con los datos reales (solo lectura: la guarda de sbses_guarda.js corta toda escritura). Lo que se mira:
   1. «Contá lo que hay» está hecha si hoy se contó en el Depósito Ustariz todo lo que pide (conteo_ultimo_base), aunque no
      tenga el tilde; sin ese dato (d.contados = null) vuelve a pedir el tilde.
   2. Una entrega que reparte otro (Home de la noche, de RUTA) no es una parada del Recorrido.
   3. «¿Qué te llevás a tu casa?» está hecha si nada del Depósito Ustariz pasa del ideal; con lo de hoy, lo que diga el stock.
   4. Sin ninguna parada pendiente (forzado en la página, sin escribir nada: el ideal de todo, alto): una línea plegada
      «Recorrido de hoy terminado», el contador de la pestaña sin número; «Ver» abre la hoja y «Plegar» la cierra.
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
  /* mv_recorrido_extra y conteo_ultimo_base no son *_pantalla: se leen por fuera de la guarda, sin escribir nada. */
  await ctx.route(/\/rest\/v1\/rpc\/(mv_recorrido_extra|conteo_ultimo_base)/, async (r) => { const res = await r.fetch(); r.fulfill({ response: res }); });
  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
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
  const hayFn = await pg.evaluate(() => typeof window._mvHojaTerminada === 'function' && typeof window._mvContadoHoy === 'function');
  chk('el ERP sabe terminar por los hechos', hayFn);
  if (!llego || !hayFn) { console.log('MAL ' + ok + ' ok · ' + (mal) + ' mal'); await br.close(); process.exit(1); }

  /* 1. Contá por los hechos. */
  const c = await pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia), P = ps.filter((p) => p.tipo === 'contar')[0];
    if (!P) return { sin: true };
    const tilde = !!tics[P.id + '||listo'], filas = P.filas.length;
    const conDato = _mvPasoListo(P, tics), contado = _mvContadoHoy(P);
    const guard = d.contados; d.contados = null; const sinDato = _mvPasoListo(P, tics); d.contados = guard;
    /* Un producto que no se contó hoy: la parada vuelve a quedar pendiente. */
    let unoSin = null;
    if (filas && guard) { const k = P.filas[0].a + '|ustariz', v = guard[k]; guard[k] = Date.now() - 3 * 86400000; unoSin = _mvPasoListo(P, tics); guard[k] = v; }
    return { tilde, filas, conDato, contado, sinDato, unoSin, hayContados: !!guard };
  });
  console.log('         contar: ' + JSON.stringify(c));
  if (c.sin) chk('Contá: hay parada para mirar', false, c);
  else {
    chk('Contá: con el dato de la base, hecha ⇔ se contó hoy todo lo que pide (' + c.filas + ' productos)', c.hayContados && (c.conDato === (c.tilde || !c.filas || c.contado)), c);
    chk('Contá: sin el dato, solo el tilde (como antes)', c.sinDato === (c.tilde || !c.filas), c);
    chk('Contá: si un producto no se contó hoy, sin tilde queda pendiente', c.tilde || !c.filas || c.unoSin === false, c);
  }

  /* 1b. Hecha por los hechos y con un número tocado (solo en el teléfono, no se guarda): el pie vuelve a «Guardar el conteo». */
  if (c.conDato && !c.tilde && c.filas) {
    const g = await pg.evaluate(() => {
      const d = _mv.d, ps = _mvPasos(d), j = ps.findIndex((p) => p.tipo === 'contar'), a = ps[j].filas[0].a;
      mvIr(j); const antes = (document.querySelector('.mv-pie .mv-accion') || {}).textContent, cartel = (document.querySelector('.mv-paso .mv-listo') || {}).textContent;
      _mvNumPoner('c', a, 3); mvRender(true);
      const despues = (document.querySelector('.mv-pie .mv-accion') || {}).textContent;
      const L = _mvLl(d.dia); delete L.cnt[a]; _mvLlGuardar(d.dia); mvRender(true);
      const vuelta = (document.querySelector('.mv-pie .mv-accion') || {}).textContent;
      return { antes, cartel: (cartel || '').trim(), despues, vuelta };
    });
    console.log('         corregir: ' + JSON.stringify(g));
    chk('Contá hecha por los hechos: dice «Ya se contó hoy» y sigue a la próxima parada', g.cartel === 'Ya se contó hoy' && g.antes === 'Siguiente parada', g);
    chk('Contá: con un número tocado vuelve «Guardar el conteo»; sin el cambio, no', g.despues === 'Guardar el conteo' && g.vuelta === 'Siguiente parada', g);
  }

  /* 2. Las entregas que reparte otro no son paradas. */
  const e = await pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), ent = ps.filter((p) => p.tipo === 'entrega');
    const otros = (d.pedidos || []).filter((p) => !p.red && !_mvLleva(d, p));
    return { ent: ent.length, entDeOtro: ent.filter((p) => !_mvLleva(d, p.p)).length, otros: otros.length,
      otrosParada: otros.filter((p) => ps.some((x) => x.tipo === 'entrega' && x.p && x.p.k === p.k)).length };
  });
  console.log('         entregas: ' + JSON.stringify(e));
  chk('Entregas: ninguna parada «Entregar a» de un pedido que reparte otro (' + e.otros + ' de RUTA mirados)', e.entDeOtro === 0 && e.otrosParada === 0, e);

  /* 3. Casa por los hechos (con el stock de verdad). */
  const k = await pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia), P = ps.filter((p) => p.tipo === 'casa')[0];
    return P ? { tilde: !!tics[P.id + '||listo'], listo: _mvPasoListo(P, tics), sinSobra: _mvCasaSinSobrante(), rec: P.provs.every((v) => v.rec), sug: _mvCasaFilas(d, P).filter((f) => f.sug > 0).length } : { sin: true };
  });
  console.log('         casa: ' + JSON.stringify(k));
  chk('Casa: hecha ⇔ recibido todo y nada pasa del ideal (o el tilde)', !k.sin && k.listo === (k.tilde || (k.rec && k.sinSobra)) && (k.sinSobra === (k.sug === 0)), k);

  /* 4. Terminado: el ideal de todo, alto (solo en esta página) y contado todo hoy. */
  const t = await pg.evaluate(() => {
    const d = _mv.d, C = _mv.cat.productos;
    Object.keys(C).forEach((p) => (C[p] || []).forEach((x) => { if (x) x.idl = { ustariz: 99999 }; }));
    if (d.contados) { const ps = _mvPasos(d); ps.filter((p) => p.tipo === 'contar').forEach((P) => P.filas.forEach((f) => { d.contados[f.a + '|ustariz'] = Date.now(); })); }
    const ps = _mvPasos(d), tics = _mvTics(d.dia), H = _mvHoja(d, ps, tics);
    const pend = H.idx.concat(H.despues).filter((j) => !_mvPasoListo(ps[j], tics)).map((j) => ps[j].id);
    mvRender(true); _mvContar();
    const b = document.getElementById('mvBody'), linea = b.querySelector('.mv-fin-linea');
    return { pend, espera: _mvEspera(d).length, hoy: H.hoy, fin: _mvHojaTerminada(d, ps, tics, H), linea: linea ? linea.innerText.replace(/\s+/g, ' ') : null,
      pasosVisibles: b.querySelectorAll('.mv-paso').length, badge: (document.getElementById('tabViernesCount') || {}).textContent };
  });
  console.log('         terminado: ' + JSON.stringify(t));
  if (t.pend.length || t.espera || !t.hoy) console.log('         (lo que sigue pendiente es un hecho que todavía no pasó: ' + JSON.stringify(t.pend) + ')');
  chk('Terminado: sin paradas pendientes, una línea «Recorrido de hoy terminado»', (t.pend.length || t.espera || !t.hoy) ? !t.linea : (t.fin && /^Recorrido de hoy terminado/.test(t.linea || '')), t);
  chk('Terminado: el contador de la pestaña sin número', (t.pend.length || t.espera || !t.hoy) || t.badge === '', t.badge);
  await pg.screenshot({ path: (process.env.OUT ? process.env.OUT + '/' : '') + 'recorrido_terminado_' + ANCHO + '.png' });
  if (t.linea) {
    await pg.click('.mv-fin-linea');
    await T(400);
    const v = await pg.evaluate(() => ({ linea: !!document.querySelector('#mvBody .mv-fin-linea'), txt: (document.getElementById('mvBody') || {}).innerText || '' }));
    chk('Ver: abre la hoja con «Plegar»', !v.linea && /Plegar/.test(v.txt) && /Parada \d+ de \d+/.test(v.txt), v.txt.slice(0, 200));
    await pg.evaluate(() => { const b = [...document.querySelectorAll('#mvBody button')].filter((x) => /Plegar/.test(x.innerText))[0]; if (b) b.click(); });
    await T(400);
    chk('Plegar: vuelve a la línea', await pg.evaluate(() => !!document.querySelector('#mvBody .mv-fin-linea')));
  }
  chk('sin errores de página', !err.length, err);
  console.log((mal ? 'MAL ' : 'OK ') + ok + ' ok · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
