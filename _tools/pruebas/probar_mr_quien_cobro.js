/* MI REPARTO: LA PLATA ES DE QUIEN COBRÓ (935, 29/11/2026).
   node _tools/pruebas/probar_mr_quien_cobro.js <dir-con-los-json> [ancho]
   Los json salen de `mi_reparto_datos` (con la 935 en seco o aplicada): mr_santos_25.json (Santos, 25/11) y
   mr_tadeo_26.json (Tadeo, 26/11). Arma cada uno con el motor (mr_motor.js del árbol) y lo pinta en el ERP servido con
   ?prueba=1 (sin backend: no escribe nada). Sostiene, con el Home #2589 (Tatu lo entregó, Tadeo cobró $74.100):
     · Santos 25/11: «en mano» $0, la entrega está en la lista con «lo cobró Tadeo», y el desglose no la cuenta.
     · Tadeo 26/11: el desglose trae Rodrigo Ustariz $74.100 «entregó Santos el 25/11», y la mano lo suma.
   BASE_URL=http://localhost:8163/app.html por defecto (levantalo con `node _tools/servir.js 8163`). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const cdp = require('./cdp.js');
const [DIR, ANCHO] = [process.argv[2], Number(process.argv[3]) || 390];
const URL = (process.env.BASE_URL || 'http://localhost:8163/app.html') + '?prueba=1';
const RAIZ = path.join(__dirname, '..', '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'mr_motor.js'), 'utf8').replace('typeof window !== "undefined" ? window : globalThis', 'globalThis'), ctx);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok  ' : '  MAL ') + t + (c ? '' : '  -> ' + JSON.stringify(d).slice(0, 500))); };
async function esperar(cli, expr, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await cdp.evaluar(cli, expr)) return true; } catch (e) {} await pausa(400); } return false; }

async function pintar(cli, usuario, fechaISO, d) {
  const fe = fechaISO.slice(8, 10) + '/' + fechaISO.slice(5, 7) + '/' + fechaISO.slice(0, 4);
  return cdp.evaluar(cli, `(function(){
    /* sin backend el cartel de arranque no se va: se esconde para la foto (no cambia lo que se mide) */
    Array.prototype.forEach.call(document.querySelectorAll('body *'),function(el){ var cs=getComputedStyle(el);
      if(cs.position==='fixed'&&/Cargando Maleu/.test(el.textContent||'')&&el.offsetHeight>300) el.style.display='none'; });
    SESSION={rol:'repartidor',nombre:${JSON.stringify(usuario)},usuario:${JSON.stringify(usuario)}};
    try{ go('mireparto'); }catch(e){}
    var mf=document.getElementById('mrFecha'); if(mf) mf.value=${JSON.stringify(fe)};
    return loadMiReparto({d:${JSON.stringify(d)},usuario:${JSON.stringify(usuario)},fecha:${JSON.stringify(fechaISO)}}).then(function(r){
      var det=document.getElementById('mrCajaEfDetalle'), lst=document.getElementById('mrList'), caja=document.getElementById('mrCaja');
      return { r:r, mano:(document.getElementById('mrCajaEfMano')||{}).textContent, total:(document.getElementById('mrCajaTotal')||{}).textContent,
        n:(document.getElementById('mrCajaCobN')||{}).textContent, venta:(document.getElementById('mrCajaRecaudado')||{}).textContent,
        det:det?det.textContent:'', lista:lst?lst.innerText:'', cajaVisible: !!(caja&&caja.checkVisibility&&caja.checkVisibility()),
        sinEnt:(document.getElementById('mrSinEntregas')||{style:{}}).style.display, errs:(window.__err||[]).slice(0,3) };
    });
  })()`);
}

(async () => {
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: 844, deviceScaleFactor: 1, mobile: ANCHO < 800 });
    await cli.enviar('Page.enable', {});
    cli.escuchar((m, p) => { if (m === 'Page.javascriptDialogOpening') cli.enviar('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
    await cli.enviar('Page.navigate', { url: URL });
    chk('el ERP arranca', await esperar(cli, `typeof loadMiReparto==='function' && !!document.getElementById('mrCajaEfMano')`, 60000), '');

    const dS = JSON.parse(fs.readFileSync(path.join(DIR, 'mr_santos_25.json'), 'utf8'));
    const oS = ctx.MR_MOTOR.armar(dS, { p: { usuario: 'Santos Bullrich', fecha: '2026-11-25' } });
    const s = await pintar(cli, 'Santos Bullrich', '2026-11-25', oS);
    console.log('  Santos 25/11:', JSON.stringify({ mano: s.mano, n: s.n, venta: s.venta, det: s.det.slice(0, 120) }));
    chk('Santos 25/11: la caja se ve', s.cajaVisible && s.sinEnt === 'none', s);
    chk('Santos 25/11: en mano $0', s.mano === '$0', s.mano);
    chk('Santos 25/11: «Recibiste en efectivo» sin pedidos', s.n === '', s.n);
    chk('Santos 25/11: el desglose no trae a Rodrigo', !/Rodrigo/.test(s.det), s.det);
    chk('Santos 25/11: la entrega sigue en la lista', /Rodrigo Ustariz/.test(s.lista), s.lista);
    chk('Santos 25/11: la lista dice que lo cobró Tadeo', /lo cobró Tadeo/.test(s.lista), s.lista);
    chk('Santos 25/11: venta cobrada $74.100', s.venta === '$74.100', s.venta);
    await cdp.evaluar(cli, "(function(){var x=document.querySelector('#mrList .mr-ent-pago');if(x)x.scrollIntoView({block:'center'});return 1;})()");
    await cli.enviar('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(DIR, 'mr935_santos_' + ANCHO + '.png'), Buffer.from(r.data, 'base64')));

    const dT = JSON.parse(fs.readFileSync(path.join(DIR, 'mr_tadeo_26.json'), 'utf8'));
    const oT = ctx.MR_MOTOR.armar(dT, { p: { usuario: 'Tadeo Ustariz', fecha: '2026-11-26' } });
    const t = await pintar(cli, 'Tadeo Ustariz', '2026-11-26', oT);
    console.log('  Tadeo 26/11:', JSON.stringify({ mano: t.mano, n: t.n, venta: t.venta, det: t.det.slice(0, 200) }));
    const esperado = '$' + Math.round(oT.plataEnMano).toLocaleString('es-AR');
    chk('Tadeo 26/11: la caja se ve', t.cajaVisible, t);
    chk('Tadeo 26/11: el desglose trae Rodrigo $74.100 entregado por Santos el 25/11', /Rodrigo Ustariz \(entregó Santos el 25\/11\)\$74\.100/.test(t.det), t.det);
    chk('Tadeo 26/11: la mano suma los $74.100 (= motor ' + esperado + ')', t.mano === esperado && oT.cobradoEfHoy >= 74100, { mano: t.mano, motor: oT.plataEnMano });
    chk('sin errores de JS', !(t.errs || []).length && !(s.errs || []).length, [s.errs, t.errs]);
    await cdp.evaluar(cli, "(function(){var x=document.getElementById('mrCajaEfDetalle');if(x){x.style.display='block';x.scrollIntoView({block:'center'});}return 1;})()");
    await cli.enviar('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(DIR, 'mr935_tadeo_' + ANCHO + '.png'), Buffer.from(r.data, 'base64')));
  } finally { cli.matar(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : 'todo OK (' + ok + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
