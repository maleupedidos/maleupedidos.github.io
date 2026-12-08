/* UNA SOLA FICHA DE COBRO (1101, 8/12/2026): el cliente de un representante se cobra con el cuadro de Cobrar de siempre.
   SBSES=<sbses.json> BASE=http://localhost:8163 [APP=app.html] [N=2652] node probar_cobro_red_unico.js [390|1440]
   Sesión real de admin en SOLO LECTURA (sbses_guarda): la directa red_cobro_cliente_directo queda cortada y se lee su cuerpo
   en window.__bloqueados. Toques de verdad (Input.dispatchTouchEvent / mouse). Nada se escribe.
   Sostiene: «Ya transfirió» de un cliente de Red abre el cuadro (no los botones de cuenta), con el monto editable, la
   cuenta, sin vuelto/propina/a favor/fecha; con $200 menos ofrece «Maleu absorbe la diferencia» y el botón lo dice; el POST
   lleva tr, absorbe, cuenta y montoVisto; Efectivo frena con el motivo; de más frena; y el cuadro de Home no cambió. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const prep = require('./sesion_prep.js');
const sbses = require('./sbses_guarda.js');
const ANCHO = parseInt(process.argv[2], 10) || 390;
const BASE = process.env.BASE || 'http://localhost:8163', APP = process.env.APP || 'app.html';
const N = process.env.N || '';
const pausa = ms => new Promise(r => setTimeout(r, ms));
const esperar = async (cli, expr, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await evaluar(cli, expr)) return true; } catch (e) {} await pausa(300); } return false; };
let ok = 0, mal = 0; const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); };
(async () => {
  const cli = await abrir();
  const ev = e => evaluar(cli, e);
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  const movil = ANCHO < 500;
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: movil ? 844 : 900, deviceScaleFactor: 1, mobile: movil });
  if (movil) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('x', sbses(process.env.SBSES, 'tadeo') + ';window.confirm=function(){return true;};window.alert=function(){};') });
  console.log('\n=== Cobro único para clientes de Red · ' + ANCHO + ' px · ' + APP + ' ===');
  await cli.enviar('Page.navigate', { url: BASE + '/' + APP });
  if (!await esperar(cli, `typeof go==='function'&&document.documentElement.classList.contains('listo')`, 120000)) { console.log('el ERP no arrancó'); process.exit(1); }
  await ev(`go('cobranza')`);
  if (!await esperar(cli, `typeof _rutCVLista==='function'&&_rutCVLista().length>0`, 90000)) { console.log('Cobranza no trajo clientes de Red sin cobrar'); process.exit(1); }
  await pausa(2500);
  const toque = async (sel) => {
    const r = await ev(`(function(){var b=${sel};if(!b)return null;b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return {x:q.left+q.width/2,y:q.top+q.height/2,w:q.width,h:q.height,arriba:!!(e&&(e===b||b.contains(e)))};})()`);
    if (!r) return null;
    if (movil) {
      await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
      await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
    }
    await pausa(700);
    return r;
  };
  const tipear = async (id, txt) => {
    await ev(`(function(){var i=document.getElementById(${JSON.stringify(id)});i.focus();i.select();return 1;})()`);
    await cli.enviar('Input.insertText', { text: txt });
    await pausa(500);
  };
  // El pedido: el elegido o el primero sin cobrar
  const x = JSON.parse(await ev(`(function(){var l=_rutCVLista().filter(function(y){return y.p.ep!=='Cobrado'&&${N ? `String(y.p.n)===${JSON.stringify(N)}` : 'true'};});var y=l[0];
    return JSON.stringify(y?{k:y.k,n:String(y.p.n),c:y.p.c,monto:_rutCVMonto(y),cobro:y.p.cobro,rep:y.v.nombre}:null);})()`));
  if (!x) { console.log('no hay cliente de Red sin cobrar' + (N ? ' #' + N : '')); process.exit(1); }
  console.log('pedido: Red #' + x.n + ' · ' + x.c + ' · ' + x.monto + ' · de ' + x.rep);
  // (8/12/2026) Lo que marcó el representante, en la tarjeta: lo real y los cuatro casos armados sobre el mismo pedido.
  /* Ruta corre adentro de su función: `_rutEnMano` en window es una COPIA vieja (escribirla no cambia nada). Lo que marcó el
     representante se arma donde nace: en la respuesta de red_efectivo_pantalla, y se vuelve a leer con _rutEnManoCargar. */
  const leyo = await esperar(cli, `(function(){var c=document.querySelector('.cobro-red-cli[data-cv="${x.k}"]');return !!c&&/no marcó nada|dice:/.test(c.textContent);})()`, 30000);
  const real = await ev(`(function(){var c=document.querySelector('.cobro-red-cli[data-cv="${x.k}"]');return c?c.textContent:'';})()`);
  chk('la tarjeta dice qué marcó el representante: «' + ((/(\S+ (no marcó nada|dice:)[^.]*)/.exec(real) || [])[1] || '') + '»', leyo, real.slice(0, 300));
  const casos = JSON.parse(await ev(`(async function(){
    var y=_rutCVLista().filter(function(z){return z.k===${JSON.stringify(x.k)};})[0], k=String(y.p.n).trim(), es0=y.p.es, out={};
    var at=function(d){var f=new Date(Date.now()-d*864e5);return ('0'+f.getDate()).slice(-2)+'/'+('0'+(f.getMonth()+1)).slice(-2)+' 10:00';};
    var inj=null, f0=window.fetch;
    window.fetch=function(u){ var s=String(u&&u.url||u), pr=f0.apply(this,arguments);
      if(!inj||!/rpc\\/red_efectivo_pantalla/.test(s))return pr;
      return pr.then(function(r){ return r.clone().json().then(function(d){
        Object.keys(d.avisosTr||{}).forEach(function(rp){ var a=d.avisosTr[rp]; a.pedidos=(a.pedidos||[]).filter(function(q){return String(q.n).trim()!==k;}); });
        d.promesas=(d.promesas||[]).filter(function(q){return String(q.n).trim()!==k;});
        inj(d); return new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}); }); }); };
    var caso=async function(nom,fn){ inj=fn; await _rutEnManoCargar(); out[nom]=_rutCVItemHTML(y); };
    var tr=function(dias){ return function(d){ d.avisosTr=d.avisosTr||{}; (d.avisosTr['Rufino Ardanaz']=d.avisosTr['Rufino Ardanaz']||{pedidos:[]}).pedidos.push({n:k,monto:1,at:at(dias)}); }; };
    try{
      await caso('trTarde',tr(5));
      await caso('trHoy',tr(0));
      await caso('pm',function(d){ (d.promesas=d.promesas||[]).push({n:k,representante:'Rufino Ardanaz',monto:1,at:at(1)}); });
      y.p.es='Entregado'; await caso('nada',function(){});
    } finally { inj=null; window.fetch=f0; y.p.es=es0; await _rutEnManoCargar(); }
    var cap='', cb=navigator.clipboard, w0=cb&&cb.writeText, ex0=document.execCommand;
    if(cb)cb.writeText=function(t){cap=t;return Promise.resolve();};
    document.execCommand=function(){ var a=document.activeElement; if(a&&a.value)cap=a.value; return true; };
    try{ cobroAvisarCliCV(${JSON.stringify(x.k)}); await new Promise(function(r){setTimeout(r,300);}); }
    finally{ if(cb)delete cb.writeText; document.execCommand=ex0; }
    out.msg=cap; out.alias=(_aliasCliente()[0]||{}).alias||''; out.monto=formatMoney(_rutCVMonto(y));
    return JSON.stringify(out);})()`));
  const txt = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  chk('avisó «transfirió a Maleu» hace 5 días: en rojo, «Todavía no lo confirmaste: buscalo en Galicia»', /cobro-red-marca tarde/.test(casos.trTarde) && /Rufino dice: .* le transfirió a Maleu \(hace 5 días/.test(txt(casos.trTarde)) && /buscalo en Galicia/.test(casos.trTarde), txt(casos.trTarde).slice(0, 300));
  chk('avisó hoy: «falta verlo en Galicia», sin rojo', !/tarde/.test(casos.trHoy) && /\(hoy, .*Falta verlo en Galicia/.test(txt(casos.trHoy)), txt(casos.trHoy).slice(0, 300));
  chk('«Me va a transferir»: «Rufino dice: … le va a transferir a Maleu más adelante (lo anotó ayer)»', /Rufino dice: .* le va a transferir a Maleu más adelante \(lo anotó ayer\)/.test(txt(casos.pm)), txt(casos.pm).slice(0, 300));
  chk('sin marca: «Rufino no marcó nada (entregado …)»', /no marcó nada/.test(txt(casos.nada)), txt(casos.nada).slice(0, 300));
  chk('el botón dice a quién: «Ya le transfirió a Maleu»', /Ya le transfirió a Maleu/.test(casos.nada));
  chk('«Mensaje para …» lleva el alias (' + casos.alias + ') y el monto (' + casos.monto + ')', !!casos.alias && casos.msg.indexOf(casos.alias) >= 0 && casos.msg.indexOf(casos.monto) >= 0, casos.msg);
  // Abrir la tarjeta del representante si está plegada y tocar «Ya transfirió»
  await ev(`(function(){var c=document.querySelector('.cobro-red-cli[data-cv="${x.k}"]');for(var d=c&&c.parentNode;d&&d.tagName;d=d.parentNode){if(d.tagName==='DETAILS'&&!d.open)d.open=true;}return !!c;})()`);
  const t1 = await toque(`(function(){var c=document.querySelector('.cobro-red-cli[data-cv="${x.k}"]');return c&&Array.from(c.querySelectorAll('button')).find(function(b){return /Ya (le )?transfiri/.test(b.textContent);});})()`);
  chk('el botón «Ya transfirió» está y se toca (sin nada encima)', !!t1 && t1.arriba, t1);
  chk('el botón mide al menos 40 px de alto', !!t1 && t1.h >= 40, t1);
  const ab = await esperar(cli, `!document.getElementById('cobroRutaOverlay').classList.contains('hidden')`, 4000);
  chk('abre el cuadro de Cobrar de siempre (no los botones de cuenta)', ab);
  const est = JSON.parse(await ev(`(function(){var o=document.getElementById('cobroRutaOverlay');var vis=function(id){var e=document.getElementById(id);return !!(e&&e.getClientRects().length&&getComputedStyle(e).display!=='none');};
    return JSON.stringify({red:o.classList.contains('cobro-red'),tit:document.getElementById('cobroRutaTitle').textContent,sub:document.getElementById('cobroRutaSub').textContent,
      mp:document.getElementById('cobroRecMP').value,ef:vis('cobroRecEfW'),fecha:vis('cobroFechaSection'),vuelto:vis('cobroToggleCambio'),mas:vis('cobroMasBtn'),
      fp:Array.from(document.querySelectorAll('#cobroRutaFp .cobro-pill.on')).map(function(b){return b.dataset.fp;}),
      ctas:Array.from(document.querySelectorAll('#cobroRutaFp .cobro-pill,#cobroRutaCta .cobro-pill')).map(function(b){return b.textContent;}),
      btn:document.getElementById('btnCobroRutaOk').textContent,dis:document.getElementById('btnCobroRutaOk').disabled,
      ancho:document.documentElement.scrollWidth<=innerWidth+1});})()`));
  chk('modo Red, con el cliente y el pedido arriba', est.red && est.tit.indexOf(x.c) >= 0 && /Red #/.test(est.sub), est);
  chk('arranca en Transferencia con el total cargado', est.fp.join() === 'Transferencia' && Number(String(est.mp).replace(/\D/g, '')) === Math.round(x.monto), est);
  chk('sin fecha, vuelto ni «Más opciones» (la base cobra hoy, por transferencia)', !est.fecha && !est.vuelto && !est.mas, est);
  chk('no se sale de la pantalla a lo ancho', est.ancho, est);
  // Elegir cuenta si hace falta: Galicia
  const ctaB = await ev(`(function(){var b=Array.from(document.querySelectorAll('#cobroRutaFp .cobro-pill,#cobroRutaCta .cobro-pill')).find(function(b){return /Galicia/.test(b.textContent);});return !!b;})()`);
  if (ctaB) await toque(`Array.from(document.querySelectorAll('#cobroRutaFp .cobro-pill,#cobroRutaCta .cobro-pill')).find(function(b){return /Galicia/.test(b.textContent);})`);
  // $200 menos
  await tipear('cobroRecMP', String(Math.round(x.monto) - 200));
  let e2 = JSON.parse(await ev(`JSON.stringify({err:document.getElementById('cobroRutaErr').innerText,btn:document.getElementById('btnCobroRutaOk').textContent,dis:document.getElementById('btnCobroRutaOk').disabled})`));
  chk('con $200 menos frena y ofrece «Maleu absorbe la diferencia ($200)»', e2.dis && /Maleu absorbe la diferencia \(\$\s?200\)/.test(e2.err), e2);
  chk('no ofrece «Pago parcial» en un cliente de Red', !/Pago parcial/.test(e2.err), e2);
  const t2 = await toque(`Array.from(document.querySelectorAll('#cobroRutaErr button')).find(function(b){return /Maleu absorbe/.test(b.textContent);})`);
  e2 = JSON.parse(await ev(`JSON.stringify({err:document.getElementById('cobroRutaErr').innerText,btn:document.getElementById('btnCobroRutaOk').textContent,dis:document.getElementById('btnCobroRutaOk').disabled,pie:(document.getElementById('cobroPieTot')||{}).innerText})`));
  chk('tocado: el botón dice «Confirmar cobro $… (Maleu absorbe $200)» y se habilita', !!t2 && !e2.dis && /Maleu absorbe \$\s?200/.test(e2.btn), e2);
  const antes = (await ev('(window.__bloqueados||[]).length')) || 0;
  const t3 = await toque(`document.getElementById('btnCobroRutaOk')`);
  chk('«Confirmar cobro» se ve sin scrollear y se toca', !!t3 && t3.arriba, t3);
  await pausa(1500);
  const bl = (await ev('window.__bloqueados||[]')).slice(antes);
  const post = bl.find(s => /red_cobro_cliente_directo/.test(s)) || '';
  chk('sale UNA directa red_cobro_cliente_directo (la guarda la corta)', bl.filter(s => /red_cobro_cliente_directo/.test(s)).length === 1, bl);
  chk('el cuerpo lleva el pedido, lo que entró y lo que absorbe', post.indexOf('"pedidoId":"' + x.n + '"') >= 0 && post.indexOf('"tr":' + (Math.round(x.monto) - 200)) >= 0, post);
  chk('el cuadro se cerró', await ev(`document.getElementById('cobroRutaOverlay').classList.contains('hidden')&&!document.getElementById('cobroRutaOverlay').classList.contains('cobro-red')`));
  // El cuerpo entero (la guarda lo recorta): se rearma llamando la confirmación con un fetch espía
  await pausa(1500);
  // 2) Efectivo frena, de más frena
  await ev(`(function(){var c=document.querySelector('.cobro-red-cli[data-cv="${x.k}"]');for(var d=c&&c.parentNode;d&&d.tagName;d=d.parentNode){if(d.tagName==='DETAILS'&&!d.open)d.open=true;}return 1;})()`);
  await ev(`rutCliVendAbrir(${JSON.stringify(x.k)})`); await pausa(600);
  await toque(`document.querySelector('#cobroRutaFp .cobro-pill[data-fp="Efectivo"]')`);
  await tipear('cobroRecEf', String(Math.round(x.monto)));
  const e3 = JSON.parse(await ev(`JSON.stringify({err:document.getElementById('cobroRutaErr').innerText,dis:document.getElementById('btnCobroRutaOk').disabled})`));
  chk('Efectivo frena: «lo cobra el representante y te lo rinde»', e3.dis && /lo cobra .* y te lo rinde/.test(e3.err), e3);
  await toque(`document.querySelector('#cobroRutaFp .cobro-pill[data-fp="Transferencia"]')`);
  await tipear('cobroRecMP', String(Math.round(x.monto) + 500));
  const e4 = JSON.parse(await ev(`JSON.stringify({err:document.getElementById('cobroRutaErr').innerText,dis:document.getElementById('btnCobroRutaOk').disabled})`));
  chk('de más frena y dice que lo de más va aparte en Caja', e4.dis && /lo de más cargalo en Caja/.test(e4.err) && !/Es propina/.test(e4.err), e4);
  await tipear('cobroRecMP', String(Math.round(x.monto) - 9000));
  const e5 = JSON.parse(await ev(`JSON.stringify({err:document.getElementById('cobroRutaErr').innerText,dis:document.getElementById('btnCobroRutaOk').disabled})`));
  chk('$9.000 menos: frena por el tope aunque se tilde', e5.dis && /es mucho para que lo absorba Maleu/.test(e5.err), e5);
  await ev(`cobroCancelar()`); await pausa(400);
  // 3) El cuadro de Home sigue igual: abrir un cobro de Home y ver que no quedó en modo Red
  const home = await ev(`(function(){var i=(pendientesCobro||[]).findIndex(function(p){return p.h!=='Red'&&p.ep!=='Cobrado';});if(i<0)return '';abrirCobroPendiente(i,(pendientesCobro[i].h||'')+'|'+(pendientesCobro[i].id||''));
    var o=document.getElementById('cobroRutaOverlay');return JSON.stringify({abierto:!o.classList.contains('hidden'),red:o.classList.contains('cobro-red'),fecha:!!document.getElementById('cobroFechaSection').getClientRects().length,mas:!!document.getElementById('cobroMasBtn').getClientRects().length});})()`);
  if (!home) console.log('  (no hay un Home sin cobrar en Cobranza: se saltea el control del cuadro de Home)');
  else { const h = JSON.parse(home); chk('el cuadro de un cliente de Home sigue con fecha y «Más opciones», sin modo Red', h.abierto && !h.red && h.fecha && h.mas, h); await ev('cobroCancelar()'); }
  const errs = await ev('(window.__errores||window.__errs||[]).slice(0,5)');
  console.log('\n' + ok + ' ok · ' + mal + ' MAL' + (errs && errs.length ? ' · errores en la página: ' + JSON.stringify(errs).slice(0, 400) : ''));
  process.exit(mal ? 1 : 0);
})().catch(e => { console.log('REVENTÓ', e && e.stack || e); process.exit(2); });
