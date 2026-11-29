/* PAGOS A PROVEEDORES: LO DE UN PEDIDO YA ENTREGADO QUE NUNCA SE MARCÓ RECIBIDO (29/11/2026, encargo N). Entra como el ROBOT
   a 390 (WebKit con toque; MOTOR=chromium si no abre), abre Compras en modo Pagos y le pone a `busqueda` dos proveedores
   PRUEBA (solo en memoria): A con 2 OC «Pendiente» de un pedido entregado y deuda en 2 semanas, B sin nada pendiente.
   Las dos acciones se interceptan (no escriben: la base de `recepcion_hoja_directo` y de la 927 se probó en seco) y se
   exige lo que mandan:
     · no hay cartel suelto arriba; A tiene «Falta saber de dónde salió: $32.500 · 4 Margarita y 1 Calabaza del pedido de
       …» con «Se lo compré» y «Salió del freezer»; B no tiene nada de eso; la deuda total NO suma lo sin recibir;
     · «Se lo compré» → recepcion_hoja_directo con las 2 filas, lo pedido como recibido;
     · «Salió del freezer» → compra_salio_del_freezer_directo con la clave del pedido y las 2 OC;
     · el pie de cada tarjeta es UN renglón: «Ver las 2 semanas · Más», y todo entra en 390.
     PW=<playwright-core> BASE=http://localhost:8187/app.html OUT=<dir> node probar_sin_recibir.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', OUT = process.env.OUT || os.tmpdir(), MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const ACC = /recepcion_hoja_directo|compra_salio_del_freezer_directo/;
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(m){(window.__conf=window.__conf||[]).push(String(m));return true;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(r&&/^(recepcion_hoja_directo|compra_salio_del_freezer_directo)$/.test(r[1]))return f.apply(this,arguments);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const PONER = () => {
  const busqueda = window.__abaDatos();
  const oc = (n, r, prod, q, ct) => ({ oc: n, r, prov: 'PRUEBA Prov A', prod, abbr: 'PRUEBA', q, ct, est: 'Pendiente', ent: true, cliente: 'Prueba Cliente', canal: 'Home', nped: '990950' });
  busqueda.ocs = (busqueda.ocs || []).filter((o) => !/^PRUEBA Prov/.test(o.prov)).concat([oc('OC-PR1', 999901, 'Pizzas Individuales — Margarita', 4, 26000), oc('OC-PR2', 999902, 'Pizzas Individuales — Calabaza', 1, 6500)]);
  busqueda.deudas = [
    { n: 'PRUEBA Prov A', total: 50000, neto: 50000, original: 50000, pagado: 0, semanas: [{ sem: 47, original: 20000, pendiente: 20000, pagado: 0 }, { sem: 48, original: 30000, pendiente: 30000, pagado: 0 }] },
    { n: 'PRUEBA Prov B', total: 20000, neto: 20000, original: 20000, pagado: 0, semanas: [{ sem: 47, original: 5000, pendiente: 5000, pagado: 0 }, { sem: 48, original: 15000, pendiente: 15000, pagado: 0 }] }];
  _renderPagosInner();
};
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    const mandado = [];
    await ctx.route(ACC, async (route) => { mandado.push({ fn: (/rpc\/([a-z_]+)/.exec(route.request().url()) || [])[1], body: JSON.parse(route.request().postData() || '{}') });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, directo: true }) }); });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    /* Compras en modo Pagos (el robot no es admin: se abre la página directo, como hace go('pagos')) */
    await pg.evaluate(() => { document.documentElement.classList.add('modo-pag'); document.querySelectorAll('.pg').forEach(function (e) { e.classList.toggle('on', e.id === 'p-busqueda'); }); abrirTab('abast'); try { _abaModoPag(true); } catch (e) {} });
    await pg.waitForFunction(() => typeof window.__abaDatos === 'function' && typeof _renderPagosInner === 'function' && !!document.getElementById('pagosList'), null, { timeout: 90000 });
    await T(4000);   /* que termine su propia carga, así no pisa lo de la prueba */
    await pg.evaluate(() => { try { abaSwitchTab('pagos'); } catch (e) {} });
    await T(1500);
    await pg.evaluate(() => { document.querySelectorAll('.pg').forEach(function (e) { e.classList.toggle('on', e.id === 'p-busqueda'); }); });
    await pg.evaluate(PONER);
    await T(500);
    const L = await pg.evaluate(() => {
      const w = document.getElementById('pagosList'), cards = [].slice.call(w.querySelectorAll('.deuda-card'));
      const card = (n) => cards.filter((c) => (c.querySelector('.deuda-prov') || {}).textContent === n)[0];
      const A = card('PRUEBA Prov A'), B = card('PRUEBA Prov B');
      const pie = (c) => { const p = c && c.querySelector('.deuda-pie'); if (!p) return null; const s = [].map.call(p.querySelectorAll(':scope>details>summary'), (x) => ({ t: x.textContent.trim(), top: Math.round(x.getBoundingClientRect().top), h: Math.round(x.getBoundingClientRect().height) })); return { s, txt: p.innerText.split('\n')[0] }; };
      const sr = A && A.querySelector('.aba-sinrec');
      const tot = (w.querySelector('.aba-res-c b') || {}).textContent || '';
      return { cartel: /nunca se marcaron|POR PROVEEDOR/.test(w.textContent), hayA: !!A, hayB: !!B, sr: sr ? sr.innerText.replace(/\s+/g, ' ') : '',
        botA: sr ? [].map.call(sr.querySelectorAll('button'), (b) => b.textContent) : [], srB: B ? B.querySelectorAll('.aba-sinrec').length : -1,
        pieA: pie(A), pieB: pie(B), tot, scrollW: document.documentElement.scrollWidth,
        anchoA: A ? Math.round(A.getBoundingClientRect().right) : 0, altoA: A ? Math.round(A.getBoundingClientRect().height) : 0, altoB: B ? Math.round(B.getBoundingClientRect().height) : 0 };
    });
    console.log('       A: «' + L.sr + '» · ' + JSON.stringify(L.botA));
    console.log('       pie A: ' + JSON.stringify(L.pieA) + ' · alto A ' + L.altoA + ' · alto B ' + L.altoB + ' · total «' + L.tot + '»');
    await pg.evaluate(() => { const c = [].filter.call(document.querySelectorAll('#pagosList .deuda-card'), (x) => /PRUEBA Prov A/.test(x.textContent))[0]; if (c) c.scrollIntoView(); });
    await pg.screenshot({ path: path.join(OUT, 'sin_recibir_390.png') });
    chk('no queda el cartel suelto de arriba', !L.cartel);
    chk('A: «Falta saber de dónde salió: $32.500» con qué y de qué pedido', /Falta saber de dónde salió: \$32\.500/.test(L.sr) && /4 Margarita y 1 Calabaza del pedido de Prueba Cliente, entregado/.test(L.sr), L.sr);
    chk('A: los dos botones', L.botA.join('|') === 'Se lo compré|Salió del freezer', L.botA);
    chk('B (sin nada pendiente): no tiene el bloque', L.hayB && L.srB === 0, L);
    chk('la deuda total no suma lo sin recibir', !/32\.500/.test(L.tot), L.tot);
    chk('pie en un renglón: «Ver las 2 semanas · Más»', L.pieA && L.pieA.s.length === 2 && L.pieA.s[0].t === 'Ver las 2 semanas' && L.pieA.s[1].t.replace(/^·\s*/, '') === 'Más' && L.pieA.s[0].top === L.pieA.s[1].top, L.pieA);
    chk('B también: pie en un renglón', L.pieB && L.pieB.s.length === 2 && L.pieB.s[0].top === L.pieB.s[1].top, L.pieB);
    chk('entra en 390', L.scrollW <= 390 && L.anchoA <= 390, L);
    /* «Se lo compré» */
    await pg.locator('#pagosList .aba-sinrec[data-k="Home|990950"] button', { hasText: 'Se lo compré' }).first().tap();
    await pg.waitForFunction(() => true); await T(1500);
    const r1 = mandado.filter((m) => m.fn === 'recepcion_hoja_directo')[0];
    const g = r1 && r1.body.p && r1.body.p.recepcion && r1.body.p.recepcion.groups;
    chk('Se lo compré → recepcion_hoja_directo con las 2 filas y lo pedido como recibido', !!g && g.length === 2 && g.every((x) => x.qtyRecibida === x.pedido && x.prov === 'PRUEBA Prov A')
      && g.map((x) => x.rows.join()).sort().join('|') === '999901|999902' && !!r1.body.p.clientOpId && Array.isArray(r1.body.p.conteos) && !r1.body.p.conteos.length, r1);
    const conf = await pg.evaluate(() => window.__conf || []);
    chk('pidió confirmación en un renglón (recibido)', /se suma \$32\.500 a lo que le debés a PRUEBA Prov A/.test(conf[0] || ''), conf);
    /* «Salió del freezer»: se vuelve a poner la prueba (el refresco la sacó) */
    await pg.evaluate(PONER); await T(500);
    await pg.locator('#pagosList .aba-sinrec[data-k="Home|990950"] button', { hasText: 'Salió del freezer' }).first().tap();
    await T(1500);
    const r2 = mandado.filter((m) => m.fn === 'compra_salio_del_freezer_directo')[0];
    chk('Salió del freezer → compra_salio_del_freezer_directo con el pedido y las 2 OC', !!r2 && r2.body.p.key === 'Home|990950' && r2.body.p.ocs.join() === 'OC-PR1,OC-PR2' && !!r2.body.p.clientOpId, r2);
    const conf2 = await pg.evaluate(() => window.__conf || []);
    chk('pidió confirmación en un renglón (freezer)', /^Cancela la compra y descuenta 4 Margarita y 1 Calabaza de .+\.$/.test(conf2[1] || ''), conf2);
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
