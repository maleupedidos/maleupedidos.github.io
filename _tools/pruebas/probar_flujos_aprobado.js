/* FLUJOS › APROBADO (4/12/2026, Tadeo 11:32, 1052). Corre contra una COPIA de la app local de Flujos con dos flujos PRUEBA
   (nunca contra los datos de Tadeo): `prueba-falta` (1 paso rojo, 1 amarillo, 2 preguntas sin responder, 1 arreglo pendiente)
   y `prueba-verde` (todo en verde).
     PW=<playwright-core> BASE=http://localhost:8097 [DATOS=<carpeta datos de la copia>] [OUT=<capturas>] node probar_flujos_aprobado.js
   Sostiene: (1) con pendientes, «Aprobado» está apagado y el aviso dice qué falta; (2) en verde se aprueba y queda anotado
   quién y cuándo; (3) aprobado: solo Diagrama y Pasos, «Ver historia», sin «dónde no coincide» ni leyenda, y un cambio
   no se guarda; (4) «Ver historia» trae preguntas con respuesta y arreglos; (5) «Reabrir» vuelve a Borrador y lo anota. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8097', OUT = process.env.OUT || '', DATOS = process.env.DATOS || '';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 400))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const leer = (id) => DATOS ? JSON.parse(fs.readFileSync(path.join(DATOS, id + '.json'), 'utf8')) : null;
(async () => {
  const br = await pw.chromium.launch();
  const pg = await (await br.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '/?v=' + Date.now());
  await pg.waitForSelector('[data-abrir="prueba-falta"]', { timeout: 30000 });

  // 1) Con pendientes: no se puede aprobar.
  await pg.click('[data-abrir="prueba-falta"]'); await T(800);
  await pg.click('#btnDatos'); await T(500);
  const a1 = await pg.evaluate(() => ({ aviso: (document.querySelector('[data-falta]') || {}).textContent || '', apagado: !!document.querySelector('#d_estado option[value="aprobado"][disabled]') }));
  chk('con pendientes, «Aprobado» está apagado', a1.apagado, a1);
  chk('el aviso dice qué falta', /No se puede aprobar todavía: quedan 2 preguntas sin responder, 1 paso en rojo, 1 paso en amarillo y 1 arreglo sin hacer/.test(a1.aviso), a1.aviso);
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'flujo_no_se_puede_aprobar.png') });

  // 2) En verde: se aprueba.
  await pg.click('[data-abrir="prueba-verde"]'); await T(800);
  await pg.click('#btnDatos'); await T(500);
  chk('en verde dice que se puede aprobar', await pg.evaluate(() => /Se puede aprobar/.test((document.querySelector('.listo-aprobar') || {}).textContent || '')));
  await pg.selectOption('#d_estado', 'aprobado'); await T(600);
  chk('elegir «Aprobado» no aprueba: pregunta', await pg.evaluate(() => !document.body.classList.contains('aprobado') && S.f.estado !== 'aprobado' && !!document.querySelector('[data-aprobar]')));
  await pg.click('[data-aprobar]'); await T(1500);
  const a2 = await pg.evaluate(() => ({ cls: document.body.classList.contains('aprobado'), tabs: Array.from(document.querySelectorAll('#tabs .tab')).map((b) => b.textContent.trim()),
    hist: !!document.querySelector('#tabs [data-vista="historia"]'), sello: !!document.querySelector('.sello-aprobado'), ley: !!(document.querySelector('.leyenda') || {}).offsetParent }));
  chk('aprobado: el cuerpo lo sabe', a2.cls, a2);
  chk('aprobado: solo Diagrama y Pasos', a2.tabs.length === 2 && /Diagrama/.test(a2.tabs[0]) && /Pasos/.test(a2.tabs[1]), a2.tabs);
  chk('aprobado: «Ver historia» y el sello', a2.hist && a2.sello, a2);
  chk('aprobado: sin la leyenda de colores', !a2.ley, a2);
  const d2 = leer('prueba-verde');
  if (d2) chk('se guardó aprobado con quién y cuándo', d2.estado === 'aprobado' && (d2.aprobaciones || []).some((x) => x.que === 'aprobado' && x.at), d2.aprobaciones);
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'flujo_aprobado_diagrama.png') });
  await pg.click('#tabs [data-vista="pasos"]'); await T(500);
  chk('aprobado › Pasos: sin «dónde no coincide»', await pg.evaluate(() => !Array.from(document.querySelectorAll('.dif')).some((e) => e.offsetParent)));
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'flujo_aprobado_pasos.png') });

  // 3) Un cambio no se guarda.
  const antes = d2 && d2.titulo;
  await pg.evaluate(() => { S.f.titulo = 'CAMBIADO'; cambio(false); }); await T(2000);
  const d3 = leer('prueba-verde');
  if (d3) chk('aprobado: un cambio no se guarda', d3.titulo === antes, d3.titulo);
  chk('aprobado: dice que hay que reabrirlo', await pg.evaluate(() => /reabrilo/.test((document.getElementById('guardado') || {}).textContent || '')) || await pg.evaluate(() => S.f && S.f.titulo !== 'CAMBIADO'));

  // 4) Ver historia.
  await pg.click('#tabs [data-vista="historia"]'); await T(500);
  const h = await pg.evaluate(() => (document.querySelector('.historia') || {}).innerText || '');
  chk('historia: aprobado por y cuándo', /Aprobado/.test(h), h.slice(0, 200));
  chk('historia: las preguntas con su respuesta', /¿Qué decide el día\?/.test(h) && /Respondida el 4\/12/.test(h), h.slice(0, 300));
  chk('historia: los arreglos', /Que el ERP decida el origen/.test(h) && /hecho/.test(h));
  chk('historia: lo que no coincidía', /El ERP no lo hace solo todavía/.test(h));
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'flujo_aprobado_historia.png') });

  // 5) Reabrir.
  await pg.click('#btnDatos'); await T(500);
  if (OUT) await pg.screenshot({ path: path.join(OUT, 'flujo_aprobado_datos.png') });
  await pg.click('[data-reabrir]'); await T(200); await pg.click('[data-reabrir]'); await T(1500);
  const d5 = leer('prueba-verde');
  chk('reabrir: vuelve a Borrador', await pg.evaluate(() => !document.body.classList.contains('aprobado') && S.f.estado === 'borrador'));
  if (d5) chk('reabrir: queda anotado y guardado', d5.estado === 'borrador' && (d5.aprobaciones || []).slice(-1)[0].que === 'reabierto', d5.aprobaciones);
  chk('cero errores', err.length === 0, err);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
