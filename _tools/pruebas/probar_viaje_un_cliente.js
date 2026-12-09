/* UNA VENTA = UN CLIENTE en el detalle del día de Inicio (9/12/2026). Tadeo: «¿por qué mierda dice que Angeles se llevó 4
   pedidos en un viaje?». El 8/12 fueron 4 clientes a la misma casa en un viaje y la fila decía el nombre del primero con la
   suma de los cuatro. Abre Inicio, toca el día con el dedo y lee los renglones. Solo lee: corta toda escritura.
   DIA=2026-12-08 PW=<playwright-core> SES_ADMIN=<sesion.json de sesion_prueba.py> BASE=<…/app.html> ANCHO=393|1440 node _tools/pruebas/probar_viaje_un_cliente.js
   Chequea: ningún renglón junta pedidos de clientes distintos; cada renglón con «mismo viaje que…» nombra a otro cliente
   que tiene su propio renglón; «Ventas» = cantidad de renglones = el número del cuadrado del día; la suma de los
   renglones = «Vendido». Con CASA=nombre1,nombre2,… además exige un renglón propio para cada uno. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW);
const DIA = process.env.DIA || '2026-12-08';
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 800 : 852, BASE = process.env.BASE, OUT = process.env.OUT || '.';
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
const INIT = (ses) => String.raw`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',` + JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true })) + String.raw`);}catch(e){}
  window.confirm=function(){ return false; }; window.prompt=function(){ return null; };
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\/v1\/token/.test(s)&&(/script\.google\.com/.test(s)||!r||!/_(pantalla|datos|base)$|^permiso_base$|^mi_deposito$|^catalogo_(red|ruta)$|^pedidos_|^ventas_|^libro_/.test(r[1])))
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: W < 800, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  try {
    await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof window.rtDiaVer === 'function', null, { timeout: 120000 });
    await pg.evaluate(() => { if (typeof cur === 'undefined' || cur !== 'inicio') go('inicio'); });
    const cuad = '[data-dia="' + DIA + '"]';
    await pg.waitForFunction((c) => !!document.querySelector(c), cuad, { timeout: 60000 });
    await pg.waitForTimeout(2500);   /* que lleguen los pedidos del día (la lista se completa en tandas) */
    const l = pg.locator(cuad + ' >> visible=true').first(); await l.scrollIntoViewIfNeeded();
    if (W < 800) await l.tap(); else await l.click();
    await pg.waitForFunction(() => document.querySelectorAll('.rt-dd .rt-dd-f').length > 0, null, { timeout: 30000 });
    await pg.waitForTimeout(800);
    const R = await pg.evaluate((dia) => {
      const k = {}; [].forEach.call(document.querySelectorAll('.rt-dd .rt-dd-k > div'), (d) => { const s = d.querySelector('span'), b = d.querySelector('b'); if (s && b) k[s.textContent.trim()] = b.textContent.replace(/\s+/g, ' ').trim(); });
      const num = (t) => Number(String(t || '').replace(/[^\d]/g, '')) || 0;
      /* Solo lo entregado: los renglones de «falta entregar» van con el número «·». */
      const filas = [].filter.call(document.querySelectorAll('.rt-dd .rt-dd-f'), (f) => { const o = f.querySelector('.rt-dd-o'); return o && !o.classList.contains('pend'); }).map((f) => {
        const ns = [].map.call(f.querySelectorAll('.rt-dd-n'), (b) => b.textContent.replace('#', '').trim());
        const sm = (f.querySelector('.rt-dd-i small') || {}).textContent || '';
        const solo = (sm.match(/#(\d+)/g) || []).map((x) => x.slice(1));
        const peds = ns.length ? ns : solo;
        const clis = [...new Set(peds.map((n) => { const p = (D.pedidos || []).find((p) => String(p.n) === n && ['Home', 'Pilar', 'Clubes', 'Red'].indexOf(p.h) >= 0 && !p.hist); return p ? String(p.c).replace(/\s*\(Red:[^)]*\)\s*$/, '').trim().toLowerCase() : '?' + n; }))];
        const smE = f.querySelector('.rt-dd-i small'), iE = f.querySelector('.rt-dd-i'), dE = f.querySelector('.rt-dd-d');
        const pisa = !!(smE && (smE.scrollWidth > smE.clientWidth + 1 || (iE && dE && iE.getBoundingClientRect().right > dE.getBoundingClientRect().left + 1)));
        return { pisa, nom: (f.querySelector('.rt-dd-i b') || {}).textContent || '', sub: sm.replace(/\s+/g, ' ').trim(), $: num((f.querySelector('.rt-dd-d b') || {}).textContent), peds, clis, vj: ((f.querySelector('.rt-dd-vj') || {}).textContent || '') };
      });
      const c = document.querySelector('[data-dia="' + dia + '"] b');
      return { k, filas, cuadrado: c ? num(c.textContent) : null };
    }, DIA);
    R.filas.forEach((f, i) => console.log('    ' + (i + 1) + '. ' + f.nom + ' · $' + f.$ + ' · ' + f.sub));
    console.log('    ' + JSON.stringify(R.k));
    const mezcla = R.filas.filter((f) => f.clis.length > 1);
    chk('ningún renglón junta pedidos de clientes distintos', !mezcla.length, mezcla.map((f) => f.nom + ': ' + f.clis.join(' + ')));
    const noms = R.filas.map((f) => f.nom.trim().toLowerCase());
    const vjMal = R.filas.filter((f) => f.vj && !noms.some((n) => f.vj.toLowerCase().indexOf(n) >= 0 && n !== f.nom.trim().toLowerCase()));
    chk('cada «mismo viaje que…» nombra a otro cliente con su renglón (' + R.filas.filter((f) => f.vj).length + ' marcas)', !vjMal.length, vjMal);
    const vt = Number(String(R.k['Ventas'] || R.k['Entregas'] || '').replace(/\D/g, ''));
    chk('«Ventas» del día = renglones (' + vt + ' / ' + R.filas.length + ')', vt === R.filas.length, R.k);
    chk('el cuadrado del día dice lo mismo (' + R.cuadrado + ')', R.cuadrado === vt, R.cuadrado);
    const sum = R.filas.reduce((a, f) => a + f.$, 0), vend = Number(String(R.k['Vendido'] || '').replace(/\D/g, ''));
    chk('la suma de los renglones = «Vendido» ($' + sum + ')', Math.abs(sum - vend) <= R.filas.length, { sum, vend });
    for (const n of String(process.env.CASA || '').split(',').map((x) => x.trim()).filter(Boolean)) {
      const f = R.filas.filter((f) => f.nom.trim().toLowerCase() === n.toLowerCase());
      chk(n + ': su propio renglón, solo con lo suyo', f.length >= 1 && f.every((x) => x.clis.length === 1), f);
    }
    const pis = R.filas.filter((f) => f.pisa).map((f) => f.nom);
    chk('ningún texto del renglón se sale de su columna ni pisa el monto (' + W + ')', !pis.length, pis);
    chk('sin errores de JS', !errs.length, errs);
    await pg.evaluate(() => { const e = document.querySelector('.rt-dd .rt-dd-vj') || document.querySelector('.rt-dd'); if (e) e.scrollIntoView({ block: 'center' }); });
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: path.join(OUT, 'viaje_' + DIA + '_' + W + '.png'), fullPage: false });
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  console.log(ok + ' ok · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})();
