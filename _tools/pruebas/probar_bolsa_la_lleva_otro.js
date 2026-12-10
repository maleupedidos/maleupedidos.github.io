/* RUTA › RECORRIDO: UN RENGLÓN DE BOLSA QUE SALE DE UNA OC QUE BUSCA OTRA PERSONA LO LLEVA ESA PERSONA (10/12/2026, v1589;
   Organizador CRM 18:29, Tadeo). Caso real: la bolsa de Lourdes del vie 11/12 tiene Red|2743 (Ana Petracchi) con 1 Torta
   Golosa que sale de la OC de Cuverry, y esa parada la busca Tadeo a la mañana (1142). Tadeo se la da a Lou aparte.
     PW=<playwright-core> SBSES=<sesion de prueba> USU=luqui|tadeo BASE=<app.html> [W=390] [REP=lourdes] [PROV=cuverry]
     node _tools/pruebas/probar_bolsa_la_lleva_otro.js
   Las sesiones de prueba leen la partición prueba de recorrido_quien: tiene que estar Cuverry → tadeo ese día.
   Mide en la pantalla de verdad, con toques:
   - el renglón dice «La lleva Tadeo (Cuverry)» (a Tadeo: «La llevás vos (Cuverry)») y NO está en «Para darla te falta»;
   - con lo demás de la bolsa tildado (los tildes se ponen en memoria, nunca suben), «Le di la bolsa a Lou» está prendido y
     al tocarlo sale UN marcarEntregadoAVendedor con todos los pedidos de la bolsa, 2743 incluido (la torta se descuenta
     una sola vez: al darla sale de la OC, 1135, y la recepción de Cuverry resta lo que ya se fue en bolsas).
   Nada llega a la base: la guarda corta toda escritura y la cola queda en memoria. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390), USU = process.env.USU || 'luqui';
const REP = process.env.REP || 'lourdes', PROV = process.env.PROV || 'cuverry';
const NOM = USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 400) : '')); };
(async () => {
  const br = await pw.chromium.launch();
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'${USU}',rol:'admin',nombre:'${NOM}',ts:Date.now()}));Object.keys(localStorage).forEach(function(k){if(/^mv_/.test(k))localStorage.removeItem(k);});}catch(e){} window.alert=function(m){(window.__al=window.__al||[]).push(String(m));}; window.confirm=function(m){(window.__al=window.__al||[]).push('CONFIRM '+String(m));return true;};`
    + sbses(process.env.SBSES, USU, []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => document.querySelector('.tab[data-tab="viernes"]'), null, { timeout: 90000 });
  await pg.waitForTimeout(1500);
  await pg.click('.tab[data-tab="viernes"]');
  await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.pagoProv, null, { timeout: 90000 }).catch(() => null);
  await pg.waitForTimeout(1200);
  const info = await pg.evaluate(([rep, prov]) => {
    const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => p.tipo === 'bolsa' && new RegExp(rep, 'i').test(p.rep || ''));
    const pj = ps.findIndex((p) => (p.tipo === 'prov' || p.tipo === 'carne') && new RegExp(prov, 'i').test(p.prov || ''));
    if (j < 0) return { j, reps: ps.filter((p) => p.tipo === 'bolsa').map((p) => p.rep) };
    const P = ps[j];
    const deProv = P.filas.filter((f) => (f.src || []).some((s) => s.pid === (pj >= 0 ? ps[pj].id : '?'))).map((f) => f.nom);
    return { j, dia: _mv.d.dia, rep: P.rep, keys: P.keys, filas: P.filas.length, deProv, quien: _mv.d.pagoProv.quien, pj };
  }, [REP, PROV]);
  console.log('     ' + JSON.stringify(info));
  chk('hay bolsa de ' + REP + ' y lleva algo que sale de la parada de ' + PROV, info.j >= 0 && (info.deProv || []).length > 0, info);
  if (info.j < 0 || !(info.deProv || []).length) { await br.close(); console.log('\n' + ok + ' ok · ' + mal + ' MAL'); process.exit(1); }
  await pg.evaluate((j) => mvIr(j), info.j);
  await pg.waitForTimeout(600);
  const quienTxt = USU === 'tadeo' ? 'La llevás vos' : 'La lleva Tadeo';
  let v = await pg.evaluate((prov) => {
    const b = document.getElementById('mvBody');
    const falta = (b.querySelector('.mv-falta-box') || {}).innerText || '';
    const filas = [...b.querySelectorAll('.mv-bolsa li')].map((li) => li.innerText.replace(/\s+/g, ' '));
    return { falta, filas, otro: filas.filter((t) => new RegExp(prov, 'i').test(t)) };
  }, PROV);
  chk('el renglón de ' + info.deProv.join(', ') + ' dice «' + quienTxt + ' (Cuverry)»', v.otro.length > 0 && v.otro.every((t) => t.indexOf(quienTxt + ' (Cuverry)') >= 0), v.otro);
  chk('y no está en «Para darla te falta»', !new RegExp(PROV, 'i').test(v.falta), v.falta);
  /* Lo demás de la bolsa, tildado en memoria (como si Lucas ya lo tuviera en mano). Nunca sube: se escribe directo en los
     tildes que vinieron de la base, sin pasar por la cola. */
  const tild = await pg.evaluate(([j, prov]) => {
    const ps = _mvPasos(_mv.d), P = ps[j], por = {}; ps.forEach((x) => { por[x.id] = x; });
    _mv.d.tics = _mv.d.tics || {}; let n = 0;
    P.filas.forEach((f) => (f.src || []).forEach((s) => { const st = por[s.pid]; if (st && !new RegExp(prov, 'i').test(st.prov || '')) { _mv.d.tics[s.pid + '||' + s.fid] = 1; n++; } }));
    mvRender();
    const F = _mvBolsaFalta(_mvPasos(_mv.d), _mvPasos(_mv.d)[j], _mvTics(_mv.d.dia));
    return { n, sacar: F.sacar.map((x) => x.nom + ' · ' + x.que), sin: F.sin.map((x) => x.nom) };
  }, [info.j, PROV]);
  chk('con lo demás tildado no falta nada (la torta de Cuverry no traba)', tild.sacar.length === 0, tild);
  const bDar = await pg.$('#mvBody .mv-dar, .mv-pie .mv-dar, button.mv-dar');
  const dis = bDar ? await bDar.evaluate((b) => b.disabled || b.classList.contains('dis') || b.getAttribute('aria-disabled') === 'true') : null;
  chk('«Le di la bolsa» está a la vista y prendido', !!bDar && dis === false, [!!bDar, dis, bDar && await bDar.textContent()]);
  if (bDar && !dis) {
    const q0 = await pg.evaluate(() => (window.syncQueue || []).length);
    await bDar.scrollIntoViewIfNeeded();
    if (W < 800) await bDar.tap(); else await bDar.click();
    await pg.waitForTimeout(1000);
    /* La bolsa lleva carne: primero el cuadro de siempre, pieza por pieza (va / no va). Van todas. */
    const nPz = await pg.$$eval('.rcb-box [onclick*="\'va\')"]', (l) => l.length).catch(() => 0);
    if (nPz) {
      for (let i = 0; i < nPz; i++) { const b = (await pg.$$('.rcb-box [onclick*="\'va\')"]'))[i]; if (W < 800) await b.tap(); else await b.click(); await pg.waitForTimeout(150); }
      const si = await pg.$('.rcb-box .btn-si'); if (W < 800) await si.tap(); else await si.click();
      await pg.waitForTimeout(1200);
    }
    console.log('     piezas de carne en el cuadro: ' + nPz);
    const q = await pg.evaluate((a) => ({ cola: (window.syncQueue || []).slice(a).map((x) => ({ action: x.action, rows: x.rows, vendedor: x.vendedor, keys: x.__keys })), al: window.__al || [] }), q0);
    const ent = q.cola.filter((x) => x.action === 'marcarEntregadoAVendedor');
    chk('sale UN marcarEntregadoAVendedor para ' + info.rep + ' con los ' + info.keys.length + ' pedidos de la bolsa (2743 incluido)', ent.length === 1 && (ent[0].keys || []).length === info.keys.length && (ent[0].keys || []).indexOf('Red|R-2743') >= 0 && /lourdes/i.test(ent[0].vendedor || ''), q);
    chk('sin alerta de «Faltan productos de OC por recibir»', !q.al.some((m) => /OC por recibir/.test(m)), q.al);
  }
  chk('sin errores de JS', err.length === 0, err);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT, fullPage: false });
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
