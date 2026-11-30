/* TRAER LA PLATA DE UN LUGAR DE GUARDADO (30/11/2026). Tadeo, 14:15: «tengo la plata de Lucas de su casa, no tengo
   manera de pasarlo a la caja fuerte». Sesión real con la guarda de solo lectura: NO escribe nada (el POST queda en
   window.__bloqueados y se lee de ahí).
     SBSES=<ses.json> BASE_URL=http://localhost:8171/app.html node _tools/pruebas/probar_traer_de_guardado.js <token> <ancho>
   Sostiene, a toques:
     1. Caja › «Mover entre cuentas» ofrece cada lugar de guardado con plata como «Sale de», y Casa de Lucas → Caja fuerte
        manda moverPlata {desde:'g:<clave>', hacia:'cf'} (el mismo movimiento que «Guardé en la caja fuerte»).
     2. La fila del lugar en la tarjeta de Efectivo tiene «La traje»: un toque abre el formulario con origen, destino y
        todo el monto puestos; el segundo toque (Mover) manda el movimiento.
   Contra v1396 (antes del arreglo) da MAL en los dos. Publicado en v1397. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS + CAJON });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO < 700 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(12000);
  for (let i = 0; i < 6; i++) {
    await evaluar(cli, `try{go('caja')}catch(e){}`); await T(i ? 3000 : 7000);
    const on = await evaluar(cli, `(document.querySelector('.pg.on')||{}).id||''`).catch(() => '');
    if (on === 'p-caja') break;
  }
  // Que lleguen los lugares (con su plata).
  let G = [];
  for (let i = 0; i < 40; i++) {
    G = JSON.parse(await evaluar(cli, `JSON.stringify((typeof _lugGuardados==='function'?_lugGuardados():[]).map(function(x){return {k:x.clave,n:x.nombre,s:Number(x.saldo)||0}}))`));
    if (G.length) break; await T(1000);
  }
  console.log('lugares de guardado:', JSON.stringify(G));
  const g = G.filter((x) => x.s > 0.5)[0];
  chk(!!g, 'hay un lugar de guardado con plata para probar (' + (g ? g.n + ' $' + g.s : 'ninguno') + ')');
  if (!g) { console.log('\n' + mal + ' MAL'); process.exit(1); }
  const tocar = (sel) => evaluar(cli, `(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.scrollIntoView({block:'center'});e.click();return true})()`);
  const bloqueados = async () => JSON.parse(await evaluar(cli, `JSON.stringify(window.__bloqueados||[])`));

  // ── 1. Mover entre cuentas ──
  await evaluar(cli, `window.__bloqueados=[]`);
  chk(await tocar('#cjBEntre'), 'toca «Mover entre cuentas»'); await T(600);
  const chips = JSON.parse(await evaluar(cli, `JSON.stringify([].map.call(document.querySelectorAll('#ecDesde .lug-chip'),function(b){return b.getAttribute('data-l')+'|'+b.textContent.trim()}))`));
  console.log('Sale de:', chips.join(' · '));
  chk(chips.some((c) => c.indexOf('g:' + g.k + '|') === 0), '«Sale de» ofrece ' + g.n);
  chk(await tocar('#ecDesde .lug-chip[data-l="g:' + g.k + '"]'), 'toca ' + g.n); await T(200);
  chk(await tocar('#ecHacia .lug-chip[data-l="cf"]'), 'toca Caja fuerte'); await T(200);
  await evaluar(cli, `(function(){var i=document.getElementById('ecMonto');i.focus();i.value='100';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await T(200);
  const b1 = await evaluar(cli, `document.getElementById('ecBtn').disabled+'|'+document.getElementById('ecBtn').textContent`);
  chk(b1 === 'false|Mover $100', 'botón listo: ' + b1);
  await tocar('#ecBtn'); await T(2500);
  let bl = (await bloqueados()).filter((x) => /moverPlata|mover_directo/.test(x));
  console.log('mandó:', JSON.stringify(bl).slice(0, 300));
  chk(bl.length === 1, 'mandó UNA vez el movimiento');
  chk(bl.length && /g:/.test(bl[0]) && bl[0].indexOf('g:' + g.k) >= 0 && /"hacia":"cf"/.test(bl[0].replace(/\\"/g, '"')), 'desde g:' + g.k + ' hacia cf');
  await evaluar(cli, `try{cerrarEntre()}catch(e){}`);

  // ── 2. «La traje» desde la tarjeta de Efectivo ──
  await evaluar(cli, `window.__bloqueados=[]`);
  const hay = await evaluar(cli, `(function(){var b=document.querySelector('#cBal [data-a="traer:${g.k}"]');return b?b.textContent.trim()+'|'+Math.round(b.getBoundingClientRect().height)+'|'+b.checkVisibility():''})()`);
  console.log('botón:', hay);
  chk(!!hay && /\|true$/.test(hay), 'la fila de ' + g.n + ' tiene el botón, visible (' + hay + ')');
  chk(await tocar('#cBal [data-a="traer:' + g.k + '"]'), 'toque 1: «Traje la plata a la caja fuerte»'); await T(700);
  const f = JSON.parse(await evaluar(cli, `JSON.stringify({vis:!document.getElementById('lugMoverForm').classList.contains('hidden'),t:document.getElementById('lugMvTitulo').textContent,
    d:(document.querySelector('#lugMvDesde .lug-chip.on')||{}).getAttribute?document.querySelector('#lugMvDesde .lug-chip.on').getAttribute('data-l'):'',
    h:(document.querySelector('#lugMvHacia .lug-chip.on')||{}).getAttribute?document.querySelector('#lugMvHacia .lug-chip.on').getAttribute('data-l'):'',
    m:document.getElementById('lugMvMonto').value,b:document.getElementById('lugMvBtn').textContent,bd:document.getElementById('lugMvBtn').disabled})`));
  console.log('formulario:', JSON.stringify(f));
  chk(f.vis, 'se abre el formulario');
  chk(f.t === 'Traje la plata de ' + g.n, 'título: ' + f.t);
  chk(f.d === 'g:' + g.k && f.h === 'cf', 'origen ' + g.n + ' y destino Caja fuerte ya elegidos');
  chk(Number(f.m) === Math.round(g.s), 'monto = todo lo que hay ($' + f.m + ')');
  chk(!f.bd, 'botón listo: ' + f.b);
  chk(await tocar('#lugMvBtn'), 'toque 2: Mover'); await T(2500);
  bl = (await bloqueados()).filter((x) => /moverPlata|mover_directo/.test(x));
  console.log('mandó:', JSON.stringify(bl).slice(0, 300));
  chk(bl.length === 1 && bl[0].indexOf('g:' + g.k) >= 0, 'mandó UNA vez el movimiento desde g:' + g.k);
  const err = await evaluar(cli, `JSON.stringify((window.__errs||window.__err||[]).slice?((window.__errs||window.__err||[]).slice(0,5)):[])`).catch(() => '[]');
  console.log('errores de consola:', err);
  console.log(mal ? '\n' + mal + ' MAL, ' + ok + ' ok' : '\nTODO OK (' + ok + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
