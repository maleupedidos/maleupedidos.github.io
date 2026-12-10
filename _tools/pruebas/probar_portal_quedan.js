/* MI PORTAL › EL AUTOPEDIDO VE LO QUE QUEDA (10/12/2026, 1139; Tadeo 15:42 por el Organizador).
     PW=<playwright-core> SBSES=<sesion_prueba.py crear … lou vendedor> BASE=<app.html> [W=390] [USU=lou] [NOMBRE="Lourdes Thomas"]
     node _tools/pruebas/probar_portal_quedan.js
   Como el representante, con la sesión de la base en SOLO LECTURA (sbses_guarda): el alta se corta en la página y se lee
   de window.__bloqueados. No se crea ningún pedido.
   1) Con la entrega en la semana de la búsqueda que ya se pidió, cada producto limitado dice «Quedan N» (lo que contesta
      red_stock_semana_pantalla) y los de 0, «Sin stock para el viernes … · pedilo para el viernes …».
   2) Toques reales en «+»: llega hasta N; el siguiente ofrece pasar el pedido al viernes siguiente. «No» deja N; «Sí»
      cambia la fecha, saca el límite y suma.
   3) Volver a la fecha limitada con más de lo que queda: «Enviar» no sale y lo dice.
   4) Dentro de lo que queda, el alta sale (cortada por la guarda) con esa fecha y esa cantidad.
   Con la versión anterior (APP=…) no hay «Quedan» ni tope: 1 y 2 dan MAL. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const USU = process.env.USU || 'lou', NOMBRE = process.env.NOMBRE || 'Lourdes Thomas';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 400) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'vendedor',nombre:${JSON.stringify(NOMBRE)},ts:Date.now(),tabs:['miportal']}));}catch(e){} window.alert=function(){}; window.prompt=function(){return null;};`
    + sbses(process.env.SBSES, USU, []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  let respuesta = null, dialogos = [];
  pg.on('dialog', (d) => { dialogos.push(d.message()); d[respuesta ? 'accept' : 'dismiss']().catch(() => {}); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => { try { go('miportal'); } catch (e) {} });
  await pg.waitForFunction(() => typeof showNuevoPedido === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => showNuevoPedido());
  const fecha = await pg.evaluate(() => document.querySelector('#f-dia').value);
  console.log('     fecha por defecto: ' + fecha);
  /* RED_QUEDAN en window es una copia vieja (la sub-app publica sus globales al arrancar): todo se mide en el DOM. */
  await pg.waitForFunction(() => [...document.querySelectorAll('#pg-miportal .prod-queda')].some((e) => e.textContent), null, { timeout: 30000 }).catch(() => null);
  await pg.waitForTimeout(500);
  const est = await pg.evaluate(() => {
    const filas = [...document.querySelectorAll('#pg-miportal .prod-row')].map((r) => ({ n: r.querySelector('.prod-name').textContent,
      id: Number((r.querySelector('.qty-btn[onclick*=",1)"]') || { getAttribute: () => '' }).getAttribute('onclick').replace(/\D+/g, ' ').trim().split(' ')[0]),
      q: (r.querySelector('.prod-queda') || {}).textContent || '' }));
    const sinT = (filas.find((x) => /pedilo para el/.test(x.q)) || {}).q || '', m = /pedilo para el \S+ (\d\d)\/(\d\d)/.exec(sinT);
    return { lim: filas.some((x) => x.q), proxima: m ? '2026-' + m[2] + '-' + m[1] : '', filas };
  });
  console.log('     ' + est.filas.length + ' productos; con «Quedan»/«Sin stock»: ' + est.filas.filter((f) => f.q).length);
  est.filas.forEach((f) => console.log('       · ' + f.n + ': ' + (f.q || '(sin límite)')));
  chk('la entrega del ' + fecha + ' viene limitada', est.lim === true, { lim: est.lim, proxima: est.proxima });
  const conQ = est.filas.filter((f) => /^Quedan \d+|^Queda 1/.test(f.q)).map((f) => Object.assign(f, { n0: Number((f.q.match(/\d+/) || [0])[0]) }));
  chk('hay productos con «Quedan N»', conQ.length > 0);
  const sin = est.filas.filter((f) => /^Sin stock/.test(f.q));
  if (sin.length) chk('el de 0 ofrece el viernes siguiente', /pedilo para el viernes/.test(sin[0].q), sin[0]);
  conQ.sort((a, b) => a.n0 - b.n0);
  const P = conQ.find((f) => f.n0 >= 2 && f.n0 <= 6) || conQ[0];
  if (!P) { await br.close(); console.log('\n' + ok + ' ok · ' + (mal + 1) + ' MAL'); process.exit(1); }
  console.log('     producto de la prueba: ' + P.n + ' (quedan ' + P.n0 + ')');
  const mas = pg.locator('#pg-miportal .qty-btn[onclick="changeQty(' + P.id + ',1)"]');
  const qty = () => pg.evaluate((id) => Number(document.querySelector('#qty-' + id).textContent), P.id);
  for (let i = 0; i < P.n0; i++) { await mas.tap(); await pg.waitForTimeout(120); }
  chk('llega hasta lo que queda', await qty() === P.n0, await qty());
  chk('dice «No quedan más»', /No quedan más/.test(await pg.evaluate((id) => document.querySelector('#queda-' + id).textContent, P.id)));
  respuesta = false; dialogos = [];
  await mas.tap(); await pg.waitForTimeout(400);
  chk('uno más ofrece el viernes siguiente', dialogos.length === 1 && /Pasamos este pedido al viernes/.test(dialogos[0]), dialogos);
  chk('con «No» queda en lo que había', await qty() === P.n0, await qty());
  /* 3) Enviar con lo que queda y la fecha limitada: el alta sale (cortada) con esa fecha */
  await pg.locator('#f-cliente').fill('PRUEBA Robot portal');
  await pg.locator('#f-telefono').fill('11 0000-0000');
  if (!(await pg.locator('#f-barrio').inputValue())) await pg.locator('#f-barrio').fill('Tortugas');
  await pg.locator('#f-lote').fill('999');
  await pg.locator('#pg-miportal .pago-opt[data-val="Transferencia"]').tap();
  await pg.waitForTimeout(1500);   // «¿cómo nos conoció?» pregunta a la base si la casa es nueva
  const con = pg.locator('#fld-conocio button:visible').first();
  if (await con.count()) await con.tap().catch(() => {});
  respuesta = true; dialogos = [];
  /* 2b) «Sí»: pasa al viernes siguiente sin límite */
  await mas.tap(); await pg.waitForTimeout(2500);
  const f2 = await pg.evaluate(() => document.querySelector('#f-dia').value);
  chk('con «Sí» el pedido pasa a ' + est.proxima, f2 === est.proxima, f2);
  chk('y suma el que faltaba', await qty() === P.n0 + 1, await qty());
  await pg.waitForTimeout(1500);
  chk('el viernes siguiente no tiene límite', await pg.evaluate(() => ![...document.querySelectorAll('#pg-miportal .prod-queda')].some((e) => e.textContent)));
  /* 3) Volver a la fecha limitada con más de lo que queda: Enviar no sale */
  await pg.evaluate((f) => { const fd = document.querySelector('#f-dia'); fd.value = f; fd.dispatchEvent(new Event('change')); }, fecha);
  await pg.waitForFunction(() => [...document.querySelectorAll('#pg-miportal .prod-queda')].some((e) => e.textContent), null, { timeout: 15000 }).catch(() => null);
  const antes = await pg.evaluate(() => window.__bloqueados.length);
  await pg.locator('#btn-enviar').tap().catch(() => {});
  await pg.waitForTimeout(1500);
  const blq = await pg.evaluate(() => window.__bloqueados.slice());
  chk('con más de lo que queda no sale el alta', blq.length === antes, blq.slice(antes));
  chk('y lo dice al lado del producto', /sacá 1/.test(await pg.evaluate((id) => document.querySelector('#queda-' + id).textContent, P.id)),
      await pg.evaluate((id) => document.querySelector('#queda-' + id).textContent, P.id));
  /* 4) bajarlo a lo que queda: sale (y la guarda lo corta) */
  await pg.locator('#pg-miportal .qty-btn[onclick="changeQty(' + P.id + ',-1)"]').tap(); await pg.waitForTimeout(300);
  await pg.locator('#btn-enviar').tap().catch(() => {});
  await pg.waitForTimeout(4000);
  const blq2 = await pg.evaluate(() => window.__bloqueados.slice());
  const alta = blq2.slice(antes).join(' | ');
  console.log('     lo que intentó salir: ' + alta.slice(0, 300));
  chk('dentro de lo que queda, el alta intenta salir (y la guarda la corta)', blq2.length > antes, blq2.slice(antes));
  chk('sin errores en la página', err.length === 0, err);
  try { await pg.evaluate(() => { try { _redApGuardar([]); } catch (e) {} }); } catch (e) {}
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
