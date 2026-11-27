/* + PEDIDO: EL MISMO PEDIDO DOS VECES (27/11/2026). Tatu cargó a Patricia Anselmi Nuñez dos veces (#2612 y #2613): sin
   señal, el primero quedó en la cola («Registrando…», la base anotó el corte a los 24 s) y a los 53 s lo cargó de nuevo;
   como el primero seguía en la cola, le tocaba OTRO id y llegaron los dos juntos al volver la señal.

     node probar_np_igual.js [390]
     APP=app_viejo_tmp.html node probar_np_igual.js     ← la dirección contraria (tiene que dar rojo)

   Sostiene:
   · `_npIgualEnCola` encuentra el pedido igual (mismo canal, cliente y productos) que sigue en la cola, y no uno con otro
     cliente, otros productos o que quedó en rojo;
   · el cuadro «Este pedido ya está guardado» nombra al cliente y el monto, con el foco en «Es el mismo» (el botón lleno,
     44 px o más); «Es el mismo» no carga nada y vacía el formulario; «Sí, es otro» sigue;
   · el aviso de la cola dice «Guardado el pedido de … No lo cargues de nuevo» desde el PRIMER intento (antes, recién
     desde el segundo).
   Sin servidor: la cola se arma a mano en localStorage y los POST se contestan acá. Nombres inventados. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const prep = require('./sesion_prep.js');
const ANCHO = parseInt(process.argv[2], 10) || 390;
const BASE = process.env.BASE || 'http://localhost:8080';
const APP = process.env.APP || 'app.html';
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c === true) { ok++; console.log('  ok   ' + n); } else { mal++; console.log('  MAL  ' + n + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 500) : '')); } };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (c, e) => { try { return await evaluar(c, e); } catch (x) { return { __err: String(x.message || x) }; } };

const D1 = { canal: 'Home', nombre: 'Paula Prueba', items: [{ id: 41, qty: 1 }, { id: 42, qty: 1 }] };
const COLA = [{ coid: 'np-1-aaa', d: D1, nom: 'Paula Prueba', total: 36000, t: 1, est: 'enviando', intentos: 1 }];

(async () => {
  const c = await abrir();
  try {
    await c.enviar('Page.enable');
    await c.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: 844, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await c.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('x') + `try{localStorage.setItem('maleu_ensayo','1');}catch(e){}
      window.confirm=function(){return true;};window.alert=function(){};
      window.fetch=function(u,x){ return new Promise(function(){}); };` });   // la red nunca contesta: la cola queda «enviando»
    await c.enviar('Page.navigate', { url: BASE + '/' + APP + '?prueba=1' });
    for (let i = 0; i < 150; i++) { if (await ev(c, "typeof go==='function'") === true) break; await T(100); }
    await ev(c, `try{go('ruta')}catch(e){};1`);
    for (let i = 0; i < 100; i++) { if (await ev(c, "typeof npFirmaPedido==='function'&&typeof _npColaPintar==='function'") === true) break; await T(100); }
    /* El cuadro vive adentro de Ruta (#pg-ruta): con Ruta tapada mide 0. Se espera a que esté a la vista, como la usa Tatu. */
    for (let i = 0; i < 60; i++) { if (await ev(c, "getComputedStyle(document.getElementById('p-ruta')).display!=='none'") === true) break; await ev(c, "try{go('ruta')}catch(e){};1"); await T(250); }
    await T(500);
    console.log('\n== + PEDIDO: el mismo pedido dos veces · ' + ANCHO + 'px · ' + APP + ' ==');
    await ev(c, `localStorage.setItem('maleu_np_cola',${JSON.stringify(JSON.stringify(COLA))});1`);

    const hay = await ev(c, `typeof _npIgualEnCola==='function'`);
    chk('existe `_npIgualEnCola`', hay === true, hay);
    const r = await ev(c, `(function(D){var f=function(d){var x=_npIgualEnCola(d);return x?x.coid:null;};
      return {igual:f(D), otroCli:f(Object.assign({},D,{nombre:'Otra Persona'})), otrosProd:f(Object.assign({},D,{items:[{id:41,qty:2}]})),
        mayus:f(Object.assign({},D,{nombre:'  paula  PRUEBA '}))};})(${JSON.stringify(D1)})`);
    chk('encuentra el igual que sigue en la cola (también con el nombre tipeado distinto)', !!(r && r.igual === 'np-1-aaa' && r.mayus === 'np-1-aaa'), r);
    chk('no confunde otro cliente ni otros productos', !!(r && r.otroCli === null && r.otrosProd === null), r);
    const rojo = await ev(c, `(function(){var a=JSON.parse(localStorage.getItem('maleu_np_cola'));a[0].est='error';localStorage.setItem('maleu_np_cola',JSON.stringify(a));
      var x=_npIgualEnCola(${JSON.stringify(D1)});a[0].est='enviando';localStorage.setItem('maleu_np_cola',JSON.stringify(a));return x?x.coid:null;})()`);
    chk('uno que quedó en rojo («Volver a cargarlo») no cuenta', rojo === null, rojo);

    await ev(c, `_npColaPintar();1`);
    const box = await ev(c, `(document.getElementById('npColaBox')||{}).textContent||''`);
    chk('la cola dice «Guardado el pedido de Paula Prueba … No lo cargues de nuevo» en el primer intento', /Guardado el pedido de Paula Prueba/.test(box) && /No lo cargues de nuevo/.test(box), box);

    const res = await ev(c, `(function(){window.__r='?';npPreguntarIgual(_npIgualEnCola(${JSON.stringify(D1)}),function(o){window.__r=o;});
      var ov=document.getElementById('npIgualOv'),b=document.getElementById('npIgualMismo'),rr=b?b.getBoundingClientRect():{};
      return {tx:ov?ov.textContent.replace(/\\s+/g,' ').trim():'',foco:(document.activeElement||{}).id||'',h:Math.round(rr.height||0),
        lleno:b?getComputedStyle(b).backgroundColor:'',ovr:ov?JSON.stringify(ov.getBoundingClientRect()):'',par:(function(){var a=[],e=ov;while(e){var s=getComputedStyle(e);a.push((e.id||e.tagName)+':'+s.display+'/'+s.visibility+'/'+s.contentVisibility);e=e.parentElement;}return a.join(' < ');})(),desborde:document.documentElement.scrollWidth>window.innerWidth+1};})()`);
    chk('el cuadro: «Este pedido ya está guardado», Paula y $36.000, «¿Es otro pedido más, igual?»', !!(res && /Este pedido ya está guardado/.test(res.tx) && /Paula Prueba/.test(res.tx) && /36\.000/.test(res.tx) && /Es otro pedido más, igual/.test(res.tx)), res);
    chk('foco en «Es el mismo», botón lleno de 44 px o más, sin desborde', !!(res && res.foco === 'npIgualMismo' && res.h >= 44 && res.lleno !== 'rgb(255, 255, 255)' && !res.desborde), res);
    await ev(c, `document.getElementById('npNombre').value='Paula Prueba';document.getElementById('npIgualMismo').click();1`);
    const m = await ev(c, `({r:window.__r, ov:!!document.getElementById('npIgualOv'), nom:document.getElementById('npNombre').value, cola:JSON.parse(localStorage.getItem('maleu_np_cola')||'[]').length})`);
    chk('«Es el mismo»: no carga nada (la cola sigue con uno) y vacía el formulario', !!(m && m.r === false && !m.ov && m.nom === '' && m.cola === 1), m);
    await ev(c, `window.__r='?';npPreguntarIgual(_npIgualEnCola(${JSON.stringify(D1)}),function(o){window.__r=o;});document.getElementById('npIgualOtro').click();1`);
    const o = await ev(c, `({r:window.__r, ov:!!document.getElementById('npIgualOv')})`);
    chk('«Sí, es otro»: sigue (el que llama lo guarda con id nuevo)', !!(o && o.r === true && !o.ov), o);
  } finally { c.matar(); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exitCode = mal ? 1 : 0;
})().catch((e) => { console.error(e); process.exitCode = 1; });
