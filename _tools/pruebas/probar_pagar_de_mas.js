/* PAGAR DE MÁS HASTA REDONDEO_PROV_MAX ES REDONDEO, SOLO (30/11/2026). Tadeo, Carmín y Fuegos: transfirió $1.491.350 con
   la deuda en $1.491.320 y el formulario lo frenaba («Es más de lo que se debe»).
     SBSES=<ses.json> BASE_URL=http://localhost:8193/app.html node _tools/pruebas/probar_pagar_de_mas.js <token> <ancho> [proveedor] [exceso]
   Sesión real con la guarda; el pago (pagarProveedor) y el redondeo (provRedondeo) los contesta la prueba con ok y los anota:
   NO sale nada. A toques: PAGAR › el proveedor › «Pagar $total» → transferencia por deuda + exceso → la cuenta → Confirmar.
   Sostiene: no frena, manda UN pago por el monto tipeado y UN provRedondeo por el exceso a la última semana que se debe.
   Con un exceso de más del tope pregunta (confirm) y, si se dice que no, no manda nada. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PROV_A, EXC_A] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), PROV = PROV_A || 'Carmín', EXC = Number(EXC_A || 30);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
/* Todo POST que lleve pagarProveedor o provRedondeo: ok y anotado, antes de la guarda. */
const FALSAS = `;(function(){var g=window.fetch;window.__falsas=[];window.fetch=function(u,x){var m=String((x&&x.method)||'GET').toUpperCase(),b=String((x&&x.body)||'');
  if(m!=='GET'&&/"(pagarProveedor|provRedondeo)"/.test(b)){var j={};try{j=JSON.parse(b)}catch(e){}var p=j.p||j;window.__falsas.push({u:String(u).slice(-40),a:p.action,p:p});
    return Promise.resolve(new Response(JSON.stringify({ok:true,directo:true,aceptada:true,id:'RD-PRUEBA'}),{status:200,headers:{'Content-Type':'application/json'}}));}
  return g.apply(this,arguments);};})();`;
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + FALSAS + SIN_APPS + CAJON + ';window.__confirms=[];window.__resp=true;window.confirm=function(m){window.__confirms.push(String(m));return window.__resp;};' });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO < 700 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(12000);
  for (let i = 0; i < 6; i++) {
    await evaluar(cli, `try{go('busqueda')}catch(e){}`); await T(i ? 3000 : 6000);
    if ((await evaluar(cli, `typeof abaSwitchTab==='function'&&!!(busqueda&&busqueda.deudas&&busqueda.deudas.length)`).catch(() => false))) break;
  }
  await evaluar(cli, `abaSwitchTab('pagos')`); await T(2500);
  for (let i = 0; i < 30; i++) { if (await evaluar(cli, `!!document.querySelector('#pg-abast .btn-pago-todo')`).catch(() => false)) break; await T(1000); }
  /* De la pantalla, no de `busqueda` (la copia que la sub-app publica en window no es la viva): la tarjeta del proveedor,
     su «Pagar $total» y las semanas que se deben. */
  const info = JSON.parse(await evaluar(cli, `(function(){var out={i:-1,n:'',sems:[]};
    [].forEach.call(document.querySelectorAll('#pg-abast .btn-pago-todo'),function(b){if(out.i>=0)return;var m=/togglePagoForm\\('todo_(\\d+)'\\)/.exec(b.getAttribute('onclick')||'');if(!m)return;
      var bp=document.getElementById('btnPagar_todo_'+m[1]);var n=bp?bp.getAttribute('data-prov')||'':'';
      if(n.toLowerCase().indexOf(${JSON.stringify(PROV.toLowerCase())})===0){out.i=Number(m[1]);out.n=n;}});
    return JSON.stringify(out);})()`));
  info.max = 0;
  console.log('proveedor:', JSON.stringify(info));
  chk(info.i >= 0, 'está ' + PROV + ' con deuda');
  if (info.i < 0) process.exit(1);
  const k = 'todo_' + info.i;
  /* Abrir su tarjeta y «Pagar $total», como el usuario. */
  await evaluar(cli, `(function(){var b=[].filter.call(document.querySelectorAll('#pg-abast .btn-pago-todo'),function(x){return /togglePagoForm\\('todo_${info.i}'\\)/.test(x.getAttribute('onclick')||'');})[0];
    if(b){var d=b.closest('details');if(d)d.open=true;b.scrollIntoView({block:'center'});b.click();}})()`);
  await T(800);
  const abierto = await evaluar(cli, `!!(document.getElementById('pagoForm_${k}')&&document.getElementById('pagoForm_${k}').classList.contains('open'))`);
  chk(abierto, 'se abrió «Pagar $total»');
  const deuda = await evaluar(cli, `Number((window._abaTodoMax||{})['${k}'])||0`);
  const monto = deuda + EXC;
  console.log('deuda $' + deuda + ' · paga $' + monto);
  await evaluar(cli, `(function(){var i=document.getElementById('pagoMp_${k}');i.focus();i.value='${monto}';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await T(400);
  /* La cuenta: la primera que ofrezca. */
  await evaluar(cli, `(function(){var b=document.querySelector('#pagoCta_${k} button, #pagoCta_${k} .lug-chip, #pagoCta_${k} [onclick]');if(b)b.click();})()`);
  await T(400);
  const bt = await evaluar(cli, `document.getElementById('btnPagar_${k}').disabled+'|'+document.getElementById('btnPagar_${k}').textContent`);
  console.log('botón:', bt);
  chk(bt === 'false|Confirmar pago', 'el botón deja confirmar con $' + EXC + ' de más');
  await evaluar(cli, `window.__falsas=[];window.__confirms=[];document.getElementById('btnPagar_${k}').click()`);
  await T(4000);
  const F = JSON.parse(await evaluar(cli, `JSON.stringify(window.__falsas)`)), C = JSON.parse(await evaluar(cli, `JSON.stringify(window.__confirms)`));
  console.log('mandó:', JSON.stringify(F.map((x) => [x.a, x.p.proveedor || x.p.prov, x.p.mp != null ? x.p.mp : x.p.monto, x.p.sem || x.p.semana || ''])));
  const pg = F.filter((x) => x.a === 'pagarProveedor'), rd = F.filter((x) => x.a === 'provRedondeo');
  const exc = Math.round(EXC * 100) / 100;
  info.max = await evaluar(cli, `Number(((window.busqueda||{}).redondeoMax))||10000`);
  if (exc <= info.max) {
    chk(!C.length, 'no preguntó nada (' + C.length + ' confirm)');
    chk(pg.length === 1 && Number(pg[0].p.mp) === monto, 'UN pago por $' + monto + ' (lo que salió de la cuenta)');
    chk(rd.length === 1 && Number(rd[0].p.monto) === exc && /^\d+$/.test(String(rd[0].p.sem)) && rd[0].p.prov === info.n, 'UN redondeo de $' + exc + ' a la semana ' + (rd[0] && rd[0].p.sem));
  } else {
    chk(C.length === 1 && /saldo a favor/.test(C[0]), 'más que el tope: pregunta y dice «saldo a favor»');
    chk(rd.length === 0, 'más que el tope: no marca redondeo');
  }
  const err = await evaluar(cli, `JSON.stringify((window.__errs||window.__err||[]).slice?((window.__errs||window.__err||[]).slice(0,5)):[])`).catch(() => '[]');
  console.log('errores de consola:', err);
  console.log(mal ? '\n' + mal + ' MAL, ' + ok + ' ok' : '\nTODO OK (' + ok + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
