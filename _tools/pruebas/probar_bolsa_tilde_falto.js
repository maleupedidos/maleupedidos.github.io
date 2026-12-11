/* LA BOLSA CON TILDE POR PRODUCTO (1156, 11/12/2026; Tadeo 12:58 por el Organizador CRM, flujo «Pedido de un
   representante», cajas p08f/p08g). Como Lucas a 390, sobre la primera bolsa sin dar del día (o REP=<nombre>): cada producto
   con su tilde y sus clientes; tilda todos menos uno; «Le di la bolsa» pregunta «Faltó esto: ¿lo llevás después?»; la base
   lo deja pendiente para el representante (reservado en el depósito, no libre); el Recorrido muestra «Llevale a X lo que
   faltó» y «Se lo llevé» lo pasa a su mano. Todo en la transacción que se deshace de ensayo_viernes_escribe.js (con MIG=
   la migración sin aplicar). Mismo arranque y variables que ese archivo. Sin nombres en este archivo (el repo es público). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8173/app.html';
const NAV = process.env.NAV || 'chromium', ANCHO = Number(process.env.ANCHO || 390);
const DIA = process.env.DIA || '2026-12-11', USU = process.env.USU || 'luqui', OUT = process.env.OUT || '';
const QUIEN = process.env.QUIEN === undefined ? 'Cuverry' : (process.env.QUIEN || null);
/* El proveedor que busca Tadeo (recorrido_quien), lo reciba o no en el ensayo: su parada no es de Lucas (no le traba ni le falta). */
/* QUIEN_BASE=- : ese día nadie busca por otro (sin la línea «no es tuyo» y todas las paradas son de Lucas). */
const OTRO = QUIEN || (process.env.QUIEN_BASE === '-' ? null : (process.env.QUIEN_BASE || 'Cuverry'));
const deLucas = (x) => USU === 'tadeo' || !OTRO || x.replace(/✓$/, '') !== 'prov:' + OTRO;
const SECO = process.env.SECO; if (!SECO) throw new Error('falta SECO (estancias/scripts/diagnostico/seco_ensayo.py)');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ensayo-vie-'));
let ok = 0, mal = 0; const hallazgos = [];
const chk = (n, c, d) => { c ? ok++ : mal++; if (!c) hallazgos.push(n); console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 1200))); return !!c; };
const nota = (t) => console.log('         ' + t);
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const hora = (hm) => new Date(DIA + 'T' + hm + ':00-03:00');

/* Las lecturas: lo que no escribe. Todo lo demás que llegue a /rest/v1/rpc/ es una escritura. */
const LEE = /_(pantalla|datos|base)$/;
const LEE_N = new Set(['permiso_base', 'tienda_vendedores', 'conteo_ultimo_base', 'carne_remito_avance', 'prov_costos_previa',
  'facturas_de_pedido', 'mv_recorrido_extra', 'catalogo_ruta', 'casa_es_nueva', 'tienda_llegadas']);
const esLectura = (n) => (LEE.test(n) || LEE_N.has(n)) && !/directo/.test(n);
const ESCRIBE = ['mv_tildar', 'mv_orden', 'mv_bolsa_espera', 'mv_adelantar', 'mv_quien_busca', 'red_bolsa_directo', 'contar_y_recibir_directo',
  'compra_recibir_directo', 'stock_traspaso_directo', 'pedido_salida_corregir_directo', 'carne_pedido_marcar', 'merma_directo',
  'stock_contar_directo', 'pedido_cobrar_directo', 'pedido_entregar_directo', 'marcar_entregado_directo', 'red_faltante_llevado_directo'];

/* ---------- la base que se deshace ---------- */
let nSeco = 0, msSeco = 0;
function seco(pasos) {
  const i = ++nSeco, fi = path.join(TMP, 'in' + i + '.json'), fo = path.join(TMP, 'out' + i + '.json');
  fs.writeFileSync(fi, JSON.stringify({ pasos }));
  const t0 = Date.now();
  return new Promise((res, rej) => execFile('python', [SECO, fi, fo], { maxBuffer: 64 << 20, timeout: 240000 }, (e, so, se) => {
    msSeco += Date.now() - t0;
    if (e) return rej(new Error('seco: ' + (se || e.message).slice(0, 500)));
    let j; try { j = JSON.parse(fs.readFileSync(fo, 'utf8')); } catch (x) { return rej(new Error('seco sin salida: ' + String(so).slice(0, 500))); }
    if (j.errorSeco) return rej(new Error('seco: ' + j.errorSeco.slice(0, 800)));
    res(j);
  }));
}
const est = { escr: [], fallidas: [], lect: new Map(), cache: new Map(), cola: Promise.resolve(), vuelo: 0, trab: [], hora: '08:00' };
const conClave = (x, k) => Object.assign({}, x, { k });
const sinClave = (w) => ({ usu: w.usu, rpc: w.rpc, args: w.args });
/* Las escrituras hechas + las lecturas pedidas (y todas las conocidas: una tanda sirve para varias). La etapa se mide al
   correr: una lectura que llega mientras se guarda una escritura ya la ve. */
function leerTodo(extra) {
  let etapa = -1;
  est.cola = est.cola.then(async () => {
    etapa = est.escr.length;
    const c = est.cache.get(etapa) || {};
    const faltan = [...est.lect.keys()].filter((k) => !(k in c));
    if (!faltan.length && (!extra || extra.every((k) => k in c))) return;
    const r = await seco(est.escr.map(sinClave).concat([...est.lect.entries()].map(([k, x]) => conClave(x, k))));
    est.cache.set(etapa, Object.assign(c, r));
  }).catch((e) => { est.errSeco = String(e.message || e); });
  return est.cola.then(() => est.cache.get(etapa) || {});
}
/* Su respuesta: la base con todo lo anterior + esta. Entra a la lista ya (la base de verdad contesta cuando guardó). */
async function escribir(w) {
  const antes = est.escr.slice();
  est.escr.push(w);
  let resp = null;
  est.cola = est.cola.then(async () => {
    const r = await seco(antes.map(sinClave).concat([conClave(sinClave(w), '__w')]));
    resp = r.__w;
  }).catch((e) => { resp = { errSeco: String(e.message || e) }; });
  await est.cola;
  w.resp = resp; w.ok = !!resp && !resp.errSeco && resp.ok !== false;
  if (!w.ok) { est.escr.splice(est.escr.indexOf(w), 1); est.fallidas.push(w); }
  return resp;
}

(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES (estancias/scripts/migraciones/sesion_prueba.py crear … luqui)');
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  /* ---------- ANTES: la foto de la base, sin tocar nada ---------- */
  const FOTO = (dia) => [
    { usu: USU, rpc: 'mi_viernes_pantalla', args: { p: {} }, k: 'mv' },
    { usu: USU, sql: 'select dep, sku, fisico, reservado, disponible from stock_base()', k: 'sb' },
    { usu: USU, rpc: 'red_por_cobrar_pantalla', args: {}, k: 'pc' },
    { usu: USU, sql: "select order_no, supplier, product_name, product_abbr, quantity, state, source_row, llega_el, received_warehouse from purchase_order_line where deleted_at is null and llega_el <= '" + dia + "' and state = 'Pedido' and supplier in (select distinct supplier from purchase_order_line where deleted_at is null and llega_el = '" + dia + "')", k: 'oc' },
  ];
  const A = await seco(FOTO(DIA));
  nota('ANTES: ' + (A.mv.pedidos || []).length + ' pedidos del día, proveedores ' + (A.mv.provs || []).map((v) => v.prov).join(', ') + ', OC abiertas ' + A.oc.length);

  const br = await pw[NAV].launch();
  const movil = ANCHO < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.clock.install({ time: hora(process.env.INICIO || '08:00') });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:${JSON.stringify(USU === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco')},ts:Date.now()}));}catch(e){}
    window.__toasts=[]; window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,300));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,300));};
    try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU, ESCRIBE));

  /* (11/12) NADA sale a la red de la base ni de Apps Script: lo que no es una RPC (Auth, funciones, storage, tablas,
     script.google.com) se corta acá y se cuenta. Las RPC, lecturas incluidas y desde la primera, van TODAS al seco,
     que es UNA transacción que termina en RAISE: no queda nada escrito ni encolado (pg_net se deshace con ella). */
  est.afuera = [];
  await ctx.route((u) => /supabase\.co\/(auth|functions|storage|realtime)\/v1\/|supabase\.co\/rest\/v1\/(?!rpc\/)|script\.google(usercontent)?\.com/.test(String(u)), (r) => {
    est.afuera.push(r.request().method() + ' ' + r.request().url().replace(/[?#].*/, '').slice(0, 100));
    return r.abort();
  });
  /* TODA la base pasa por acá: nada llega a la red. */
  await ctx.route(/\/rest\/v1\/rpc\/([a-z0-9_]+)/, async (r) => {
    const n = /\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(r.request().url())[1];
    let args = {}; try { args = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    est.vuelo++;
    try {
      if (r.request().method() !== 'POST' || esLectura(n)) {
        const k = n + '|' + JSON.stringify(args);
        if (!est.lect.has(k)) est.lect.set(k, { usu: USU, rpc: n, args });
        const c = await leerTodo([k]);
        const v = c[k];
        if (v && v.errSeco) {
          console.log('         LECTURA CON ERROR ' + n + ' ' + JSON.stringify(args).slice(0, 120) + ': ' + String(v.errSeco).slice(0, 200));
          return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: v.errSeco, code: v.estado }) });
        }
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v === undefined ? null : v) });
      }
      /* DEMORA_BOLSA=ms: la bolsa tarda en llegar a la base (poca señal en el auto): mientras, el celular relee el recorrido. */
      if (n === 'red_bolsa_directo' && Number(process.env.DEMORA_BOLSA)) await T(Number(process.env.DEMORA_BOLSA));
      const w = { usu: USU, rpc: n, args, hora: est.hora };
      const resp = await escribir(w);
      if (resp && resp.errSeco) return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: resp.errSeco, code: resp.estado }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(resp) });
    } finally { est.vuelo--; }
  });

  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage();
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
  await T(2500);
  await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_/.test(k)) localStorage.removeItem(k); }); localStorage.setItem('mv_siempre', '1'); go('ruta'); });
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('viernesView'), null, { timeout: 120000 }).catch(() => {});
  await T(1000);
  /* Los avisos chiquitos (toast) que ve Lucas. */
  await pg.evaluate(() => { ['showToast', 'toast'].forEach((n) => { const f = window[n]; if (typeof f !== 'function' || f.__env) return;
    const g = function (m) { try { window.__toasts.push(String(m).replace(/<[^>]+>/g, '').slice(0, 240)); } catch (e) {} return f.apply(this, arguments); }; g.__env = 1; try { window[n] = g; } catch (e) {} }); });
  await pg.evaluate(() => switchTab('viernes'));
  const armo = await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.extraOk, null, { timeout: 120000 }).then(() => true).catch(() => false);
  if (!chk('el recorrido se arma', armo)) { console.log(await pg.evaluate(() => (document.getElementById('mvBody') || {}).innerText)); await br.close(); process.exit(1); }

  const foto = async (n) => { if (OUT) await pg.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true }).catch(() => {}); };
  async function tocar(sel, i) {
    const loc = pg.locator(sel).nth(i || 0);
    if (!(await loc.count())) return { ok: false, motivo: 'no está ' + sel };
    for (let n = 0; n < 4; n++) {
      await pg.evaluate(([s, i]) => { const el = document.querySelectorAll(s)[i]; if (el) el.scrollIntoView({ block: 'center' }); }, [sel, i || 0]);
      await T(250);
      /* (11/12/2026) Sin caja = la parada se repintó entre que se lo encontró y se lo midió (el botón es otro, igual): se lo
         vuelve a buscar. El corredor de las 3:15 dio un MAL por esto y el mismo botón se tocó bien en la vuelta siguiente. */
      const b = await loc.boundingBox(); if (!b) { await T(400); if (n === 3) return { ok: false, motivo: 'sin caja ' + sel }; continue; }
      const x = b.x + b.width / 2, y = b.y + Math.min(b.height / 2, 30);
      const tapa = await pg.evaluate(([s, i, x, y]) => { const el = document.querySelectorAll(s)[i]; const top = document.elementFromPoint(x, y); return el && top && (el === top || el.contains(top)) ? '' : (top ? String(top.className || top.tagName) : 'nada'); }, [sel, i || 0, x, y]);
      if (tapa) { await T(400); if (n === 3) return { ok: false, motivo: 'tapado por ' + tapa.slice(0, 60) }; continue; }
      if (movil) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
      await T(350);
      return { ok: true };
    }
    return { ok: false };
  }
  /* Esperar a que la base termine: nada en vuelo y un respiro. */
  const quieto = async (ms) => { const t0 = Date.now(); let q = 0; while (Date.now() - t0 < (ms || 90000)) { if (est.vuelo === 0) { if (++q >= 4) return true; } else q = 0; await T(400); } return false; };
  const estado = () => pg.evaluate(() => {
    const d = _mv.d, ps = _mvPasos(d), tics = _mvTics(d.dia), H = _mvHoja(d, ps, tics), i = _mvParada(d, ps, H, tics), P = ps[i] || {};
    const a = document.querySelector('.mv-pie .mv-accion');
    return { i, id: P.id, tipo: P.tipo, t: P.t, listo: !!P.id && _mvPasoListo(P, tics), acc: a ? a.textContent.trim() : '', dis: a ? !!a.disabled : null,
      ov: [].filter.call(document.querySelectorAll('.confirm-overlay, #cyrOv'), (o) => o.getClientRects().length && !o.hidden && !o.classList.contains('hidden')).map((o) => (o.id || o.className) + ': ' + o.innerText.replace(/\s+/g, ' ').slice(0, 300)),
      txt: ((document.querySelector('.mv-paso') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 400),
      hoja: H.idx.map((j) => ps[j].id + (_mvPasoListo(ps[j], tics) ? '✓' : '')),
      bolsa: P.tipo === 'bolsa' ? { dada: !!P.dada, esp: !!P.esp, keys: P.keys, sinCard: (P.keys || []).filter((k) => !findByKey(k)),
        falta: (function () { try { const F = _mvBolsaFalta(ps, P, tics); return { sacar: F.sacar.length, sin: F.sin.length }; } catch (e) { return String(e); } })() } : null };
  });

  /* ---------- LA BOLSA CON TILDE POR PRODUCTO (1156) ---------- */
  const REP = process.env.REP || '';
  const bol = await pg.evaluate((rep) => {
    const d = _mv.d, ps = _mvPasos(d);
    const P = ps.filter((p) => p.tipo === 'bolsa' && !p.dada && !p.esp && (!rep || p.rep === rep))[0];
    if (!P) return null;
    return { id: P.id, rep: P.rep, i: ps.indexOf(P), filas: P.filas.map((f) => ({ id: f.id, a: f.a, nom: f.nom, q: f.q, kg: !!f.kg })),
      src: [].concat.apply([], P.filas.map((f) => (f.src || []).map((s) => s.pid + '||' + s.fid))) };
  }, REP);
  if (!chk('hay una bolsa sin dar', !!bol)) { await br.close(); process.exit(1); }
  nota('bolsa: ' + bol.rep + ' · ' + bol.filas.map((f) => f.q + ' ' + f.a).join(', '));
  const tild = bol.filas.filter((f) => !f.kg);
  if (!chk('tiene al menos 2 productos que se tildan', tild.length >= 2, bol.filas)) { await br.close(); process.exit(1); }
  /* Lo que sale de las paradas de antes (depósito, proveedores): tildado, como si se hubiera hecho el recorrido. */
  if (bol.src.length) await pg.evaluate((ks) => _mvTicSet(ks, true), bol.src);
  await quieto(60000);
  await pg.evaluate((i) => { mvIr(i); }, bol.i);
  await T(800);
  /* En la pantalla: un renglón con tilde por producto, con los clientes al lado, y del tamaño del pulgar. */
  const vis = await pg.evaluate(() => {
    const li = [].slice.call(document.querySelectorAll('.mv-paso .mv-bolsa li[role="checkbox"]'));
    return li.map((x) => { const r = x.getBoundingClientRect(); return { f: x.getAttribute('data-f'), h: Math.round(r.height), w: Math.round(r.width), clis: ((x.querySelector('.mv-clis') || {}).textContent || ''), chk: x.getAttribute('aria-checked') }; });
  });
  chk('cada producto de la bolsa tiene su tilde (' + vis.length + ' de ' + tild.length + ')', vis.length === tild.length, vis);
  chk('los renglones miden 44 px o más de alto', vis.every((v) => v.h >= 44), vis.map((v) => v.h));
  chk('cada renglón dice de qué cliente es ("2 de Juan")', vis.every((v) => / de \S/.test(v.clis)), vis.map((v) => v.clis));
  chk('arrancan sin tildar', vis.every((v) => v.chk === 'false'));
  await foto('1-bolsa-sin-tildar');
  /* Lucas tilda todo menos el último. */
  const deja = tild[tild.length - 1];
  for (let j = 0; j < tild.length - 1; j++) {
    const r = await tocar('.mv-paso .mv-bolsa li[data-f="' + tild[j].id.replace(/"/g, '\\"') + '"]');
    chk('tildo ' + tild[j].nom, r.ok, r);
  }
  await quieto(60000);
  const vis2 = await pg.evaluate(() => [].map.call(document.querySelectorAll('.mv-paso .mv-bolsa li[role="checkbox"]'), (x) => x.getAttribute('aria-checked')));
  chk('quedan tildados todos menos uno', vis2.filter((x) => x === 'true').length === tild.length - 1, vis2);
  await foto('2-bolsa-tildada');
  const e0 = await estado();
  chk('el botón dice «Le di la bolsa a …» y está prendido', /^Le di la bolsa/.test(e0.acc) && !e0.dis, e0);
  const nConf = await pg.evaluate(() => window.__confirms.length);
  const rb = await tocar('.mv-pie .mv-accion');
  chk('toca «Le di la bolsa»', rb.ok, rb);
  await quieto(90000);
  const conf = await pg.evaluate((n) => window.__confirms.slice(n), nConf);
  chk('pregunta «Faltó esto: ¿lo llevás después?» con el producto sin tildar', conf.some((c) => /Faltó esto/.test(c) && c.indexOf(deja.nom) >= 0 && /llevás después/.test(c)), conf);
  chk('no pregunta dos veces', conf.length === 1, conf);
  const wB = est.escr.filter((w) => w.rpc === 'red_bolsa_directo').pop();
  const falt = wB && wB.args && wB.args.p && wB.args.p.faltan;
  chk('la bolsa viaja con lo que faltó (' + deja.a + ')', Array.isArray(falt) && falt.length > 0 && falt.every((x) => x.a === deja.a)
      && falt.reduce((s, x) => s + x.q, 0) === deja.q, wB && wB.args);
  chk('la base la acepta y crea el faltante', wB && wB.ok && wB.resp && wB.resp.faltaron === falt.length, wB && wB.resp);
  /* La base: el faltante pendiente y el depósito lo cuenta como reservado. */
  const B1 = await seco(est.escr.map(sinClave).concat([
    { usu: USU, sql: "select id, order_key k, product_sku a, quantity q, representante rep, estado, tiene from red_faltante where estado <> 'anulado'", k: 'f' },
    { usu: USU, sql: "select dep, sku, fisico, reservado, disponible from stock_base() where sku = '" + deja.a + "'", k: 'sb' }]));
  const fal = (B1.f || []).filter((x) => x.rep === bol.rep && x.a === deja.a && x.estado === 'pendiente' && !x.tiene);
  chk('queda pendiente para ' + bol.rep + ': ' + deja.q + ' ' + deja.a, fal.reduce((s, x) => s + Number(x.q), 0) === deja.q, B1.f);
  const sb0 = (A.sb || []).filter((x) => x.sku === deja.a), sb1 = (B1.sb || []).filter((x) => x.sku === deja.a);
  nota('stock ' + deja.a + ' antes ' + JSON.stringify(sb0) + ' → después ' + JSON.stringify(sb1));
  const tot = (l, c) => l.reduce((s, x) => s + Number(x[c] || 0), 0);
  chk('lo que faltó no queda libre: el disponible de ' + deja.a + ' no sube', tot(sb1, 'disponible') <= tot(sb0, 'disponible') + 0.0005, { antes: sb0, despues: sb1 });
  /* El Recorrido: una parada «Llevale a X lo que faltó» hasta que se le lleve. */
  await pg.evaluate(() => mvPedir(true));
  const conF = await pg.waitForFunction((rep) => (_mv.d.faltantes || []).some((x) => x.rep === rep), bol.rep, { timeout: 90000 }).then(() => true).catch(() => false);
  chk('el recorrido trae lo que le falta a ' + bol.rep, conF, await pg.evaluate(() => _mv.d.faltantes));
  const pf = await pg.evaluate((rep) => { const ps = _mvPasos(_mv.d); const P = ps.filter((p) => p.tipo === 'falto' && p.rep === rep)[0]; return P ? ps.indexOf(P) : -1; }, bol.rep);
  if (chk('aparece la parada «Lo que faltó» de ' + bol.rep, pf >= 0)) {
    await pg.evaluate((i) => mvIr(i), pf); await T(800);
    const e1 = await estado();
    chk('la parada dice el producto y el botón «Se lo llevé a …»', /^Se lo llevé a/.test(e1.acc) && e1.txt.indexOf(deja.nom) >= 0, e1);
    chk('la parada está en la hoja de ruta', e1.hoja.some((x) => /^falto:/.test(x)), e1.hoja);
    await foto('3-parada-falto');
    const r2 = await tocar('.mv-pie .mv-accion');
    chk('toca «Se lo llevé»', r2.ok, r2);
    await quieto(90000);
    const wL = est.escr.filter((w) => w.rpc === 'red_faltante_llevado_directo').pop();
    chk('la base lo pasa a su mano', wL && wL.ok && wL.resp && wL.resp.n === fal.length, wL || est.fallidas.slice(-1));
    const B2 = await seco(est.escr.map(sinClave).concat([
      { usu: USU, sql: "select estado from red_faltante where estado <> 'anulado' and product_sku = '" + deja.a + "' and representante = '" + bol.rep.replace(/'/g, "''") + "'", k: 'f' },
      { usu: USU, sql: "select dep, sku, fisico, reservado, disponible from stock_base() where sku = '" + deja.a + "'", k: 'sb' }]));
    chk('el faltante queda «en mano» del representante', (B2.f || []).length && B2.f.every((x) => x.estado === 'en_mano'), B2.f);
    nota('stock ' + deja.a + ' después de llevarlo ' + JSON.stringify(B2.sb));
    await T(2500);
    const e2 = await pg.evaluate((rep) => _mvPasos(_mv.d).some((p) => p.tipo === 'falto' && p.rep === rep), bol.rep);
    chk('la parada se va cuando ya lo tiene', !e2);
    await foto('4-llevado');
  }
  chk('0 errores en la consola', !err.length, err);
  nota('cortado por la prueba (no llegó a la red): ' + est.afuera.length);
  console.log('\n' + ok + ' bien, ' + mal + ' mal' + (est.fallidas.length ? ' · escrituras rechazadas: ' + est.fallidas.map((w) => w.rpc + ' ' + JSON.stringify(w.resp).slice(0, 200)).join(' | ') : ''));
  await br.close();
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
