/* + PEDIDO: EL TELÉFONO DE OTRA PERSONA NO SE HEREDA (5/12/2026). Caso real: Home #2686, se eligió «Federico Matias
   Villanueva» en el buscador y se escribió «Paloma Villanueva» encima; el pedido salió con el teléfono de Fede.
     PW=<playwright-core> BASE=http://localhost:8157/app.html node probar_tel_heredado.js   (sin backend: ?prueba=1)
   Tipea de verdad en el campo del nombre (eventos input) y mira el teléfono. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8157/app.html';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c ? '' : '  ' + JSON.stringify(d))); };
(async () => {
  const br = await pw.chromium.launch();
  const pg = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message)));
  await pg.goto(BASE + '?prueba=1&v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof go === 'function', null, { timeout: 30000 });
  await pg.evaluate(() => { try { go('ruta'); } catch (e) {} });
  await pg.waitForFunction(() => typeof window._npTelAutoMarcar === 'function' && !!document.getElementById('npNombre'), null, { timeout: 30000 });
  await pg.evaluate(() => { try { switchTab('nuevo'); } catch (e) {} });
  await pg.waitForFunction(() => { const e = document.getElementById('npNombre'); return e && e.offsetParent; }, null, { timeout: 20000 });
  const caso = async (desc, nombreAuto, tipeo, telManual, espera) => {
    await pg.evaluate(([na]) => { const n = document.getElementById('npNombre'), t = document.getElementById('npTel'); n.value = na; t.value = '1141891873'; window._npTelAutoMarcar(na, '1141891873'); }, [nombreAuto]);
    if (telManual) await pg.evaluate(() => { document.getElementById('npTel').value = '1141891870'; });
    const n = pg.locator('#npNombre');
    await pg.evaluate(() => { const e = document.getElementById('npNombre'); e.scrollIntoView(); });
    await n.fill(''); await n.pressSequentially(tipeo, { delay: 10 });
    const tel = await pg.evaluate(() => document.getElementById('npTel').value);
    chk(desc + ' → teléfono «' + tel + '»', tel === espera, tel);
  };
  await caso('elegí a Fede y escribí «Paloma Villanueva»: se borra', 'Federico Matias Villanueva', 'Paloma Villanueva', false, '');
  await caso('elegí a Fede y corregí a «Federico Villanueva»: queda', 'Federico Matias Villanueva', 'Federico Villanueva', false, '1141891873');
  await caso('teléfono tocado a mano y otro nombre: queda (es de quien lo escribió)', 'Federico Matias Villanueva', 'Paloma Villanueva', true, '1141891870');
  chk('sin errores de página', !errs.length, errs);
  await br.close();
  console.log(ok + ' ok · ' + mal + ' MAL'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
