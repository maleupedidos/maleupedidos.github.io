/* RUTA › RECORRIDO: ANTES DE SACAR, EL STOCK DEL FREEZER (p02b, 10/12/2026; Organizador 16:22).
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [APP=<app viejo>]
     node _tools/pruebas/probar_recorrido_control.js
   Mide en la pantalla de verdad, sin escribir nada:
   - Cada freezer con algo para sacar dice cuándo se contó por última vez y qué falta contar en este recorrido.
   - Con todo contado (armado en la pantalla, sobre `_mv.d.contados`), «Stock al día».
   - «Contar lo que saco de acá» abre «Contá y recibí» en ESE depósito (no se guarda nada). */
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
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^(mv_|cyr_)/.test(k))localStorage.removeItem(k);});localStorage.setItem('mv_siempre','1');}catch(e){} window.alert=function(){}; window.confirm=function(){return true;};` + sbses(process.env.SBSES, USU, []));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.click('.tab[data-tab="viernes"]');
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.contados, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1000);
  const ir = async (id) => pg.evaluate((x) => { const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => p.id === x); if (j >= 0) mvIr(j); return j >= 0 ? ps[j].filas.length : -1; }, id);
  const ver = async () => pg.evaluate(() => { const c = document.querySelector('#mvBody .mv-control'); return c ? { txt: c.innerText, ok: c.classList.contains('ok'), bt: !!c.querySelector('button') } : null; });
  console.log('     día del recorrido ' + await pg.evaluate(() => _mv.d.dia) + ' · como ' + USU + ' · conteos en d.contados: ' + await pg.evaluate(() => Object.keys(_mv.d.contados || {}).length));
  for (const dep of ['dep:ustariz', 'dep:moresco']) {
    const n = await ir(dep); await pg.waitForTimeout(400);
    if (n <= 0) { console.log('     ' + dep + ': nada para sacar (' + n + ')'); continue; }
    const v = await ver();
    chk(dep + ': avisa cuándo se contó y qué falta contar antes de sacar', !!v && !v.ok && /se contó por última vez el|no tiene conteos/.test(v.txt) && /Falta contar en este recorrido/.test(v.txt) && v.bt, v && v.txt.slice(0, 200));
  }
  /* Todo contado hoy: verde */
  await pg.evaluate(() => { const d = _mv.d; d._c = d.contados; const c = Object.assign({}, d.contados); _mvPasos(d).forEach((p) => { if (p.tipo === 'dep') p.filas.forEach((f) => { c[f.a + '|' + p.id.slice(4)] = Date.now(); }); }); d.contados = c; });
  await ir('dep:ustariz'); await pg.waitForTimeout(400);
  let v = await ver();
  chk('con todo contado en este recorrido: «Stock al día»', !!v && v.ok && /Stock al día/.test(v.txt), v);
  await pg.evaluate(() => { _mv.d.contados = _mv.d._c; delete _mv.d._c; });
  await ir('dep:ustariz'); await pg.waitForTimeout(400);
  const desb = await pg.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('#mvBody *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }).length; });
  chk('nada se sale de la pantalla a ' + W, desb === 0, desb);
  if (process.env.SHOT) { await pg.evaluate(() => { const c = document.querySelector('#mvBody .mv-control'); if (c) c.scrollIntoView({ block: 'center' }); }); await pg.screenshot({ path: process.env.SHOT }); }
  /* Tocar «Contar lo que saco de acá» */
  const el = await pg.$('#mvBody .mv-control button');
  if (el) {
    await el.scrollIntoViewIfNeeded();
    if (W < 800) { const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await el.click();
    await pg.waitForTimeout(2500);
    const r = await pg.evaluate(() => { const o = document.getElementById('cyrOv'); return { vis: !!(o && !o.hidden && o.getBoundingClientRect().height > 0 && getComputedStyle(o).display !== 'none'), dep: window._CYR ? _CYR.dep : (typeof _CYR !== 'undefined' && _CYR ? _CYR.dep : ''), n: window._CYR ? _CYR.abbrs.length : null }; });
    chk('«Contar lo que saco de acá» abre «Contá y recibí» en el Depósito Ustariz', r.vis, r);
  } else chk('«Contar lo que saco de acá» abre «Contá y recibí» en el Depósito Ustariz', false, 'sin botón');
  chk('no se escribió nada real', (await pg.evaluate(() => (window.__bloqueados || []).filter((x) => /contar|tild|dar|recib|stock_|bolsa|entreg|guardar|directo/i.test(x)))).length === 0, await pg.evaluate(() => window.__bloqueados || []));
  chk('sin errores de JS', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
