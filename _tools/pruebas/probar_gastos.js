/* RESULTADOS › GASTOS (29/11/2026, encargo T, 933). La pantalla pinta lo que devuelve `eerr_gastos_pantalla(mes)`.
   Sin login (?prueba=1), Chromium, a 390 y a 1440: se le da la respuesta REAL de la base (archivos del scratchpad que
   NO van al repo: tienen nombres) y se exige:
   · el total arriba y en la tabla = la suma de las cuentas = los renglones de gastos del EERR (`meses[5].eerr`);
   · cada cuenta con su monto; abierta, sus gastos suman la cuenta;
   · fijos + variables = total; Tadeo + Lucas + Maleu = total (el filtro);
   · un gasto que sube contra el mes anterior sale en rojo;
   · el gráfico de 6 meses con el total y 5 cuentas; sin scroll de costado; sin errores;
   · marcar un gasto: el pedido a `gasto_marca_directo` sale con la marca contraria y los extraordinarios cambian.
     DATOS="gas_2026-11.json,gas_2026-10.json" PW=<playwright-core> BASE=http://localhost:8187/app.html node probar_gastos.js
   Cada archivo: la salida de `select eerr_gastos_pantalla('aaaa-mm')::text`. */
'use strict';
const fs = require('fs');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const P = (n) => { const v = Math.round(Number(n) || 0); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-AR'); };
const datos = (process.env.DATOS || '').split(',').filter(Boolean).map((f) => ({ nom: f.split(/[\\/]/).pop(), d: JSON.parse(fs.readFileSync(f, 'utf8')) })).filter((x) => x.d && x.d.ok);
if (!datos.length) { console.log('Falta DATOS'); process.exit(2); }
const suma = (m, r) => Object.keys(m || {}).reduce((a, k) => a + (!r || k === r ? Number(m[k]) || 0 : 0), 0);
(async () => {
  const br = await pw.chromium.launch();
  try {
    for (const ancho of [390, 1440]) {
      const ctx = await br.newContext({ viewport: { width: ancho, height: 900 }, deviceScaleFactor: ancho < 500 ? 2 : 1, isMobile: ancho < 500, hasTouch: ancho < 500, serviceWorkers: 'block' });
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
      await pg.goto(BASE + (BASE.indexOf('?') < 0 ? '?' : '&') + 'prueba=1&v=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => typeof _resGas === 'function' && typeof _GAS === 'object' && !!document.getElementById('resBody'), null, { timeout: 60000 }).catch(() => {});
      chk(ancho + ' · el ERP tiene la pantalla nueva (_GAS)', await pg.evaluate(() => typeof _GAS === 'object' && typeof _gasTraer === 'function'));
      for (const x of datos) {
        const d = x.d, u = d.meses.length - 1, tag = ancho + ' · ' + x.nom + ' · ';
        const cuentas = d.cuentas.map((c) => ({ c: c.c, nom: c.nombre, comp: c.comp, v: suma(d.ser[u][c.c]), a: suma((d.a || {})[c.c]) }));
        const tot = cuentas.reduce((a, c) => a + c.v, 0);
        chk(tag + 'la base cierra contra el EERR (' + P(tot) + ' = ' + P(d.meses[u].eerr) + ')', Math.abs(tot - d.meses[u].eerr) < 0.01);
        const pintar = (resp, abiertas) => pg.evaluate((a) => {
          var d = a.d, ym = d.mes;
          go('resultados'); var p = document.getElementById('p-resultados'); if (p) { p.classList.remove('role-hidden'); p.classList.remove('hidden'); }
          RES.v = 'gas'; RES.mes = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1);
          _GAS.d[ym] = JSON.parse(JSON.stringify(d)); _GAS.t[ym] = Date.now(); _GAS.resp = a.resp; _GAS.abiertas = a.ab;
          resPintar();
          var box = document.getElementById('resBody'), txt = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
          var filas = [].map.call(box.querySelectorAll('.lib-tabla .res-f:not(.res-cab)'), function (f) {
            var vs = f.querySelector('.res-vs'); return { n: txt(f.querySelector('.res-n')), m: txt(f.querySelector('.res-m')), vs: vs ? vs.className : '' }; });
          return { hero: txt(box.querySelector('.res-hero-v')), ks: [].map.call(box.querySelectorAll('.res-k'), function (k) { return { l: txt(k.querySelector('.res-k-l')), v: txt(k.querySelector('.res-k-v')) }; }),
            filas: filas, its: [].map.call(box.querySelectorAll('.lib-tabla .gas-its .gas-it-m'), txt),
            graf: !!box.querySelector('.evu-graf svg'), ley: box.querySelectorAll('.res-ley-i').length,
            costado: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            seg: [].map.call(box.querySelectorAll('.gas-seg button'), function (b) { return txt(b) + (b.classList.contains('on') ? '*' : ''); }) };
        }, { d, resp, ab: abiertas || {} });
        const r = await pintar('', {});
        chk(tag + 'el total arriba = ' + P(tot), r.hero === P(tot), r.hero);
        const ft = r.filas.find((f) => f.n === 'Total');
        chk(tag + 'la fila Total = ' + P(tot), ft && ft.m === P(tot), ft);
        let bien = 0, rojo = 0, rojoMal = [];
        cuentas.filter((c) => Math.abs(c.v) >= 0.5 || Math.abs(c.a) >= 0.5).forEach((c) => {
          const f = r.filas.find((z) => z.n.indexOf(c.nom) === 0);
          if (f && f.m === P(c.v)) bien++; else rojoMal.push([c.nom, P(c.v), f]);
          if (f && Math.round(c.v) > Math.round(c.a) && Math.round(c.a) !== 0) { rojo++; if (f.vs.indexOf('mal') < 0) rojoMal.push(['no rojo', c.nom, f]); }
        });
        chk(tag + bien + ' cuentas con su monto, ' + rojo + ' que suben en rojo', rojoMal.length === 0 && bien > 5, rojoMal);
        const k = {}; r.ks.forEach((z) => { k[z.l] = z.v; });
        const fijo = cuentas.filter((c) => c.comp === 'fijo').reduce((a, c) => a + c.v, 0);
        chk(tag + 'fijos ' + P(fijo) + ' + variables ' + P(tot - fijo), k.Fijos === P(fijo) && k.Variables === P(tot - fijo), k);
        const extra = d.items.filter((y) => (y.marca ? y.marca === 'extraordinario' : !y.rec)).reduce((a, y) => a + Number(y.m), 0);
        chk(tag + 'extraordinarios ' + P(extra), k.Extraordinarios === P(extra), k);
        chk(tag + 'el gráfico de 6 meses: total + 5 cuentas', r.graf && r.ley === 6, r);
        chk(tag + 'sin scroll de costado', r.costado <= 0, r.costado);
        /* el filtro por responsable: las partes suman el total */
        let partes = 0;
        for (const resp of ['Tadeo', 'Lucas', 'Maleu']) {
          const rr = await pintar(resp, {}), esp = cuentas.reduce((a, c) => a + suma(d.ser[u][c.c], resp), 0);
          partes += esp;
          chk(tag + resp + ': ' + P(esp), rr.hero === P(esp) && rr.seg.indexOf(resp + '*') >= 0, rr.hero);
        }
        chk(tag + 'Tadeo + Lucas + Maleu = el total', Math.abs(partes - tot) < 0.01, [partes, tot]);
        /* una cuenta abierta: sus gastos suman la cuenta */
        const grande = cuentas.slice().sort((p, q) => q.v - p.v).find((c) => d.items.filter((y) => y.c === c.c).length > 1);
        if (grande) {
          const ra = await pintar('', { ['c_' + grande.c]: true }), s = d.items.filter((y) => y.c === grande.c).reduce((a, y) => a + Number(y.m), 0);
          chk(tag + grande.nom + ' abierta: ' + ra.its.length + ' gastos que suman ' + P(s) + ' = ' + P(grande.v), ra.its.length === d.items.filter((y) => y.c === grande.c).length && Math.abs(s - grande.v) < 0.01, ra.its);
        }
      }
      /* marcar: el pedido sale con la marca contraria y el total de extraordinarios cambia */
      const x = datos[0], d = x.d;
      const y = d.items.find((z) => !z.prov && z.rec && !z.marca);
      if (y) {
        const rm = await pg.evaluate((a) => {
          var d = a.d, ym = d.mes, pedido = null, viejo = window._baseRpc;
          window._baseRpc = function (rpc, args) { if (rpc === 'gasto_marca_directo') { pedido = args; return Promise.resolve({ ok: true }); } return viejo(rpc, args); };
          RES.v = 'gas'; RES.mes = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1);
          _GAS.d[ym] = JSON.parse(JSON.stringify(d)); _GAS.t[ym] = Date.now(); _GAS.resp = ''; _GAS.abiertas = {};
          resPintar();
          var ex = function () { var k = [].find.call(document.querySelectorAll('#resBody .res-k'), function (e) { return /Extraordinarios/.test(e.textContent); }); return k ? k.querySelector('.res-k-v').textContent : ''; };
          var antes = ex(); gasMarcar(a.clave); var despues = ex();
          window._baseRpc = viejo;
          return { antes: antes, despues: despues, pedido: pedido };
        }, { d, clave: y.clave });
        chk(ancho + ' · marcar «' + (y.nom || y.c) + '» como extraordinario: pide la marca y suma ' + P(y.m), rm.pedido && rm.pedido.p && rm.pedido.p.marca === 'extraordinario' && rm.antes !== rm.despues, rm);
      }
      chk(ancho + ' · sin errores en la página', errs.length === 0, errs);
      await ctx.close();
    }
  } finally { await br.close(); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
