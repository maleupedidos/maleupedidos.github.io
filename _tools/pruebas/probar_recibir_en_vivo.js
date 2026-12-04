/* COMPRAS › RECIBIR EN VIVO (4/12/2026, 1053). El «Había» de Recibir sale del catálogo, y una señal de stock no lo
   releía: Tadeo veía 8 y 7 cuando la base decía 3 y 4. Abre Recibir como tadeo (390, Chromium, base real, solo lectura),
   espera el en vivo y avisa por stdout «LISTO»: desde afuera se manda UNA señal de stock (erp_senal_ con ids vacíos, que
   no cambia nada: los ERP abiertos releen el stock una vez). Se mide cuánto tarda Recibir en volver a pedir el catálogo y
   repintar. Después, con Recibir oculto (otra sub-tab), la señal NO tiene que releer; al volver a Recibir, sí.
     PW=<playwright-core> SB_T=<sesion tadeo.json> BASE=http://localhost:8177/app.html node probar_recibir_en_vivo.js
   (y cuando imprime LISTO-n, mandar la señal n). */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8177/app.html';
const SENAL = process.env.SENAL_ARCHIVO;   /* el que manda la señal escribe la hora acá */
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 400))); };
const esperarSenal = async (n) => { console.log('LISTO-' + n); for (let i = 0; i < 600; i++) { try { const v = fs.readFileSync(SENAL, 'utf8').trim().split(' '); if (v[0] === String(n)) return Number(v[1]); } catch (e) {} await T(100); } return 0; };

(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.addInitScript(`localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',nombre:'Tadeo Ustariz',ts:Date.now()}));
    window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SB_T, 'tadeo'));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  /* Cada catálogo que se pide (la relectura) se anota con su hora. */
  const cats = []; pg.on('request', (r) => { if (/catalogo/.test(r.url())) cats.push(Date.now()); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof go === 'function', null, { timeout: 120000 });
  await pg.evaluate(() => go('busqueda'));
  await pg.waitForFunction(() => typeof abaSwitchTab === 'function' && window.__enVivoRef && __enVivoRef.recibir, null, { timeout: 120000 });
  await pg.evaluate(() => abaSwitchTab('recibir'));
  const vivo = await pg.waitForFunction(() => _ENV.estado === 'vivo' && _ENV.canales['erp:stock'] && _ENV.canales['erp:stock'].unido, null, { timeout: 60000 }).then(() => true).catch(() => false);
  chk('Recibir abierto y erp:stock unido', vivo);
  await T(4000);   /* que termine lo de entrar */
  const antes = await pg.evaluate(() => Object.assign({}, __enVivoRef.recibir));
  const nCat = cats.length;
  const t0 = await esperarSenal(1);
  await pg.waitForFunction((r0) => __enVivoRef.recibir.relecturas > r0 && __enVivoRef.recibir.ultFin > 0 && !__enVivoRef.recibir.pend, antes.relecturas, { timeout: 15000 }).catch(() => {});
  const d = await pg.evaluate(() => Object.assign({}, __enVivoRef.recibir));
  /* Desde que la señal LLEGA (en el uso real la manda el commit de la base, ~0,1 s antes). Lo medido desde afuera incluye el
     viaje HTTP del que la manda a la API de Supabase (~1,5 s): queda como cota de arriba. */
  const ms = d.ultFin && d.ultSenal ? d.ultFin - d.ultSenal : null, cota = d.ultFin && t0 ? d.ultFin - t0 : null;
  console.log('         desde que se pidió la señal (con el viaje a la API): ' + (cota === null ? '—' : (cota / 1000).toFixed(2) + ' s'));
  chk('con Recibir a la vista, la señal de stock relee el catálogo y repinta en ' + (ms === null ? '—' : (ms / 1000).toFixed(2) + ' s') + ' desde que llega (meta < 3 s)',
      ms !== null && ms < 3000 && d.relecturas === antes.relecturas + 1 && cats.length > nCat, { antes, d, cats: cats.length - nCat });

  /* Oculto: otra sub-tab. La señal no relee; queda pendiente y relee al volver. */
  await pg.evaluate(() => abaSwitchTab('resumen')); await T(1500);
  const a2 = await pg.evaluate(() => Object.assign({}, __enVivoRef.recibir));
  await esperarSenal(2); await T(3000);
  const d2 = await pg.evaluate(() => Object.assign({}, __enVivoRef.recibir));
  chk('con Recibir oculto la señal NO relee (queda pendiente)', d2.relecturas === a2.relecturas && d2.pend === true, { a2, d2 });
  const tv = Date.now(); await pg.evaluate(() => abaSwitchTab('recibir'));
  await pg.waitForFunction((r0) => __enVivoRef.recibir.relecturas > r0 && !__enVivoRef.recibir.pend, d2.relecturas, { timeout: 10000 }).catch(() => {});
  const d3 = await pg.evaluate(() => Object.assign({}, __enVivoRef.recibir));
  chk('al volver a Recibir relee lo pendiente en ' + ((d3.ultFin - tv) / 1000).toFixed(2) + ' s', d3.relecturas === d2.relecturas + 1 && d3.ultFin - tv < 3000, d3);
  chk('sin errores de JavaScript', !err.length, err);
  await br.close();
  console.log('\n' + ok + ' bien, ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
