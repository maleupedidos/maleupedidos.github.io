/* COMPRAS › CARNE › «CARGAR EL REMITO» CON FOTO (10/12/2026, caja j3b).
     PW=<playwright-core> SBSES=<sesion_prueba.py de luqui> BASE=<app.html> [W=390] [FOTO=<remito.webp>]
     node _tools/pruebas/probar_remito_foto.js
   Con la marca de prueba (`maleu_remito_prueba`) la función `leer-remito` devuelve la lectura SIMULADA del remito
   0002-00000196 de Carmín: la prueba llega de punta a punta (botón → foto → función de verdad → formulario lleno) sin la
   clave y sin gastar. Comprueba lo que Lucas ve: los kilos y el precio de cada corte llenos con el importe EMPAREJADO
   (no el del renglón: en el papel están corridos), la suma $1.057.806 y el aviso del total ambiguo, la morcilla
   mandada a su OC, y que no se guardó nada (no se toca «Confirmar»; la guarda de solo lectura corta igual).
   La otra dirección: sin la marca y sin la clave enchufada, el botón NO aparece (Lucas no ve una función a medias). */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const path = require('path');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', W = Number(process.env.W || 390);
const FOTO = process.env.FOTO || path.join(__dirname, '..', '..', '..', 'estancias', '_tools', 'remito', 'carmin_0002-00000196_2026-12-10.webp');
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c) ok++; else mal++; console.log('  ' + (c ? 'ok ' : 'MAL') + '  ' + n + (d !== undefined ? '  ' + JSON.stringify(d).slice(0, 400) : '')); };

async function abrir(br, prueba) {
  const ctx = await br.newContext(W < 800 ? { viewport: { width: W, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));`
    + (prueba ? `localStorage.setItem('maleu_remito_prueba','1');` : `localStorage.removeItem('maleu_remito_prueba');`)
    + `}catch(e){} window.alert=function(){}; window.prompt=function(){return null;}; window.confirm=function(){return true;};` + sbses(process.env.SBSES, 'luqui', []));
  const pg = await ctx.newPage(); const err = []; pg.on('pageerror', (e) => err.push(e.message.slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(2500);
  await pg.evaluate(() => go('busqueda')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => abaSwitchTab('nuevo'));
  await pg.waitForFunction(() => typeof abaCc !== 'undefined' && abaCc.data && (abaCc.data.cortes || []).length > 0, null, { timeout: 90000 });
  const prov = await pg.evaluate(() => {
    const s = document.getElementById('npProv'), o = [...s.options].find((x) => /carm/i.test(x.value));
    if (!o) return '';
    s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return o.value;
  });
  await pg.waitForTimeout(800);
  await pg.evaluate(() => abaCcAbrir('', 'factura'));
  await pg.waitForSelector('#abaCcFormIn', { timeout: 15000 });
  await pg.waitForFunction(() => _abaRm.clave !== null, null, { timeout: 15000 }).catch(() => null);
  await pg.waitForTimeout(500);
  return { ctx, pg, err, prov };
}

(async () => {
  const br = await pw.chromium.launch();
  /* 1) Sin la marca y sin la clave: no hay botón. */
  let s = await abrir(br, false);
  const sin = await s.pg.evaluate(() => ({ clave: _abaRm.clave, btn: !!document.getElementById('abaRmBtn'), titulo: (document.querySelector('#abaCcFormIn .pago-form-title') || {}).textContent }));
  chk('sin la clave (todavía no está) el formulario se abre sin el botón de la foto', sin.clave === false && !sin.btn && /Factura de carne/.test(sin.titulo || ''), sin);
  await s.ctx.close();

  /* 2) Con la marca de prueba: foto → función → formulario lleno. */
  s = await abrir(br, true);
  const { pg, err, prov } = s;
  console.log('     proveedor elegido: ' + prov);
  chk('el proveedor de carne es Carmín', /carm/i.test(prov), prov);
  const btn = await pg.$('#abaRmBtn');
  const anchoForm = await pg.evaluate(() => document.getElementById('abaCcFormIn').getBoundingClientRect().width);
  chk('el botón «Sacale una foto al remito» está, a lo ancho del formulario', !!btn && (await btn.boundingBox()).width > anchoForm * 0.9, btn && [await btn.boundingBox(), anchoForm]);
  await pg.setInputFiles('#abaRmIn', FOTO);
  await pg.waitForSelector('#abaRmRes', { timeout: 60000 }).catch(() => null);
  const v = await pg.evaluate(() => {
    /* Todo del DOM: `abaCcForm` leído desde window es la copia que el fusionado publicó al arrancar (null). */
    const kgIn = [...document.querySelectorAll('.cc-kg')].filter((i) => i.value).map((i) => [i.getAttribute('aria-label'), i.value, i.closest('.cc-lin').querySelector('.cc-pr').value]);
    return { kgIn, res: (document.getElementById('abaRmRes') || {}).innerText || '', total: (document.getElementById('abaCcTotal') || {}).textContent,
             fecha: (document.getElementById('abaCcFecha') || {}).value, nota: (document.getElementById('abaCcNota') || {}).value,
             bloq: (window.__bloqueados || []).filter((x) => /carne|compra|factura|remito|oc_recibir|recib/i.test(x)) };
  });
  console.log('     ' + JSON.stringify(v.kgIn));
  const esp = [['Colita', '16,98', '19500'], ['Entraña', '11,76', '27800'], ['Lomo', '8,82', '26400'], ['Vac', '8,1', '18200']];
  esp.forEach((e) => {
    const r = v.kgIn.find((x) => x[0].indexOf(e[0]) >= 0);
    chk(e[0] + ': ' + e[1] + ' kg a $' + e[2] + ' (el importe emparejado, no el del renglón)', !!r && r[1] === e[1] && r[2] === e[2], r || v.kgIn);
  });
  chk('solo esos 4 cortes llenos (la morcilla no entra como carne)', v.kgIn.length === 4, v.kgIn.length);
  chk('el «A pagar» del formulario es $1.057.806 − la morcilla = $1.038.306', /1\.038\.306/.test(v.total || ''), v.total);
  chk('arriba dice la suma $1.057.806 y que el total escrito se lee de dos formas', /1\.057\.806/.test(v.res) && /1\.059\.806 o \$1\.057\.806/.test(v.res), v.res);
  chk('la morcilla va a su OC, con su importe (sin el «Carnes — »)', !/Carnes —/.test(v.res) && /Morcilla[^\n]*3 u[^\n]*19\.500[^\n]*OC/i.test(v.res), v.res);
  chk('se avisa que es una lectura de prueba', /LECTURA DE PRUEBA/.test(v.res), v.res.slice(0, 80));
  chk('fecha y nota del remito', v.fecha === '10/12/2026' && /0002-00000196/.test(v.nota), [v.fecha, v.nota]);
  chk('no se intentó escribir ninguna compra (no se tocó Confirmar)', v.bloq.length === 0, v.bloq);
  /* (v1584, Organizador CRM) los tres de la prueba en pantalla */
  const x = await pg.evaluate(() => {
    const cu = (document.getElementById('abaRmCuadre') || {}).textContent || '';
    const ocTxt = ((document.getElementById('abaRmRes') || {}).innerText || '').match(/OC-\d+/);
    const oc = ocTxt ? (busqueda.ocs || []).find((o) => o.oc === ocTxt[0] && /morcilla/i.test(o.prod || '')) : null;
    const nombres = [...document.querySelectorAll('#abaCcFormIn .cc-lin-n')].map((e) => e.textContent);
    const plegado = document.querySelector('#abaCcFormIn details.cc-novino');
    const visibles = [...document.querySelectorAll('#abaCcFormIn .cc-lins > .cc-lin')].map((e) => e.querySelector('.cc-kg').value);
    return { cu, oc: ocTxt && ocTxt[0], est: oc && oc.est, dif: nombres.filter((n) => /\bdif\b/i.test(n)), plegado: plegado ? plegado.querySelector('summary').textContent : '', abierto: plegado && plegado.open, visibles };
  });
  chk('la morcilla nombra la OC ABIERTA (OC-10174), no la recibida (OC-2968)', x.oc === (process.env.OC_ABIERTA || 'OC-10174'), [x.oc]);
  chk('debajo del total: «Carne $1.038.306 + Morcilla $19.500 (OC) = $1.057.806 = el total del papel ✓»', /Carne \$1\.038\.306 \+ Morcilla \$19\.500 \(OC-\d+\) = \$1\.057\.806 = el total del papel ✓/.test(x.cu), x.cu);
  chk('ningún «DIF Remito…» como corte', x.dif.length === 0, x.dif);
  chk('arriba solo lo que vino (4), lo que no vino plegado', x.visibles.length === 4 && x.visibles.every((k) => k) && /Cortes que no vinieron \(\d+\)/.test(x.plegado) && !x.abierto, x);
  const desb = await pg.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('#abaCcFormIn *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1; }).length; });
  chk('nada del formulario se sale de la pantalla a ' + W, desb === 0, desb);
  chk('sin errores de JS', err.length === 0, err);
  await pg.screenshot({ path: process.env.SHOT || path.join(require('os').tmpdir(), 'remito_' + W + '.png'), fullPage: false });
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
