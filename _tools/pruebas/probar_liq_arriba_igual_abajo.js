/* EL NÚMERO DE ARRIBA ES EL DE ABAJO (30/11/2026). Ficha de Lourdes: arriba «A pagar hoy $195.110» y abajo «Le debés
   $195.110 + su propina del efectivo de Jaime $6.000 · si lo compensás, le pagás $101.110».
     SBSES=<ses.json> BASE_URL=http://localhost:8150/app.html node _tools/pruebas/probar_liq_arriba_igual_abajo.js <token> <ancho>
   Sesión real con la guarda (solo lectura). Lou ya se pagó (18:20), así que el caso se arma sobre los datos reales de
   equipo_pantalla: a Lou se le pone hoy $195.110 y $100.000 sin rendir del #2593 con $6.000 de propina. Por el menú
   (toques) a Liquidaciones y a su ficha. Sostiene: la fila, el total de arriba y la ficha dicen $201.110; la ficha dice
   «si compensás, le pagás $101.110», igual que el pie de las dos puntas; «Pagar los $X» sigue siendo $195.110. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
process.env.PREP_SESION = process.env.PREP_SESION || '{usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",dueno:true,ts:Date.now()}';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const num = (s) => Number(String(s || '').replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS });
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
  for (let i = 0; i < 40 && !(await ev(`!!(EQ.d&&EQ.d.personas&&!EQ.vuelo)`)); i++) await T(1000);
  /* El caso de las 18:15 sobre los datos reales de ahora. */
  const armado = await ev(`(function(){
    return _baseRpc('equipo_pantalla',{p:{}}).then(function(d){
      var lou=(d.personas||[]).filter(function(p){return /^Lourdes/.test(p.persona)})[0]; if(!lou)return 'sin Lou';
      var antes=(d.personas||[]).reduce(function(s,p){return s+(Number(p.hoy)||0)},0);
      d.aPagarHoy=Math.round((Number(d.aPagarHoy)||0)-(Number(lou.hoy)||0)+195110); lou.hoy=195110; lou.sinRendir=100000;
      lou.sinRendirPeds=[{n:'2593',c:'Jaime Thomas',m:100000,prop:6000,dia:'27/11'}];
      window.__base=Number(d.aPagarHoy)||0;
      EQ.d=_eqCierreHoy(d); EQ.t=Date.now(); EQ.viejo=false; eqPintar(); return 'ok';
    });
  })()`);
  chk(armado === 'ok', 'armé el caso sobre los datos reales (' + armado + ')');
  await T(800);
  const fila = await ev(`(function(){var r=document.querySelector('.eq-row[data-p^="Lourdes"]');return r?r.innerText.replace(/\\s+/g,' '):''})()`);
  console.log('   fila:', fila);
  chk(/201\.110/.test(fila), 'la fila de Lou dice $201.110');
  const top = await ev(`(document.querySelector('.eq-res-m')||{}).innerText||''`), base = await ev(`window.__base`);
  console.log('   total arriba:', top, '· sin la propina:', base);
  chk(Math.abs(num(top) - (base + 6000)) < 1, 'el total de arriba suma los $6.000 de la propina');
  chk(await tocarEl(`document.querySelector('.eq-row[data-p^="Lourdes"]')`), 'toco la fila de Lou');
  await T(1500);
  const kpi = await ev(`(document.querySelector('.eqf-kpi.due')||{}).innerText||''`);
  console.log('   ficha arriba:', kpi.replace(/\s+/g, ' '));
  chk(/201\.110/.test(kpi), 'la ficha dice A pagar hoy $201.110');
  chk(/si compensás, le pagás \$101\.110/.test(kpi), 'la ficha dice «si compensás, le pagás $101.110»');
  /* El pie de las dos puntas está en la misma ficha, antes de tocar pagar (`!EQ.pago`). */
  const pie = await ev(`(function(){var e=document.querySelector('.eqf-puntas');return e?e.innerText.replace(/\\s+/g,' '):'sin pie'})()`);
  console.log('   pie:', pie);
  chk(/le pagás \$101\.110/.test(pie), 'el pie dice lo mismo: le pagás $101.110');
  chk(/Le debés \(liquidación\) \$195\.110/.test(pie), '«Le debés (liquidación)» sigue en $195.110 (Pagar sin compensar no lleva la propina)');
  const errs = await ev(`JSON.stringify((window.__errores||window.__errs||[]).slice(0,3))`).catch(() => '[]');
  console.log('   errores:', errs);
  console.log(mal ? `\n${mal} MAL / ${ok} ok` : `\nTODO OK (${ok})`);
  cli.matar(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
