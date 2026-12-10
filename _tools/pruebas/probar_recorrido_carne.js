/* RUTA › RECORRIDO: LA PARADA DE CARNE (10/12/2026, 1143; Organizador 16:22/16:25, puntos 3 y 4).
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [APP=<app viejo>]
     node _tools/pruebas/probar_recorrido_carne.js
   Mide en la pantalla de verdad, como luqui y sin escribir nada:
   - Carmín muestra lo que va por unidad (OC de chorizo y morcilla) con su número, sin pesar.
   - Un pedido de carne («Pedida») NO deja la parada lista: muestra lo pedido y pide el remito.
   - Con el remito («Recibida») la parada queda lista aunque falte pesar; pesar es otro paso.
   - Tocar «Cargar el remito» abre Compras con el formulario de la carne de Carmín (no guarda nada).
   Los dos casos de pedido/remito se arman en la pantalla (sobre `_mv.d`), no en la base. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390), USU = process.env.USU || 'luqui';
const NOM = USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});localStorage.setItem('mv_siempre','1');}catch(e){} window.alert=function(){}; window.confirm=function(){return true;};` + sbses(process.env.SBSES, USU, []));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.click('.tab[data-tab="viernes"]');
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.carne, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1000);
  const ir = async () => pg.evaluate(() => { const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => p.tipo === 'carne' && /carm/i.test(p.prov)); if (j >= 0) mvIr(j); return j; });
  const ver = async () => pg.evaluate(() => {
    const ps = _mvPasos(_mv.d), P = ps.find((p) => p.tipo === 'carne' && /carm/i.test(p.prov)), b = document.getElementById('mvBody');
    const pie = [...document.querySelectorAll('#mvBody .mv-accion, #mvPie .mv-accion, .mv-accion')].filter((x) => x.offsetParent).map((x) => x.textContent.trim());
    return { txt: b.innerText, listo: P ? _mvPasoListo(P, _mvTics(_mv.d.dia)) : null, pie, ocs: P && P.ocs ? P.ocs.map((o) => o.oc) : null };
  });
  console.log('     día del recorrido ' + await pg.evaluate(() => _mv.d.dia) + ' · como ' + USU + ' · ocs de la base: ' + JSON.stringify(await pg.evaluate(() => (_mv.d.carne.ocs || []).map((o) => o.oc + ' ' + o.nom + ' ' + o.est))));
  const j = await ir();
  chk('hay parada de carne de Carmín', j >= 0, j);
  await pg.waitForTimeout(400);
  let v = await ver();
  chk('Carmín: «Por unidad (no se pesa)» con chorizo OC-10173 y morcilla OC-10174', /Por unidad \(no se pesa\)/.test(v.txt) && /Chorizo[\s\S]*OC-10173/.test(v.txt) && /Morcilla[\s\S]*OC-10174/.test(v.txt), v.ocs);
  const real = await pg.evaluate(() => (_mv.d.carne.compras || []).filter((c) => /carm/i.test(c.prov)).map((c) => c.id + ' ' + c.estado));
  console.log('     compras de carne reales en la semana: ' + JSON.stringify(real));
  if (!real.length) {
    chk('sin remito: la parada no está lista y el pie dice «Cargar el remito»', v.listo === false && v.pie.indexOf('Cargar el remito') >= 0 && /cargá el remito/.test(v.txt), [v.listo, v.pie]);
  }
  /* Un pedido de carne («Pedida»): no es el remito */
  await pg.evaluate(() => { const c = _mv.d.carne; c._real = c.compras; c.compras = [{ id: 'CC-PRUEBA', prov: 'Carmín y Fuegos', fecha: _mv.d.dia, estado: 'Pedida', total: null, lineas: [{ a: 'Vac', corte: 'Vacío', kg: 0, kgPed: 10 }], piezas: {} }]; });
  await ir(); await pg.waitForTimeout(400); v = await ver();
  chk('con un PEDIDO de carne la parada NO queda lista y muestra lo pedido', v.listo === false && /Lo pedido \(CC-PRUEBA\)/.test(v.txt) && v.pie.indexOf('Cargar el remito') >= 0, [v.listo, v.pie, (v.txt.match(/Lo pedido.*/) || [''])[0]]);
  /* El remito («Recibida»), sin pesar todavía: lista igual */
  await pg.evaluate(() => { _mv.d.carne.compras = [{ id: 'CC-PRUEBA', prov: 'Carmín y Fuegos', fecha: _mv.d.dia, estado: 'Recibida', total: 1000, lineas: [{ a: 'Vac', corte: 'Vacío', kg: 10 }], piezas: {} }]; });
  await ir(); await pg.waitForTimeout(400); v = await ver();
  chk('con el REMITO cargada y lista aunque falte pesar («falta pesar»)', v.listo === true && /Remito cargado: CC-PRUEBA/.test(v.txt) && /falta pesar/.test(v.txt) && /Pesar las piezas/.test(v.txt), [v.listo, (v.txt.match(/Remito cargado.*/) || [''])[0]]);
  await pg.evaluate(() => { const c = _mv.d.carne; c.compras = c._real; delete c._real; });
  await ir(); await pg.waitForTimeout(400);
  const desb = await pg.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('#mvBody *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }).length; });
  chk('nada se sale de la pantalla a ' + W, desb === 0, desb);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: false });
  /* Tocar «Cargar el remito» (si todavía no hay remito real) */
  if (!real.length) {
    const bt = (await pg.$$('.mv-accion')).length ? await pg.evaluateHandle(() => [...document.querySelectorAll('.mv-accion')].find((x) => x.offsetParent && /Cargar el remito/.test(x.textContent))) : null;
    const el = bt && bt.asElement();
    if (el) {
      await el.scrollIntoViewIfNeeded();
      if (W < 800) { const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await el.click();
      await pg.waitForFunction(() => { const f = document.getElementById('abaCcFormIn'); return f && f.offsetParent; }, null, { timeout: 30000 }).catch(() => null);
      const r = await pg.evaluate(() => { const f = document.getElementById('abaCcFormIn'), s = document.getElementById('abaCcProv') || document.querySelector('#abaCcFormIn select'); return { vis: !!(f && f.offsetParent), prov: s ? s.value : '', txt: f ? f.innerText.slice(0, 120) : '' }; });
      chk('tocar «Cargar el remito» abre Compras con el formulario de Carmín', r.vis && /carm/i.test(r.prov + r.txt), r);
    } else chk('tocar «Cargar el remito» abre Compras con el formulario de Carmín', false, 'no encontré el botón');
  }
  chk('no se escribió nada real', (await pg.evaluate(() => (window.__bloqueados || []).filter((x) => /quien|tild|dar|recib|compra|pago|stock|bolsa|entreg|conteo_guardar|directo|carne_/i.test(x)))).length === 0, await pg.evaluate(() => window.__bloqueados || []));
  chk('sin errores de JS', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
