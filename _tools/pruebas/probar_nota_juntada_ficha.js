/* LA NOTA DE LA JUNTADA EN LA FICHA, CON EL PEDIDO YA COBRADO (1/12/2026). Tadeo quiere marcar pedidos viejos ya cobrados como
 * juntada y ponerles la descripción. La nota solo se escribía en Cobranza › Juntadas (las que faltan cobrar).
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8165/app.html] [ANCHO=393] [WEBKIT=1] [OUT=<dir>]
 *   node _tools/pruebas/probar_nota_juntada_ficha.js
 *
 * Toma un Home cobrado real y lo marca juntada SOLO en la página (D.pedidos, nada a la base). Con el dedo: Más opciones ›
 * «¿Para dónde es?» muestra «Agregar una nota»; al tocarlo aparece el campo; se escribe y «Guardar» manda
 * juntada_nota_directo con el grupo del pedido y el texto (cortado: no se guarda nada). Un pedido «Casa» no muestra la nota.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8165/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 768 : 852;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token|storage\/v1\/object\/sign/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_(vendedores|cuentas)$/.test(r[1]))){
      var b={};try{b=JSON.parse(String(x&&x.body||'{}'));}catch(e){}
      window.__posts.push({rpc:r?r[1]:s,b:b}); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const foto = async (pg, nom) => { await pg.waitForTimeout(350); const f = path.join(OUT, nom + '_' + W + '.png'); await pg.screenshot({ path: f }); console.log('       ' + f); };

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = process.env.WEBKIT ? await pw.webkit.launch() : await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (sel) => { const l = pg.locator(sel).first(); await l.scrollIntoViewIfNeeded(); if (W < 800) await l.tap(); else await l.click(); };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.openOrdDetail === 'function' && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    const k = await pg.evaluate(() => { const ps = D.pedidos.filter((x) => x.h === 'Home' && x.ep === 'Cobrado' && x.es === 'Entregado' && !x.grp && !/prueba/i.test(x.c || ''));
      const p = ps[ps.length - 1], q = ps[ps.length - 2]; p.grp = 'Sí';   /* SOLO en la página */
      return { j: [p.h, String(p.n), p.r || 0, p.c], c: [q.h, String(q.n), q.r || 0, q.c] }; });
    console.log('juntada (solo en la página): Home #' + k.j[1] + ' · casa: Home #' + k.c[1]);
    // Casa: sin nota.
    await pg.evaluate((a) => openOrdDetail(a[0], a[1], a[2]), k.c); await pg.waitForTimeout(1200);
    await pg.evaluate(() => { const d = document.getElementById('ordMas'); if (d) d.open = true; }); await pg.waitForTimeout(300);
    chk('un pedido «Casa» no muestra la nota de juntada', !(await pg.$('#ordBody .ord-jnt-nota')));
    // Juntada cobrada: la nota.
    await pg.evaluate((a) => openOrdDetail(a[0], a[1], a[2]), k.j); await pg.waitForTimeout(1200);
    const mas = await pg.$('#ordMas'); if (mas) { const ab = await pg.evaluate(() => document.getElementById('ordMas').open); if (!ab) await tocar('#ordMas > summary'); }
    await pg.waitForSelector('#ordBody .ord-jnt-nota .com-nota-b', { timeout: 20000 });
    const b0 = await pg.evaluate(() => (document.querySelector('#ordBody .ord-jnt-nota .com-nota-b') || {}).textContent);
    chk('la ficha del cobrado marcado juntada ofrece «' + b0 + '» debajo de «¿Para dónde es?»', /Agregar una nota|Editar la nota/.test(b0 || ''), b0);
    chk('está debajo de «¿Para dónde es?»', await pg.evaluate(() => { const n = document.querySelector('#ordBody .ord-jnt-nota'), t = n && n.closest('.ord-trajo'); return !!(t && /Para dónde es/.test(t.textContent)); }));
    await foto(pg, 'nota_jnt_ficha');
    await tocar('#ordBody .ord-jnt-nota .com-nota-b');
    await pg.waitForSelector('#ordBody .ord-jnt-nota input', { timeout: 5000 });
    const inp = pg.locator('#ordBody .ord-jnt-nota input').first();
    await inp.fill('cumple de PRUEBA en el club');
    await foto(pg, 'nota_jnt_ficha_campo');
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#ordBody .ord-jnt-nota .com-nota-si');
    await pg.waitForTimeout(1200);
    const ps = await pg.evaluate(() => window.__posts.filter((x) => /juntada_nota/.test(x.rpc)));
    chk('«Guardar» manda juntada_nota_directo con el grupo del pedido y el texto (cortado)', ps.length === 1 && JSON.stringify(ps[0].b).indexOf('Pedido Home ' + k.j[1]) >= 0 && JSON.stringify(ps[0].b).indexOf('cumple de PRUEBA en el club') >= 0, ps);
    chk('sin scroll de costado', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
