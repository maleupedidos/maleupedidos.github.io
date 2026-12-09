/* EL COSTO DE LA ÚLTIMA OC, SUGERIDO Y APLICADO CON UN TOQUE (1127, 9/12/2026).

   SBSES=<sesión admin temporal> ANCHO=393|1440 node _tools/pruebas/probar_costo_desde_oc.js [base=http://localhost:8171]

   La sesión: `estancias/scripts/migraciones/sesion_prueba.py crear <archivo> tadeo admin`. La guarda de solo lectura
   deja pasar UNA escritura: `costo_desde_oc_directo`, y la prueba solo toca el botón del producto PRUEBA. Antes de
   correrla, una línea de OC del proveedor PRUEBA para el producto PRUEBA con un costo distinto del suyo (ESPERA=ese
   costo; la prueba no la crea ni la borra). Sostiene:
   · Compras › Recibir muestra «Costos para revisar» con las diferencias reales y SIN el producto PRUEBA;
   · la ficha de PRUEBA en Stock dice «PRUEBA te cobró $<ESPERA>; en Stock figura $<antes>» con su botón;
   · tocar «Actualizar» (un click de verdad, con hit-testing) deja el costo nuevo EN LA BASE (lo lee la prueba por
     `costo_oc_diferencias_pantalla`: ya no figura) y el aviso se va de la ficha;
   · nada más salió a la base (window.__bloqueados no tiene una escritura de más) y la consola sin errores.
   El costo en la base y el rastro en `proveedor_costo_cambio` se miran aparte, con la consulta de la bitácora. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const BASE = process.argv[2] || 'http://localhost:8171';
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 900 : 852;
const ESPERA = Number(process.env.ESPERA || 2);
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '  -> ' + JSON.stringify(d).slice(0, 600) : '')); } };

(async () => {
  if (!process.env.SBSES) { console.log('Falta SBSES'); process.exit(1); }
  const ses = JSON.stringify({ usuario: 'tadeo', rol: 'admin', nombre: 'Tadeo Ustariz', ts: Date.now() });
  const prep = `try{localStorage.setItem('maleu_token','prueba');localStorage.setItem('maleu_panel_session',${JSON.stringify(ses)});}catch(e){}`
    + ';window.__err=[];window.addEventListener("error",function(e){window.__err.push(String(e.message));});'
    + 'window.addEventListener("unhandledrejection",function(e){window.__err.push("promise: "+String(e.reason));});'
    + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};';
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: W > 800 ? 1 : 2, mobile: W <= 800 });
    if (W <= 800) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep + sbses(process.env.SBSES, 'tadeo', ['costo_desde_oc_directo']) });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html?prueba=1' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof cdoPedir==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(2000);

    /* 1) Compras › Recibir: la lista de todos, sin PRUEBA. */
    try { await ev(`go('busqueda'); 1`); } catch (e) {}
    await pausa(800);
    try { await ev(`(function(){ if(typeof abaSwitchTab==='function')abaSwitchTab('recibir'); else if(window.abaSwitchTab)window.abaSwitchTab('recibir'); return 1; })()`); } catch (e) {}
    let rec = null;
    for (let i = 0; i < 80; i++) {
      rec = await ev(`(function(){var b=document.getElementById('abaCdo');if(!b)return {sinCaja:1};var c=b.querySelector('.cdo');
        return c?{txt:c.innerText.replace(/\\s+/g,' '),n:c.querySelectorAll('.cdo-f').length,todos:!!c.querySelector('.cdo-todos'),vis:c.offsetParent!==null,
          ancho:Math.round(c.getBoundingClientRect().width),pad:parseFloat(getComputedStyle(c).paddingLeft),padB:parseFloat(getComputedStyle(c.querySelector('.cdo-b')).paddingLeft),btn:[].map.call(c.querySelectorAll('.cdo-b'),function(x){var r=x.getBoundingClientRect();return Math.round(r.height)+'x'+Math.round(r.width);})}:{vacio:1};})()`);
      if (rec && rec.txt) break; await pausa(250);
    }
    const base = await ev(`_baseRpc('costo_oc_diferencias_pantalla',{p:{}}).then(function(d){return (d.items||[]).map(function(x){return x.a;});})`);
    console.log('       la base dice que difieren: ' + JSON.stringify(base));
    chk('Recibir muestra «Costos para revisar» con las ' + (base || []).length + ' de la base', rec && rec.vis && rec.n === (base || []).length && /Costos para revisar/.test(rec.txt), rec);
    chk('Recibir no muestra el producto PRUEBA', rec && rec.txt && !/PRUEBA/.test(rec.txt), rec && rec.txt);
    chk('Recibir: el texto dice proveedor, precio de la OC y el de Stock', rec && /te cobr[óa] \$[\d.]+; en Stock figura \$[\d.]+/.test(rec.txt), rec && rec.txt);
    chk('Recibir: «Actualizar los N» cuando hay más de uno', !rec || rec.n < 2 || rec.todos, rec);
    chk('Recibir: los botones llegan a 44 px de alto', rec && rec.btn && rec.btn.every(function (b) { return Number(b.split('x')[0]) >= 44; }), rec && rec.btn);
    chk('Recibir: la caja entra en el ancho (' + W + ')', rec && rec.ancho <= W, rec && rec.ancho);
    chk('Recibir: el estilo del aviso aplica adentro de Compras (márgenes de la caja y del botón)', rec && rec.pad >= 8 && rec.padB >= 8, rec && [rec.pad, rec.padB]);

    /* 2) La ficha de PRUEBA en Stock. Si PRUEBA no está en la tabla de Stock (no se lista), se agrega a la copia en memoria
       para poder abrir su ficha: lo que se prueba (el aviso y el toque) va contra la base igual. */
    await ev(`(function(){ try{ go('stock'); }catch(e){} return 1; })()`); await pausa(800);
    const antes = await ev(`_baseRpc('costo_oc_diferencias_pantalla',{p:{a:'PRUEBA'}}).then(function(d){return d.items||[];})`);
    chk('la base ve la diferencia de PRUEBA (OC a $' + ESPERA + ')', antes && antes.length === 1 && Number(antes[0].ocCosto) === ESPERA, antes);
    await ev(`(function(){ if(!D.stock)D.stock=[]; if(!D.stock.some(function(x){return x&&x.a==='PRUEBA';}))D.stock.push({a:'PRUEBA',n:'PRUEBA',u:'u',pd:{},f:0,co:${antes && antes[0] ? Number(antes[0].costo) : 1}}); stProdFicha('PRUEBA'); return 1; })()`);
    let fi = null;
    for (let i = 0; i < 60; i++) {
      fi = await ev(`(function(){var b=document.getElementById('stProdCdo');var c=b&&b.querySelector('.cdo');var ov=document.getElementById('stProdOv');
        return c?{txt:c.innerText.replace(/\\s+/g,' '),vis:!!ov&&!ov.hidden&&c.offsetParent!==null}:null;})()`);
      if (fi) break; await pausa(250);
    }
    chk('la ficha de PRUEBA sugiere el costo de la OC', fi && fi.vis && new RegExp('PRUEBA te cobró \\$' + ESPERA + '; en Stock figura \\$').test(fi.txt), fi);

    /* 3) El toque de verdad: el centro del botón, con el mouse (o el dedo a 393). */
    const r = await ev(`(function(){var b=document.querySelector('#stProdCdo .cdo-b');if(!b)return null;b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var x=q.left+q.width/2,y=q.top+q.height/2,e=document.elementFromPoint(x,y);return {x:x,y:y,mismo:e===b||b.contains(e)};})()`);
    chk('el botón «Actualizar» no está tapado', r && r.mismo, r);
    if (r) {
      if (W <= 800) {
        await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
        await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
        await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
      }
    }
    let se = null;
    for (let i = 0; i < 60; i++) {
      se = await ev(`(function(){var b=document.getElementById('stProdCdo');return {aviso:!!(b&&b.querySelector('.cdo')),yendo:_cdo.yendo,err:_cdo.err,toast:(document.getElementById('toast')||{}).textContent||''};})()`);
      if (se && !se.aviso && !se.yendo) break; await pausa(250);
    }
    chk('después del toque el aviso se va de la ficha', se && !se.aviso && !se.err, se);
    chk('el aviso dice que actualizó', se && /Costo actualizado: PRUEBA a \$/.test(se.toast), se && se.toast);
    const desp = await ev(`_baseRpc('costo_oc_diferencias_pantalla',{p:{a:'PRUEBA'}}).then(function(d){return d.items||[];})`);
    chk('en la base PRUEBA ya no difiere de su OC (el costo nuevo quedó)', Array.isArray(desp) && desp.length === 0, desp);
    const blo = await ev(`(window.__bloqueados||[]).filter(function(x){return /costo|prov/.test(x);})`);
    chk('ninguna otra escritura de costos salió', Array.isArray(blo) && blo.length === 0, blo);
    const err = await ev(`(window.__err||[]).filter(function(x){return /cdo|costo/i.test(x);})`);
    chk('sin errores de consola del aviso', Array.isArray(err) && err.length === 0, err);
    if (process.env.FOTO) {
      await ev(`(function(){ document.getElementById('stProdOv').hidden=true; go('busqueda'); return 1; })()`); await pausa(900);
      await ev(`(function(){window.scrollTo(0,0);var m=document.querySelector('main')||document.scrollingElement;if(m)m.scrollTop=0;return 1;})()`); await pausa(300);
      const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(process.env.FOTO, Buffer.from(a.data, 'base64'));
    }
  } catch (e) { mal++; console.log('  MAL  la prueba se cortó: ' + (e && e.stack || e)); }
  console.log((mal ? 'MAL' : 'OK') + ' · ' + ok + ' ok, ' + mal + ' mal · ' + W + ' px');
  try { cli.matar(); } catch (e) {}
  process.exit(mal ? 1 : 0);
})();
