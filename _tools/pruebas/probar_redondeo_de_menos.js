/* EL REDONDEO DE MENOS CON PROVEEDORES (30/11/2026, 957). Bernardo Pisano, semana 47: se debían $124.100 y se pagaron
   $124.000 («se cerró con esos 124.000», Tadeo). Sesión real con la guarda de solo lectura: el POST queda en
   window.__bloqueados y se lee de ahí (nada se escribe).
     SBSES=<ses.json> PREP_SESION='{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}'
       BASE_URL=... node _tools/pruebas/probar_redondeo_de_menos.js <token> <ancho> [proveedor] [semana]
   Toques reales por el menú: Pagos › la tarjeta del proveedor › la semana tiene «Se cerró así: los $100 son redondeo»;
   tocarlo pregunta (se acepta) y manda provRedondeo con monto −100 para esa semana. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PROV_A, SEM_A] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const PROV = PROV_A || 'Bernardo', SEM = SEM_A || '47';
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}" });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  let dialogo = '';
  cli.escuchar((m, p) => { if (m === 'Page.javascriptDialogOpening') { dialogo = p.message; cli.enviar('Page.handleJavaScriptDialog', { accept: true }); } });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const tocarEl = async (expr, nom) => {
    const c = JSON.parse(await ev(`(function(){var e=${expr};if(!e||!e.checkVisibility())return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();
      var x=r.left+Math.min(r.width/2,140),y=r.top+r.height/2,t=document.elementFromPoint(x,y);return JSON.stringify({x:x,y:y,tapa:!t||!(e===t||e.contains(t))})})()`));
    if (!c) { chk(false, 'se ve ' + nom); return false; }
    if (c.tapa) { chk(false, nom + ' está tapado'); return false; }
    if (MOVIL) for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    else for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    if (!MOVIL) await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ANCHO - 100, y: 500 });
    return true;
  };
  for (let i = 0; i < 5 && (await ev(`cur`)) !== 'pagos'; i++) {
    const vis = `[].filter.call(document.querySelectorAll('.bn[data-p="pagos"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0]`;
    if (await ev(`!!${vis}`)) await tocarEl(vis, 'el menú Pagos');
    else await tocarEl(`document.querySelector('.hdr-burger')`, 'la hamburguesa');
    await T(1500);
  }
  chk(await ev(`cur`) === 'pagos', 'el menú lleva a Pagos');
  /* El botón vive en la tarjeta del proveedor; si está plegada, se abre tocando su nombre. */
  const BTN = `[].filter.call(document.querySelectorAll('.btn-redondeo[data-monto^="-"]'),function(b){return new RegExp(${JSON.stringify(PROV)},'i').test(b.getAttribute('data-prov'))&&b.getAttribute('data-sem')===${JSON.stringify(SEM)}})[0]`;
  /* La tarjeta viene plegada («$100 · Pagar $100 · Ver la semana»): como la mano, tocar «Ver la semana» del proveedor. */
  const VER = `(function(){var c=[].filter.call(document.querySelectorAll('.deuda-card'),function(x){var n=x.querySelector('.deuda-prov');return n&&new RegExp(${JSON.stringify(PROV)},'i').test(n.textContent)})[0];if(!c)return null;return [].filter.call(c.querySelectorAll('summary'),function(b){return /Ver la(s)? semana/.test(b.textContent)&&b.checkVisibility()})[0]||null})()`;
  for (let i = 0; i < 30 && !(await ev(`!!${VER}`)); i++) await T(1000);
  await tocarEl(VER, '«Ver la semana» de ' + PROV); await T(1500);
  let hay = false;
  for (let i = 0; i < 15 && !hay; i++) { hay = await ev(`!!${BTN}`); if (!hay) await T(1000); }
  chk(hay, 'el botón existe para ' + PROV + ' semana ' + SEM);
  if (hay && !(await ev(`${BTN}.checkVisibility()`))) {
    /* abrir lo que lo envuelve (la tarjeta del proveedor / la semana) */
    await ev(`(function(){var b=${BTN};var d=b.closest('details');while(d){d.open=true;d=d.parentNode.closest('details')}})()`);
    await T(400);
  }
  const txt = hay ? await ev(`${BTN}.textContent`) : '';
  chk(/Se cerró así: los \$100 son redondeo/.test(txt), 'dice: «' + txt + '»');
  await ev(`window.__bloqueados=[]`);
  if (hay) await tocarEl(BTN, 'el botón'); await T(2500);
  chk(new RegExp('que faltan de la semana '+SEM).test(dialogo), 'pregunta antes: «' + dialogo.split('\n')[0] + '»');
  const bl = JSON.parse(await ev(`JSON.stringify(window.__bloqueados||[])`));
  console.log('   cortados:', JSON.stringify(bl).slice(0, 400));
  chk(bl.some((x) => /provRedondeo|prov_redondeo/.test(x) && /-100/.test(x)), 'manda provRedondeo con −100 (cortado por la guarda)');
  console.log('\n' + ok + ' ok · ' + mal + ' MAL (' + ANCHO + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
