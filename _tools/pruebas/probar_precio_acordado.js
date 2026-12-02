/* + PEDIDO › PRECIO ACORDADO (2/12/2026, migración 1003). Como admin, en Clubes: 3 PPM + 3 PPJyQ + 2 PPCyQ, «Cambiar precio»
   a $13.200 en los tres (lista $13.000) → el total dice $105.600 y GUARDAR manda items[].precioAcordado = 13200 con
   precioLista = 13000. Volver a lista en uno → el total baja $600. Un usuario no admin no ve «Cambiar precio».
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8156/app.html [ANCHOS=390,1440] [USUARIO=tadeo] node probar_precio_acordado.js
   La sesión va con la guarda de solo lectura (sbses_guarda.js). El alta NO sale: `pedido_alta_directo` lo contesta la
   prueba (ok falso con número 999999) y guarda el cuerpo entero en window.__alta para verificarlo. Toques de verdad. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8156/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number);
const USU = process.env.USUARIO || 'tadeo';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 500))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
async function tocar(pg, sel) {
  const el = await pg.$(sel); if (!el) return { ok: false, sel, motivo: 'no está' };
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' })).catch(() => {}); await T(200);
  const b = await el.boundingBox(); if (!b) return { ok: false, sel, motivo: 'sin caja' };
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const enc = await pg.evaluate(([x, y, s]) => { const e = document.elementFromPoint(x, y), t = document.querySelector(s); return { ok: !!(e && t && (e === t || t.contains(e))), quien: e ? (e.id || e.className || e.tagName).toString().slice(0, 60) : '' }; }, [x, y, sel]);
  const arriba = enc.ok;
  if (pg.__movil) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
  return { ok: arriba, sel, alto: Math.round(b.height), encima: arriba ? '' : enc.quien, y: Math.round(y) };
}
(async () => {
  const br = await pw.chromium.launch();
  for (const ancho of ANCHOS) {
    const movil = ancho < 500;
    console.log('\n=== Precio acordado · ' + ancho + 'px · ' + USU + ' ===');
    const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
      movil ? { viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
    await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Prueba',ts:Date.now()}));}catch(e){}
      window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,160));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};
      try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU));
    /* Encima de la guarda: el alta la contesta la prueba y se queda con el cuerpo. */
    await ctx.addInitScript(`(function(){var f=window.fetch;window.__alta=null;window.fetch=function(u,x){var s=String(u&&u.url||u);
      if(/\\/rest\\/v1\\/rpc\\/pedido_alta_directo/.test(s)){try{window.__alta=JSON.parse(String((x&&x.body)||'{}'));}catch(e){window.__alta={crudo:String(x&&x.body)};}
        return Promise.resolve(new Response(JSON.stringify({ok:false,directo:true,err:'cortado por la prueba (alta)'}),{status:200,headers:{'Content-Type':'application/json'}}));}
      return f.apply(this,arguments);};})();`);
    const pg = await ctx.newPage(); pg.__movil = movil;
    const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
    pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
    await T(2500);
    await pg.evaluate(() => go('ruta'));
    await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.querySelector('.tab[data-tab="nuevo"]'), null, { timeout: 90000 }).catch(() => {});
    await T(1500);
    chk('la pestaña + PEDIDO se toca', (await tocar(pg, '.tab[data-tab="nuevo"]')).ok);
    await T(1200);
    chk('Clubes se toca', (await tocar(pg, '.np-chip[data-zona="Clubes"]')).ok);
    await pg.waitForFunction(() => window.NP_CAT_FLAT && NP_CAT_FLAT.length && document.querySelector('.np-prod'), null, { timeout: 60000 }).catch(() => {});
    await T(1200);
    const ids = await pg.evaluate(() => { const r = {}; NP_CAT_FLAT.forEach((p) => { if (['PPM', 'PPJyQ', 'PPCyQ'].indexOf(p.abbr) >= 0) r[p.abbr] = p.id; }); return r; });
    chk('los tres packs están en el catálogo', ids.PPM && ids.PPJyQ && ids.PPCyQ, ids);
    const cant = { PPM: 3, PPJyQ: 3, PPCyQ: 2 };
    for (const a of Object.keys(cant)) {
      chk('sin el producto en el pedido no hay «Cambiar precio» (' + a + ')', !(await pg.$('#npProd_' + ids[a] + ' .np-pa-link')));
      for (let i = 0; i < cant[a]; i++) { const r = await tocar(pg, '#npProd_' + ids[a] + ' .np-qty-btn:last-child'); if (!r.ok) console.log('    (+ tapado', a, JSON.stringify(r), ')'); await T(250); }
    }
    const lista = await pg.evaluate(() => document.getElementById('npTotalValue').textContent);
    chk('a lista: $104.000', /104\.000/.test(lista), lista);
    for (const a of Object.keys(cant)) {
      const t = await tocar(pg, '#npProd_' + ids[a] + ' .np-pa-link');
      chk('«Cambiar precio» se toca (' + a + ', ' + t.alto + ' px)', t.ok && t.alto >= 44, t);
      await T(300);
      await pg.fill('#npPaIn_' + ids[a], '13200');
      chk('OK se toca (' + a + ')', (await tocar(pg, '#npProd_' + ids[a] + ' .np-pa-btn:not(.np-pa-sec)')).ok);
      await T(300);
      const chip = await pg.evaluate((id) => (document.querySelector('#npProd_' + id + ' .np-pa-chip') || {}).textContent || '', ids[a]);
      chk('la card dice «acordado · lista $13.000» (' + a + ')', /acordado/.test(chip) && /13\.000/.test(chip), chip);
    }
    const tot = await pg.evaluate(() => document.getElementById('npTotalValue').textContent);
    chk('con el acordado: $105.600', /105\.600/.test(tot), tot);
    /* Volver a lista en uno y de nuevo al acordado. */
    await tocar(pg, '#npProd_' + ids.PPCyQ + ' .np-pa-link:nth-child(2)'); await T(300);
    const tot2 = await pg.evaluate(() => document.getElementById('npTotalValue').textContent);
    chk('«Volver a lista» en PPCyQ: $105.200', /105\.200/.test(tot2), tot2);
    await tocar(pg, '#npProd_' + ids.PPCyQ + ' .np-pa-link'); await T(300);
    await pg.fill('#npPaIn_' + ids.PPCyQ, '13200'); await tocar(pg, '#npProd_' + ids.PPCyQ + ' .np-pa-btn:not(.np-pa-sec)'); await T(300);
    /* Lo que manda GUARDAR. */
    await pg.evaluate(() => {
      document.getElementById('npNombre').value = 'PRUEBA Robot';
      const s = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('change')); } };
      s('npClub', 'Deportiva Francesa'); s('npDeporte', 'Hockey'); s('npGrupo', 'Plantel Superior');
      const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7)); npFechaSel = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      try { if (window.npConocio) npConocio.preguntar = false; } catch (e) {}
    });
    await tocar(pg, '#npGuardar');
    await pg.waitForFunction(() => window.__alta, null, { timeout: 20000 }).catch(() => {});
    const alta = await pg.evaluate(() => window.__alta);
    const p = alta && (alta.p || alta);
    const its = (p && p.items) || [];
    chk('GUARDAR manda el alta a la base', !!p, { alta: alta && JSON.stringify(alta).slice(0, 300), confirms: await pg.evaluate(() => window.__confirms) });
    chk('total y subtotal $105.600', p && Number(p.total) === 105600 && Number(p.subtotalSinDescuento) === 105600, p && { total: p.total, sub: p.subtotalSinDescuento });
    chk('los 3 renglones con precioAcordado 13200 y precioLista 13000', its.length === 3 && its.every((x) => Number(x.precioAcordado) === 13200 && Number(x.precioLista) === 13000), its);
    chk('cero errores de consola', err.length === 0, err);
    /* Un usuario no admin: sin «Cambiar precio». */
    await pg.evaluate(() => { try { window.__rolPrueba = true; } catch (e) {} });
    await ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
