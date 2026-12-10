/* COMPRAS › LOS NÚMEROS DICEN LO MISMO (10/12/2026, auditoría de Compras; Organizador).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [W=390] node _tools/pruebas/probar_compras_numeros.js
   1) + Nueva OC › «Stock + pedidos»: el Total de cada fila = stock de acá + el del otro freezer («+N*») + lo pedido, que es
      lo que cuenta «Pedir» (npSugerido, desde la 671). Con la versión anterior el Total no sumaba el «+N*».
   2) La recepción de carne por unidad (panel, carneUniRecibir) no crea otra compra si el proveedor ya tiene una OC sin
      recibir y Lucas dice que es lo de esa orden. `_baseRpc` se reemplaza en la página: nada sale a la base.
   3) + Nueva OC ya no pinta el selector de origen de la compra para vendedor. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const LEE = ['demanda_por_deposito', 'oc_cubre_base', 'tienda_cuentas', 'tienda_zonas'];
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){} window.alert=function(){}; window.prompt=function(){return null;};`
    + sbses(process.env.SBSES, 'luqui', LEE));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('nuevo'));
  await pg.waitForFunction(() => document.querySelectorAll('#abaNuevoView .stock-table tbody tr .val-total').length > 0, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(4000);
  /* 1) el Total */
  const filas = await pg.evaluate(() => {
    const num = (t) => { const m = String(t || '').replace(/\./g, '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : 0; };
    return [...document.querySelectorAll('#abaNuevoView .stock-table tbody tr')].filter((tr) => tr.querySelector('.val-total')).map((tr) => {
      const st = tr.querySelector('.val-stock'), otro = st.querySelector('.np-marca-dep');
      const otros = otro ? num(otro.textContent) : 0, aca = num(st.firstChild ? st.firstChild.textContent : st.textContent);
      const pe = tr.querySelector('.val-pedido').textContent.trim(), ped = pe === '-' ? 0 : num(pe);
      return { n: tr.cells[0].textContent.trim(), aca, otros, ped, tot: num(tr.querySelector('.val-total').textContent) };
    });
  });
  const malas = filas.filter((f) => Math.abs(f.tot - (f.aca + f.otros + f.ped)) > 0.001), conOtro = filas.filter((f) => f.otros > 0);
  console.log('     ' + filas.length + ' filas, ' + conOtro.length + ' con stock en el otro freezer');
  chk('Total = acá + otro freezer + pedido en todas las filas', filas.length > 0 && malas.length === 0, malas.slice(0, 4));
  if (!conOtro.length) console.log('     (ninguna fila con «+N*»: el chequeo del Total no mordió)');
  /* 3) sin el selector de origen */
  chk('+ Nueva OC sin el selector de origen de vendedor', await pg.evaluate(() => !document.querySelector('.np-origen-toggle')));
  /* 2) la carne por unidad no duplica */
  const carne = async (llegan, confirma) => pg.evaluate(([llegan, confirma]) => new Promise((res) => {
    const llamadas = []; const orig = window._baseRpc;
    window.confirm = () => confirma;
    window._baseRpc = (fn, p) => { llamadas.push(fn); if (fn === 'compras_llegadas_pantalla') return Promise.resolve({ ok: true, llegan }); return Promise.reject(new Error('prueba: cortado')); };
    try {
      CARNE_PROV = 'Proveedor Prueba'; CARNE_DEP = 'ustariz'; CARNE_UNI.va = false; CARNE_UNI.msg = '';
      CARNE_UNI.items = [{ a: 'XPRU', n: 'Producto de prueba', costo: 100 }]; CARNE_UNI.q = { XPRU: 2 };
      carneUniRecibir();
    } catch (e) { llamadas.push('ERROR ' + e.message); }
    setTimeout(() => { window._baseRpc = orig; res({ llamadas, msg: CARNE_UNI.msg }); }, 800);
  }), [llegan, confirma]);
  const a = await carne({ 'Proveedor Prueba': { llega: '2026-12-11', sinFecha: 0 } }, false);
  chk('con OC sin recibir y «no es aparte»: no crea otra compra', a.llamadas.indexOf('compra_manual_directo') < 0 && /RECIBIR/.test(a.msg), a);
  const b = await carne({ 'Proveedor Prueba': { llega: '2026-12-11', sinFecha: 0 } }, true);
  chk('con OC sin recibir y «es aparte»: sigue a la compra', b.llamadas.indexOf('compra_manual_directo') >= 0, b);
  const c = await carne({}, false);
  chk('sin OC sin recibir: sigue a la compra sin preguntar', c.llamadas.indexOf('compra_manual_directo') >= 0, c);
  chk('sin errores de JS', !err.length, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
