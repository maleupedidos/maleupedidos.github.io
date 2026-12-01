/* + PEDIDO: LA CARNE VA POR PIEZA (v1426, 1/12/2026 — Pilar #2644: 4,506 kg de Colita «reservados» en kilos y las 4 piezas
   libres en la tienda). Prueba, con las piezas REALES del freezer y SIN escribir nada:
     1. kilos sueltos de un corte que tiene piezas → GUARDAR frena con «Elegí las piezas de …» y no sale ningún alta;
     2. con una pieza elegida, el borrador (`maleu_np_borrador`) guarda `pz` y «Recuperarlo» la devuelve elegida, con sus kilos;
     3. un borrador viejo (sin `pz`) con kilos de ese corte → la carne NO vuelve en kilos: avisa que hay que elegirlas.
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8155/app.html [USUARIO=luqui] [ANCHOS=393,1350] node probar_alta_piezas.js
   Doble candado: la guarda de `sbses_guarda.js` y, además, la red corta todo POST que no sea una lectura (*_pantalla,
   *_datos, permiso_base) y todo lo que vaya a Apps Script. Si algo intenta escribir, queda anotado y la prueba da MAL. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8155/app.html', USU = process.env.USUARIO || 'luqui';
const ANCHOS = String(process.env.ANCHOS || '393,1350').split(',').map(Number);
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 500))); return !!c; };

(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES (sesion_prueba.py crear)');
  const br = await pw.chromium.launch();
  for (const ancho of ANCHOS) {
    const movil = ancho < 500;
    console.log('\n=== + PEDIDO · carne por pieza · ' + ancho + 'px ===');
    const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
      movil ? { viewport: { width: ancho, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
    const cortados = [];
    await ctx.route('**/*', (r) => {
      const q = r.request(), u = q.url(), m = q.method();
      if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return r.continue();
      const rpc = (/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(u) || [])[1] || '';
      if (!/script\.google/.test(u) && (/auth\/v1\/token/.test(u) || (rpc && /_(pantalla|datos)$|^permiso_base$/.test(rpc) && !/directo/.test(rpc)))) return r.continue();
      cortados.push(m + ' ' + (rpc || u.slice(0, 80)));
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, err: 'cortado por la prueba' }) });
    });
    /* APP=<archivo> sirve otro app.html (la vuelta atrás: el de antes del arreglo tiene que dar MAL). */
    if (process.env.APP) await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: require('fs').readFileSync(process.env.APP, 'utf8') }));
    await ctx.addInitScript(`try{localStorage.setItem('maleu_ensayo','1');localStorage.removeItem('maleu_np_borrador');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Prueba',ts:Date.now()}));}catch(e){}
      window.__confirms=[];window.confirm=function(m){window.__confirms.push(String(m).slice(0,160));return true;};window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};
      window.__toasts=[];` + sbses(process.env.SBSES, USU));
    const pg = await ctx.newPage();
    const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
    await T(2500);
    await pg.evaluate(() => go('ruta'));
    await pg.waitForFunction(() => typeof window.switchTab === 'function' && typeof window.npPzDisp === 'function', null, { timeout: 90000 });
    await pg.evaluate(() => { switchTab('nuevo'); const st = window.showToast; window.showToast = function (m) { window.__toasts.push(String(m)); return st && st.apply(this, arguments); }; });
    /* las piezas del freezer y el catálogo */
    const c = await pg.waitForFunction(() => {
      if (!(window.NP_CAT_FLAT && NP_CAT_FLAT.length) || typeof npUni !== 'function') return null;
      const p = NP_CAT_FLAT.filter((x) => npUni(x.abbr) === 'kg' && npPzDisp(x.abbr).length > 0)[0];
      return p ? { id: p.id, abbr: p.abbr, n: p.n, pzs: npPzDisp(p.abbr).length, pz: npPzDisp(p.abbr)[0] } : null;
    }, null, { timeout: 90000 }).then((h) => h.jsonValue()).catch(() => null);
    if (!chk('hay un corte con piezas libres en el freezer para probar', !!c, c)) { await ctx.close(); continue; }
    console.log('       corte: ' + c.n + ' (' + c.abbr + ') · ' + c.pzs + ' piezas libres');
    chk(c.abbr + ' cuenta como «carne con piezas» (_npEsCarneConPiezas)', await pg.evaluate((id) => typeof _npEsCarneConPiezas === 'function' && _npEsCarneConPiezas(id), c.id));

    /* 1. kilos sueltos → GUARDAR frena */
    const g = await pg.evaluate((c) => {
      npReset(); npSetZona('Home');
      document.getElementById('npNombre').value = 'PRUEBA Robot';
      const f = document.querySelector('#npFechas [onclick*="npSetFecha"]'); if (f) f.click();
      npSetKg(c.id, '1,5');
      const antes = (window.__bloqueados || []).length;
      npGuardar();
      const e = document.querySelector('#npProductos .np-campo-err, .np-campo-err, [data-err]');
      return { err: [].map.call(document.querySelectorAll('.np-campo-err, .np-err, .campo-err'), (x) => x.textContent).join(' | '), toasts: window.__toasts.slice(-3), bloq: (window.__bloqueados || []).slice(antes) };
    }, c);
    await T(1500);
    const txt = g.err + ' ' + g.toasts.join(' ');
    chk('1. kilos sueltos de ' + c.abbr + ': GUARDAR frena con «Elegí las piezas de …»', /Eleg[ií] las piezas de/.test(txt), g);
    chk('1. y no intentó mandar ningún alta', !g.bloq.length && !cortados.some((x) => /alta|pedido/i.test(x)), { bloq: g.bloq, cortados });

    /* 2. con una pieza elegida, el borrador la guarda y «Recuperarlo» la devuelve */
    const b = await pg.evaluate((c) => {
      npSetKg(c.id, '0'); npRenderCatalogo();
      const chip = document.querySelector('.np-pz-c[data-pid="' + c.id + '"][data-pz="' + c.pz.id + '"]');
      if (!chip) return { sinChip: true };
      npPzTap(chip); _npBorradorGuardar();
      const crudo = localStorage.getItem('maleu_np_borrador'), e = JSON.parse(crudo || 'null') || {};
      /* Como al reabrir la app con el formulario vacío: npReset borra el borrador (lo hace al guardar), se lo deja de vuelta. */
      npReset(); if (crudo) localStorage.setItem('maleu_np_borrador', crudo);
      const vacio = !document.querySelector('.np-pz-c.on[data-pid="' + c.id + '"]');
      npBorradorRecuperar();
      const on = document.querySelector('.np-pz-c.on[data-pid="' + c.id + '"][data-pz="' + c.pz.id + '"]');
      return { pz: (e.pz || {})[c.id], kg: (e.cart || {})[c.id], vacio, on: !!on };
    }, c);
    chk('2. el borrador guarda la pieza elegida (pz ' + JSON.stringify(b.pz) + ')', !b.sinChip && Array.isArray(b.pz) && b.pz.length === 1 && b.pz[0].id === c.pz.id, b);
    chk('2. con sus kilos (' + b.kg + ' = ' + c.pz.kg + ')', Math.abs(Number(b.kg) - Number(c.pz.kg)) < 0.0005, b);
    chk('2. «Recuperarlo» la devuelve elegida', b.vacio && b.on, b);

    /* 3. un borrador viejo, sin pz, con kilos de ese corte: no vuelve en kilos */
    const v = await pg.evaluate((c) => {
      npReset();
      const e = { t: Date.now(), canal: 'Home', nombre: 'PRUEBA Robot', cart: {}, pago: '', fechaEntrega: '' }; e.cart[c.id] = 2.1;
      localStorage.setItem('maleu_np_borrador', JSON.stringify(e));
      /* Los avisos de Ruta van a su propio cartel (#rutToast): se anota cada texto que pasa por ahí. */
      const tb = document.getElementById('rutToast'), vistos = [];
      const dsc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
      if (tb) Object.defineProperty(tb, 'textContent', { configurable: true, get() { return dsc.get.call(this); }, set(x) { vistos.push(String(x)); dsc.set.call(this, x); } });
      npBorradorRecuperar(); if (tb) delete tb.textContent;
      const card = document.getElementById('npProd_' + c.id), est = _npBorradorEstado();
      return { has: !!(card && card.classList.contains('has-qty')), enCarrito: est.cart[c.id], on: !!document.querySelector('.np-pz-c.on[data-pid="' + c.id + '"]'), toasts: vistos };
    }, c);
    chk('3. borrador viejo sin piezas: ' + c.abbr + ' no vuelve en kilos y avisa «Elegí de nuevo las piezas»', !v.has && !v.enCarrito && !v.on && v.toasts.some((t) => /Eleg[ií] de nuevo las piezas/.test(t)), v);

    await pg.evaluate(() => { try { npReset(); localStorage.removeItem('maleu_np_borrador'); } catch (e) {} });
    chk('nada salió para afuera (' + cortados.length + ' cortados en la red)', !cortados.some((x) => /alta|pedido|directo/i.test(x)), cortados);
    chk('cero errores de JS', !err.length, err);
    await ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
