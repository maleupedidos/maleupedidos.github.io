/* COMPRAS › COSTOS: UN MONTO ESCRITO A LA ARGENTINA (10/12/2026, auditoría de Compras).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [W=390] node _tools/pruebas/probar_costos_monto.js
   Escribe «8.000» en la celda de lista del primer producto y mira el valor que viaja a la vista previa
   (prov_costos_previa): tienen que ser 8000, no 8. La llamada se corta con route (no llega a la base) y no se confirma
   nada. Con la versión anterior (Number(«8.000»)) viaja 8. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const LEE = ['demanda_por_deposito', 'oc_cubre_base', 'tienda_cuentas', 'tienda_zonas', 'prov_costos_previa'];
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){} window.confirm=function(){return false;}; window.alert=function(){}; window.prompt=function(){return null;};`
    + sbses(process.env.SBSES, 'luqui', LEE));
  const pedidos = [];
  await ctx.route('**/rpc/prov_costos_previa**', (route) => { try { pedidos.push(JSON.parse(route.request().postData() || '{}')); } catch (e) {} route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, err: 'prueba: cortado' }) }); });
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('costos'));
  await pg.waitForFunction(() => document.querySelector('#costosView .cos-celda'), null, { timeout: 60000 }).catch(() => null);
  const celda = pg.locator('#costosView .cos-celda').first();
  const hay = await celda.count();
  chk('Costos pinta celdas de lista', hay > 0);
  if (hay) {
    await celda.fill('8.000');
    await celda.dispatchEvent('change');
    await pg.waitForTimeout(2500);
    const p = pedidos[0] && pedidos[0].p, v = p && p.regla && p.regla.valor;
    chk('«8.000» viaja como 8000 a la vista previa', v === 8000, p || pedidos);
  }
  chk('sin errores de JS', !err.length, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
