/* LAS CUENTAS EN DÓLARES EN CAJA (1/12/2026, 971): Dólares Galicia y ARQ (USD). Datos reales, sesión temporal de admin
 * (scripts/migraciones/sesion_prueba.py), TODA escritura cortada; `caja_dolares_directo` la contesta la prueba con ok y anota
 * el cuerpo: no sale nada.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses.json> [BASE=http://localhost:8199/app.html] [ANCHO=390|1440] [OUT=<dir>]
 *   node _tools/pruebas/probar_dolares_cuentas.js
 *
 *   · una tarjeta por cuenta en dólares, en el orden de la base (Galicia primero), con sus USD y sus pesos al costo;
 *   · «Plata disponible» suma las dos (_saldoLiquido().usdArs);
 *   · la tarjeta de ARQ abre el formulario sobre ARQ (chip elegido) y Comprar con LOS PESOS manda {cuentaUsd:'arq_usd',
 *     pesos, sin cotización} y el aviso dice la cotización que sale (pesos / USD);
 *   · Pasar: desde Galicia a ARQ, manda {op:'pasar', cuentaUsd:'galicia_usd', haciaUsd:'arq_usd'};
 *   · ninguna cuenta en dólares aparece como cuenta de pesos; nada desborda.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8199/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844, TOQUE = W < 800;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[]; window.__usdPost=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(r&&r[1]==='caja_dolares_directo'){var b={};try{b=JSON.parse(String(x&&x.body)).p||{}}catch(e){} window.__usdPost.push(b);
      return Promise.resolve(new Response(JSON.stringify({ok:true,op:b.op,usd:b.usd,saldo:{usd:1,ars:1,costo:1},hacia:b.op==='pasar'?{id:'arq_usd',nombre:'ARQ (USD)',usd:100}:null}),{status:200,headers:{'Content-Type':'application/json'}}));}
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$|^facturas_de_pedido$/.test(r[1]))){
      window.__posts.push(r?r[1]:s); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: TOQUE });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (loc) => { await loc.scrollIntoViewIfNeeded(); await pg.waitForTimeout(200); if (TOQUE) await loc.tap(); else await loc.click(); await pg.waitForTimeout(500); };
  const tipear = async (id, v) => { const l = pg.locator('#' + id); await l.fill(''); await l.type(v); await pg.waitForTimeout(150); };
  const hint = () => pg.evaluate(() => document.getElementById('usdHint').textContent);
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function' && typeof window.usdAbrir === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => go('caja'));
    await pg.waitForFunction(() => window.USD && USD.d && USD.d.cuentas && document.querySelectorAll('#cBal .cj-ct-ver[data-cu]').length >= 2, null, { timeout: 90000 }).catch(() => {});
    const base = await pg.evaluate(() => (USD.d && USD.d.cuentas) || []);
    console.log('   base: ' + JSON.stringify(base));
    chk('la base trae dos cuentas en dólares, Galicia primero', base.length === 2 && base[0].id === 'galicia_usd' && base[1].id === 'arq_usd', base.map((c) => c.id));
    const cards = await pg.evaluate(() => [].map.call(document.querySelectorAll('#cBal .cj-ct-ver[data-cu]'), (b) => ({ cu: b.dataset.cu, t: b.closest('.cj-ct').textContent.replace(/\s+/g, ' ') })));
    console.log('   tarjetas: ' + JSON.stringify(cards));
    chk('una tarjeta por cuenta, con su nombre y sus USD', cards.length === 2 && /Dólares Galicia.*USD 100/.test(cards[0].t) && /ARQ \(USD\).*USD 0/.test(cards[1].t), cards);
    const sl = await pg.evaluate(() => _saldoLiquido().usdArs);
    chk('«Plata disponible» suma las dos al costo (' + sl + ')', Math.abs(sl - base.reduce((a, c) => a + Number(c.ars), 0)) < 1);
    chk('ninguna cuenta en dólares como cuenta de pesos', await pg.evaluate(() => !_ecOpciones().some((x) => x.id === 'galicia_usd' || x.id === 'arq_usd') && !_usdCtasPesos().some((x) => /_usd$/.test(x.id))));
    await pg.screenshot({ path: path.join(OUT, 'usd_tarjetas_' + W + '.png'), fullPage: false, clip: await (async () => { const b = await pg.locator('#cBal .cj-ct-ver[data-cu="arq_usd"]').boundingBox(); return { x: 0, y: Math.max(0, b.y - 260), width: W, height: 360 }; })() }).catch(() => {});
    // ARQ: comprar con los pesos.
    await tocar(pg.locator('#cBal .cj-ct-ver[data-cu="arq_usd"]'));
    chk('la tarjeta de ARQ abre el formulario sobre ARQ', await pg.evaluate(() => !$('usdForm').classList.contains('hidden') && USD.cu === 'arq_usd' && $('usdTit').textContent === 'ARQ (USD)' && !$('usdCuBox').hidden && /on/.test(document.querySelector('#usdCu [data-l="arq_usd"]').className)));
    await tocar(pg.locator('#usdCta .lug-chip', { hasText: 'Galicia' }).first());
    await tipear('usdUsd', '98,37'); await tipear('usdPesos', '150000');
    const hC = await hint(); console.log('   aviso compra: ' + hC);
    chk('con los pesos, el aviso dice los pesos exactos y la cotización que sale', /Salen \$150\.000 .*US\$1 = \$1\.524,86/.test(hC), hC);
    await pg.screenshot({ path: path.join(OUT, 'usd_form_' + W + '.png') });
    await tocar(pg.locator('#usdBtn'));
    await pg.waitForTimeout(800);
    let posts = await pg.evaluate(() => window.__usdPost);
    const c1 = posts[0] || {};
    chk('manda la compra en ARQ con los pesos y sin cotización', posts.length === 1 && c1.op === 'comprar' && c1.cuentaUsd === 'arq_usd' && c1.usd === 98.37 && c1.pesos === 150000 && c1.cotizacion === undefined && c1.cuenta === 'galicia' && !!c1.clientOpId, c1);
    // Galicia: pasar a ARQ.
    await pg.evaluate(() => usdAbrir('pasar', 'galicia_usd')); await pg.waitForTimeout(400);
    chk('Pasar: sin cuenta de pesos ni cotización, con «Pasan a» y solo ARQ', await pg.evaluate(() => $('usdCtaBox').hidden && $('usdCotBox').hidden && $('usdPesosBox').hidden && !$('usdHaciaBox').hidden
      && document.querySelectorAll('#usdHacia .lug-chip').length === 1 && !!document.querySelector('#usdHacia [data-l="arq_usd"]')));
    await tipear('usdUsd', '100');
    chk('sin elegir a dónde, no deja pasar', await pg.evaluate(() => $('usdBtn').disabled && /Elegí a qué cuenta pasan/.test($('usdHint').textContent)));
    await tocar(pg.locator('#usdHacia [data-l="arq_usd"]'));
    const hP = await hint(); console.log('   aviso pase: ' + hP);
    chk('el aviso dice que pasan al costo y Resultados no cambia', /Pasan USD 100 a ARQ \(USD\) al costo \(\$163\.500\)/.test(hP), hP);
    await tocar(pg.locator('#usdBtn'));
    await pg.waitForTimeout(800);
    posts = await pg.evaluate(() => window.__usdPost);
    const p2 = posts[1] || {};
    chk('manda el pase de Galicia a ARQ', posts.length === 2 && p2.op === 'pasar' && p2.cuentaUsd === 'galicia_usd' && p2.haciaUsd === 'arq_usd' && p2.usd === 100 && p2.cuenta === undefined, p2);
    // Galicia, como antes: comprar con cotización.
    await pg.evaluate(() => usdAbrir('comprar', 'galicia_usd')); await pg.waitForTimeout(400);
    await tocar(pg.locator('#usdCta .lug-chip').first()); await tipear('usdUsd', '20'); await tipear('usdCot', '1640');
    await tocar(pg.locator('#usdBtn')); await pg.waitForTimeout(800);
    posts = await pg.evaluate(() => window.__usdPost);
    const p3 = posts[2] || {};
    chk('Galicia con cotización: como antes, con cuentaUsd galicia_usd', p3.op === 'comprar' && p3.cuentaUsd === 'galicia_usd' && p3.cotizacion === 1640 && p3.pesos === undefined, p3);
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('ninguna otra escritura', (await pg.evaluate(() => window.__posts.filter((x) => !/^tienda_cuentas$/.test(x)))).length === 0, await pg.evaluate(() => window.__posts));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
