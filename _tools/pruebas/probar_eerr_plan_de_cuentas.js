/* ENCARGO 1 (30/11/2026, 946–948): TODO EL EERR SALE DEL PLAN DE CUENTAS. Con la sesión real del robot contra producción,
   SOLO LEE (todo POST que no sea una lectura *_pantalla/_base/_datos se corta). Para cada mes de JUNIO a hoy:
     1. Resultados › FINANCIERO: el puente cierra — la columna Resultado da el neto del libro (`eerr_libros_pantalla`, lo
        mismo que ECONÓMICO) y la columna Caja, lo que subió o bajó la caja. Ninguna salida sin cuenta.
     2. `eerrKpisMes` (Evolución, Plan) da el neto, las ventas y el margen bruto del libro.
     3. Evolución se dibuja con la rentabilidad del libro, sin errores.
     4. El PDF de la semana arma sus datos (`_rsArmar`) con los fijos del mes del libro (fijMes + impMes) y sin errores.
   SESION=<sesion_prueba.py crear> PW=<playwright-core> BASE=http://localhost:8172/app.html [MOTOR=chromium] node probar_eerr_plan_de_cuentas.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8172/app.html';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let bien = 0, mal = 0;
const chk = (t, ok, x) => { ok ? bien++ : mal++; console.log((ok ? '  BIEN ' : '  MAL  ') + t + (x !== undefined && !ok ? ' · ' + JSON.stringify(x).slice(0, 700) : '')); return ok; };
(async () => {
  const br = await pw[process.env.MOTOR || 'chromium'].launch();
  const ctx = await br.newContext({ timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return false;}; window.alert=function(){};`);
  /* Las escrituras se cortan DESPUÉS del login (el login también es un POST). */
  const CORTE = `    (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase(),r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
      if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(/directo$/.test(r[1])||!/(_pantalla|_base|_datos|^permiso_base|_lote)$/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado por la prueba"}',{status:200,headers:{'Content-Type':'application/json'}}));
      return f.apply(this,arguments);};})();`;
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 200)));
  /* El EERR lo lee solo admin (934): sesión temporal de admin de sesion_prueba.py (SESION=archivo), como cruce_eerr.js. */
  const ses = JSON.parse(fs.readFileSync(process.env.SESION, 'utf8')), usuario = ses.usuario || 'tadeo';
  const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(usuario)},rol:'admin',ts:Date.now()}));
    localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: usuario, url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}`);
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario && window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
  await pg.evaluate(CORTE);
  const hoy = new Date(), meses = [];
  for (let m = 6; m <= hoy.getMonth() + 1; m++) meses.push(m);
  /* 2. eerrKpisMes contra el libro */
  await pg.evaluate(() => { go('resultados'); });
  const K = await pg.evaluate(async (meses) => {
    for (let i = 0; i < 60 && !eerrKpisListo(); i++) await new Promise((r) => setTimeout(r, 500));
    const out = {};
    for (const m of meses) {
      const ym = '2026-' + String(m).padStart(2, '0'), b = await _baseRpc('eerr_libros_pantalla', { p_mes: ym }), R = (b && b.L && b.L.R) || {};
      const k = eerrKpisMes(m, 2026) || {};
      out[ym] = { libro: { neto: R.neto, ventas: R.ventas, mb: R.mb }, kpi: { neto: k.resNeto, ventas: k.totFact, mb: k.totMB } };
    }
    return out;
  }, meses);
  Object.keys(K).forEach((ym) => {
    const x = K[ym];
    chk(ym + ' · eerrKpisMes = libro (neto ' + x.libro.neto + ', ventas ' + x.libro.ventas + ', margen bruto ' + x.libro.mb + ')',
      Math.abs(x.kpi.neto - x.libro.neto) < 0.01 && Math.abs(x.kpi.ventas - x.libro.ventas) < 0.01 && Math.abs(x.kpi.mb - x.libro.mb) < 0.01, x);
  });
  /* 1. FINANCIERO: el puente de cada mes */
  for (const m of meses) {
    const r = await pg.evaluate(async (m) => {
      RES.v = 'fin'; RES.mes = new Date(2026, m - 1, 1); _eerrAbiertos['f:puente'] = 1; resPintar();
      for (let i = 0; i < 80; i++) {
        const ok = document.getElementById('eerrPuenteOk');
        if (ok) return { ok: ok.dataset.ok, neto: Number(ok.dataset.neto), res: Number(ok.dataset.res), caja: Number(ok.dataset.caja), filas: document.querySelectorAll('#eerrPuente tr.h').length,
          salidas: [].map.call(document.querySelectorAll('#eerrMesTbl .eerr-t2 tbody tr'), (t) => t.textContent.replace(/\s+/g, ' ').trim()).length,
          sinCuenta: (_ecCopia() || []).filter((x) => !x.c).length };
        await new Promise((r) => setTimeout(r, 500));
        if (i % 10 === 9) resPintar();
      }
      return { ok: null, html: (document.getElementById('resBody') || document.body).innerText.slice(0, 300) };
    }, m);
    const ym = '2026-' + String(m).padStart(2, '0');
    chk(ym + ' · FINANCIERO: el puente cierra (resultado ' + r.res + ' = neto ' + r.neto + ' · caja ' + r.caja + ') en ' + r.filas + ' renglones',
      r.ok === '1' && Math.abs(r.res - K[ym].libro.neto) < 1 && r.sinCuenta === 0, r);
  }
  /* 3. Evolución */
  const E = await pg.evaluate(async () => {
    go('evolucion'); for (let i = 0; i < 120; i++) { const t = (document.getElementById('p-evolucion') || {}).innerText || ''; if (/Rentabilidad/.test(t) && !/Trayendo el EERR/.test(t)) return { ok: true, t: t.slice(t.indexOf('Rentabilidad'), t.indexOf('Rentabilidad') + 1500) }; await new Promise((r) => setTimeout(r, 500)); }
    return { ok: false, t: ((document.getElementById('p-evolucion') || {}).innerText || '').slice(0, 300) };
  });
  chk('Evolución › Rentabilidad se dibuja con el libro', E.ok && /Maleu (ganó|perdió|viene)/.test(E.t), E);
  /* 4. El PDF de la semana: los datos */
  const PDF = await pg.evaluate(async () => {
    const lun = new Date(); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7) - 7);
    const iso = lun.getFullYear() + '-' + String(lun.getMonth() + 1).padStart(2, '0') + '-' + String(lun.getDate()).padStart(2, '0');
    await new Promise((r) => window._rsPreparar(iso, r));
    const a = window._rsArmar(iso);
    return { hayMov: a.hayMov, fijos: a.eco.fijos, fijosMes: a.eco.fijosMes, pagos: a.fin.pagos, lineas: Object.keys(a.fin.porLinea), camp: a.eco.camp, deliv: a.eco.deliv,
      mesR: a.mesR && { act: a.mesR.act.fijosMes, prev: a.mesR.prev.fijosMes } };
  });
  chk('PDF: hay movimientos clasificados y fijos del libro (' + JSON.stringify(PDF.fijosMes) + ')', PDF.hayMov && PDF.fijos > 0 && PDF.fijosMes.every((x) => x.total > 0), PDF);
  chk('PDF: los pagos van por cuenta del plan (' + PDF.lineas.join(', ') + ')', PDF.lineas.length > 0 && !PDF.lineas.some((l) => /Otros gastos/.test(l) && PDF.lineas.length === 1), PDF.lineas);
  chk('sin errores de JS', !errs.length, errs);
  await br.close();
  console.log(`\n${bien} bien · ${mal} mal`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
