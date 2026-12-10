/* COMPRAS › «CAMBIAR EL PEDIDO A X»: TOQUES SEGUIDOS Y EL DÍA QUE LLEGA (10/12/2026, Organizador).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [W=390] [PROV="Le Unike"] [PROD=SE]
     node _tools/pruebas/probar_cambiar_pedido_toques.js
   1) Dos toques reales seguidos en el «+» de un producto de abajo (scrolleado) suman 2 en ESE producto y en ningún otro,
      y la hoja no vuelve arriba. Con la versión anterior cada «+» rearmaba el modal: el scroll volvía a 0 y el segundo
      toque caía en otra fila (dos toques en Espinaca terminaron en Cordero).
   2) «Llega el …» es el día de sus OC (llega_el) y nunca una fecha que ya pasó (decía «vie 04/12» con OC del 11/12).
   No guarda nada: la directa compra_ajustar_pedido_directo se corta con route y además nunca se toca «Guardar». */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const PROV = process.env.PROV || 'Le Unike', PROD = process.env.PROD || 'Espinaca';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: Number(process.env.H || 600) }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){} window.alert=function(){}; window.prompt=function(){return null;};`
    + sbses(process.env.SBSES, 'luqui', []));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }   // la vuelta atrás: APP=app_viejo_tmp.html
  let guardo = 0;
  await ctx.route(/compra_ajustar_pedido_directo/, (r) => { guardo++; r.fulfill({ status: 500, body: '{"message":"prueba: cortado"}' }); });
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('proveedores'));
  await pg.waitForFunction((p) => typeof _ocsRecibibles === 'function' && _ocsRecibibles(p).some((oc) => oc.est === 'Pedido'), PROV, { timeout: 90000 }).catch(() => null);
  await pg.waitForFunction(() => typeof _comprasLlegadasYa === 'function' && !!_comprasLlegadasYa(), null, { timeout: 30000 }).catch(() => null);
  await pg.waitForTimeout(1500);
  await pg.evaluate((p) => abaCpAbrir(p), PROV);
  await pg.waitForSelector('#abaCpOverlay.show .cp-f', { timeout: 15000 });
  const filas = await pg.evaluate(() => [...document.querySelectorAll('#abaCpOverlay .cp-f')].map((f) => ({ a: f.querySelector('input').getAttribute('aria-label'), q: Number(f.querySelector('input').value) })));
  console.log('     ' + filas.length + ' renglones en el pedido a ' + PROV);
  const antes = filas.find((f) => f.a.indexOf(PROD) >= 0);
  chk('el producto está en el modal', !!antes, filas.map((f) => f.a));
  if (!antes) { await br.close(); console.log('\n' + ok + ' ok · ' + mal + ' MAL'); process.exit(1); }
  /* Que el producto quede abajo de todo: la hoja scrolleada, como Lucas cuando busca Espinaca. */
  await pg.evaluate((a) => {
    const sh = document.querySelector('#abaCpOverlay .prog-sheet'), f = [...sh.querySelectorAll('.cp-f')].find((x) => (x.querySelector('input').getAttribute('aria-label') || '').indexOf(a) >= 0);
    sh.scrollTop = Math.max(0, f.offsetTop - sh.clientHeight + 260);
  }, PROD);
  await pg.waitForTimeout(300);
  const pos = await pg.evaluate((a) => {
    const sh = document.querySelector('#abaCpOverlay .prog-sheet'), f = [...sh.querySelectorAll('.cp-f')].find((x) => (x.querySelector('input').getAttribute('aria-label') || '').indexOf(a) >= 0);
    const b = f.querySelector('button[aria-label="Uno más"]').getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, st: sh.scrollTop };
  }, PROD);
  console.log('     «+» de ' + PROD + ' en (' + Math.round(pos.x) + ', ' + Math.round(pos.y) + '), hoja scrolleada ' + pos.st + ' px');
  chk('la hoja quedó scrolleada (si no, la prueba no muerde)', pos.st > 0, pos);
  await pg.touchscreen.tap(pos.x, pos.y);
  await pg.waitForTimeout(180);
  await pg.touchscreen.tap(pos.x, pos.y);
  await pg.waitForTimeout(500);
  const desp = await pg.evaluate(() => ({ st: document.querySelector('#abaCpOverlay .prog-sheet').scrollTop,
    filas: [...document.querySelectorAll('#abaCpOverlay .cp-f')].map((f) => ({ a: f.querySelector('input').getAttribute('aria-label'), q: Number(f.querySelector('input').value) })),
    res: (document.querySelector('#abaCpOverlay .cp-res') || {}).textContent }));
  const d = desp.filas.find((f) => f.a.indexOf(PROD) >= 0), otros = desp.filas.filter((f) => f.a.indexOf(PROD) < 0 && f.q !== (filas.find((x) => x.a === f.a) || { q: f.q }).q);
  chk('dos toques seguidos suman 2 en ' + PROD, d && d.q === antes.q + 2, { antes: antes.q, despues: d && d.q });
  chk('ningún otro producto cambió', otros.length === 0, otros);
  chk('la hoja no volvió arriba', Math.abs(desp.st - pos.st) < 2, { antes: pos.st, despues: desp.st });
  chk('el pie dice el cambio', /\+2/.test(desp.res || ''), desp.res);
  /* «−» una vez: vuelve a 1 de más, el botón sigue en su lugar */
  const posM = await pg.evaluate((a) => { const f = [...document.querySelectorAll('#abaCpOverlay .cp-f')].find((x) => (x.querySelector('input').getAttribute('aria-label') || '').indexOf(a) >= 0);
    const b = f.querySelector('button[aria-label="Uno menos"]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, PROD);
  await pg.touchscreen.tap(posM.x, posM.y); await pg.waitForTimeout(300);
  const q3 = await pg.evaluate((a) => Number([...document.querySelectorAll('#abaCpOverlay .cp-f')].find((x) => (x.querySelector('input').getAttribute('aria-label') || '').indexOf(a) >= 0).querySelector('input').value), PROD);
  chk('«−» resta 1 en el mismo producto', q3 === antes.q + 1, q3);
  /* 2) el día */
  const dia = await pg.evaluate((p) => { const l = _comprasLlegadasYa(), lp = l && l.llegan && l.llegan[p];
    const hoy = new Date(), iso = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + String(hoy.getDate()).padStart(2, '0');
    return { sub: document.querySelector('#abaCpOverlay .cp-sub').textContent, llega: lp && lp.llega, hoy: iso,
             esperado: lp && lp.llega && String(lp.llega).slice(0, 10) >= iso ? (_diasHasta(String(lp.llega).slice(0, 10)) === 0 ? 'Llega hoy' : _diasHasta(String(lp.llega).slice(0, 10)) === 1 ? 'Llega mañana' : 'Llega el ' + _labelDia(String(lp.llega).slice(0, 10)).toLowerCase()) : '' }; }, PROV);
  console.log('     cp-sub: «' + dia.sub + '» · llega_el ' + dia.llega + ' · hoy ' + dia.hoy);
  chk('«Llega…» es el día de sus OC', dia.esperado ? dia.sub.indexOf(dia.esperado) === 0 : !/Llega/.test(dia.sub), dia);
  chk('no muestra una fecha que ya pasó', !/04\/12|03\/11|27\/11/.test(dia.sub), dia.sub);
  await pg.evaluate(() => abaCpCerrar());
  chk('no se guardó nada', guardo === 0, guardo);
  chk('sin errores en la página', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
