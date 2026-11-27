/* UNA VENTA = UNA ENTREGA (913, 27/11/2026). Tadeo, con Pato de Bary #2592 + #2602: «esos 2 pedidos el sistema
   debería tomarlo como 1 VENTA».

     node probar_una_venta.js [390|1440]
     APP=app_viejo_tmp.html node probar_una_venta.js 390    ← la dirección contraria (tiene que dar rojo)

   La base manda `vk` (el primer pedido de su venta) cuando la venta tiene más de un pedido: misma fecha de entrega y
   mismo teléfono, nombre o CASA (la 909, la 912 y la 913). Sostiene:
   · Inicio › el día: los dos pedidos de Pato (uno pedido el jueves y pasado al viernes: sin entregar caía a la fecha
     en que se PIDIÓ y se partía) son UN renglón «Pato de Bary · #2592 + #2602 · $163.022», y el título dice
     «Falta entregar hoy · 3 entregas · 4 pedidos»;
   · los tres Panelo (tres teléfonos, la misma casa) entregados hoy son UNA entrega en el cuadrado y en el detalle;
   · Ruta: la misma casa con otro teléfono es UNA parada; el mismo teléfono en dos lotes siguen siendo dos;
   · Ruta › «Entregado» con otro pedido de la misma venta en otra tarjeta pregunta «¿Entregás los dos?»:
     «Los dos» entrega los dos, «Solo este» uno solo.

   Backend STUBBEADO con datos inventados (repo público; los números de pedido son los del caso) y el reloj en el
   viernes 27/11/2026 15:00. Los POST se contestan acá: no sale nada. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const prep = require('./sesion_prep.js');

const ANCHO = parseInt(process.argv[2], 10) || 390;
const BASE = process.env.BASE || 'http://localhost:8080';
const APP = process.env.APP || 'app.html';

let ok = 0, mal = 0;
function chk(nom, cond, det) {
  if (cond === true) { ok++; console.log('  ok   ' + nom); }
  else { mal++; console.log('  MAL  ' + nom + (det !== undefined ? '\n         ' + JSON.stringify(det).slice(0, 700) : '')); }
}
const pausa = ms => new Promise(r => setTimeout(r, ms));
const esperar = async (cli, expr, ms = 60000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { try { if (await evaluar(cli, expr)) return true; } catch (e) {} await pausa(250); }
  return false;
};
const ev = async (cli, expr) => { try { return await evaluar(cli, expr); } catch (e) { return { __err: String(e.message || e) }; } };

let fila = 10;
const HP = o => Object.assign({ h: 'Home', es: 'Pendiente', ep: 'No Cobrado', fp: 'Transferencia', o: 'Tienda', co: 0, bar: 'Estancias del Pilar',
  dee: '2026-11-27', de: 'Viernes', mc: '2026-11', f: '27/11', fe: '', fex: '', p: [{ a: 'PPM', q: 1 }], r: ++fila }, o);
const ENT = o => HP(Object.assign({ es: 'Entregado', fe: '27/11', fex: '2026-11-27' }, o));
const PEDIDOS = [
  // Pato: pedido el jueves 26 para el jueves, pasado al viernes; y otro el viernes. Los dos sin entregar.
  HP({ n: '2592', c: 'Pato de Bary', tel: '3462665888', f: '26/11', $: 70000, co: 40000, vk: 'Home|2592' }),
  HP({ n: '2602', c: 'Pato de Bary', tel: '3462665888', $: 93022, co: 50000, vk: 'Home|2592' }),
  // Otro que falta, solo
  HP({ n: '2610', c: 'Dani Prueba', tel: '1150000010', $: 30000, co: 20000 }),
  { n: '2611', h: 'Clubes', es: 'Pendiente', ep: 'No Cobrado', c: 'Socio Club (Champagnat)', br: 'Champagnat', dee: '2026-11-27', mc: '2026-11', f: '27/11', $: 26000, co: 18000, p: [{ a: 'PPM', q: 1 }], r: ++fila },
  // Los tres Panelo: tres teléfonos, la misma casa, entregados hoy en el mismo viaje
  ENT({ n: '2522', c: 'Jorge Panelo', tel: '1150000001', hx: '20:00', $: 40000, co: 25000, vk: 'Home|2522' }),
  ENT({ n: '2527', c: 'Bautista Panelo', tel: '1150000002', hx: '20:01', $: 20000, co: 12000, vk: 'Home|2522' }),
  ENT({ n: '2529', c: 'Benjamin Panelo', tel: '1150000003', hx: '20:02', $: 10000, co: 6000, vk: 'Home|2522' }),
  // Uno entregado, solo
  ENT({ n: '2600', c: 'Beto Prueba', tel: '1150000020', hx: '13:00', $: 17000, co: 9000 })
];
const LIGHT = { ts: 1, pedidos: PEDIDOS, canales: [{ nombre: 'Home', pedidos: 7 }], light: true, saludSem: {}, saludMes: {}, ventasExtra: [] };
const CAJA = { ts: 1, caja: {}, saldoBase: {}, gastos: [], ingresos: [], movimientos: [], efMano: [] };
const TEND = { ok: true, meses: [{ m: '2026-11', facturado: 1000, nuevos: 1 }], base: { total: 1 } };

const RELOJ = `(function(){var AH=new Date(2026,10,27,15,0,0).getTime();var _D=Date;
  function FD(){var a=[].slice.call(arguments);if(!(this instanceof FD))return new _D(AH).toString();
    if(a.length===0)return new _D(AH);return new (Function.prototype.bind.apply(_D,[null].concat(a)))();}
  FD.prototype=_D.prototype;FD.now=function(){return AH;};FD.UTC=_D.UTC;FD.parse=_D.parse;window.Date=FD;})();`;
const STUB = `
  window.__gets=[]; window.__post=[]; window.__err=[];
  window.__tx=function(e){if(!e)return null;var w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),a=[],x;while((x=w.nextNode())){var s=x.nodeValue.replace(/\\s+/g,' ').trim();if(s)a.push(s);}return a.join(' ');};
  window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  try{ localStorage.setItem('maleu_tab','inicio'); localStorage.removeItem('ma3'); localStorage.removeItem('maleu_seismeses'); }catch(e){}
  (function(){ var o=window.fetch; window.fetch=function(u,x){
    var url=String((u&&u.url)||u||'');
    if(x&&String(x.method||'').toUpperCase()==='POST'){ window.__post.push(url.slice(0,80)+' '+String(x.body||'').slice(0,200));
      return Promise.resolve(new Response('{"ok":true}',{status:200,headers:{'Content-Type':'application/json'}})); }
    if(url.indexOf('script.google.com')>-1){
      var m=url.match(/action=([a-zA-Z_]+)/), a=m?m[1]:'?'; window.__gets.push(a);
      var cuerpo={ok:false,error:'stub'};
      if(a==='pedidosLight') cuerpo=${JSON.stringify(LIGHT)};
      else if(a==='cajaLight') cuerpo=${JSON.stringify(CAJA)};
      else if(a==='ocLight') cuerpo={ok:true,oc:{lista:[]}};
      else if(a==='cobrosPendientes') cuerpo={ts:1,cobros:[]};
      else if(a==='tendencia') cuerpo=${JSON.stringify(TEND)};
      else if(a==='catalogo') cuerpo={ok:true,productos:{Prueba:[{a:'PPM',n:'Pack',dem:1,u:'u',dep:'ustariz'}]}};
      else if(a==='admin') cuerpo={ok:false,forbidden:true};
      var t=JSON.stringify(cuerpo);
      return new Promise(function(r){setTimeout(function(){r(new Response(t,{status:200,headers:{'Content-Type':'application/json'}}));},150);});
    }
    return o.apply(this,arguments); }; })();`;

let _r = 500;
const RP = o => Object.assign({ id: 'x' + (++_r), r: _r, h: 'Home', c: 'Cliente Prueba', t: '1150000001', b: 'Estancias del Pilar',
  sb: 'Champagnat', l: 'Lote 290', fe: '2026-11-27', de: 'Viernes', es: 'Pendiente', ep: 'No Cobrado', $: 10000, p: [{ a: 'PPM', q: 1 }] }, o);

(async () => {
  const cli = await abrir();
  const salir = c => { try { cli.matar(); } catch (e) {} process.exit(c); };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO <= 560 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO <= 560 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: RELOJ + prep('x') + STUB });
    await cli.enviar('Page.navigate', { url: BASE + '/' + APP });
    console.log('\n== Una venta = una entrega · ' + ANCHO + 'px · ' + APP + ' ==');
    if (!await esperar(cli, `typeof go==='function' && window.D && D.pedidos && D.pedidos.length===${PEDIDOS.length}`, 90000)) { console.log('  el ERP no cargó los pedidos stubbeados'); salir(1); }
    await ev(cli, `go('inicio')`);
    await ev(cli, `rtPer('sem')`);
    if (!await esperar(cli, `document.querySelectorAll('#hRetail .rt-dia').length===7`, 20000)) { console.log('  no se dibujaron los 7 días de Ventas retail'); salir(1); }

    console.log('\n-- Inicio › hoy viernes 27/11 --');
    await ev(cli, `rtDiaVer('2026-11-27')`); await pausa(300);
    const vie = await ev(cli, `window.__tx(document.querySelector('#hRetail .rt-dd'))`) || '';
    const cVie = await ev(cli, `window.__tx([].filter.call(document.querySelectorAll('#hRetail .rt-dia'),function(b){return (b.getAttribute('data-dia')||b.getAttribute('onclick')||'').indexOf('2026-11-27')>-1;})[0])`) || '';
    chk('los tres Panelo + Beto son 2 entregas en el detalle', /Entregas 2 Vendido \$87\.000/.test(vie), vie);
    chk('el cuadrado del día dice lo mismo: 2', /\b27\D{0,3} 2 \$87k/.test(cVie) || / 2 \$87k$/.test(cVie), cVie);
    chk('los Panelo: un renglón de $70.000 con los tres números', /Jorge Panelo Home · 20:00 h · 3 pedidos en un viaje · #2522 #2527 #2529 \$70\.000/.test(vie), vie);
    chk('«Falta entregar hoy · 3 entregas · 4 pedidos · $219.022»', /Falta entregar hoy · 3 entregas · 4 pedidos · \$219\.022/.test(vie), vie);
    chk('Pato: UN renglón «Pato de Bary · #2592 + #2602 · $163.022»', /Pato de Bary Home · #2592 \+ #2602 \$163\.022/.test(vie), vie);
    const nFal = await ev(cli, `document.querySelectorAll('#hRetail .rt-dd .rt-dd-o.pend').length`);
    chk('3 renglones en lo que falta (Pato, Dani, el club)', nFal === 3, nFal);
    const geo = await ev(cli, `(function(){
      var o={desborde:document.documentElement.scrollWidth>window.innerWidth+1,pisados:[],filas:0};
      [].forEach.call(document.querySelectorAll('#hRetail .rt-dd-f'),function(f){
        o.filas++;var a=f.children[1].getBoundingClientRect(),b=f.children[2].getBoundingClientRect();
        if(a.right>b.left+1&&a.bottom>b.top&&b.bottom>a.top)o.pisados.push(f.textContent.slice(0,40));
        if(f.scrollWidth>f.clientWidth+1)o.pisados.push('se sale: '+f.textContent.slice(0,40));
      });return o;})()`);
    chk('sin desborde y ningún nombre pisa su monto (' + (geo && geo.filas) + ' renglones)', !!(geo && geo.filas === 5 && !geo.desborde && geo.pisados.length === 0), geo);

    console.log('\n-- Ruta › las paradas --');
    await ev(cli, `try{go('ruta')}catch(e){}; 1`);
    if (!await esperar(cli, `typeof _agruparPedidos==='function'&&typeof confirmarEntregado==='function'`, 30000)) { console.log('  Ruta no arrancó'); salir(1); }
    await pausa(500);
    const paradas = ps => ev(cli, `(function(ps){var r=_agruparPedidos(ps);return {n:r.length,combos:r.filter(function(x){return x&&x._combo;}).length};})(${JSON.stringify(ps)})`);
    const pan = [RP({ c: 'Jorge Panelo', t: '1150000001', vk: 'Home|2522' }), RP({ c: 'Bautista Panelo', t: '1150000002', vk: 'Home|2522' }), RP({ c: 'Benjamin Panelo', t: '1150000003', vk: 'Home|2522' })];
    const p1 = await paradas(pan);
    chk('la misma casa con tres teléfonos es UNA parada', !!(p1 && p1.n === 1 && p1.combos === 1), p1);
    const p2 = await paradas([RP({ t: '1150000009', l: 'Lote 1', vk: 'Home|9' }), RP({ t: '1150000009', l: 'Lote 80', vk: 'Home|9' })]);
    chk('el mismo teléfono en dos lotes siguen siendo dos paradas', !!(p2 && p2.n === 2), p2);
    const p3 = await paradas([RP({ t: '1150000004' }), RP({ t: '1150000005' })]);
    chk('dos teléfonos sin `vk` (otra venta) siguen siendo dos paradas', !!(p3 && p3.n === 2), p3);

    console.log('\n-- Ruta › «¿Entregás los dos?» --');
    const hayEnt = await ev(cli, `typeof entregas!=='undefined'&&Array.isArray(entregas)`);
    if (!hayEnt) { chk('`entregas` de Ruta a la vista de la prueba', false, hayEnt); }
    else {
      const A = RP({ c: 'Pato de Bary', t: '3462665888', l: 'Lote 10', vk: 'Home|2592', id: '2592', r: 901 });
      const B = RP({ c: 'Pato de Bary', t: '3462665888', l: 'Lote 77', vk: 'Home|2592', id: '2602', r: 902 });
      const preparar = `(function(){entregas.length=0;entregas.push(${JSON.stringify(A)},${JSON.stringify(B)});
        Object.keys(entregados).forEach(function(k){delete entregados[k];});syncQueue.length=0;
        var v=document.getElementById('rutLosDosOv');if(v)v.remove();return eKey(entregas[0]);})()`;
      let kA = await ev(cli, preparar);
      await ev(cli, `confirmarEntregado(${JSON.stringify(kA)})`); await pausa(200);
      const t1 = await ev(cli, `window.__tx(document.getElementById('rutLosDosOv'))`);
      chk('pregunta «¿Entregás los dos?» y nombra el #2602', /¿Entregás los dos\? Pato de Bary también tiene #2602 para hoy\. Es la misma venta\. Solo este Los dos Volver/.test(t1 || ''), t1);
      const g1 = await ev(cli, `(function(){var b=document.getElementById('rutLosDosSi');if(!b)return null;var r=b.getBoundingClientRect(),s=getComputedStyle(b);return {h:Math.round(r.height),lleno:s.backgroundColor,foco:document.activeElement===b};})()`);
      chk('«Los dos» es el botón lleno, tiene el foco y mide 44px o más', !!(g1 && g1.h >= 44 && g1.foco && g1.lleno !== 'rgb(255, 255, 255)'), g1);
      /* La cola se vacía sola (el POST de acá contesta OK): se anota lo que entra. */
      await ev(cli, `(function(){window.__encola=[];var p=syncQueue.push;syncQueue.push=function(q){if(q&&q.action==='marcarEntregado')window.__encola.push(q.id);return p.apply(this,arguments);};})()`);
      await ev(cli, `document.getElementById('rutLosDosSi').click()`); await pausa(300);
      const r1 = await ev(cli, `({ov:!!document.getElementById('rutLosDosOv'),ent:entregas.filter(function(e){return entregados[eKey(e)];}).map(function(e){return e.id;}),
        q:window.__encola})`);
      chk('«Los dos» entrega los dos (#2592 y #2602) y manda dos marcarEntregado', !!(r1 && !r1.ov && r1.ent.join() === '2592,2602' && r1.q.slice().sort().join() === '2592,2602'), r1);

      kA = await ev(cli, preparar);
      await ev(cli, `confirmarEntregado(${JSON.stringify(kA)})`); await pausa(200);
      await ev(cli, `document.getElementById('rutLosDosSolo').click()`); await pausa(300);
      const r2 = await ev(cli, `({ov:!!document.getElementById('rutLosDosOv'),conf:!(document.getElementById('confirmOverlay')||{classList:{contains:function(){return true;}}}).classList.contains('hidden'),
        ent:entregas.filter(function(e){return entregados[eKey(e)];}).map(function(e){return e.id;})})`);
      chk('«Solo este» entrega solo el #2592, sin volver a preguntar', !!(r2 && !r2.ov && !r2.conf && r2.ent.join() === '2592'), r2);

      kA = await ev(cli, preparar);
      await ev(cli, `entregas.pop()`);
      await ev(cli, `confirmarEntregado(${JSON.stringify(kA)})`); await pausa(200);
      const r3 = await ev(cli, `!!document.getElementById('rutLosDosOv')`);
      chk('sin otro pedido de la venta, no pregunta nada nuevo', r3 === false, r3);
      await ev(cli, `cerrarConfirm()`);
    }
    const err = await ev(cli, 'window.__err');
    chk('sin errores de JS', Array.isArray(err) && err.length === 0, err);
  } catch (e) {
    mal++; console.log('  MAL  la prueba se cortó: ' + (e && e.message || e));
  }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  salir(mal ? 1 : 0);
})();
