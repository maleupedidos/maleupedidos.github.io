/* PROVEEDOR EN CONSIGNACIÓN (30/11/2026, 959). Tadeo, en Pagos: «dice que debemos 455.530 a Estilo Oliva y este proveedor
   es por consignación». Se le debe lo vendido; lo que sigue en el depósito es de ellos.
     SBSES=<ses.json> BASE_URL=http://localhost:<p>/app.html node _tools/pruebas/probar_consignacion.js <token> <ancho> [deuda] [unidades]
   Sesión real de la base en solo lectura; toques reales, entrando por el menú. Sostiene:
     · Pagos › Estilo Oliva debe lo vendido (por defecto $38.325) y dice «En consignación · N unidades en el depósito»;
     · Inicio: «Stock (al costo)» no tiene los aceites (= suma del stock sin los productos en consignación) y
       «Lo que tenés neto» = plata + te deben + stock − debés, con esos números. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, DEUDA_S, UNI_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const DEUDA = Number(DEUDA_S || 38325), UNI = Number(UNI_S || 26);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const num = (s) => Number(String(s || '').replace(/[^0-9,-]/g, '').replace(',', '.')) || 0;
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS });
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
  /* PAGOS */
  chk(await irA('pagos', 'Pagos'), 'el menú lleva a Pagos');
  const CARD = `[].filter.call(document.querySelectorAll('.deuda-card'),function(c){return /Estilo Oliva/.test((c.querySelector('.deuda-prov')||{}).textContent||'')&&c.checkVisibility()})[0]`;
  for (let i = 0; i < 40 && !(await ev(`!!(${CARD})`)); i++) await T(1000);
  const card = await ev(`(function(){var c=${CARD};return c?c.innerText:''})()`);
  console.log('   tarjeta:', card.replace(/\s+/g, ' ').slice(0, 300));
  const deuda = num(await ev(`(function(){var c=${CARD};var t=c&&c.querySelector('.deuda-total');return t?t.textContent:'0'})()`));
  chk(deuda === DEUDA, 'Estilo Oliva debe $' + deuda + ' (lo vendido; esperaba $' + DEUDA + ')');
  chk(new RegExp('En consignación · ' + UNI + ' unidades en el depósito').test(card.replace(/\s+/g, ' ')), 'dice «En consignación · ' + UNI + ' unidades en el depósito»');
  /* INICIO */
  chk(await irA('inicio', 'Inicio'), 'el menú lleva a Inicio');
  let cards = {};
  for (let i = 0; i < 40; i++) {
    cards = JSON.parse(await ev(`JSON.stringify((function(){var o={};[].forEach.call(document.querySelectorAll('.snap-c'),function(c){if(!c.checkVisibility())return;var t=c.querySelector('.snap-l');var v=c.querySelector('.snap-v');if(t&&v)o[t.textContent.trim()]=v.textContent.trim();});return o})())`));
    if (cards['Lo que tenés neto'] && !/…/.test(cards['Lo que tenés neto']) && !/…/.test(cards['Stock (al costo)'] || '…') && Number(await ev(`Object.keys(_consigAb).length`)) > 0) break;
    await T(1000);
  }
  console.log('   inicio:', JSON.stringify(cards));
  const ab = JSON.parse(await ev(`JSON.stringify(Object.keys(_consigAb))`));
  chk(ab.length === 4 && ab.every((a) => /^AdO/.test(a)), 'los 4 aceites marcados en consignación (' + ab.join(', ') + ')');
  const cuenta = JSON.parse(await ev(`JSON.stringify((function(){var t=0,c=0;(_eerrStockUlt||[]).forEach(function(s){var v=Number(s.iv||0);if(v<=0)return;if(_consigAb[String(s.a||s.abbr||'').trim()])c+=v;else t+=v;});return {sin:Math.round(t),consig:Math.round(c)}})())`));
  const stk = num(cards['Stock (al costo)']);
  console.log('   stock sin consignación', cuenta.sin, '· en consignación', cuenta.consig);
  chk(cuenta.consig > 0 && Math.abs(stk - cuenta.sin) <= 1, 'Stock (al costo) $' + stk + ' = el stock sin lo de ellos (' + cuenta.sin + ')');
  const neto = num(cards['Lo que tenés neto']), plata = num(cards['Plata disponible']), deben = num(cards['Te deben']), debes = num(cards['Debés']);
  chk(Math.abs(neto - (plata + deben + stk - debes)) <= 2, 'Lo que tenés neto $' + neto + ' = ' + plata + ' + ' + deben + ' + ' + stk + ' − ' + debes);
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO}px)`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
