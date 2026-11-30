/* LAS FOTOS DEL EQUIPO NO SE PIDEN CON UNA URL VENCIDA (30/11/2026). En Liquidaciones salían 12 errores 400 de
   storage/v1/object/sign/equipo/*.jpg: con la copia `mc_eqfoto_` vencida, `_eqFotoUrl` firmaba de nuevo pero mientras tanto
   devolvía la URL vieja, y el navegador la pedía con el token vencido.
     SBSES=<ses.json> BASE_URL=http://localhost:8150/app.html node _tools/pruebas/probar_fotos_vencidas.js <token> <ancho>
   Sesión real con la guarda (solo lectura; firmar una foto es leer). Siembra en `mc_eqfoto_<foto>` una URL con token
   inválido y vencida hace 1 s para cada foto del equipo, entra a Liquidaciones por el menú (toques) y sostiene:
   ningún pedido a la URL sembrada, ningún 400 de storage, y cada avatar con foto termina con una URL firmada que baja (200).
   Vuelta atrás: APP=app_viejo_tmp.html en el BASE_URL (sacado con `git show HEAD~1:app.html`) tiene que dar 400. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co';
/* Las fotos que tiene el equipo hoy (equipo_persona.foto_url): si cambian, la prueba igual siembra las que encuentre. */
const FOTOS = (process.env.FOTOS || 'carpi-1795013863740.jpg,alfonso-1795012729843.jpg,fede-1795013405783.jpg,federico-villanueva-1795014429701.jpg,fini-1795009493538.jpg,joaquin-1795014215951.jpg,lou-1795014644093.jpg,luqui-1795013689046.jpg,marcos-1795010683923.jpg,rufo-1795013225984.jpg,santos-1795010240395.jpg,tadeo-1795005985047.jpg').split(',');
const SEMBRAR = `;try{${JSON.stringify(FOTOS)}.forEach(function(f){localStorage.setItem('mc_eqfoto_'+f,JSON.stringify({u:'${SB}/storage/v1/object/sign/equipo/'+f+'?token=VENCIDO',exp:Date.now()-1000}));});}catch(e){}`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  const pedidos = [];
  /* Se cuenta lo que SALE (requestWillBeSent) y lo que falla: el 400 de storage es JSON y Chrome lo corta por ORB
     (net::ERR_BLOCKED_BY_ORB), así que nunca llega un responseReceived. Escuchando solo las respuestas, el código viejo
     daba verde con 10 pedidos vencidos adentro. */
  const ids = {};
  cli.escuchar((m, p) => {
    if (m === 'Network.requestWillBeSent' && /\/storage\/v1\/object\/sign\/equipo\//.test(p.request.url) && p.request.method === 'GET') { ids[p.requestId] = p.request.url; pedidos.push({ u: p.request.url, s: 0 }); }
    if (m === 'Network.responseReceived' && ids[p.requestId]) pedidos.push({ u: ids[p.requestId], s: p.response.status, resp: true });
    if (m === 'Network.loadingFailed' && ids[p.requestId]) pedidos.push({ u: ids[p.requestId], s: 999, err: p.errorText });
  });
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable'); await cli.enviar('Network.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS + SEMBRAR });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const tocarEl = async (expr) => {
    const c = JSON.parse(await ev(`(function(){var e=${expr};if(!e||!e.checkVisibility())return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();return JSON.stringify({x:r.left+Math.min(r.width/2,140),y:r.top+r.height/2})})()`));
    if (!c) return false;
    if (MOVIL) for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    else for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    return true;
  };
  for (let i = 0; i < 6 && (await ev(`cur`)) !== 'equipo'; i++) {
    const sel = `[].filter.call(document.querySelectorAll('.bn[data-p="equipo"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0]`;
    if (await ev(`!!${sel}`)) await tocarEl(sel);
    else if (await ev(`!!document.querySelector('.hdr-burger')&&document.querySelector('.hdr-burger').checkVisibility()`)) { await tocarEl(`document.querySelector('.hdr-burger')`); await T(700); continue; }
    await T(1500);
  }
  chk((await ev(`cur`)) === 'equipo', 'el menú lleva a Liquidaciones');
  for (let i = 0; i < 40 && !(await ev(`document.querySelectorAll('.eq-av[data-foto]:not([data-foto=""])').length>0`)); i++) await T(1000);
  await T(8000);
  /* EL CASO REAL: Liquidaciones abierta más de una hora y se repinta. Con la pantalla A LA VISTA (un fondo de un elemento
     oculto no se baja: sembrando antes de entrar, el código viejo también daba verde). Cada copia —la de memoria y la
     guardada— pasa a vencida con un token inválido, y se repinta. */
  const n = await ev(`(function(){var k=0;Object.keys(EQ.fotos).forEach(function(f){var o={u:'${SB}/storage/v1/object/sign/equipo/'+f+'?token=VENCIDO',exp:Date.now()-1000};EQ.fotos[f]=o;try{localStorage.setItem('mc_eqfoto_'+f,JSON.stringify(o))}catch(e){}k++});eqPintar();return k})()`);
  chk(n >= 5, 'vencí ' + n + ' fotos con la pantalla a la vista y repinté');
  await T(15000);   /* que lleguen las firmas nuevas y, en el código viejo, los pedidos con la URL vencida */
  const avs = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('.eq-av[data-foto]:not([data-foto=""])'),function(e){return {f:e.getAttribute('data-foto'),bg:e.style.backgroundImage}}))`));
  console.log('   avatares con foto:', avs.length, '· pedidos a storage:', pedidos.filter((p) => !p.s).length);
  chk(avs.length >= 5, 'hay avatares con foto para mirar (' + avs.length + ')');
  const vencidos = pedidos.filter((p) => /token=VENCIDO/.test(p.u)), malos = pedidos.filter((p) => p.s >= 400);
  chk(vencidos.length === 0, 'ningún pedido con la URL vencida sembrada (' + vencidos.length + ')');
  chk(malos.length === 0, 'ningún 400 de storage (' + malos.length + (malos[0] ? ': ' + (malos[0].err || malos[0].s) + ' ' + malos[0].u.slice(-60) : '') + ')');
  const conBg = avs.filter((a) => /token=/.test(a.bg) && !/VENCIDO/.test(a.bg));
  chk(conBg.length === avs.length, 'cada avatar terminó con una URL firmada nueva (' + conBg.length + '/' + avs.length + ')');
  const bajan = JSON.parse(await ev(`Promise.all([].map.call(document.querySelectorAll('.eq-av[data-foto]:not([data-foto=""])'),function(e){var m=/url\\(["']?([^"')]+)/.exec(e.style.backgroundImage);return m?window.__fetchReal?window.__fetchReal(m[1]).then(function(r){return r.status}):fetch(m[1]).then(function(r){return r.status}):Promise.resolve(0)})).then(function(a){return JSON.stringify(a)})`));
  chk(bajan.length && bajan.every((s) => s === 200), 'cada foto baja (200): ' + bajan.join(','));
  console.log(mal ? `\n${mal} MAL / ${ok} ok` : `\nTODO OK (${ok})`);
  cli.matar(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
