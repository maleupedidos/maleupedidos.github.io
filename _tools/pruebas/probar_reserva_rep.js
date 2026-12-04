/* LA RESERVA DE UN REPRESENTANTE EN ARMADO Y EN EL RECORRIDO (1062, 4/12/2026).
     PW=<playwright-core> [CHROME=<chrome.exe>] SBSES=<sesion.json> BASE=http://localhost:8187/app.html [APP=<otro app.html>] [ANCHO=390]
       node probar_reserva_rep.js
   Con los datos reales (solo lectura: la guarda de sbses_guarda.js corta toda escritura). Un pedido Red «Mercadería de X
   (a asignar)» aparta lo que el representante ya se llevó: Armado dice «No armar: ya la tiene X» (sin botones) y no lo
   cuenta como bolsa; el Recorrido no lo trae como parada; RUTA no lo lista. Con APP=<el app.html de antes> tiene que dar
   rojo (la prueba agarra el bug). Sin nombres de clientes en el archivo: todo sale de lo que trae la base. */
'use strict';
const fs = require('fs');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', ANCHO = Number(process.env.ANCHO || 390);
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const RX = /mercader[ií]a de .+\(a asignar\)/i;
(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES');
  const br = await pw.chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await br.newContext(ANCHO < 500 ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Argentina/Buenos_Aires' }
                                              : { viewport: { width: ANCHO, height: 900 }, timezoneId: 'America/Argentina/Buenos_Aires' });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',nombre:'Tadeo Ustariz',ts:Date.now()}));}catch(e){}
    window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SBSES, 'tadeo', []));
  /* mv_recorrido_extra no es *_pantalla: se lee por fuera de la guarda, sin escribir nada. */
  await ctx.route(/\/rest\/v1\/rpc\/mv_recorrido_extra/, async (r) => { const res = await r.fetch(); r.fulfill({ response: res }); });
  if (process.env.APP) { const html = fs.readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
  const pg = await ctx.newPage();
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 120000 });
  await T(2500);
  await pg.evaluate(() => go('ruta'));
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('armadoView'), null, { timeout: 120000 });
  /* RUTA (las globales de la sub-app no se ven desde window: se mira la pantalla). Para Red, la bolsa es del día `fe`
     (hoy): sin el arreglo, la reserva salía como la bolsa de su representante. */
  await pg.evaluate(() => switchTab('ruta'));
  await pg.waitForFunction(() => { const v = document.getElementById('rutaView'); return v && v.innerText.trim().length > 40; }, null, { timeout: 90000 }).catch(() => {});
  await T(2500);
  const ruta = await pg.evaluate(() => (document.getElementById('rutaView') || {}).innerText || '');
  chk('RUTA: la reserva no aparece (' + ruta.length + ' caracteres mirados)', ruta.length > 40 && !RX.test(ruta), (ruta.match(/.{0,80}a asignar.{0,40}/i) || [ruta.slice(0, 200)])[0]);
  await pg.evaluate(() => switchTab('armado'));
  await T(1500);
  const arm = await pg.evaluate(() => { const L = document.getElementById('armadoList'); const av = L ? L.querySelectorAll('.arm-reserva') : [];
    return { txt: L ? L.innerText : '', avisos: [...av].map((x) => x.innerText.replace(/\s+/g, ' ')), botones: [...av].reduce((n, x) => n + x.querySelectorAll('button').length, 0),
      redCards: [...(L ? L.querySelectorAll('.armado-cards') : [])].map((x) => x.innerText.replace(/\s+/g, ' ')).filter((t) => /Rama/.test(t)) }; });
  console.log('         aviso: ' + JSON.stringify(arm.avisos));
  chk('Armado: «No armar: ya la tiene …» con la reserva, sin botones', arm.avisos.length >= 1 && /^No armar: ya la tiene /.test(arm.avisos[0]) && arm.botones === 0, arm.avisos);
  chk('Armado: la reserva no es una bolsa para armar (ningún bloque de Red con ella)', !arm.redCards.some((t) => /a asignar/i.test(t)), arm.redCards);
  await pg.screenshot({ path: process.env.OUT ? process.env.OUT + '/armado_' + ANCHO + '.png' : 'armado_' + ANCHO + '.png' });
  await pg.evaluate(() => switchTab('viernes'));
  const armo = await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') || /terminado|nada/i.test((document.getElementById('mvBody') || {}).innerText || ''), null, { timeout: 120000 }).then(() => true).catch(() => false);
  await T(1500);
  const mv = await pg.evaluate(() => ({ txt: (document.getElementById('mvBody') || {}).innerText || '', peds: ((window._mv && _mv.d && _mv.d.pedidos) || []).map((p) => p.k + ' ' + p.c) }));
  chk('Recorrido: armado (' + mv.peds.length + ' pedidos en el día)', armo);
  chk('Recorrido: la reserva no es una parada ni un pedido', !mv.peds.some((t) => RX.test(t)) && !RX.test(mv.txt) && !/Rama \(/.test(mv.txt), mv.peds.filter((t) => RX.test(t)));
  chk('sin errores de página', !err.length, err);
  console.log((mal ? 'MAL ' : 'OK ') + ok + ' ok · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
