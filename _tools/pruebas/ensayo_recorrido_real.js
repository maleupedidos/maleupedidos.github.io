/* ENSAYO GENERAL DEL RECORRIDO CON LOS DATOS REALES (3/12/2026, Organizador: «no quiero que algo falle»).
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8173/app.html
       [NAV=webkit|chromium] [ANCHO=390] [LENTA=route|cdp|] [RELOJ=2026-12-04T07:00:00-03:00] [USUARIO=luqui]
       [DESPUES=<inicio del nombre del representante que «la retira después»>] [OUT=<dir de capturas>]
       node ensayo_recorrido_real.js
   LEE TODO DE LA BASE REAL (mi_viernes_pantalla, mv_recorrido_extra, catalogo_pantalla, ruta_entregas_pantalla, Compras) y
   NO ESCRIBE NADA: mv_tildar, mv_orden y mv_bolsa_espera se sirven acá, en memoria (como si la base las hubiera tomado), y
   toda otra escritura la corta la guarda de sbses_guarda.js (se anota lo que se habría mandado). Sin nombres de clientes en
   este archivo (el repo es público): todo sale de lo que trae la base.
   LENTA=route  (WebKit o Chromium) cada pedido a la base o a Apps Script demora 300 ms + tamaño a 50 KB/s.
   LENTA=cdp    (Chromium) Network.emulateNetworkConditions: 300 ms y 50 KB/s, después de abrir el ERP.
   Parada por parada: (1) lo que manda sacar de cada depósito existe en el stock de ese depósito; (2) proveedores: total y
   «Separá» contra sus OC; (3) cada bolsa = los pedidos Red de ese representante, «Le di la bolsa» y «la retira después»
   responden; (4) la entrega sin asignar es una parada del camino, con su monto, y Cobrar abre el cobro; (5) «Contá lo que hay»
   con el esperado = físico de Ustariz − lo de Ustariz de las bolsas sin dar, y «Recibí lo de stock» lleva a Compras ›
   Recibir de cada proveedor con las cantidades puestas; (6) con la red lenta, ninguna pantalla en blanco, un tilde que no se
   guarda lo dice y no se pierde; (7) sin PRUEBA, sin un número de pedido suelto, sin texto cortado, sin errores. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8173/app.html';
const NAV = process.env.NAV || 'webkit', ANCHO = Number(process.env.ANCHO || 390), LENTA = process.env.LENTA || '';
const RELOJ = process.env.RELOJ || '2026-12-04T07:00:00-03:00', USU = process.env.USUARIO || 'luqui', OUT = process.env.OUT || '';
const DESPUES = process.env.DESPUES || '';
let ok = 0, mal = 0; const hallazgos = [];
const chk = (n, c, d) => { c ? ok++ : mal++; if (!c) hallazgos.push(n); console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 900))); return !!c; };
const nota = (t) => console.log('         ' + t);
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const J = (r, x) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
const sfx = '_' + NAV + '_' + ANCHO + (LENTA ? '_' + LENTA : '');
/* Lo que la prueba intercepta no pasa por la red del navegador (CDP no lo frena): se demora a mano en los dos modos. */
const lento = async (bytes) => { if (LENTA) await T(300 + Math.round((bytes || 0) / 51.2)); };

(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES (estancias/scripts/migraciones/sesion_prueba.py crear)');
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const br = await pw[NAV].launch();
  const movil = ANCHO < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: NAV !== 'firefox', hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.clock.install({ time: new Date(RELOJ) });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
    window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,200));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,200));};
    try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU, ['mv_tildar', 'mv_orden', 'mv_bolsa_espera']));

  /* Lo que la base «tomó», en memoria. */
  const est = { tics: null, orden: {}, espera: [], esperas: [], ordenes: [], tildarFalla: 0, tildarDemora: 0, tildadas: 0, red: [] };
  /* La red: lo de la base y de Apps Script (la app abre de su copia: el HTML no se demora). */
  if (LENTA !== 'cdp') await ctx.route(/supabase\.co|script\.google(usercontent)?\.com/, async (r) => {
    const t0 = Date.now();
    let res; try { res = await r.fetch(); } catch (e) { return r.abort(); }
    const body = await res.body(); await lento(body.length);
    est.red.push({ u: r.request().url().replace(/^https:\/\/[^/]+/, '').slice(0, 60), ms: Date.now() - t0, kb: Math.round(body.length / 1024) });
    return r.fulfill({ response: res, body });
  });
  await ctx.route(/\/rest\/v1\/rpc\/mi_viernes_pantalla/, async (r) => {
    let d = {}; try { d = await (await r.fetch()).json(); } catch (e) {}
    if (est.tics === null) est.tics = Object.assign({}, d.tics || {});
    await lento(JSON.stringify(d).length);
    J(r, Object.assign({}, d, { tics: est.tics }));
  });
  await ctx.route(/\/rest\/v1\/rpc\/mv_recorrido_extra/, async (r) => {
    let d = {}; try { d = await (await r.fetch()).json(); } catch (e) {}
    if (!est.extra0) est.extra0 = JSON.parse(JSON.stringify(d));
    await lento(JSON.stringify(d).length);
    J(r, Object.assign({}, d, { orden: est.orden[d.dia] || d.orden || [], espera: (d.espera || []).concat(est.espera) }));
  });
  await ctx.route(/\/rest\/v1\/rpc\/mv_tildar/, async (r) => {
    let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    if (est.tildarDemora) await T(est.tildarDemora); await lento(200); (est.tlog = est.tlog || []).push((p.si ? '+' : '-') + (p.claves || []).join(',').slice(0, 80) + (est.fallaHasta && Date.now() < est.fallaHasta ? ' (sin señal)' : ''));
    if (est.fallaHasta && Date.now() < est.fallaHasta && (p.claves || []).some((k) => /^dep:/.test(k))) { return J(r, { ok: false, err: 'timeout de la prueba' }); }
    est.tics = est.tics || {}; (p.claves || []).forEach((k) => { if (p.si) est.tics[k] = 1; else delete est.tics[k]; }); est.tildadas++;
    J(r, { ok: true, tics: est.tics });
  });
  await ctx.route(/\/rest\/v1\/rpc\/mv_orden/, async (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    await lento(200); est.ordenes.push(p); est.orden[p.dia] = p.orden; J(r, { ok: true, orden: p.orden }); });
  await ctx.route(/\/rest\/v1\/rpc\/mv_bolsa_espera/, async (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    await lento(200); est.esperas.push(p);
    const i = est.espera.findIndex((e) => e.dia === p.dia && e.rep === p.rep), ahora = new Date().toISOString();
    if (p.accion === 'deshacer') { if (i >= 0) est.espera.splice(i, 1); }
    else if (p.accion === 'despues') { if (i < 0) est.espera.push({ dia: p.dia, rep: p.rep, claves: p.claves, estado: 'despues', despuesPor: USU, despuesNom: 'Lucas Moresco', despuesAt: ahora }); }
    else if (p.accion === 'aparte') { const e = i >= 0 ? est.espera[i] : (est.espera.push({ dia: p.dia, rep: p.rep, claves: p.claves }), est.espera[est.espera.length - 1]);
      Object.assign(e, { estado: 'aparte', apartePor: USU, aparteNom: 'Lucas Moresco', aparteAt: e.aparteAt || ahora }); }
    J(r, { ok: true, espera: est.espera }); });

  /* APP=<html>: otro app.html (comparar contra lo publicado: la prueba tiene que agarrar el bug en la versión vieja). */
  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage(); pg.__movil = movil;
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
  if (LENTA === 'cdp') {
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 50 * 1024, uploadThroughput: 25 * 1024 });
    nota('red lenta por CDP: 300 ms y 50 KB/s');
  }
  await T(2500);
  /* El vigía de pantalla en blanco: cada 200 ms, si la tab del recorrido está a la vista y #mvBody no tiene texto. */
  await pg.evaluate(() => { window.__blanco = { n: 0, max: 0, run: 0, muestras: 0 };
    setInterval(() => { const b = document.getElementById('mvBody'), v = document.getElementById('viernesView');
      if (!v || !v.getClientRects().length) return; window.__blanco.muestras++;
      const vacio = !b || !b.innerText.trim(); if (vacio) { window.__blanco.n++; window.__blanco.run++; window.__blanco.max = Math.max(window.__blanco.max, window.__blanco.run); } else window.__blanco.run = 0; }, 200); });
  await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_/.test(k)) localStorage.removeItem(k); }); localStorage.setItem('mv_siempre', '1'); go('ruta'); });
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('viernesView'), null, { timeout: 120000 }).catch(() => {});
  await T(1000);
  const t0 = Date.now();
  await pg.evaluate(() => switchTab('viernes'));
  const primer = await pg.waitForFunction(() => { const b = document.getElementById('mvBody'); return b && b.innerText.trim() ? b.innerText.trim().slice(0, 80) : null; }, null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
  const tPrimer = Date.now() - t0;
  const armo = await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.extraOk, null, { timeout: 120000 }).then(() => true).catch(() => false);
  const tArmo = Date.now() - t0;
  chk('6: al abrir, algo a la vista a los ' + tPrimer + ' ms («' + String(primer).replace(/\s+/g, ' ').slice(0, 50) + '»), recorrido armado a los ' + tArmo + ' ms', !!primer && armo, { primer, armo });
  if (!armo) { console.log(await pg.evaluate(() => (document.getElementById('mvBody') || {}).innerText)); await br.close(); process.exit(1); }
  /* Que RUTA tenga las tarjetas (cobro y entregado de la parada de entrega). */
  await pg.waitForFunction(() => typeof findByKey === 'function' && (_mv.d.pedidos || []).filter((p) => !p.red).every((p) => !_mvLleva(_mv.d, p) || !!findByKey(p.h + '|R' + p.r)), null, { timeout: 60000 }).catch(() => nota('RUTA no trajo todas las tarjetas de las entregas'));

  const D = await pg.evaluate(() => JSON.parse(JSON.stringify({ d: _mv.d, cat: _mv.cat })));
  const ps0 = await pg.evaluate(() => _mvPasos(_mv.d).map((p) => ({ id: p.id, tipo: p.tipo, t: p.t, s: p.s, dia: p.dia, rep: p.rep, prov: p.prov, dep: p.dep,
    filas: (p.filas || []).map((f) => ({ id: f.id, a: f.a, nom: f.nom, q: f.q, para: f.para, kg: f.kg, de: f.de, stock: f.stock, rec: f.rec })), peds: (p.peds || []).map((x) => x.k), total: p.total, pendB: p.pendB })));
  console.log('\n=== Ensayo real · ' + NAV + ' ' + ANCHO + 'px' + (LENTA ? ' · red lenta (' + LENTA + ')' : '') + ' · reloj ' + RELOJ + ' · base: día ' + D.d.dia + ', hoy ' + D.d.hoy + ' ===');
  console.log('         Paradas: ' + ps0.map((p) => p.tipo + ':' + (p.dep || p.prov || p.rep || p.t)).join(' → '));

  /* ---------- 7. lo que se ve en una parada ---------- */
  const revisarTexto = async (donde) => {
    const r = await pg.evaluate(() => {
      const b = document.getElementById('mvBody'), txt = b ? b.innerText : '';
      const prueba = /PRUEBA|Robot de pruebas/i.test(txt);
      /* un número de pedido «suelto»: #NNNN sin el nombre del cliente en el mismo renglón */
      const sueltos = [];
      [].forEach.call(b ? b.querySelectorAll('*') : [], (e) => { if (e.children.length || !e.getClientRects().length || e.closest('.mv-todos')) return; const t = (e.textContent || '').trim(); if (/#\s?\d{3,5}/.test(t)) {
        const li = e.closest('li, .mv-donde, .mv-sub, .mv-aviso') || e.parentElement || e; const tl = (li.innerText || '').trim();
        if (!/[A-Za-zÁÉÍÓÚáéíóúñÑ]{3,}\s+[A-Za-zÁÉÍÓÚáéíóúñÑ]{3,}/.test(tl.replace(/#\s?\d+/g, '').replace(/\b(Red|Home|Clubes|Pilar|Catering|B2B)\b/g, ''))) sueltos.push(tl.slice(0, 80)); } });
      /* texto cortado: más ancho que su caja con overflow que lo esconde, o que se sale de la pantalla */
      const cortados = [];
      [].forEach.call(b ? b.querySelectorAll('*') : [], (e) => { if (!e.getClientRects().length) return; const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) cortados.push(e.tagName + '.' + e.className + ' «' + (e.textContent || '').trim().slice(0, 40) + '»');
        else if (r.right > innerWidth + 1 && r.width > 0 && (e.textContent || '').trim() && !e.closest('.mv-todos')) cortados.push('fuera de la pantalla ' + e.tagName + '.' + e.className + ' «' + (e.textContent || '').trim().slice(0, 40) + '» right ' + Math.round(r.right)); });
      return { prueba, sueltos: sueltos.slice(0, 5), cortados: cortados.slice(0, 5), titulo: (document.querySelector('.mv-donde h2') || {}).textContent };
    });
    if (r.prueba) chk('7: ' + donde + ': sin PRUEBA', false, r.titulo);
    if (r.sueltos.length) chk('7: ' + donde + ': ningún número de pedido sin el cliente', false, r.sueltos);
    if (r.cortados.length) chk('7: ' + donde + ': ningún texto cortado', false, r.cortados);
    return r;
  };
  const foto = async (n) => { if (!OUT) return; await pg.screenshot({ path: path.join(OUT, n + sfx + '.png'), fullPage: false }); };
  const fotoLarga = async (n) => { if (!OUT) return; await pg.screenshot({ path: path.join(OUT, n + sfx + '.png'), fullPage: true }); };
  async function tocar(sel, i, n) {
    const loc = pg.locator(sel).nth(i || 0);
    if (!(await loc.count())) return { ok: false, motivo: 'no está ' + sel };
    await pg.evaluate(([s, i]) => { const el = document.querySelectorAll(s)[i]; if (el) el.scrollIntoView({ block: 'center' }); }, [sel, i || 0]);
    await T(200);
    const b = await loc.boundingBox(); if (!b) return { ok: false, motivo: 'sin caja ' + sel };
    const x = b.x + b.width / 2, y = b.y + Math.min(b.height / 2, 30);
    const tapa = await pg.evaluate(([s, i, x, y]) => { const el = document.querySelectorAll(s)[i]; const top = document.elementFromPoint(x, y); return el && top && (el === top || el.contains(top)) ? '' : (top ? (top.className || top.tagName) : 'nada'); }, [sel, i || 0, x, y]);
    if (tapa && (n || 0) < 3) { await T(400); return tocar(sel, i, (n || 0) + 1); }
    if (tapa) return { ok: false, motivo: 'tapado por ' + String(tapa).slice(0, 60) };
    if (movil) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
    await T(350);
    return { ok: true };
  }
  const irA = (id) => pg.evaluate((id) => { const ps = _mvPasos(_mv.d); const j = ps.findIndex((p) => p.id === id); mvIr(j); return j; }, id);
  const accion = () => pg.evaluate(() => { const a = document.querySelector('.mv-pie .mv-accion'); return a ? { t: a.textContent.trim(), dis: a.disabled } : null; });

  /* ---------- 1. Depósitos: cada cosa que manda sacar existe en ese depósito ---------- */
  const catA = {}; Object.keys(D.cat.productos || {}).forEach((pv) => (D.cat.productos[pv] || []).forEach((x) => { catA[x.a] = x; }));
  const stkSin = D.d.stkSinProv || {};
  const pdDe = (a, dep) => { const x = catA[a] || stkSin[a]; return x ? Number((x.pd || {})[dep]) || 0 : null; };
  for (const P of ps0.filter((p) => p.tipo === 'dep')) {
    const sum = {}; P.filas.forEach((f) => { if (!f.kg) sum[f.a] = (sum[f.a] || 0) + f.q; });
    const corto = Object.keys(sum).filter((a) => pdDe(a, P.dep) === null || pdDe(a, P.dep) < sum[a] - 1e-9).map((a) => a + ': saca ' + sum[a] + ', hay ' + pdDe(a, P.dep));
    chk('1: ' + P.t + ': ' + Object.keys(sum).length + ' productos (' + P.filas.length + ' renglones), todo existe en el stock de ese depósito', !corto.length, corto);
    nota(P.t + ': ' + Object.keys(sum).map((a) => a + ' ' + sum[a] + '/' + pdDe(a, P.dep)).join(' · '));
    await irA(P.id); await T(400); await revisarTexto(P.t); await foto('dep_' + P.dep);
  }

  /* ---------- 2. Proveedores ---------- */
  for (const P of ps0.filter((p) => p.tipo === 'prov')) {
    const v = (D.d.provs || []).find((x) => x.prov === P.prov) || { lineas: [] };
    const sumL = v.lineas.reduce((s, l) => s + (Number(l.total) || 0), 0);
    await irA(P.id); await T(500);
    const tx = await pg.evaluate(() => document.getElementById('mvBody').innerText);
    const monto = String(v.total).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    chk('2: ' + P.prov + ': ' + v.lineas.length + ' OC, «Pagás al retirar» $' + monto + ' = suma de sus OC ($' + String(sumL).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ')', tx.indexOf(monto) >= 0 && Math.abs(sumL - v.total) < 1, { tx: tx.slice(0, 300), sumL, total: v.total });
    /* cada producto: lo que dice la pantalla = la suma de sus OC; lo separado para cada bolsa = lo que esa bolsa trae de este proveedor */
    const porA = {}; v.lineas.forEach((l) => { porA[l.a] = (porA[l.a] || 0) + Number(l.q); });
    const difs = P.filas.filter((f) => Math.abs(f.q - (porA[f.a] || 0)) > 1e-9).map((f) => f.a + ' pantalla ' + f.q + ' OC ' + porA[f.a]);
    chk('2: ' + P.prov + ': cada producto con la cantidad de sus OC (' + P.filas.length + ' productos)', !difs.length && P.filas.length === Object.keys(porA).length, difs);
    const sepPant = {}; P.filas.forEach((f) => Object.keys(f.para || {}).forEach((lb) => { sepPant[lb + '|' + f.a] = f.para[lb]; }));
    const sepBolsa = {}; ps0.filter((b) => b.tipo === 'bolsa').forEach((b) => b.filas.forEach((f) => { const q = (f.de || {})[P.prov]; if (q) sepBolsa[b.rep + '|' + f.a] = q; }));
    const ks = Array.from(new Set(Object.keys(sepPant).concat(Object.keys(sepBolsa))));
    const dSep = ks.filter((k) => Math.abs((sepPant[k] || 0) - (sepBolsa[k] || 0)) > 1e-9).map((k) => k + ' separá ' + (sepPant[k] || 0) + ' bolsa ' + (sepBolsa[k] || 0));
    chk('2: ' + P.prov + ': lo que manda separar para cada bolsa = lo que esa bolsa trae de ' + P.prov + ' (' + (ks.join(', ') || 'nada para las bolsas') + ')', !dSep.length, dSep);
    nota(P.prov + ': ' + P.filas.map((f) => f.a + ' ' + f.q + (Object.keys(f.para || {}).length ? ' (separá ' + JSON.stringify(f.para) + ')' : '')).join(' · '));
    await revisarTexto(P.t); await fotoLarga('prov_' + P.prov.replace(/\W+/g, '_'));
  }

  /* ---------- 3. Bolsas: los pedidos Red de cada representante, nada de más ---------- */
  const red = (D.d.pedidos || []).filter((p) => p.red);
  for (const P of ps0.filter((p) => p.tipo === 'bolsa')) {
    const esperados = red.filter((p) => p.quien === P.rep).map((p) => p.k).sort();
    chk('3: ' + P.t + ': ' + P.peds.length + ' pedidos, todos los Red de ' + P.rep + ' del día y nada de más', JSON.stringify(P.peds.slice().sort()) === JSON.stringify(esperados), { bolsa: P.peds, red: esperados });
    const sum = {}; red.filter((p) => p.quien === P.rep).forEach((p) => (p.items || []).forEach((it) => { sum[it.a] = (sum[it.a] || 0) + Number(it.q); }));
    const bol = {}; P.filas.forEach((f) => { bol[f.a] = f.q; });
    const dif = Array.from(new Set(Object.keys(sum).concat(Object.keys(bol)))).filter((a) => Math.abs((sum[a] || 0) - (bol[a] || 0)) > 1e-9);
    chk('3: ' + P.t + ': cada producto de la bolsa = la suma de sus pedidos', !dif.length, dif);
  }

  const iDe = (id) => ps0.findIndex((p) => p.id === id);
  const ents = ps0.filter((p) => p.tipo === 'entrega');
  const bolsas = ps0.filter((p) => p.tipo === 'bolsa');
  /* ---------- 5a. «Contá lo que hay» ANTES de dar ninguna bolsa: esperado = físico Ustariz − lo de Ustariz de las bolsas ---------- */
  const espCont = async (cuando) => {
    await irA('llegar:contar'); await T(800);
    await pg.waitForFunction(() => _mv.cat && !/Buscando/.test(document.querySelector('.mv-paso').innerText), null, { timeout: 60000 }).catch(() => {});
    const C = await pg.evaluate(() => { const P = _mvPasos(_mv.d).find((p) => p.tipo === 'contar'); const F = _mvCntFilas(_mv.d, P);
      const ins = {}; [].forEach.call(document.querySelectorAll('.mv-paso .mv-num input[data-k="c"]'), (i) => { ins[i.getAttribute('data-a')] = i.value; });
      const dada = {}, ent = {}; (_mv.d.pedidos || []).forEach((p) => { dada[p.k] = !!p.dada; ent[p.k] = _mvEntregado(p); });
      return { F, ins, pendB: P.pendB, dada, ent, acc: (document.querySelector('.mv-pie .mv-accion') || {}).textContent, txt: document.querySelector('.mv-paso').innerText.slice(0, 900) }; });
    /* lo que está en el auto: las bolsas sin dar y las entregas del camino sin hacer (lo de Ustariz de cada una) */
    const pendMio = {}; const suma = (p) => (p.items || []).forEach((it) => { const q = Number((it.deps || {}).ustariz) || 0; if (!it.pieza && q > 0) pendMio[it.a] = (pendMio[it.a] || 0) + q; });
    red.forEach((p) => { if (!C.dada[p.k]) suma(p); });
    (D.d.pedidos || []).filter((p) => !p.red && ents.some((E) => E.id === 'ent:' + p.k) && !C.ent[p.k]).forEach(suma);
    const malEsp = C.F.filter((f) => { const fU = pdDe(f.a, 'ustariz'); const e = fU == null ? null : Math.max(0, fU - (pendMio[f.a] || 0)); return e !== f.esp; }).map((f) => f.a + ' pantalla ' + f.esp + ' cuenta ' + (pdDe(f.a, 'ustariz') - (pendMio[f.a] || 0)));
    chk('5: «Contá lo que hay» (' + cuando + '): ' + C.F.length + ' productos, cada esperado = físico de Ustariz − lo de Ustariz que va en el auto (bolsas sin dar y entregas sin hacer)', !malEsp.length && C.F.length > 0, malEsp);
    /* (10/12/2026) Desde el 4/12 se cuenta en «Contá y recibí» (el overlay de cyrAbrir: «Cierra» / «o hay N»), no en
       casillas del paso. Se abre, cada renglón dice «Esperás N», y se cierra sin guardar. */
    const O = await pg.evaluate(async () => {
      mvCyrAbrir();
      for (let k = 0; k < 120; k++) { const f = document.querySelectorAll('#cyrOv .cyr-f'); if (f.length) break; await new Promise((r) => setTimeout(r, 250)); }
      const fs = [].map.call(document.querySelectorAll('#cyrOv .cyr-f'), (x) => ({ n: (x.querySelector('.cyr-fn b') || {}).textContent, e: (x.querySelector('.cyr-fe b') || {}).textContent }));
      const f1 = (window._CYR && window._CYR.f1 || []).length;   /* lo que no se movio desde el ultimo conteo va plegado en «Saltear»: cuenta igual */
      try { cyrCerrar(); } catch (e) {}
      return { fs: fs, f1: f1 };
    });
    chk('5: «Contá y recibí» (' + cuando + ') trae los ' + C.F.length + ' productos del paso (' + O.f1 + '; ' + O.fs.length + ' abiertos, el resto sin moverse desde el conteo) y cada renglón dice cuánto esperás', O.f1 >= C.F.length && O.fs.length > 0 && O.fs.every((x) => x.n && x.e != null), O.fs.slice(0, 6));
    nota('esperados: ' + C.F.map((f) => f.a + '=' + f.esp + (f.pb ? ' (−' + f.pb + ' en el auto)' : '')).join(' '));
    C.txtPaso = C.txt;
    return C;
  };
  const C0 = await espCont('al abrir');
  await revisarTexto('Contá lo que hay'); await fotoLarga('contar_al_abrir');
  /* Lo de las entregas del camino que todavía no se entregó también está en el auto. */
  const entPend = (D.d.pedidos || []).filter((p) => !p.red && !p.ent && ents.some((E) => E.id === 'ent:' + p.k));
  const entU = {}; entPend.forEach((p) => (p.items || []).forEach((it) => { const q = Number((it.deps || {}).ustariz) || 0; if (!it.pieza && q > 0) entU[it.a] = (entU[it.a] || 0) + q; }));
  if (Object.keys(entU).length) {
    nota('lo de Ustariz de las entregas del camino (en el auto hasta entregarlas): ' + JSON.stringify(entU) + ' — esperado de esos al abrir: ' + C0.F.filter((f) => entU[f.a]).map((f) => f.a + '=' + f.esp).join(' '));
    chk('5: «Contá» al abrir dice que lo de ' + entPend.map((p) => p.c.split(' ')[0]).join(' y ') + ' (entrega sin hacer) va en el auto y no se cuenta, con el nombre del cliente',
      entPend.every((p) => C0.txtPaso.indexOf('Lo de ' + p.c) >= 0) && /todavía no se entregó: está en el auto, no lo cuentes/.test(C0.txtPaso), C0.txtPaso.slice(0, 600));
  }

  /* ---------- 4. Las entregas del camino ---------- */
  for (const E of ents) {
    const ped = (D.d.pedidos || []).find((p) => 'ent:' + p.k === E.id);
    const iE = iDe(E.id), entre = bolsas.some((b) => iDe(b.id) < iE) && bolsas.some((b) => iDe(b.id) > iE);
    chk('4: «' + E.t + '» es una parada del camino, entre dos bolsas (' + ps0.filter((p) => ['bolsa', 'entrega'].includes(p.tipo)).map((p) => p.t).join(' → ') + ')', entre && iE < iDe('llegar:contar'));
    await irA(E.id); await T(600);
    const tx = await pg.evaluate(() => document.getElementById('mvBody').innerText);
    const e = await pg.evaluate((k) => { const p = (_mv.d.pedidos || []).find((x) => x.k === k); const e = _mvRutE(p); return e ? { $: e.$, c: e.c, ep: e.ep } : null; }, ped.k);
    const monto = e ? String(e.$).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '?';
    chk('4: la parada dice «Falta cobrar · $' + monto + '» (el monto de su tarjeta de RUTA) y lo que lleva', !!e && tx.indexOf('Falta cobrar') >= 0 && tx.indexOf(monto) >= 0 && (ped.items || []).every((it) => tx.indexOf(it.nom.replace(/Jamon/g, 'Jamón')) >= 0 || tx.indexOf(it.nom) >= 0), { e, tx: tx.slice(0, 500) });
    /* (3/12) El horario: el mismo texto y origen que la tarjeta de RUTA. Lo esperado sale de los campos crudos del pedido
       (la franja elegida a mano en el aparte: fm/fmt; si no, el horario del cliente hc) y además se cruza con la zona que
       pinta la tarjeta. Si el pedido no tiene ninguno, la parada no muestra horario. */
    const hor = await pg.evaluate((k) => {
      const p = (_mv.d.pedidos || []).find((x) => x.k === k), e = _mvRutE(p); if (!e) return null;
      const sacar = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      let card = ''; try { const c = _rutFranjaChip(e); card = sacar(_rutAparteTag(e) + (c ? c + ' ' + _rtcZonaLbl0(e) : _rtcZonaLbl(e))); } catch (x) { card = 'ERR ' + x.message; }
      const b = document.querySelector('#mvBody .mv-ent-dst b');
      return { fm: e.fm || '', fmt: e.fmt || '', fq: e.fq || '', hc: e.hc || '', card, parada: b ? b.textContent.trim() : '' };
    }, ped.k);
    if (hor) {
      const esp = hor.fm === 'otra' ? (hor.fmt.trim() || 'Otra hora') : hor.fm === 'mediodia' ? 'Mediodía' : hor.fm === 'tarde' ? 'Tarde'
        : (!hor.fm && !hor.fq && hor.hc && !/coordinar|takeaway/i.test(hor.hc)) ? hor.hc.trim() : null;
      const ok = esp != null ? hor.parada.indexOf(esp) === 0 && hor.card.indexOf(esp) >= 0
        : (hor.parada ? hor.card.indexOf(hor.parada) >= 0 : true);
      chk('4: la parada muestra el horario de ' + ped.c.split(' ')[0] + ' igual que su tarjeta de RUTA («' + (hor.parada || 'sin horario') + '»; tarjeta: «' + hor.card + '»)', ok, hor);
    } else nota('sin tarjeta de RUTA para ' + ped.c + ': no se pudo mirar el horario');
    await revisarTexto(E.t); await foto('entrega');
    const rc = await tocar('.mv-paso button', await pg.evaluate(() => [].findIndex.call(document.querySelectorAll('.mv-paso button'), (b) => b.textContent.trim() === 'Cobrar')));
    await T(1200);
    const cobro = await pg.evaluate(() => { const v = [].filter.call(document.querySelectorAll('#pg-ruta *'), (e) => e.getClientRects().length && /modal|overlay/i.test(e.className || '') && getComputedStyle(e).display !== 'none' && /Cobr/.test(e.textContent || '')); return v.length ? v[0].textContent.replace(/\s+/g, ' ').slice(0, 220) : ''; });
    chk('4: «Cobrar» abre el cobro de RUTA de ' + ped.c.split(' ')[0] + ' con su monto', rc.ok && !!cobro && cobro.indexOf(ped.c.split(' ')[0]) >= 0 && cobro.indexOf(monto) >= 0, { rc, cobro });
    if (cobro) await foto('entrega_cobro');
    await pg.evaluate(() => { try { if (typeof cerrarCobroRuta === 'function') cerrarCobroRuta(); } catch (e) {} [].forEach.call(document.querySelectorAll('#pg-ruta .modal-overlay.show, #pg-ruta .show'), (e) => e.classList.remove('show')); }); await T(400);
    /* «Entregado»: pregunta; se confirma (la escritura la corta la guarda) y la parada queda tildada. */
    const antesB = await pg.evaluate(() => (window.__bloqueados || []).length);
    const re = await tocar('.mv-pie .mv-accion'); await T(900);
    const conf = await pg.evaluate(() => { const b = [].filter.call(document.querySelectorAll('button'), (x) => x.getClientRects().length && /^Sí, entregado/.test(x.textContent.trim()))[0]; return b ? b.textContent.trim() : ''; });
    chk('4: «Entregado» responde (' + (conf || 'sin pregunta') + ')', re.ok && !!conf, re);
    if (conf) { await pg.locator('button', { hasText: 'Sí, entregado' }).first().click(); await T(1500); }
    const listo = await pg.evaluate((id) => { const P = _mvPasos(_mv.d).find((p) => p.id === id); return _mvPasoListo(P, _mvTics(_mv.d.dia)); }, E.id);
    chk('4: entregado, la parada queda hecha y el recorrido sigue', listo && /Siguiente parada|Volver/.test((await accion() || {}).t || ''), await accion());
    nota('lo que se habría escrito: ' + JSON.stringify(await pg.evaluate((a) => ({ cola: (window.syncQueue || []).map((x) => x.action), cortado: (window.__bloqueados || []).slice(a) }), antesB)).slice(0, 300));
  }

  /* ---------- El recorrido entero, con el dedo ---------- */
  await pg.evaluate(() => mvIr(0)); await T(300);
  const n = ps0.length;
  /* 6: el primer tilde con la red cortada: dice que no se guardó y no se pierde. */
  await pg.waitForFunction(() => !JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]').length, null, { timeout: 30000 }).catch(() => nota('quedaban tildes sin subir antes del recorrido'));
  est.fallaHasta = 0;
  let primerTilde = true;
  for (let i = 0; i < n; i++) {
    const P = await pg.evaluate((i) => { const ps = _mvPasos(_mv.d); mvIr(i); const P = ps[i]; return { i, id: P.id, tipo: P.tipo, t: P.t, rep: P.rep, dada: !!P.dada, esp: !!P.esp }; }, i);
    await T(500);
    if (P.tipo === 'dep' || P.tipo === 'prov') {
      const filas = await pg.locator('.mv-paso li.mv-f[role="checkbox"]').count();
      for (let j = 0; j < filas; j++) {
        if ((await pg.locator('.mv-paso li.mv-f[role="checkbox"]').nth(j).getAttribute('aria-checked')) === 'true') continue;
        if (primerTilde) est.fallaHasta = Date.now() + 9000;
        const r = await tocar('.mv-paso li.mv-f[role="checkbox"]', j);
        if (!r.ok) { chk(P.t + ': renglón ' + (j + 1) + ' se toca', false, r); continue; }
        if (primerTilde) {
          primerTilde = false; await T(3000);
          const s = await pg.evaluate(() => ({ marcado: document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length, aviso: (document.querySelector('.mv-cola') || {}).textContent || '', cola: (JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]')).length }));
          chk('6: un tilde que la base no tomó: queda marcado, en el teléfono, y lo dice («' + String(s.aviso).slice(0, 70) + '»)', s.marcado >= 1 && s.cola >= 1 && /No pude guardar|Sin señal/.test(s.aviso), Object.assign(s, { tlog: est.tlog }));
          await foto('tilde_sin_guardar');
          await pg.evaluate(() => { try { mvPedir(true); } catch (e) {} }); await T(2500);
          const s2 = await pg.evaluate(() => document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length);
          chk('6: después de volver a pedir el recorrido, el tilde sigue (no se perdió lo tocado)', s2 >= 1, s2);
          await T(Math.max(0, est.fallaHasta - Date.now()) + 300); await pg.evaluate(() => { try { _mvTicSubir(); } catch (e) {} }); await T(2500);
          const s3 = await pg.evaluate(() => ({ cola: JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]').length, aviso: (document.querySelector('.mv-cola') || {}).textContent || '' }));
          chk('6: cuando vuelve la señal, el tilde sube y el aviso se va', s3.cola === 0 && !s3.aviso, s3);
        }
      }
      const t = await pg.evaluate(() => [].map.call(document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]'), (x) => x.getAttribute('aria-checked')));
      chk(P.t + ': los ' + t.length + ' renglones quedaron tildados', t.every((x) => x === 'true'), t);
    }
    if (P.tipo === 'bolsa' && !P.dada) {
      if (DESPUES && P.rep.indexOf(DESPUES) === 0) {
        const b = await pg.locator('.mv-paso button.mv-despues').count();
        const r = await tocar('.mv-paso button.mv-despues'); await T(1500);
        const ultima = est.esperas[est.esperas.length - 1] || {};
        const mios = red.filter((p) => p.quien === P.rep).map((p) => p.k).sort();
        chk('3: «' + P.rep.split(' ')[0] + ' la retira después» responde y se guarda con sus ' + mios.length + ' pedidos', b === 1 && r.ok && ultima.accion === 'despues' && JSON.stringify((ultima.claves || []).slice().sort()) === JSON.stringify(mios), { b, r, ultima, mios });
        chk('3: el recorrido sigue («' + ((await accion()) || {}).t + '»)', /Siguiente parada|Volver/.test(((await accion()) || {}).t || ''));
        await foto('bolsa_retira_despues');
      } else {
        const a = await accion();
        chk('3: ' + P.t + ': «' + (a && a.t) + '» se puede tocar (todo lo que lleva está tildado)', !!a && !a.dis && /^Le di la bolsa/.test(a.t), a);
        await foto('bolsa_' + P.rep.split(' ')[0]);
        const antes = await pg.evaluate(() => ({ q: (window.syncQueue || []).length, b: (window.__bloqueados || []).length }));
        const r = await tocar('.mv-pie .mv-dar'); await T(1800);
        const nVa = await pg.evaluate(() => { const o = document.getElementById('confirmOverlay'); return o && !o.classList.contains('hidden') && o.getClientRects().length ? [].filter.call(o.querySelectorAll('.rcb-b'), (b) => b.textContent.trim() === 'Va').length : 0; });
        if (nVa) { for (let k = 0; k < nVa; k++) { const idx = await pg.evaluate(() => [].findIndex.call(document.querySelectorAll('#confirmOverlay .rcb-b'), (b) => b.textContent.trim() === 'Va' && !b.classList.contains('on'))); if (idx < 0) break; await tocar('#confirmOverlay .rcb-b', idx); } await tocar('#confirmOverlay .btn-si'); await T(1200); }
        const des = await pg.evaluate((a) => ({ q: (window.syncQueue || []).slice(a.q).map((x) => ({ action: x.action, rows: x.rows, vendedor: x.vendedor })), b: (window.__bloqueados || []).slice(a.b), al: (window.__confirms || []).filter((m) => /^ALERT/.test(m)),
          toast: (document.getElementById('rutToast') || {}).textContent || '' }), antes);
        const env = des.q.filter((x) => x.action === 'marcarEntregadoAVendedor');
        const filas = String((env[0] && env[0].rows) || '').split(',').map((x) => Math.abs(Number(x))).sort();
        const mios = red.filter((p) => p.quien === P.rep).map((p) => Math.abs(Number(p.r))).sort();
        chk('3: «Le di la bolsa a ' + P.rep.split(' ')[0] + '» responde: manda sus ' + mios.length + ' pedidos (marcarEntregadoAVendedor) y el cartel lo dice («' + des.toast.slice(0, 50) + '»)', r.ok && env.length === 1 && JSON.stringify(filas) === JSON.stringify(mios) && !des.al.some((m) => /Faltan/.test(m)), { r, des, mios });
        nota('cortado por la guarda: ' + JSON.stringify(des.b).slice(0, 250));
        await foto('bolsa_' + P.rep.split(' ')[0] + '_dada');
      }
    }
    if (P.tipo === 'aparte') {
      const r = await tocar('.mv-pie .mv-accion'); await T(1500);
      const e = est.espera.find((x) => x.rep === P.rep) || {};
      chk('3: al llegar, «Dejé la bolsa aparte» de ' + P.rep.split(' ')[0] + ' se guarda (aparte, quién y cuándo)', r.ok && e.estado === 'aparte' && !!e.aparteAt, e);
      await foto('llegada_aparte');
    }
    await revisarTexto('parada ' + (i + 1) + ' «' + P.t + '»');
  }
  const bl = await pg.evaluate(() => window.__blanco);
  chk('6: en todo el recorrido, ninguna pantalla en blanco (' + bl.muestras + ' muestras cada 200 ms; la más larga en blanco: ' + bl.max * 200 + ' ms)', bl.max * 200 < 1000, bl);

  /* ---------- 5b. «Contá lo que hay» después de dar las bolsas ---------- */
  await espCont('al llegar');
  await fotoLarga('contar_al_llegar');

  /* ---------- 5c. «Recibí lo de stock» → Compras › Recibir de cada proveedor, con las cantidades puestas ---------- */
  if (await pg.evaluate(() => _mvPasos(_mv.d).some((p) => p.tipo === 'fin'))) {
  await irA('fin'); await T(800);
  await fotoLarga('recibi_lo_de_stock');
  const provsFin = await pg.evaluate(() => { const P = _mvPasos(_mv.d).find((p) => p.tipo === 'fin'); return P.provs.filter((v) => !v.rec && !v.soloPend).map((v) => ({ prov: v.prov, filas: v.filas.map((f) => ({ a: f.a, llega: f.llega, deja: f.deja, n: f.n })) })); });
  const nBot = await pg.locator('.mv-paso button', { hasText: 'Recibir de' }).count();
  chk('5: «Recibí lo de stock»: un «Recibir de …» por proveedor (' + nBot + ' de ' + provsFin.length + ')', nBot === provsFin.length, provsFin.map((v) => v.prov));
  for (const v of provsFin) {
    const idx = await pg.evaluate((p) => [].findIndex.call(document.querySelectorAll('.mv-paso button.mv-full'), (b) => b.textContent.trim() === 'Recibir de ' + p), v.prov);
    const r = await tocar('.mv-paso button.mv-full', idx);
    const hoja = await pg.waitForFunction((prov) => {
      const raiz = document.querySelector('#pg-abast'); if (!raiz || !raiz.getClientRects().length) return null;
      /* la casilla «Llega» de cada renglón (`hjL_<producto>`) */
      const ins = [].filter.call(raiz.querySelectorAll('input.hj-in[id^="hjL_"]'), (i) => i.getClientRects().length);
      const txt = raiz.innerText; if (txt.indexOf(prov) < 0 || !ins.length) return null;
      return { ins: ins.map((i) => ({ a: i.id.replace(/^hjL_/, ''), v: Number(String(i.value).replace(',', '.')), h: Number(String((document.getElementById('hjH_' + i.id.slice(4)) || {}).value || '').replace(',', '.')), u: Number(String((document.getElementById('hjU_' + i.id.slice(4)) || {}).value || '').replace(',', '.')) })), cab: txt.replace(/\s+/g, ' ').slice(0, 200) };
    }, v.prov, { timeout: 90000 }).then((h) => h.jsonValue()).catch(() => null);
    if (!chk('5: «Recibir de ' + v.prov + '» lleva a Compras › Recibir de ' + v.prov, r.ok && !!hoja, { r, hoja })) { await pg.evaluate(() => { go('ruta'); switchTab('viernes'); }); await T(1500); continue; }
    /* lo que trae puesto «Llega» en cada renglón = lo que llega de sus OC, producto por producto */
    const llega = {}; v.filas.forEach((f) => { llega[f.a] = f.llega; });
    const puesto = {}; hoja.ins.forEach((x) => { puesto[x.a] = x.v; });
    const difR = Array.from(new Set(Object.keys(llega).concat(Object.keys(puesto)))).filter((a) => Math.abs((llega[a] || 0) - (puesto[a] || 0)) > 1e-9).map((a) => a + ' llega ' + llega[a] + ' puesto ' + puesto[a]);
    chk('5: Recibir de ' + v.prov + ': ' + hoja.ins.length + ' renglones, «Llega» viene puesto con lo de sus OC en cada uno', !difR.length, difR);
    nota('Recibir de ' + v.prov + ' (Había + Llega → queda en Ustariz): ' + hoja.ins.map((x) => x.a + ' ' + x.h + '+' + x.v + '→' + x.u).join(' · '));
    await fotoLarga('recibir_' + v.prov.replace(/\W+/g, '_'));
    await pg.evaluate(() => { go('ruta'); switchTab('viernes'); }); await T(1800);
    await irA('fin'); await T(800);
  }
  } else nota('5c: sin paso «fin» desde el 4/12: lo que llega de los proveedores se recibe dentro de «Contá y recibí»');

  /* ---------- «¿Qué te llevás?» ---------- */
  await irA('llegar:casa'); await T(800);
  await pg.waitForFunction(() => _mv.cat && !/Buscando/.test(document.querySelector('.mv-paso').innerText), null, { timeout: 60000 }).catch(() => {});
  const casa = await pg.evaluate(() => ({ acc: (document.querySelector('.mv-pie .mv-accion') || {}).textContent, txt: document.querySelector('.mv-paso').innerText.replace(/\s+/g, ' ').slice(0, 300) }));
  chk('«¿Qué te llevás a tu casa?» arma su acción (' + casa.acc + ')', /^(Me llevo \d+ unidad(es)?|No me llevo nada)$/.test(casa.acc), casa);
  await revisarTexto('¿Qué te llevás?'); await fotoLarga('que_te_llevas');

  /* ---------- 7. la hoja de ruta, y nada en consola ---------- */
  await pg.evaluate(() => { const t = document.querySelector('.mv-todos'); if (t) t.open = true; try { mvTodosToggle(true); } catch (e) {} }); await T(400);
  const hoja = await pg.evaluate(() => (document.querySelector('.mv-todos') || {}).innerText || '');
  nota('hoja de ruta: ' + hoja.replace(/\s+/g, ' ').slice(0, 600));
  chk('7: la hoja de ruta sin PRUEBA', !/PRUEBA/i.test(hoja));
  chk('7: cero errores de consola', !err.length, err);
  const lentos = est.red.filter((x) => x.ms > 3000).slice(0, 8);
  if (lentos.length) nota('pedidos lentos (>3 s): ' + JSON.stringify(lentos));
  nota('escrituras servidas en memoria: tildes ' + est.tildadas + ', orden ' + est.ordenes.length + ', bolsa que espera ' + est.esperas.length + ' · cortadas por la guarda: ' + (await pg.evaluate(() => (window.__bloqueados || []).length)));
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal' + (hallazgos.length ? '\nMAL: ' + hallazgos.join(' | ') : ''));
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
