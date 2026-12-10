/* RUTA › RECORRIDO: LA NOCHE ANTERIOR ES UNA VISTA PREVIA; EL DÍA DEL RECORRIDO ARRANCA EN LA PARADA 1 (10/12/2026,
   Organizador CRM 20:10; Tadeo: «hoy jueves 10/12 si miro esto hoy no debería aparecerme todo el recorrido de mañana»).
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390]
     [JUEVES=2026-12-10T21:00:00-03:00] [VIERNES=2026-12-11T07:00:00-03:00] [DIA=2026-12-11]
     node _tools/pruebas/probar_recorrido_previa.js
   Siembra `mv_paso_<DIA>` = 9 (la bolsa de Lou que el Organizador dejó abierta la noche anterior) y mide, contra la base:
   - JUEVES: título «Mañana, viernes 11/12 · N paradas», N paradas en la lista, cada una con su resumen y el detalle plegado
     (se abre al tocar); sin barra, sin «Parada N de M», sin pie de acciones, sin ↑↓ y sin «Salgo hoy» a la vista (está
     plegado en «¿Salís antes?»); lo hecho antes (la carne cargada) arriba, tildado, y no cuenta.
   - VIERNES: el recorrido en curso, «Parada 1 de N» (la parada 9 elegida el jueves no vale), con la barra y el pie.
   Solo lectura: la guarda corta toda escritura. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390), USU = process.env.USU || 'luqui';
const DIA = process.env.DIA || '2026-12-11';
const JUE = process.env.JUEVES || '2026-12-10T21:00:00-03:00', VIE = process.env.VIERNES || '2026-12-11T07:00:00-03:00';
const NOM = USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined && !c ? '  ' + JSON.stringify(d).slice(0, 600) : '')); return !!c; };
async function abrir(br, reloj) {
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } }));
  await ctx.clock.install({ time: new Date(reloj) });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});localStorage.setItem('mv_paso_${DIA}','9');}catch(e){} window.alert=function(m){(window.__al=window.__al||[]).push(String(m));}; window.confirm=function(){return false;};`
    + sbses(process.env.SBSES, USU, []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { try { _mv.entroAMano = true; } catch (e) {} switchTab('viernes'); });
  await pg.waitForFunction(() => window._mv && _mv.d && document.querySelector('#mvBody .mv-top'), null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1500);
  return { ctx, pg, err };
}
const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility && e.checkVisibility()).length;
(async () => {
  const br = await pw.chromium.launch();
  /* ── JUEVES a la noche ── */
  console.log('== jueves (' + JUE + ') como ' + USU + ' a ' + W + ' px');
  let { ctx, pg, err } = await abrir(br, JUE);
  const j = await pg.evaluate((vs) => {
    const vis = eval(vs), b = document.getElementById('mvBody');
    const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia));
    const lis = [...b.querySelectorAll('.mv-prev-p > summary')].map((s) => s.innerText.replace(/\s+/g, ' ').trim());
    return { dia: _mv.d.dia, hoy: _mvHoyIso(), titulo: (b.querySelector('.mv-dia') || {}).textContent || '', n: H.idx.length, prev: b.querySelectorAll('.mv-prev-p').length,
      lis, bar: vis('#mvBody .mv-bar'), pie: vis('#mvBody .mv-pie'), mv: vis('#mvBody .mv-mv'), salgo: [...b.querySelectorAll('button')].filter((x) => /Salgo hoy/.test(x.textContent) && x.checkVisibility()).length,
      salgoHay: [...b.querySelectorAll('.mv-prev-antes button')].filter((x) => /Salgo hoy/.test(x.textContent)).length,
      paradaNdeM: /Parada \d+ de \d+/.test(b.innerText), accion: vis('#mvBody .mv-accion, #mvBody .mv-dar'),
      hecho: [...b.querySelectorAll('.mv-prev-p.ok > summary')].map((s) => s.innerText.replace(/\s+/g, ' ').trim()),
      carne: ps.filter((p) => p.tipo === 'carne').map((p) => ({ dia: p.dia, listo: _mvPasoListo(p, _mvTics(_mv.d.dia)), enHoja: H.idx.indexOf(ps.indexOf(p)) >= 0 })) };
  }, vis.toString());
  console.log('     ' + j.titulo + '\n     ' + j.lis.join('\n     '));
  chk('el reloj es el jueves ' + j.hoy + ' y el recorrido es del ' + j.dia, j.dia === DIA && j.hoy < DIA, [j.hoy, j.dia]);
  chk('título «Mañana, viernes 11/12 · ' + j.n + ' paradas»', /^Mañana, viernes 11\/12 · \d+ paradas$/i.test(j.titulo.trim()) && j.titulo.indexOf(j.n + ' paradas') >= 0, j.titulo);
  chk('la lista tiene las ' + j.n + ' paradas (más lo ya hecho)', j.prev >= j.n && j.prev - j.hecho.length >= j.n - j.hecho.filter((t) => 0).length, [j.prev, j.n, j.hecho]);
  chk('cada parada con su resumen («Sevuchitas … 143 u», «Bolsa de Lourdes … 4 pedidos»)', j.lis.some((t) => /Sevuchitas.*143 u/.test(t)) && j.lis.some((t) => /Bolsa de Lourdes.*4 pedidos/.test(t)), j.lis);
  chk('sin barra de progreso ni «Parada N de M»', !j.bar && !j.paradaNdeM, [j.bar, j.paradaNdeM]);
  chk('sin pie de acciones, sin botones de hacer y sin ↑↓', !j.pie && !j.accion && !j.mv, [j.pie, j.accion, j.mv]);
  chk('«Salgo hoy» no se ve: está plegado en «¿Salís antes?»', j.salgo === 0 && j.salgoHay === 1, [j.salgo, j.salgoHay]);
  chk('la carne cargada hoy sale tildada y no cuenta como parada', j.carne.every((c) => !c.listo || !c.enHoja) && (j.carne.every((c) => !c.listo) || j.hecho.some((t) => /Carm/.test(t))), { carne: j.carne, hecho: j.hecho });
  /* Tocar Sevuchitas: se abre el detalle. */
  const iS = await pg.evaluate(() => [...document.querySelectorAll('#mvBody .mv-prev-p > summary')].findIndex((s) => /Sevuchitas/.test(s.innerText)));
  const sm = (await pg.$$('#mvBody .mv-prev-p > summary'))[iS];
  if (sm) { await sm.scrollIntoViewIfNeeded(); if (W < 800) await sm.tap(); else await sm.click(); await pg.waitForTimeout(300); }
  const det = await pg.evaluate((i) => { const d = document.querySelectorAll('#mvBody .mv-prev-p')[i]; return d ? { open: d.open, filas: d.querySelectorAll('.mv-prev-filas li').length, alto: Math.round(d.querySelector('summary').getBoundingClientRect().height) } : null; }, iS);
  chk('al tocar Sevuchitas se abre el detalle con sus productos (renglón ≥ 44 px)', det && det.open && det.filas > 0 && det.alto >= 44, det);
  chk('sin scroll horizontal', await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT.replace('.png', '_jue.png'), fullPage: true });
  const nJue = j.n;
  await ctx.close();
  /* ── VIERNES a la mañana ── */
  console.log('== viernes (' + VIE + ') como ' + USU + ' a ' + W + ' px');
  ({ ctx, pg, err } = await abrir(br, VIE));
  const v = await pg.evaluate((vs) => {
    const vis = eval(vs), b = document.getElementById('mvBody');
    const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia));
    const prog = (b.querySelector('.mv-prog span') || {}).innerText || '';
    return { dia: _mv.d.dia, hoy: _mvHoyIso(), titulo: (b.querySelector('.mv-dia') || {}).textContent || '', prog, n: H.idx.length, prev: b.querySelectorAll('.mv-prev-p').length,
      bar: vis('#mvBody .mv-bar'), pie: vis('#mvBody .mv-pie'), primera: H.idx[0], actual: (b.querySelector('.mv-paso') || {}).dataset ? b.querySelector('.mv-paso').dataset.paso : '', idPrimera: ps[H.idx[0]].id };
  }, vis.toString());
  console.log('     ' + v.titulo + ' · ' + v.prog + ' · parada abierta: ' + v.actual);
  chk('el viernes es el recorrido en curso (barra y pie, no la vista previa)', v.bar > 0 && v.pie > 0 && v.prev === 0, v);
  chk('arranca en la parada 1 aunque el jueves se miró la 9 («' + v.prog + '»)', /^Parada 1 de \d+$/.test(v.prog) && v.actual === v.idPrimera, v);
  chk('el viernes cuenta las mismas ' + nJue + ' paradas que la vista previa', v.n === nJue, [v.n, nJue]);
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT.replace('.png', '_vie.png'), fullPage: false });
  await ctx.close(); await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
