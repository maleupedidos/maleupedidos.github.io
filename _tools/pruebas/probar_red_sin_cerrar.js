/* RED SIN CERRAR EN INICIO (29/11/2026, encargo Q). Un Red con la bolsa dada (entVend) que el representante no cerró
   (no entregado o no cobrado) y que pasa de 3 días desde la bolsa sale en Inicio en un renglón que se despliega.
   Sin login (?prueba=1), a 390, Chromium: se le dan a la pantalla datos con la forma de `red_pedidos_abiertos_pantalla`
   y se exige lo que tiene que pintar. Las dos direcciones: con casos (sale, con el resumen y la lista) y sin casos
   (cerrados, recientes, sin bolsa: no sale nada).
     PW=<playwright-core> BASE=http://localhost:8187/app.html node probar_red_sin_cerrar.js */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const dd = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
const CON = { ok: true, vendedores: [
  { nombre: "Federico D'Andrea", pedidos: [{ n: '2448', c: 'Tomas Gimenez', dia: dd(16), es: 'Pendiente', ep: 'No Cobrado', entVend: 'Entregado', cobro: 26900, bp: 'San Isidro' }] },
  { nombre: 'Rufino Ardanaz', pedidos: [
    { n: '2514', c: 'Veronica Artica', dia: dd(9), es: 'Pendiente', ep: 'Cobrado', entVend: 'Entregado', cobro: 101600, bp: 'La Escondida' },
    { n: '2525', c: 'Luz Proietto', dia: dd(9), es: 'Pendiente', ep: 'No Cobrado', entVend: 'Entregado', cobro: 40400, bp: 'Retama' }] },
  { nombre: 'Lourdes Thomas', pedidos: [
    { n: '2593', c: 'Reciente', dia: dd(2), es: 'Entregado', ep: 'No Cobrado', entVend: 'Entregado', cobro: 1000 },
    { n: '2500', c: 'Cerrado', dia: dd(20), es: 'Entregado', ep: 'Cobrado', entVend: 'Entregado', cobro: 1000 },
    { n: '2501', c: 'Sin bolsa', dia: dd(20), es: 'Pendiente', ep: 'No Cobrado', entVend: '', cobro: 1000 }] }] };
const SIN = { ok: true, vendedores: [{ nombre: 'Lourdes Thomas', pedidos: CON.vendedores[2].pedidos }] };
(async () => {
  const br = await pw.chromium.launch();
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
    await pg.goto(BASE + (BASE.indexOf('?') < 0 ? '?' : '&') + 'prueba=1&v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof _inicioRedSCPintar === 'function' && !!document.getElementById('hRedSinCerrar'), null, { timeout: 60000 }).catch(() => {});
    const hay = await pg.evaluate(() => typeof _inicioRedSCPintar === 'function' && !!document.getElementById('hRedSinCerrar'));
    chk('el ERP tiene el renglón (#hRedSinCerrar y _inicioRedSCPintar)', hay);
    if (!hay) throw new Error('sin el renglón no hay qué medir');
    const leer = (d) => pg.evaluate((d) => {
      go('inicio'); var pi = document.getElementById('p-inicio'); if (pi) { pi.classList.remove('role-hidden'); pi.classList.remove('hidden'); }
      document.getElementById('p-inicio-resumen').classList.remove('hidden');
      _redSCAbierto = false; _redSC = d; _inicioRedSCPintar();
      var b = document.getElementById('hRedSinCerrar'), f = b.querySelector('.hoy-av-f');
      var r = { html: b.innerHTML, txt: f ? f.textContent.replace(/\s+/g, ' ').trim() : '', alto: f ? Math.round(f.getBoundingClientRect().height) : 0 };
      if (f) { f.click(); var box = document.getElementById('redSCBox');
        r.abre = !!box && !box.classList.contains('hidden') && box.getBoundingClientRect().height > 20;
        r.items = [].map.call(document.querySelectorAll('#hRedSinCerrar .red-sc-it'), function (e) { return e.textContent.replace(/\s+/g, ' ').trim(); });
        r.costado = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        r.anchoCaja = Math.round(b.getBoundingClientRect().width);
        document.querySelector('#hRedSinCerrar .hoy-av-f').click(); var b2 = document.getElementById('redSCBox'); r.cierra = !!b2 && b2.classList.contains('hidden'); }
      return r; }, d);
    const a = await leer(CON);
    chk('con casos: sale «Red sin cerrar: 3»', /^Red sin cerrar: 3 /.test(a.txt), a.txt);
    chk('resumen por representante, el más viejo primero', a.txt.indexOf("Federico D'Andrea 1 (16 días) · Rufino Ardanaz 2 (9 días)") > 0, a.txt);
    chk('no cuenta a Lou (reciente, cerrado, sin bolsa)', a.txt.indexOf('Lourdes') < 0, a.txt);
    chk('el renglón se ve (alto ≥ 44 px)', a.alto >= 44, a.alto);
    chk('al tocarlo se abre la lista', a.abre === true, a);
    chk('3 pedidos en la lista', (a.items || []).length === 3, a.items);
    chk('#2448: falta entregar y cobrar, $26.900, 16 días', /#2448 Tomas Gimenez.*16 días.*\$26\.900.*Falta: entregar y cobrar/.test((a.items || [])[0] || ''), a.items);
    chk('#2514: falta marcar entregado (ya está cobrado)', (a.items || []).some((x) => /#2514.*Falta: marcar entregado \(ya está cobrado\)/.test(x)), a.items);
    chk('#2525: falta entregar y cobrar', (a.items || []).some((x) => /#2525.*Falta: entregar y cobrar/.test(x)), a.items);
    chk('a 390 no hay scroll de costado', a.costado <= 2, a.costado);
    chk('un segundo toque la cierra', a.cierra === true, a);
    const s = await leer(SIN);
    chk('sin casos: no aparece nada', s.html === '', s.html.slice(0, 200));
    const v = await leer({ ok: true, vendedores: [] });
    chk('sin datos: no aparece nada', v.html === '');
    chk('sin errores de JS', !errs.length, errs);
  } finally { await br.close(); }
  console.log('\n' + ok + ' de ' + (ok + mal) + ' bien'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
