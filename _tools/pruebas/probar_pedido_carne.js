/* EL PEDIDO DE CARNE EN COMPRAS (10/12/2026, 1138).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [ANCHOS=390,1440] node _tools/pruebas/probar_pedido_carne.js
   Sesión real, toda escritura cortada (sbses_guarda); `carne_pedido_marcar` la contesta la prueba (nunca llega a la base).
   Mide, con clics reales:
     · arriba de PEDIR está la tarjeta «Carne» (sin pedido: «Sin cargar» + «Cargar el pedido de carne»);
     · «Cargar el pedido» abre el formulario de siempre en + NUEVO, con el proveedor de la carne y el día de retiro puestos,
       en modo PEDIDO (no factura). Se cierra sin guardar;
     · con un pedido «Pedida» (SOLO en este navegador): qué se pidió, «Falta mandarlo», «Mandar por WhatsApp» copia el
       texto y lo marca «Mandado» (por la base), «Retiré, sin pesar» lo marca retirado;
     · RECIBIR › Carne: la tabla pedido contra pesado, con la diferencia por corte. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', ANCHOS = (process.env.ANCHOS || '390,1440').split(',').map(Number);
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : '')); return c; };
(async () => {
  const br = await pw.chromium.launch();
  for (const w of ANCHOS) {
    console.log('── ' + w + ' px');
    const ctx = await br.newContext(w < 800 ? { viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' } : { viewport: { width: w, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin }).catch(() => {});
    const marcas = [];
    await ctx.route('**/rest/v1/rpc/carne_pedido_marcar', async (route) => {
      const b = JSON.parse(route.request().postData() || '{}'); marcas.push(b.p);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: b.p.id, que: b.p.que, si: b.p.si, quien: 'Lucas Moresco', cuando: '10/12 10:45' }) });
    });
    /* En el celular de la prueba no hay hoja de compartir: se saca para que copie (el camino de la compu). */
    await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){} window.confirm=function(){return true;}; window.alert=function(){}; window.prompt=function(){return null;}; try{delete Navigator.prototype.share;}catch(e){}`
      + sbses(process.env.SBSES, 'luqui', ['carne_pedido_marcar']));
    const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(2000);
    await pg.evaluate(() => abaSwitchTab('proveedores'));
    const hay = await pg.waitForFunction(() => { const c = document.querySelector('#provList .cp-card'); return c && /Cargar el pedido|Falta mandarlo|Mandado|Retirado/.test(c.textContent) ? c.textContent : null; }, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
    chk('PEDIR: la tarjeta «Carne» aparece', !!hay, hay && hay.slice(0, 160));
    /* La tarjeta se repinta cuando llega el libro fresco de la carne: se espera a que termine antes de tocar. */
    await pg.waitForFunction(() => window.abaCc && abaCc.estado === 'ok', null, { timeout: 30000 }).catch(() => null);
    await pg.waitForTimeout(800);
    chk('PEDIR: es la primera tarjeta', await pg.evaluate(() => { const c = document.querySelector('#provList .prov-card'); return !!c && c.classList.contains('cp-card'); }));
    const prov = await pg.evaluate(() => _abaCpProv());
    const vivos = await pg.evaluate(() => _abaCpVivos().length);
    if (!vivos) {
      chk('PEDIR: sin pedido dice «Sin cargar»', /Sin cargar/.test(hay || ''));
      const b = pg.locator('#provList .cp-card button', { hasText: 'Cargar el pedido de carne' });
      await b.scrollIntoViewIfNeeded(); const bb = await b.boundingBox();
      chk('PEDIR: el botón mide 44 px o más', bb && bb.height >= 44, bb && Math.round(bb.height));
      await b.click(); await pg.waitForTimeout(1200);
      /* Ojo: `window.abaCurrentTab` y `window.abaCcForm` son copias viejas (globales de la sub-app): se mira el DOM. */
      const f = await pg.evaluate(() => { const fi = document.getElementById('abaCcFormIn'), t = document.querySelector('#abaCcFormBox .pago-form-title');
        return { nuevo: !!document.getElementById('abaNuevoView') && !document.getElementById('abaNuevoView').classList.contains('hidden'), prov: (document.getElementById('npProv') || {}).value,
          titulo: t ? t.textContent : '', fecha: (document.getElementById('abaCcFecha') || {}).value, ret: _abaCpRetiro(_abaCpProv()), vis: !!fi && fi.getClientRects().length > 0 }; });
      chk('Cargar: abre + NUEVO con el formulario a la vista', f.nuevo && f.vis, f);
      chk('Cargar: el proveedor es el de la carne (' + prov + ')', f.prov === prov, f.prov);
      chk('Cargar: en modo PEDIDO (no factura)', f.titulo === 'Pedido de carne', f.titulo);
      chk('Cargar: el día de retiro puesto (' + f.ret + ')', f.fecha === f.ret, f.fecha);
      await pg.evaluate(() => { abaCcCerrar(); abaSwitchTab('proveedores'); });   // confirm() = true: descarta sin guardar
      await pg.waitForTimeout(600);
    }
    // Un pedido de mentira, SOLO en este navegador: retiro hoy.
    const id = await pg.evaluate(() => {
      const hoy = _abaCcHoy(), prov = _abaCpProv();
      const c = { id: 'CC-9901', fecha: hoy, prov: prov, estado: 'Pedida', kg: 25, total: 474500, mandado: null, retirado: null,
        lineas: [{ abbr: 'CCo', corte: 'Carne Colita de Cuadril', det: '', kg: 15, precio: 19500 }, { abbr: 'CVE', corte: 'Carne Vacío entero', det: '2 vacíos', kg: 10, precio: 18200 }],
        pesado: { CCo: { n: 12, kg: 14.2 }, CEn: { n: 1, kg: 0.9 } }, piezas: { n: 0, kg: 0, porCorte: {} } };
      abaCc.data.compras.unshift(c); abaCc.ts = Date.now(); abaCc.estado = 'ok';
      renderProveedores(); return c.id;
    });
    let txt = await pg.evaluate(() => document.querySelector('#provList .cp-card').innerText);
    chk('Pedido: dice qué se pidió', /15 kg Colita de Cuadril/i.test(txt) && /10 kg Vacío entero \(2 vacíos\)/i.test(txt), txt.slice(0, 200));
    chk('Pedido: «Falta mandarlo» y aprox. la plata', /Falta mandarlo/i.test(txt) && /aprox/i.test(txt));
    await pg.locator('#provList .cp-card button', { hasText: 'Mandar por WhatsApp' }).click(); await pg.waitForTimeout(1200);
    const clip = await pg.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    chk('Mandar: copia el texto para Carmín', /Te paso el pedido de carne/.test(clip) && /15 kg × Colita de Cuadril/.test(clip), clip.slice(0, 160));
    chk('Mandar: lo marca «mandado» en la base', marcas.some((m) => m.id === id && m.que === 'mandado' && m.si === true), marcas);
    txt = await pg.evaluate(() => document.querySelector('#provList .cp-card').innerText);
    chk('Mandar: la tarjeta dice «Mandado»', /Mandado 10\/12 10:45/i.test(txt), txt.slice(0, 120));
    await pg.locator('#provList .cp-card button', { hasText: 'Retiré, sin pesar' }).click(); await pg.waitForTimeout(1000);
    txt = await pg.evaluate(() => document.querySelector('#provList .cp-card').innerText);
    chk('Retiré: lo marca en la base y dice «falta pesar»', marcas.some((m) => m.que === 'retirado' && m.si === true) && /falta pesar/i.test(txt), txt.slice(0, 120));
    // RECIBIR › Carne
    await pg.locator('#provList .cp-card button', { hasText: 'Ir a pesar' }).click();
    const tabla = await pg.waitForFunction(() => { const t = document.querySelector('#abaCpRec .cp-tab'); return t && t.getClientRects().length ? t.innerText : null; }, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => null);
    chk('RECIBIR › Carne: la tabla pedido contra pesado', !!tabla, tabla && tabla.slice(0, 200));
    chk('RECIBIR › Carne: colita 15 kg pedidos, 14,2 pesados, −0,8', !!tabla && /Colita de Cuadril\s+15(,000)? kg\s+14,2(00)? kg/.test(tabla.replace(/\n/g, ' ').replace(/\s+/g, ' ')) && /−0,8(00)? kg/.test(tabla), tabla);
    chk('RECIBIR › Carne: lo pesado que no estaba en el pedido aparece', !!tabla && /no estaba/.test(tabla));
    const ancho = await pg.evaluate(() => { const t = document.querySelector('#abaCpRec'); return t ? [t.scrollWidth, t.clientWidth] : null; });
    chk('RECIBIR › Carne: no se sale de la pantalla', ancho && ancho[0] <= ancho[1] + 1, ancho);
    if (w < 800) await pg.screenshot({ path: (process.env.FOTO || 'pedido_carne') + '_' + w + '.png' });
    chk('sin errores de JS', err.length === 0, err);
    chk('ninguna escritura salió a la base', await pg.evaluate(() => (window.__bloqueados || []).filter((x) => /carne|compra/i.test(x)).length === 0), await pg.evaluate(() => window.__bloqueados));
    await ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
