/* PROPINAS PARA PAGAR Y LO ENTREGADO SIN COBRAR (8/12/2026, 1095). El caso de Tadeo del 8/12: «Sin guardar» $137.000
   con $3.000 de propina de Tatu (#2693) adentro, y $21.000 de más en la mano por un cobro de Tatu sin marcar.
     SBSES=<ses.json> BASE_URL=http://localhost:8193/app.html node _tools/pruebas/probar_propinas_para_pagar.js <token> <ancho>
   Sesión real con la guarda de solo lectura; caja_mover_directo la contesta la prueba y la anota: NO sale nada a la base.
   Sostiene:
     1. Debajo de «Sin guardar» dice cuánto son propinas y de quién (lo que calcula `_lugPropinas` sobre el detalle real).
     2. «Guardé lo cobrado» → Caja fuerte → el aviso dice cuánto va a cada lado, y manda DOS traspasos: la propina a
        `g:propinas_<persona>` (con el n° de pedido en la nota) y el resto a la caja fuerte. La suma es lo que se guardó.
     3. Poner más de lo que hay muestra los entregados sin cobrar (los de Tatu) para marcarlos.
     4. «N pedidos entregados siguen sin cobrar» en la tarjeta, con cada pedido tocable.
   Con APP viejo (sin 1095) da MAL en 1, 2 y 3. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const FALSAS = `;(function(){var g=window.fetch;window.__falsas=[];window.fetch=function(u,x){var s=String(u&&u.url||u),r=/\\/rest\\/v1\\/rpc\\/(caja_mover_directo)$/.exec(s);
  if(r){var b={};try{b=JSON.parse((x&&x.body)||'{}')}catch(e){}window.__falsas.push({rpc:r[1],p:b.p||b});
    var d={ok:true,directo:true,aceptada:true,desde:(b.p||{}).desde,hacia:(b.p||{}).hacia,monto:(b.p||{}).monto};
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
  let st = null;
  for (let i = 0; i < 45; i++) {
    st = JSON.parse(await evaluar(cli, `JSON.stringify((function(){var yo=typeof _lugYo==='function'?_lugYo():'';var d=yo&&_lugDet(yo);
      return {yo:yo,cob:yo?_lugSaldo('cob:'+yo):0,det:!!(d&&d.filas),peds:((D&&D.pedidos)||[]).length,
        filas:d&&d.filas?d.filas.filter(function(f){return f.queda>0.5}).map(function(f){return f.t+' '+(f.h||'')+' #'+(f.id||'')+' '+Math.round(f.queda)}):[],
        prop:yo&&typeof _lugPropinas==='function'?_lugPropinas(yo):null,
        lug:typeof _lugGuardados==='function'?_lugGuardados().map(function(x){return x.clave}):[]}})())`));
    if (st.yo && st.det && st.peds) break; await T(1000);
  }
  console.log('  yo:', st.yo, '· sin guardar $' + st.cob, '· pedidos', st.peds);
  console.log('  lo que queda sin guardar:', st.filas.join(' | '));
  chk(st.lug.indexOf('propinas_santos_bullrich') >= 0, 'existe el lugar «Propinas de Tatu» (1095)');
  const pr = st.prop || { tot: 0, por: [] };
  console.log('  propinas adentro:', JSON.stringify(pr.por));
  chk(pr.tot > 0, 'hay propinas adentro de lo sin guardar ($' + pr.tot + ')');
  // 1. El texto debajo de «Sin guardar».
  const txt = await evaluar(cli, `(document.querySelector('.cj-mio .cj-prop')||{}).innerText||''`);
  console.log('  texto:', txt.replace(/\s+/g, ' '));
  chk(pr.tot > 0 && txt.indexOf('$' + pr.tot.toLocaleString('es-AR')) >= 0 && /Tatu/.test(txt), '1. «De eso, $X son propinas de Tatu» debajo de Sin guardar');
  // 4. Los entregados sin cobrar en la tarjeta.
  const sm = JSON.parse(await evaluar(cli, `JSON.stringify((function(){var d=document.querySelector('.cj-sinmarcar-d');if(!d)return null;d.open=true;
    return {s:d.querySelector('summary').innerText,ps:[].map.call(d.querySelectorAll('.cj-sinmarcar-p'),function(b){var r=b.getBoundingClientRect();return {n:b.dataset.n,h:Math.round(r.height),t:b.innerText.replace(/\\s+/g,' ')}})}})())`));
  console.log('  tarjeta:', sm && sm.s, sm && sm.ps.map((x) => x.t).join(' | '));
  chk(sm && ['2722', '2723', '2717'].every((n) => sm.ps.some((x) => x.n === n)), '4. la tarjeta lista #2722, #2723 y #2717 sin cobrar');
  chk(sm && sm.ps.every((x) => x.h >= 44), '4. cada pedido se toca (≥ 44 px)');
  // 2. Guardé lo cobrado → Caja fuerte.
  await evaluar(cli, `(function(){var b=document.querySelector('.cj-mio .cj-guardar[data-a="guardar"]')||document.querySelector('[data-a="guardar"]');b.scrollIntoView({block:'center'});b.click()})()`);
  await T(800);
  await evaluar(cli, `(function(){var b=document.querySelector('#lugMvHacia [data-l="cf"]');if(b)b.click()})()`);
  await T(500);
  const chips = await evaluar(cli, `[].map.call(document.querySelectorAll('#lugMvHacia .lug-chip'),function(b){return b.dataset.l}).join(',')`);
  chk(!/propinas_/.test(chips), '2. «Propinas de …» no se ofrece como destino a mano (' + chips + ')');
  const hint = await evaluar(cli, `document.getElementById('lugMvHint').textContent`);
  console.log('  aviso:', hint);
  chk(/Propinas de Tatu/.test(hint) && hint.indexOf('$' + pr.tot.toLocaleString('es-AR')) >= 0, '2. el aviso dice cuánto va a Propinas de Tatu');
  const monto = Number(await evaluar(cli, `document.getElementById('lugMvMonto').value`));
  await evaluar(cli, `document.getElementById('lugMvBtn').click()`);
  await T(2500);
  const F = JSON.parse(await evaluar(cli, `JSON.stringify(window.__falsas||[])`));
  console.log('  mandó:', F.map((f) => f.p.desde + '→' + f.p.hacia + ' $' + f.p.monto + (f.p.nota ? ' «' + f.p.nota + '»' : '')).join(' | '));
  const fp = F.filter((f) => /^g:propinas_/.test(f.p.hacia)), fc = F.filter((f) => f.p.hacia === 'cf');
  chk(fp.length >= 1 && fp.reduce((s, f) => s + f.p.monto, 0) === pr.tot, '2. la propina va a g:propinas_… por $' + pr.tot);
  chk(fp.every((f) => /#\d+/.test(f.p.nota || '')), '2. la nota del traspaso lleva el n° de pedido');
  chk(fc.length === 1 && fc[0].p.monto === monto - pr.tot, '2. el resto a la caja fuerte ($' + (monto - pr.tot) + ')');
  chk(new Set(F.map((f) => f.p.clientOpId)).size === F.length, '2. cada traspaso con su id');
  // 3. Más de lo que hay.
  await evaluar(cli, `try{abrirMoverLug('guardar')}catch(e){}`); await T(600);
  await evaluar(cli, `(function(){var b=document.querySelector('#lugMvHacia [data-l="cf"]');if(b)b.click();var i=document.getElementById('lugMvMonto');i.focus();i.value=String(Math.round(_lugSaldo('cob:'+_lugYo()))+21000);i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await T(600);
  const so = JSON.parse(await evaluar(cli, `JSON.stringify({b:document.getElementById('lugMvBtn').disabled,t:(document.getElementById('lugMvSobra')||{}).innerText||'',
    ns:[].map.call(document.querySelectorAll('#lugMvSobra .cj-sinmarcar-p'),function(b){return b.dataset.n})})`));
  console.log('  con $21.000 de más:', so.t.split('\n')[0]);
  chk(so.b, '3. no deja guardar más de lo que hay');
  chk(/21\.000/.test(so.t) && so.ns.indexOf('2723') >= 0, '3. dice los $21.000 de más y muestra los entregados sin cobrar (' + so.ns.join(', ') + ')');
  const bloq = JSON.parse(await evaluar(cli, `JSON.stringify(window.__bloqueados||[])`));
  chk(!bloq.some((b) => /directo/.test(b)), 'ninguna escritura salió a la base (' + bloq.length + ' cortadas)');
  console.log(`\n${ok} ok · ${mal} MAL (${ANCHO} px)`);
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('ERROR', e && e.stack || e); process.exit(2); });
