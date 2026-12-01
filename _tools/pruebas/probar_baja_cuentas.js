/* LA BAJA DE MERCADO PAGO TADEO Y BRUBANK LUCAS EN CAJA (1/12/2026, 973). Datos reales, sesión temporal de admin
 * (scripts/migraciones/sesion_prueba.py), TODA escritura cortada; el arqueo (`_ordenPost`) lo contesta la prueba y anota.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses.json> [BASE=http://localhost:8199/app.html] [ANCHO=390|1440] [SIMULAR=1]
 *   node _tools/pruebas/probar_baja_cuentas.js
 *
 * Con SIMULAR=1 saca «mp» y «brubank» de la lista de cuentas (lo que hace la hoja Cuentas con «Activo» = No) y repinta.
 *   · ni «Mercado Pago Tadeo» ni «Brubank Lucas» como tarjeta; Inversiones dice «En el Mercado Pago de Tadeo»;
 *   · la plata disponible no cambia (las dos estaban en $0);
 *   · arqueo: el campo de MP escondido; Galicia es un campo propio (cta_galicia) y el `mp` que viaja es el saldo de MP
 *     (no el conteo de Galicia: el backend lo escribe en la columna C);
 *   · Invertir: el disponible es el saldo de MP ($0), no «todo lo que no es efectivo».
 * Sin SIMULAR: lo de hoy sigue igual (MP con su campo en el arqueo).
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8199/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844, SIM = !!process.env.SIMULAR;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return true;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$|^facturas_de_pedido$/.test(r[1]))){
      window.__posts.push(r?r[1]:s); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function' && typeof window.toggleAjuste === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => go('caja'));
    await pg.waitForFunction(() => window.D && D.caja && D.caja.cuentas && D.caja.cuentas.length && document.querySelector('#cBal .cj-ct'), null, { timeout: 90000 });
    await pg.waitForTimeout(3000);
    const antes = await pg.evaluate(() => ({ total: Math.round(_saldoLiquido().total), ids: _cajaCuentas().map((c) => c.id) }));
    console.log('   antes: ' + JSON.stringify(antes));
    if (SIM) {
      await pg.evaluate(() => { window.__simular = function () { D.caja.cuentas = D.caja.cuentas.filter((c) => c.id !== 'mp' && c.id !== 'brubank'); }; __simular(); render(); });
      await pg.waitForTimeout(800);
    }
    /* Se capturan los POST del arqueo en el mismo `_ordenPost` que usa el ERP. */
    await pg.evaluate(() => { window.__arqueo = []; window._ordenPost = function (p) { window.__arqueo.push(JSON.parse(JSON.stringify(p))); return new Promise(function () {}); }; });
    const t = await pg.evaluate(() => [].map.call(document.querySelectorAll('#cBal .cj-ct'), (e) => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 70)));
    console.log('   tarjetas: ' + JSON.stringify(t));
    const despues = await pg.evaluate(() => ({ total: Math.round(_saldoLiquido().total), ids: _cajaCuentas().map((c) => c.id) }));
    if (SIM) {
      chk('ni Mercado Pago Tadeo ni Brubank Lucas como tarjeta', !t.some((x) => /^Mercado Pago Tadeo|^Brubank/.test(x)), t);
      chk('la plata disponible no cambia (' + antes.total + ' → ' + despues.total + ')', Math.abs(antes.total - despues.total) <= 1);
    } else {
      chk('hoy: Mercado Pago Tadeo sigue como tarjeta', t.some((x) => /^Mercado Pago Tadeo/.test(x)), t);
    }
    chk('Inversiones dice «En el Mercado Pago de Tadeo»', t.some((x) => /^Inversiones.*En el Mercado Pago de Tadeo/.test(x)), t);
    // Arqueo
    await pg.evaluate(() => { if ($('ajusteForm').classList.contains('hidden')) toggleAjuste(); });
    await pg.waitForTimeout(600);
    const aj = await pg.evaluate(() => ({ mpVisible: !!($('ajMP').closest('.fg') && !$('ajMP').closest('.fg').hidden && $('ajMP').checkVisibility()),
      extras: [].map.call(document.querySelectorAll('#ajExtras input'), (i) => i.id), lbl: $('ajMpLbl').textContent, c: _calcSaldo() }));
    console.log('   arqueo: ' + JSON.stringify({ mpVisible: aj.mpVisible, extras: aj.extras, lbl: aj.lbl, mp: aj.c.mp }));
    if (SIM) {
      chk('arqueo: el campo de MP escondido y Galicia con su propio campo', !aj.mpVisible && aj.extras.indexOf('ajCta_galicia') >= 0, aj);
      chk('arqueo: el saldo de MP que viaja es el de MP ($' + Math.round(aj.c.mp) + ')', Math.abs(aj.c.mp) < 1, aj.c.mp);
      // Cuento solo Galicia y guardo: Galicia va como cta_galicia, `mp` con el saldo de MP.
      const gal = await pg.evaluate(() => Math.round((_calcSaldo().porCuenta || {}).galicia || 0));
      await pg.fill('#ajCta_galicia', String(gal));
      await pg.evaluate(() => { const b = $('ajBtn'); b.disabled = false; b.click(); });
      await pg.waitForTimeout(800);
      const post = await pg.evaluate(() => window.__arqueo[0] || null);
      console.log('   arqueo mandado: ' + JSON.stringify(post && { mp: post.mp, cta_galicia: post.cta_galicia, contadas: post.contadas }));
      chk('el arqueo manda Galicia en cta_galicia, el mp en $0 y «contadas» = galicia', post && post.cta_galicia === gal && Math.abs(post.mp) < 1 && post.contadas.indexOf('galicia') >= 0 && post.contadas.indexOf('mp') < 0, post);
      await pg.evaluate(() => { __simular(); render(); });
      await pg.waitForTimeout(500);
    } else {
      chk('hoy: el arqueo tiene el campo de Mercado Pago Tadeo', aj.mpVisible && /Mercado Pago Tadeo/.test(aj.lbl), aj);
    }
    // Invertir
    await pg.evaluate(() => { toggleInvertir(); setInvDir('invertir'); });
    await pg.waitForTimeout(400);
    const ih = await pg.evaluate(() => $('invHint').textContent);
    console.log('   invertir: ' + ih);
    if (SIM) chk('Invertir: el disponible es el saldo de MP ($0)', /Disponible en MP líquido: \$0\b/.test(ih), ih);
    await pg.screenshot({ path: path.join(OUT, 'baja_caja_' + (SIM ? 'sim' : 'hoy') + '_' + W + '.png'), fullPage: false });
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('ninguna escritura salió', (await pg.evaluate(() => window.__posts.filter((x) => !/^tienda_cuentas$/.test(x)))).length === 0, await pg.evaluate(() => window.__posts));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
