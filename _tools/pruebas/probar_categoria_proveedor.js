/* COMPRAS › LA CATEGORÍA DE CADA PROVEEDOR Y LA HORA DE LA BÚSQUEDA (3/12/2026, 1020).

   SBSES=<sesión admin de solo lectura> ANCHO=390|1440 [FOTOS=<carpeta>] [VIVO=1: la categoría la lee de la base de verdad] node _tools/pruebas/probar_categoria_proveedor.js [base]

   Simula `prov_compra_pantalla` y `prov_compra_fijar` (la prueba no depende de que la 1020 esté aplicada) y mira, con toques:
     1. La tarjeta de Claudia Polito dice «Categoría B»; la de Le Unike además avisa «Ya no encaja en B … es de A» con Revisar.
     2. Tocar la categoría abre el editor con la propuesta; elegir C y Guardar manda {proveedor, clase:'C', …} a la base.
     3. El retiro de un B: el modal pide la hora; tocar un día sin hora NO programa y lo dice; con 9:30 manda `hora:'09:30'`.
     4. + Nueva compra de un B con fecha y sin hora: el botón dice «Poné a qué hora la buscás» y no se puede tocar; con la
        hora se habilita y la compra sale con `llegaHora`.
   La guarda de solo lectura corta todo envío: no se escribe nada. */
'use strict';
const fs = require('fs'), path = require('path');
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const BASE = process.argv[2] || 'http://localhost:8093';
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844, FOTOS = process.env.FOTOS || '';
const VIVO_ = !!process.env.VIVO;
const pausa = ms => new Promise(r => setTimeout(r, ms));
const hoy = new Date(Date.now() - 3 * 3600e3), dow = hoy.getUTCDay();
const MAR = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + (((2 - dow + 7) % 7) || 7))).toISOString().slice(0, 10);

(async () => {
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  const out = { ancho: W, martes: MAR };
  const foto = async n => { if (!FOTOS) return; const r = await cli.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(FOTOS, W + '_' + n + '.png'), Buffer.from(r.data, 'base64')); };
  const tocar = async sel => {
    const r = await ev(`(function(){var b=${sel};if(!b)return null;b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2};})()`);
    if (!r) return false;
    if (W <= 800) { await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] }); await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); }
    await pausa(700); return true;
  };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 800 });
    if (W <= 800) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('prueba') + sbses(process.env.SBSES, 'tadeo')
      + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};' });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(2500);
    out.simulado = await ev(`(function(){var o=window._baseRpc;if(typeof o!=='function')return false;window.__fijar=[];
      var P={ok:true,provs:[
        {n:'Claudia Polito',clase:'B',propuesta:'B',semanas:7,de:12,encaja:true,cierreDow:2,cierreTxt:'mar',sinOfrecer:2,sinOfrecerDesde:'2026-12-11'},
        {n:'Le Unike',clase:'B',propuesta:'A',semanas:11,de:12,encaja:false,cierreDow:2,cierreTxt:'mar'},
        {n:'Bernardo Pisano',clase:'A',propuesta:'A',semanas:12,de:12,encaja:true,cierreDow:4,cierreHora:'12:00',buscaDow:5},
        {n:'Sevuchitas',clase:'A',propuesta:'A',semanas:12,de:12,encaja:true,cierreDow:4,cierreHora:'12:00',buscaDow:5}]};
      window._baseRpc=function(rpc,a){
        if(rpc==='prov_compra_pantalla'&&!${JSON.stringify(!!process.env.VIVO)})return Promise.resolve(JSON.parse(JSON.stringify(P)));
        if(rpc==='prov_compra_fijar'){window.__fijar.push(a&&a.p);return Promise.resolve({ok:true,proveedor:a.p.proveedor,clase:a.p.clase});}
        if(rpc==='prov_llegada_pantalla')return Promise.resolve({ok:true,fecha:${JSON.stringify(MAR)},por:'programado',texto:'el retiro programado (prueba)'});
        return o.apply(this,arguments);};
      window.__hojas=[];var oh=window._hojaPost;if(typeof oh==='function')window._hojaPost=function(b){window.__hojas.push(JSON.parse(JSON.stringify(b)));return Promise.resolve({ok:true});};
      window.__compras=[];var od=window._ordenDirecta;if(typeof od==='function')window._ordenDirecta=function(p){if(p&&p.action==='compraManual')window.__compras.push(JSON.parse(JSON.stringify(p)));return Promise.resolve({ok:true,orderNo:'OC-PRUEBA'});};
      return true;})()`);
    await ev(`go('busqueda'); 1`);
    for (let i = 0; i < 120; i++) { try { if (await ev(`typeof abaSwitchTab==='function'&&!!document.querySelector('.pc-clase')`)) break; } catch (e) {} await pausa(500); }
    await pausa(1000);

    /* 1. La tarjeta */
    out.t1 = await ev(`(function(){var r={};[].forEach.call(document.querySelectorAll('.pc-clase'),function(b){var c=b.closest('[class*="pc"]');var card=b.parentNode;while(card&&!card.querySelector('.pc-h'))card=card.parentNode;var n=card?card.querySelector('.pc-h').innerText.split('\\n')[0]:'?';var q=b.getBoundingClientRect();r[n]={chip:b.textContent,alto:Math.round(q.height),dentro:q.right<=innerWidth+1,aviso:(card&&card.querySelector('.pc-encaja')||{}).textContent||''};});return r;})()`);
    out.ojo_encaja = await ev(`(function(){var e=document.querySelector('.pc-encaja');if(!e)return null;e.scrollIntoView({block:'center'});return e.textContent;})()`);
    await foto('1_tarjetas');

    /* 2. El editor de la categoría */
    await ev(`document.querySelector('.pc-encaja')&&document.querySelector('.pc-encaja').scrollIntoView({block:'center'});1`);
    await tocar(`document.querySelector('.pc-encaja button')`);
    out.t2_abierto = await ev(`(function(){var o=document.getElementById('claOverlay');return {abierto:o.classList.contains('show'),titulo:document.getElementById('claTitle').textContent,info:document.getElementById('claInfo').textContent,sel:(document.querySelector('.cla-opt.sel .day')||{}).textContent};})()`);
    await foto('2_editor');
    await tocar(`[].filter.call(document.querySelectorAll('.cla-opt'),function(b){return b.querySelector('.day').textContent==='C';})[0]`);
    await tocar(`document.getElementById('claGuardar')`);
    await pausa(800);
    out.t2_fijar = await ev('window.__fijar');
    out.t2_cerro = await ev(`!document.getElementById('claOverlay').classList.contains('show')`);

    /* 3. El retiro de un B pide hora */
    await ev(`openProgModal('Claudia Polito'); 1`); await pausa(500);
    out.t3_hint = await ev(`document.getElementById('progHoraHint').textContent`);
    await foto('3_retiro');
    await tocar(`document.querySelector('#progOptions .prog-opt')`);
    out.t3_sin_hora = await ev(`({sigueAbierto:document.getElementById('progOverlay').classList.contains('show'),hint:document.getElementById('progHoraHint').textContent,falta:document.getElementById('progHoraHint').classList.contains('falta'),envios:window.__hojas.length})`);
    await ev(`document.getElementById('progHora').value='09:30';1`);
    await tocar(`document.querySelector('#progOptions .prog-opt')`);
    await pausa(800);
    await pausa(500);
    out.t3_aviso_despues = await ev(`[].some.call(document.querySelectorAll('.pc-encaja'),function(x){return /Sin búsqueda fijada/.test(x.textContent);})`);
    out.t3_con_hora = await ev(`({cerro:!document.getElementById('progOverlay').classList.contains('show'),envio:window.__hojas[window.__hojas.length-1]||null})`);

    /* 4. + Nueva compra de un B */
    await ev(`abaSwitchTab('nuevo'); 1`); await pausa(1500);
    await ev(`(function(){var s=document.getElementById('npProv');s.value='Claudia Polito';s.dispatchEvent(new Event('change'));return 1;})()`);
    await pausa(1500);
    await ev(`(function(){var i=document.querySelector('#npProductsList input[id^="npq_"]');if(!i)return 0;i.value='2';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
    await pausa(800);
    const est = () => ev(`(function(){var b=document.getElementById('npConfirm'),f=document.getElementById('npLlegaField'),h=document.getElementById('npLlegaHora'),q=h&&h.getBoundingClientRect();return {fecha:document.getElementById('npLlegaEl').value,hora:h&&h.value,horaVisible:!!q&&q.height>0,horaDentro:!!q&&q.right<=innerWidth+1,boton:b.textContent.trim(),habilitado:!b.disabled};})()`);
    out.t4_sin_hora = await est();
    await ev(`document.getElementById('npLlegaField').scrollIntoView({block:'center'});1`);
    await foto('4_nueva_sin_hora');
    await ev(`document.getElementById('npConfirm').scrollIntoView({block:'center'});1`);
    await foto('5_boton_sin_hora');
    await ev(`(function(){var h=document.getElementById('npLlegaHora');h.value='10:00';h.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
    await pausa(500);
    out.t4_con_hora = await est();
    await tocar(`document.getElementById('npConfirm')`);
    await pausa(1500);
    const c = await ev('window.__compras[0]||null');
    out.t4_payload = c ? { proveedor: c.proveedor, llegaEl: c.llegaEl, llegaHora: c.llegaHora } : null;
    out.errores = await ev('(window.__err||[]).slice(0,5)');

    const t1 = out.t1 || {}, cp = t1['Claudia Polito'] || {}, lu = t1['Le Unike'] || {};
    const sinOfOk = VIVO_ || (/Sin búsqueda fijada: desde el vie 11\/12 la tienda no ofrece 2 productos/.test(cp.aviso) && out.t3_aviso_despues === false);
    const f = (out.t2_fijar || [])[0] || {};
    out.VERDE = !!(sinOfOk && cp.chip === 'Categoría B' && cp.dentro && /Ya no encaja en B: se lo buscó en 11 de las últimas 12 semanas/.test(lu.aviso) && /es de A/.test(lu.aviso)
      && out.t2_abierto.abierto && out.t2_abierto.sel === 'B' && /propone A/.test(out.t2_abierto.info)
      && f.proveedor === 'Le Unike' && f.clase === 'C' && out.t2_cerro
      && out.t3_sin_hora.sigueAbierto && out.t3_sin_hora.falta && out.t3_sin_hora.envios === 0
      && out.t3_con_hora.cerro && out.t3_con_hora.envio && out.t3_con_hora.envio.hora === '09:30'
      && out.t4_sin_hora.horaVisible && out.t4_sin_hora.horaDentro && out.t4_sin_hora.fecha && !out.t4_sin_hora.habilitado && /hora/.test(out.t4_sin_hora.boton)
      && out.t4_con_hora.habilitado && out.t4_payload && out.t4_payload.llegaHora === '10:00'
      && !(out.errores || []).length);
    console.log(JSON.stringify(out, null, 1));
  } finally { cli.matar ? cli.matar() : cli.cerrar(); }
})().catch(e => { console.error(e); process.exit(1); });
