/* COMPRAS › PEDIR › tarjeta «Carne · Carmín» › «Cargar el remito» CON UN TOQUE REAL (10/12/2026, Organizador CRM).
     PW=<playwright-core> SBSES=<sesion de luqui> BASE=<app.html> [W=390] [APP=<app.html viejo>] node _tools/pruebas/probar_cargar_remito_tarjeta.js
   En la v1581 el botón no hacía nada: el formulario se armaba en + NUEVO, escondido. Toca el botón (touch a 390, click a
   1440) y mide que el formulario quede A LA VISTA (con tamaño y adentro de la pantalla después del scroll), con el
   proveedor de la tarjeta. No guarda nada: nunca toca Confirmar/Guardar y la guarda de solo lectura corta igual. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){} window.alert=function(){}; window.prompt=function(){return null;}; window.confirm=function(){return true;};` + sbses(process.env.SBSES, 'luqui', []));
  if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('proveedores'));
  const sel = '#pg-abast .cp-card button.btn-confirm';
  await pg.waitForFunction((s) => [...document.querySelectorAll(s)].some((b) => /Cargar el remito/.test(b.textContent) && b.getClientRects().length), sel, { timeout: 90000 }).catch(() => null);
  const btn = (await pg.$$(sel)).length ? await pg.evaluateHandle((s) => [...document.querySelectorAll(s)].find((b) => /Cargar el remito/.test(b.textContent) && b.getClientRects().length), sel) : null;
  const tarjeta = await pg.evaluate((s) => { const b = [...document.querySelectorAll(s)].find((x) => /Cargar el remito/.test(x.textContent)); return b ? b.closest('.cp-card').querySelector('.prov-name').textContent : ''; }, sel);
  chk('la tarjeta Carne de PEDIR tiene «Cargar el remito»', !!btn && /Carne/.test(tarjeta), tarjeta);
  if (!btn || !(await btn.asElement())) { await br.close(); console.log('\n' + ok + ' ok · ' + mal + ' MAL'); process.exit(1); }
  const el = btn.asElement();
  await el.scrollIntoViewIfNeeded();
  if (W < 800) { const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await el.click();
  await pg.waitForTimeout(1500);
  const v = await pg.evaluate(() => {
    const f = document.getElementById('abaCcFormIn'); if (!f) return { hay: false };
    const r = f.getBoundingClientRect(), t = f.querySelector('.pago-form-title');
    const s = document.getElementById('abaCcProv'), npv = document.getElementById('npProv');
    return { hay: true, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), vh: innerHeight, titulo: t ? t.textContent : '',
             prov: s ? s.value : '', np: npv ? npv.value : '', bloq: (window.__bloqueados || []).filter((x) => /carne|compra|factura|remito|recib/i.test(x)) };
  });
  chk('el formulario se abrió y SE VE (tiene tamaño y está en la pantalla)', v.hay && v.w > 200 && v.h > 100 && v.top < v.vh && v.top + v.h > 0, v);
  chk('es el de cargar el remito (factura o confirmar lo que llegó)', /Factura de carne|Confirmar lo que llegó/.test(v.titulo || ''), v.titulo);
  chk('con el proveedor de la tarjeta', !!v.prov && tarjeta.indexOf(v.prov) >= 0, [v.prov, v.np, tarjeta]);
  chk('no se escribió nada', (v.bloq || []).length === 0, v.bloq);
  chk('sin errores de JS', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
