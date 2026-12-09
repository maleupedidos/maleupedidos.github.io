/* EL TABLERO DE LA RED (9/12/2026, 1118): Representantes visto como admin.
   SBSES=<sesion_prueba.json> node _tools/pruebas/probar_tablero_red.js [carpeta-capturas]
   (la sesión de la base: estancias/scripts/migraciones/sesion_prueba.py crear <archivo> — y borrar al terminar)
   Lecturas reales, toda escritura cortada (sesion_prep + sbses_guarda). Comprueba:
   - el menú: sin Hoy / Clientes / Plata para el admin, y vuelven con «Ver como»;
   - una tarjeta por representante activo, con ventas, plata, pedidos y clientes;
   - los pedidos de $0 (Red|2666 de Rama) no están en «Pedidos abiertos», y desde la 1125 tampoco en «Mercadería en sus manos»:
     Rama se la dio a Lilian (Red|2674, kardex neto 0), así que en mano cuenta solo lo que ningún pedido usó;
   - lo que espera la bandeja sale en «Por confirmar» y no en abiertos;
   - «Registrar cobro» abre LA ficha de cobro (cobroRutaOverlay) encima, y se cierra sin cobrar;
   - la plata abre la ficha de Empresa › Equipo encima;
   - 390 y 1440 sin desborde horizontal. */
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process'), { abrir, evaluar } = require('./cdp'), prep = require('./sesion_prep');
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = process.env.SBSES ? ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}" : '';
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function esperar(c, e, ms = 90000) { const t = Date.now(); while (Date.now() - t < ms) { if (await evaluar(c, e)) return true; await pausa(300); } throw Error('No se cumplio: ' + e); }
let fallas = 0;
function ok(n, c, det) { console.log((c ? 'OK   ' : 'MAL  ') + n + (det !== undefined ? '  ' + JSON.stringify(det) : '')); if (!c) fallas++; }
(async () => {
  const dir = process.argv[2] || '';
  const token = execFileSync('python', [path.join(__dirname, 'leer_sesion.py')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const c = await abrir();
  try {
    await c.enviar('Page.enable');
    c.escuchar(m => { if (m === 'Page.javascriptDialogOpening') c.enviar('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}); });
    await c.enviar('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await c.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep(token) + SBSES + SIN_APPS });
    await c.enviar('Page.navigate', { url: process.env.BASE_URL || 'http://localhost:8167/app.html' });
    await esperar(c, `typeof go==='function'&&!!window.SESSION`);
    ok('la sesión es de admin', await evaluar(c, `String((SESSION||{}).rol||'').toLowerCase()==='admin'`), await evaluar(c, `(SESSION||{}).rol`));
    /* applyRoles vuelve a llamar a go() cuando termina de arrancar: se espera a que el ERP esté cargado. */
    await esperar(c, `!!(window.D&&D.pedidos&&D.pedidos.length)`, 120000);
    await evaluar(c, `go('miportal');1`);
    await esperar(c, `cur==='miportal'||(go('miportal'),false)`, 30000);
    await esperar(c, `document.querySelectorAll('#tb-reps .tb-rep').length>0`);
    /* Que lleguen las tres lecturas: tarjetas con plata (no «Trayendo») y con los pedidos. */
    await esperar(c, `![...document.querySelectorAll('#tb-reps .tb-rep')].some(function(s){return /Trayendo/.test(s.textContent);})`, 120000);
    await pausa(1500);
    const menu = await evaluar(c, `[...document.querySelectorAll('.bn-sub')].map(function(b){return getComputedStyle(b).display;})`);
    ok('menú: sin Hoy / Clientes / Plata para el admin', menu.length === 3 && menu.every(d => d === 'none'), menu);
    const reps = await evaluar(c, `[...document.querySelectorAll('#tb-reps .tb-rep')].map(function(s){
      var t=function(sel){return [...s.querySelectorAll(sel)].map(function(e){return e.textContent.replace(/\\s+/g,' ').trim();});};
      return {n:s.dataset.rep, ventas:t('.tb-box')[0], plata:t('.tb-box')[1], abiertos:t('.tb-p:not(.tb-mano)'), mano:t('.tb-mano'), cli:t('.tb-cli summary')[0],
        cobrar:s.querySelectorAll('button[onclick^="tbCobrar"]').length};})`);
    reps.forEach(r => console.log('  ·', r.n, '|', r.ventas, '|', r.plata, '| abiertos', r.abiertos.length, '| mano', r.mano.length, '|', r.cli));
    const nombres = reps.map(r => r.n);
    ok('una tarjeta por cada representante activo', ['Fulgencio Ruiz', 'Lourdes Thomas', 'Ramiro Sánchez Saizar', 'Rufino Ardanaz'].every(x => nombres.includes(x)), nombres);
    ok('ningún representante de prueba', !nombres.some(x => /prueba/i.test(x)));
    const rama = reps.find(r => /Ramiro/.test(r.n)) || {};
    ok('Rama: #2666 NO está en pedidos abiertos', !(rama.abiertos || []).some(t => /2666/.test(t)), rama.abiertos);
    ok('Rama: #2666 ya NO está en «Mercadería en sus manos» (1125: la usó la #2674 de Lilian)', !(rama.mano || []).some(t => /2666/.test(t)), rama.mano);
    ok('Rama: las ventas del mes salen (7 en diciembre al 9/12)', /Este mes\s*7/.test(rama.ventas || ''), rama.ventas);
    const ful = reps.find(r => /Fulgencio/.test(r.n)) || {};
    /* Con los datos del día: cada pedido de la bandeja («Confirmar») sale UNA sola vez, no también como venta abierta.
       (Hasta el 9/12 a la tarde miraba a Soledad #2739; con la 1120 se confirmó sola y la prueba quedó vieja.) */
    const pcs = reps.flatMap(r => (r.abiertos || []).filter(t => /Confirmar/.test(t)).map(t => ({ r, n: (t.match(/#(\d+)/) || [])[1] })));
    ok('lo de la bandeja sale una sola vez, en «Por confirmar» (' + pcs.length + ' hoy)',
      pcs.every(x => x.n && (x.r.abiertos || []).filter(t => new RegExp('#' + x.n + '(?![0-9])').test(t)).length === 1), pcs.map(x => x.n));
    ok('cada tarjeta trae la plata (le debo, me debe, neto)', reps.every(r => /Le debo hoy/.test(r.plata) && /Me debe/.test(r.plata) && /Neto/.test(r.plata)), reps.map(r => r.plata));
    ok('cada tarjeta trae sus clientes', reps.every(r => /activos.*enfriándose.*dormidos/.test(r.cli || '')));
    ok('ningún pedido abierto con tres botones de cobro: uno solo «Registrar cobro»', await evaluar(c,
      `[...document.querySelectorAll('#tb-reps .tb-p')].every(function(p){return p.querySelectorAll('button[onclick^="tbCobrar"]').length<=1&&!/Cobrado · transf|efectivo al representante/.test(p.textContent);})`));
    /* Un pedido que el cliente ya le pagó en efectivo al representante (Lou #2645 al 9/12) no se «cobra»: se recibe. */
    const enMano = await evaluar(c, `[...document.querySelectorAll('#tb-reps .tb-p')].filter(function(p){return /Le pagó en efectivo/.test(p.textContent);})
      .map(function(p){return {t:p.textContent.replace(/\s+/g,' ').slice(0,90),cobrar:!!p.querySelector('button[onclick^="tbCobrar"]'),recibir:!!p.querySelector('button[onclick^="tbPlataAbrir"]')};})`);
    ok('efectivo en manos del representante: «Recibir el efectivo», sin «Registrar cobro»', enMano.every(x => !x.cobrar && x.recibir), enMano);
    /* REGISTRAR COBRO: abre la ficha única encima; se cierra sin cobrar. */
    const hay = await evaluar(c, `!!document.querySelector('#tb-reps button[onclick^="tbCobrar"]')`);
    if (hay) {
      const quien = await evaluar(c, `(function(){var b=document.querySelector('#tb-reps button[onclick^="tbCobrar"]');var p=b.closest('.tb-p');window.__cobCli=p.querySelector('b').textContent;b.click();return window.__cobCli;})()`);
      await esperar(c, `document.documentElement.classList.contains('cob-suelto')&&/Cobrar a/.test((document.getElementById('cobroRutaTitle')||{}).textContent||'')`, 60000);
      const cu = await evaluar(c, `(function(){var o=document.getElementById('cobroRutaOverlay');var r=o.getBoundingClientRect();return {t:document.getElementById('cobroRutaTitle').textContent,vis:getComputedStyle(o).visibility,w:r.width,cur:cur};})()`);
      ok('«Registrar cobro» abre la ficha de cobro única encima del tablero', cu.vis === 'visible' && cu.w > 0 && cu.t.indexOf(quien) >= 0 && cu.cur === 'miportal', cu);
      if (dir) { const s = await c.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(dir, 'tablero_cobro_1440.png'), Buffer.from(s.data, 'base64')); }
      await evaluar(c, `cerrarCobroRuta();1`);
      await esperar(c, `!document.documentElement.classList.contains('cob-suelto')`, 10000);
      ok('se cierra sin cobrar y vuelve al tablero', await evaluar(c, `cur==='miportal'&&!!document.querySelector('#tb-reps .tb-rep')`));
    } else console.log('  (no hay pedidos por cobrar hoy: el cuadro no se pudo abrir)');
    /* PLATA: la ficha de Equipo encima. */
    await evaluar(c, `document.querySelector('#tb-reps .tb-box button[onclick^="tbPlataAbrir"]').click();1`);
    await esperar(c, `!!document.querySelector('#eqFicha.on')&&/eqf/.test(document.getElementById('eqfIn').innerHTML)`, 30000);
    ok('la plata abre la ficha de Empresa › Equipo encima', await evaluar(c, `cur==='miportal'&&!!document.querySelector('#eqFicha.on .eqf-panel')`));
    if (dir) { const s = await c.enviar('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(dir, 'tablero_plata_1440.png'), Buffer.from(s.data, 'base64')); }
    await evaluar(c, `eqCerrar();1`);
    /* VER COMO: vuelve el desglose; al salir, se va. */
    await evaluar(c, `document.querySelector('#tb-reps .tb-vc').click();1`);
    await esperar(c, `document.documentElement.classList.contains('mp-vercomo')`, 10000);
    const menuVc = await evaluar(c, `[...document.querySelectorAll('.bn-sub')].map(function(b){return getComputedStyle(b).display;})`);
    ok('con «Ver como» vuelve Hoy / Clientes / Plata', menuVc.every(d => d !== 'none'), menuVc);
    await evaluar(c, `redVerComoSalir();1`);
    await esperar(c, `!!document.querySelector('#tb-reps .tb-rep')`, 30000);
    const menu2 = await evaluar(c, `[...document.querySelectorAll('.bn-sub')].map(function(b){return getComputedStyle(b).display;})`);
    ok('al salir de «Ver como» se van otra vez', menu2.every(d => d === 'none'), menu2);
    /* ANCHOS */
    for (const width of [1440, 390]) {
      await c.enviar('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 500 });
      await pausa(800);
      const m = await evaluar(c, `(function(){var o=[];document.querySelectorAll('#tb-reps *').forEach(function(e){if(e.offsetParent&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX!=='auto'&&e.clientWidth>0)o.push(e.className+':'+e.scrollWidth+'/'+e.clientWidth);});
        var cols=getComputedStyle(document.getElementById('tb-reps')).gridTemplateColumns.split(' ').length;
        var chicos=[...document.querySelectorAll('#tb-reps button')].filter(function(b){var r=b.getBoundingClientRect();return r.width>0&&r.height<40;}).length;
        return {desborde:o.slice(0,5),doc:document.documentElement.scrollWidth<=innerWidth+1,cols:cols,chicos:chicos,n:document.querySelectorAll('#tb-reps *').length};})()`);
      ok(width + 'px: sin desborde (' + m.n + ' elementos mirados)', !m.desborde.length && m.doc && m.n > 50, m);
      ok(width + 'px: ' + (width > 1000 ? 'dos' : 'una') + ' columna(s) de tarjetas', m.cols === (width > 1000 ? 2 : 1), m.cols);
      ok(width + 'px: botones de 40 px o más', m.chicos === 0, m.chicos);
      if (dir) { const s = await c.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(dir, 'tablero_' + width + '.png'), Buffer.from(s.data, 'base64')); }
    }
    const errs = await evaluar(c, `(window.__err||[]).slice(0,8)`);
    ok('sin errores en la consola de la página', !(errs || []).length, errs);
    console.log(fallas ? fallas + ' fallas' : 'Todo bien.');
    process.exitCode = fallas ? 1 : 0;
  } finally { c.matar(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
