/* LO QUE MARCA EL REPRESENTANTE, VISTO COMO ÉL (8/12/2026, encargo «cobros», bloque 3).
   SBSES=<sesión de prueba de rufo> [USU=rufo] [NOMBRE="Rufino Ardanaz"] [BASE=http://localhost:8163] [OUT=<dir>]
     node _tools/pruebas/probar_marcas_representante.js [390|1440]
   La sesión: `estancias/scripts/migraciones/sesion_prueba.py crear <archivo> rufo vendedor` (y `borrar` al terminar).
   Solo lectura: sbses_guarda corta toda directa y la anota en window.__bloqueados (de ahí se lee qué mandó cada botón).
   Con toques de verdad (Input.dispatchTouchEvent), en Mi Portal › Hoy, sobre un pedido entregado y sin cobrar:
     · están los botones «Le transfirió a Maleu», «Me pagó en efectivo» y «Me transfirió a mí», miden ≥ 40 px, nada los tapa
       y entran en el ancho;
     · «Le transfirió a Maleu» manda red_aviso_tr_directo / redTrAvisar con ese pedido;
     · «Me transfirió a mí» pregunta y manda red_rendicion_directo / redTrAMi;
     · «Me pagó en efectivo» abre el cuadro y «Guardar» manda red_efectivo_directo / redEfectivoMarcar. */
'use strict';
const fs = require('fs'), path = require('path');
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const W = Number(process.argv[2] || 390), movil = W < 800;
const BASE = process.env.BASE || 'http://localhost:8163';
const USU = process.env.USU || 'rufo', NOMBRE = process.env.NOMBRE || 'Rufino Ardanaz';
const OUT = process.env.OUT || require('os').tmpdir();
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 600))); };
(async () => {
  if (!process.env.SBSES) { console.log('Falta SBSES'); process.exit(1); }
  process.env.PREP_SESION = JSON.stringify({ usuario: USU, rol: 'vendedor', nombre: NOMBRE, ts: Date.now(), tabs: ['miportal'] });
  const red = JSON.stringify({ ok: true, nombre: NOMBRE, usuario: USU, wa: '', aliasMp: '', comision: 17, barrios: [], partido: '', localidad: '' });
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: movil ? 844 : 900, deviceScaleFactor: movil ? 2 : 1, mobile: movil });
    if (movil) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('prueba') + sbses(process.env.SBSES, USU)
      + `;try{localStorage.setItem('maleu_red_session',${JSON.stringify(red)});}catch(e){}`
      + ';window.__conf=[];window.confirm=function(m){window.__conf.push(String(m));return true;};window.alert=function(){};window.prompt=function(){return null;};' });
    console.log('\n=== Marcas del representante · ' + NOMBRE + ' · ' + W + ' px ===');
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(3000);
    try { await ev(`go('miportal'); 1`); } catch (e) {}
    try { await ev(`setMainTab('hoy'); 1`); } catch (e) {}
    let hay = false;
    for (let i = 0; i < 120 && !hay; i++) { await pausa(500); try { hay = await ev(`!!document.querySelector('#pg-miportal #cb-card .cb-fila .cb-bt')`); } catch (e) {} }
    chk('Mi Portal › Hoy muestra pedidos entregados sin cobrar con botones para marcar', hay);
    if (!hay) { const t = await ev(`(document.querySelector('#pg-miportal')||{}).innerText||''`); console.log(String(t).slice(0, 800)); throw new Error('sin filas'); }
    const filaN = await ev(`(function(){var f=document.querySelector('#pg-miportal #cb-card .cb-fila');return f?f.getAttribute('data-n'):'';})()`);
    const BT = (txt) => `(function(){var f=document.querySelector('#pg-miportal #cb-card .cb-fila[data-n="${filaN}"]');return f&&Array.from(f.querySelectorAll('button')).find(function(b){return b.textContent.trim()===${JSON.stringify(txt)};});})()`;
    const medir = async (sel) => JSON.parse(await ev(`(function(){var b=${sel};if(!b)return 'null';b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return JSON.stringify({x:q.left+q.width/2,y:q.top+q.height/2,w:Math.round(q.width),h:Math.round(q.height),l:q.left,r:q.right,
      arriba:!!(e&&(e===b||b.contains(e))),dis:b.disabled});})()`));
    const tocar = async (sel) => {
      const r = await medir(sel); if (!r) return null;
      if (movil) { await cli.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] }); await cli.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else { await cli.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 }); await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 }); }
      await pausa(900); return r;
    };
    const fila = await ev(`(function(){var f=document.querySelector('#pg-miportal #cb-card .cb-fila[data-n="${filaN}"]');return f?f.innerText.replace(/\\s+/g,' '):'';})()`);
    console.log('       pedido #' + filaN + ': ' + fila.slice(0, 200));
    const NOMBRES = ['Le transfirió a Maleu', 'Me pagó en efectivo', 'Me transfirió a mí', 'Va a transferir a Maleu'];   // el 4.º con las palabras de la tarjeta de Tadeo
    for (const t of NOMBRES) {
      const r = await medir(BT(t));
      chk('«' + t + '» está, mide ' + (r ? r.w + '×' + r.h : '—') + ' px, nada lo tapa y entra en ' + W + ' px', !!r && r.h >= 40 && r.arriba && r.l >= 0 && r.r <= W && !r.dis, r);
    }
    if (OUT) { const a = await cli.enviar('Page.captureScreenshot', { format: 'png' }); const f = path.join(OUT, 'marcas_rep_' + W + '.png'); fs.writeFileSync(f, Buffer.from(a.data, 'base64')); console.log('       ' + f); }
    const bloq = async () => ev(`(window.__bloqueados||[]).slice()`);
    const limpiar = () => ev(`window.__bloqueados.length=0;window.__conf.length=0;1`);
    // 1. Le transfirió a Maleu
    await limpiar(); await tocar(BT('Le transfirió a Maleu')); await pausa(800);
    let b = await bloq();
    chk('«Le transfirió a Maleu» manda red_aviso_tr_directo · redTrAvisar del #' + filaN, b.some(x => /red_aviso_tr_directo/.test(x) && /redTrAvisar/.test(x) && x.indexOf('"' + filaN + '"') >= 0), b);
    await pausa(1500);
    // 2. Me transfirió a mí
    await limpiar(); await tocar(BT('Me transfirió a mí')); await pausa(800);
    b = await bloq(); const conf = await ev(`window.__conf.slice()`);
    chk('«Me transfirió a mí» pregunta antes («' + String(conf[0] || '').split('\n')[0] + '»)', conf.length === 1 && /transfiri/.test(conf[0]), conf);
    chk('y manda red_rendicion_directo · redTrAMi del #' + filaN, b.some(x => /red_rendicion_directo/.test(x) && /redTrAMi/.test(x) && x.indexOf('"' + filaN + '"') >= 0), b);
    await pausa(1500);
    // 3. Me pagó en efectivo: abre el cuadro
    await limpiar(); await tocar(BT('Me pagó en efectivo')); await pausa(600);
    const ab = await ev(`!!document.getElementById('redCuadroOv')`);
    chk('«Me pagó en efectivo» abre el cuadro de cuánto te dio', ab);
    if (ab) {
      const just = `Array.from(document.querySelectorAll('#redCuadroOv button')).find(function(b){return /^Justo /.test(b.textContent.trim());})`;
      if (await ev(`!!${just}`)) await tocar(just);
      const gu = `Array.from(document.querySelectorAll('#redCuadroOv button')).find(function(b){return /redCuadroGuardar/.test(b.getAttribute('onclick')||'');})`;
      let g = await medir(gu);
      const txtG = await ev(`(${gu}||{}).textContent||''`);
      if (!/^Guardar/.test(txtG)) { // falta elegir a dónde va
        const d1 = `Array.from(document.querySelectorAll('#redCuadroOv button')).find(function(b){return /redCuadroDest/.test(b.getAttribute('onclick')||'');})`;
        if (await ev(`!!${d1}`)) await tocar(d1);
      }
      const txtG2 = await ev(`(${gu}||{}).textContent||''`);
      g = await medir(gu);
      chk('el cuadro llega a «' + txtG2.trim() + '» y el botón se ve sin scrollear', /^Guardar/.test(txtG2.trim()) && g && g.arriba && g.y < (movil ? 844 : 900), { txtG, txtG2, g });
      await tocar(gu); await pausa(800);
      b = await bloq();
      chk('«Guardar» manda red_efectivo_directo · redEfectivoMarcar del #' + filaN, b.some(x => /red_efectivo_directo/.test(x) && /redEfectivoMarcar/.test(x) && x.indexOf('"' + filaN + '"') >= 0), b);
    }
    chk('sin scroll de costado', await ev(`document.documentElement.scrollWidth<=innerWidth+1`));
  } catch (e) { mal++; console.log('  MAL  se cortó: ' + e.message); }
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})();
