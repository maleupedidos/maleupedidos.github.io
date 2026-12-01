/* UN SOLO «QUIÉN LO CONSIGUIÓ» EN LA FICHA (30/11/2026). Chromium, sesión temporal de admin, escrituras cortadas.
 *
 *   PW=<playwright-core> SES_ADMIN=<ses tadeo admin> [BASE=http://localhost:8163/app.html] [ANCHO=390] [OUT=<carpeta>]
 *   node _tools/pruebas/probar_quien_lo_consiguio.js
 *
 * Toca como Tadeo, con el dedo (hit-testing real):
 *   · Home #2642 (nos conoció por «otro», lo consiguió Santos): un solo botón «Quién lo consiguió», el de arriba;
 *     el de «Más opciones» no está. La lista trae los dos grupos con su subtítulo y viene puesto Santos.
 *     Elegir un representante manda conocio_cambiar_directo(rep) Y captado_set_directo('') (es una sola persona).
 *   · un Home sin «cómo nos conoció»: el botón está en «Más opciones»; elegir a Santos manda solo captado_set_directo.
 *   · un Red: solo el grupo de representantes.
 * Las dos escrituras se contestan {ok:true} acá (no salen a la base) para ver el cierre del cuadro y el cartel.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const BASE = process.env.BASE || 'http://localhost:8163/app.html', OUT = process.env.OUT || os.tmpdir();
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844;
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){return false;}; window.__posts=[];
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(r&&r[1]==='captado_ficha_pantalla'&&window.__simCap){return f.apply(this,arguments).then(function(res){return res.json();}).then(function(d){
      return new Response(JSON.stringify(Object.assign(d,window.__simCap)),{status:200,headers:{'Content-Type':'application/json'}});});}
    if(r&&(r[1]==='conocio_cambiar_directo'||r[1]==='captado_set_directo')){var p={};try{p=JSON.parse(String(x&&x.body||'{}')).p||{};}catch(e){}
      window.__posts.push({rpc:r[1],p:p});return Promise.resolve(new Response(JSON.stringify({ok:true,key:p.key,conocioEligio:p.conocioEligio||null,captadoPor:p.captadoPor||null}),{status:200,headers:{'Content-Type':'application/json'}}));}
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^demanda_por_deposito$|^catalogo_(red|ruta)$|^tienda_vendedores$/.test(r[1]))){
      window.__posts.push({cortado:r?r[1]:s}); return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const foto = async (pg, nom) => { await pg.waitForTimeout(350); const f = path.join(OUT, nom + '_' + W + '.png'); await pg.screenshot({ path: f }); console.log('       ' + f); };
const botonesQuien = (pg) => pg.evaluate(() => [].filter.call(document.querySelectorAll('#ordDrawer button'), (b) => /consigui/i.test(b.textContent) && b.getClientRects().length).map((b) => ({ t: b.textContent.trim(), id: b.id, arriba: !!b.closest('#ordConocio') })));
const leerCuadro = (pg) => pg.evaluate(() => { const s = document.getElementById('quienSel'); if (!s) return null;
  return { grupos: [].map.call(s.querySelectorAll('optgroup'), (g) => ({ l: g.label, n: g.children.length, ops: [].map.call(g.children, (o) => o.value) })), valor: s.value, dis: s.disabled }; });

(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: W < 800, hasTouch: W < 800 });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  const tocar = async (sel) => { if (W < 800) await pg.tap(sel); else await pg.click(sel); };
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.openOrdDetail === 'function' && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 120000 });
    await pg.waitForTimeout(2500);
    const casos = await pg.evaluate(() => {
      const a = D.pedidos.find((x) => x.h === 'Home' && String(x.n) === '2642');
      const b = D.pedidos.filter((x) => x.h === 'Home' && x.es === 'Entregado' && String(x.n) !== '2642' && !/prueba/i.test(x.c || '')).slice(-1)[0];
      const c = D.pedidos.filter((x) => x.h === 'Red' && !/prueba/i.test(x.c || '')).slice(-1)[0];
      const m = (p) => p ? [p.h, String(p.n), p.r || 0, p.c] : null; return { a: m(a), b: m(b), c: m(c) };
    });
    console.log('casos', JSON.stringify(casos));

    // 1. Home #2642: el botón de arriba, uno solo.
    console.log('\n== Home #2642 (' + (casos.a && casos.a[3]) + ') ==');
    await pg.evaluate((k) => openOrdDetail(k[0], k[1], k[2]), casos.a);
    await pg.waitForFunction(() => { const e = document.getElementById('ordConocio'); return e && !e.hidden; }, null, { timeout: 20000 }).catch(() => {});
    await pg.evaluate(() => { const d = document.getElementById('ordMas'); if (d) d.open = true; });
    await pg.waitForTimeout(500);
    let bs = await botonesQuien(pg);
    chk('un solo botón «Quién lo consiguió», el de arriba (el de «Más opciones» se fue)', bs.length === 1 && bs[0].t === 'Quién lo consiguió' && bs[0].arriba, bs);
    await pg.evaluate(() => document.querySelector('#ordConocio button').scrollIntoView({ block: 'center' }));
    await foto(pg, 'quien_ficha_2642');
    await tocar('#ordConocio button');
    await pg.waitForSelector('#quienSel', { timeout: 20000 });
    let q = await leerCuadro(pg);
    chk('dos grupos con su subtítulo', q && q.grupos.length === 2 && q.grupos[0].l === 'Representantes · reparto de la escala' && q.grupos[1].l === 'Empleados · premio por cliente nuevo' && q.grupos[0].n > 0 && q.grupos[1].n > 0, q);
    chk('viene puesto Santos (empleado)', q && q.valor === 'e:Santos Bullrich', q && q.valor);
    await foto(pg, 'quien_cuadro_2642');
    const txt = await pg.evaluate(() => document.querySelector('#quienOv').innerText);
    if (q.dis) {
      chk('premio ya pagado: la lista trabada, lo dice y solo «Cerrar»', /ya tiene un pago/.test(txt) && !(await pg.$('#quienOk')), txt);
      await tocar('#quienOv .aj-btn.ghost');
      chk('«Cerrar» cierra', !(await pg.$('#quienOv')));
      // El camino que guarda en los dos campos, con la quincena simulada sin pagar.
      await pg.evaluate(() => { window.__simCap = { pagada: false }; });
      await tocar('#ordConocio button');
      await pg.waitForSelector('#quienSel:not([disabled])', { timeout: 20000 });
      q = await leerCuadro(pg);
    }
    const rep = q.grupos[0].ops[0];
    await pg.selectOption('#quienSel', rep);
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#quienOk');
    await pg.waitForFunction(() => !document.getElementById('quienOv'), null, { timeout: 15000 }).catch(() => {});
    let ps = await pg.evaluate(() => window.__posts);
    chk('representante: conocio_cambiar_directo(' + rep.slice(2) + ') y captado_set_directo(vacío), nada más', ps.length === 2 && ps[0].rpc === 'conocio_cambiar_directo' && ps[0].p.conocioEligio === rep.slice(2) && ps[1].rpc === 'captado_set_directo' && ps[1].p.captadoPor === '' && ps.every((x) => x.p && x.p.key === 'Home|2642' && x.p.clientOpId), ps);
    chk('el cuadro se cerró', !(await pg.$('#quienOv')));
    await pg.evaluate(() => { window.__simCap = null; });

    // 2. Un Home sin «cómo nos conoció»: el botón en «Más opciones».
    console.log('\n== Home #' + casos.b[1] + ' (' + casos.b[3] + ') ==');
    await pg.evaluate((k) => openOrdDetail(k[0], k[1], k[2]), casos.b);
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => { const d = document.getElementById('ordMas'); if (d) d.open = true; });
    await pg.waitForTimeout(400);
    bs = await botonesQuien(pg);
    chk('un solo botón, en «Más opciones»', bs.length === 1 && bs[0].id === 'ordQuienMas' && !bs[0].arriba, bs);
    await pg.evaluate(() => document.getElementById('ordQuienMas').scrollIntoView({ block: 'center' }));
    await tocar('#ordQuienMas');
    await pg.waitForSelector('#quienSel', { timeout: 20000 });
    q = await leerCuadro(pg);
    chk('dos grupos', q && q.grupos.length === 2, q);
    const yaSantos = q.valor === 'e:Santos Bullrich';
    await pg.selectOption('#quienSel', yaSantos ? '' : 'e:Santos Bullrich');
    await pg.evaluate(() => { window.__posts = []; });
    await tocar('#quienOk');
    await pg.waitForFunction(() => !document.getElementById('quienOv'), null, { timeout: 15000 }).catch(() => {});
    ps = await pg.evaluate(() => window.__posts);
    chk('empleado: solo captado_set_directo', ps.length === 1 && ps[0].rpc === 'captado_set_directo' && ps[0].p.captadoPor === (yaSantos ? '' : 'Santos Bullrich'), ps);

    // 3. Red: solo representantes.
    if (casos.c) {
      console.log('\n== Red #' + casos.c[1] + ' ==');
      await pg.evaluate((k) => quienEditar(k[0], k[1], k[3]), casos.c);
      await pg.waitForSelector('#quienSel', { timeout: 20000 });
      q = await leerCuadro(pg);
      chk('Red: solo el grupo de representantes', q && q.grupos.length === 1 && q.grupos[0].l === 'Representantes · reparto de la escala', q);
      await pg.evaluate(() => { const o = document.getElementById('quienOv'); if (o) o.remove(); });
    }
    chk('sin errores en la página', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  await br.close();
  console.log('\n' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
