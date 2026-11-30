/* LO QUE SOBRA AL TRAER LA PLATA DE UN LUGAR DE GUARDADO (30/11/2026, 955). Tadeo, 14:52: en la Casa de Lucas había
   $82.100 y no $81.500: «es propina, le corresponde a Rufino al cierre del sueldo de la quincena».
     SBSES=<ses.json> BASE_URL=http://localhost:8193/app.html node _tools/pruebas/probar_traer_con_propina.js <token> <ancho> [persona]
   Sesión real con la guarda de solo lectura, y las tres escrituras (caja_mover_directo, caja_ingreso_directo,
   pago_persona_directo) contestadas «ok» por la prueba y anotadas: NO sale nada a la base.
   Sostiene, a toques: «Traje la plata» → monto = lo que hay + 600 → el botón pide «¿Qué son los $600 de más?» →
   «Propina de alguien» → pide «¿De quién?» → la persona → Mover. Y que manda: el movimiento por lo que había (no por lo
   contado), un ingreso «Propinas recibidas» de 600 en la caja fuerte, y `pago_persona` «Propinas …» 600 a esa persona.
   Después, «Sobrante de caja»: el ingreso va como «Ajuste de caja» y no se anota a nadie. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PERSONA] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), QUIEN = PERSONA || 'Rufino';
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
/* Las tres escrituras de este flujo contestan ok (y se anotan) ANTES de la guarda, que corta todo lo demás. */
const FALSAS = `;(function(){var g=window.fetch;window.__falsas=[];window.fetch=function(u,x){var s=String(u&&u.url||u),r=/\\/rest\\/v1\\/rpc\\/(caja_mover_directo|caja_ingreso_directo|pago_persona_directo)$/.exec(s);
  if(r){var b={};try{b=JSON.parse((x&&x.body)||'{}')}catch(e){}window.__falsas.push({rpc:r[1],p:b.p||b});
    var d=r[1]==='pago_persona_directo'?{ok:true,id:1}:{ok:true,directo:true,aceptada:true,desde:(b.p||{}).desde,hacia:(b.p||{}).hacia,monto:(b.p||{}).monto};
    return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));}
  return g.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + FALSAS + SIN_APPS + CAJON });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO < 700 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(12000);
  for (let i = 0; i < 6; i++) {
    await evaluar(cli, `try{go('caja')}catch(e){}`); await T(i ? 3000 : 7000);
    if ((await evaluar(cli, `(document.querySelector('.pg.on')||{}).id||''`).catch(() => '')) === 'p-caja') break;
  }
  let G = [];
  for (let i = 0; i < 40; i++) {
    G = JSON.parse(await evaluar(cli, `JSON.stringify((typeof _lugGuardados==='function'?_lugGuardados():[]).map(function(x){return {k:x.clave,n:x.nombre,s:Number(x.saldo)||0}}))`));
    if (G.length) break; await T(1000);
  }
  const g = G.filter((x) => x.s > 0.5)[0];
  chk(!!g, 'hay un lugar con plata (' + (g ? g.n + ' $' + g.s : 'ninguno') + ')');
  if (!g) process.exit(1);
  const tocar = (sel) => evaluar(cli, `(function(){var e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.scrollIntoView({block:'center'});e.click();return true})()`);
  const tipear = (v) => evaluar(cli, `(function(){var i=document.getElementById('lugMvMonto');i.focus();i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  const boton = async () => evaluar(cli, `document.getElementById('lugMvBtn').disabled+'|'+document.getElementById('lugMvBtn').textContent`);
  const contado = Math.round(g.s) + 600;

  /* Un caso por corrida (CASO=propina|sobrante): el «ok» de mentira del movimiento deja el lugar en $0 en pantalla. */
  for (const caso of [process.env.CASO || 'propina']) {
    console.log('— ' + caso);
    await evaluar(cli, `window.__falsas=[];try{cerrarMoverLug()}catch(e){}`);
    chk(await tocar('#cBal [data-a="traer:' + g.k + '"]'), 'toque: «Traje la plata a la caja fuerte»'); await T(700);
    chk(!(await evaluar(cli, `!document.getElementById('lugMvSobra').classList.contains('hidden')`)), 'con lo que hay, no pregunta nada');
    await tipear(String(contado)); await T(300);
    const sob = await evaluar(cli, `(function(){var b=document.getElementById('lugMvSobra');return b.classList.contains('hidden')?'':b.innerText.replace(/\\s+/g,' ').trim()})()`);
    console.log('   cartel:', sob.slice(0, 160));
    chk(/600 más/.test(sob), 'dice que contaste $600 más');
    chk((await boton()) === 'true|¿Qué son los $600 de más?', 'el botón pide qué es: ' + (await boton()));
    if (caso === 'propina') {
      chk(await tocar('#lugMvSobra .lug-chip[data-l="propina"]'), 'toque: «Propina de alguien»'); await T(300);
      chk((await boton()) === 'true|¿De quién es la propina?', 'pide de quién: ' + (await boton()));
      const nom = await evaluar(cli, `(function(){var b=[].filter.call(document.querySelectorAll('#lugMvSobra .lug-chip[data-c="quien"]'),function(x){return x.getAttribute('data-l').toLowerCase().indexOf(${JSON.stringify(QUIEN.toLowerCase())})===0;})[0];return b?b.getAttribute('data-l'):'';})()`);
      chk(!!nom, 'está ' + QUIEN + ' entre las personas (' + nom + ')');
      chk(await tocar('#lugMvSobra .lug-chip[data-l="' + nom + '"]'), 'toque: ' + nom); await T(300);
    } else {
      chk(await tocar('#lugMvSobra .lug-chip[data-l="sobrante"]'), 'toque: «Sobrante de caja»'); await T(300);
    }
    const b2 = await boton(), hint = await evaluar(cli, `document.getElementById('lugMvHint').textContent`);
    console.log('   botón:', b2, '· aviso:', hint);
    chk(b2.startsWith('false|'), 'botón listo');
    chk(await tocar('#lugMvBtn'), 'toque: Mover'); await T(3000);
    const F = JSON.parse(await evaluar(cli, `JSON.stringify(window.__falsas||[])`));
    console.log('   mandó:', JSON.stringify(F.map((x) => [x.rpc, x.p.desde || x.p.categoria || x.p.persona, x.p.hacia || x.p.lugar || x.p.concepto, x.p.monto])));
    const mv = F.filter((x) => x.rpc === 'caja_mover_directo'), ing = F.filter((x) => x.rpc === 'caja_ingreso_directo'), pp = F.filter((x) => x.rpc === 'pago_persona_directo');
    chk(mv.length === 1 && mv[0].p.desde === 'g:' + g.k && mv[0].p.hacia === 'cf' && Number(mv[0].p.monto) === Math.round(g.s), 'movimiento por lo que había ($' + Math.round(g.s) + '), no por lo contado');
    chk(ing.length === 1 && Number(ing[0].p.monto) === 600 && ing[0].p.lugar === 'cf' && ing[0].p.metodo === 'Efectivo'
      && ing[0].p.categoria === (caso === 'propina' ? 'Propinas recibidas' : 'Ajuste de caja'), 'ingreso de $600 en la caja fuerte como «' + (ing[0] && ing[0].p.categoria) + '»');
    if (caso === 'propina') chk(pp.length === 1 && Number(pp[0].p.monto) === 600 && /^Propinas/.test(pp[0].p.concepto) && String(pp[0].p.persona).toLowerCase().indexOf(QUIEN.toLowerCase()) === 0, 'a su quincena: ' + (pp[0] ? pp[0].p.persona + ' · ' + pp[0].p.concepto : 'nada'));
    else chk(pp.length === 0, 'el sobrante no se anota a nadie');
    chk(await evaluar(cli, `document.getElementById('lugMoverForm').classList.contains('hidden')`), 'el formulario se cerró');
  }
  const err = await evaluar(cli, `JSON.stringify((window.__errs||window.__err||[]).slice?((window.__errs||window.__err||[]).slice(0,5)):[])`).catch(() => '[]');
  console.log('errores de consola:', err);
  console.log(mal ? '\n' + mal + ' MAL, ' + ok + ' ok' : '\nTODO OK (' + ok + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
