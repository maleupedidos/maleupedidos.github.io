/* LO QUE ESPERA LA BANDEJA, VISTO EN HOY (9/12/2026, Tadeo «Ver como Fulgencio»: Red|2739 de Soledad no aparecía).
   SBSES=<sesión de prueba> MODO=rep|admin [USU=ful] [NOMBRE="Fulgencio Ruiz"] [CLI="Soledad"] [BASE=http://localhost:8163]
     node _tools/pruebas/probar_hoy_por_confirmar.js [390|1440]
   Las sesiones: `estancias/scripts/migraciones/sesion_prueba.py crear <archivo> ful vendedor` (rep) o `... tadeo admin`
   (admin). Solo lectura (sbses_guarda). Mira, con datos reales:
     · rep:   Mi Portal › Hoy muestra el pedido «Por confirmar» del cliente, con «Maleu lo está confirmando», sin botón;
     · admin: la Bandeja de Red lo tiene esperando, y «Ver como» el representante muestra la fila con «Confirmar».
   Para que dé verde tiene que haber un pedido de Red «Por confirmar» de ese representante (si no, dice cuál falta). */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const sbses = require('./sbses_guarda.js');
const prep = require('./sesion_prep.js');
const W = Number(process.argv[2] || 390), movil = W < 800;
const BASE = process.env.BASE || 'http://localhost:8163';
const MODO = process.env.MODO || 'rep';
const USU = process.env.USU || (MODO === 'admin' ? 'tadeo' : 'ful'), NOMBRE = process.env.NOMBRE || 'Fulgencio Ruiz', CLI = process.env.CLI || 'Soledad';
const pausa = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 700))); };
(async () => {
  if (!process.env.SBSES) { console.log('Falta SBSES'); process.exit(1); }
  const adm = MODO === 'admin';
  process.env.PREP_SESION = JSON.stringify(adm ? { usuario: 'tadeo', rol: 'admin', nombre: 'Tadeo Ustariz', ts: Date.now() }
    : { usuario: USU, rol: 'vendedor', nombre: NOMBRE, ts: Date.now(), tabs: ['miportal'] });
  const red = JSON.stringify({ ok: true, nombre: NOMBRE, usuario: USU, wa: '', aliasMp: '', comision: 17, barrios: [], partido: '', localidad: '' });
  const cli = await abrir(); const ev = e => evaluar(cli, e);
  const errores = [];
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    cli.escuchar((met, m) => met === 'Runtime.exceptionThrown' && errores.push(String(m && m.exceptionDetails && (m.exceptionDetails.exception && m.exceptionDetails.exception.description || m.exceptionDetails.text) || '').slice(0, 200)));
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: movil ? 844 : 900, deviceScaleFactor: movil ? 2 : 1, mobile: movil });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: prep('prueba') + sbses(process.env.SBSES, USU)
      + (adm ? '' : `;try{localStorage.setItem('maleu_red_session',${JSON.stringify(red)});}catch(e){}`)
      + ';window.confirm=function(){return false;};window.alert=function(){};window.prompt=function(){return null;};' });
    console.log('\n=== Hoy · por confirmar · ' + (adm ? 'admin, Ver como ' : '') + NOMBRE + ' · ' + W + ' px ===');
    await cli.enviar('Page.navigate', { url: BASE + '/app.html' });
    for (let i = 0; i < 150; i++) { try { if (await ev(`typeof go==='function'&&typeof SESSION!=='undefined'&&!!SESSION`)) break; } catch (e) {} await pausa(200); }
    await pausa(3000);
    if (adm) {
      /* La Bandeja de Red (la de Tadeo) */
      try { await ev(`rbPedir(); 1`); } catch (e) {}
      let bd = null;
      for (let i = 0; i < 60 && !bd; i++) { await pausa(500); bd = await ev(`(function(){var P=(typeof _rbDatos!=='undefined'&&_rbDatos&&_rbDatos.pendientes)||null;return P?JSON.stringify(P.map(function(x){return [x.n,x.c,x.v];})):null;})()`); }
      const P = JSON.parse(bd || '[]');
      chk('la Bandeja de Red tiene esperando el pedido de ' + CLI + ' (' + NOMBRE + ')', P.some(x => String(x[1]).indexOf(CLI) >= 0 && x[2] === NOMBRE), P);
      await ev(`go('miportal'); 1`); await pausa(1500);
      await ev(`redVerComoEntrar(${JSON.stringify(NOMBRE)}); 1`);
    } else {
      try { await ev(`go('miportal'); 1`); } catch (e) {}
    }
    try { await ev(`setMainTab('hoy'); 1`); } catch (e) {}
    let txt = '';
    for (let i = 0; i < 90; i++) { await pausa(500); txt = await ev(`(function(){var b=document.querySelector('#pg-miportal #ent-card');return b?b.innerText.replace(/\\s+/g,' '):'';})()`); if (txt.indexOf(CLI) >= 0) break; }
    console.log('       Hoy: ' + txt.slice(0, 300));
    chk('Hoy muestra a ' + CLI + ' en «Por confirmar»', /Por confirmar/.test(txt) && txt.indexOf(CLI) >= 0, txt);
    chk('dice «Maleu lo está confirmando»', /Maleu lo está confirmando/.test(txt), txt);
    chk('no dice «Todavía no tenés pedidos»', !/Todavía no tenés pedidos/.test(txt), txt);
    const bt = JSON.parse(await ev(`(function(){var b=document.querySelector('#pg-miportal #ent-card .hy-pc .hy-bt');if(!b)return 'null';b.scrollIntoView({block:'center'});var q=b.getBoundingClientRect();
      var e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return JSON.stringify({t:b.textContent.trim(),h:Math.round(q.height),r:Math.round(q.right),arriba:!!(e&&(e===b||b.contains(e)))});})()`));
    if (adm) chk('«Ver como»: botón «Confirmar» de ≥ 40 px, a la vista y sin nada encima', bt && bt.t === 'Confirmar' && bt.h >= 40 && bt.arriba && bt.r <= W, bt);
    else chk('el representante no tiene botón para confirmar (lo confirma Maleu)', !bt, bt);
    const desb = await ev(`(function(){var c=document.querySelector('#pg-miportal #ent-card');if(!c)return -1;var r=c.getBoundingClientRect();return [].slice.call(c.querySelectorAll('*')).filter(function(e){var q=e.getBoundingClientRect();return q.width&&q.right>r.right+1;}).length;})()`);
    chk('nada se sale de la tarjeta', desb === 0, desb);
    chk('0 errores de JS', !errores.length, errores);
  } catch (e) { console.log('  ERROR ' + (e && e.message || e)); mal++; }
  finally { try { cli.matar ? cli.matar() : cli.cerrar(); } catch (e) {} }
  console.log('\n  ' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
