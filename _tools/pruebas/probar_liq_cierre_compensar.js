/* EL DÍA DEL CIERRE SE PAGA, Y LAS DOS PUNTAS (30/11/2026). Tadeo: «no me deja pagarle hoy a Lou». Liquidaciones ›
   Lourdes Thomas, 16–30/11 decía «Le pagás $0 · te tiene que dar $100.000 · Al día · la quincena sigue abierta».
     SBSES=<ses.json> BASE_URL=http://localhost:<p>/app.html node _tools/pruebas/probar_liq_cierre_compensar.js <token> <ancho> [Persona]
   Sesión real de la base con la guarda de solo lectura; toques reales (mouse de CDP, touch a 390), entrando por el menú.
   Lo único que pasa la guarda además de las lecturas es `red_rendir_pedidos` EN SECO (la base lo deshace). Los dos
   escritos (pagar y la rendición de verdad) los corta la guarda y quedan anotados: la prueba mira QUÉ se habría mandado.
   Sostiene, el último día de la quincena (15 o fin de mes):
     · la quincena dice «Cierra hoy» y el pie ofrece «Compensar» y «Pagar los $X» (no «Al día»);
     · las dos puntas: «Le debés» = A pagar hoy, «te debe» = el efectivo sin rendir;
     · Compensar: solo cuentas digitales; al elegir una, la base en seco da la propina y «Compensar y transferir $neto»;
       confirmar manda `red_rendir_pedidos` real (cortado) con esa cuenta y sus pedidos;
     · Pagar todo: confirmar manda un `redLiquidacionPagar` por quincena, con la del cierre y su total. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PER] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const PERSONA = PER || 'Lourdes';
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
/* Antes de la guarda: el fetch de verdad. Después: el seco de la rendición pasa, todo lo demás sigue cortado. */
const ANTES = ';window.__fetchReal=window.fetch;';
const DESPUES = `;(function(){var g=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),b=String((x&&x.body)||'');
  if(/\\/rpc\\/red_rendir_pedidos/.test(s)&&/"seco":true/.test(b))return window.__fetchReal.apply(this,arguments);return g.apply(this,arguments);};})();`;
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
  const PIE = `document.querySelector('#eqFicha .eqf-pie')`;
  const abrirFicha = async () => {
    for (let i = 0; i < 30 && !(await ev(`!!document.querySelector('.eq-row[data-p^="${PERSONA}"]')`)); i++) await T(1000);
    await tocarEl(`document.querySelector('.eq-row[data-p^="${PERSONA}"]')`, PERSONA);
    for (let i = 0; i < 20; i++) { if (await ev(`!!(${PIE})&&/Compensar|Pagar|Al día/.test(${PIE}.textContent)`)) break; await T(700); }
    await T(900);
  };
  chk(await irA('equipo', 'Liquidaciones'), 'el menú lleva a Liquidaciones');
  await abrirFicha();
  const est = await ev(`[].map.call(document.querySelectorAll('#eqFicha .eqf-est'),function(x){return x.textContent}).join('|')`);
  chk(/Cierra hoy/.test(est), 'la quincena dice «Cierra hoy» (' + est + ')');
  const pie = await ev(`${PIE}.innerText`);
  console.log('   pie:', pie.replace(/\s+/g, ' '));
  chk(!/sigue abierta/.test(pie), 'ya no dice «la quincena sigue abierta»');
  const debes = num((pie.match(/Le debés[^\n]*\n?\s*\$[\d.]+/) || [''])[0].split('$')[1]);
  const tedebe = num((pie.match(/te debe[^\n]*\n?\s*\$[\d.]+/) || [''])[0].split('$')[1]);
  const kpi = num(await ev(`document.querySelector('#eqFicha .eqf-kpi b').textContent`));
  chk(debes > 0 && debes === kpi, 'Le debés $' + debes + ' = A pagar hoy $' + kpi);
  chk(tedebe > 0, 'te debe $' + tedebe);
  chk(/Compensar/.test(pie) && new RegExp('Pagar los \\$' + debes.toLocaleString('es-AR')).test(pie), 'el pie ofrece Compensar y Pagar los $' + debes.toLocaleString('es-AR'));
  /* (958, Organizador 17:42) El PRIMER número ya cuenta la propina: el mismo antes y después de elegir la cuenta. */
  const prop0 = num((pie.match(/propina del efectivo[^$]*\$[\d.]+/) || [''])[0].split('$')[1]);
  const neto0 = num(pie.split('le pagás')[1]);
  chk(neto0 === debes + prop0 - tedebe, 'el primer número: le pagás $' + neto0 + ' = ' + debes + ' + propina ' + prop0 + ' − ' + tedebe);
  if (/Lourdes/.test(PERSONA)) chk(prop0 === 6000 && neto0 === 101110, 'Lou: + su propina $6.000 → $101.110 desde el principio');

  /* COMPENSAR */
  await tocarEl(`[].filter.call(document.querySelectorAll('#eqFicha .eqf-pie button'),function(b){return /^Compensar$/.test(b.textContent.trim())})[0]`, 'Compensar');
  await T(800);
  const ops = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('#eqFicha .eqp-op'),function(b){return b.dataset.o}))`));
  console.log('   cuentas:', ops.join(', '));
  chk(ops.length > 0 && !ops.some((o) => /^(cf|bil:|cob:|efectivo)/.test(o)), 'Compensar ofrece solo cuentas digitales');
  const cta = ops.find((o) => /galicia/.test(o)) || ops[0];
  await tocarEl(`document.querySelector('#eqFicha .eqp-op[data-o="${cta}"]')`, 'la cuenta ' + cta);
  let btn = '';
  for (let i = 0; i < 25; i++) { btn = await ev(`(document.getElementById('eqpBtn')||{}).textContent||''`); if (!/Calculando|Elegí/.test(btn)) break; await T(600); }
  console.log('   co:', await ev(`JSON.stringify(EQ.pago&&EQ.pago.co)`), await ev(`document.querySelectorAll('#eqFicha .eqf-puntas').length`));
  const pu = await ev(`document.querySelector('#eqFicha .eqf-puntas').innerText`);
  console.log('   puntas:', pu.replace(/\s+/g, ' '), '· botón:', btn);
  const prop = num((pu.match(/propina del efectivo[^$]*\$[\d.]+/) || [''])[0].split('$')[1]);
  const neto = debes + prop - tedebe;
  chk(new RegExp('Compensar y transferir \\$' + neto.toLocaleString('es-AR')).test(btn), 'el botón dice «Compensar y transferir $' + neto.toLocaleString('es-AR') + '» (' + debes + ' + ' + prop + ' − ' + tedebe + ')');
  chk(num(pu.split('le pagás')[1]) === neto && neto === neto0, 'las puntas dicen el mismo neto, antes y después de elegir la cuenta (' + neto0 + ' → ' + neto + ')');
  await ev(`window.__bloqueados=[]`);
  await tocarEl(`document.getElementById('eqpBtn')`, 'Compensar y transferir');
  await T(2500);
  const bl = JSON.parse(await ev(`JSON.stringify(window.__bloqueados||[])`));
  console.log('   mandado:', bl.join(' || '));
  chk(bl.some((x) => /red_rendir_pedidos/.test(x) && new RegExp('"cuenta":"' + cta + '"').test(x) && !/"seco":true/.test(x)), 'confirmar manda la rendición de verdad contra ' + cta);
  chk(!bl.some((x) => /redLiquidacionPagar|red_liq_pagar/.test(x)), 'con la rendición cortada, no paga');
  const t1 = await ev(`document.body.innerText.match(/No se compensó[^\\n]*/)||''`);
  chk(/No se compensó/.test(String(t1)), 'y lo dice: «' + t1 + '»');

  /* PAGAR TODO */
  await ev(`try{eqPagarCerrar()}catch(e){}`); await T(600);
  await tocarEl(`[].filter.call(document.querySelectorAll('#eqFicha .eqf-pie button'),function(b){return /^Pagar los/.test(b.textContent.trim())})[0]`, 'Pagar los $X');
  await T(800);
  const nota = await ev(`[].map.call(document.querySelectorAll('#eqFicha .eqp-nota'),function(x){return x.textContent}).join(' | ')`);
  chk(/cierra hoy/.test(nota) && /sigue pendiente/.test(nota), 'Pagar todo avisa el cierre y el efectivo pendiente');
  const ops2 = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('#eqFicha .eqp-op'),function(b){return b.dataset.o}))`));
  await tocarEl(`document.querySelector('#eqFicha .eqp-op[data-o="${cta}"]')`, 'la cuenta ' + cta);
  await T(500);
  const b2 = await ev(`document.getElementById('eqpBtn').textContent`);
  chk(b2 === 'Pagar $' + debes.toLocaleString('es-AR'), 'el botón dice «' + b2 + '»');
  chk(ops2.some((o) => /^(cf|bil:)/.test(o)), 'Pagar todo deja elegir efectivo también');
  await ev(`window.__bloqueados=[]`);
  await tocarEl(`document.getElementById('eqpBtn')`, 'Pagar');
  await T(3000);
  const bl2 = JSON.parse(await ev(`JSON.stringify(window.__bloqueados||[])`));
  console.log('   mandado:', bl2.join(' || '));
  const hoy = new Date(); const qk = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-Q' + (hoy.getDate() <= 15 ? 1 : 2);
  chk(bl2.some((x) => /redLiquidacionPagar/.test(x) && x.indexOf('"quincena":"' + qk + '"') >= 0), 'manda el pago de la quincena ' + qk);
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO}px)`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
