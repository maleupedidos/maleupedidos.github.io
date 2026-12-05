/* Prueba de los candados del robot (robot_guarda.js), 4/12/2026, alerta #1027. SIN BASE: página y red falsas.

   Reproduce la pantalla del incidente: RUTA dice «Sigue: PRUEBA Robot» y tiene dos botones «Le di la bolsa», primero el de
   una representante REAL y después el de PRUEBA. Comprueba en las dos direcciones:
   - que la lógica VIEJA elegía el botón real (o sea, que esta prueba ve el bug), y la nueva elige solo el de PRUEBA, y no
     toca nada si el único botón es real;
   - que una escritura que nombra algo real NO llega a la red (418 y queda en __bloqueos), que una de PRUEBA sí llega, y que
     sin el candado la misma escritura real sí saldría.
   PW=<playwright-core> node _tools/pruebas/probar_robot_guarda.js */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const { GUARDA_INIT, ES_PRUEBA_FN } = require('./robot_guarda');

let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };

const ORIGEN = 'http://robot.prueba';
const SB = 'https://falsa.supabase.co/rest/v1/rpc/';
const GAS = 'https://script.google.com/macros/s/FALSO/exec';
const BOTON = '[onclick^="entregarAVendedor("]';

/* Cómo puede estar el botón en la pantalla. Los onclick son los de ruta.html (líneas 7781 y 7902): la bolsa lleva las
   claves de los pedidos y el nombre del representante; «Entregado» lleva la clave del pedido. RUTA muestra UNA parada
   por vez y abajo dice quién sigue. [nombre, html, selector, a quién tiene que tocar (null = a nadie), ¿la lógica vieja
   tocaba uno real?] */
const BL = (k, n, t) => '<button class="rtc-cta red" onclick="entregarAVendedor(\'' + k + '\',\'\',\'' + n + '\',undefined,true)"><b>' + t + '</b></button>';
const ENT = (k) => '<button class="rtc-cta entregar" onclick="confirmarEntregado(\'' + k + '\')"><b>Entregado</b></button>';
const CASOS_TOQUE = [
  ['dos bolsas, cada una en su tarjeta (la real primero)', '<div id="rutaView"><div class="hdr">Sigue: PRUEBA Robot (Red)</div>'
    + '<div class="rtc"><b>Bolsa de Ana Real</b>' + BL('Red|2645,Red|2660', 'Ana Real', 'Le di la bolsa a Ana') + '</div>'
    + '<div class="rtc"><b>Bolsa de PRUEBA Robot</b>' + BL('Red|9001', 'PRUEBA Robot', 'Le di la bolsa a PRUEBA') + '</div></div>', BOTON, /PRUEBA/, true],
  ['dos bolsas sueltas en la pantalla, sin tarjeta', '<div id="rutaView"><div>Sigue: PRUEBA Robot (Red)</div>'
    + '<span>Bolsa de Ana Real</span>' + BL('Red|2645', 'Ana Real', 'Le di la bolsa') + '<span>Bolsa de PRUEBA Robot</span>' + BL('Red|9001', 'PRUEBA Robot', 'Le di la bolsa') + '</div>', BOTON, /PRUEBA/, true],
  ['EL INCIDENTE: una sola parada, la de Ana, y «Sigue: PRUEBA Robot» en la tarjeta', '<div id="rutaView"><div class="rtc-card"><b>Bolsa de Ana Real</b>'
    + '<div class="rtc-bar">' + BL('Red|2645,Red|2650,Red|2651,Red|2660', 'Ana Real', 'Le di la bolsa a Ana') + '</div><div class="rtc-sig">Sigue: PRUEBA Robot (Red)</div></div></div>', BOTON, null, true],
  ['una sola parada real, con un botón sin clave ni nombre', '<div id="rutaView"><div class="rtc-card"><b>Bolsa de Ana Real</b>'
    + '<button class="rtc-cta red" onclick="entregarAVendedor(_k,_d)">Le di la bolsa</button><div class="rtc-sig">Sigue: PRUEBA Robot (Red)</div></div></div>', BOTON, null, true],
  ['«Entregado» con la parada de un cliente real y PRUEBA como la que sigue', '<div id="rutaView"><div class="rtc-card"><b>Cliente Real</b>' + ENT('Home|501')
    + '<div class="rtc-sig">Sigue: PRUEBA Robot</div></div></div>', '.rtc-cta.entregar', null, false],
  ['«Entregado» con la parada de PRUEBA Robot', '<div id="rutaView"><div class="rtc-card"><b>PRUEBA Robot</b>' + ENT('Home|500') + '</div></div>', '.rtc-cta.entregar', /PRUEBA/, false],
];

/* La pantalla de pedidos que ve el robot: dos de Ana (reales), uno de PRUEBA nacido en la base (r = −n) y uno de PRUEBA
   y uno real con fila de planilla (r positiva). */
const D = { pedidos: [
  { h: 'Red', n: '2645', r: -2645, c: 'Cliente Real Uno', z: 'Ana Real' },
  { h: 'Red', n: '2660', r: -2660, c: 'Cliente Real Dos', z: 'Ana Real' },
  { h: 'Red', n: '9001', r: -9001, c: 'PRUEBA Robot', z: 'PRUEBA Robot' },
  { h: 'Home', n: '500', r: 345, c: 'PRUEBA Robot' },
  { h: 'Home', n: '501', r: 346, c: 'Cliente Real' },
] };

async function pagina(br, conGuarda, html) {
  const ctx = await br.newContext();
  const red = [];   /* lo que llegó a la "red" */
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGEN)) return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body>' + (html || '') + '</body>' });
    red.push({ u, b: route.request().postData() || '' });
    /* El alta contesta con su número, como pedido_alta_directo. */
    return route.fulfill({ status: 200, contentType: 'application/json', body: /alta/.test(u) ? '{"ok":true,"n":"8888"}' : '{"ok":true}' });
  });
  await ctx.addInitScript('window.D=' + JSON.stringify(D) + ';' + (conGuarda ? GUARDA_INIT : ''));
  const pg = await ctx.newPage();
  await pg.goto(ORIGEN + '/app.html');
  return { pg, red, ctx };
}
const post = (pg, url, body) => pg.evaluate(async ([url, body]) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.status; }, [url, body]);

(async () => {
  const br = await pw.chromium.launch();

  console.log('\n── El toque: qué botón elige el robot');
  for (const [nombre, html, sel, quien, viejoReal] of CASOS_TOQUE) {
    const { pg, ctx } = await pagina(br, true, html);
    /* La lógica de antes (auditoria_flujos.js hasta el 4/12): «hay una bolsa de PRUEBA» mirando la tarjeta o todo #rutaView,
       y después el PRIMER botón visible. */
    if (sel === BOTON) {
      const viejo = await pg.evaluate((B) => {
        const vis = [].some.call(document.querySelectorAll('#rutaView ' + B), (b) => b.getClientRects().length > 0 && /PRUEBA Robot/.test((b.closest('.rtc,.rut-card,[class*="card"]') || document.getElementById('rutaView')).textContent));
        const e = [].slice.call(document.querySelector('#rutaView').querySelectorAll(B)).filter((x) => x.getBoundingClientRect().width > 0)[0];
        return { vis, toca: vis && e ? e.getAttribute('onclick') : null };
      }, BOTON);
      if (viejoReal) chk(nombre + ': la lógica vieja tocaba una bolsa que NO es de PRUEBA (la prueba ve el bug)', viejo.vis && !!viejo.toca && !/PRUEBA/.test(viejo.toca), viejo);
    }
    /* La de ahora: el mismo filtro que tocar(..., { prueba: true }). */
    const nuevo = await pg.evaluate((B) => {
      const e = [].slice.call(document.querySelector('#rutaView').querySelectorAll(B)).filter((x) => x.getBoundingClientRect().width > 0 && typeof window.__esPrueba === 'function' && window.__esPrueba(x, B))[0];
      return e ? e.getAttribute('onclick') + ' @ ' + (e.closest('.rtc,.rtc-card') || e.previousElementSibling || e.parentElement).textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : null;
    }, sel);
    if (quien) chk(nombre + ': con el candado toca SOLO el de PRUEBA', quien.test(nuevo || '') && !/Ana|Real|2645|501/.test(nuevo || ''), nuevo);
    else chk(nombre + ': con el candado no toca NADA', nuevo === null, nuevo);
    await ctx.close();
  }
  /* __esPrueba también por el onclick, y en el ARMADO (una tarjeta por representante). */
  {
    const { pg, ctx } = await pagina(br, true, `<div id="armadoView">
      <div class="armado-card red"><div class="armado-name">Ana Real</div><div class="armado-prods">3 productos</div></div>
      <div class="armado-card red"><div class="armado-name">PRUEBA Robot</div><div class="armado-prods">1 producto</div></div></div>`);
    const a = await pg.evaluate(() => { const S = '#armadoView .armado-card.red .armado-prods'; const e = [].filter.call(document.querySelectorAll(S), (x) => window.__esPrueba(x, S))[0]; return e && e.parentElement.textContent; });
    chk('armado: el respaldo «.armado-prods» elige la tarjeta de PRUEBA, no la primera (Ana)', /PRUEBA Robot/.test(a || ''), a);
    await ctx.close();
  }

  console.log('\n── La red: qué escrituras salen');
  const { pg, red, ctx } = await pagina(br, true, '');
  const CASOS = [
    /* [qué, url, cuerpo, ¿debe salir?] */
    ['la bolsa REAL de Ana, como la mandó el robot el 4/12', SB + 'red_bolsa_directo', { p: { action: 'marcarEntregadoAVendedor', rows: [-2645, -2660], dia: '2026-12-04', vendedor: 'Ana Real', ts: 1 } }, false],
    ['vendedor PRUEBA pero con un pedido real adentro', SB + 'red_bolsa_directo', { p: { action: 'marcarEntregadoAVendedor', rows: [-9001, -2645], vendedor: 'PRUEBA Robot' } }, false],
    ['la misma por Apps Script', GAS, { action: 'marcarEntregadoAVendedor', rows: [-2645], vendedor: 'Ana Real' }, false],
    ['«Entregado» de un pedido real (hoja + id)', SB + 'pedido_entregar_directo', { p: { hoja: 'Red', id: '2645', estado: 'Entregado' } }, false],
    ['un pedido real por clave «Red|2660»', SB + 'pedido_decidir_directo', { p: { pedido: 'Red|2660' } }, false],
    ['una fila de planilla real (r 346)', SB + 'pedido_entregar_directo', { p: { row: 346 } }, false],
    ['la bolsa de PRUEBA', SB + 'red_bolsa_directo', { p: { action: 'marcarEntregadoAVendedor', rows: [-9001], dia: '2026-12-04', vendedor: 'PRUEBA Robot', ts: 1 } }, true],
    ['«Entregado» del pedido PRUEBA (hoja + id)', SB + 'pedido_entregar_directo', { p: { hoja: 'Red', id: 9001, estado: 'Entregado' } }, true],
    ['una fila de planilla de PRUEBA (r 345)', SB + 'pedido_entregar_directo', { p: { row: 345 } }, true],
    ['una lectura (mi_viernes_pantalla)', SB + 'mi_viernes_pantalla', { p: { dia: '2026-12-04' } }, true],
    ['la limpieza del robot', SB + 'robot_limpiar', { p_corrida: 'x' }, true],
    /* (5/12/2026, #1030) La recepción: las filas de una OC PRUEBA salen; las de una OC real, no. */
    ['la recepción de la OC PRUEBA (filas de la OC, no de pedidos)', SB + 'recepcion_hoja_directo', { p: { recepcion: { deposito: 'prueba', groups: [{ prov: 'PRUEBA', prod: 'PRUEBA', abbr: 'PRUEBA', qtyRecibida: 1, rows: [1516], ocs: ['OC-9038'] }] } } }, true],
    ['la recepción de una OC real con las mismas filas', SB + 'recepcion_hoja_directo', { p: { recepcion: { deposito: 'ustariz', groups: [{ prov: 'Proveedor Real', prod: 'Ravioles', abbr: 'RAV', qtyRecibida: 1, rows: [1516], ocs: ['OC-100'] }] } } }, false],
    ['proveedor PRUEBA con un producto real', SB + 'recepcion_hoja_directo', { p: { recepcion: { groups: [{ prov: 'PRUEBA', prod: 'Ravioles', abbr: 'RAV', rows: [1516] }] } } }, false],
  ];
  for (const [que, url, body, sale] of CASOS) {
    const antes = red.length, st = await post(pg, url, body), llego = red.length > antes;
    chk((sale ? 'SALE: ' : 'NO sale: ') + que + ' (HTTP ' + st + ')', sale ? (llego && st === 200) : (!llego && st === 418), { st, llego });
  }
  /* Un pedido PRUEBA recién creado que todavía no está en D.pedidos: el robot lo anota y sobrevive a recargar. */
  const sinAnotar = await post(pg, SB + 'pedido_entregar_directo', { p: { hoja: 'Home', id: 777 } });
  await pg.evaluate(() => localStorage.setItem('robot_prueba_refs', JSON.stringify(['n:Home|777', 'r:-777'])));
  await pg.reload();
  const antes = red.length, anotado = await post(pg, SB + 'pedido_entregar_directo', { p: { hoja: 'Home', id: 777 } });
  chk('un pedido PRUEBA nuevo: sin anotar no sale (418); anotado en robot_prueba_refs sale, aun después de recargar', sinAnotar === 418 && anotado === 200 && red.length === antes + 1, { sinAnotar, anotado });
  const bloq = await pg.evaluate(() => window.__bloqueos.length);
  chk('después de recargar, __bloqueos arranca de cero y el robot lo informa al final', bloq === 0, bloq);
  /* (5/12/2026, #1030) El alta de un cliente real no anota nada: el cobro de su número no sale. El alta PRUEBA anota su
     número ANTES de contestar: el cobro que sale apenas vuelve (sin esperar al robot) ya pasa. */
  await post(pg, SB + 'pedido_alta_directo', { p: { canal: 'Home', nombre: 'Cliente Real' } });
  const cobroReal = await post(pg, SB + 'pedido_cobrar_directo', { p: { hoja: 'Home', id: '8888', row: 0 } });
  const cobroPrueba = await pg.evaluate(async (SB) => {
    const r = await fetch(SB + 'pedido_alta_directo', { method: 'POST', body: JSON.stringify({ p: { canal: 'Home', nombre: 'PRUEBA Robot' } }) });
    const j = await r.json();
    const c = await fetch(SB + 'pedido_cobrar_directo', { method: 'POST', body: JSON.stringify({ p: { hoja: 'Home', id: String(j.n), row: 0 } }) });
    return { n: j.n, st: c.status };
  }, SB);
  chk('alta de un cliente real: el cobro de su número no sale (418)', cobroReal === 418, cobroReal);
  chk('alta PRUEBA: el cobro que sale apenas vuelve el alta pasa (200), sin que el robot lo anote', cobroPrueba.n === '8888' && cobroPrueba.st === 200, cobroPrueba);
  await ctx.close();

  /* El control: sin el candado, la escritura real SÍ habría salido. */
  {
    const { pg, red, ctx } = await pagina(br, false, '');
    const st = await post(pg, SB + 'red_bolsa_directo', { p: { action: 'marcarEntregadoAVendedor', rows: [-2645], vendedor: 'Ana Real' } });
    chk('control: SIN el candado la bolsa de Ana sí llega a la red (la prueba distingue)', st === 200 && red.length === 1, { st, red: red.length });
    await ctx.close();
  }

  /* El robot de verdad tiene que llevar los dos candados puestos. */
  const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, 'auditoria_flujos.js'), 'utf8');
  chk('auditoria_flujos.js instala GUARDA_INIT en la página del robot', /addInitScript\(INIT \+ ';' \+ GUARDA_INIT\)/.test(src));
  const toquesQueEscriben = ["'.rtc-cta.entregar'", "'[onclick^=\"entregarAVendedor(\"]'", ".armado-card.red .armado-prods'"];
  for (const t of toquesQueEscriben) {
    const usos = src.split('\n').filter((l) => l.indexOf('tocar(' + t) >= 0 || l.indexOf("tocar('#armadoView" + t) >= 0 || (t.indexOf('armado-prods') >= 0 && l.indexOf('armado-prods') >= 0 && l.indexOf('tocar(') >= 0));
    chk('auditoria_flujos.js: todo toque a ' + t + ' lleva { prueba: true } (' + usos.length + ')', usos.length > 0 && usos.every((l) => (l.match(/tocar\(/g) || []).length === (l.match(/prueba: true/g) || []).length), usos);
  }
  chk('auditoria_flujos.js: el final revisa __bloqueos', /window\.__bloqueos/.test(src));

  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('REVENTÓ', e && e.stack || e); process.exit(1); });
