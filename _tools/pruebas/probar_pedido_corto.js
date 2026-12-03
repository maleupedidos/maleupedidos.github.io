/* EL PEDIDO QUE QUEDÓ CORTO (3/12/2026, 1038, s12 del flujo recorrido-pantalla).

   SBSES=<sesión admin de solo lectura> ANCHO=390|1440 [FOTOS=<carpeta>] [VIVO=1] node _tools/pruebas/probar_pedido_corto.js [base]

   Simula `pedidos_cortos_pantalla` (sin VIVO) con dos pedidos reales que estén vivos (por defecto Clubes #2658 y Red #2652, que no tiene botones: lo edita el representante;
   CORTOS='Clubes|2658:PPM:1,Red|2652:PJyQ:1' para otros) y mira, con toques:
     1. La ficha: el rojo «Quedó corto · Falta 1 …» con «Cambiarlo por otro gusto» y «Sacarlo del pedido» (≥44 px, adentro).
     2. «Sacarlo del pedido» abre «Editar productos» con ese producto ya bajado en lo que falta, y NO guarda nada.
     3. «Cambiarlo por otro gusto» lo mismo, con el cursor en el buscador.
     4. ARMADO: la tarjeta del pedido tiene el rojo.
   Con VIVO=1 no simula: lee la base de verdad y espera 0 cortos (hoy no hay ninguno).
   La guarda de solo lectura corta todo envío (window.__bloqueados): no se escribe nada. */
'use strict';
const fs = require('fs'), path = require('path');
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const BASE = process.argv[2] || 'http://localhost:8170';
const W = Number(process.env.ANCHO || 390), H = W > 800 ? 900 : 844, FOTOS = process.env.FOTOS || '';
const VIVO = !!process.env.VIVO;
const CORTOS = (process.env.CORTOS || 'Clubes|2658:PPM:1,Red|2652:PJyQ:1').split(',').map((s) => { const p = s.split(':'); return { k: p[0], a: p[1], q: Number(p[2]) }; });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let fallas = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  MAL  ') + m); if (!c) fallas++; };

(async () => {
  const cli = await abrir(); const ev = (e) => evaluar(cli, e);
  const foto = async (n) => { if (!FOTOS) return; const r = await cli.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(FOTOS, W + '_' + n + '.png'), Buffer.from(r.data, 'base64')); };
  const tocar = async (sel) => {
    const r = await ev(`(function(){var b=${sel};if(!b)return null;b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2};})()`);
    if (!r) return false;
    await pausa(250);
    const r2 = await ev(`(function(){var b=${sel};var q=b.getBoundingClientRect();return {x:q.left+q.width/2,y:q.top+q.height/2};})()`);
    if (W <= 800) { await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r2] }); await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r2.x, y: r2.y, button: 'left', clickCount: 1 }); await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r2.x, y: r2.y, button: 'left', clickCount: 1 }); }
    await pausa(700); return true;
  };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W <= 800 });
    if (W <= 800) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('prueba') + sbses(process.env.SBSES, 'tadeo')
      + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};' });
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION&&typeof pcortoHtml==='function'`)) break; } catch (e) {} await pausa(200); }
    await pausa(2500);
    ok(await ev(`typeof pcortoHtml==='function'&&typeof pcortoAccion==='function'`), 'el módulo del rojo está cargado');
    /* Simular la lectura (sin VIVO) */
    const nombres = await ev(`(function(){var o=window._baseRpc;window.__rpc=[];var C=${JSON.stringify(CORTOS)};
      var res={};C.forEach(function(c){(res[c.k]=res[c.k]||[]).push({a:c.a,nom:(typeof PN!=='undefined'&&PN[c.a])||c.a,u:'u',q:c.q,motivo:c.k.indexOf('Red')===0?'proveedor':'deposito',dep:'ustariz',depNom:'Depósito Ustariz',prov:'Bernardo Pisano'});});
      window._baseRpc=function(rpc,a){window.__rpc.push(rpc);
        if(rpc==='pedidos_cortos_pantalla'&&!${VIVO})return Promise.resolve({ok:true,cortos:JSON.parse(JSON.stringify(res))});
        return o.apply(this,arguments);};
      try{_pcorto.d=null;_pcorto.t=0;}catch(e){}
      return true;})()`);
    /* Esperar a que haya pedidos cargados */
    await ev(`go('pedidos');1`);
    for (let i = 0; i < 120; i++) { if (await ev(`!!(D&&D.pedidos&&D.pedidos.length)`)) break; await pausa(500); }
    const vivos = await ev(`(function(){var C=${JSON.stringify(CORTOS)};return C.map(function(c){var h=c.k.split('|')[0],n=c.k.split('|')[1];var p=(D.pedidos||[]).filter(function(x){return x.h===h&&String(x.n)===n;})[0];return {k:c.k,existe:!!p,es:p&&p.es,tiene:!!(p&&(p.p||[]).some(function(x){return x.a===c.a;})),q:p&&((p.p||[]).filter(function(x){return x.a===c.a;})[0]||{}).q};});})()`);
    console.log('  pedidos de la prueba: ' + JSON.stringify(vivos));
    const c0 = CORTOS[0], v0 = vivos[0];
    ok(v0.existe && v0.tiene, c0.k + ' existe y lleva ' + c0.a + ' (si no, la prueba no examina nada)');

    if (VIVO) {
      await ev(`pcortoCargar(true);1`); await pausa(4000);
      const n = await ev(`Object.keys(_pcorto.d||{}).length`);
      ok(n === 0, 'VIVO: la base dice 0 pedidos cortos (dio ' + n + ')');
    }

    /* 1. La ficha */
    const [h0, n0] = c0.k.split('|');
    await ev(`openOrdDetail(${JSON.stringify(h0)},${JSON.stringify(n0)});1`);
    for (let i = 0; i < 40; i++) { if (await ev(`!!document.querySelector('.pcorto[data-k="${c0.k}"] .pcorto-b')`)) break; await pausa(250); }
    await ev(`(function(){var e=document.querySelector('.pcorto[data-k="${c0.k}"]');if(e)e.scrollIntoView({block:'center'});})();1`);
    await pausa(900);   /* el cajón de la ficha entra deslizándose: medir en el medio da «afuera» */
    const f1 = await ev(`(function(){var e=document.querySelector('.pcorto[data-k="${c0.k}"]');if(!e)return null;
      var bs=[].map.call(e.querySelectorAll('.pcorto-b'),function(b){var q=b.getBoundingClientRect();return {t:b.textContent,alto:Math.round(q.height),dentro:q.left>=0&&q.right<=innerWidth+1,visible:b.checkVisibility()};});
      return {texto:e.innerText,bs:bs,visible:e.checkVisibility()};})()`);
    await foto('1_ficha');
    if (VIVO) { ok(!f1 || !f1.bs.length, 'VIVO: la ficha no muestra rojo'); }
    else {
      ok(f1 && f1.visible, 'ficha: el rojo se ve');
      ok(f1 && /Quedó corto/i.test(f1.texto) && new RegExp('Falta ' + c0.q).test(f1.texto), 'ficha: dice «Quedó corto · Falta ' + c0.q + ' …» → ' + JSON.stringify(f1 && f1.texto));
      ok(f1 && f1.bs.length === 2 && /Cambiarlo por otro gusto/.test(f1.bs[0].t) && /Sacarlo del pedido/.test(f1.bs[1].t), 'ficha: las dos salidas');
      ok(f1 && f1.bs.every((b) => b.alto >= 44 && b.dentro && b.visible), 'ficha: botones de 44 px o más, adentro de la pantalla → ' + JSON.stringify(f1 && f1.bs));

      /* 2. Sacarlo del pedido */
      await tocar(`document.querySelectorAll('.pcorto[data-k="${c0.k}"] .pcorto-b')[1]`);
      const uid = 'ordEd-' + h0 + '-' + n0;
      /* La primera vez trae el stock antes de abrir (puede tardar): hasta 40 s. */
      for (let i = 0; i < 160; i++) { if (await ev(`!!window['_ed_${uid}']&&!!document.getElementById('${uid}')&&!document.getElementById('${uid}').classList.contains('hidden')`)) break; await pausa(250); }
      await pausa(2500);   /* que pase un repintado de la ficha, si viene */
      const f2 = await ev(`(function(){var ed=window['_ed_${uid}'];if(!ed)return null;var l=(ed.lineas||[]).filter(function(x){return x.a===${JSON.stringify(c0.a)};})[0];var b=document.getElementById('${uid}');var q=b.getBoundingClientRect();return {q:l&&l.q,qOrig:l&&l.qOrig,abierto:!b.classList.contains('hidden'),enPantalla:q.top<innerHeight&&q.bottom>0};})()`);
      await foto('2_sacar');
      ok(f2 && f2.abierto, '«Sacarlo»: abre Editar productos');
      ok(f2 && f2.q === f2.qOrig - c0.q, '«Sacarlo»: ' + c0.a + ' baja de ' + (f2 && f2.qOrig) + ' a ' + (f2 && f2.q));
      /* 3. Cambiarlo: cerrar el editor y volver a entrar por el otro botón */
      await ev(`(function(){var b=document.getElementById('${uid}');b.classList.add('hidden');b.innerHTML='';delete window['_ed_${uid}'];})();1`);
      await tocar(`document.querySelectorAll('.pcorto[data-k="${c0.k}"] .pcorto-b')[0]`);
      for (let i = 0; i < 50; i++) { if (await ev(`!!window['_ed_${uid}']&&!document.getElementById('${uid}').classList.contains('hidden')`)) break; await pausa(250); }
      await pausa(400);
      const f3 = await ev(`(function(){var ed=window['_ed_${uid}'];if(!ed)return null;var l=(ed.lineas||[]).filter(function(x){return x.a===${JSON.stringify(c0.a)};})[0];return {q:l&&l.q,qOrig:l&&l.qOrig,foco:document.activeElement&&document.activeElement.id};})()`);
      await foto('3_cambiar');
      ok(f3 && f3.q === f3.qOrig - c0.q, '«Cambiarlo»: ' + c0.a + ' bajado en lo que falta (' + (f3 && f3.qOrig) + ' → ' + (f3 && f3.q) + ')');
      ok(f3 && f3.foco === uid + '-q', '«Cambiarlo»: el cursor queda en el buscador (' + (f3 && f3.foco) + ')');
      await ev(`(function(){var b=document.getElementById('${uid}');b.classList.add('hidden');b.innerHTML='';delete window['_ed_${uid}'];})();1`);
    }

    /* 4. ARMADO */
    try { await ev(`(document.querySelector('.modal-overlay.show .modal-close')||{click:function(){}}).click();try{closeOrdDetail()}catch(e){};1`); } catch (e) {}
    await ev(`go('ruta');1`); await pausa(1500);
    await ev(`(function(){var t=document.querySelector('#pg-ruta .tab[data-tab="armado"]');if(t)t.click();})();1`);
    for (let i = 0; i < 60; i++) { if (await ev(`document.querySelectorAll('#pg-ruta .armado-card').length>0`)) break; await pausa(500); }
    await pausa(1500);
    const f4 = await ev(`(function(){var C=${JSON.stringify(CORTOS)};var tarjetas=document.querySelectorAll('#pg-ruta .armado-card').length;
      var r=C.map(function(c){var e=[].filter.call(document.querySelectorAll('#pg-ruta .pcorto[data-k]'),function(x){return (','+x.getAttribute('data-k')+',').indexOf(','+c.k+',')>=0;})[0];
        if(!e)return {k:c.k,hay:false};e.scrollIntoView({block:'center'});var bs=[].map.call(e.querySelectorAll('.pcorto-b'),function(b){var q=b.getBoundingClientRect();return {alto:Math.round(q.height),dentro:q.left>=0&&q.right<=innerWidth+1};});
        return {k:c.k,hay:true,texto:e.innerText.slice(0,260),visible:e.checkVisibility(),bs:bs};});
      return {tarjetas:tarjetas,r:r};})()`);
    await foto('4_armado');
    console.log('  ARMADO: ' + f4.tarjetas + ' tarjetas examinadas · ' + JSON.stringify(f4.r));
    ok(f4.tarjetas > 0, 'ARMADO: hay tarjetas (si no, no se examinó nada)');
    if (!VIVO) {
      const enArm = f4.r.filter((x) => x.hay);
      ok(enArm.length >= 1, 'ARMADO: al menos un pedido de la prueba sale en rojo');
      ok(enArm.every((x) => x.visible && (x.k.indexOf('Red|') === 0 ? (x.bs.length === 0 && /Es de la Red/.test(x.texto)) : (x.bs.length === 2 && x.bs.every((b) => b.alto >= 44 && b.dentro)))), 'ARMADO: el rojo se ve; dos botones de 44 px adentro, o «Es de la Red» sin botones');
    } else ok(f4.r.every((x) => !x.hay || !/Falta/.test(x.texto)), 'VIVO: ARMADO sin rojo');

    /* La guarda corta todo lo que no es lectura. Lo de fondo del ERP (latido, medición) no es de esta pantalla: se lista y se
       mira que nada sea guardar un pedido. */
    const bloq = await ev(`(window.__bloqueados||[]).slice()`);
    console.log('  cortados por la guarda: ' + JSON.stringify(bloq.map((x) => x.slice(0, 70))));
    ok(!bloq.some((x) => /editarPedido|pedido_editar|npGuardar|guardar|updatePedido/i.test(x)), 'no se intentó guardar el pedido (' + bloq.length + ' envíos de fondo cortados)');
    const errs = await ev(`(window.__err||window.__errores||[]).slice(0,5)`);
    ok(!errs || !errs.length, 'sin errores de JS → ' + JSON.stringify(errs));
  } catch (e) { console.log('  MAL  reventó: ' + (e && e.stack || e)); fallas++; }
  finally { try { cli.cerrar && cli.cerrar(); } catch (e) {} }
  console.log(fallas ? '\n' + fallas + ' MAL (' + W + ')' : '\nTODO OK (' + W + ')');
  process.exit(fallas ? 1 : 0);
})();
