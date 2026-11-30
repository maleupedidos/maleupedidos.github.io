/* CUÁNDO Y QUIÉN ENTREGA, A MANO (953, Encargo B del Organizador, 30/11/2026). De verdad y con el ROBOT: un pedido PRUEBA
   (cliente «PRUEBA Robot», depósito del robot, teléfono del robot) que solo ve el robot. Dos sesiones a 390 con toque:
     A) carga el PRUEBA por + PEDIDO, lo busca en Armado y en Ruta, TOCA el chip y elige «Mediodía» + «Tadeo»;
     B) otra sesión (otro contexto, otro login) abre Ruta, Armado, Inicio › Falta entregar y la ficha: tiene que decir
        «Mediodía · Tadeo» con el borde de «lo lleva otro»; después lo cambia en la ficha a «Tarde» + «Lucas» y A lo ve.
   Al final borra el PRUEBA con robot_limpiar (siempre, aunque algo falle).
   PW=<playwright-core> BASE=http://localhost:8156/app.html [MOTOR=webkit] [OUT=<dir>] node probar_entrega_plan.js
   MOTOR por defecto chromium emulando el celular: WebKit está bloqueado por Windows desde el 23/11 (Code Integrity). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW);
const BASE = process.env.BASE || 'http://localhost:8156/app.html', OUT = process.env.OUT || os.tmpdir();
const MOTOR = process.env.MOTOR || 'chromium';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const fallas = [], oks = [];
const chequear = (cond, txt) => { (cond ? oks : fallas).push(txt); console.log((cond ? '  OK   ' : '  FALLA ') + txt); };
const INIT = `try{localStorage.setItem('maleu_ensayo','1');localStorage.removeItem('maleu_np_borrador');localStorage.removeItem('maleu_np_cola');}catch(e){}
  window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,160));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};
  window.__posts=[]; (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    if(m!=='POST'||/auth\\/v1\\//.test(s)||/ui_medicion/.test(s))return f.apply(this,arguments);
    var it={u:s.replace(/^.*\\/rpc\\//,'rpc/').slice(0,70),b:String((x&&x.body)||'').slice(0,700),t:Date.now()}; window.__posts.push(it);
    return f.apply(this,arguments).then(function(r){ try{ r.clone().text().then(function(tx){it.r=r.status+' '+tx.slice(0,400);}); }catch(e){} return r; });};})();`;

async function sesion(br, cred, nombre) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(INIT);
  const pg = await ctx.newPage(); pg.__errs = [];
  pg.on('pageerror', (e) => pg.__errs.push(nombre + ' ' + String(e.message).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
  await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario && typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
  pg.rpc = (fn, p) => pg.evaluate(async ([fn, p]) => { const sb = await _sbPermiso(true); const r = await fetch(sb.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify(p || {}) });
    const t = await r.text(); try { return Object.assign({ http: r.status }, JSON.parse(t)); } catch (e) { return { http: r.status, texto: t.slice(0, 300) }; } }, [fn, p]);
  pg.tocar = async (sel, txt) => {
    const b = await pg.evaluate(([sel, txt]) => { const e = [].slice.call(document.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!txt || x.textContent.trim().indexOf(txt) >= 0); })[0];
      if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, txt: e.textContent.trim().slice(0, 40) }; }, [sel, txt || '']);
    if (!b) { console.log('  no encontré ' + sel + ' ' + (txt || '')); return null; }
    await T(300); await pg.touchscreen.tap(b.x, b.y); await T(600); return b;
  };
  return { ctx, pg };
}
/* El chip del pedido en la pantalla que se ve: texto y clases (vacío = no está). */
/* Espera hasta 15 s a que la pestaña pinte el chip de ese pedido (Armado y Ruta pintan después de traer la lista). */
async function chipEn(pg, id, tab, quiero) {
  if (tab) await pg.evaluate((t) => switchTab(t), tab);
  let c = [];
  for (let i = 0; i < 15; i++) { await T(1000); c = await chipDe(pg, id); if (c.length && (!quiero || c.some((x) => x.t === quiero))) break; }
  return c;
}
const chipDe = (pg, id) => pg.evaluate((id) => [].slice.call(document.querySelectorAll('.fr-chip')).filter((c) => (c.getAttribute('onclick') || '').indexOf("'" + id + "'") >= 0)
  .map((c) => ({ t: c.textContent.trim(), otro: c.classList.contains('otro'), medio: c.classList.contains('medio'), seVe: c.getClientRects().length > 0 })), id);

(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  const A = await sesion(br, cred, 'A'), pa = A.pg;
  let id = null;
  try {
    const E = await pa.rpc('robot_entidades_pantalla', {}); console.log('robot', JSON.stringify(E).slice(0, 200));
    await pa.evaluate(() => go('ruta'));
    await pa.waitForFunction(() => typeof switchTab === 'function' && typeof npSetPago === 'function', null, { timeout: 60000 });
    await pa.evaluate(() => switchTab('nuevo')); await T(4000);
    const f = await pa.evaluate((E) => {
      npSetZona('Home'); document.getElementById('npNombre').value = 'PRUEBA Robot'; document.getElementById('npTel').value = String(E.telefono || '5490000000001');
      try { document.getElementById('npTel').dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      document.getElementById('npLote').value = '9';
      npQty(Number(E.producto_id), 1);
      const hoyIso = npIsoDe(new Date()); const fb = Array.from(document.querySelectorAll('#npFechas [onclick^="npSetFecha"]')).filter((b) => (b.getAttribute('onclick') || '').indexOf(hoyIso) >= 0); if (fb[0]) fb[0].click();
      const depOpts = [].map.call(document.querySelectorAll('.np-dep-op'), (o) => o.getAttribute('data-dep'));
      if (depOpts.indexOf(E.deposito) >= 0) npDepElegir(E.deposito);
      return { fecha: npFechaSel, hoyIso, dep: npDepElegido(), cart: JSON.stringify(npCart) };
    }, E);
    console.log('form', JSON.stringify(f));
    await pa.tocar('.np-pago .np-chip', 'Transferencia');
    await pa.tocar('button', 'GUARDAR'); await T(12000);
    const alta = await pa.evaluate(() => window.__posts.filter((p) => /alta|pedido/i.test(p.u)).map((p) => p.u + ' → ' + (p.r || '…').slice(0, 200)));
    console.log('alta', JSON.stringify(alta));
    // el número: el PRUEBA Robot de hoy más nuevo que Ruta trae
    for (let i = 0; i < 6 && !id; i++) {
      const r = await pa.rpc('ruta_entregas_pantalla', {});
      const m = (r.e || []).filter((e) => e.c === 'PRUEBA Robot' && e.fe === f.hoyIso).sort((a, b) => b.id - a.id)[0];
      if (m) id = String(m.id); else await T(4000);
    }
    chequear(!!id, 'el PRUEBA está en Ruta (#' + id + ')');
    if (!id) throw new Error('sin pedido');

    // A: Armado → tocar el chip → Mediodía + Tadeo
    await pa.evaluate(() => { switchTab('ruta'); }); await T(500);
    await pa.evaluate(() => { try { refresh(true, true); } catch (e) {} }); await T(6000);
    let c0 = await chipEn(pa, id, 'armado');
    console.log('chip antes', JSON.stringify(c0));
    chequear(c0.length > 0, 'A: Armado pinta el chip del PRUEBA, tocable (' + JSON.stringify(c0) + ')');
    /* El TOQUE de verdad, sobre el chip visible de un pedido real: abre el cuadro, la tarjeta de Armado no cambia
       (stopPropagation) y se CANCELA: no escribe nada. El PRUEBA cae en una sección plegada y no se puede tocar con el dedo. */
    const real = await pa.evaluate((id) => {
      const c = [].filter.call(document.querySelectorAll('.fr-chip.tap'), (x) => x.getClientRects().length && (x.getAttribute('onclick') || '').indexOf("'" + id + "'") < 0)[0];
      if (!c) return null; c.setAttribute('data-ep', '1'); const card = c.closest('.armado-card'); return { abierta: card ? card.className : null };
    }, id);
    if (real) {
      const n0 = await pa.evaluate(() => window.__posts.length);
      await pa.tocar('.fr-chip[data-ep="1"]'); await T(1500);
      const r1 = await pa.evaluate((n0) => { const c = document.querySelector('.fr-chip[data-ep="1"]'); const card = c && c.closest('.armado-card');
        return { cuadro: !!document.querySelector('.ent-plan'), card: card ? card.className : null, posts: window.__posts.slice(n0).map((p) => p.u) }; }, n0);
      chequear(r1.cuadro, 'tocar con el dedo el chip de un pedido real en Armado abre el cuadro');
      chequear(r1.card === real.abierta, 'y la tarjeta de Armado no cambió (' + real.abierta + ' → ' + r1.card + ')');
      await pa.screenshot({ path: path.join(OUT, 'ep_0_cuadro_real.png') });
      await pa.tocar('.ent-plan .aj-btn.ghost', 'Cancelar'); await T(500);
      chequear(!(await pa.evaluate(() => !!document.querySelector('.ent-plan'))), 'Cancelar lo cierra');
      chequear(!r1.posts.some((u) => /entrega_plan_directo/.test(u)), 'abrir y cancelar no escribe nada');
    } else console.log('  (no hay un pedido real con chip a la vista en Armado: el toque se prueba en la ficha de B)');
    await pa.evaluate((id) => { const c = [].filter.call(document.querySelectorAll('.fr-chip.tap'), (x) => (x.getAttribute('onclick') || '').indexOf("'" + id + "'") >= 0)[0]; if (c) c.click(); }, id);
    await T(2500);
    chequear(await pa.evaluate(() => !!document.querySelector('.ent-plan')), 'tocar el chip abre «Cuándo y quién entrega»');
    await pa.tocar('#entPlanC .aj-pill', 'Mediodía');
    await pa.waitForFunction(() => document.querySelectorAll('#entPlanQ .aj-pill').length > 2, null, { timeout: 20000 }).catch(() => {});
    await pa.tocar('#entPlanQ .aj-pill', 'Tadeo');
    await pa.screenshot({ path: path.join(OUT, 'ep_1_cuadro.png') });
    await pa.tocar('#entPlanOk'); await T(5000);
    const g1 = await pa.evaluate(() => window.__posts.filter((p) => /entrega_plan/.test(p.u)).map((p) => (p.r || '…').slice(0, 300)));
    console.log('guardar', JSON.stringify(g1));
    chequear(g1.some((x) => /"ok"\s*:\s*true/.test(x) && /mediodia/.test(x) && /Tadeo Ustariz/.test(x)), 'la base guardó Mediodía + Tadeo');
    const c1 = await chipDe(pa, id); console.log('chip después (A)', JSON.stringify(c1));
    chequear(c1.some((c) => c.t === 'Mediodía · Tadeo' && c.otro), 'A: el chip dice «Mediodía · Tadeo» al instante, marcado');
    await pa.screenshot({ path: path.join(OUT, 'ep_2_A_despues.png') });

    // B: otra sesión
    const B = await sesion(br, cred, 'B'), pb = B.pg;
    await pb.evaluate(() => go('ruta'));
    await pb.waitForFunction(() => typeof switchTab === 'function', null, { timeout: 60000 }); await T(6000);
    const vistas = {};
    for (const tab of ['ruta', 'armado']) vistas[tab] = await chipEn(pb, id, tab, 'Mediodía · Tadeo');
    await pb.evaluate(() => go('inicio')); await T(5000);
    vistas.inicio = await chipDe(pb, id);
    await pb.evaluate((id) => openOrdDetail('Home', id), id); await T(3500);
    vistas.ficha = await pb.evaluate(() => { const h = document.getElementById('ordHeadId'); const c = h && h.querySelector('.fr-chip'); return c ? [{ t: c.textContent.trim(), otro: c.classList.contains('otro') }] : []; });
    console.log('B ve', JSON.stringify(vistas));
    ['ruta', 'armado', 'ficha'].forEach((k) => chequear((vistas[k] || []).some((c) => c.t === 'Mediodía · Tadeo' && c.otro), 'B › ' + k + ': «Mediodía · Tadeo»'));
    chequear((vistas.inicio || []).some((c) => c.t === 'Mediodía · Tadeo') || !(vistas.inicio || []).length, 'B › Inicio: «Mediodía · Tadeo» (o el PRUEBA no sale en Falta entregar)');
    await pb.screenshot({ path: path.join(OUT, 'ep_3_B_ficha.png') });
    // B cambia en la ficha a Tarde + Lucas
    await pb.tocar('#ordHeadId .fr-chip.tap'); await T(2000);
    await pb.tocar('#entPlanC .aj-pill', 'Tarde');
    await pb.waitForFunction(() => document.querySelectorAll('#entPlanQ .aj-pill').length > 2, null, { timeout: 20000 }).catch(() => {});
    await pb.tocar('#entPlanQ .aj-pill', 'Lucas');
    await pb.tocar('#entPlanOk'); await T(5000);
    const fB = await pb.evaluate(() => { const c = document.querySelector('#ordHeadId .fr-chip'); return c ? c.textContent.trim() : ''; });
    chequear(fB === 'Tarde · Lucas', 'B: la ficha dice «Tarde · Lucas» después de cambiarla (' + fB + ')');
    const movs = await pb.rpc('pedido_entrega_plan_directo', { p: { hoja: 'Home', id, cuando: 'tarde', quien: 'Lucas Moresco', clientOpId: 'repe-' + Date.now() } });
    chequear(movs.ok && movs.igual, 'cambiar a lo mismo no hace nada (igual)');
    // A lo ve al recargar Ruta
    await pa.evaluate(() => { switchTab('ruta'); try { refresh(true, true); } catch (e) {} }); await T(7000);
    const cA = await chipEn(pa, id, 'armado', 'Tarde · Lucas'); console.log('A tras recargar', JSON.stringify(cA));
    chequear(cA.some((c) => c.t === 'Tarde · Lucas'), 'A ve «Tarde · Lucas» al recargar Ruta');
    const errs = pa.__errs.concat(pb.__errs); chequear(!errs.length, 'sin errores de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
    await B.ctx.close();
  } catch (e) { fallas.push('REVENTÓ ' + (e && e.message)); console.log('REVENTÓ', e && e.stack || e); }
  finally {
    const li = await pa.rpc('robot_limpiar', { p_corrida: 'entrega-plan-' + Date.now() }).catch((e) => ({ e: String(e) }));
    console.log('limpiar', JSON.stringify(li).slice(0, 300));
    await br.close();
    console.log('\n' + oks.length + ' OK · ' + fallas.length + ' FALLAS' + (fallas.length ? ':\n  ' + fallas.join('\n  ') : ''));
    process.exit(fallas.length ? 1 : 0);
  }
})();
