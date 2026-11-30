#!/usr/bin/env node
/* UN REPINTADO NUNCA CIERRA LO QUE EL USUARIO ABRIÓ (W1, 29/11/2026). Tadeo, 27/11: «Los desplegables se cierran solos!!!».
   Desde el 9/11 había una regla general («LO QUE ABRISTE QUEDA ABIERTO») con clave = clase + título sin números. Se rompía
   de dos maneras, y esta prueba agarra las dos:
     1. Cobranza, con la sesión real: cada tarjeta tiene su «Otras opciones» (misma clase, mismo título). Abro dos y cierro
        UNO: con la clave vieja eran el mismo, así que en el repintado (`renderCobrosFromServer`, el que hacen los
        cargadores) se cerraba también el otro. Y abrir uno abría los de todas las tarjetas.
     2. Un título que cambia de palabras al pasar por 1 («1 pedido» → «2 pedidos»): la clave vieja cambiaba y volvía cerrado.
        Se prueba con un repintado armado en la página (innerHTML de un contenedor, como hacen todas las pantallas).
   Más: dos repintados seguidos (traer pinta la copia y después lo fresco), y que si el CÓDIGO cierra uno a propósito,
   mande el código. Chequea que el repintado haya reemplazado los elementos: si no, el verde no prueba nada.
   Solo lecturas: todo POST que escribe se corta.
     SESION=<archivo de sesion_prueba.py> BASE=http://localhost:8080/app.html node probar_desplegables_abiertos.js [390|1440]
   Contra la v1385 da rojo en «el otro sigue abierto», «se abrió solo el que toqué» y «el título cambió». */
'use strict';
const fs = require('fs');
const cdp = require('./cdp.js');
const ANCHO = parseInt(process.argv[2], 10) || 390;
const S = process.env.SESION, BASE = process.env.BASE || 'http://localhost:8080/app.html';
if (!S || !fs.existsSync(S)) { console.log('falta SESION=<archivo de sesion_prueba.py>'); process.exit(1); }
const ses = JSON.parse(fs.readFileSync(S, 'utf8'));
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const usuario = ses.usuario || 'tadeo';
const PREP = `try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(usuario)},rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: usuario, url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c === true) { ok++; console.log('  ok   ' + n); } else { mal++; console.log('  MAL  ' + n + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
/* los «Otras opciones» de las tarjetas de Cobranza, en orden: la prueba los nombra por su posición */
const MAS = `window.__mas=function(){return [].slice.call(document.querySelectorAll('#cobrosContent details.cg-mas'));};`;
(async () => {
  const cli = await cdp.abrir();
  const ev = async (e) => { try { return await cdp.evaluar(cli, e); } catch (x) { return { __err: String(x.message || x) }; } };
  const esperar = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e) === true) return true; await pausa(400); } return false; };
  const repintar = () => ev(`(function(){var el=document.getElementById('cobrosContent');el.__sig=null;var viejo=__mas()[0];renderCobrosFromServer();return new Promise(function(r){setTimeout(function(){r(!!viejo&&!viejo.isConnected);},300);});})()`);
  const tocar = (i) => ev(`(function(){var d=__mas()[${i}];if(!d)return null;d.querySelector('summary').click();return true;})()`);
  const estados = () => ev(`__mas().map(function(d){return d.open?1:0;})`);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO <= 560 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await cli.enviar('Emulation.setTimezoneOverride', { timezoneId: 'America/Argentina/Buenos_Aires' }).catch(() => {});
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: BASE });
    console.log('\n== Un repintado no cierra lo que el usuario abrió · ' + ANCHO + 'px ==');
    if (!await esperar(`typeof go==='function'&&!!window.D`, 90000)) { console.log('  el ERP no arrancó'); process.exit(1); }
    await pausa(4000);
    await ev(`go('cobranza')`); await ev(MAS);
    if (!await esperar(`__mas().length>=2`, 60000)) { console.log('  Cobranza con menos de 2 tarjetas: no hay nada que mirar'); process.exit(1); }
    await pausa(8000);   /* que terminen de llegar los cargadores (cada uno repinta) */
    /* las secciones con memoria propia, abiertas, para que las tarjetas se vean y se puedan tocar */
    await ev(`(function(){for(var v=0;v<3;v++)[].forEach.call(document.querySelectorAll('#cobrosContent details[ontoggle]'),function(d){if(!d.open)d.querySelector('summary').click();});})()`);
    await pausa(300);
    const n = (await estados()).length;
    console.log('  (' + n + ' tarjetas con «Otras opciones» en Cobranza)');
    chk('al arrancar, ninguno abierto', (await estados()).every((x) => x === 0), await estados());

    /* 1. abro el 1º y el 2º; cierro el 2º */
    await tocar(0); await pausa(150); await tocar(1); await pausa(150); await tocar(1); await pausa(150);
    let e = await estados();
    chk('antes del repintado: abierto el 1º, cerrado el 2º', e[0] === 1 && e[1] === 0, e);
    const reemplazo = await repintar();
    chk('el repintado reemplazó los elementos (si no, el verde no prueba nada)', reemplazo === true, reemplazo);
    e = await estados();
    chk('después del repintado el 1º sigue abierto (lo abrí yo; cerrar OTRO no lo cierra)', e[0] === 1, e);
    chk('el 2º sigue cerrado', e[1] === 0, e);
    chk('se abrió solo el que toqué (' + e.reduce((a, x) => a + x, 0) + ' de ' + e.length + ' abiertos)', e.reduce((a, x) => a + x, 0) === 1, e);

    /* 2. dos repintados seguidos */
    await repintar(); await repintar();
    e = await estados();
    chk('y después de dos repintados más, igual', e[0] === 1 && e.reduce((a, x) => a + x, 0) === 1, e);

    /* 3. el código cierra el 1º a propósito (no un repintado): manda el código */
    await pausa(1700);
    await ev(`__mas()[0].open=false`); await pausa(300); await repintar();
    e = await estados();
    chk('lo que el código cerró a propósito no se reabre', e[0] === 0, e);

    /* 4. un título que cambia de palabras al pasar por 1, con un repintado armado en la página */
    const t = await ev(`(function(){var c=document.createElement('div');c.id='kitPruebaW1';document.body.appendChild(c);
      var pinta=function(n){c.innerHTML='<details class="kit-w1"><summary>Falta pedir: '+n+(n===1?' pedido':' pedidos')+'</summary><div>x</div></details>';};
      pinta(1); window.__pintaW1=pinta; return true;})()`);
    await ev(`document.querySelector('#kitPruebaW1 summary').click()`); await pausa(150);
    const r4 = await ev(`(function(){var v=document.querySelector('#kitPruebaW1 details');var a=v.open;__pintaW1(2);
      return new Promise(function(r){setTimeout(function(){var d=document.querySelector('#kitPruebaW1 details');r({antes:a,reemplazado:!v.isConnected,despues:d.open,titulo:d.textContent.trim().slice(0,30)});},100);});})()`);
    chk('el título cambió («1 pedido» → «2 pedidos») y sigue abierto', !!t && r4.antes === true && r4.reemplazado === true && r4.despues === true, r4);
    await ev(`document.getElementById('kitPruebaW1').remove()`);

    const err = await ev(`window.__err`);
    chk('sin errores en la consola', Array.isArray(err) && err.length === 0, err);
  } catch (x) { mal++; console.log('  MAL  ' + x.message); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
