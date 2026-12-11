/* ENSAYO GENERAL DEL VIERNES, ESCRIBIENDO (10/12/2026, Organizador: «el viernes 11/12 entero, como Lucas, y al final la base
   tiene que cerrar»). A diferencia de ensayo_recorrido_real.js (solo lectura), acá cada toque que escribe LLEGA A LA BASE,
   pero en una transacción que SIEMPRE se deshace:
     - toda escritura que manda el ERP (mv_tildar, red_bolsa_directo, contar_y_recibir_directo, stock_traspaso_directo, …)
       se anota con su cuerpo exacto y se corre, con todas las anteriores, en `estancias/scripts/diagnostico/seco_ensayo.py`
       (como el usuario que la tocó); la respuesta que ve el ERP es la de verdad;
     - desde la primera escritura, TODA lectura (`*_pantalla`, …) se contesta con la base «después de lo tocado»: las
       escrituras anteriores + la lectura, en la misma transacción que se deshace. El celular ve el día como iría.
   Nada llega a la base de verdad: la ruta intercepta TODA /rest/v1/rpc/ y la guarda de sbses_guarda corta lo demás.
     PW=<playwright-core> SBSES=<sesion luqui.json> SECO=<seco_ensayo.py> BASE=http://localhost:8173/app.html
       [NAV=chromium] [ANCHO=390] [DIA=2026-12-11] [QUIEN=Cuverry] [OUT=<dir capturas>] [JSON=<informe.json>]
       [APP=<otro app.html>] node ensayo_viernes_escribe.js
   Tadeo recibe lo del proveedor que busca él (QUIEN, `recorrido_quien`) a las 9, por Compras › Recibir: esa recepción se
   arma acá con sus OC «Pedido» (todo lo pedido) y entra como una escritura de `tadeo`.
   Al final: (a) la base cierra: físico por depósito = antes + recibido − bolsas (± pases), 0 OC abiertas de los
   proveedores del día, las bolsas entregadas, ningún negativo nuevo; (b) «El cuadre del recorrido» dice «cierra»;
   (c) en qué parada Lucas quedó trabado, si quedó. Sin nombres en este archivo (el repo es público). */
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
  'stock_contar_directo', 'pedido_cobrar_directo', 'pedido_entregar_directo', 'marcar_entregado_directo'];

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

  /* ---------- BOTONES=1: los botones que el camino del botón grande no toca, ida y vuelta (11/12/2026, auditoría) ---------- */
  async function tocarTxt(raiz, re) {
    const n = await pg.evaluate(([raiz, src]) => { const re = new RegExp(src); document.querySelectorAll('[data-ens]').forEach((e) => e.removeAttribute('data-ens'));
      const b = [].find.call(document.querySelectorAll(raiz + ' button'), (x) => x.getClientRects().length && re.test(x.textContent.trim()) && !x.disabled);
      if (b) b.setAttribute('data-ens', '1'); return !!b; }, [raiz, re.source]);
    return n ? tocar('[data-ens="1"]') : { ok: false, motivo: 'no hay botón ' + re };
  }
  const irA = (id) => pg.evaluate((id) => { const ps = _mvPasos(_mv.d), j = ps.findIndex((p) => p.id === id); if (j >= 0) mvIr(j); return j; }, id);
  const textoParada = () => pg.evaluate(() => ((document.querySelector('.mv-paso') || {}).innerText || '').replace(/\s+/g, ' '));
  if (process.env.BOTONES) {
    await quieto(); const E0 = await estado();
    /* a) «Contar lo que saco de acá» en el primer depósito: abre Contá y recibí de ESE depósito; «Cerrar» no guarda nada. */
    const dep0 = E0.hoja.map((x) => x.replace(/✓$/, '')).find((x) => /^dep:/.test(x));
    if (dep0) {
      await irA(dep0); await T(600);
      const n0 = est.escr.length;
      const r = await tocarTxt('#mvBody', /^Contar lo que saco de acá$/);
      if (chk('(botones) «Contar lo que saco de acá» se puede tocar en ' + dep0, r.ok, r)) {
        await pg.waitForFunction(() => { const o = document.getElementById('cyrOv'); return o && o.getClientRects().length && _CYR && _CYR.d; }, null, { timeout: 60000 }).catch(() => {});
        const cy = await pg.evaluate(() => ((document.getElementById('cyrOv') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 300));
        chk('(botones) abre Contá y recibí del ' + dep0.replace('dep:', 'depósito '), new RegExp(dep0.replace('dep:', ''), 'i').test(cy), cy);
        const c = await tocarTxt('#cyrOv', /^Cerrar$/); await T(800); await quieto();
        chk('(botones) «Cerrar» lo cierra sin escribir nada', c.ok && est.escr.length === n0 && !(await pg.evaluate(() => { const o = document.getElementById('cyrOv'); return !!(o && o.getClientRects().length && !o.hidden && !o.classList.contains('hidden')); })), { c, escr: est.escr.length - n0 });
      }
    }
    /* b) La hoja: bajar una parada y volver a subirla. */
    if (!(await pg.evaluate(() => { const x = document.querySelector('details.mv-todos'); return !!(x && x.open); }))) await tocar('details.mv-todos > summary'); await T(600);
    const ordenH = async () => (await estado()).hoja.join(' → ');
    const h0 = await ordenH();
    const nMv = await pg.locator('.mv-mv[aria-label^="Bajar"]:not([disabled])').count();
    if (nMv) {
      const lbl = await pg.locator('.mv-mv[aria-label^="Bajar"]:not([disabled])').first().getAttribute('aria-label');
      const r1 = await tocar('.mv-mv[aria-label="' + lbl + '"]'); await T(800); await quieto();
      const h1 = await ordenH();
      chk('(botones) «↓» baja la parada (' + lbl + ')', r1.ok && h1 !== h0, { r1, h0, h1 });
      const sub = 'Subir' + lbl.slice(5);
      const r2 = await tocar('.mv-mv[aria-label="' + sub + '"]'); await T(800); await quieto();
      chk('(botones) «↑» la vuelve a su lugar', r2.ok && (await ordenH()) === h0, { h0, ahora: await ordenH() });
    } else nota('(botones) la hoja no tiene paradas para mover');
    if (await pg.evaluate(() => { const x = document.querySelector('details.mv-todos'); return !!(x && x.open); })) await tocar('details.mv-todos > summary'); await T(400);
    /* c) «Lo busca Lucas | Tadeo» en un proveedor de Lucas: a Tadeo y de vuelta. */
    const prov0 = E0.hoja.map((x) => x.replace(/✓$/, '')).find((x) => /^prov:/.test(x) && deLucas(x));
    if (prov0 && USU === 'luqui') {
      await irA(prov0); await T(600);
      const r1 = await tocarTxt('#mvBody', /^Tadeo$/); await T(800); await quieto();
      const t1 = await textoParada();
      chk('(botones) «Tadeo» en ' + prov0 + ': la parada dice que la busca Tadeo', r1.ok && /No es tuya/.test(t1), { r1, t1: t1.slice(0, 300) });
      await irA(prov0); await T(600);
      const r2 = await tocarTxt('#mvBody', /^Lucas$/); await T(800); await quieto();
      const E2 = await estado();
      chk('(botones) «Lucas» la devuelve: vuelve a ser parada de Lucas', r2.ok && /Retiré todo/.test(E2.acc), { r2, acc: E2.acc, t: E2.txt.slice(0, 200) });
    }
    /* d) «X la retira después» en la primera bolsa, y «Deshacer». */
    const bol0 = E0.hoja.map((x) => x.replace(/✓$/, '')).find((x) => /^bolsa:/.test(x));
    if (bol0) {
      await irA(bol0); await T(600);
      const r1 = await tocarTxt('#mvBody', /la retira después$/); await T(800); await quieto();
      await irA(bol0); await T(600);
      const t1 = await textoParada();
      chk('(botones) «la retira después» en ' + bol0 + ': queda esperando, con «Deshacer»', r1.ok && /Deshacer/.test(t1), { r1, t1: t1.slice(0, 300) });
      const r2 = await tocarTxt('#mvBody', /^Deshacer$/); await T(800); await quieto();
      await irA(bol0); await T(600);
      const E2 = await estado();
      chk('(botones) «Deshacer» la devuelve a «Le di la bolsa»', r2.ok && /Le di la bolsa/.test(E2.acc), { r2, acc: E2.acc });
    }
    /* e) (11/12/2026, Organizador CRM) Lucas va a mano (‹ › o la hoja) a una parada pendiente que no es la primera, la
       termina con el botón grande y la pantalla pasa SOLA a la próxima pendiente (antes se quedaba en «Siguiente parada»). */
    const vista = () => pg.evaluate(() => { const d = _mv.d, ps = _mvPasos(d), t = _mvTics(d.dia), H = _mvHoja(d, ps, t), P = ps[_mvParada(d, ps, H, t)];
      return { id: P.id, pend: _mvTraba(P, t), pends: H.idx.filter((j) => _mvTraba(ps[j], t)).map((j) => ps[j].id) }; });
    const V0 = await vista();
    const pend2 = V0.pends.filter((x) => /^(dep|prov):/.test(x) && (!/^prov:/.test(x) || deLucas(x)))[1];
    if (pend2) {
      await irA(pend2); await T(600);
      const filas = await pg.evaluate((id) => { const P = _mvPasos(_mv.d).find((p) => p.id === id), t = _mvTics(_mv.d.dia);
        return P.filas.filter((f) => !_mvHecha(P, f, t)).map((f) => P.id + '||' + f.id).concat([P.id + '||listo']); }, pend2);
      const r = await tocarTxt('#mvBody', /^(Saqué todo|Retiré todo)$/); await T(800); await quieto();
      const V1 = await vista();
      chk('(botones) terminar ' + pend2 + ' (elegida a mano) pasa sola a la próxima pendiente', r.ok && V1.id !== pend2 && V1.pend, { r, ahora: V1.id, pend: V1.pend });
      await pg.evaluate((ks) => { _mvTicSet(ks, false); mvRender(true); }, filas); await T(600); await quieto();
      const V2 = await irA(pend2) >= 0 ? await vista() : null;
      chk('(botones) destildada vuelve a estar pendiente', V2 && V2.id === pend2 && V2.pend, V2);
    } else nota('(botones) no hay una segunda parada pendiente de Lucas para probar el avance');
    const z = await pg.evaluate(() => window.__toasts.splice(0)); if (z.length) nota('(botones) toasts: ' + z.join(' | '));
    await pg.evaluate(() => { const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia)); mvIr(H.idx[0]); }); await T(600); await quieto();
  }

  /* ---------- EL DÍA: Lucas va parada por parada con el botón grande ---------- */
  const horas = [process.env.INICIO || '08:00', '08:25', '09:10', '09:40', '10:10', '10:40', '11:05', '11:30', '11:55', '12:30', '13:15', '13:40', '13:50', '14:00'];
  let h = 0, tadeoHecho = false, ant = null, igual = 0, ultId = null; const recorrido = [];
  for (let paso = 0; paso < 45; paso++) {
    await quieto();
    const E = await estado();
    if (E.tipo === 'prov' && !tadeoHecho && QUIEN) {
      /* 9:00, Tadeo en su casa: recibe lo del proveedor que busca él (Compras › Recibir, todo lo pedido). */
      tadeoHecho = true;
      /* (1149) Lo que la BASE dice que sale de una OC de QUIEN (renglones de bolsa), antes y después de recibir, sin la copia
         del teléfono: tiene que ser lo mismo. */
      const deOtro = () => pg.evaluate((q) => { const out = []; ((_mv.d && _mv.d.pedidos) || []).forEach((p) => (p.items || []).forEach((it) =>
        (it.provs || []).forEach((x) => { if (x.prov === q) out.push(p.k + '|' + it.a + '|' + x.oc + '|' + x.q + '|ust=' + ((it.deps || {}).ustariz || 0)); }))); return out.sort(); }, QUIEN);
      const antes = await deOtro();
      const ocs = A.oc.filter((o) => o.supplier === QUIEN);
      const grupos = {}; ocs.forEach((o) => { const g = grupos[o.product_abbr] = grupos[o.product_abbr] || { prov: QUIEN, prod: o.product_name, abbr: o.product_abbr, qtyRecibida: 0, pedido: 0, rows: [], ocs: [] };
        g.qtyRecibida += Number(o.quantity); g.pedido += Number(o.quantity); g.rows.push(o.source_row); g.ocs.push(o.order_no); });
      const w = { usu: 'tadeo', rpc: 'compra_recibir_directo', hora: '09:00', args: { p: { action: 'recibirMercaderia', deposito: 'ustariz', clientOpId: 'ensayo-vie-' + DIA + '-tadeo', ts: hora('09:00').getTime(), groups: Object.values(grupos) } } };
      const resp = await escribir(w);
      chk('9:00 Tadeo recibe ' + QUIEN + ' (' + ocs.length + ' OC) en Compras › Recibir', w.ok, resp);
      await pg.clock.setSystemTime(hora('09:05'));
      await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_plan_/.test(k)) localStorage.removeItem(k); }); try { mvPedir(true); } catch (e) {} }); await T(1500); await quieto();
      const despues = await deOtro();
      chk('(1149) la base: lo que sale de ' + QUIEN + ' sigue saliendo de su OC después de recibirla (sin la copia del teléfono)',
        antes.length > 0 && JSON.stringify(antes) === JSON.stringify(despues), { antes, despues });
      continue;
    }
    if (E.id !== ultId) { if (ultId) h++; ultId = E.id; est.hora = horas[Math.min(h, horas.length - 1)]; await pg.clock.setSystemTime(hora(est.hora)); }
    const clave = E.id + '|' + E.acc;
    igual = clave === ant ? igual + 1 : 0; ant = clave;
    recorrido.push({ h: est.hora, id: E.id, tipo: E.tipo, acc: E.acc, dis: E.dis, bolsa: E.bolsa, ov: E.ov });
    console.log('  [' + est.hora + '] ' + (E.t || E.id) + ' — «' + E.acc + '»' + (E.dis ? ' (APAGADO)' : '') + (E.bolsa ? ' ' + JSON.stringify(E.bolsa) : '') + (E.ov.length ? '\n         ENCIMA: ' + E.ov.join(' | ') : ''));
    if (process.env.FOTOS && igual === 0) await foto(String(recorrido.length).padStart(2, '0') + '_' + String(E.id).replace(/\W+/g, '_'));   /* FOTOS=1: una por parada (auditoría a ojo) */
    const tz = await pg.evaluate(() => window.__toasts.splice(0)); if (tz.length) nota('toasts: ' + tz.join(' | '));
    if (/^Volver a la primera parada$/.test(E.acc) || (!E.acc && E.hoja.every((x) => /✓$/.test(x) || !deLucas(x)))) break;
    if (E.ov.some((o) => /^confirmOverlay: Esta bolsa lleva carne/.test(o))) {
      /* La carne de la bolsa: Lucas dice «Va» pieza por pieza y confirma. */
      await foto('bolsa_carne');
      const nP = await pg.locator('#confirmOverlay .rcb-fila').count();
      for (let j = 0; j < nP; j++) await tocar('#confirmOverlay .rcb-fila .rcb-b:first-of-type', j);
      const si = await pg.evaluate(() => { const b = document.querySelector('#confirmOverlay .btn-si'); return b ? { t: b.textContent.trim(), dis: b.disabled } : null; });
      chk('la carne de la bolsa: ' + nP + ' piezas en «Va» y el botón dice «' + (si && si.t) + '»', si && !si.dis && /Sí, se la despaché/.test(si.t), si);
      await tocar('#confirmOverlay .btn-si'); await T(3500); await quieto(); await T(600);
      continue;
    }
    if (E.ov.some((o) => /^confirmOverlay/.test(o))) { await foto('encima_' + paso); chk('nada inesperado encima del recorrido', false, E.ov); await pg.evaluate(() => { try { cerrarConfirm(); } catch (e) {} }); }
    if (igual >= 2 || E.dis) {
      est.trab.push({ id: E.id, t: E.t, acc: E.acc, dis: E.dis, txt: E.txt });
      chk('Lucas no queda trabado en «' + E.t + '» («' + E.acc + '»' + (E.dis ? ', apagado' : ', no avanza') + ')', false, E.txt);
      await foto('trabado_' + String(E.id).replace(/\W+/g, '_'));
      if (E.tipo === 'casa' || igual >= 4) break;
      await pg.evaluate(() => mvSiguiente()); await T(800); continue;
    }
    if (E.tipo === 'carne' && /Cargar el remito/.test(E.acc)) {
      nota('parada de carne: «Cargar el remito» abre Compras (no es una de las 11 paradas de Lucas): la paso');
      await foto('carne'); await pg.evaluate(() => mvSiguiente()); await T(800); continue;
    }
    if (E.tipo === 'contar' && /Abrir/.test(E.acc)) {
      await foto('contar_antes');
      await tocar('.mv-pie .mv-accion');
      const abrio = await pg.waitForFunction(() => { const o = document.getElementById('cyrOv'); return o && !o.hidden && _CYR && _CYR.d && (o.querySelector('.cyr-f') || o.querySelector('.cyr-pri') || o.querySelector('.cyr-ok')); }, null, { timeout: 120000 }).then(() => true).catch(() => false);
      await quieto();
      if (!chk('Contá y recibí abre con sus datos', abrio, await pg.evaluate(() => ({ cyr: !!_CYR, d: !!(_CYR && _CYR.d), err: _CYR && _CYR.err, txt: ((document.getElementById('cyrOv') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 400) })))) { await foto('contar_no_abre'); continue; }
      if (OTRO) {
        const QQ = OTRO;   /* sin recibir, el de recorrido_quien igual */
        /* (Organizador CRM 23:17) A Lucas, lo de QUIEN solo como una línea: sin casilla, sin botón, sin trabar nada. A Tadeo, como siempre. */
        const cy = await pg.evaluate((q) => { const o = document.getElementById('cyrOv'), C = _CYR || {};
          return { linea: !!o && (o.innerText || '').indexOf('Lo recibe Tadeo: ' + q + ' (no es tuyo)') >= 0,
            f2: (C.f2 || []).filter((g) => g.prov === q).length, boton: [].some.call(o ? o.querySelectorAll('.cyr-otros button') : [], (b) => b.textContent.trim() === q) }; }, QQ);
        if (USU === 'tadeo') chk('Contá y recibí (Tadeo): ' + QQ + ' sin la línea «no es tuyo»', !cy.linea, cy);
        else chk('Contá y recibí: «Lo recibe Tadeo: ' + QQ + ' (no es tuyo)», sin casilla ni botón', cy.linea && !cy.f2 && !cy.boton, cy);
      }
      if (await pg.locator('#cyrOv .cyr-pri').count()) { await tocar('#cyrOv .cyr-pri'); await T(600); }
      const nF = await pg.locator('#cyrOv .cyr-cierra').count();
      let tocados = 0;
      for (let j = 0; j < nF; j++) {
        const on = await pg.evaluate((j) => { const b = document.querySelectorAll('#cyrOv .cyr-cierra')[j]; return !b || b.classList.contains('on'); }, j);
        if (on) continue;
        const r = await tocar('#cyrOv .cyr-cierra', j); if (r.ok) tocados++;
      }
      const pie = await pg.evaluate(() => { const b = document.querySelector('#cyrOv .cyr-ok'); return { dis: !b || b.disabled, t: ((document.getElementById('cyrPie') || {}).innerText || '').replace(/\s+/g, ' ') }; });
      const res = await pg.evaluate(() => { const C = _CYR || {}; return { f1: (C.f1 || []).length, f2: (C.f2 || []).length, provs: Array.from(new Set((C.f2 || []).map((g) => g.prov))), p1: C.p1 }; });
      nota('Contá y recibí: ' + res.f1 + ' a contar, ' + res.f2 + ' a recibir de ' + res.provs.join(', ') + ' · «Cierra» en ' + tocados + ' de ' + nF + ' · pie: ' + pie.t.slice(0, 160));
      await foto('contar_lleno');
      if (chk('Contá y recibí: con todo en «Cierra», «Guardar» se puede tocar', !pie.dis, pie)) {
        await tocar('#cyrOv .cyr-ok'); await T(1500); await quieto(120000); await T(1500);
        const cerro = await pg.evaluate(() => { const o = document.getElementById('cyrOv'); return !o || o.hidden; });
        const w = est.escr.concat(est.fallidas).filter((x) => x.rpc === 'contar_y_recibir_directo').slice(-1)[0];
        chk('Contá y recibí: guardó y se cerró', cerro && w && w.ok, { cerro, w: w && w.resp, err: await pg.evaluate(() => _CYR && _CYR.err) });
      }
      continue;
    }
    const r = await tocar('.mv-pie .mv-accion');
    if (!r.ok) chk('se puede tocar «' + E.acc + '» en ' + E.t, false, r);
    await T(E.tipo === 'bolsa' ? 3500 : 900); await quieto(); await T(600);
  }
  await quieto();
  const F = await estado();
  await foto('fin');
  const tz = await pg.evaluate(() => window.__toasts.splice(0)); if (tz.length) nota('toasts: ' + tz.join(' | '));

  /* ---------- (b) el cuadre del recorrido, como lo ve Lucas ---------- */
  const plegado = await pg.evaluate(() => ((document.getElementById('mvBody') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 300));
  nota('lo que ve Lucas al terminar: «' + plegado + '»');
  /* (p13) El cuadre tiene que verse en lo plegado, sin abrir nada. */
  chk('el cuadre se ve al terminar, sin abrir la hoja', await pg.evaluate(() => { const c = document.querySelector('#mvBody .mv-cuadre'); return !!(c && c.offsetParent); }), plegado);
  await foto('terminado');
  /* Además, en la parada «¿Qué te llevás?»: se abre la hoja y esa parada, como lo haría tocando «Ver». */
  await pg.evaluate(() => { try { _mv.verHoja = true; const ps = _mvPasos(_mv.d); mvIr(ps.map((p) => p.tipo).indexOf('casa')); } catch (e) {} }); await T(1200);
  const cuadre = await pg.evaluate(() => { const c = document.querySelector('.mv-cuadre'); if (c) c.open = true; return c ? c.innerText.replace(/\s+/g, ' ') : null; });
  await foto('cuadre');
  nota('hoja de ruta al final: ' + F.hoja.join(' → '));
  /* (10/12/2026) Un depósito por el que Lucas ya pasó no se le vuelve a abrir (lo que recibe Tadeo lo lleva Tadeo). */
  /* Una «visita» = llegar a la parada (dos acciones seguidas en la misma, «Saqué todo» y «Siguiente parada», son una). */
  const depVeces = {}; recorrido.forEach((r, i) => { if (r.tipo === 'dep' && r.acc && !(i && recorrido[i - 1].id === r.id)) depVeces[r.id] = (depVeces[r.id] || 0) + 1; });
  chk('ningún depósito se le reabre a Lucas', Object.values(depVeces).every((n) => n === 1), depVeces);
  chk('todas las paradas de Lucas quedaron hechas', F.hoja.every((x) => /✓$/.test(x) || /^carne:/.test(x) || !deLucas(x)), F.hoja);
  if (cuadre) chk('El cuadre del recorrido: «' + cuadre.slice(0, 220) + '»', /· cierra/.test(cuadre) && !/no cierra/.test(cuadre), cuadre);
  else nota('no hay «El cuadre del recorrido» a la vista al final');

  /* ---------- (a) la base, después de todo lo tocado ---------- */
  const D = await seco(est.escr.map(sinClave).concat(FOTO(DIA)));
  console.log('\n=== Escrituras: ' + est.escr.length + ' entraron, ' + est.fallidas.length + ' rechazadas ===');
  est.escr.concat(est.fallidas).forEach((w) => console.log('  ' + (w.ok ? 'ok ' : 'MAL') + ' ' + w.hora + ' ' + w.usu + ' ' + w.rpc + ' → ' + JSON.stringify(w.resp).slice(0, 220)));
  est.fallidas.forEach((w) => chk('la escritura ' + w.rpc + ' de las ' + w.hora + ' entró', false, w.resp));
  const cortadas = (await pg.evaluate(() => window.__bloqueados || [])).filter((x) => !/ui_(medicion|uso)_anotar|tienda_(cuentas|zonas)|mi_deposito/.test(x));
  if (cortadas.length) nota('cortadas por la guarda (no llegaron a ningún lado): ' + JSON.stringify(cortadas).slice(0, 600));

  /* Lo que se esperaba que cambiara el físico, por depósito y producto. */
  const abiertasFin = new Set((D.oc || []).map((o) => o.order_no));
  const esp = {}; const sum = (dep, a, q) => { const k = dep + '|' + a; esp[k] = (esp[k] || 0) + q; };
  const bolsasDadas = new Set();
  est.escr.forEach((w) => {
    const p = (w.args || {}).p || {};
    if (w.rpc === 'compra_recibir_directo') (p.groups || []).forEach((g) => sum(p.deposito || 'ustariz', g.abbr, Number(g.qtyRecibida) || 0));
    if (w.rpc === 'contar_y_recibir_directo') (p.recepciones || []).forEach((rc) => (rc.groups || []).forEach((g) => sum(p.dep || 'ustariz', g.abbr, Number(g.qtyRecibida) || 0)));
    if (w.rpc === 'stock_traspaso_directo') { sum(p.desde, p.abbr, -Number(p.cantidad)); sum(p.hacia, p.abbr, Number(p.cantidad)); }
    if (w.rpc === 'red_bolsa_directo') (p.rows || []).forEach((rw) => bolsasDadas.add(Number(rw)));
  });
  (A.mv.pedidos || []).filter((p) => p.red && bolsasDadas.has(Number(p.r))).forEach((p) => (p.items || []).forEach((it) => {
    Object.keys(it.deps || {}).forEach((dep) => sum(dep, it.a, -Number(it.deps[dep])));
    /* lo de la OC entra a Ustariz y sale en la bolsa; si la OC sigue sin recibir (nadie la recibió), la base lo descuenta al recibirla */
    (it.provs || []).forEach((pv) => { if (!abiertasFin.has(pv.oc)) sum('ustariz', it.a, -Number(pv.q)); });
  }));
  const fis = (sb) => { const m = {}; (sb || []).forEach((x) => { m[x.dep + '|' + x.sku] = Number(x.fisico) || 0; }); return m; };
  const f0 = fis(A.sb), f1 = fis(D.sb);
  const ks = Array.from(new Set(Object.keys(f0).concat(Object.keys(f1)).concat(Object.keys(esp)))).filter((k) => !/^prueba\|/.test(k));
  const difs = ks.filter((k) => Math.abs((f1[k] || 0) - (f0[k] || 0) - (esp[k] || 0)) > 1e-6)
    .map((k) => k + ': antes ' + (f0[k] || 0) + ', después ' + (f1[k] || 0) + ', esperado ' + ((f0[k] || 0) + (esp[k] || 0)));
  chk('la base cierra: físico de cada depósito = antes + recibido − bolsas ± pases (' + ks.length + ' renglones)', !difs.length, difs);
  const neg0 = new Set((A.sb || []).filter((x) => x.dep !== 'prueba' && Number(x.fisico) < -1e-9).map((x) => x.dep + '|' + x.sku));
  const negs = (D.sb || []).filter((x) => x.dep !== 'prueba' && Number(x.fisico) < -1e-9 && !neg0.has(x.dep + '|' + x.sku)).map((x) => x.dep + '|' + x.sku + ' ' + x.fisico);
  chk('ningún físico negativo nuevo', !negs.length, negs);
  const dispNeg = (D.sb || []).filter((x) => x.dep !== 'prueba' && Number(x.disponible) < -1e-9).map((x) => x.dep + '|' + x.sku + ' disp ' + x.disponible + ' (fís ' + x.fisico + ', res ' + x.reservado + ')');
  if (dispNeg.length) nota('disponible negativo después (reservado de más): ' + dispNeg.join(' · '));
  const ocAb = D.oc.filter((o) => QUIEN || o.supplier !== OTRO);
  if (!QUIEN && ocAb.length !== D.oc.length) nota('las OC de ' + OTRO + ' siguen abiertas: en este caso Tadeo no las recibe (QUIEN vacío)');
  chk('0 OC abiertas de los proveedores del día (había ' + A.oc.length + ')', ocAb.length === 0, ocAb.map((o) => o.supplier + ' ' + o.order_no + ' ' + o.product_abbr + ' ' + o.quantity));
  const red1 = (D.mv.pedidos || []).filter((p) => p.red);
  chk('las bolsas entregadas: ' + red1.filter((p) => p.dada).length + ' de ' + red1.length + ' pedidos Red del día', red1.length > 0 && red1.every((p) => p.dada), red1.map((p) => p.k + ' ' + p.quien + ' dada=' + p.dada));
  const deb = (pc) => { const m = {}; ((pc || {}).detalle || []).forEach((x) => { m[x.rep] = (m[x.rep] || 0) + Number(x.m || 0); }); return m; };
  const d0 = deb(A.pc), d1 = deb(D.pc);
  const reps = Array.from(new Set(Object.keys(d0).concat(Object.keys(d1))));
  nota('A cobrar por representante: ' + reps.map((r) => r + ' ' + (d0[r] || 0) + ' → ' + (d1[r] || 0)).join(' · '));
  nota('pedidos de las bolsas: ' + (A.mv.pedidos || []).filter((p) => p.red).map((p) => p.k + ' ' + p.quien + ' $' + p.tot + (p.cob ? ' cobrado' : ' sin cobrar')).join(' · '));
  chk('cero errores de consola', !err.length, err);
  console.log('\n  ' + nSeco + ' corridas en la base que se deshace (' + Math.round(msSeco / 1000) + ' s)' + (est.errSeco ? ' · último error: ' + est.errSeco : ''));
  console.log('  confirmaciones que vio Lucas: ' + JSON.stringify(await pg.evaluate(() => window.__confirms)).slice(0, 1500));
  if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify({ recorrido, trabado: est.trab, escrituras: est.escr, fallidas: est.fallidas, difs, negs, cuadre, hallazgos, A: { oc: A.oc.length, sb: A.sb, pc: A.pc }, D: { oc: D.oc, sb: D.sb, pc: D.pc, mv: D.mv } }, null, 1));
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  const af = [...new Set(est.afuera)];
  console.log('\n=== Fuera de la transacción: ' + est.afuera.length + ' pedidos cortados (ninguno llegó) ===');
  af.slice(0, 20).forEach((x) => console.log('  cortado ' + x));
  await br.close();
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
