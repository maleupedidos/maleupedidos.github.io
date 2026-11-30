#!/usr/bin/env node
/* LA FRANJA DEL PEDIDO A LA VISTA (W2, 29/11/2026). Tadeo, 28/11: «aclarar del lado interno […] si un pedido es para el
   mediodía o para horario de delivery (19 a 21hs)». Con la sesión real (solo lecturas: todo POST que escribe se corta) y dos
   pedidos INVENTADOS que viven solo en este navegador: se agregan a la respuesta de `ruta_entregas_pantalla` (clonados de
   una entrega real, filas 999901/999902, con fecha de hoy) y a `D.pedidos`. Nada llega a la base ni a la planilla.
     · «PRUEBA Mediodía» con hc «11 a 13 hs» y «PRUEBA Noche» con hc «19 a 21 hs».
   Mide: el chip en Ruta (cada parada) y Armado (cada bolsa), Inicio › Falta entregar del día y la ficha; que Ruta ponga
   primero el de mediodía aunque el orden por zona diga lo contrario; y la regla de `_franjaDe` (sin hc: la del día y la
   semana de Estancias; Takeaway y «A coordinar» sin chip).
     SESION=<archivo de sesion_prueba.py> BASE=http://localhost:8080/app.html node probar_franja_pedido.js [390|1440] */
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
  localStorage.setItem('maleu_ruta',JSON.stringify({_v:'v2-row-keyed',armadoDone:{'Home|R999901':1,'Home|R999902':1}}));}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  window.__hoy=(function(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if((r&&r[1]==='ruta_entregas_pantalla')||(m==='GET'&&/script.google.com/.test(s)&&/[?&]action=entregas(&|$)/.test(s))){ return f.apply(this,arguments).then(function(res){return res.json();}).then(function(d){
        if(!d||typeof d!=='object')d={};
        if(!Array.isArray(d.e))d.e=[];
        window.__nReales=d.e.length;
        var ab=(d.prods&&typeof d.prods==='object')?(Object.keys(d.prods)[0]||'X'):'X';
        var base=d.e.filter(function(e){return e.h==='Home'&&Array.isArray(e.p)&&e.p.length;})[0]||d.e[0]
          ||{h:'Home',p:[{a:ab,q:1}],$:10000,t:'',d:''};   /* sin entregas reales (domingo de noche): una mínima */
        if(base){ [['999901','PRUEBA Noche','19 a 21 hs','1'],['999902','PRUEBA Mediodía','11 a 13 hs','2']].forEach(function(z){
          var e=JSON.parse(JSON.stringify(base)); e.r=+z[0]; e.id=z[0]; e.c=z[1]; e.hc=z[2]; e.fe=window.__hoy; e.h='Home'; e.b='Estancias del Pilar'; e.sb=''; e.l=z[3];
          e.es='Pendiente'; delete e._combo; delete e._pedidos; d.e.push(e); }); window.__inyecte=true; }
        return new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}); }); }
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (n, c, d) => { if (c === true) { ok++; console.log('  ok   ' + n); } else { mal++; console.log('  MAL  ' + n + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const cli = await cdp.abrir();
  const ev = async (e) => { try { return await cdp.evaluar(cli, e); } catch (x) { return { __err: String(x.message || x) }; } };
  const esperar = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e) === true) return true; await pausa(400); } return false; };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO <= 560 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await cli.enviar('Emulation.setTimezoneOverride', { timezoneId: 'America/Argentina/Buenos_Aires' }).catch(() => {});
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: BASE });
    console.log('\n== La franja del pedido · ' + ANCHO + 'px ==');
    if (!await esperar(`typeof go==='function'&&!!window.D`, 90000)) { console.log('  el ERP no arrancó'); process.exit(1); }

    /* 0. la regla */
    const R = await ev(`(function(){var f=function(o){var x=_franjaDe(o,null);return x?x.t+'/'+x.de:'-';};return {
      cli:f({h:'Home',b:'Estancias del Pilar',fe:'2026-11-29',hc:'19 a 21 hs'}), medio:f({h:'Home',b:'Estancias del Río',fe:'2026-11-29',hc:'11 a 13 hs'}),
      lun:f({h:'Home',b:'Estancias del Pilar',fe:'2026-11-30',hc:''}), dom:f({h:'Home',b:'Estancias del Río',fe:'2026-11-29'}), mar:f({h:'Home',b:'Estancias del Pilar',fe:'2026-12-01'}),
      tk:f({h:'Home',b:'Estancias del Pilar',fe:'2026-12-01',hc:'Takeaway · horario a coordinar'}), red:f({h:'Red',b:'x',fe:'2026-11-27',hc:'A coordinar'}),
      pilar:f({h:'Pilar',b:'Pilar',fe:'2026-12-02',hc:''}), largo:f({h:'Home',b:'Estancias del Pilar',fe:'2026-11-22',hc:'17 a 19 hs'}),
      dia:(function(){var i=_franjaIndice([{h:'Home',b:'Estancias del Pilar',fe:'2026-11-22',hc:'17 a 19 hs'},{h:'Home',b:'Estancias del Río',fe:'2026-11-22',hc:'17 a 19 hs'}],function(x){return x;});var x=_franjaDe({h:'Home',b:'Estancias del Pilar',fe:'2026-11-22',hc:''},i);return x?x.t+'/'+x.de:'-';})()};})()`);
    chk('la que eligió el cliente: «19–21» y «Mediodía»', R.cli === '19–21/cliente' && R.medio === 'Mediodía/cliente', R);
    chk('sin hc, la semana de Estancias: lunes 18–19, domingo Mediodía, martes nada (takeaway)', R.lun === '18–19/semana' && R.dom === 'Mediodía/semana' && R.mar === '-', R);
    chk('sin hc, el día manda sobre la semana (domingo largo 17–19)', R.dia === '17–19/dia', R);
    chk('Takeaway, «A coordinar» y Pilar sin dato: sin chip', R.tk === '-' && R.red === '-' && R.pilar === '-', R);

    /* 1. Ruta y Armado con las dos entregas inventadas */
    await ev(`go('ruta')`); await pausa(800);
    if (!await esperar(`window.__inyecte===true`, 60000)) { console.log('  no llegó ruta_entregas_pantalla (o vino vacía): no hay a qué clonar'); process.exit(1); }
    await ev(`switchTab('armado')`); await pausa(1500);
    await ev(`[].forEach.call(document.querySelectorAll('.armado-day-header.collapsed,.armado-canal-header.collapsed'),function(h){h.click();})`); await pausa(400);
    const A = await ev(`(function(){var r={};[].forEach.call(document.querySelectorAll('.armado-card'),function(c){var t=c.textContent;
      ['PRUEBA Mediodía','PRUEBA Noche'].forEach(function(n){ if(t.indexOf(n)>=0){var ch=c.querySelector('.fr-chip');r[n]=ch?{t:ch.textContent,vis:ch.checkVisibility()}:null;} });});return r;})()`);
    chk('Armado: la bolsa de mediodía dice «Mediodía»', !!A['PRUEBA Mediodía'] && A['PRUEBA Mediodía'].t === 'Mediodía' && A['PRUEBA Mediodía'].vis === true, A);
    chk('Armado: la bolsa de la noche dice «19–21»', !!A['PRUEBA Noche'] && A['PRUEBA Noche'].t === '19–21', A);
    await ev(`switchTab('ruta')`); await pausa(1500);
    const O = await ev(`(function(){var L=getSorted().map(function(e){return e.c;});return {iM:L.indexOf('PRUEBA Mediodía'),iN:L.indexOf('PRUEBA Noche'),n:L.length};})()`);
    chk('Ruta: el de mediodía va antes que el de la noche (lo inventé con el lote 2 detrás del 1)', O.iM >= 0 && O.iN >= 0 && O.iM < O.iN, O);
    const P = await ev(`(function(){var r={},cs=document.querySelectorAll('.rtc-card');[].forEach.call(cs,function(c){var t=c.textContent;
      ['PRUEBA Mediodía','PRUEBA Noche'].forEach(function(n){ if(t.indexOf(n)>=0){var ch=c.querySelector('.rtc-zona .fr-chip');r[n]=ch?ch.textContent:null;} });});
      var z=document.querySelector('.rtc-zona .fr-chip'),zr=z&&z.getBoundingClientRect();
      return {r:r,cards:cs.length,chip:zr?{w:Math.round(zr.width),h:Math.round(zr.height),tt:getComputedStyle(z).textTransform}:null,desborde:document.documentElement.scrollWidth>innerWidth+1};})()`);
    if (P.cards && (P.r['PRUEBA Mediodía'] !== undefined || P.r['PRUEBA Noche'] !== undefined)) {
      chk('Ruta: la parada a la vista trae su chip', Object.keys(P.r).every((k) => P.r[k] === (k === 'PRUEBA Mediodía' ? 'Mediodía' : '19–21')), P);
      chk('Ruta: el chip sin mayúsculas, entra en la línea y nada se sale', !!P.chip && P.chip.tt === 'none' && P.chip.h <= 24 && P.desborde === false, P);
    } else console.log('  (la parada a la vista es otra: ' + P.cards + ' cards; el orden ya se chequeó arriba)');

    /* 2. Inicio › el día y la ficha, con los dos en D.pedidos */
    await ev(`(function(){var b=(D.pedidos||[]).filter(function(p){return p&&p.h==='Home'&&!p.hist;})[0]||{};
      [['999901','PRUEBA Noche','19 a 21 hs',90000],['999902','PRUEBA Mediodía','11 a 13 hs',10000]].forEach(function(z){var p=JSON.parse(JSON.stringify(b));
        p.n=z[0];p.r=+z[0];p.c=z[1];p.tel='11000'+z[0];p.casa='';p.hc=z[2];p.$=z[3];p.co=0;p.dee=window.__hoy;p.es='Pendiente';p.ep='Pendiente';p.h='Home';p.bar='Estancias del Pilar';delete p.vk;D.pedidos.push(p);});})()`);
    const I = await ev(`(function(){var h=_rtDiaDetHTML(window.__hoy),x=document.createElement('div');x.innerHTML=h;
      var fs=[].slice.call(x.querySelectorAll('.rt-dd-f')).filter(function(f){return /PRUEBA/.test(f.textContent);}).map(function(f){var c=f.querySelector('.fr-chip');return {n:f.querySelector('b').textContent,chip:c?c.textContent:null};});
      return {falta:/Falta entregar hoy/.test(h),fs:fs};})()`);
    chk('Inicio › Falta entregar hoy: los dos con su chip', I.falta === true && I.fs.length === 2 && I.fs.every((f) => f.chip === (/Mediodía/.test(f.n) ? 'Mediodía' : '19–21')), I);
    chk('Inicio: el de mediodía arriba aunque venda menos ($10.000 contra $90.000)', I.fs.length === 2 && /Mediodía/.test(I.fs[0].n), I);
    await ev(`openOrdDetail('Home','999902',999902)`); await pausa(800);
    const F = await ev(`(function(){var h=document.getElementById('ordHeadId');var c=h&&h.querySelector('.fr-chip');var r=c&&c.getBoundingClientRect();
      return {txt:h?h.textContent:null,chip:c?c.textContent:null,vis:!!(c&&c.checkVisibility()),h:r?Math.round(r.height):0,der:r?Math.round(r.right):0,ancho:innerWidth};})()`);
    chk('la ficha: «Mediodía» al lado del número', F.chip === 'Mediodía' && F.vis === true && /^999902/.test(F.txt || ''), F);
    chk('la ficha: el chip entra en la pantalla', F.der > 0 && F.der <= F.ancho, F);
    if (process.env.FOTO) { const f = await cli.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(process.env.FOTO, Buffer.from(f.data, 'base64')); }

    const err = await ev(`window.__err`);
    chk('sin errores en la consola', Array.isArray(err) && err.length === 0, err);
  } catch (x) { mal++; console.log('  MAL  ' + x.message); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
