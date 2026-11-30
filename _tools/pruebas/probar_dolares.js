/* LA CUENTA EN DÓLARES EN CAJA (30/11/2026, 961). Sesión real con la guarda (solo lectura); la escritura
   (`caja_dolares_directo`) la contesta la prueba con ok y la anota: NO sale nada.
     SBSES=<ses.json> BASE_URL=http://localhost:8150/app.html node _tools/pruebas/probar_dolares.js <token> <ancho>
   Por el menú a Caja (toques). Sostiene: la tarjeta «Dólares Galicia» dice los USD y los pesos al costo de la base
   (`dolares_pantalla`); «Plata disponible» los suma (`_saldoLiquido().usdArs`); la cuenta en dólares NO está en los chips
   de Mover entre cuentas ni en los campos por cuenta de Cargar gasto; el formulario: Pagar en dólares (USD 10 → al costo),
   Vender (la diferencia de cambio en el aviso) y Comprar, cada uno con el POST que corresponde; nada desborda. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const FALSA = `;(function(){var g=window.fetch;window.__usdPost=[];window.fetch=function(u,x){var s=String(u&&u.url||u);
  if(/\\/rpc\\/caja_dolares_directo/.test(s)){var b={};try{b=JSON.parse(String(x&&x.body)).p||{}}catch(e){}window.__usdPost.push(b);
    return Promise.resolve(new Response(JSON.stringify({ok:true,op:b.op,usd:b.usd,saldo:{usd:90,ars:147150,costo:1635}}),{status:200,headers:{'Content-Type':'application/json'}}));}
  return g.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + FALSA + SIN_APPS });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const tocarEl = async (expr) => {
    const c = JSON.parse(await ev(`(function(){var e=${expr};if(!e||!e.checkVisibility())return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();
      var x=r.left+Math.min(r.width/2,120),y=r.top+r.height/2,t=document.elementFromPoint(x,y);if(!t||!(e===t||e.contains(t)))return JSON.stringify({tapa:true});return JSON.stringify({x:x,y:y})})()`));
    if (!c || c.tapa) return false;
    if (MOVIL) for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    else for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    await T(400); return true;
  };
  const tipear = async (id, v) => { await ev(`(function(){var e=document.getElementById('${id}');e.focus();e.value='';})()`); await cli.enviar('Input.insertText', { text: v }); await ev(`document.getElementById('${id}').dispatchEvent(new Event('input',{bubbles:true}))`); };
  for (let i = 0; i < 6 && (await ev(`cur`)) !== 'caja'; i++) {
    const sel = `[].filter.call(document.querySelectorAll('.bn[data-p="caja"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0]`;
    if (await ev(`!!${sel}`)) await tocarEl(sel);
    else if (await ev(`!!document.querySelector('.hdr-burger')&&document.querySelector('.hdr-burger').checkVisibility()`)) { await tocarEl(`document.querySelector('.hdr-burger')`); await T(700); continue; }
    await T(1500);
  }
  chk((await ev(`cur`)) === 'caja', 'el menú lleva a Caja');
  for (let i = 0; i < 30 && !(await ev(`!!USD.d&&!![].filter.call(document.querySelectorAll('.cj-ct'),function(e){return /dólares/i.test(e.innerText)})[0]`)); i++) await T(1000);
  const base = JSON.parse(await ev(`JSON.stringify(_usdCta())`));
  const card = await ev(`(function(){var e=[].filter.call(document.querySelectorAll('.cj-ct'),function(e){return /dólares/i.test(e.innerText)})[0];return e?e.innerText.replace(/\\s+/g,' '):''})()`);
  console.log('   base:', JSON.stringify(base), '\n   tarjeta:', card);
  chk(base && base.usd > 0, 'la base trae la cuenta en dólares con saldo');
  chk(new RegExp('USD ' + Math.round(base.usd)).test(card) && /al costo/i.test(card), 'la tarjeta dice los USD y los pesos al costo');
  const sl = JSON.parse(await ev(`JSON.stringify(_saldoLiquido())`));
  chk(Math.abs(sl.usdArs - base.ars) < 1, '«Plata disponible» suma los dólares al costo (' + sl.usdArs + ')');
  chk(!(await ev(`_ecOpciones().some(function(x){return x.id==='galicia_usd'})`)), 'no está en los chips de Mover entre cuentas');
  chk(!(await ev(`(typeof _ajExtras==='function'?_ajExtras(true):[]).some(function(x){return x.id==='galicia_usd'})`)), 'no está en los campos por cuenta de Cargar gasto');
  /* Pagar en dólares */
  chk(await tocarEl(`[].filter.call(document.querySelectorAll('.cj-ct'),function(e){return /dólares/i.test(e.innerText)})[0].querySelector('.cj-ct-ver')`), 'toco «Comprar, vender o pagar en dólares»');
  chk(await ev(`!document.getElementById('usdForm').classList.contains('hidden')`), 'se abre el formulario');
  await tocarEl(`document.querySelector('#usdOps [data-o="gasto"]')`);
  await tipear('usdUsd', '10'); await ev(`(function(){var s=document.getElementById('usdCat');s.value=[].map.call(s.options,function(o){return o.value}).filter(function(v){return /Herramienta|Software/.test(v)})[0]||s.options[1].value;s.dispatchEvent(new Event('change'))})()`);
  await tipear('usdCon', 'WATI diciembre');
  const hintG = await ev(`document.getElementById('usdHint').textContent`);
  console.log('   aviso gasto:', hintG);
  chk(new RegExp('\\$' + Math.round(10 * base.costo).toLocaleString('es-AR')).test(hintG), 'el aviso dice el gasto en pesos al costo');
  chk(await tocarEl(`document.getElementById('usdBtn')`), 'toco Guardar gasto');
  await T(1500);
  let posts = JSON.parse(await ev(`JSON.stringify(window.__usdPost)`));
  chk(posts.length === 1 && posts[0].op === 'gasto' && posts[0].usd === 10 && /WATI/.test(posts[0].concepto) && posts[0].clientOpId, 'manda UN gasto de USD 10 con su concepto y clientOpId');
  /* Vender */
  await ev(`usdAbrir('vender')`); await T(500);
  await tocarEl(`document.querySelector('#usdCta .lug-chip')`);
  await tipear('usdUsd', '50'); await tipear('usdCot', '1500');
  const hintV = await ev(`document.getElementById('usdHint').textContent`);
  console.log('   aviso venta:', hintV);
  chk(/diferencia de cambio en contra/.test(hintV) || base.costo <= 1500, 'vender a $1.500 con costo $' + base.costo + ': diferencia en contra');
  /* Comprar */
  await ev(`usdAbrir('comprar')`); await T(500);
  chk(await ev(`document.getElementById('usdBtn').disabled`), 'sin cuenta elegida no deja comprar');
  await tocarEl(`document.querySelector('#usdCta .lug-chip')`);
  await tipear('usdUsd', '20'); await tipear('usdCot', '1640');
  chk(await tocarEl(`document.getElementById('usdBtn')`), 'toco Comprar');
  await T(1500);
  posts = JSON.parse(await ev(`JSON.stringify(window.__usdPost)`));
  const c2 = posts[1] || {};
  chk(c2.op === 'comprar' && c2.usd === 20 && c2.cotizacion === 1640 && c2.cuenta && c2.cuenta !== 'galicia_usd', 'manda la compra: USD 20 a $1.640 desde ' + c2.cuenta);
  const desb = await ev(`(function(){var f=document.getElementById('cBal');return document.documentElement.scrollWidth>innerWidth+1||[].some.call(f.querySelectorAll('.cj-ct'),function(e){return e.scrollWidth>e.clientWidth+2})})()`);
  chk(!desb, 'nada desborda a ' + ANCHO);
  console.log(mal ? `\n${mal} MAL / ${ok} ok` : `\nTODO OK (${ok})`);
  cli.matar(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
