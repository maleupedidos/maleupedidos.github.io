#!/usr/bin/env node
/* RUTA › «Billetera: elegir ▾» PLEGADA EN UN RENGLÓN (28/11/2026, Tadeo 13:35).
   A 390 el cuadro «¿Con qué billetera salís a entregar estos pedidos?» ocupaba media pantalla. Ahora es un renglón:
   al tocarlo se despliegan las mismas opciones y al elegir se vuelve a pliegar. Con la sesión real (solo lecturas:
   todo POST que escribe se corta) y Ruta con paradas de verdad. Elegir solo escribe `maleu_bil_dia` en el celular.
     SESION=<archivo de sesion_prueba.py> [BASE=http://localhost:8080/app.html] node probar_billetera_plegada.js [390|1440]
   Contra la v1369 (cuadro abierto) da rojo en «plegado mide ≤ 52 px». */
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
  localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: usuario, url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});
  localStorage.removeItem('maleu_bil_dia');}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c === true) { ok++; console.log('  ok   ' + n); } else { mal++; console.log('  MAL  ' + n + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const cli = await cdp.abrir();
  const ev = async (e) => { try { return await cdp.evaluar(cli, e); } catch (x) { return { __err: String(x.message || x) }; } };
  const esperar = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e) === true) return true; await pausa(300); } return false; };
  const caja = () => ev(`(function(){var b=document.getElementById('rutBilDia');if(!b||b.hidden)return null;var r=b.getBoundingClientRect();
    return {h:Math.round(r.height),tx:b.innerText.replace(/\\s+/g,' ').trim(),bs:b.querySelectorAll('.rut-bildia-b').length,no:!!b.querySelector('.rut-bildia-x'),
      desborde:document.documentElement.scrollWidth>innerWidth+1||b.scrollWidth>b.clientWidth+1};})()`);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO <= 560 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await cli.enviar('Emulation.setTimezoneOverride', { timezoneId: 'America/Argentina/Buenos_Aires' }).catch(() => {});
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: BASE });
    console.log('\n== Ruta › billetera plegada · ' + ANCHO + 'px ==');
    if (!await esperar(`typeof go==='function'&&!!window.D`, 90000)) { console.log('  el ERP no arrancó'); process.exit(1); }
    await ev(`go('ruta')`); await pausa(800); await ev(`switchTab('ruta')`);
    if (!await esperar(`(function(){try{return typeof getSorted==='function'&&getSorted().length>0;}catch(e){return false;}})()`, 60000)) { console.log('  Ruta sin paradas: no hay nada que mirar'); process.exit(1); }
    const nPar = await ev(`getSorted().length`);
    if (!await esperar(`(function(){var b=document.getElementById('rutBilDia');return !!b&&!b.hidden;})()`, 30000)) { console.log('  el cuadro de billetera no apareció (' + nPar + ' paradas)'); process.exit(1); }
    console.log('  (' + nPar + ' paradas en Ruta)');
    let c = await caja();
    chk('sin elegir: un renglón «Billetera: elegir»', !!c && /^Billetera: elegir/.test(c.tx) && c.bs === 0, c);
    chk('plegado mide ≤ 52 px (antes media pantalla): ' + (c && c.h) + ' px', !!c && c.h > 20 && c.h <= 52 && c.bs === 0, c);
    await ev(`document.querySelector('#rutBilDia .rut-bildia-fila').click()`); await pausa(200);
    c = await caja();
    chk('al tocarlo se despliegan las billeteras y «No salgo a entregar»', !!c && c.bs >= 2 && c.no, c);
    chk('desplegado, nada se sale de la pantalla', !!c && c.desborde === false, c);
    const quien = await ev(`document.querySelector('#rutBilDia .rut-bildia-b').dataset.p`);
    await ev(`document.querySelector('#rutBilDia .rut-bildia-b').click()`); await pausa(200);
    c = await caja();
    const nom = String(quien || '').split(' ')[0];
    chk('al elegir se pliega: «Billetera: la de ' + nom + '»', !!c && new RegExp('^Billetera: la de ' + nom).test(c.tx) && c.bs === 0 && c.h > 20 && c.h <= 52, c);
    const ls = await ev(`localStorage.getItem('maleu_bil_dia')`);
    chk('guarda la billetera elegida como antes', String(ls || '').indexOf(String(quien)) > -1, ls);
    await ev(`document.querySelector('#rutBilDia .rut-bildia-fila').click()`); await pausa(200);
    c = await caja();
    chk('reabrirlo marca la elegida y no la borra', !!c && c.bs >= 2 && await ev(`!!document.querySelector('#rutBilDia .rut-bildia-b.sel')`) === true && String(await ev(`localStorage.getItem('maleu_bil_dia')`)).indexOf(String(quien)) > -1, c);
    await ev(`document.querySelector('#rutBilDia .rut-bildia-x').click()`); await pausa(200);
    c = await caja();
    chk('«No salgo a entregar» (admin) lo esconde, como antes', c === null, c);
    const err = await ev(`window.__err`);
    chk('sin errores de JS', Array.isArray(err) && !err.length, err);
  } finally { console.log('\n' + ok + ' ok · ' + mal + ' mal'); try { cli.matar(); } catch (e) {} process.exit(mal ? 1 : 0); }
})();
