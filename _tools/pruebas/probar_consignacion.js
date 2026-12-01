/* PROVEEDOR EN CONSIGNACIÓN POR CAJA ABIERTA (30/11/2026: 959 → 962). Lucas por Tadeo: «es a 1 mes de haber recibido la
   mercadería. Recibimos 4 cajas y abrimos 2. Por ende hay que pagar el 12 de diciembre por ahora 2 cajas».
     SBSES=<ses.json> BASE_URL=http://localhost:<p>/app.html node _tools/pruebas/probar_consignacion.js <token> <ancho> [deuda] [cerradas$]
   Sesión real de la base en solo lectura; toques reales, entrando por el menú. Sostiene:
     · Pagos › Estilo Oliva debe las cajas abiertas ENTERAS (por defecto $259.200) y dice «En consignación · vence el 12/12 ·
       2 cajas abiertas · 2 cerradas, de ellos ($196.330)»;
     · «Cambiar» abre la fecha y Guardar manda `consig_vence_directo` con las OC abiertas (interceptado: no se escribe nada);
     · Inicio: «Stock (al costo)» = el stock menos el valor de las cajas CERRADAS (las abiertas son de Maleu) y
       «Lo que tenés neto» = plata + te deben + stock − debés, con esos números. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, DEUDA_S, CERR_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const DEUDA = Number(DEUDA_S || 259200), CERR = Number(CERR_S || 196330);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
/* La escritura del vencimiento la contesta la prueba (ok) y la anota: no sale nada. */
const FALSA = `;(function(){var g=window.fetch;window.__cvPost=[];window.fetch=function(u,x){var s=String(u&&u.url||u);
  if(/\\/rpc\\/consig_vence_directo/.test(s)){var b={};try{b=JSON.parse(String(x&&x.body)).p||{}}catch(e){}window.__cvPost.push(b);
    return Promise.resolve(new Response(JSON.stringify({ok:true,ocs:b.ocs,vence:b.vence}),{status:200,headers:{'Content-Type':'application/json'}}));}
  return g.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const num = (s) => Number(String(s || '').replace(/[^0-9,-]/g, '').replace(',', '.')) || 0;
const plata = (n) => '\\$' + Math.round(n).toLocaleString('es-AR').replace(/\./g, '\\.');
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + FALSA + SIN_APPS });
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
    await T(400); return true;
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
  const card = (await ev(`(function(){var c=${CARD};return c?c.innerText:''})()`)).replace(/\s+/g, ' ');
  console.log('   tarjeta:', card.slice(0, 300));
  const deuda = num(await ev(`(function(){var c=${CARD};var t=c&&c.querySelector('.deuda-total');return t?t.textContent:'0'})()`));
  chk(deuda === DEUDA, 'Estilo Oliva debe $' + deuda + ' (las cajas abiertas enteras; esperaba $' + DEUDA + ')');
  chk(new RegExp('En consignación · vence el 12/12 · 2 cajas abiertas · 2 cerradas, de ellos \\(' + plata(CERR) + '\\)', 'i').test(card),
    'dice «En consignación · vence el 12/12 · 2 cajas abiertas · 2 cerradas, de ellos (' + CERR + ')»');
  /* Cambiar el vencimiento */
  chk(await tocarEl(`(${CARD}).querySelector('.deuda-consig-cambiar')`, '«Cambiar»'), 'toco «Cambiar»');
  chk(await ev(`!!(${CARD}).querySelector('.deuda-consig-in')`), 'aparece la fecha');
  await ev(`(function(){var i=(${CARD}).querySelector('.deuda-consig-in');i.value='2026-12-15';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  chk(await tocarEl(`(${CARD}).querySelector('.deuda-consig-ok')`, 'Guardar'), 'toco Guardar');
  await T(1200);
  const posts = JSON.parse(await ev(`JSON.stringify(window.__cvPost)`));
  console.log('   POST:', JSON.stringify(posts));
  chk(posts.length === 1 && posts[0].action === 'consigVence' && posts[0].vence === '2026-12-15' && (posts[0].ocs || []).length === 2 &&
      posts[0].ocs.every((o) => /^OC-\d+$/.test(o)), 'manda UN cambio con las 2 OC abiertas y la fecha nueva');
  const desb = await ev(`(function(){var c=${CARD};return document.documentElement.scrollWidth>innerWidth+1||(c&&c.scrollWidth>c.clientWidth+2)})()`);
  chk(!desb, 'nada desborda a ' + ANCHO);
  /* INICIO */
  chk(await irA('inicio', 'Inicio'), 'el menú lleva a Inicio');
  let cards = {};
  for (let i = 0; i < 40; i++) {
    cards = JSON.parse(await ev(`JSON.stringify((function(){var o={};[].forEach.call(document.querySelectorAll('.snap-c'),function(c){if(!c.checkVisibility())return;var t=c.querySelector('.snap-l');var v=c.querySelector('.snap-v');if(t&&v)o[t.textContent.trim()]=v.textContent.trim();});return o})())`));
    if (cards['Lo que tenés neto'] && !/…/.test(cards['Lo que tenés neto']) && !/…/.test(cards['Stock (al costo)'] || '…') && Number(await ev(`Object.keys(_consigAb).length`)) > 0) break;
    await T(1000);
  }
  console.log('   inicio:', JSON.stringify(cards));
  const ab = JSON.parse(await ev(`JSON.stringify(_consigAb)`));
  console.log('   cerradas por abreviatura:', JSON.stringify(ab));
  chk(Object.keys(ab).sort().join() === 'AdO1LAr,AdO500Ar' && Math.abs(ab.AdO1LAr + ab.AdO500Ar - CERR) < 1,
    'salen del stock solo las 2 cajas cerradas (Arbequina), $' + CERR);
  const cuenta = JSON.parse(await ev(`JSON.stringify((function(){var t=0;(_eerrStockUlt||[]).forEach(function(s){var v=Number(s.iv||0),c=_consigAb[String(s.a||s.abbr||'').trim()];if(c)v-=c;if(v>0)t+=v;});
    var co=0;(_eerrStockUlt||[]).forEach(function(s){if(/^AdO.*Co$/.test(String(s.a||s.abbr||'')))co+=Number(s.iv||0);});return {sin:Math.round(t),coupage:Math.round(co)}})())`));
  const stk = num(cards['Stock (al costo)']);
  console.log('   stock sin las cerradas', cuenta.sin, '· Coupage (abiertas, de Maleu)', cuenta.coupage);
  chk(cuenta.coupage > 0 && Math.abs(stk - cuenta.sin) <= 1, 'Stock (al costo) $' + stk + ' = el stock sin las cajas cerradas (' + cuenta.sin + '), con el Coupage adentro');
  const neto = num(cards['Lo que tenés neto']), pl = num(cards['Plata disponible']), deben = num(cards['Te deben']), debes = num(cards['Debés']);
  chk(Math.abs(neto - (pl + deben + stk - debes)) <= 2, 'Lo que tenés neto $' + neto + ' = ' + pl + ' + ' + deben + ' + ' + stk + ' − ' + debes);
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO}px)`);
  cli.matar && cli.matar(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
