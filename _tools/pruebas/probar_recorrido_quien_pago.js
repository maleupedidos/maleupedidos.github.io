/* RUTA › RECORRIDO: QUIÉN BUSCA CADA PARADA Y CÓMO SE PAGA (10/12/2026, 1141/1142; Organizador 16:22/16:25).
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [APP=<app viejo>]
     node _tools/pruebas/probar_recorrido_quien_pago.js
   Las sesiones de prueba leen la partición prueba de recorrido_quien: sembrar antes Cuverry → tadeo para el día del
   recorrido (prueba = true). Mide en la pantalla de verdad:
   - Carmín: «se puede pagar al retirar o hasta 7 días»; sin «Pagás al retirar»; a Lucas sin botón de pagar y «lo decide
     Tadeo»; a Tadeo con «Pagar ahora».
   - Cuverry: «Lo busca» con Tadeo marcado. A Lucas no le traba la hoja ni suma al contador; a Tadeo sí.
   - Tocar «Tadeo» en Carmín: manda mv_quien_busca (servida por la prueba, nunca llega a la base) y la parada lo dice. */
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
  let mandado = null;
  await ctx.route(/\/rest\/v1\/rpc\/mv_quien_busca/, (r) => { mandado = JSON.parse(r.request().postData() || '{}'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quien: {} }) }); });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});localStorage.setItem('mv_siempre','1');}catch(e){} window.alert=function(){}; window.confirm=function(){return true;};` + sbses(process.env.SBSES, USU, ['mv_quien_busca']));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.click('.tab[data-tab="viernes"]');
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.pagoProv, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1000);
  const ir = async (re) => pg.evaluate((s) => { const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => (p.tipo === 'prov' || p.tipo === 'carne') && new RegExp(s, 'i').test(p.prov)); if (j >= 0) mvIr(j); return j >= 0 ? { j, tipo: ps[j].tipo, prov: ps[j].prov } : null; }, re);
  const ver = async () => pg.evaluate(() => { const b = document.getElementById('mvBody'); return { txt: b.innerText,
    quien: [...b.querySelectorAll('.mv-quien-b')].map((x) => x.textContent + (x.classList.contains('on') ? '*' : '')),
    pagar: [...b.querySelectorAll('.mv-pagar button')].map((x) => x.textContent) }; });
  console.log('     día del recorrido ' + await pg.evaluate(() => _mv.d.dia) + ' · como ' + USU + ' · quien: ' + JSON.stringify(await pg.evaluate(() => _mv.d.pagoProv && _mv.d.pagoProv.quien)));
  /* Carmín */
  const c = await ir('carm');
  chk('hay parada de Carmín', !!c, c);
  await pg.waitForTimeout(400);
  let v = await ver();
  chk('Carmín: «se puede pagar al retirar o hasta 7 días»', /hasta 7 días/.test(v.txt) && !/Pagás al retirar/.test(v.txt), v.txt.match(/.*pag.*/gi));
  if (USU === 'tadeo') chk('Tadeo: botón «Pagar ahora»', v.pagar.indexOf('Pagar ahora') >= 0 && v.pagar.indexOf('Pagar al retirar') < 0, v.pagar);
  else chk('Lucas: sin botón de pagar y «el pago lo decide Tadeo»', v.pagar.length === 0 && /lo decide Tadeo/.test(v.txt), v.pagar);
  chk('Carmín: «Lo busca» Lucas marcado', v.quien.join() === 'Lucas*,Tadeo', v.quien);
  /* Cuverry */
  const cu = await ir('cuverry');
  chk('hay parada de Cuverry', !!cu, cu);
  if (cu) {
    await pg.waitForTimeout(400); v = await ver();
    chk('Cuverry: «Lo busca» Tadeo marcado, «a la mañana»', v.quien.join() === 'Lucas,Tadeo*' && /a la mañana/.test(v.txt), [v.quien, (v.txt.match(/a la mañana.*/) || [''])[0]]);
    const tr = await pg.evaluate(() => { const ps = _mvPasos(_mv.d), t = _mvTics(_mv.d.dia), p = ps.find((x) => /cuverry/i.test(x.prov || '')); return { traba: _mvTraba(p, t), listo: _mvPasoListo(p, t) }; });
    if (USU === 'tadeo') chk('a Tadeo Cuverry le cuenta (traba si no está hecha)', tr.traba === !tr.listo, tr);
    else chk('a Lucas Cuverry NO le cuenta como pendiente', tr.traba === false, tr);
    const li = await pg.evaluate(() => [...document.querySelectorAll('#mvBody .mv-todos li')].map((x) => x.textContent).filter((t) => /cuverry/i.test(t)));
    chk('en la hoja de ruta dice «lo busca Tadeo»', li.some((t) => /lo busca Tadeo/.test(t)), li);
  }
  /* Tocar «Tadeo» en Carmín */
  await ir('carm'); await pg.waitForTimeout(400);
  const bt = await pg.$('#mvBody .mv-quien-b:not(.on)');
  if (W < 800) { const b = await bt.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await bt.click();
  await pg.waitForTimeout(1200);
  await ir('carm'); await pg.waitForTimeout(400);   /* a Lucas, una parada que pasa a Tadeo deja de ser la suya: se vuelve a ella */
  v = await ver();
  chk('tocar «Tadeo» manda quién busca con el día y el proveedor', !!mandado && mandado.p && mandado.p.quien === 'tadeo' && /carm/i.test(mandado.p.prov) && /^\d{4}-\d{2}-\d{2}$/.test(mandado.p.dia), mandado);
  chk('y la parada queda con Tadeo marcado', v.quien.join() === 'Lucas,Tadeo*', v.quien);
  const desb = await pg.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('#mvBody *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }).length; });
  chk('nada se sale de la pantalla a ' + W, desb === 0, desb);
  chk('no se escribió nada real', (await pg.evaluate(() => (window.__bloqueados || []).filter((x) => /quien|tild|dar|recib|compra|pago|stock|bolsa|entreg|conteo_guardar|directo/i.test(x)))).length === 0, await pg.evaluate(() => (window.__bloqueados || []).filter((x) => /quien|tild|dar|recib|compra|pago|stock|bolsa|entreg|directo/i.test(x))));
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
