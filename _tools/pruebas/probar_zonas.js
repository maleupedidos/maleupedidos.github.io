/* AJUSTES › ZONAS Y ENTREGAS (9/12/2026, 1119).
   SBSES=<sesion_prueba.json> node _tools/pruebas/probar_zonas.js [carpeta-capturas]
   Lecturas reales (zonas_pantalla, tienda_zonas); toda escritura cortada por sbses_guarda: el «Guardar» se comprueba
   por el cuerpo que IBA a mandar (window.__bloqueados), sin tocar la base. Comprueba:
   - las tres zonas con la semana de hoy (Estancias: lunes 18 a 19, domingo 11 a 13), las cinco tarjetas y las especiales;
   - Guardar arma el pedido justo (zona con sus franjas; tarjeta con días y barrios);
   - el chip de franja del ERP sale de la base (`_frSemana`), igual que el `_FR_SEM_EST` de antes;
   - 1440 y 390 sin desborde, botones del kit (44 px en el celular, 32 en la compu), sin errores de consola. */
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process'), { abrir, evaluar } = require('./cdp'), prep = require('./sesion_prep');
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo', ['tienda_zonas']);
const SIN_APPS = process.env.SBSES ? ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}" : '';
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function esperar(c, e, ms = 90000) { const t = Date.now(); while (Date.now() - t < ms) { if (await evaluar(c, e)) return true; await pausa(300); } throw Error('No se cumplio: ' + e); }
let fallas = 0;
function ok(n, c, det) { console.log((c ? 'OK   ' : 'MAL  ') + n + (det !== undefined ? '  ' + JSON.stringify(det) : '')); if (!c) fallas++; }
(async () => {
  const dir = process.argv[2] || '';
  const token = execFileSync('python', [path.join(__dirname, 'leer_sesion.py')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const c = await abrir();
  const errores = [];
  try {
    await c.enviar('Page.enable'); await c.enviar('Runtime.enable');
    c.escuchar((m, p) => {
      if (m === 'Page.javascriptDialogOpening') c.enviar('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      if (m === 'Runtime.exceptionThrown') errores.push(String((p && p.exceptionDetails && (p.exceptionDetails.exception || {}).description) || 'excepción').slice(0, 160));
    });
    await c.enviar('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await c.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep(token) + SBSES + SIN_APPS });
    await c.enviar('Page.navigate', { url: process.env.BASE_URL || 'http://localhost:8167/app.html' });
    await esperar(c, `typeof go==='function'&&!!window.SESSION`);
    await esperar(c, `!!(window.D&&D.pedidos&&D.pedidos.length)`, 120000);
    /* El pedido completo que se iba a mandar (la guarda lo corta y recorta el cuerpo a 90 letras). */
    await evaluar(c, `window.__zonP=[];var _o=window._baseRpc;window._baseRpc=function(r,a){if(r==='zonas_guardar_directo')window.__zonP.push(JSON.stringify(a.p));return _o.apply(this,arguments);};1`);
    await evaluar(c, `go('ajustes');1`);
    await esperar(c, `cur==='ajustes'||(go('ajustes'),false)`, 30000);
    await evaluar(c, `ajGo('zonas');1`);
    await esperar(c, `document.querySelectorAll('#ajBody .zon-z').length>0||/No pude/.test((document.getElementById('ajBody')||{}).textContent||'')`, 60000);
    const d = await evaluar(c, `(function(){var b=document.getElementById('ajBody');
      var zs=[...b.querySelectorAll('.zon-z')].map(function(z){var f={};z.querySelectorAll('input[data-dia]').forEach(function(i){if(i.value)f[i.dataset.dia]=i.value;});return {k:z.dataset.z,f:f,env:z.querySelector('[data-f="envio"]').value,vis:z.querySelector('[data-f="visible"]').checked};});
      var ts=[...b.querySelectorAll('.zon-t')].map(function(t){return {n:t.querySelector('b').textContent,rep:(t.querySelector('[data-f="representante"]')||{}).value,vend:(t.querySelector('[data-f="vendedor"]')||{}).value,dias:[...t.querySelectorAll('input[data-dia]:checked')].map(function(x){return x.dataset.dia;}),nb:t.querySelector('[data-f="sub_barrios"]').value.split(',').length};});
      return {err:/No pude/.test(b.textContent)?b.textContent.slice(0,200):'',zs:zs,ts:ts,ex:!!b.querySelector('.zon-ex')};})()`);
    ok('la pantalla trae las zonas de la base', !d.err && d.zs.length === 3, d.err || d.zs.map(z => z.k));
    const est = d.zs.find(z => z.k === 'estancias') || { f: {} };
    ok('Estancias: la semana de hoy', est.f.Lunes === '18 a 19 hs' && est.f.Domingo === '11 a 13 hs' && est.f.Viernes === '19 a 21 hs' && /Takeaway/.test(est.f.Martes || '') && est.env === '0', est);
    const pil = d.zs.find(z => z.k === 'pilar') || { f: {} };
    ok('Pilar: miércoles y viernes 18 a 21, sábado durante el día, envío 5000', pil.f.Miércoles === '18 a 21 hs' && pil.f.Viernes === '18 a 21 hs' && pil.f.Sábado === 'durante el día' && pil.env === '5000', pil);
    /* (1121) Las ocho de hoy: las cinco de siempre más las tres que armaba la hoja Vendedores, con la chapita que se veía. */
    const rep = n => (d.ts.find(t => t.n === n) || {}).rep;
    ok('las ocho tarjetas, con la chapita que mostraba la tienda', d.ts.length === 8 && rep('Tortugas y alrededores') === 'Lourdes' && rep('Ayres y alrededores') === 'Lourdes'
      && rep('Santa Bárbara') === 'Maleu' && rep('Manzanares') === 'Rufo' && rep('Pilara') === 'Fulgencio' && rep('Club Argentino') === 'Ramiro' && rep('Tortugas Country Club') === 'Lourdes', d.ts.map(t => t.n + ':' + t.rep));
    ok('los días de las tarjetas', d.ts.some(t => t.n === 'Santa Bárbara' && t.dias.join() === 'Viernes,Sábado' && t.nb === 34)
      && d.ts.filter(t => t.n !== 'Otra zona de Pilar' && t.n !== 'Santa Bárbara').every(t => t.dias.join() === 'Viernes'), d.ts);
    ok('la tarjeta de Otra zona no pide chapita ni días', d.ts.some(t => t.n === 'Otra zona de Pilar' && t.rep === undefined));
    ok('las entregas especiales están', d.ex);
    /* (1122) A QUIÉN LE LLEGA: lo de hoy, tal cual (Santa Bárbara y Otra zona, Maleu). */
    const ven = n => (d.ts.find(t => t.n === n) || {}).vend;
    ok('«Le llega a» trae el representante de cada tarjeta', ven('Tortugas y alrededores') === 'Lourdes Thomas' && ven('Ayres y alrededores') === 'Lourdes Thomas'
      && ven('Tortugas Country Club') === 'Lourdes Thomas' && ven('Manzanares') === 'Rufino Ardanaz' && ven('Club Argentino') === 'Ramiro Sánchez Saizar'
      && ven('Pilara') === 'Fulgencio Ruiz' && ven('Santa Bárbara') === '' && ven('Otra zona de Pilar') === undefined, d.ts.map(t => t.n + ':' + t.vend));
    if (dir) { const s = await c.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync(path.join(dir, 'zonas_1440.png'), Buffer.from(s.data, 'base64')); }
    /* GUARDAR: el cuerpo que se iba a mandar (la guarda lo corta). */
    await evaluar(c, `window.__bloqueados=[];var z=document.querySelector('.zon-z[data-z="estancias"]');z.querySelector('input[data-dia="Lunes"]').value='18 a 20 hs';z.querySelector('.zon-pie .aj-btn').click();1`);
    await esperar(c, `window.__bloqueados.some(function(x){return /zonas_guardar_directo/.test(x);})`, 15000);
    const b1 = await evaluar(c, `window.__bloqueados.filter(function(x){return /zonas_guardar_directo/.test(x);})[0]`);
    ok('Guardar una zona manda sus franjas', /"action":"zona"/.test(b1) && /"clave":"estancias"/.test(b1) && /18 a 20 hs/.test(b1), b1);
    await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
    await esperar(c, `document.querySelectorAll('#ajBody .zon-t').length===8`, 30000);
    await evaluar(c, `window.__bloqueados=[];var t=[...document.querySelectorAll('.zon-t')].filter(function(x){return /Manzanares/.test(x.querySelector('b').textContent);})[0];t.querySelector('input[data-dia="Sábado"]').click();t.querySelector('.zon-pie .aj-btn').click();1`);
    await esperar(c, `window.__bloqueados.some(function(x){return /zonas_guardar_directo/.test(x);})`, 15000);
    const b2 = await evaluar(c, `window.__zonP[window.__zonP.length-1]`);
    ok('Guardar una tarjeta manda días y barrios', /"action":"tarjeta"/.test(b2) && /Manzanares/.test(b2) && /"dias":\["Viernes","Sábado"\]/.test(b2), b2);
    /* (1122) CAMBIAR A QUIÉN LE LLEGA: la chapita sigue al representante si era la suya; un apodo («Rufo») no se pisa. */
    await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
    await esperar(c, `document.querySelectorAll('#ajBody .zon-t').length===8`, 30000);
    const ca = await evaluar(c, `(function(){var T=function(n){return [...document.querySelectorAll('.zon-t')].filter(function(x){return x.querySelector('b').textContent===n;})[0];};
      var a=T('Club Argentino'),sa=a.querySelector('[data-f="vendedor"]');sa.value='';sa.dispatchEvent(new Event('change'));
      var m=T('Manzanares'),sm=m.querySelector('[data-f="vendedor"]');sm.value='Lourdes Thomas';sm.dispatchEvent(new Event('change'));
      return {a:a.querySelector('[data-f="representante"]').value,m:m.querySelector('[data-f="representante"]').value};})()`);
    ok('la chapita sigue al representante (Ramiro → Maleu) y un apodo no se pisa (Rufo)', ca.a === 'Maleu' && ca.m === 'Rufo', ca);
    await evaluar(c, `window.__bloqueados=[];[...document.querySelectorAll('.zon-t')].filter(function(x){return x.querySelector('b').textContent==='Club Argentino';})[0].querySelector('.zon-pie .aj-btn').click();1`);
    await esperar(c, `window.__bloqueados.some(function(x){return /zonas_guardar_directo/.test(x);})`, 15000);
    const b5 = await evaluar(c, `window.__zonP[window.__zonP.length-1]`);
    ok('Guardar la tarjeta manda a quién le llega (vacío = Maleu)', /"action":"tarjeta"/.test(b5) && /"vendedor":""/.test(b5) && /"representante":"Maleu"/.test(b5), b5);
    /* (1122) UNA ZONA NUEVA. */
    await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
    await esperar(c, `!!document.getElementById('zonNvNombre')`, 30000);
    await evaluar(c, `window.__bloqueados=[];document.getElementById('zonNvNombre').value='PRUEBA Zona';var r=document.getElementById('zonNvRep');r.value='Rufino Ardanaz';
      document.getElementById('zonNvBarrios').value='PRUEBA Uno, PRUEBA Dos';document.querySelector('.zon-alta .zon-pie .aj-btn').click();1`);
    await esperar(c, `window.__bloqueados.some(function(x){return /zonas_guardar_directo/.test(x);})`, 15000);
    const b6 = await evaluar(c, `window.__zonP[window.__zonP.length-1]`);
    ok('«Crear zona» manda el alta con su representante, viernes y sus barrios', /"action":"tarjetaAlta"/.test(b6) && /"nombre":"PRUEBA Zona"/.test(b6)
      && /"vendedor":"Rufino Ardanaz"/.test(b6) && /"dias":\["Viernes"\]/.test(b6) && /PRUEBA Dos/.test(b6), b6);
    /* (1122) REPRESENTANTES: los barrios se ven, salen de las zonas y no se editan ahí. */
    await evaluar(c, `ajGo('vendedores');1`);
    await esperar(c, `document.querySelectorAll('#ajBody .aju-r').length>0`, 60000);
    await evaluar(c, `ajVAbrir('lou');1`);
    await esperar(c, `!!document.querySelector('#ajVF .aju-bz')`, 30000);
    const fv = await evaluar(c, `(function(){var f=document.getElementById('ajVF');return {bz:f.querySelector('.aju-bz').textContent,ta:!!f.querySelector('textarea[data-k="barrios"]'),
      oculto:!!f.querySelector('input[type=hidden][data-k="barrios"]'),boton:/Zonas y entregas/.test(f.textContent)};})()`);
    ok('Representantes: los barrios de Lourdes salen de sus zonas, sin poder editarlos ahí', /^Tortugas y alrededores/.test(fv.bz) && /Ayres del Pilar/.test(fv.bz) && !fv.ta && fv.oculto && fv.boton, fv);
    await evaluar(c, `ajVCerrar&&ajVCerrar();ajGo('zonas');1`);
    await esperar(c, `document.querySelectorAll('#ajBody .zon-z').length>0`, 30000);
    /* (1121) UN DÍA SIN ENTREGA: elegirlo apaga la franja y los barrios, y no pide franja para agregarlo. */
    await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
    await esperar(c, `!!document.getElementById('zonExTipo')`, 30000);
    const sinF = await evaluar(c, `(function(){var t=document.getElementById('zonExTipo');t.value='bloqueado';t.dispatchEvent(new Event('change'));
      document.getElementById('zonExFecha').value='2026-12-25';document.getElementById('zonExZona').value='estancias';
      return {fr:document.getElementById('zonExFranja').disabled,ba:document.getElementById('zonExBarrios').disabled};})()`);
    ok('«Sin entrega» apaga la franja y los barrios', sinF.fr && sinF.ba, sinF);
    await evaluar(c, `[...document.querySelectorAll('.zon-ex-alta .aj-btn')].pop().click();1`);
    await esperar(c, `window.__zonP.some(function(x){return /extraAlta/.test(x);})`, 15000);
    const b3 = await evaluar(c, `window.__zonP.filter(function(x){return /extraAlta/.test(x);}).pop()`);
    ok('Agregar un día sin entrega manda tipo bloqueado, sin pedir franja', /"tipo":"bloqueado"/.test(b3) && /2026-12-25/.test(b3) && /"clave":"estancias"/.test(b3), b3);
    /* (1121) LOS BARRIOS EX-HOME: al lado de las entregas especiales, y se guardan solos (sin tocar las franjas de Pilar). */
    await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
    await esperar(c, `!!document.getElementById('zonExHome')`, 30000);
    const exv = await evaluar(c, `document.getElementById('zonExHome').value`);
    ok('los barrios ex-Home vienen de la base', exv === 'Los Alcanfores', exv);
    await evaluar(c, `document.getElementById('zonExHome').value='Los Alcanfores, El Ocho';document.querySelector('.zon-exh .aj-btn').click();1`);
    await esperar(c, `window.__zonP.some(function(x){return /ex_home/.test(x);})`, 15000);
    const b4 = await evaluar(c, `window.__zonP.filter(function(x){return /ex_home/.test(x);}).pop()`);
    ok('Guardar los ex-Home manda solo la lista, sin franjas', /"clave":"pilar"/.test(b4) && /"ex_home":\["Los Alcanfores","El Ocho"\]/.test(b4) && !/franjas/.test(b4), b4);
    /* Un día sin entrega cargado se lista como tal (se dibuja uno de mentira, sin base). */
    const lis = await evaluar(c, `(function(){ZON_D.extras=[{id:1,zona:'estancias',fecha:'2026-12-25',dia:'Viernes',tipo:'bloqueado',franja:null,barrios:[],nota:'Navidad'}];ajRender();
      var f=document.querySelector('.zon-ex-f');return f?f.textContent:'';})()`);
    ok('un día sin entrega se lista como «Sin entrega»', /Sin entrega/.test(lis) && /Navidad/.test(lis) && !/null/.test(lis), lis);
    /* EL CHIP DE FRANJA DEL ERP: de la base, igual que el de antes. */
    await esperar(c, `!!(window._ZON_ERP&&_ZON_ERP.zonas&&_ZON_ERP.zonas.estancias)`, 20000);
    const sem = await evaluar(c, `['2026-12-14','2026-12-15','2026-12-16','2026-12-20'].map(function(f){return _frSemana('Home','Estancias del Rio',f);}).concat([_frSemana('Pilar','Pilara','2026-12-16'),_frSemana('Home','Estancias del Pilar','')||'-'])`);
    ok('el chip de franja sale de la base: lun 18 a 19, mar takeaway, mié 19 a 21, dom 11 a 13; Pilar no', sem[0] === '18 a 19 hs' && /Takeaway/.test(sem[1]) && sem[2] === '19 a 21 hs' && sem[3] === '11 a 13 hs' && sem[4] === '', sem);
    const ch = await evaluar(c, `(function(){var f=_franjaDe({h:'Home',b:'Estancias del Pilar',fe:'2026-12-14',hc:''},null);return f&&f.rango;})()`);
    ok('un pedido sin franja de Estancias del lunes sale «18 a 19 h»', ch === '18 a 19 h', ch);
    /* 1440 y 390 */
    for (const w of [1440, 390]) {
      await c.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: w > 700 ? 1000 : 844, deviceScaleFactor: 1, mobile: w < 700 });
      await evaluar(c, `ZON_D=null;ajRender();zonCargar();1`);
      await esperar(c, `document.querySelectorAll('#ajBody .zon-z').length===3`, 30000);
      await pausa(500);
      const m = await evaluar(c, `(function(){var b=document.getElementById('ajBody');var r=b.getBoundingClientRect();
        var anchos=[...b.querySelectorAll('.zon *')].filter(function(e){var q=e.getBoundingClientRect();return q.width>0&&q.right>window.innerWidth+1;}).length;
        var chicos=[...b.querySelectorAll('.zon button,.zon input:not([type=checkbox]),.zon select')].filter(function(e){var q=e.getBoundingClientRect();return q.width>0&&q.height<(window.innerWidth<700?43:31);}).map(function(e){return e.outerHTML.slice(0,60);});
        return {doc:document.documentElement.scrollWidth<=window.innerWidth+1,fuera:anchos,chicos:chicos};})()`);
      ok(w + 'px: sin desborde y controles del kit (44 px en el celular, 32 en la compu)', m.doc && m.fuera === 0 && m.chicos.length === 0, m);
      if (dir) { const s = await c.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync(path.join(dir, 'zonas_' + w + '.png'), Buffer.from(s.data, 'base64')); }
    }
    ok('sin errores de JS', errores.length === 0, errores);
  } catch (e) { ok('la prueba llegó al final', false, String(e && e.message || e)); }
  finally { try { await c.cerrar(); } catch (e) {} }
  console.log(fallas ? fallas + ' mal.' : 'Todo bien.');
  process.exit(fallas ? 1 : 0);
})();
