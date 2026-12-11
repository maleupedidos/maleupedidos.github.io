/* EL DÍA DE UN REPRESENTANTE EN MI PORTAL, CON ESCRITURA QUE SE DESHACE (11/12/2026, Backend, pedido del Organizador).
   Misma base que ensayo_viernes_escribe.js: toda RPC va al seco (una transacción que termina en RAISE), nada sale a la red.
   SBSES=<sesion_prueba.py crear … <usu> vendedor> USU=lou NOMBRE="…" PW=… SECO=…/seco_ensayo.py BASE=http://localhost:8181/app.html
   [GOLOSA=<nombre del cliente cuya Torta Golosa lleva otro>] node _tools/pruebas/portal_dia_escribe.js
   Mira «Hoy entregás», abre cada pedido (qué lleva la bolsa), toca «Entregado» y lo que aparece para cobrar. */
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
  'facturas_de_pedido', 'mv_recorrido_extra', 'catalogo_ruta', 'casa_es_nueva', 'tienda_llegadas']);
const esLectura = (n) => (LEE.test(n) || LEE_N.has(n) || /^(red_bono_portal|red_bolsa_de_pedido|catalogo_red)$/.test(n)) && !/directo/.test(n);
const ESCRIBE = ['mv_tildar', 'mv_orden', 'mv_bolsa_espera', 'mv_adelantar', 'mv_quien_busca', 'red_bolsa_directo', 'contar_y_recibir_directo',
  'compra_recibir_directo', 'stock_traspaso_directo', 'pedido_salida_corregir_directo', 'carne_pedido_marcar', 'merma_directo',
  'stock_contar_directo', 'pedido_cobrar_directo', 'pedido_entregar_directo', 'marcar_entregado_directo'];

/* Toda RPC que el ERP nombra en su código: la guarda de la página las deja salir y `ctx.route` las manda TODAS al seco
   (ninguna llega a la base). Sin esto la guarda cortaba las del portal y caían a Apps Script, que también se corta. */
const TODAS = (() => { const src = ['app.html'].map((f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8')).join('\n'); const out = new Set(ESCRIBE);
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
  if (!process.env.SBSES) throw new Error('falta SBSES (estancias/scripts/migraciones/sesion_prueba.py crear … luqui)');
  if (OUT) fs.mkdirSync(OUT, { recursive: true });

  const br = await pw[NAV].launch();
  const movil = ANCHO < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.clock.install({ time: hora(process.env.INICIO || '08:00') });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'vendedor',nombre:${JSON.stringify(NOMBRE)},ts:Date.now(),tabs:['miportal']}));localStorage.setItem('maleu_red_session',JSON.stringify({ok:true,nombre:${JSON.stringify(NOMBRE)},usuario:${JSON.stringify(USU)},wa:'',aliasMp:'',comision:17,barrios:[],partido:'',localidad:''}));}catch(e){}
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

  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage();
  const quieto = async (ms) => { const t0 = Date.now(); let q = 0; while (Date.now() - t0 < (ms || 90000)) { if (est.vuelo === 0) { if (++q >= 4) return true; } else q = 0; await T(400); } return false; };
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
  await ctx.clock.setSystemTime(hora('10:00'));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function' && typeof SESSION !== 'undefined' && !!SESSION, null, { timeout: 120000 });
  await T(2500);
  await pg.evaluate(() => { window.__toasts = []; ['showToast', 'toast', 'redToast'].forEach((n) => { const f = window[n]; if (typeof f !== 'function' || f.__env) return;
    const g = function (m) { try { window.__toasts.push(String(m).replace(/<[^>]+>/g, '').slice(0, 240)); } catch (e) {} return f.apply(this, arguments); }; g.__env = 1; try { window[n] = g; } catch (e) {} }); go('miportal');
    const tb = document.getElementById('redToastBox'); window.__carteles = []; if (tb) new MutationObserver(() => { if (tb.textContent) window.__carteles.push(tb.textContent.slice(0, 200)); }).observe(tb, { childList: true, characterData: true, subtree: true }); });
  const cargo = await pg.waitForFunction(() => { const v = document.querySelector('#pg-miportal #mview-inicio'); return v && /Hoy entregás|No tenés entregas/.test(v.innerText); }, null, { timeout: 120000 }).then(() => true).catch(() => false);
  if (!chk('Mi Portal carga «Hoy entregás»', cargo)) { nota('PANTALLA: ' + (await pg.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 1200)))); nota('afuera: ' + JSON.stringify(est.afuera) + ' lecturas: ' + [...est.lect.keys()].map((k) => k.split('|')[0]).join(',') + ' errSeco: ' + (est.errSeco || '')); if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-nocargo.png') }); await br.close(); process.exit(1); }
  const lista = () => pg.evaluate(() => { const h = [].find.call(document.querySelectorAll('#pg-miportal .card, #pg-miportal section, #pg-miportal div'), (x) => /^Hoy entregás/.test((x.innerText || '').trim()) && x.querySelectorAll('button').length);
    return h ? h.innerText.replace(/\n+/g, ' | ') : null; });
  const L0 = await lista(); nota('HOY: ' + L0);
  if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-hoy.png'), fullPage: true });
  /* Toca de verdad (touch) el elemento que marca `fn` en la página (data-ens). */
  const tap = async (fn, arg) => {
    const hay = await pg.evaluate(([src, arg]) => { document.querySelectorAll('[data-ens]').forEach((e) => e.removeAttribute('data-ens'));
      const el = (new Function('arg', 'return (' + src + ')(arg)'))(arg); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.setAttribute('data-ens', '1'); return true; }, [fn.toString(), arg]);
    if (!hay) return false; await T(300);
    const bb = await pg.locator('[data-ens="1"]').boundingBox(); if (!bb) return false;
    await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + Math.min(bb.height / 2, 22)); await T(900); await quieto(); await T(600); return true;
  };
  const filas = await pg.evaluate(() => [].map.call(document.querySelectorAll('#ent-card .hy-fila'), (f) => ({ n: ((f.querySelector('.hy-n') || {}).textContent || '').trim(), ok: f.classList.contains('ok') })));
  nota('pedidos de hoy: ' + filas.map((f) => f.n + (f.ok ? ' ✓' : '')).join(' · '));
  chk('tiene pedidos para entregar hoy', filas.length > 0, filas);
  for (const f of filas.filter((x) => !x.ok)) {
    const nom = f.n;
    /* 1) Qué lleva: el nombre abre el pedido. */
    await tap((nom) => [].find.call(document.querySelectorAll('#ent-card .hy-fila'), (x) => ((x.querySelector('.hy-n') || {}).textContent || '').trim() === nom).querySelector('.hy-q'), nom);
    await T(1500);
    const ped = await pg.evaluate(() => { const pg = document.querySelector('#pg-miportal .mview:not(.hidden), #pg-miportal [id^=mview-]:not(.hidden)'); return ((pg || document.querySelector('#pg-miportal')).innerText || '').replace(/\n+/g, ' | ').slice(0, 1600); });
    nota('PEDIDO ' + nom + ': ' + ped.slice(0, 900));
    if (process.env.GOLOSA && nom === process.env.GOLOSA) {
      if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-pedido-golosa.png'), fullPage: true });
      const g = (ped.match(/[^|]*Golosa[^|]*(\|[^|]*){0,2}/i) || [''])[0];
      nota('  la Golosa: ' + g);
      chk('la Torta Golosa de ' + nom + ' dice que la lleva Tadeo', /lleva Tadeo/i.test(g), g);
    }
    await pg.evaluate(() => setMainTab('hoy')); await T(1500); await quieto();
    /* 2) «Entregado». */
    const n0 = est.escr.length;
    const t1 = await tap((nom) => { const x = [].find.call(document.querySelectorAll('#ent-card .hy-fila'), (x) => ((x.querySelector('.hy-n') || {}).textContent || '').trim() === nom); return x && x.querySelector('button.hy-bt'); }, nom);
    if (!chk('«Entregado» de ' + nom + ' se puede tocar', t1)) continue;
    await T(1500); await quieto();
    const esc = est.escr.slice(n0).map((w) => w.rpc + (w.ok ? '' : ' (rechazada)'));
    nota('  confirms ' + JSON.stringify(await pg.evaluate(() => window.__confirms.splice(0))) + ' toasts ' + JSON.stringify(await pg.evaluate(() => window.__toasts.splice(0))) + ' carteles ' + JSON.stringify(await pg.evaluate(() => (window.__carteles || []).splice(0))));
    chk('«Entregado» de ' + nom + ' escribe en la base: ' + esc.join(', '), esc.length > 0 && esc.every((x) => !/rechazada/.test(x)), est.fallidas.slice(-2).map((w) => [w.rpc, w.resp]));
    const marc = await pg.evaluate((nom) => { const x = [].find.call(document.querySelectorAll('#ent-card .hy-fila'), (x) => ((x.querySelector('.hy-n') || {}).textContent || '').trim() === nom); return !!(x && x.classList.contains('ok')); }, nom);
    chk('queda marcado «Entregado» en Hoy', marc);
    /* 3) El cobro: «Me pagó en efectivo» en la fila de ese cliente → el cuadro → justo → Guardar. */
    const n1 = est.escr.length;
    const t2 = await tap((nom) => { const b = [].filter.call(document.querySelectorAll('#pg-miportal button'), (b) => b.getClientRects().length && /^Me pagó en efectivo$/.test(b.textContent.trim()));
      /* El botón cuya fila (el ancestro más chico con UN solo «Me pagó en efectivo») tiene el nombre. */
      return b.find((b) => { let r = b; while (r && r.parentElement) { r = r.parentElement; if ([].filter.call(r.querySelectorAll('button'), (x) => /^Me pagó en efectivo$/.test(x.textContent.trim())).length > 1) return false; if ((r.innerText || '').indexOf(nom) >= 0) return true; } return false; }); }, nom);
    for (let i = 0; i < 10 && !(await pg.evaluate(() => [].some.call(document.querySelectorAll('#pg-miportal button'), (b) => b.getClientRects().length && /^Me pagó en efectivo$/.test(b.textContent.trim())))); i++) await T(500);
    if (!chk('«Me pagó en efectivo» de ' + nom + ' aparece y se puede tocar', t2, await pg.evaluate(() => [].map.call(document.querySelectorAll('#pg-miportal button'), (b) => b.textContent.trim()).filter((t) => /pag|transf/i.test(t)).slice(0, 12)))) continue;
    const cuadro = await pg.evaluate(() => ((document.getElementById('redCuadroOv') || {}).innerText || '').replace(/\n+/g, ' | ').slice(0, 500));
    nota('  cuadro: ' + cuadro);
    await tap(() => { const o = document.getElementById('redCuadroOv'); return o && [].find.call(o.querySelectorAll('button'), (b) => /redCuadroBil\(/.test(b.getAttribute('onclick') || '')); });
    const g2 = await tap(() => { const b = document.getElementById('redCuadroOk'); return b && !b.disabled ? b : null; });
    if (!g2) nota('  el cuadro no dejó guardar: ' + await pg.evaluate(() => ((document.getElementById('redCuadroOv') || {}).innerText || '').replace(/\n+/g, ' | ').slice(0, 400)));
    await T(1500); await quieto();
    const esc2 = est.escr.slice(n1).map((w) => w.rpc + (w.ok ? '' : ' (rechazada)'));
    chk('el cobro de ' + nom + ' se guarda: ' + esc2.join(', '), g2 && esc2.length > 0 && esc2.every((x) => !/rechazada/.test(x)), est.fallidas.slice(-2).map((w) => [w.rpc, w.resp]));
    const fila = await pg.evaluate((nom) => { const r = [].find.call(document.querySelectorAll('#pg-miportal .cb-fila, #pg-miportal [class*=cob] *'), (x) => (x.innerText || '').indexOf(nom) === 0 && x.getClientRects().length); return r ? r.innerText.replace(/\n+/g, ' | ').slice(0, 200) : ''; }, nom);
    nota('  fila de cobro: ' + fila);
    if (OUT) await pg.screenshot({ path: path.join(OUT, USU + '-cobrado-' + filas.indexOf(f) + '.png'), fullPage: true });
  }
  nota('LISTA AL FINAL: ' + await lista());
  chk('cero errores de consola', !err.length, err);
  console.log('=== ' + ok + ' ok · ' + mal + ' mal · escrituras ' + est.escr.length + ' entraron, ' + est.fallidas.length + ' rechazadas · afuera ' + est.afuera.length + ' (ninguno llegó)');
  await br.close();
})().catch((e) => { console.error('FALLÓ:', e); process.exit(1); });
