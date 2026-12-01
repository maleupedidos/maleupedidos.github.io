/* EL AVISO «TE LIQUIDÓ» DE INICIO DICE LA RENDICIÓN ENTERA Y LA CUENTA REAL (30/11/2026, 963). La compensación de Lou
   dejaba «RED · LOURDES THOMAS · Te liquidó $6.000 · MP $6.000» (solo la propina, y «MP» con la plata en Galicia).
     SBSES=<ses.json> BASE_URL=http://localhost:<p>/app.html node _tools/pruebas/probar_aviso_rendicion.js <token> <ancho> [vendedor] [texto]
   Sesión real de la base en solo lectura, entrando por el menú. Vale mientras la liquidación tenga menos de 48 h (el aviso
   es de las últimas 48 h): después de eso, pasale otro vendedor y otro texto. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, VEND_S, TXT_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const VEND = VEND_S || 'LOURDES THOMAS';
const TXT = TXT_S || 'Lourdes rindió $100.000 efectivo de Jaime #2593, compensado con su quincena · Galicia';
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const LIMPIO = ";try{localStorage.removeItem('maleu_apps_prueba');localStorage.removeItem('maleu_red_liq_verif')}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + LIMPIO });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  chk((await ev(`cur`)) === 'inicio', 'arranca en Inicio');
  const CARD = `[].filter.call(document.querySelectorAll('[id^="liqCard_"]'),function(c){return c.checkVisibility()&&c.innerText.toUpperCase().indexOf(${JSON.stringify('RED · ' + VEND)})>=0})[0]`;
  for (let i = 0; i < 40 && !(await ev(`!!(${CARD})`)); i++) await T(1000);
  const txt = (await ev(`(function(){var c=${CARD};return c?c.innerText:''})()`)).replace(/\s+/g, ' ');
  console.log('   aviso:', txt);
  const sinPar = txt.replace(/[()]/g, '');
  chk(sinPar.indexOf(TXT) >= 0, 'dice «' + TXT + '»');
  chk(!/Te liquidó \$6\.000/.test(txt) && !/MP \$6\.000/.test(txt), 'ya no dice «Te liquidó $6.000 · MP $6.000»');
  const desb = await ev(`(function(){var c=${CARD};return document.documentElement.scrollWidth>innerWidth+1||(c&&c.scrollWidth>c.clientWidth+2)})()`);
  chk(!desb, 'nada desborda a ' + ANCHO);
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO}px)`);
  cli.matar && cli.matar(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
