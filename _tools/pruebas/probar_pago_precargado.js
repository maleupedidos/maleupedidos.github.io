/* «Pagó» en una juntada REAL, con el dedo, sin escribir nada (8/12/2026). Lo que le toca tiene que venir precargado.
   PED=Home:<juntada sin cobrar> PW=<playwright-core> SES_ADMIN=<sesion.json de sesion_prueba.py> BASE=http://localhost:<puerto>/app.html ANCHO=393|1440 node _tools/pruebas/probar_pago_precargado.js
   1. Cobranza › tarjeta de la juntada: «Marcar pagó» de la 1ª persona → el prompt trae su monto; Aceptar tal cual →
      sale UN cobrar_parcial_directo con ese monto (cortado: no se escribe) y sin preguntas de más.
   2. La hoja de la juntada (jcAbrir) › «Pagó» de otra persona → mismo prompt precargado.
   3. Escribe otro monto (menos): se usa ese y aparecen las dos opciones (descuento / queda debiendo) → se cancela.
   4. Borra el campo (vacío): no se anota nada. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW);
const [PH, PN] = String(process.env.PED || 'Home:2709').split(':');
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 800 : 852, BASE = process.env.BASE, OUT = process.env.OUT || '.';
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.__confirms=[]; window.confirm=function(t){ window.__confirms.push(String(t)); return false; };
  window.__pv=[]; window.__rta='__def__'; window.prompt=function(t,v){ window.__pv.push({t:String(t),v:String(v)}); return window.__rta==='__def__'?String(v):window.__rta; };
  window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    var b={};try{b=JSON.parse(String(x&&x.body||'{}'));}catch(e){}
    var ok=function(d){return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));};
    if(r&&r[1]==='cobrar_parcial_directo'){ window.__posts.push({rpc:r[1],b:b.p||b}); return ok({ok:false,err:'cortado por la prueba'}); }
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^catalogo_(red|ruta)$/.test(r[1]))){
      window.__posts.push({rpc:r?r[1]:s,b:b}); return ok({ok:false,err:'cortado por la prueba'});}
    return f.apply(this,arguments);};})();`;
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (sel) => { for (let i = 0; i < 3; i++) { try { const l = pg.locator(sel + ' >> visible=true').first(); await l.scrollIntoViewIfNeeded(); if (W < 800) await l.tap(); else await l.click(); break; } catch (e) { if (i === 2) throw e; await pg.waitForTimeout(1500); } } await pg.waitForTimeout(700); };
  const CS = '.com-cob[data-com="' + PH + '|' + PN + '"]';
  const foto = async (n) => { const f = path.join(OUT, n + '_' + W + '.png'); await pg.screenshot({ path: f }); };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof window.comPago === 'function', null, { timeout: 120000 });
    await pg.waitForTimeout(2000);
    await pg.evaluate(() => { go('ruta'); });
    await pg.waitForFunction(() => typeof switchTab === 'function', null, { timeout: 30000 });
    await pg.waitForTimeout(1500);
    await pg.evaluate(() => { switchTab('cobros'); });
    await pg.waitForFunction((cs) => !!document.querySelector(cs), CS, { timeout: 60000 });
    await pg.evaluate((cs) => { [].forEach.call(document.querySelectorAll(cs), (c) => { let e = c; while (e && e !== document.body) { if (e.tagName === 'DETAILS' && !e.open) e.open = true; e = e.parentElement; } [].forEach.call(c.querySelectorAll('details'), (d) => { d.open = true; }); }); }, CS);
    await pg.waitForTimeout(800);
    console.log('  visibles:', JSON.stringify(await pg.evaluate((cs) => [].map.call(document.querySelectorAll(cs + ' button.com-pagar'), (b) => b.getClientRects().length > 0), CS)));
    await pg.waitForFunction((cs) => document.querySelectorAll(cs + ' button.com-pagar').length >= 1, CS, { timeout: 30000 });
    const filas = await pg.evaluate((cs) => [].map.call(document.querySelectorAll(cs + ' button.com-pagar'), (b) => ({ n: b.getAttribute('data-n'), m: Number(b.getAttribute('data-m')) })), CS);
    console.log('  personas que faltan:', JSON.stringify(filas));
    chk('la tarjeta tiene a quién marcar', filas.length >= 1, filas);
    const A = filas[0];
    // 1. Aceptar tal cual
    await pg.evaluate(() => { window.__pv = []; window.__posts = []; window.__confirms = []; window.__rta = '__def__'; });
    await tocar(CS + ' button.com-pagar[data-n="' + A.n + '"]');
    await pg.waitForTimeout(1500);
    let pv = await pg.evaluate(() => window.__pv.slice(-1)[0] || null), posts = await pg.evaluate(() => window.__posts);
    const pri = A.n.split(' ')[0];
    chk('Cobranza › «Marcar pagó» de ' + A.n + ': el campo arranca con lo que le toca (' + Math.round(A.m) + ')', !!pv && pv.v === String(Math.round(A.m)) && new RegExp('Cuánto le pagó ' + pri).test(pv.t), pv);
    chk('el texto dice «Le toca» y «Si entró otro monto, cambialo»', !!pv && /Le toca \$/.test(pv.t) && /Si entró otro monto, cambialo/.test(pv.t), pv && pv.t);
    const cp = posts.filter((p) => p.rpc === 'cobrar_parcial_directo');
    chk('Aceptar tal cual → UN cobro parcial por ' + Math.round(A.m) + ' (cortado), sin confirmaciones de más', cp.length === 1 && Math.round(Number(cp[0].b.monto)) === Math.round(A.m) && (await pg.evaluate(() => window.__confirms.length)) === 0,
      { posts, conf: await pg.evaluate(() => window.__confirms) });
    await foto('cobranza_pago');
    // 3. Otro monto (menos)
    await pg.evaluate((v) => { window.__pv = []; window.__posts = []; window.__rta = String(v); }, Math.round(A.m) - 1000);
    await tocar(CS + ' button.com-pagar[data-n="' + A.n + '"]');
    await pg.waitForTimeout(1200);
    const hoja = await pg.evaluate(() => { const o = document.getElementById('comDescOv'); return o && o.getClientRects().length ? o.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : null; });
    chk('escribe $1.000 menos → se usa ese monto: aparecen las dos opciones (descuento / queda debiendo)', !!hoja && /descuento/i.test(hoja), hoja);
    await pg.evaluate(() => { const o = document.getElementById('comDescOv'); if (o) o.remove(); });
    chk('…y no salió ningún cobro todavía', (await pg.evaluate(() => window.__posts.length)) === 0, await pg.evaluate(() => window.__posts));
    // 4. Vacío
    await pg.evaluate(() => { window.__pv = []; window.__posts = []; window.__rta = ''; });
    await tocar(CS + ' button.com-pagar[data-n="' + A.n + '"]');
    await pg.waitForTimeout(800);
    chk('borra el campo y acepta vacío → no se anota nada', (await pg.evaluate(() => window.__posts.length)) === 0, await pg.evaluate(() => window.__posts));
    // 2. La hoja de la juntada (jcAbrir) › «Pagó»
    const k = await pg.evaluate((a) => { const p = _comPed(a[0], a[1]); return p ? [p.h, String(p.n), Number(p.r) || 0] : null; }, [PH, PN]);
    await pg.evaluate((k) => jcAbrir(k[0], k[1]), k);
    await pg.waitForFunction(() => document.querySelectorAll('#jcOv button.jc-pago').length >= 1, null, { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(3000);
    const jb = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv button.jc-pago'), (b) => ({ n: b.getAttribute('data-n'), t: b.textContent.trim(), vis: !!b.getClientRects().length })));
    console.log('  hoja de la juntada, botones «Pagó»:', JSON.stringify(jb));
    const B = filas.filter((f) => jb.some((j) => j.n === f.n && j.vis))[0];
    chk('la hoja de la juntada tiene «Pagó» para alguien que falta', !!B, { jb, filas });
    if (B) {
      await pg.evaluate(() => { window.__pv = []; window.__posts = []; window.__confirms = []; window.__rta = '__def__'; });
      await tocar('#jcOv button.jc-pago[data-n="' + B.n + '"]');
      await pg.waitForTimeout(1500);
      pv = await pg.evaluate(() => window.__pv.slice(-1)[0] || null); posts = await pg.evaluate(() => window.__posts);
      chk('hoja › «Pagó» de ' + B.n + ': precargado con ' + Math.round(B.m), !!pv && pv.v === String(Math.round(B.m)), pv);
      const cp2 = posts.filter((p) => p.rpc === 'cobrar_parcial_directo');
      chk('Aceptar → cobro parcial por ' + Math.round(B.m) + ' (cortado)', cp2.length === 1 && Math.round(Number(cp2[0].b.monto)) === Math.round(B.m), posts);
      await foto('hoja_pago');
    }
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { chk('se cortó: ' + String(e.message).slice(0, 300), false); await foto('corte').catch(() => {}); }
  console.log('\n' + ok + ' ok, ' + mal + ' mal'); await br.close(); process.exit(mal ? 1 : 0);
})();
