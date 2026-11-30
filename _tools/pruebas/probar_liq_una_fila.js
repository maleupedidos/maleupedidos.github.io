/* UNA PERSONA = UNA FILA EN LIQUIDACIONES (30/11/2026, 958). Rufino salía dos veces en Liquidaciones › Todos: «Suplente
   · En curso $600» (la propina contada en Casa de Lucas, 955) y «Representante».
     SBSES=<ses.json> BASE_URL=http://localhost:<p>/app.html node _tools/pruebas/probar_liq_una_fila.js <token> <ancho> [Persona]
   Sesión real de la base en solo lectura; toques reales. El pago de Red se contesta «aceptado» desde la prueba (para que
   siga con lo del equipo); los gastos los corta la guarda y quedan anotados. Sostiene:
     · una sola fila para la persona, con «Representante · Suplente»;
     · su quincena 16–30/11 trae la comisión y, adentro, «Suplente · Propinas 30/11 (contadas en Casa de Lucas)» $600;
     · A pagar hoy (el día del cierre) = la suma de las dos partes;
     · pagar manda la liquidación de Red por SU total (sin los $600) y los $600 como «Propinas pagadas». */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PER] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const PERSONA = PER || 'Rufino';
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const ANTES = ';window.__fetchReal=window.fetch;';
/* El pago de Red, «aceptado» por la prueba (anotado igual): así el ERP sigue con la parte del equipo. */
const DESPUES = `;(function(){var g=window.fetch;window.__fingidos=[];window.__gastos=[];window.fetch=function(u,x){var s=String(u&&u.url||u),b=String((x&&x.body)||'');
  if(/\\/rpc\\/red_liq_pagar_directo/.test(s)){window.__fingidos.push(b.slice(0,400));var t=(JSON.parse(b).p||{}).totalVisto;
    return Promise.resolve(new Response(JSON.stringify({ok:true,aceptada:true,directo:true,baseEscribio:true,id:'LQ-PRUEBA',total:t,orden:1}),{status:200,headers:{'Content-Type':'application/json'}}));}
  if(/caja_gasto_directo/.test(s))window.__gastos.push(b);
  return g.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const num = (s) => Number(String(s || '').replace(/[^0-9,-]/g, '').replace(',', '.')) || 0;
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: ANTES + PREP + SBSES + DESPUES + SIN_APPS });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const tocarEl = async (expr, nom) => {
    const c = JSON.parse(await ev(`(function(){var e=${expr};if(!e||!e.checkVisibility())return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();
      var x=r.left+Math.min(r.width/2,140),y=r.top+r.height/2,t=document.elementFromPoint(x,y);return JSON.stringify({x:x,y:y,tapa:!t||!(e===t||e.contains(t)),quien:t?(t.id||'')+'.'+String(t.className&&t.className.baseVal!=null?t.className.baseVal:t.className).slice(0,60):'nada'})})()`));
    if (!c) { chk(false, 'se ve ' + nom); return false; }
    if (c.tapa) { chk(false, nom + ' está tapado por ' + c.quien); return false; }
    if (MOVIL) for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    else for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    if (!MOVIL) await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ANCHO - 100, y: 500 });
    return true;
  };
  const irA = async (p, nom) => {
    for (let i = 0; i < 5; i++) {
      if (await ev(`cur`) === p) return true;
      const vis = await ev(`!![].filter.call(document.querySelectorAll('.bn[data-p="${p}"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0]`);
      if (vis) await tocarEl(`[].filter.call(document.querySelectorAll('.bn[data-p="${p}"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4})[0]`, 'el menú ' + nom);
      else if (await ev(`!!document.querySelector('.hdr-burger')&&document.querySelector('.hdr-burger').checkVisibility()`)) { await tocarEl(`document.querySelector('.hdr-burger')`, 'la hamburguesa'); await T(700); continue; }
      await T(1500);
    }
    return (await ev(`cur`)) === p;
  };
  chk(await irA('equipo', 'Liquidaciones'), 'el menú lleva a Liquidaciones');
  for (let i = 0; i < 30 && !(await ev(`!!document.querySelector('.eq-row[data-p^="${PERSONA}"]')`)); i++) await T(1000);
  const filas = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('.eq-row[data-p^="${PERSONA}"]'),function(r){return r.innerText.replace(/\\s+/g,' ')}))`));
  console.log('   filas:', filas.join(' || '));
  chk(filas.length === 1, 'una sola fila para ' + PERSONA + ' (hay ' + filas.length + ')');
  await tocarEl(`document.querySelector('.eq-row[data-p^="${PERSONA}"]')`, PERSONA);
  for (let i = 0; i < 20; i++) { if (await ev(`!!document.querySelector('#eqFicha .eqf-pie')&&/Pagar|Al día/.test(document.querySelector('#eqFicha .eqf-pie').textContent)`)) break; await T(700); }
  await T(900);
  const tag = await ev(`document.querySelector('#eqFicha .eqf-sub .eq-tag').textContent`);
  chk(/Representante · Suplente/.test(tag), 'la ficha dice «' + tag + '»');
  const lin = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('#eqFicha .eqf-q .eqf-l'),function(l){return (l.querySelector('.eqf-c')||{}).textContent+'|'+(l.querySelector('.eqf-m')||{}).textContent}))`));
  console.log('   renglones:', lin.join(' · '));
  chk(lin.some((x) => /^Suplente · Propinas 30\/11 \(contadas en Casa de Lucas\)\|\$600/.test(x)), 'los $600 adentro, con su texto y su rol');
  chk(lin.some((x) => /^Comisión/.test(x)), 'y la comisión de Red en la misma quincena');
  const kpi = num(await ev(`document.querySelector('#eqFicha .eqf-kpi b').textContent`));
  const tot = await ev(`[].map.call(document.querySelectorAll('#eqFicha .eqf-q .eqf-tot'),function(x){return x.textContent}).join('|')`);
  console.log('   A pagar hoy:', kpi, '· quincena:', tot);
  chk(kpi > 600 && num(tot.split('Falta')[1]) === kpi, 'A pagar hoy $' + kpi + ' = lo que falta de la quincena (las dos partes)');
  await tocarEl(`[].filter.call(document.querySelectorAll('#eqFicha .eqf-pie button'),function(b){return /^Pagar/.test(b.textContent.trim())})[0]`, 'Pagar');
  await T(1500);
  const nota = await ev(`[].map.call(document.querySelectorAll('#eqFicha .eqp-nota'),function(x){return x.textContent}).join(' | ')`);
  console.log('   notas:', nota);
  chk(/Incluye \$600 como suplente \(propinas\)/.test(nota), 'el cuadro dice que $600 son propinas de suplente');
  const cta = await ev(`(function(){var b=[].filter.call(document.querySelectorAll('#eqFicha .eqp-op'),function(b){return /galicia|mp/.test(b.dataset.o)})[0];return b?b.dataset.o:''})()`);
  await tocarEl(`document.querySelector('#eqFicha .eqp-op[data-o="${cta}"]')`, 'la cuenta ' + cta);
  for (let i = 0; i < 15 && /Esper|Elegí/.test(await ev(`document.getElementById('eqpBtn').textContent`)); i++) await T(500);
  await ev(`window.__bloqueados=[];window.__fingidos=[]`);
  await tocarEl(`document.getElementById('eqpBtn')`, 'Pagar $' + kpi);
  await T(5000);
  const fi = JSON.parse(await ev(`JSON.stringify(window.__fingidos)`)), bl = JSON.parse(await ev(`JSON.stringify(window.__bloqueados)`));
  console.log('   red:', fi.join(' || ')); console.log('   cortado:', bl.join(' || '));
  const red = fi.map((b) => JSON.parse(b).p);
  chk(red.length === 1 && red[0].quincena === '2026-11-Q2' && Math.round(red[0].totalVisto) === kpi - 600, 'Red: la liquidación por su total ($' + (red[0] && red[0].totalVisto) + ', sin los $600)');
  const gs = JSON.parse(await ev(`JSON.stringify(window.__gastos)`)).map((b) => JSON.parse(b).p);
  console.log('   gastos:', JSON.stringify(gs.map((x) => [x.categoria, x.montos, x.notas])));
  chk(gs.length === 1 && gs[0].categoria === 'Propinas pagadas' && Object.values(gs[0].montos)[0] === 600, 'y los $600 como «Propinas pagadas» (un solo gasto)');
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO}px)`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
