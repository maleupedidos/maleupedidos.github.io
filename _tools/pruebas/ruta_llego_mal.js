/* «LLEGÓ MAL» EN RUTA › RECORRIDO, CON ESCRITURA QUE SE DESHACE (11/12/2026, Backend, 1154).
   Quien reparte (el repartidor) toca «Llegó mal» en un pedido de «Ya entregadas hoy», elige el producto y guarda la merma.
   Misma base que portal_dia_escribe.js: toda RPC va al seco (una transacción que termina en RAISE), nada sale a la red.
   SBSES=<sesión> USU=<usuario del repartidor> ROL=equipo PW=… SECO=…/seco_ensayo.py [MIG=1154…sql] BASE=http://localhost:8181/app.html
   [ESPERA_NO=1 USU=rufo ROL=vendedor: no tiene que ver el botón] node _tools/pruebas/ruta_llego_mal.js
   El pedido entregado es inventado (lo pone en la copia local de Ruta): ningún dato de un cliente real. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8173/app.html';
const NAV = process.env.NAV || 'chromium', ANCHO = Number(process.env.ANCHO || 390);
const DIA = process.env.DIA || '2026-12-11', USU = process.env.USU || 'luqui', OUT = process.env.OUT || '';
const NOMBRE = process.env.NOMBRE || USU;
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
  'facturas_de_pedido', 'merma_puedo', 'mv_recorrido_extra', 'catalogo_ruta', 'casa_es_nueva', 'tienda_llegadas']);
const esLectura = (n) => (LEE.test(n) || LEE_N.has(n) || /^(red_bono_portal|red_bolsa_de_pedido|catalogo_red)$/.test(n)) && !/directo/.test(n);
const ESCRIBE = ['mv_tildar', 'mv_orden', 'mv_bolsa_espera', 'mv_adelantar', 'mv_quien_busca', 'red_bolsa_directo', 'contar_y_recibir_directo',
  'compra_recibir_directo', 'stock_traspaso_directo', 'pedido_salida_corregir_directo', 'carne_pedido_marcar', 'merma_directo',
  'stock_contar_directo', 'pedido_cobrar_directo', 'pedido_entregar_directo', 'marcar_entregado_directo'];

/* Toda RPC que el ERP nombra en su código: la guarda de la página las deja salir y `ctx.route` las manda TODAS al seco
   (ninguna llega a la base). Sin esto la guarda cortaba las del portal y caían a Apps Script, que también se corta. */
const TODAS = (() => { const src = ['app.html'].map((f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8')).join('\n'); const out = new Set(ESCRIBE.concat(['merma_puedo']));
  (src.match(/['"][a-z][a-z0-9_]{3,60}_(directo|base|pantalla|marcar|portal|efectos|rendicion|bono|cobro|entrega|pedido|bolsa|aviso)[a-z0-9_]*['"]/g) || []).forEach((x) => out.add(x.slice(1, -1)));
  (src.match(/rpc\/([a-z][a-z0-9_]+)/g) || []).forEach((x) => out.add(x.slice(4)));
  (src.match(/_redEfRpc\('([a-z0-9_]+)'/g) || []).forEach((x) => out.add(x.slice(11, -1)));
  return [...out]; })();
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
  if (!process.env.SBSES) throw new Error('falta SBSES (una sesión de prueba del usuario)');
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  const br = await pw[NAV].launch();
  const movil = ANCHO < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.clock.install({ time: hora(process.env.INICIO || '08:00') });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:${JSON.stringify(process.env.ROL || 'equipo')},nombre:${JSON.stringify(NOMBRE)},ts:Date.now(),tabs:['ruta','pedidos','pedidoshome','mireparto','reparto']}));localStorage.setItem('maleu_ruta',JSON.stringify({_v:'v2-row-keyed',entregas:[],entregados:{},cobrados:{},propinas:{},syncQueue:[],rutHechas:[{key:'Home|99999',dia:${JSON.stringify(DIA)},ts:Date.now(),conf:4102444800000,ped:{h:'Home',id:'99999',c:'Cliente de prueba',l:'1',es:'Entregado',$:12345,p:[{a:'AdO1LAr',q:2},{a:'F',q:3}]}}],ts:Date.now()}));}catch(e){}
    window.__toasts=[]; window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,300));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,300));};
    try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU, TODAS));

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
      /* SIM_RPC=<rpc>=<archivo.json>: esa RPC contesta el archivo (una migración todavía sin aplicar). */
      const sim = (process.env.SIM_RPC || '').split('=');
      if (sim[0] === n && sim[1]) return r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(sim.slice(1).join('='), 'utf8') });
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

  const pg = await ctx.newPage();
  const quieto = async (ms) => { const t0 = Date.now(); let q = 0; while (Date.now() - t0 < (ms || 90000)) { if (est.vuelo === 0) { if (++q >= 4) return true; } else q = 0; await T(400); } return false; };
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
  await ctx.clock.setSystemTime(hora('10:00'));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function' && typeof SESSION !== 'undefined' && !!SESSION, null, { timeout: 120000 });
  await T(2500);
  await pg.evaluate(() => { window.__toasts = []; ['showToast', 'toast'].forEach((n) => { const f = window[n]; if (typeof f !== 'function' || f.__env) return;
    const g = function (m) { try { window.__toasts.push(String(m).replace(/<[^>]+>/g, '').slice(0, 240)); } catch (e) {} return f.apply(this, arguments); }; g.__env = 1; try { window[n] = g; } catch (e) {} }); go('ruta'); });
  await T(4000); await quieto();
  await pg.evaluate(() => { try { if (typeof rutSetTab === 'function') rutSetTab('ruta'); } catch (e) {} try { rutRenderRuta(); } catch (e) {} });
  await T(2500); await quieto(); await pg.evaluate(() => { try { rutRenderRuta(); } catch (e) {} }); await T(1500);
  await pg.evaluate(() => { if (!document.querySelector('#pg-ruta .rtc-hechas') && typeof toggleRutaListaModo === 'function') toggleRutaListaModo(); }); await T(2500); await quieto();
  const hechas = await pg.evaluate(() => { const h = document.querySelector('#pg-ruta .rtc-hechas'); return h ? h.innerText.replace(/\n+/g, ' | ') : null; });
  nota('YA ENTREGADAS: ' + hechas);
  if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-recorrido.png'), fullPage: true });
  chk('Recorrido muestra «Ya entregadas hoy»', !!hechas, await pg.evaluate(() => document.querySelector('#pg-ruta') && document.querySelector('#pg-ruta').innerText.replace(/\n+/g, ' | ').slice(0, 600)));
  const btn = await pg.evaluate(() => { const b = [].find.call(document.querySelectorAll('#pg-ruta .rtc-mal-b'), (x) => x.getClientRects().length); if (!b) return null; const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: b.textContent.trim() }; });
  nota('botón: ' + JSON.stringify(btn) + ' · merma_puedo=' + (await pg.evaluate(() => typeof _MERMA_YO === 'undefined' ? 'sin' : _MERMA_YO)));
  if (process.env.ESPERA_NO) {
    chk('un ' + process.env.ROL + ' NO ve «Llegó mal»', !btn, btn);
    const ab = await pg.evaluate(() => { try { stMermaAbrir({ abbr: 'AdO1LAr' }); } catch (e) { return 'err ' + e.message; } const o = document.getElementById('merOv'); return o && !o.hidden ? 'abrió' : 'no abrió'; });
    chk('y la merma no se le abre aunque la llame', ab === 'no abrió', ab);
  } else {
    chk('El repartidor ve «Llegó mal» (44 px de alto)', btn && btn.h >= 44, btn);
    const tap = async (sel, txt) => {
      const ok = await pg.evaluate(([sel, txt]) => { document.querySelectorAll('[data-ens]').forEach((e) => e.removeAttribute('data-ens'));
        const el = [].find.call(document.querySelectorAll(sel), (x) => x.getClientRects().length && (!txt || x.textContent.indexOf(txt) >= 0)); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.setAttribute('data-ens', '1'); return true; }, [sel, txt]);
      if (!ok) return false; await T(300); const bb = await pg.locator('[data-ens="1"]').boundingBox(); if (!bb) return false;
      await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + Math.min(bb.height / 2, 22)); await T(900); await quieto(); await T(600); return true; };
    chk('toca «Llegó mal»', await tap('#pg-ruta .rtc-mal-b'));
    const elige = await pg.evaluate(() => { const o = document.getElementById('rutMalOv'); return o && !o.hidden ? o.innerText.replace(/\n+/g, ' | ') : null; });
    nota('ELEGIR: ' + elige);
    if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-elegir.png') });
    chk('pregunta qué llegó mal, con los productos del pedido', elige && /Arbosana/.test(elige) && /Franui/.test(elige), elige);
    chk('elige el aceite', await tap('#rutMalOv .stmerma-b', 'Arbosana'));
    await T(2500); await quieto();
    const form = await pg.evaluate(() => { const o = document.getElementById('merOv'); return o && !o.hidden ? { t: o.innerText.replace(/\n+/g, ' | '), mot: (document.getElementById('merMot') || {}).value } : null; });
    nota('FORM: ' + JSON.stringify(form));
    if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-merma.png') });
    chk('abre la merma con el motivo ya escrito', form && /llegó mal/.test(form.mot || '') && /Ustariz|depósito/i.test(form.t), form);
    await tap('#merOv .mer-tipo', 'Se tira');
    const n0 = est.escr.length;
    chk('toca «Guardar la merma»', await tap('#merOv .mer-ok'));
    await T(2000); await quieto();
    const w = est.escr.slice(n0).concat(est.fallidas).filter((x) => x.rpc === 'merma_directo');
    nota('merma_directo: ' + JSON.stringify(w.map((x) => [x.usu, x.ok, x.resp])).slice(0, 600));
    chk('la merma entra en la base, a nombre de ' + USU, w.length === 1 && w[0].ok && w[0].usu === USU, w.map((x) => x.resp));
    const ts = await pg.evaluate(() => window.__toasts.slice(-3));
    nota('carteles: ' + JSON.stringify(ts));
    chk('le dice «Listo: 1 … sale de … como merma pérdida»', ts.some((t) => /Listo: 1 .*merma pérdida/.test(t)), ts);
    if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-listo.png') });
  }
  chk('cero errores de consola', !err.length, err);
  console.log('=== ' + ok + ' ok · ' + mal + ' mal · escrituras ' + est.escr.length + ' entraron, ' + est.fallidas.length + ' rechazadas · afuera ' + est.afuera.length + ' (ninguno llegó)');
  await br.close();
})().catch((e) => { console.error('FALLÓ:', e); process.exit(1); });
