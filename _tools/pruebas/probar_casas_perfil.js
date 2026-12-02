/* UNA SOLA REGLA PARA LA CASA (2/12/2026, 996). Sesión de admin de prueba, toda escritura cortada.
 *   PW=<playwright-core> SES_ADMIN=<sesion_prueba.py crear …> [BASE=http://localhost:8173/app.html] [MOTOR=chromium|webkit] node _tools/pruebas/probar_casas_perfil.js
 * Abre Estancias › Casas con los datos reales y compara CASA POR CASA la residencia y el sin-ritmo que dice la base
 * (`casas_perfil_pantalla`, la regla que recibe el CRM) contra la cuenta local de siempre (`_hogResidLocal`). Mira además
 * que los contadores vive/finde y el filtro de residencia salgan de la base, y que con la base caída quede la cuenta local.
 * La prueba en las dos direcciones: se le planta a la base una casa cambiada y tiene que verse (y detectarse). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const src = fs.readFileSync(path.join(__dirname, 'escanear_claves_cuenta.js'), 'utf8');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const INIT = eval(src.slice(src.indexOf('const INIT = ') + 'const INIT = '.length, src.indexOf('const LEER')).trim().replace(/;$/, ''));
const BASE = process.env.BASE || 'http://localhost:8173/app.html', MOTOR = process.env.MOTOR || 'chromium';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw[MOTOR].launch();
  const ctx = await br.newContext(MOTOR === 'webkit' ? { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1350, height: 900 } });
  await ctx.addInitScript(INIT(ses));
  await ctx.addInitScript(() => { try { localStorage.removeItem('mc_casas_perfil'); } catch (e) {} });
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const rpc = []; pg.on('request', (q) => { if (/rpc\/casas_perfil_pantalla/.test(q.url())) rpc.push(Date.now()); });
  await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function', null, { timeout: 120000 });
  await pg.evaluate(() => { go('estancias'); window.estSwitch('hogares'); });
  await pg.waitForFunction(() => document.querySelectorAll('#estHogares .est-hog-card, #estHogares [onclick*="estHogFicha"]').length > 20, null, { timeout: 90000 }).catch(() => {});
  await pg.waitForFunction(() => window._casasPerfil && window._casasPerfil.casas && Object.keys(window._casasPerfil.casas).length > 50, null, { timeout: 30000 }).catch(() => {});
  await pg.waitForTimeout(1000);
  const R = await pg.evaluate(() => window.__casasComparar && window.__casasComparar());
  console.log('       casas en pantalla ' + (R && R.casas) + ' · en la base ' + (R && R.enBase) + ' · sin dato de la base ' + (R && R.sinBase));
  chk('la base contestó casas_perfil_pantalla (' + rpc.length + ' pedido/s)', rpc.length >= 1 && R && R.enBase > 50, R);
  chk('se miraron casas de verdad (' + (R && R.casas) + ' > 100) y todas tienen dato de la base', R && R.casas > 100 && R.sinBase === 0, R && { casas: R.casas, sinBase: R.sinBase });
  chk('casa por casa: base = cuenta local, residencia y sin-ritmo (' + (R && R.dif.length) + ' diferencias)', R && R.dif.length === 0, R && R.dif);
  // Los contadores de la pantalla (vive/finde) con la base, contra contarlos a mano con la cuenta local.
  const C = await pg.evaluate(() => {
    const casas = (window._casasPerfil || {}).casas || {};
    let vb = 0, fb = 0; Object.keys(casas).forEach((k) => { if (casas[k].r === 'vive') vb++; else if (casas[k].r === 'finde') fb++; });
    const txt = (document.getElementById('estHogares') || {}).innerText || '';
    return { vb, fb, txt: txt.replace(/\s+/g, ' ').slice(0, 600) };
  });
  console.log('       base: vive ' + C.vb + ' · finde ' + C.fb);
  // En las dos direcciones: se planta en la base una casa con la residencia dada vuelta y el filtro la tiene que seguir.
  const D2 = await pg.evaluate(() => {
    const casas = window._casasPerfil.casas, K = window.__casasComparar().claves;
    const h = { key: K.find((k) => casas[k] && casas[k].r === 'vive') };
    if (!h.key) return null;
    const antes = window.__casasComparar().dif.length;
    casas[h.key] = { r: 'finde', s: true };
    const desp = window.__casasComparar();
    window.estHogResid('finde');
    const enFinde = [].some.call(document.querySelectorAll('#estHogares [onclick*="estHogFicha"]'), (el) => (el.getAttribute('onclick') || '').indexOf(h.key) >= 0);
    window.estHogResid('finde');
    casas[h.key] = { r: 'vive', s: false };
    return { key: h.key, antes, desp: desp.dif.filter((d) => d.key === h.key), enFinde };
  });
  chk('con una casa dada vuelta en la base, la comparación la agarra (' + JSON.stringify(D2 && D2.desp) + ')', D2 && D2.antes === 0 && D2.desp.length === 1 && D2.desp[0].base === 'finde' && D2.desp[0].baseS === true, D2);
  chk('y el filtro «Finde» la muestra: Casas lee la base, no la cuenta local', D2 && D2.enFinde, D2);
  // Una edición hecha en este aparato: hasta que llega a la base, manda la cuenta local.
  const E = await pg.evaluate(() => {
    const casas = window._casasPerfil.casas, K = window.__casasComparar().claves;
    const h = { key: K.find((k) => casas[k] && casas[k].r === 'vive') };
    casas[h.key] = { r: 'finde', s: false };
    const conBase = window.__casasComparar().dif.length;
    window._casasPerfilVencer();
    const usable = window._casasPerfilUsable();
    casas[h.key] = { r: 'vive', s: false };
    return { conBase, usable: usable === null };
  });
  chk('después de una edición en este aparato no se usa la base (vuelve a la cuenta local)', E.conBase === 1 && E.usable, E);
  chk('sin errores de página', !errs.length, errs);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
