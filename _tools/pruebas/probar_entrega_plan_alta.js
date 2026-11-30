/* CUÁNDO Y QUIÉN ENTREGA AL CARGAR (953 tanda 2, 30/11/2026). De verdad y con el ROBOT, a 390 con toque:
     1. + PEDIDO: «Noche» y «Repartidor» vienen elegidos; se TOCA «Mediodía» y «Tadeo», y se carga un PRUEBA;
     2. el alta viaja con entregaCuando=mediodia y entregaQuien=Tadeo…, y la base lo guarda en la ficha (Ruta: fm/fq);
     3. Ruta: el PRUEBA es «Aparte» (lo lleva otro: el que mira es el robot) y va al FINAL de la vuelta, con la marca;
     4. después de guardar, el formulario vuelve a Noche + Repartidor.
   Al final borra el PRUEBA con robot_limpiar (siempre). El aviso (alta y cambio) se prueba aparte en SQL con ROLLBACK.
   PW=<playwright-core> BASE=http://localhost:8080/app.html [MOTOR=webkit] node probar_entrega_plan_alta.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW);
const BASE = process.env.BASE || 'http://localhost:8080/app.html', MOTOR = process.env.MOTOR || 'webkit', OUT = process.env.OUT || os.tmpdir();
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const INIT = `try{localStorage.setItem('maleu_ensayo','1');localStorage.removeItem('maleu_np_borrador');localStorage.removeItem('maleu_np_cola');}catch(e){}
  window.confirm=function(){return true;}; window.alert=function(){};
  window.__posts=[]; (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    if(m==='POST'&&!/auth\\/v1\\//.test(s))window.__posts.push({u:s.replace(/^.*\\/rpc\\//,'rpc/').slice(0,70),b:String((x&&x.body)||'').slice(0,3000)});
    return f.apply(this,arguments);};})();`;
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(INIT);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  const rpc = (fn, p) => pg.evaluate(async ([fn, p]) => { const sb = await _sbPermiso(true); const r = await fetch(sb.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify(p || {}) }); return r.json(); }, [fn, p]);
  try {
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    const E = await rpc('robot_entidades_pantalla', {});
    await pg.evaluate(() => go('ruta'));
    await pg.waitForFunction(() => typeof switchTab === 'function' && typeof npEntPintar === 'function', null, { timeout: 60000 });
    /* (Organizador 14:05) EL CAMINO DE UN USUARIO: tocar «+ PEDIDO» como primera acción, sin llamar a nada a mano. */
    const tb = await pg.evaluate(() => { const e = [].filter.call(document.querySelectorAll('.tab[data-tab="nuevo"]'), (x) => x.getBoundingClientRect().width > 0)[0]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (tb) await pg.touchscreen.tap(tb.x, tb.y); else await pg.evaluate(() => switchTab('nuevo'));
    await T(3000);
    const real = await pg.evaluate(() => ({ c: document.querySelectorAll('#npEntC .np-chip').length, q: document.querySelectorAll('#npEntQ .np-chip').length, act: [].map.call(document.querySelectorAll('#npEntC .np-chip.active,#npEntQ .np-chip.active'), (x) => x.textContent) }));
    chk('tocar «+ PEDIDO» (sin nada antes): Cuándo y Quién tienen sus botones, con Noche y Repartidor', !!tb && real.c === 4 && real.q >= 3 && real.act.join() === 'Noche,Repartidor', Object.assign({ tab: !!tb }, real));
    await pg.evaluate((E) => {
      npSetZona('Home'); document.getElementById('npNombre').value = 'PRUEBA Robot'; document.getElementById('npTel').value = String(E.telefono || '');
      try { document.getElementById('npTel').dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      document.getElementById('npLote').value = '9'; npQty(Number(E.producto_id), 1);
      const hoy = npIsoDe(new Date()); const fb = [].filter.call(document.querySelectorAll('#npFechas [onclick^="npSetFecha"]'), (b) => (b.getAttribute('onclick') || '').indexOf(hoy) >= 0); if (fb[0]) fb[0].click();
      if ([].some.call(document.querySelectorAll('.np-dep-op'), (o) => o.getAttribute('data-dep') === E.deposito)) npDepElegir(E.deposito);
    }, E);
    await T(800);
    const ini = await pg.evaluate(() => ({ c: [].map.call(document.querySelectorAll('#npEntC .np-chip.active'), (b) => b.textContent), q: [].map.call(document.querySelectorAll('#npEntQ .np-chip.active'), (b) => b.textContent), qs: [].map.call(document.querySelectorAll('#npEntQ .np-chip'), (b) => b.textContent) }));
    console.log('       cuándo: ' + ini.c + ' · quién: ' + ini.q + ' · opciones: ' + ini.qs.join(', '));
    chk('+ PEDIDO: «Noche» y «Repartidor» vienen elegidos', ini.c.join() === 'Noche' && ini.q.join() === 'Repartidor', ini);
    chk('+ PEDIDO: los que reparten, de la base, y «Retira el cliente»', ini.qs.length >= 3 && ini.qs.indexOf('Retira el cliente') >= 0 && ini.qs.some((x) => /^Tadeo/.test(x)), ini.qs);
    /* El dedo, por coordenadas (Ruta scrollea su propio contenedor: el tap de Playwright no lo alcanza). */
    const tap = async (sel, txt) => {
      const b = await pg.evaluate(([sel, txt]) => { const e = [].slice.call(document.querySelectorAll(sel)).filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && x.textContent.trim().indexOf(txt) >= 0; })[0];
        if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hit: h === e || e.contains(h), quien: h ? (h.id || String(h.className).slice(0, 40) || h.tagName) : '' }; }, [sel, txt]);
      if (!b.hit) console.log('       OJO: «' + txt + '» lo tapa ' + b.quien + ' en ' + JSON.stringify(b) + ' vh ' + (await pg.evaluate(() => innerHeight + 'x' + innerWidth)));
      if (!b) throw new Error('no encontré ' + sel + ' «' + txt + '»');
      await T(300); await pg.touchscreen.tap(b.x, b.y); await T(400);
    };
    await tap('#npEntC .np-chip', 'Mediodía');
    await tap('#npEntQ .np-chip', 'Tadeo');
    console.log('       despues de tocar: ' + JSON.stringify(await pg.evaluate(() => ({ ent: npEnt, act: [].map.call(document.querySelectorAll('#npEntQ .np-chip.active'), (x) => x.textContent + '=' + x.getAttribute('data-v')) }))));
    await tap('.np-pago .np-chip', 'Transferencia');
    await tap('button', 'GUARDAR'); await T(12000);
    const body = await pg.evaluate(() => { const p = window.__posts.filter((x) => /entregaCuando|PRUEBA Robot/.test(x.b) && /alta|rpc\/pedido/.test(x.u + x.b))[0]; try { return p ? JSON.parse(p.b) : null; } catch (e) { return p ? p.b : null; } });
    const alta = body && (body.p || body);
    chk('el alta viaja con entregaCuando=mediodia y entregaQuien=Tadeo…', !!alta && alta.entregaCuando === 'mediodia' && /^Tadeo/.test(String(alta.entregaQuien || '')), alta && { c: alta.entregaCuando, q: alta.entregaQuien, t: alta.entregaCuandoTxt });
    let e = null;
    for (let i = 0; i < 8 && !e; i++) { const r = await rpc('ruta_entregas_pantalla', {}); e = (r.e || []).filter((x) => x.c === 'PRUEBA Robot').sort((a, b) => b.id - a.id)[0] || null; if (!e) await T(3000); }
    chk('la base lo guardó en la ficha (Ruta: fm=mediodia, fq=Tadeo…)', !!e && e.fm === 'mediodia' && /^Tadeo/.test(String(e.fq || '')), e && { id: e.id, fm: e.fm, fq: e.fq });
    const fin = await pg.evaluate(() => ({ c: [].map.call(document.querySelectorAll('#npEntC .np-chip.active'), (b) => b.textContent).join(), q: [].map.call(document.querySelectorAll('#npEntQ .np-chip.active'), (b) => b.textContent).join() }));
    chk('después de guardar vuelve a Noche + Repartidor', fin.c === 'Noche' && fin.q === 'Repartidor', fin);
    if (e) {
      /* Ruta: con el PRUEBA armado (en memoria), va al final y con «Aparte». */
      await pg.evaluate(() => { switchTab('ruta'); try { refresh(true, true); } catch (x) {} });
      await pg.waitForFunction((id) => typeof getHoyPendientes === 'function' && getHoyPendientes().concat(getAtrasados()).some((y) => String(y.id) === String(id)), e.id, { timeout: 40000 }).catch(() => {});
      const R = await pg.evaluate((id) => {
        const L = getHoyPendientes().concat(getAtrasados()); const x = L.filter((y) => String(y.id) === String(id))[0];
        if (!x) return { falta: true, n: L.length };
        /* La lista del día con el PRUEBA ADELANTE de todo: tiene que quedar al final. */
        const nor = [1, 2].map((k) => { const c = Object.assign({}, x, { id: 'n' + k }); delete c.fm; delete c.fq; return c; });   /* dos paradas de la noche */
        const S = _rutApartarAlFinal([x].concat(nor, L.filter((y) => y !== x && y.h !== 'Red')));
        const pos = S.findIndex((y) => String(y.id) === String(id)), aparte = S.filter((y) => _rutAparte(y)).length;
        const html = typeof _rtcCardHTML === 'function' ? '' : '';
        return { pos, n: S.length, aparte, esAparte: _rutAparte(x), tag: _rutAparteTag(x), ultimos: S.slice(-aparte).every((y) => _rutAparte(y)) };
      }, e.id);
      console.log('       Ruta: ' + JSON.stringify(R));
      chk('Ruta: lo marca «Aparte» (lo lleva otro)', R.esAparte && /Aparte/.test(R.tag || ''), R);
      chk('Ruta: va al final de la vuelta, después de todo lo que no es aparte', !R.falta && R.pos >= R.n - R.aparte && R.ultimos, R);
    }
    await pg.screenshot({ path: path.join(OUT, 'entrega_alta_390.png') });
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (x) { mal++; console.log('  MAL  reventó: ' + (x && x.stack || x)); }
  try { const li = await rpc('robot_limpiar', { p_corrida: 'entrega-alta-' + Date.now() }); console.log('       limpieza: ' + JSON.stringify(li).slice(0, 160)); } catch (x) { console.log('  (limpieza: ' + x.message + ')'); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
