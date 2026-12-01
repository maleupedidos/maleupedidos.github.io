/* COBRANZA › JUNTADAS: QUÉ JUNTADA ES Y QUÉ ES EL MONTO (30/11/2026, Tadeo sobre «Asado de Tadeo · vie 27/11 · faltan 4 ·
   $103.202»: «una descripción chiquita abajo del título» y «Dice $103.202… pero ¿de qué?»). WebKit a 390, sesión real del
   robot contra producción.
     A. La juntada real #2614 en MODO LECTURA (no se toca ningún botón que escriba): abajo del título los productos
        («lomo 1,3 kg · entraña 1,1 kg · picaña 1 kg»); el monto dice «falta cobrar» y «de $X total»; adentro, «falta».
     B. Una juntada PRUEBA dibujada en la página (no existe en la base: el pedido 990021 es inventado), con $40.000 ya
        cobrados de $100.000: «falta cobrar $60.000 · de $100.000 total · cobrado $40.000».
     C. La nota, de verdad contra la base (`juntada_nota_directo`, 945) y SOLO sobre la juntada PRUEBA: «Agregar una nota»
        → escribo → Guardar → la línea de arriba la muestra PRIMERO; después la borro (vacía) y la línea vuelve a solo
        productos. Al final, la base no tiene nota para «prueba juntada robot».
   PW=<playwright-core> BASE=http://localhost:8171/app.html node probar_juntada_desc.js   (MOTOR=chromium para comparar) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8171/app.html';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let bien = 0, mal = 0;
const chk = (t, ok, x) => { ok ? bien++ : mal++; console.log((ok ? '  BIEN ' : '  MAL  ') + t + (x !== undefined && !ok ? ' · ' + JSON.stringify(x).slice(0, 600) : '')); return ok; };
const GRP = 'PRUEBA Juntada robot';
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[process.env.MOTOR || 'webkit'].launch();
  const ctx = await br.newContext({ timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return false;}; window.alert=function(){}; window.prompt=function(){return null;};`);
  const pg = await ctx.newPage(); const errs = [], escrituras = [];
  pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 200)));
  pg.on('request', (r) => { const u = r.url(); if (r.method() === 'POST' && /rest\/v1\/rpc\/[a-z_]*_directo|script\.google\.com/.test(u)) escrituras.push(u.replace(/^.*\/rpc\//, '').split('?')[0]); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
  await pg.fill('#loginUser', cred.usuario); await pg.fill('#loginPin', String(cred.pin));
  await pg.evaluate(() => panelDoLogin());
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario && typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
  await pg.evaluate(() => { go('ruta'); });
  await pg.waitForFunction(() => typeof switchTab === 'function' && typeof _cobJuntadasHTML === 'function', null, { timeout: 60000 });
  await pg.evaluate(() => switchTab('cobros'));
  /* A. #2614: esperar a que la juntada esté y llegue su línea de productos */
  const sel2614 = '.cobz-jnt:has(.cob-meta)';
  let A = null;
  for (let i = 0; i < 60 && !A; i++) {
    A = await pg.evaluate(() => {
      const j = [].slice.call(document.querySelectorAll('#cobrosContent .cobz-jnt')).find((x) => /#2614\b/.test(x.textContent));
      if (!j) return null;
      const d = j.querySelector('.cobz-jnt-desc'), m = j.querySelector('.cobz-jnt-m'), lbl = j.querySelector('.cob-tot-lbl'), r = j.getBoundingClientRect();
      return { desc: d && !d.hidden ? d.textContent : '', m: m ? m.innerText.replace(/\s+/g, ' ') : '', lbl: lbl ? lbl.textContent : '', ancho: Math.round(r.right), hayNota: !!j.querySelector('.com-nota') };
    });
    if (A && !A.desc) A = null;
    if (!A) await T(1000);
  }
  chk('A · la juntada #2614 aparece en Cobranza con su línea de productos', !!A, A);
  if (A) {
    chk('A · la línea dice los productos («lomo 1,3 kg · entraña 1,1 kg · picaña 1 kg»)', A.desc === 'lomo 1,3 kg · entraña 1,1 kg · picaña 1 kg', A.desc);
    chk('A · el monto dice «falta cobrar» y «de $X total»', /^falta cobrar \$\s?103\.202 de \$\s?103\.202 total$/.test(A.m), A.m);
    chk('A · adentro, el monto dice «falta»', A.lbl === 'falta', A.lbl);
    chk('A · «Agregar una nota» adentro de la tarjeta', A.hayNota, A);
    chk('A · adentro de los 390', A.ancho <= 390, A.ancho);
  }
  /* B. La juntada PRUEBA, dibujada arriba de todo en Cobranza (inventada: no está en la base) */
  await pg.evaluate((GRP) => {
    const x = { h: 'Home', id: '990021', r: -990021, c: 'PRUEBA Robot', t: '', grp: GRP, $: 60000, totalOriginal: 100000, cobradoParcial: 40000,
      p: [{ a: 'Cho', q: 6 }, { a: 'CVa', q: 3 }, { a: 'Mor', q: 4 }], fe: '27/11/2026', de: 'Vie', es: 'Entregado', ep: 'No Cobrado' };
    window.__jx = x;
    const box = document.createElement('div'); box.id = '__jprueba'; box.innerHTML = _cobJuntadasHTML([x]);
    const cc = document.getElementById('cobrosContent'); cc.parentNode.insertBefore(box, cc); box.scrollIntoView();   /* afuera de cobrosContent: Cobranza se repinta */
  }, GRP);
  await T(2500);
  const B = await pg.evaluate(() => { const j = document.querySelector('#__jprueba .cobz-jnt'); const d = j.querySelector('.cobz-jnt-desc'), m = j.querySelector('.cobz-jnt-m');
    return { desc: d && !d.hidden ? d.textContent : '', m: m.innerText.replace(/\s+/g, ' '), mDer: Math.round(m.getBoundingClientRect().right), cobColor: getComputedStyle(j.querySelector('.cobz-jnt-cob')).color }; });
  chk('B · falta cobrar $60.000 · de $100.000 total · cobrado $40.000', /^falta cobrar \$\s?60\.000 de \$\s?100\.000 total cobrado \$\s?40\.000$/.test(B.m), B.m);
  chk('B · los productos: la carne primero por kilos', B.desc === 'vacío porcionado 3 kg · chorizo ×6 · morcilla ×4' || /^vac[ií]o[^·]* 3 kg · chorizo ×6 · morcilla ×4$/.test(B.desc), B.desc);
  chk('B · adentro de los 390', B.mDer <= 390, B.mDer);
  /* C. La nota, de verdad, solo sobre la juntada PRUEBA */
  await pg.locator('#__jprueba summary.cobz-jnt-h').tap(); await T(400);
  await pg.locator('#__jprueba .com-nota-b', { hasText: 'Agregar una nota' }).tap(); await T(400);
  const inp = pg.locator('#__jprueba .com-nota-ed input');
  chk('C · se abre el campo de la nota', await inp.count() === 1);
  await inp.fill('cumple de Simón, en el club');
  await pg.locator('#__jprueba .com-nota-si').tap();
  let C1 = null;
  for (let i = 0; i < 20 && !C1; i++) { await T(500); C1 = await pg.evaluate(() => { const ls = [].map.call(document.querySelectorAll('#__jprueba .cobz-jnt-descw .cobz-jnt-desc'), (x) => x.textContent), t = document.querySelector('#__jprueba .com-nota-t'); return t ? { lineas: ls, nota: t.textContent } : null; }); }
  /* (1/12/2026) La nota va en su propio renglón y los productos en el de abajo. */
  chk('C · guardada: la nota en su renglón, arriba de los productos', !!C1 && C1.lineas.length === 2 && C1.lineas[0] === 'cumple de Simón, en el club' && C1.nota === 'cumple de Simón, en el club', C1);
  const enBase = await pg.evaluate(async (GRP) => { const sb = await _sbPermiso(true); const r = await fetch(sb.url + '/rest/v1/rpc/juntada_pantalla', { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: { grp: GRP } }) }); return (await r.json()).nota; }, GRP);
  chk('C · la base la tiene (la ve Lucas igual)', enBase === 'cumple de Simón, en el club', enBase);
  await pg.locator('#__jprueba .com-nota-b', { hasText: 'Editar la nota' }).tap(); await T(400);
  await pg.locator('#__jprueba .com-nota-ed input').fill('');
  await pg.locator('#__jprueba .com-nota-si').tap();
  let C2 = null;
  for (let i = 0; i < 20 && !C2; i++) { await T(500); C2 = await pg.evaluate(() => { const b = document.querySelector('#__jprueba .com-nota-b'); return b && b.textContent === 'Agregar una nota' ? document.querySelector('#__jprueba .cobz-jnt-desc').textContent : null; }); }
  chk('C · borrada: la línea vuelve a solo productos', !!C2 && !/Simón/.test(C2), C2);
  const enBase2 = await pg.evaluate(async (GRP) => { const sb = await _sbPermiso(true); const r = await fetch(sb.url + '/rest/v1/rpc/juntada_pantalla', { method: 'POST', headers: { apikey: sb.key, Authorization: 'Bearer ' + sb.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p: { grp: GRP } }) }); return (await r.json()).nota; }, GRP);
  chk('C · la base quedó sin nota para la PRUEBA', enBase2 === '', enBase2);
  chk('las únicas escrituras fueron las dos de la nota PRUEBA', escrituras.length === 2 && escrituras.every((e) => e === 'juntada_nota_directo'), escrituras);
  chk('sin errores de JS', !errs.length, errs);
  await br.close();
  console.log(`\n${bien} bien · ${mal} mal`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
