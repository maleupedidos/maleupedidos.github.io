/* CAJA DESPUÉS DE CONTAR (30/11/2026, Tadeo 13:19: «GALICIA MALEU $8.660.592» con el banco en $11.066.161). Entra como el
   ROBOT, lee la Caja de verdad (sin escribir nada: todo POST que escribe se corta) y simula lo que pasa al contar:
     1. anota el conteo local como lo hace `guardarAjuste` (`_saldoLocalAnotar` + la caja en cero) con los saldos de hoy;
     2. llega la lectura NUEVA de la base, que ya trae ese conteo (fechaDate posterior, fecha «dd/MM HH:mm», sin movimientos);
     3. exige que las cuatro tarjetas (efectivo y cuentas) den lo mismo que el cálculo del ERP de antes de contar, que la
        tarjeta pintada diga ese número, y el sello «contado el» / «según el ERP · contado el».
   Contra la v1393 (el bug) la tarjeta da el número del conteo menos lo que se movió desde el conteo anterior.
   PW=<playwright-core> BASE=http://localhost:8080/app.html node probar_caja_despues_de_contar.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8080/app.html';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return false;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw.chromium.launch();
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof go === 'function' && typeof SESSION !== 'undefined' && SESSION, null, { timeout: 90000 });
    await new Promise((r) => setTimeout(r, 3000));
    await pg.evaluate(() => go('caja'));
    await pg.waitForFunction(() => D && D.saldoBase && D.saldoBase.fechaDate && D.caja && Array.isArray(D.caja.cuentas) && D.caja.cuentas.length && document.querySelector('#p-caja .cj-ct b'), null, { timeout: 120000 });
    await new Promise((r) => setTimeout(r, 4000));
    const R = await pg.evaluate(() => {
      const leer = () => (_cajaCuentas() || []).filter((c) => !c.deuda).map((c) => ({ id: c.id, nom: c.nombre, saldo: Math.round(c.saldo) }));
      const tarjetas = () => [].map.call(document.querySelectorAll('#p-caja .cj-ct'), (e) => e.innerText.replace(/\s+/g, ' ').trim());
      const S0 = leer();
      /* Para que la prueba muerda: un movimiento después del conteo ANTERIOR en cada cuenta digital (si hoy no hay
         ninguno, el bug no se ve). Se suma a la lectura de antes; el conteo lo incluye, como en la vida real. */
      const MOV = 123456;
      const cuentas = S0.filter((c) => c.id !== 'efectivo');
      cuentas.forEach((c) => { D.caja.cobradoPorCuenta = D.caja.cobradoPorCuenta || {}; D.caja.cobradoPorCuenta[c.id] = (Number(D.caja.cobradoPorCuenta[c.id]) || 0) + MOV; });
      const S1 = leer();   /* lo que el ERP calcula justo antes de contar */
      /* 1. el conteo local, como guardarAjuste: solo el efectivo contado; las cuentas, con el número del ERP */
      const hoy = new Date(), fStr = String(hoy.getDate()).padStart(2, '0') + '/' + String(hoy.getMonth() + 1).padStart(2, '0') + '/' + hoy.getFullYear(), hh = String(hoy.getHours()).padStart(2, '0') + ':' + String(hoy.getMinutes()).padStart(2, '0');
      const pc = {}; S1.forEach((c) => { pc[c.id] = c.saldo; });
      const cont = Object.assign({}, D.saldoBase.contado || {}); cont.efectivo = fStr + ' ' + hh;
      const sbLocal = Object.assign({}, D.saldoBase, { fecha: fStr, fechaDate: hoy.toISOString(), porCuenta: pc, contado: cont });
      _saldoLocalAnotar(sbLocal, D.caja);
      const ctsPrev = D.caja.cuentas;
      D.saldoBase = JSON.parse(JSON.stringify(sbLocal));
      const deu = D.caja.deudaCuentas, defC = D.caja.defCuenta;
      D.caja = { cobradoEf: 0, cobradoMP: 0, gastosEf: 0, gastosMP: 0, ingresosEf: 0, ingresosMP: 0, cobradoPorCuenta: {}, gastosPorCuenta: {}, ingresosPorCuenta: {}, cuentas: ctsPrev, deudaCuentas: deu, defCuenta: defC };
      const S2 = leer();
      /* 2. la lectura NUEVA de la base: el conteo ya está (fechaDate de recién, fecha como la arma el motor), sin movimientos */
      const dd = String(hoy.getDate()).padStart(2, '0') + '/' + String(hoy.getMonth() + 1).padStart(2, '0') + ' ' + hh;
      const d = { saldoBase: Object.assign({}, sbLocal, { fecha: dd, fechaDate: new Date(Date.now() + 5000).toISOString(), porCuenta: Object.assign({}, pc), contado: cont }),
        caja: { cobradoEf: 0, cobradoMP: 0, gastosEf: 0, gastosMP: 0, ingresosEf: 0, ingresosMP: 0, cobradoPorCuenta: {}, gastosPorCuenta: {}, ingresosPorCuenta: {}, cuentas: ctsPrev, deudaCuentas: deu, defCuenta: defC } };
      D.saldoBase = d.saldoBase; D.caja = d.caja;
      _saldoLocalReponer(d);
      const S3 = leer();
      try { render(); } catch (e) {}
      return { S0, S1, S2, S3, tarjetas: tarjetas(), sigueLocal: !!_saldoLocal, cuentas: cuentas.map((c) => c.id) };
    });
    console.log('       antes de contar: ' + R.S1.map((c) => c.id + ' ' + c.saldo).join(' · '));
    console.log('       después de la lectura nueva: ' + R.S3.map((c) => c.id + ' ' + c.saldo).join(' · '));
    R.tarjetas.forEach((t) => console.log('       tarjeta: «' + t + '»'));
    chk('recién contado (local): cada cuenta da el cálculo del ERP', R.S1.every((c) => (R.S2.find((x) => x.id === c.id) || {}).saldo === c.saldo) && R.S2.length === R.S1.length, { S1: R.S1, S2: R.S2 });
    chk('con la lectura nueva de la base: cada cuenta sigue dando el cálculo del ERP', R.S1.every((c) => (R.S3.find((x) => x.id === c.id) || {}).saldo === c.saldo) && R.S3.length === R.S1.length, { S1: R.S1, S3: R.S3 });
    chk('la lectura nueva se reconoce como la del conteo (deja de usar la copia local)', !R.sigueLocal);
    const tarj = (nom) => R.tarjetas.find((t) => t.toUpperCase().indexOf(String(nom).toUpperCase()) === 0) || '';
    const f$ = (n) => '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const digs = R.S3.filter((c) => c.id !== 'efectivo');
    chk('cada tarjeta pintada dice el saldo del ERP', digs.every((c) => tarj(c.nom).indexOf(f$(c.saldo)) >= 0), digs.map((c) => [c.nom, f$(c.saldo), tarj(c.nom)]));
    chk('las cuentas no contadas dicen «según el ERP · contado el dd/mm»', digs.every((c) => /según el ERP · contado el \d{1,2}\/\d{1,2}|Sin contar todavía/.test(tarj(c.nom))), digs.map((c) => tarj(c.nom)));
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
