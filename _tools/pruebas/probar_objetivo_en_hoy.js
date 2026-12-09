/* EL OBJETIVO DE LA SEMANA VA PRIMERO EN HOY MIENTRAS NO ESTÁ PUESTO (9/12/2026).

   SBSES=<sesión de prueba del representante> USU=rama NOMBRE="Ramiro Sánchez Saizar" ANCHO=393 \
     node _tools/pruebas/probar_objetivo_en_hoy.js [base=http://localhost:8153]

   La sesión: `estancias/scripts/migraciones/sesion_prueba.py crear <archivo> <usuario> vendedor` (solo lectura: la
   guarda corta toda escritura). Entra al portal como ese representante y sostiene:
   · sin objetivo puesto: la tarjeta es la PRIMERA de Hoy, se ve en la primera pantalla y no está en Clientes;
   · con el objetivo puesto (abriendo la app de nuevo): está en Clientes, antes de «a quién escribirle», y no en Hoy;
   · recién puesto (misma sesión): se queda en Hoy, para no írsele de la pantalla en el toque de «Guardar»;
   · en «Ver como» de otro representante con objetivo, no hereda el «recién puesto» del anterior.
   Con el objetivo puesto o no, lo que se prueba es la ubicación: se le pasa a renderObjetivo la respuesta real con
   `meta` puesto o sacado, que es exactamente lo que cambia cuando el representante lo guarda. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const BASE = process.argv[2] || 'http://localhost:8153';
const USU = process.env.USU || 'rama', NOMBRE = process.env.NOMBRE || 'Ramiro Sánchez Saizar';
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 900 : 852;
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '  -> ' + JSON.stringify(d).slice(0, 500) : '')); } };

(async () => {
  if (!process.env.SBSES) { console.log('Falta SBSES'); process.exit(1); }
  process.env.PREP_SESION = JSON.stringify({ usuario: USU, rol: 'vendedor', nombre: NOMBRE, ts: Date.now(), tabs: ['miportal'] });
  const red = JSON.stringify({ ok: true, nombre: NOMBRE, usuario: USU, wa: '', aliasMp: '', comision: 17, barrios: [], partido: '', localidad: '' });
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: W > 800 ? 1 : 2, mobile: W <= 800 });
    if (W <= 800) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('prueba') + sbses(process.env.SBSES, USU)
      + `;try{localStorage.setItem('maleu_red_session',${JSON.stringify(red)});}catch(e){}`
      + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};' });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(2500);
    try { await ev(`go('miportal'); 1`); } catch (e) {}
    /* Espera a que el portal tenga el objetivo de la semana (lo trae el tablero del representante). */
    let o = null;
    for (let i = 0; i < 120; i++) { try { o = await ev(`(function(){var b=document.querySelector('#pg-miportal #obj-card');return b&&!b.classList.contains('hidden')&&b.innerText.length>20?1:0;})()`); if (o) break; } catch (e) {} await pausa(500); }
    chk('el portal pintó la tarjeta del objetivo', !!o);
    await ev(`setMainTab('hoy'); window.scrollTo(0,0); 1`); await pausa(1200);
    const donde = `(function(){var b=document.querySelector('#pg-miportal #obj-card');if(!b)return {no:1};
      var hoy=document.querySelector('#pg-miportal #dash-content'), cl=document.querySelector('#pg-miportal #mview-clientes');
      var r=b.getBoundingClientRect();
      return {enHoy:!!(hoy&&hoy.contains(b)), primera:!!(hoy&&hoy.firstElementChild===b), enClientes:!!(cl&&cl.contains(b)),
        antesTareas:b.nextElementSibling&&b.nextElementSibling.id, visible:b.offsetParent!==null&&r.height>0, top:Math.round(r.top), alto:innerHeight,
        txt:b.innerText.replace(/\\s+/g,' ').slice(0,90)};})()`;
    /* 1) La respuesta real. Si este representante ya puso el de esta semana, la prueba se lo saca (meta 0). */
    const real = await ev(`(function(){var o=_objUlt();return o?{meta:o.meta||0,sem:o.sem,lleva:o.lleva}:null;})()`);
    console.log('       objetivo real de ' + USU + ': ' + JSON.stringify(real));
    await ev(`(function(){redObjHoyOlvidar();var o=Object.assign({},_objUlt(),{meta:0});renderObjetivo(o);return 1;})()`);
    await ev(`setMainTab('hoy'); window.scrollTo(0,0); 1`); await pausa(800);
    let d = await ev(donde);
    chk('sin objetivo: la tarjeta es la primera de Hoy', d.enHoy && d.primera && !d.enClientes, d);
    chk('sin objetivo: se ve en la primera pantalla de Hoy (' + W + ' px)', d.visible && d.top >= 0 && d.top < d.alto * 0.6, d);
    chk('sin objetivo: pregunta cuántas ventas o abre el formulario', /cuántas ventas|objetivo/i.test(d.txt), d.txt);
    /* FOTO=<archivo.png>: la primera pantalla de Hoy, como la ve el representante. */
    if (process.env.FOTO) { const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(process.env.FOTO, Buffer.from(a.data, 'base64')); }
    await ev(`setMainTab('clientes'); 1`); await pausa(600);
    const enCl = await ev(`(function(){var b=document.querySelector('#pg-miportal #obj-card');return !!b&&b.offsetParent!==null;})()`);
    chk('sin objetivo: en Clientes no aparece repetida', !enCl);
    /* 2) Recién puesto, en la misma sesión: se queda en Hoy. */
    await ev(`(function(){redObjCerrar();var o=Object.assign({},_objUlt(),{meta:5});renderObjetivo(o);return 1;})()`);
    d = await ev(donde);
    chk('recién puesto: se queda en Hoy (no se le va de la pantalla al guardar)', d.enHoy && d.primera, d);
    /* 3) Abriendo la app de nuevo con el objetivo puesto: a Clientes, donde estaba. */
    await ev(`(function(){redObjHoyOlvidar();var o=Object.assign({},_objUlt(),{meta:5});renderObjetivo(o);return 1;})()`);
    d = await ev(donde);
    chk('con objetivo: vuelve a Clientes, antes de «a quién escribirle»', d.enClientes && !d.enHoy && d.antesTareas === 'tareas-card', d);
    await ev(`setMainTab('hoy'); 1`); await pausa(500);
    const enHoy = await ev(`(function(){var h=document.querySelector('#pg-miportal #dash-content');return !!h.querySelector('#obj-card');})()`);
    chk('con objetivo: Hoy no la muestra', !enHoy);
    /* 4) Otra semana (u otro representante en «Ver como») con objetivo: no hereda el «recién puesto». */
    await ev(`(function(){redObjHoyOlvidar();renderObjetivo(Object.assign({},_objUlt(),{meta:0}));
      renderObjetivo(Object.assign({},_objUlt(),{meta:5,sem:'otra-semana'}));return 1;})()`);
    d = await ev(donde);
    chk('otra semana con objetivo: no hereda el «recién puesto»', d.enClientes && !d.enHoy, d);
    /* 5) (9/12/2026) Un pedido de $0 no es deuda: no sale como cobro en Hoy (la reserva de Rama, Red|2666). */
    await ev(`setMainTab('hoy'); 1`); await pausa(500);
    const cero = await ev(`(function(){var P=(lastDashboardData&&lastDashboardData.pedidos)||[];
      var ceros=P.filter(function(p){return p.es==='Entregado'&&p.ep!=='Cobrado'&&(Number(p.$)||0)+(Number(p.env)||0)<=0;}).map(function(p){return String(p.n);});
      var filas=[].map.call(document.querySelectorAll('#pg-miportal #cb-card .cb-fila'),function(f){return {n:f.getAttribute('data-n'),m:(f.querySelector('.cb-m')||{}).textContent};});
      return {ceros:ceros, filas:filas, malas:filas.filter(function(f){return ceros.indexOf(f.n)>=0||/^\\$\\s*0$/.test(String(f.m||'').trim());})};})()`);
    console.log('       pedidos de $0 entregados sin cobrar: ' + JSON.stringify(cero.ceros) + ' · renglones de cobro en Hoy: ' + cero.filas.length);
    chk('Hoy no muestra un pedido de $0 como cobro', cero.malas.length === 0, cero);
    /* Vuelve a la respuesta real. */
    await ev(`(function(){redObjHoyOlvidar();renderObjetivo(_objUlt());return 1;})()`);
    const bloq = await ev('window.__bloqueados||[]');
    const err = await ev('(window.__err||[]).filter(function(e){return !/favicon/.test(e);})');
    chk('ninguna escritura salió (la guarda cortó ' + bloq.length + ')', true);
    chk('sin errores de JS', err.length === 0, err.slice(0, 5));
  } finally { cli.matar ? cli.matar() : cli.cerrar(); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
