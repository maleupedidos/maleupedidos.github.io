/* UN PEDIDO, UN MONTO (2/12/2026). Tadeo, en el iPhone a las 16:07: la lista de Pedidos decía $13.600 en el Red #2650 y
   Telegram $20.000. El encargo 10 (Red bruta en todo el ERP) cambió unas pantallas y otras no, y ninguna prueba lo agarró.
     PW=<playwright-core> [SBSES=<sesion_prueba.py crear … luqui admin>] [BASE=http://localhost:8173/app.html]
       [PEDIDOS=Red|2650,Red|2651] [ANCHO=390] node _tools/pruebas/probar_un_pedido_un_monto.js
   Elige, de los últimos 7 días, un pedido de cada canal (Home, Red, Pilar, Catering) más los de PEDIDOS, y compara el monto
   que muestra cada pantalla contra `total_amount` de la base (`sales_order_real`, que el robot también lee; lo que paga el cliente, lo que dice Telegram). Una
   diferencia que no esté marcada a propósito como «a Maleu» o comisión es un MAL. Solo lectura (sbses_guarda).
   Sin SBSES usa la sesión del robot por PIN (robot nocturno). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8173/app.html', ANCHO = Number(process.env.ANCHO || 390);
const EXTRA = String(process.env.PEDIDOS || '').split(',').map((s) => s.trim()).filter(Boolean);
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 1200) : '')); } };
async function sesionRobot() {
  const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
  let u = process.env.ROBOT_USUARIO, pin = process.env.ROBOT_PIN;
  if (!u || !pin) { try { const j = JSON.parse(fs.readFileSync(path.join(require('os').homedir(), '.maleu', 'robot.json'), 'utf8')); u = j.usuario; pin = String(j.pin); } catch (e) {} }
  if (!u || !pin) throw new Error('sin SBSES ni credenciales del robot');
  const H = { apikey: PUB, Authorization: 'Bearer ' + PUB, 'Content-Type': 'application/json' };
  const lp = await (await fetch(SB + '/rest/v1/rpc/login_pin', { method: 'POST', headers: H, body: JSON.stringify({ p_usuario: u, p_pin: pin }) })).json();
  if (!lp || !lp.ok) throw new Error('login_pin: ' + JSON.stringify(lp).slice(0, 120));
  const t = await (await fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: lp.email, password: lp.clave }) })).json();
  if (!t || !t.access_token) throw new Error('token: ' + JSON.stringify(t).slice(0, 120));
  const f = path.join(require('os').tmpdir(), 'monto_ses_' + Date.now() + '.json');
  fs.writeFileSync(f, JSON.stringify({ access_token: t.access_token, refresh_token: t.refresh_token, usuario: lp.usuario || u }));
  return { f, u: lp.usuario || u };
}
const pesos = (s) => { const m = String(s || '').replace(/\s/g, '').match(/\$-?[\d.]+(,\d+)?/); return m ? Math.round(Number(m[0].slice(1).replace(/\./g, '').replace(',', '.'))) : null; };
module.exports = { pesos };
if (require.main === module) (async () => {
  let USU = 'luqui';
  if (!process.env.SBSES) { const r = await sesionRobot(); process.env.SBSES = r.f; USU = r.u; }
  const br = await pw.chromium.launch();
  const movil = ANCHO < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
    window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SBSES, USU));
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function' && typeof _sbPermiso === 'function', null, { timeout: 120000 });
  await pg.waitForTimeout(3000);
  /* Los pedidos y la verdad: total_amount de la base, leído con la sesión de la pantalla. */
  const C = await pg.evaluate(async (extra) => {
    const sb = await _sbPermiso(true);
    const desde = new Date(Date.now() - 7 * 864e5).toISOString();
    const q = (f) => fetch(sb.url + '/rest/v1/sales_order_real?' + f, { headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token } }).then((r) => r.json());
    const filas = [];
    for (const ch of ['Home', 'Red', 'Pilar', 'Catering']) {
      const l = await q('select=order_key,channel,order_number,customer_name,total_amount,net_amount,order_state,zone&deleted_at=is.null&channel=eq.' + ch
        + '&order_state=neq.Cancelado&total_amount=gt.0&ordered_at=gte.' + desde + '&order=ordered_at.desc&limit=20');
      const f = (Array.isArray(l) ? l : []).find((x) => !/prueba/i.test(x.customer_name || '') && Number(x.order_number) < 900000);
      if (f) filas.push(f);
    }
    if (extra.length) {
      const l = await q('select=order_key,channel,order_number,customer_name,total_amount,net_amount,order_state,zone&order_key=in.(' + extra.map((k) => '"' + k + '"').join(',') + ')');
      (Array.isArray(l) ? l : []).forEach((x) => { if (!filas.some((y) => y.order_key === x.order_key)) filas.push(x); });
    }
    return filas;
  }, EXTRA);
  console.log('       pedidos: ' + C.map((x) => x.order_key + ' (' + x.customer_name + ') $' + x.total_amount).join(' · '));
  chk('hay pedidos para mirar (' + C.length + ')', C.length >= 3, C);

  /* 1. La lista de Pedidos: la tarjeta de cada pedido, buscándolo por el nombre. Dos veces: como carga, y después de que los
     pedidos entran por la réplica cruda (`_sbPedidos` → `_pedVivoAplicar`), que es como le llegaron a Tadeo los de Red el
     2/12 (sin envío ni comisión: la tarjeta caía al neto). */
  await pg.evaluate(() => go('pedidos'));
  await pg.waitForTimeout(2500);
  for (const via of ['como carga', 'por la réplica cruda']) {
  if (via !== 'como carga') {
    /* El robot no lee `sales_order` (le da 0 filas) pero sí `sales_order_real`: las mismas columnas (`_sbPedCols`) por la
       misma conversión (`_sbAPedido`), que es donde estaba el bug. */
    const n = await pg.evaluate(async () => {
      let l = await _sbPedidos(400);
      if (!l || !l.length) {
        const sb = await _sbPermiso(true);
        const filas = await fetch(sb.url + '/rest/v1/sales_order_real?select=' + _sbPedCols() + '&deleted_at=is.null&order=ordered_at.desc&limit=400',
          { headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token } }).then((r) => r.json());
        l = (Array.isArray(filas) ? filas : []).map(_sbAPedido);
      }
      const k = {}; (l || []).forEach((q) => { k[q.h + '|' + q.n] = q; });
      D.pedidos = D.pedidos.map((q) => k[q.h + '|' + q.n] || q); try { render(); } catch (e) {} return (l || []).length; });
    chk('la réplica cruda trajo pedidos (' + n + ')', n > 50);
    await pg.waitForTimeout(1500);
  }
  for (const x of C) {
    const v = await pg.evaluate(async (x) => {
      const inp = document.querySelector('#pedBusqBox input'); if (!inp) return { sin: 'sin buscador' };
      inp.value = x.customer_name; inp.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 900));
      const card = [...document.querySelectorAll('#pList .pc')].find((c) => {
        const a = c.querySelector('.ord-link'); const on = (a && a.getAttribute('onclick')) || '';
        return on.indexOf("'" + x.channel + "','" + x.order_number + "'") >= 0;
      });
      const t = card && card.querySelector('[class~="pc-$"]');
      inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
      return { txt: t ? t.textContent : null };
    }, x);
    const n = pesos(v.txt);
    chk('Pedidos › lista (' + via + ') · ' + x.order_key + ': ' + (v.txt || '—') + ' = $' + x.total_amount, n !== null && n === Math.round(x.total_amount), { v, total: x.total_amount, neto: x.net_amount });
  }
  }
  /* 2. Las otras pantallas, pedido por pedido. Telegram no se puede armar desde acá (`aviso_alta_armar` no es de la
     sesión): su texto usa total_amount, que es contra lo que se compara todo. */
  const O = await pg.evaluate(async (C) => {
    const sb = await _sbPermiso(true);
    const rpc = (fn, body) => fetch(sb.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then((r) => r.json());
    const out = [];
    let ruta = null; try { ruta = await rpc('ruta_entregas_pantalla', {}); } catch (e) {}
    const filasRuta = (ruta && (ruta.e || ruta.entregas)) || [];
    const dash = {};
    for (const x of C) {
      const p = (D.pedidos || []).find((q) => q.h === x.channel && String(q.n) === String(x.order_number));
      const r = { k: x.order_key, total: Math.round(x.total_amount) };
      // Ficha del pedido: el número grande de arriba.
      if (p) {
        try { openOrdDetail(p.h, String(p.n), Number(p.r) || 0); await new Promise((z) => setTimeout(z, 1200));
          const b = document.querySelector('#ordDrawer .ofx-tot b'); r.ficha = b ? b.textContent : null;
          const lab = document.querySelector('#ordDrawer .ofx-tot span'); r.fichaLab = lab ? lab.textContent : '';
          if (typeof closeOrdDetail === 'function') closeOrdDetail(); } catch (e) { r.ficha = 'ERR ' + e.message; }
        // Búsqueda rápida (Ctrl+K): el renglón del pedido.
        try { const h = _cmdPedHTML({ p, ls: [] }, []); r.cmd = (String(h).replace(/<[^>]+>/g, ' ').match(/·\s*\$[\d.]+/) || [null])[0]; } catch (e) { r.cmd = 'ERR ' + e.message; }
      } else r.sinLista = true;
      // Búsqueda de Pedidos Home (`pedidos_buscar_pantalla`): por N°.
      try { const l = await rpc('pedidos_buscar_pantalla', { p_q: String(x.order_number) }); if (!Array.isArray(l)) r.buscarSin = (l && l.message) || 'no contestó'; else { const f = l.find((q) => q.channel === x.channel && String(q.order_number) === String(x.order_number)); r.buscar = f ? Math.round(Number(f.billed_amount) || 0) : null; } } catch (e) { r.buscar = 'ERR'; }
      // Ruta: la entrega, si está en la ruta de hoy.
      const e = filasRuta.find((q) => q.h === x.channel && String(q.id) === String(x.order_number));
      if (e) r.ruta = Math.round(Number(e.$) || 0);
      // Representantes y Mi Portal («Ver como»): lo que el representante le cobra al cliente.
      if (x.channel === 'Red' && x.zone) {
        if (!dash[x.zone]) { try { const d = await _lecArmaBase('dashboardVendedor', { p_nombre: x.zone }); dash[x.zone] = (d && d.d && d.d.pedidos) || []; } catch (e2) { dash[x.zone] = []; } }
        const q = dash[x.zone].find((z) => String(z.n) === String(x.order_number));
        if (q) r.portal = Math.round(typeof window._cobroCliente === 'function' ? window._cobroCliente(q) : (Number(q.$) || 0) + (Number(q.env) || 0));
      }
      out.push(r);
    }
    return out;
  }, C);
  for (const r of O) {
    const ver = (nom, v) => { if (v === undefined) return; const n = typeof v === 'number' ? v : pesos(v); chk(nom + ' · ' + r.k + ': $' + n + ' = $' + r.total, n === r.total, r); };
    ver('Ficha del pedido', r.ficha);
    ver('Búsqueda rápida (Ctrl+K)', r.cmd);
    /* Fuera de Red, el buscador de Pedidos Home dice lo FACTURADO (con el redondeo del cobro, que es de quien entrega):
       Home|2643 $96.700 contra $96.697,35 de venta. Es de antes y no es el neto: se acepta hasta $100, y se dice. */
    if (r.buscar !== undefined && !/^Red\|/.test(r.k) && typeof r.buscar === 'number' && r.buscar !== r.total && Math.abs(r.buscar - r.total) < 100)
      chk('Búsqueda de Pedidos Home · ' + r.k + ': $' + r.buscar + ' (facturado, con el redondeo) ≈ $' + r.total, true);
    else if (r.buscarSin) console.log('       (búsqueda de Pedidos Home · ' + r.k + ': no es de esta sesión — ' + r.buscarSin + ')');
    else ver('Búsqueda de Pedidos Home', r.buscar);
    ver('Ruta', r.ruta);
    ver('Representantes / Mi Portal', r.portal);
    if (/^Red\|/.test(r.k) && r.fichaLab !== undefined) chk('Ficha · ' + r.k + ': dice «paga el cliente»', /paga el cliente/.test(r.fichaLab || ''), r);
  }
  /* 3. (2/12/2026, 17:10) LOS TOTALES POR GRUPO. Inicio › Total Maleu › «Por entregar este mes» decía $469.605 y Cobranza ›
     «A futuro» $478.605 por los mismos 5 pedidos: Inicio sumaba la venta (sin los $9.000 de envío de Red). Los dos dicen lo
     que paga el cliente. Se compara: Inicio contra la base pedido por pedido (total_amount de sus pedidos) y, si los dos
     grupos tienen la misma cantidad de pedidos, Inicio contra Cobranza. */
  /* Lo que calculó Inicio para esa tarjeta (no una cuenta de la prueba): se envuelve `_rtComprometido`, se guardan las llamadas
     que no son de un día suelto y se usa la que tiene la misma cantidad de pedidos que la tarjeta. */
  await pg.evaluate(() => { const o = window._rtComprometido; window.__cps = [];
    window._rtComprometido = function (P, h) { const r = o(P, h); if (P && P.k !== 'dia') window.__cps.push(r); return r; }; go('inicio'); });
  await pg.waitForFunction(() => document.querySelector('.mt-pend') && window.__cps.length, null, { timeout: 60000 }).catch(() => {});
  await pg.waitForTimeout(1500);
  const I = await pg.evaluate(async () => {
    const el = document.querySelector('.mt-pend'); if (!el) return { sin: true };
    const txt0 = el.textContent, n0 = Number((txt0.match(/\((\d+) pedidos?\)/) || [])[1]);
    const cp = window.__cps.slice().reverse().find((r) => r && r.ped === n0 && r.paga !== undefined) || window.__cps.slice().reverse().find((r) => r && r.ped === n0);
    const ks = ((cp && cp.quien) || []).map((x) => x.k).filter(Boolean);
    let base = null;
    if (ks.length) {
      const sb = await _sbPermiso(true);
      const l = await fetch(sb.url + '/rest/v1/sales_order_real?select=order_key,total_amount&order_key=in.(' + ks.map((k) => '"' + k + '"').join(',') + ')', { headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token } }).then((r) => r.json());
      base = Array.isArray(l) ? { n: l.length, t: Math.round(l.reduce((s, x) => s + Number(x.total_amount || 0), 0)) } : null;
    }
    return { txt: el.textContent.replace(/\s+/g, ' ').trim(), ks, base };
  });
  await pg.evaluate(() => go('cobranza'));
  await pg.waitForFunction(() => { const s = document.querySelector('.cob-sec.fut .cob-desp-r'); return s && /\$/.test(s.textContent); }, null, { timeout: 60000 }).catch(() => {});
  /* «A futuro» se arma con dos partes que llegan por separado (Equipo Maleu y los representantes): se lee cuando el texto
     quedó quieto 6 s (hasta 60 s). Leerlo al primer «$» dio 1 pedido con una sesión y 4 con otra. */
  const Cb = await pg.evaluate(async () => {
    const leer = () => { const s = document.querySelector('.cob-sec.fut .cob-desp-r'); return s ? s.textContent.replace(/\s+/g, ' ').trim() : null; };
    let ult = leer(), desde = Date.now(); const t0 = Date.now();
    while (Date.now() - t0 < 60000 && Date.now() - desde < 6000) { await new Promise((z) => setTimeout(z, 500)); const v = leer(); if (v !== ult) { ult = v; desde = Date.now(); } }
    return ult;
  });
  if (I.sin) console.log('       (Inicio no tiene «Por entregar este mes»: no hay pendientes del mes)');
  else {
    const iT = pesos(I.txt), iN = Number((I.txt.match(/\((\d+) pedidos?\)/) || [])[1]);
    console.log('       Inicio: «' + I.txt + '» · Cobranza › A futuro: «' + (Cb || '—') + '»');
    chk('Inicio › Por entregar este mes = lo que pagan sus ' + (I.base ? I.base.n : '?') + ' pedidos en la base ($' + (I.base && I.base.t) + ')', !!I.base && iT === I.base.t && I.base.n === iN, I);
    if (Cb) {
      const cT = pesos(Cb), cN = Number((Cb.match(/(\d+) pedidos?/) || [])[1]);
      if (cN === iN) chk('Inicio ($' + iT + ', ' + iN + ') = Cobranza › A futuro ($' + cT + ', ' + cN + ')', iT === cT, { I, Cb });
      else console.log('       (Cobranza › A futuro tiene ' + cN + ' pedidos e Inicio ' + iN + ': son grupos distintos, no se comparan los totales)');
    }
  }
  /* (2/12/2026, auditoría del Organizador, punto 4) UN NÚMERO QUE SE LLAMA «MARGEN BRUTO» ES EL DEL LIBRO. Ventas › Mes decía
     «MARGEN BRUTO $6.040.550» en noviembre (ventas − costo de los pedidos) y Resultados $5.787.096 (resta las diferencias
     de inventario y el redondeo). Se recorren Inicio y Ventas en el mes en curso: todo rótulo visible «Margen bruto» tiene
     que valer lo que dice el libro (`eerrKpisMes`, lo que pinta Resultados), y Ventas tiene que decir «Margen de lo vendido»
     (si no aparece, la pantalla no pintó y el control no miró nada). */
  const MB = { rot: [], libro: null, vendido: 0 };
  for (const tab of ['inicio', 'ventas']) {
    await pg.evaluate((t) => go(t), tab);
    await pg.waitForFunction(() => typeof eerrKpisListo === 'function' && eerrKpisListo(), null, { timeout: 60000 }).catch(() => {});
    await pg.waitForTimeout(5000);
    /* Las semanas de Inicio vienen plegadas: se abre la primera para ver «Clientes domiciliarios» (1011). */
    if (tab === 'inicio') { await pg.evaluate(() => { Array.from(document.querySelectorAll('[onclick^="toggleSem("]')).slice(0, 3).forEach((e) => e.click()); }); await pg.waitForTimeout(800); }
    const r = await pg.evaluate(() => {
      const h = _vHoyAR(), k = eerrKpisMes(h.getMonth() + 1, h.getFullYear());
      const vis = (e) => e.checkVisibility ? e.checkVisibility() : !!e.offsetParent;
      const rot = [], vend = [];
      document.querySelectorAll('body *').forEach((e) => {
        if (e.children.length || !vis(e)) return;
        const t = e.textContent.replace(/\s+/g, ' ').trim();
        if (/^margen bruto$/i.test(t)) rot.push({ txt: (e.parentElement || e).textContent.replace(/\s+/g, ' ').trim() });
        if (/^margen de lo vendido$/i.test(t)) vend.push(1);
      });
      /* (1011) La tarjeta «Clientes domiciliarios» dice de cuándo es la copia de salud (se arma a los :07 de cada hora). */
      const cli = Array.from(document.querySelectorAll('.rt-cli > div:first-child')).filter(vis).map((e) => e.textContent.replace(/\s+/g, ' ').trim());
      return { libro: k ? Math.round(k.totMB) : null, rot, vend: vend.length, cli, ts: (window.D && D.saludTs) || null, nCli: document.querySelectorAll('.rt-cli').length, hCaja: ((document.getElementById('hCaja') || {}).innerHTML || '').length, semM: window.D && D.saludSemM ? Object.keys(D.saludSemM).slice(0, 3) : null };
    });
    MB.libro = r.libro; r.rot.forEach((x) => MB.rot.push({ tab, txt: x.txt })); if (tab === 'ventas') MB.vendido = r.vend;
    if (tab === 'inicio') {
      if (!r.cli.length) console.log('       (Inicio no muestra «Clientes domiciliarios» en esta vista · saludTs ' + r.ts + ' · rt-cli ' + r.nCli + ' · hCaja ' + r.hCaja + ' · semM ' + JSON.stringify(r.semM) + ')');
      else chk('Inicio › «' + r.cli[0] + '» dice de cuándo es la copia (saludTs ' + r.ts + ')', !!r.ts && /recién|hace|ayer|de las/i.test(r.cli[0]), r);
    }
  }
  console.log('       Margen bruto del libro (Resultados) del mes: $' + MB.libro + ' · rótulos «Margen bruto» a la vista: ' + MB.rot.length);
  chk('Ventas dice «Margen de lo vendido» (la pantalla pintó)', MB.vendido > 0, MB);
  if (MB.libro === null) console.log('       (el libro del mes no llegó: los rótulos no se pueden comparar)');
  /* El primer monto con $ y nada más: `pesos()` saca los espacios y «$99.242 29%↗ 4%» se leía $9.924.229 (MAL falso del 2/12, 23:20). */
  else MB.rot.forEach((x) => { const m1 = String(x.txt.replace(/^margen bruto/i, '')).match(/\$\s?(-?[\d.]+)/), v = m1 ? Math.round(Number(m1[1].replace(/\./g, ''))) : null;
    chk(x.tab + ' › «' + x.txt.slice(0, 60) + '» = el margen bruto de Resultados ($' + MB.libro + ')', v !== null && Math.abs(v - MB.libro) <= 1, x); });
  chk('sin errores de página', !errs.length, errs);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
