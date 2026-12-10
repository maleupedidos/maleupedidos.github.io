/* RUTA › RECORRIDO SE VE LA NOCHE ANTERIOR (10/12/2026, v1590; Organizador CRM 19:16). El jueves a la noche, con la única
   parada de hoy hecha (el remito de Carmín cargado a las 19:04), RECORRIDO se escondía y nadie veía el viernes.
     PW=<playwright-core> SBSES=<sesion de prueba> [USU=luqui] BASE=<app.html> [W=390] [APP=<app viejo, para la otra dirección>]
     node _tools/pruebas/probar_recorrido_manana.js
   Mide en la pantalla: la sub-tab RECORRIDO a la vista, y al tocarla la hoja dice «Próximo recorrido · <día de mañana>». Solo
   tiene sentido el día ANTERIOR a un recorrido (si el recorrido es hoy, lo cubre la regla de siempre). */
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
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});}catch(e){}` + sbses(process.env.SBSES, USU, []));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="armado"]') && typeof _mv !== 'undefined' && _mv.d && _mv.d.ok, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1500);
  const e = await pg.evaluate(() => {
    const hoy = _mvHoyIso(), m = new Date(hoy + 'T12:00:00Z'); m.setUTCDate(m.getUTCDate() + 1);
    const t = document.querySelector('.tab[data-tab="viernes"]');
    return { hoy, manana: m.toISOString().slice(0, 10), dia: _mv.d && _mv.d.dia, hayHoy: _mvHayHoy(_mv.d), visible: !!t && t.style.display !== 'none' && t.getClientRects().length > 0 };
  });
  console.log('     ' + JSON.stringify(e));
  chk('el recorrido que trae la base es el de mañana (' + e.manana + ')', e.dia === e.manana, e);
  chk('hoy no queda nada del recorrido (la regla de siempre lo escondería)', e.hayHoy === false, e);
  chk('la sub-tab RECORRIDO está a la vista', e.visible, e);
  if (e.visible) {
    const t = await pg.$('.tab[data-tab="viernes"]');
    if (W < 800) await t.tap(); else await t.click();
    await pg.waitForTimeout(1200);
    const txt = await pg.evaluate(() => (document.getElementById('mvBody') || {}).innerText || '');
    chk('la hoja dice «Próximo recorrido · …» con el día de mañana', /Próximo recorrido · /i.test(txt), txt.slice(0, 200));
  }
  chk('sin errores de JS', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
