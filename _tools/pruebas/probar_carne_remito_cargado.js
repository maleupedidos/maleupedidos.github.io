/* COMPRAS › PEDIR: LA TARJETA DE CARNE CON EL REMITO YA CARGADO (11/12/2026, auditoría del viernes).
     PW=<playwright-core> SBSES=<sesion_prueba.py crear … luqui admin> BASE=<app.html> [W=390] [RELOJ=2026-12-11T07:30:00-03:00]
       node _tools/pruebas/probar_carne_remito_cargado.js
   Sesión real, todo POST cortado (sbses_guarda). El remito cargado directo («Factura de carne», sin pedido) queda
   «Recibida» y la tarjeta decía «Sin cargar… el pedido no se cargó». Ahora: si la base tiene una compra de carne no anulada
   de la semana, la tarjeta dice «Remito cargado» (y si falta pesar, «Ir a pesar»), sin «Sin cargar» ni «Cargar el remito».
   Si la semana no tiene remito, avisa y no prueba nada (no hay con qué). */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const RELOJ = process.env.RELOJ || '2026-12-11T07:30:00-03:00';
const LEE = ['demanda_por_deposito', 'oc_cubre_base', 'tienda_cuentas', 'tienda_zonas'];
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 400) : '')); return c; };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' } : { viewport: { width: W, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.clock.setFixedTime(new Date(RELOJ));
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));localStorage.setItem('maleu_busqueda_sem','actual');}catch(e){} window.confirm=function(){return false;}; window.alert=function(){};`
    + sbses(process.env.SBSES, 'luqui', LEE));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('proveedores'));
  await pg.waitForFunction(() => { const c = document.querySelector('#provList .cp-card'); return c && !/Trayendo/.test(c.textContent); }, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(3000);
  const v = await pg.evaluate(() => {
    const d = window.abaCc && abaCc.data;
    const c = document.querySelector('#provList .cp-card');
    return { txt: c ? c.innerText.replace(/\s+/g, ' ') : null, compras: d ? (d.compras || []).slice(0, 4).map((x) => ({ id: x.id, f: x.fecha, e: x.estado, pz: x.piezas && x.piezas.n })) : null };
  });
  const lun = new Date(RELOJ); lun.setDate(lun.getDate() - ((lun.getDay() || 7) - 1));
  const n8 = (s) => { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? Number(m[3] + m[2] + m[1]) : 0; };
  const lunN = Number(lun.getFullYear() + String(lun.getMonth() + 1).padStart(2, '0') + String(lun.getDate()).padStart(2, '0'));
  const rec = (v.compras || []).filter((x) => x.e !== 'Anulada' && x.e !== 'Pedida' && n8(x.f) >= lunN && n8(x.f) <= lunN + 6);
  console.log('  compras de carne (base): ' + JSON.stringify(v.compras));
  if (!rec.length) { console.log('  (esta semana no tiene remito cargado: nada que probar)'); await br.close(); return; }
  chk('la tarjeta de Carne no dice «Sin cargar» con el remito ' + rec[0].id + ' cargado', v.txt && !/Sin cargar|no se cargó/.test(v.txt), v.txt);
  chk('dice «Remito cargado»', v.txt && /Remito cargado/.test(v.txt), v.txt);
  chk('no ofrece «Cargar el remito» otra vez', v.txt && !/Cargar el remito/.test(v.txt), v.txt);
  if (rec[0].pz) chk('con las piezas pesadas, dice cuántas y no ofrece «Ir a pesar»', /piezas pesadas/.test(v.txt) && !/Ir a pesar/.test(v.txt), v.txt);
  else chk('sin piezas pesadas, ofrece «Ir a pesar»', /Ir a pesar/.test(v.txt), v.txt);
  chk('cero errores de página', !err.length, err);
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  await br.close();
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
