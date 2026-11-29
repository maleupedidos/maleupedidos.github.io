/* RESULTADOS › ECONÓMICO «COMO EN LOS LIBROS» (29/11/2026, encargo S, 932). La pantalla pinta lo que devuelve
   `eerr_libros_pantalla(mes)` y no suma nada propio. Sin login (?prueba=1), Chromium, a 390 y a 1440: se le da a la
   pantalla la respuesta REAL de la base (bajada a archivos que NO van al repo: tienen nombres de clientes) y se exige:
   · el neto, los subtotales y las entregas, iguales a los de la base;
   · cada renglón se abre en sus cuentas y las cuentas suman el renglón; una cuenta se abre en sus movimientos;
   · UNA regla de color: verde si el número sube contra el mes anterior, rojo si baja (los egresos vienen en negativo);
   · el encabezado «vs oct al 29» entero, sin cortar; sin scroll de costado; la proyección y el punto de equilibrio.
     DATOS="lib_2026-11.json,lib_2026-10.json" PW=<playwright-core> BASE=http://localhost:8187/app.html node probar_eerr_libros.js
   Cada archivo: la salida de `select eerr_libros_pantalla('aaaa-mm')::text`. Un archivo con {nov, oct} también vale. */
'use strict';
const fs = require('fs');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const P = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-AR'); };
const datos = [];
(process.env.DATOS || '').split(',').filter(Boolean).forEach((f) => {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (j && j.ok) datos.push({ nom: f.split(/[\\/]/).pop(), d: j });
  else Object.keys(j || {}).forEach((k) => { if (j[k] && j[k].ok) datos.push({ nom: f.split(/[\\/]/).pop() + ':' + k, d: j[k] }); });
});
if (!datos.length) { console.log('Falta DATOS'); process.exit(2); }
(async () => {
  const br = await pw.chromium.launch();
  try {
    for (const ancho of [390, 1440]) {
      const ctx = await br.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: ancho < 500 ? 2 : 1, isMobile: ancho < 500, hasTouch: ancho < 500, serviceWorkers: 'block' });
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
      await pg.goto(BASE + (BASE.indexOf('?') < 0 ? '?' : '&') + 'prueba=1&v=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => typeof _resEco === 'function' && typeof _LIB === 'object' && !!document.getElementById('resBody'), null, { timeout: 60000 }).catch(() => {});
      chk(ancho + ' · el ERP tiene la pantalla nueva (_LIB, _resEco)', await pg.evaluate(() => typeof _LIB === 'object' && typeof _libTraer === 'function'));
      for (const x of datos) {
        const d = x.d, L = d.L, R = L.R, A = d.A, ym = d.mes, tag = ancho + ' · ' + x.nom + ' · ';
        const r = await pg.evaluate((a) => {
          var d = a.d, ym = d.mes;
          go('resultados'); var p = document.getElementById('p-resultados'); if (p) { p.classList.remove('role-hidden'); p.classList.remove('hidden'); }
          RES.v = 'eco'; RES.mes = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1);
          _LIB.d[ym] = d; _LIB.t[ym] = Date.now(); _LIB.abiertas = { r_fij: true, r_var: true, c_fij_software: true }; _LIB.todos = {};
          resPintar();
          var box = document.getElementById('resBody'), txt = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
          var cab = box.querySelector('.lib-tabla .res-cab .res-c');
          var filas = [].map.call(box.querySelectorAll('.lib-tabla .res-f:not(.res-cab)'), function (f) {
            var vs = f.querySelector('.res-vs'); return { n: txt(f.querySelector('.res-n')), m: txt(f.querySelector('.res-m')), cls: f.className, vs: vs ? vs.className : '', vsT: txt(vs) }; });
          return { hero: txt(box.querySelector('.res-hero')), ks: [].map.call(box.querySelectorAll('.res-k'), txt), cab: txt(cab),
            cabCorta: cab ? cab.scrollWidth > cab.clientWidth + 1 : true, filas: filas, det: box.querySelectorAll('.lib-det .lib-det-f').length,
            costado: document.documentElement.scrollWidth - document.documentElement.clientWidth, cards: [].map.call(box.querySelectorAll('.lib-card'), txt) };
        }, { d });
        chk(tag + 'el neto de la base en el título (' + P(R.neto) + ')', r.hero.indexOf(P(R.neto)) >= 0, r.hero);
        const vsNom = 'vs ' + ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][Number(A.mes.slice(5, 7)) - 1] + (L.enCurso ? ' al ' + A.dia : '');
        chk(tag + 'el encabezado dice «' + vsNom + '» entero', r.cab === vsNom && !r.cabCorta, r);
        const tot = { 'Margen bruto': R.mb, 'Contribución marginal': R.mc, 'Resultado operativo': R.ro, 'Resultado neto': R.neto, 'Ventas': R.ventas, 'Gastos fijos': R.fij, 'Gastos variables': R['var'] };
        Object.keys(tot).forEach((k) => { const f = r.filas.find((z) => z.n.indexOf(k) === 0);
          chk(tag + k + ' = ' + P(tot[k]), f && f.m === P(tot[k]), f); });
        /* una sola regla de color */
        const prev = { 'Margen bruto': A.R.mb, 'Gastos fijos': A.R.fij, 'Gastos variables': A.R['var'], 'Resultado neto': A.R.neto, 'Ventas': A.R.ventas };
        Object.keys(prev).forEach((k) => { const f = r.filas.find((z) => z.n.indexOf(k) === 0), sube = tot[k] - prev[k];
          if (Math.abs(sube) < 0.5) return;
          chk(tag + k + ': ' + (sube > 0 ? 'sube → verde ↗' : 'baja → rojo ↘'), f && f.vs.indexOf(sube > 0 ? 'bien' : 'mal') >= 0 && f.vsT.charAt(0) === (sube > 0 ? '↗' : '↘'), f); });
        /* las cuentas suman su renglón */
        ['fij', 'var'].forEach((ren) => {
          const cs = L.cuentas.filter((c) => c.ren === ren && (Math.abs(c.v) >= 0.5 || (A.cuentas.find((y) => y.c === c.c) || {}).v));
          const shown = r.filas.filter((z) => z.cls.indexOf('lib-cta') >= 0 && cs.some((c) => z.n.indexOf(c.nombre) === 0));
          const suma = cs.reduce((a, c) => a + Number(c.v), 0);
          chk(tag + 'abierto «' + ren + '»: ' + cs.length + ' cuentas que suman ' + P(suma) + ' = el renglón', shown.length === cs.length && Math.abs(suma - R[ren]) < 1, { shown: shown.length, cs: cs.length, suma, ren: R[ren] });
        });
        const sw = L.cuentas.find((c) => c.c === 'fij_software');
        if (sw) chk(tag + 'Software y planes abierto: ' + Math.min(40, sw.n) + ' movimientos', r.det === Math.min(40, (sw.det || []).length), r.det);
        const E = L.ent.tot;
        chk(tag + 'Entregas ' + E + ' con su comparación', (r.ks[0] || '').indexOf(String(E)) >= 0 && (r.ks[0] || '').indexOf(vsNom) >= 0, r.ks);
        chk(tag + 'Ticket y Ganancia por entrega con comparación', (r.ks[1] || '').indexOf(vsNom) >= 0 && (r.ks[2] || '').indexOf(vsNom) >= 0, r.ks);
        if (d.pe && d.pe.dia) chk(tag + 'punto de equilibrio: «se cubrieron el día ' + Number(d.pe.dia.slice(8)) + '/' + Number(d.pe.dia.slice(5, 7)) + '»', r.hero.indexOf('se cubrieron el día ' + Number(d.pe.dia.slice(8)) + '/' + Number(d.pe.dia.slice(5, 7))) >= 0, r.hero);
        else if (d.pe && Number(d.pe.fijMes) > 0) chk(tag + 'punto de equilibrio: «Faltan»', r.hero.indexOf('Faltan') >= 0, r.hero);
        if (d.proy) chk(tag + 'proyección ' + P(d.proy.neto) + ' y lo estimado', r.hero.indexOf('Proyección al cierre ' + P(d.proy.neto)) >= 0 && (Math.abs(d.proy.est) < 1 || r.hero.indexOf('Incluye ' + P(Math.abs(d.proy.est))) >= 0), r.hero);
        else chk(tag + 'mes cerrado: sin proyección', r.hero.indexOf('Proyección') < 0, r.hero);
        chk(tag + 'por canal, carne contra congelados y por entrega', r.cards.length === 3 && /Por canal/.test(r.cards[0]) && /Congelados contra carne/.test(r.cards[1]) && /Por entrega/.test(r.cards[2]), r.cards.map((c) => c.slice(0, 40)));
        chk(tag + 'sin scroll de costado', r.costado <= 2, r.costado);
        if (process.env.FOTO) { await pg.evaluate(() => { var b = document.getElementById('boot'); if (b) b.remove(); }); }
        if (process.env.FOTO) await pg.screenshot({ path: process.env.FOTO + '_' + ancho + '_' + x.nom.replace(/[^a-z0-9]/gi, '') + '.png', fullPage: true });
      }
      chk(ancho + ' · sin errores en la página', errs.length === 0, errs);
      await ctx.close();
    }
  } catch (e) { mal++; console.log('  MAL  ' + e.message); }
  finally { await br.close(); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
