/* «¿CÓMO NOS CONOCIÓ?» EN TODOS LOS CAMINOS Y MANZANARES POR BARRIO (1128, 9/12/2026).

   SBSES=<sesión admin temporal> NUEVO=<tel que nunca compró> VIEJO=<tel que ya compró> ANCHO=393|1440 [ESPERA_NOV=11]
     node _tools/pruebas/probar_conocio_1128.js [base=http://localhost:8177]

   La sesión: `estancias/scripts/migraciones/sesion_prueba.py crear <archivo> tadeo admin`. La guarda de solo lectura deja
   pasar `casa_es_nueva` (es una lectura: STABLE, contesta {preguntar}); toda escritura se corta. Los teléfonos van por
   variable de entorno: este repo es público. Sostiene, contra la base de verdad:
   · + PEDIDO Home SIN LOTE con un teléfono nuevo: pregunta (hasta el 1128 no preguntaba sin lote); con uno viejo, no;
   · + PEDIDO zona Red con un teléfono nuevo: pregunta (hasta el 1128 Red nunca preguntaba), abre «Más datos», y
     GUARDAR sin contestar marca el error; contestada, el alta lleva comoNosConocio;
   · Mi Portal (el autopedido): con un teléfono nuevo pregunta, el botón no está tapado y entra en el ancho; sin contestar
     no deja guardar; contestada, «Por mí» viaja como vendedor con el nombre del representante; con uno viejo, no pregunta;
   · Planificación › Mayo 2027: el objetivo de Manzanares (O-012) se mide solo («Pedidos en Manzanares»), sin − ni +;
   · Tendencia: «Casas nuevas por barrio» aparece con los barrios de la base;
   · consola sin errores y ninguna escritura salió a la base. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const BASE = process.argv[2] || 'http://localhost:8177';
const W = Number(process.env.ANCHO || 393), H = W > 800 ? 900 : 852;
const NUEVO = String(process.env.NUEVO || ''), VIEJO = String(process.env.VIEJO || '');
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '  -> ' + JSON.stringify(d).slice(0, 500) : '')); } };

(async () => {
  if (!process.env.SBSES || NUEVO.length < 10 || VIEJO.length < 10) { console.log('Faltan SBSES, NUEVO o VIEJO'); process.exit(1); }
  const ses = JSON.stringify({ usuario: 'tadeo', rol: 'admin', nombre: 'Tadeo Ustariz', ts: Date.now() });
  const prep = `try{localStorage.setItem('maleu_token','prueba');localStorage.setItem('maleu_panel_session',${JSON.stringify(ses)});}catch(e){}`
    + ';window.__err=[];window.addEventListener("error",function(e){window.__err.push(String(e.message));});'
    + 'window.addEventListener("unhandledrejection",function(e){window.__err.push("promise: "+String(e.reason));});'
    + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};';
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  const esperar = async (expr, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 15000)) { try { const v = await ev(expr); if (v) return v; } catch (e) {} await pausa(250); } return null; };
  const libre = (sel) => ev(`(function(){var b=document.querySelector(${JSON.stringify(sel)});if(!b)return null;b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return {mismo:e===b||b.contains(e),alto:Math.round(q.height),der:Math.round(q.right),izq:Math.round(q.left)};})()`);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: W > 800 ? 1 : 2, mobile: W <= 800 });
    if (W <= 800) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep + sbses(process.env.SBSES, 'tadeo', ['casa_es_nueva']) });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html?prueba=1' });
    await esperar(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`, 40000);
    await pausa(2500);

    /* ── 1) + PEDIDO ── */
    await ev(`go('ruta'); 1`);
    await esperar(`typeof npSetZona==='function'&&typeof npConocioChequear==='function'`, 30000);
    await ev(`(function(){ try{ switchTab('nuevo'); }catch(e){} try{ npReset(); }catch(e){} return 1; })()`);
    await pausa(1500);
    const npPon = (zona, tel, lote) => ev(`(function(){ npReset(); npSetZona(${JSON.stringify(zona)});
      document.getElementById('npNombre').value='PRUEBA Conocio'; var t=document.getElementById('npTel'); t.value=${JSON.stringify(tel)};
      var l=document.getElementById('npLote'); if(l)l.value=${JSON.stringify(lote || '')};
      t.dispatchEvent(new FocusEvent('focusout',{bubbles:true})); return 1; })()`);
    const npVis = `(function(){var w=document.getElementById('npConocioWrap');return w&&w.style.display!=='none'&&w.offsetParent!==null;})()`;

    await npPon('Home', NUEVO, '');
    chk('+ PEDIDO Home sin lote, teléfono nuevo: pregunta', !!await esperar(npVis, 8000));
    await npPon('Home', VIEJO, '');
    await pausa(2500);
    chk('+ PEDIDO Home sin lote, teléfono que ya compró: no pregunta', !await ev(npVis));

    await npPon('Red', NUEVO, '');
    const redVe = await esperar(npVis, 8000);
    chk('+ PEDIDO zona Red, teléfono nuevo: pregunta y abre «Más datos»', !!redVe && await ev(`document.getElementById('npMasDatos').open`));
    const errSin = await ev(`(function(){ try{ npGuardar(); }catch(e){ return 'revento: '+e.message; } return !!document.querySelector('.np-err[data-de="npConocio"]'); })()`);
    chk('+ PEDIDO Red: GUARDAR sin contestar marca «elegí cómo nos conoció»', errSin === true, errSin);
    const chip = await libre('#npConocio .np-chip[data-v="instagram"]');
    chk('+ PEDIDO Red: el chip no está tapado y entra en el ancho', chip && chip.mismo && chip.der <= W && chip.izq >= 0, chip);
    await ev(`npConocioElegir(document.querySelector('#npConocio .np-chip[data-v="instagram"]')); 1`);
    chk('+ PEDIDO Red: contestada, el alta lleva comoNosConocio=instagram', await ev(`JSON.stringify(_npConocioValor())`) === '{"v":"instagram","d":""}');
    await npPon('Red', VIEJO, '');
    await pausa(2500);
    chk('+ PEDIDO Red, teléfono que ya compró: no pregunta', !await ev(npVis));
    await npPon('Clubes', NUEVO, '');
    await pausa(1500);
    chk('+ PEDIDO Clubes: no pregunta (no es una casa)', !await ev(npVis));
    await ev(`npReset(); 1`);

    /* ── 2) Mi Portal ── */
    await ev(`go('miportal'); 1`);
    await esperar(`typeof redConChequear==='function'&&typeof showNuevoPedido==='function'`, 30000);
    await pausa(1500);
    /* «Datos del cliente» se muestra con algo en el carrito (como en la vida real): un producto, solo en esta página. */
    const rpPon = (tel) => ev(`(function(){ showNuevoPedido(); if(!Object.keys(cart).some(function(k){return cart[k]>0;})){ cart[PRODUCTOS[0].id]=1; updateCart(); } redConReset(); document.getElementById('f-cliente').value='PRUEBA Conocio';
      document.getElementById('f-barrio').value='La Escondida'; document.getElementById('f-lote').value='';
      var t=document.getElementById('f-telefono'); t.value=${JSON.stringify(tel)}; t.dispatchEvent(new FocusEvent('focusout',{bubbles:true})); return 1; })()`);
    const rpVis = `(function(){var w=document.getElementById('fld-conocio');return !!w&&!w.hidden&&w.offsetParent!==null;})()`;
    await rpPon(NUEVO);
    chk('Mi Portal, teléfono nuevo sin lote: pregunta', !!await esperar(rpVis, 8000));
    const rpSin = await ev(`(function(){ setPago(document.querySelector('.pago-opt[data-val="Efectivo"]')); document.getElementById('f-dia').value=document.getElementById('f-dia').value||'2027-01-08';
      document.getElementById('f-direccion').value='prueba'; return validateNuevo()===false && document.getElementById('fld-conocio').classList.contains('invalid'); })()`);
    chk('Mi Portal: sin contestar no deja guardar y marca la pregunta', rpSin === true, rpSin);
    const rpB = await libre('#redConOps .red-con-op[data-v="vendedor"]');
    chk('Mi Portal: «Por mí» no está tapado, mide 44 px o más y entra en el ancho', rpB && rpB.mismo && rpB.alto >= 44 && rpB.der <= W, rpB);
    await ev(`redConElegir(document.querySelector('#redConOps .red-con-op[data-v="vendedor"]')); 1`);
    const val = await ev(`JSON.stringify({v:redConValor(),pago:document.querySelector('.pago-opt.sel')&&document.querySelector('.pago-opt.sel').dataset.val,ok:validateNuevo()})`);
    const vj = JSON.parse(val);
    const quien = await ev(`(session&&session.nombre)||''`);
    chk('Mi Portal: contestada, viaja vendedor con el nombre de quien carga («' + quien + '») y el pago sigue elegido', vj.v && vj.v.v === 'vendedor' && vj.v.d === quien && vj.pago === 'Efectivo' && vj.ok === true, vj);
    await ev(`redConElegir(document.querySelector('#redConOps .red-con-op[data-v="recomendacion"]')); document.getElementById('f-conocio-quien').value='  Ana  '; 1`);
    chk('Mi Portal: «Se lo recomendaron» pide quién y lo manda', await ev(`JSON.stringify(redConValor())`) === '{"v":"recomendacion","d":"Ana"}');
    await rpPon(VIEJO);
    await pausa(2500);
    chk('Mi Portal, teléfono que ya compró: no pregunta', !await ev(rpVis));
    await ev(`try{ _redApLimpiar(); }catch(e){} 1`);

    /* ── 3) Planificación › Mayo 2027: el objetivo de Manzanares se mide solo ── */
    await ev(`go('planificacion'); 1`);
    await esperar(`typeof planMesShift==='function'&&!!document.getElementById('planAreas')`, 20000);
    await pausa(1500);
    /* Hasta mayo de 2027 con la flecha del mes, como la toca Tadeo. */
    let irMayo = '';
    for (let i = 0; i < 14; i++) {
      irMayo = await ev(`(function(){ var s=document.getElementById('planMesSel'); return s&&s.value||''; })()`);
      if (irMayo === 'Mayo 2027') break;
      await ev(`planMesShift(1); 1`); await pausa(400);
    }
    const obj = await esperar(`(function(){var b=document.getElementById('planAreas');var t=b&&b.innerText||'';return /Manzanares/.test(t)?t.replace(/\\s+/g,' '):null;})()`, 20000);
    chk('Mayo 2027 muestra el objetivo de Manzanares medido solo (0 / 50 pedidos)', obj && /50 pedidos en el mes en Manzanares/.test(obj) && /0\s*\/\s*50/.test(obj) && /Pedidos en Manzanares/.test(obj), { irMayo, obj: obj && obj.slice(0, 400) });
    /* El número: noviembre de 2026 contra la base (ESPERA_NOV = la consulta de la bitácora). Los Red llegan sin barrio a
       D.pedidos: si el indicador no lo saca de VD, da 8 en vez de 11. */
    if (process.env.ESPERA_NOV) {
      const nov = await esperar(`(function(){ if(!window.__planIndicador||typeof VD==='undefined'||!VD||!VD.length)return null; var v=window.__planIndicador('pedidos_zona',2026,10,30,null); return v===null?null:String(v); })()`, 30000);
      chk('pedidos_zona de noviembre 2026 = ' + process.env.ESPERA_NOV + ' (la base)', nov === String(process.env.ESPERA_NOV), nov);
    }
    const masMenos = await ev(`[].some.call(document.querySelectorAll('#planAreas .plan-obj'),function(x){return /Manzanares/.test(x.innerText)&&!!x.querySelector('button[aria-label="Uno más"]');})`);
    chk('el objetivo de Manzanares no tiene − y + (no se carga a mano)', masMenos === false, masMenos);

    /* ── 4) Tendencia: casas nuevas por barrio ── */
    await ev(`(function(){ try{ go('ventas'); }catch(e){} try{ vSwitchTab('tendencia'); }catch(e){} try{ _vtOrigenTs=0; _vtOrigenPintar(); }catch(e){} return 1; })()`);
    const tb = await esperar(`(function(){var e=document.getElementById('vtOrigen');var t=e&&e.innerText||'';return /Casas nuevas por barrio/.test(t)?t.replace(/\\s+/g,' '):null;})()`, 20000);
    chk('Tendencia muestra «Casas nuevas por barrio»', !!tb, tb);

    const err = await ev(`JSON.stringify(window.__err||[])`), bl = await ev(`JSON.stringify(window.__bloqueados||[])`);
    chk('consola sin errores', err === '[]', err);
    /* La guarda también corta lecturas que no terminan en _pantalla (catalogo_ruta, tienda_zonas…) y la medición de la UI:
       lo que importa es que no haya salido un alta, un autopedido ni un objetivo. */
    const esc = JSON.parse(bl).filter(function (x) { return /directo|alta|autopedido|objetivo|conocio/i.test(x); });
    chk('ninguna escritura del pedido ni del plan salió a la base', esc.length === 0, esc);
  } catch (e) { mal++; console.log('  MAL  revento: ' + e.message); }
  finally { try { cli.cerrar && cli.cerrar(); } catch (e) {} }
  console.log('\n  ' + ok + ' ok · ' + mal + ' mal (' + W + ' px)');
  process.exit(mal ? 1 : 0);
})();
