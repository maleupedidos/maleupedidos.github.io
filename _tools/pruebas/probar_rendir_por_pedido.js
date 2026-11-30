/* COBRANZA › REPRESENTANTES: «LO RECIBÍ» POR RENGLÓN (30/11/2026, caso Lourdes: lo de Sara por transferencia, lo de Jaime
   todavía no). WebKit a 390 con toques. ruta.html suelta, los pedidos INVENTADOS (PRUEBA, 990011 y 990012) y la base
   SIMULADA con page.route: no se escribe nada real. Lo que exige:
     1. Con dos pedidos en mano, cada renglón tiene «Lo recibí» (44 px de alto o más no: 36, es secundario) adentro de los 390.
     2. «Lo recibí» del SEGUNDO → el cuadro trae solo ese pedido, sin medio elegido (el botón trabado lo dice); «Me lo
        transfirió» → Galicia sola (es la única para clientes) → Registrar → red_rendir_pedidos con pedidos [ese], ese monto
        y cuenta galicia. La tarjeta queda con el OTRO y su monto.
     3. «Lo recibí» del que queda → «En mano» → quién → Registrar → red_cobro_directo (cobrarVendedorRed) con ef = su monto
        y pedidosMano [ese] (la 944). La tarjeta se va.
     4. El «Sí» del total sigue: con los dos, manda cobrarVendedorRed SIN pedidosMano (como siempre).
   PW=<playwright-core> BASE=http://localhost:8171 node probar_rendir_por_pedido.js   (MOTOR=chromium para comparar) */
'use strict';
const fs = require('fs'), path = require('path');
/* numAR vive en el panel: en el ERP fusionado está; en ruta.html suelta no. Se inyecta EL MISMO texto del panel. */
const PANEL = fs.readFileSync(path.join(__dirname, '..', '..', '_src', 'panel.src.html'), 'utf8');
const NUMAR = PANEL.slice(PANEL.indexOf('window.numAR=function'), PANEL.indexOf('function prNum('));
const pw = require(process.env.PW || 'playwright-core');
const BASE = (process.env.BASE || 'http://localhost:8171') + '/ruta.html?standalone=1&prueba=1';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let bien = 0, mal = 0;
const chk = (t, ok, x) => { ok ? bien++ : mal++; console.log((ok ? '  BIEN ' : '  MAL  ') + t + (x !== undefined && !ok ? ' · ' + JSON.stringify(x).slice(0, 500) : '')); return ok; };
const REP = 'PRUEBA Representante';
const MANO = [
  { n: '990011', cliente: 'PRUEBA Jaime', monto: 100000, pedido: 100000, propina: 6000, redondeo: 0, favor: 0, medio: 'efectivo' },
  { n: '990012', cliente: 'PRUEBA Sara', monto: 92100, pedido: 92100, propina: 0, redondeo: 0, favor: 0, medio: 'transferencia' }
];

async function correr(caso) {
  const br = await pw[process.env.MOTOR || 'webkit'].launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(`window.confirm=function(){return true;}; window.alert=function(){};` + NUMAR);
  const llamadas = [];
  await ctx.route(/__base\/rest\/v1\/rpc\/|script\.google\.com|supabase\.co/, async (route) => {
    const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    const u = route.request().url(), fn = (/rpc\/([a-z_]+)/.exec(u) || [])[1] || 'apps';
    let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
    llamadas.push({ fn, p: body.p || body });
    let r = { ok: true };
    if (fn === 'red_cobro_directo') r = { ok: true, aceptada: true, directo: true, orden: 1, total: (body.p || body).ef };
    if (fn === 'red_efectivo_pantalla') r = { ok: false };   /* que la relectura no pise el estado de la prueba */
    await route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(r) });
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '&v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof _rutRedBloqueHTML === 'function' && typeof rutManoSi === 'function', null, { timeout: 60000 });
  await T(1500);
  await pg.evaluate(([REP, MANO]) => {
    window._sbPermiso = function () { return Promise.resolve({ url: location.origin + '/__base', key: 'k', token: 't' }); };
    RUT_CTAS = [{ id: 'galicia', nombre: 'Galicia', tipo: 'digital', cli: true, def: true }, { id: 'mp', nombre: 'Mercado Pago', tipo: 'digital' }];
    _bilVivasRuta = { personas: ['Tadeo Ustariz', 'Lucas Moresco'] };
    isOnline = true;
    _rutEnMano = { ts: Date.now(), n: {}, porRep: { [REP]: MANO.map((x) => Object.assign({ rep: REP }, x)) }, tr: {}, rend: {} };
    window.__pintar = function () {
      var c = document.getElementById('__prueba');
      if (!c) { c = document.createElement('div'); c.id = '__prueba'; c.style.cssText = 'position:fixed;inset:0;z-index:250;background:#fff;overflow:auto;padding:8px;box-sizing:border-box'; document.body.appendChild(c); }
      c.innerHTML = _rutRedBloqueHTML([], { sinPend: true });
    };
    window.renderCobrosFromServer = function () { window.__pintar(); };
    rutCurrentTab = 'cobros';
    /* las capas fijas de la app (login, avisos) quedan abajo: el cuadro de la prueba es el confirmOverlay (z 300) */
    document.querySelectorAll('body *').forEach(function (e) { if (e.id === 'confirmOverlay' || e.id === '__prueba') return; var cs = getComputedStyle(e); if (cs.position === 'fixed' && Number(cs.zIndex) >= 250) e.style.display = 'none'; });
    window.__pintar();
  }, [REP, MANO]);
  const ov = '#confirmOverlay';
  const enOv = (sel) => pg.locator(ov + ' ' + sel);
  const tapTxt = async (sel, txt) => { const l = pg.locator(sel, { hasText: txt }).first(); await l.scrollIntoViewIfNeeded(); await l.tap(); await T(250); };

  if (caso === 'parcial') {
    const bs = await pg.$$eval('#__prueba .cobro-red-mano-uno', (b) => b.map((x) => { const r = x.getBoundingClientRect(); return { n: x.dataset.n, h: r.height, der: r.right, txt: x.textContent }; }));
    chk('dos «Lo recibí», uno por renglón', bs.length === 2 && bs[0].txt === 'Lo recibí', bs);
    chk('adentro de los 390', bs.every((b) => b.der <= 390), bs);
    /* 2. el de Sara, por transferencia */
    await pg.locator('#__prueba .cobro-red-mano-uno[data-n="990012"]').tap(); await T(400);
    if (process.env.DEBUG) console.log(await pg.evaluate(() => { var o = document.getElementById('confirmOverlay'); var r = o.getBoundingClientRect(); return { cls: o.className, len: o.innerHTML.length, disp: getComputedStyle(o).display, vis: getComputedStyle(o).visibility, r: [r.width, r.height], ctx: !!_rutRmCtx, padre: (o.parentElement || {}).id, padreDisp: o.parentElement ? getComputedStyle(o.parentElement).display : '' }; }), errs);
    const lista = await enOv('#rutRmLista').innerText();
    chk('el cuadro trae solo el pedido de Sara', /Sara/.test(lista) && !/Jaime/.test(lista), lista);
    const ok0 = await enOv('#rutRmOk').evaluate((b) => ({ dis: b.disabled, sum: document.getElementById('rutRmSum').textContent }));
    chk('sin medio elegido, trabado y lo dice', ok0.dis && /Cómo te lo dio/.test(ok0.sum), ok0);
    await tapTxt(ov + ' #rutRmMedio button', 'Me lo transfirió');
    const ok1 = await enOv('#rutRmOk').evaluate((b) => ({ dis: b.disabled, txt: b.textContent, sum: document.getElementById('rutRmSum').textContent, cta: (document.querySelector('#rutRmCta .on') || {}).textContent }));
    chk('Galicia sola y elegida; Registrar $92.100', !ok1.dis && ok1.cta === 'Galicia' && /92\.100/.test(ok1.txt), ok1);
    await enOv('#rutRmOk').tap(); await T(1500);
    const rr = llamadas.filter((l) => l.fn === 'red_rendir_pedidos');
    chk('red_rendir_pedidos con [990012], $92.100, galicia', rr.length === 1 && JSON.stringify(rr[0].p.pedidos) === '["990012"]' && rr[0].p.monto === 92100 && rr[0].p.cuenta === 'galicia', rr);
    const queda = await pg.locator('#__prueba .cobro-red-mano').innerText().catch(() => '');
    chk('la tarjeta queda con Jaime y su monto', /Jaime/.test(queda) && !/Sara/.test(queda) && /100\.000/.test(queda), queda);
    /* 3. el de Jaime, en efectivo */
    const unoMas = await pg.locator('#__prueba .cobro-red-mano-uno').count();
    chk('con uno solo no hay «Lo recibí» (es el «Sí»)', unoMas === 0, unoMas);
    await pg.evaluate(() => rutManoSi('PRUEBA Representante', '990011')); await T(400);
    await tapTxt(ov + ' #rutRmMedio button', 'En mano');
    await tapTxt(ov + ' #rutRmQuien button', 'Tadeo');
    await enOv('#rutRmOk').tap(); await T(2500);
    const cv = llamadas.filter((l) => l.fn === 'red_cobro_directo' || (l.fn === 'apps' && l.p.action === 'cobrarVendedorRed'));   /* suelta va a Apps Script: _ordenDirecta es del panel */
    chk('cobrarVendedorRed con ef $100.000 y pedidosMano [990011]', cv.length === 1 && cv[0].p.ef === 100000 && JSON.stringify(cv[0].p.pedidosMano) === '["990011"]', cv);
    const fin = await pg.locator('#__prueba .cobro-red-mano').count();
    chk('la tarjeta ya no tiene nada en mano', fin === 0, fin);
  } else {
    /* 4. el «Sí» del total, como siempre */
    await tapTxt('#__prueba .cobro-red-mano-si', 'Sí');
    const lista = await enOv('#rutRmLista').innerText();
    chk('el «Sí» trae los dos', /Sara/.test(lista) && /Jaime/.test(lista), lista);
    await tapTxt(ov + ' #rutRmQuien button', 'Tadeo');
    await enOv('#rutRmOk').tap(); await T(2500);
    const cv = llamadas.filter((l) => l.fn === 'red_cobro_directo' || (l.fn === 'apps' && l.p.action === 'cobrarVendedorRed'));   /* suelta va a Apps Script: _ordenDirecta es del panel */
    chk('cobrarVendedorRed con ef $192.100 y SIN pedidosMano', cv.length === 1 && cv[0].p.ef === 192100 && !('pedidosMano' in cv[0].p), cv);
  }
  chk('sin errores de JS', !errs.length, errs);
  await br.close();
}
(async () => {
  for (const c of ['parcial', 'total']) { console.log('== ' + c); await correr(c); }
  console.log(`\n${bien} bien · ${mal} mal`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
