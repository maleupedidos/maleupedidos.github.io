/* UNA SOLA PANTALLA DE GASTOS (30/11/2026). Tadeo: «hay una tab de Gastos y una tab Resultados › Gastos».
   Sesión real con la guarda de solo lectura: no escribe nada (un «Se repite» tocado queda en window.__bloqueados).
     SBSES=<ses.json> BASE_URL=http://localhost:8187/app.html node _tools/pruebas/probar_gastos_una_pantalla.js <token> <ancho>
   Todo con toques reales (mouse de CDP en el centro del elemento, o touch a 390), nunca con .click() ni go():
     1. El menú «Gastos» abre POR CUENTA: el total del mes, Fijos / Variables / Extraordinarios, las cuentas y las
        provisiones (lo que era Resultados › GASTOS).
     2. Tocar una cuenta la abre, y el mes se mueve con su propio control.
     3. MOVIMIENTOS es la tab vieja: período, filtros, totales y la lista.
     4. «Cargar gasto» lleva a Caja con el formulario de gasto abierto.
     5. Resultados ya no tiene GASTOS: tiene «Ver los gastos», que lleva a POR CUENTA. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const MOVIL = ANCHO < 700;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS + CAJON });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  /* El centro visible del elemento, después de traerlo a la pantalla. null si no está o no se ve. */
  const centro = async (sel) => JSON.parse(await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e||!e.checkVisibility())return 'null';
    e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();var x=r.left+r.width/2,y=r.top+r.height/2;
    var top=document.elementFromPoint(x,y);return JSON.stringify({x:x,y:y,tapa:!top||!(e===top||e.contains(top))});})()`));
  const tocar = async (sel, nom) => {
    const c = await centro(sel);
    if (!c) { chk(false, 'se ve ' + nom); return false; }
    if (c.tapa) { chk(false, nom + ' está tapado por otra cosa'); return false; }
    if (MOVIL) {
      for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    } else {
      for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    }
    return true;
  };
  const enTab = () => ev(`(document.querySelector('.pg.on')||{}).id||''`);
  /* El menú: en el celular es la barra de abajo o el «más»; en la compu el cajón. Se toca el ítem que se vea. */
  const irA = async (p, nom) => {
    for (let i = 0; i < 4; i++) {
      const vis = await ev(`(function(){var e=[].filter.call(document.querySelectorAll('.bn[data-p="${p}"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0];if(e){e.setAttribute('data-prueba','1');return 'si'}return 'no'})()`);
      if (vis === 'si') { await tocar('.bn[data-p="' + p + '"][data-prueba]', 'el menú ' + nom); }
      else {
        /* En el celular el cajón se abre con la hamburguesa del encabezado. */
        if (await ev(`!!document.querySelector('.hdr-burger')&&document.querySelector('.hdr-burger').checkVisibility()`)) { await tocar('.hdr-burger', 'la hamburguesa'); await T(700); continue; }
      }
      await T(1500);
      if (await enTab() === 'p-' + p) return true;
    }
    return (await enTab()) === 'p-' + p;
  };

  // ── 1. El menú Gastos abre POR CUENTA ──
  await ev(`try{localStorage.removeItem('maleu_gas_v')}catch(e){};GASV='cta'`);
  chk(await irA('egresos', 'Gastos'), 'el menú «Gastos» abre la tab Gastos');
  let hero = '';
  for (let i = 0; i < 30; i++) { hero = await ev(`(function(){var h=document.querySelector('#gasBody .res-hero-v');return h&&h.checkVisibility()?h.textContent:''})()`); if (hero) break; await T(1000); }
  chk(!!hero, 'POR CUENTA muestra el total del mes: ' + hero);
  const ks = await ev(`[].map.call(document.querySelectorAll('#gasBody .res-k-l'),function(x){return x.textContent}).join('|')`);
  chk(ks === 'Fijos|Variables|Extraordinarios', 'Fijos, Variables y Extraordinarios: ' + ks);
  const nCtas = Number(await ev(`document.querySelectorAll('#gasBody .gas-cta').length`));
  chk(nCtas > 0, nCtas + ' cuentas en la tabla');
  chk(await ev(`!!document.querySelector('#gasBody #resProv')&&document.querySelector('#gasBody #resProv').checkVisibility()`), 'las provisiones están al pie');
  chk(await ev(`document.getElementById('egrMov').hidden`), 'MOVIMIENTOS está escondida');
  const segs = await ev(`[].map.call(document.querySelectorAll('#gasBody .gas-seg button'),function(x){return x.textContent}).join('|')`);
  chk(segs === 'Todos|Tadeo|Lucas|Maleu', 'el filtro de quién: ' + segs);

  // ── 2. Abrir una cuenta y mover el mes ──
  await ev(`(function(){var e=document.querySelector('#gasBody .gas-cta[role=button]');if(e)e.setAttribute('data-prueba-cta','1')})()`);
  const nom = await ev(`(document.querySelector('[data-prueba-cta] .res-n')||{}).textContent||''`);
  await tocar('[data-prueba-cta]', 'la primera cuenta'); await T(500);
  const abierta = await ev(`document.querySelectorAll('#gasBody .gas-its .gas-it').length`);
  chk(Number(abierta) > 0, 'tocar «' + nom.trim() + '» muestra sus ' + abierta + ' gastos');
  const mes0 = await ev(`(document.querySelector('#gasNav')||{}).textContent||''`);
  await tocar('#gasNav button[aria-label*="nterior"]', 'mes anterior'); await T(1500);
  const mes1 = await ev(`(document.querySelector('#gasNav')||{}).textContent||''`);
  chk(mes1 && mes1 !== mes0, 'el mes se mueve: «' + mes0.trim() + '» → «' + mes1.trim() + '»');
  let hero2 = '';
  for (let i = 0; i < 20; i++) { hero2 = await ev(`(function(){var h=document.querySelector('#gasBody .res-hero-l');return h?h.textContent:''})()`); if (/Gastos de/.test(hero2) && !/al \d/.test(hero2)) break; await T(1000); }
  chk(/Gastos de/.test(hero2), 'el mes anterior se arma: ' + hero2);
  await tocar('#gasNav button[aria-label*="iguiente"]', 'mes siguiente'); await T(800);

  // ── 3. MOVIMIENTOS ──
  await tocar('#p-egresos .gas-cab .v-tab[data-gv="mov"]', 'MOVIMIENTOS'); await T(1500);
  chk(await ev(`document.getElementById('gasCta').hidden&&!document.getElementById('egrMov').hidden`), 'MOVIMIENTOS reemplaza a POR CUENTA');
  let lista = 0;
  for (let i = 0; i < 25; i++) { lista = Number(await ev(`document.querySelectorAll('#egrList .gl, #egrList > div').length`)); if (lista) break; await T(1000); }
  chk(lista > 0, 'la lista de movimientos tiene ' + lista + ' renglones');
  chk(await ev(`!!document.querySelector('#egrPeriodo')&&document.querySelector('#egrPeriodo').checkVisibility()`), 'el período está a la vista');
  chk(await ev(`!!document.querySelector('#egrKpi .card.acc')`), 'el total, efectivo y transferencias');
  chk(await ev(`!!document.querySelector('#egrFilterWrap')`), 'los filtros (categoría o proveedor, y buscar)');
  const onMov = await ev(`(document.querySelector('#p-egresos .gas-cab .v-tab.on')||{}).dataset.gv`);
  chk(onMov === 'mov', 'la pestaña marcada es MOVIMIENTOS');
  await tocar('#p-egresos .gas-cab .v-tab[data-gv="cta"]', 'POR CUENTA'); await T(800);
  chk(await ev(`!document.getElementById('gasCta').hidden&&document.getElementById('egrMov').hidden`), 'se vuelve a POR CUENTA');

  // ── 4. Cargar gasto ──
  await tocar('#p-egresos .gas-cargar', '«Cargar gasto»'); await T(1500);
  chk(await enTab() === 'p-caja', '«Cargar gasto» lleva a Caja');
  chk(await ev(`!document.getElementById('formGasto').classList.contains('hidden')&&document.getElementById('formGasto').checkVisibility()`), 'con el formulario de gasto abierto');

  // ── 5. Resultados ──
  chk(await irA('resultados', 'Resultados'), 'el menú «Resultados» abre Resultados');
  await T(800);
  const vt = await ev(`[].map.call(document.querySelectorAll('#p-resultados .v-tabs > *'),function(x){return x.textContent.trim()}).join('|')`);
  chk(!/GASTOS/.test(vt) && /Ver los gastos/.test(vt), 'Resultados: ' + vt);
  await tocar('#p-resultados .res-ir-gas', '«Ver los gastos»'); await T(1500);
  chk(await enTab() === 'p-egresos', '«Ver los gastos» lleva a Gastos');
  chk(await ev(`!document.getElementById('gasCta').hidden`), 'en POR CUENTA');
  const bl = JSON.parse(await ev(`JSON.stringify(window.__bloqueados||[])`));
  chk(!bl.some((x) => /directo/.test(x)), 'no se escribió nada (' + bl.length + ' cortados)');
  const err = await ev(`JSON.stringify((window.__errores||window.__errs||[]).slice(0,3))`).catch(() => '[]');
  console.log('errores de la página:', err);
  console.log('\n' + ok + ' ok · ' + mal + ' MAL (ancho ' + ANCHO + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
