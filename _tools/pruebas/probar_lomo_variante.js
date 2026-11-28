#!/usr/bin/env node
/* LOMO CON / SIN CORDÓN (915, 28/11/2026). Con la sesión real, todo POST que escribe se corta (y se anota para mirarlo):
   no se guarda ninguna pieza. Proveedor y depósito PRUEBA. A 390 por defecto.
     1. Recibir › Carne › Lomo muestra «Con cordón / Sin cordón».
     2. Sin elegir, «+ Agregar» no suma la pieza.  3. Con «Sin cordón», entra con su variante y el chip lo dice.
     4. «Guardar» manda `variante` en la pieza.  5. Otro corte no muestra la elección.
     6. Los textos de Ruta: _pzTxt con y sin `sinKg` (Armado), la bolsa y el mensaje al cliente.
   SESION=<archivo de sesion_prueba.py> [BASE=http://localhost:8080/app.html] node probar_lomo_variante.js [390|1440] */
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
  window.__err=[];window.__posts=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1]))))){
      window.__posts.push(String(x&&x.body||'').slice(0,4000));
      return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c === true) { ok++; console.log('  ok   ' + n); } else { mal++; console.log('  MAL  ' + n + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const cli = await cdp.abrir();
  const ev = async (e) => { try { return await cdp.evaluar(cli, e); } catch (x) { return { __err: String(x.message || x) }; } };
  const esperar = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e) === true) return true; await pausa(400); } return false; };
  let n0 = 0;
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO <= 560 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: BASE });
    console.log('\n== Lomo con / sin cordón · ' + ANCHO + 'px ==');
    if (!await esperar(`typeof go==='function'&&!!window.D`, 90000)) { console.log('  el ERP no arrancó'); process.exit(1); }
    for (let i = 0; i < 20; i++) {
      if (await ev(`(function(){var c=document.getElementById('stCarne');return !!c&&!!c.offsetParent;})()`) === true) break;
      await ev(`(function(){try{go('busqueda');}catch(e){} try{abaRecibirCarne();}catch(e){}})()`); await pausa(1500);
    }
    if (!await esperar(`(function(){var c=document.getElementById('stCarne');return !!c&&!!c.offsetParent&&typeof CARNE_DATA!=='undefined'&&!!CARNE_DATA;})()`, 60000)) { console.log('  no abrió Recibir › Carne'); process.exit(1); }
    n0 = await ev(`(function(){CARNE_VISTA='recibir';stCarneProv('PRUEBA');try{stCarneDep('prueba');}catch(e){}renderStCarne();return CARNE_COLA.length;})()`);
    await pausa(500);
    await ev(`stCarneElegir('CLo')`); await pausa(300);
    const bs = await ev(`(function(){var b=[].slice.call(document.querySelectorAll('#stCarne .stcar-var-b'));return b.map(function(x){var r=x.getBoundingClientRect();return {t:x.innerText.trim(),h:Math.round(r.height),w:Math.round(r.width)};});})()`);
    chk('1. lomo: «Con cordón» y «Sin cordón», tocables (≥ 44 px)', Array.isArray(bs) && bs.length === 2 && /^Con cordón$/.test(bs[0].t) && /^Sin cordón$/.test(bs[1].t) && bs.every((b) => b.h >= 44), bs);
    await ev(`document.getElementById('stcarPeso').value='1107'`);
    await ev(`stCarneAgregar()`); await pausa(300);
    const n1 = await ev(`CARNE_COLA.length`);
    chk('2. sin elegir, + Agregar no la suma', n1 === n0, { n0, n1 });
    await ev(`document.querySelectorAll('#stCarne .stcar-var-b')[1].click()`); await pausa(300);
    const on = await ev(`(document.querySelector('#stCarne .stcar-var-b.on')||{}).innerText`);
    chk('   «Sin cordón» queda marcado', /Sin cordón/.test(String(on)), on);
    await ev(`document.getElementById('stcarPeso').value='1107'`);
    await ev(`stCarneAgregar()`); await pausa(300);
    const ult = await ev(`(function(){var p=CARNE_COLA[CARNE_COLA.length-1];return {n:CARNE_COLA.length,abbr:p&&p.abbr,peso:p&&p.peso,variante:p&&p.variante};})()`);
    chk('3. entra con 1,107 kg «sin cordón»', ult.n === n0 + 1 && ult.abbr === 'CLo' && ult.peso === 1.107 && ult.variante === 'sin cordón', ult);
    const chip = await ev(`(function(){var c=[].slice.call(document.querySelectorAll('#stCarne .stcar-pz')).map(function(x){return x.innerText.replace(/\\s+/g,' ');});return c.join(' | ');})()`);
    chk('   el chip dice «sin cordón»', /sin cordón/i.test(String(chip)), chip);
    const desb = await ev(`document.documentElement.scrollWidth>innerWidth+1`);
    chk('   nada se sale de la pantalla', desb === false, desb);
    await ev(`window.__posts=[];try{stCarneGuardar();}catch(e){window.__err.push('guardar: '+e.message);}`);
    await esperar(`window.__posts.some(function(b){return b.indexOf('piezasRecibir')>-1;})`, 15000);
    const post = await ev(`window.__posts.filter(function(b){return b.indexOf('piezasRecibir')>-1;})[0]||''`);
    chk('4. «Guardar» manda variante:"sin cordón" con la pieza', /"variante":"sin cordón"/.test(String(post)) && /"abbr":"CLo"/.test(String(post)), String(post).slice(0, 300));
    const otro = await ev(`(function(){var c=(CARNE_DATA.cortes||[]).filter(function(x){return x.a!=='CLo';})[0];if(!c)return null;stCarneElegir(c.a);return {a:c.a,n:document.querySelectorAll('#stCarne .stcar-var-b').length};})()`);
    chk('5. otro corte (' + (otro && otro.a) + ') no pide variante', !!otro && otro.n === 0, otro);
    console.log('\n-- Los textos de Ruta --');
    await ev(`go('ruta')`); await esperar(`typeof _pzTxt==='function'`, 30000);   /* Ruta arranca la primera vez que se abre */
    const tx = await ev(`(function(){var pz=[{a:'CLo',kg:1.107,var:'sin cordón'}],mx=[{a:'CLo',kg:1.1,var:'sin cordón'},{a:'CLo',kg:2.2,var:'con cordón'}],nv=[{a:'CLo',kg:1.5}];
      return {txt:_pzTxt('CLo',pz),arm:_pzTxt('CLo',pz,true),mix:_pzTxt('CLo',mx,true),sin:_pzTxt('CLo',nv),ped:_piezasTxt('CLo',pz)};})()`);
    chk('6. ficha del pedido / mensaje: «1 pieza: 1,107 kg · sin cordón»', tx.txt === '1 pieza: 1,107 kg · sin cordón' && tx.ped === '1 pieza: 1,107 kg · sin cordón', tx);
    chk('   Armado: «1 pieza sin cordón · 1,107 kg»', tx.arm === '1 pieza sin cordón · 1,107 kg', tx.arm);
    chk('   mezcladas: «2 piezas (1 sin cordón y 1 con cordón) · 3,300 kg»', /^2 piezas \(1 sin cordón y 1 con cordón\) · 3,300 kg$/.test(tx.mix), tx.mix);
    chk('   sin variante, el texto de siempre', tx.sin === '1 pieza: 1,500 kg', tx.sin);
    const err = await ev(`window.__err`);
    chk('sin errores de JS', Array.isArray(err) && !err.filter((e) => !/cortado/.test(e)).length, err);
  } finally {
    await ev(`(function(){try{CARNE_COLA.splice(${n0 || 0});_carneColaGuardar();renderStCarne();}catch(e){}})()`);
    console.log('\n' + ok + ' ok · ' + mal + ' mal'); try { cli.matar(); } catch (e) {} process.exit(mal ? 1 : 0);
  }
})();
