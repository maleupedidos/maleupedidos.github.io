/* COMPRAS: LAS FECHAS DE CADA SEMANA Y EL MENSAJE DE PEDIR (30/11/2026). Sesión real, guarda de solo lectura.
     SBSES=<ses.json> BASE_URL=http://localhost:8193/app.html node _tools/pruebas/probar_semanas_y_mensaje.js <token> <ancho>
   1. PAGAR: cada «Semana N» de cada proveedor dice sus fechas («Semana 45 · 2 al 8/11», regla ISO de lunes a domingo, la
      de la pantalla) y el título entra en una línea.
   2. PEDIR: una tarjeta con algo SUGERIDO sin pedir no ofrece «Copiar para WhatsApp» (dice que primero se marca como
      pedido); una tarjeta sin sugerido copia un texto que es EXACTAMENTE la suma de sus OC de la semana (no la sugerencia).
      Tadeo, Le Unike 26/11: el mensaje dijo 5 JyQ y las OC sumaban 4. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390);
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, 'tadeo');
const CAJON = ANCHO >= 769 ? ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}" : '';
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
const CLIP = ";window.__clip=[];try{Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__clip.push(String(t));return Promise.resolve();}},configurable:true});}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const rango = (n) => { const y = new Date().getFullYear(), j4 = new Date(y, 0, 4), l = new Date(y, 0, 4 - ((j4.getDay() + 6) % 7) + (n - 1) * 7), d = new Date(l.getFullYear(), l.getMonth(), l.getDate() + 6);
  return l.getMonth() === d.getMonth() ? l.getDate() + ' al ' + d.getDate() + '/' + (d.getMonth() + 1) : l.getDate() + '/' + (l.getMonth() + 1) + ' al ' + d.getDate() + '/' + (d.getMonth() + 1); };
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS + CAJON + CLIP });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: ANCHO < 700 ? 844 : 900, deviceScaleFactor: 1, mobile: ANCHO < 700 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(12000);
  for (let i = 0; i < 6; i++) {
    await evaluar(cli, `try{go('busqueda')}catch(e){}`); await T(i ? 3000 : 6000);
    if ((await evaluar(cli, `typeof abaSwitchTab==='function'&&!!(busqueda&&busqueda.provs&&busqueda.provs.length)`).catch(() => false))) break;
  }
  // ── 1. PAGAR ──
  await evaluar(cli, `abaSwitchTab('pagos')`); await T(2500);
  /* Abrir cada proveedor (las semanas se pintan al abrirlo). */
  await evaluar(cli, `[].forEach.call(document.querySelectorAll('#pg-abast details:not([open])'),function(d){try{d.open=true}catch(e){}});1`); await T(1500);
  const S = JSON.parse(await evaluar(cli, `JSON.stringify([].map.call(document.querySelectorAll('#pg-abast .sem-title'),function(e){var r=e.getBoundingClientRect(),lh=parseFloat(getComputedStyle(e).lineHeight)||16;return {t:e.innerText.replace(/\\s+/g,' ').trim(),h:Math.round(r.height),lh:Math.round(lh),vis:e.checkVisibility?e.checkVisibility():true}}))`));
  const vis = S.filter((x) => x.vis);
  console.log('títulos de semana: ' + S.length + ' (' + vis.length + ' visibles) · ej: ' + vis.slice(0, 4).map((x) => '«' + x.t + '»').join(' '));
  chk(vis.length > 0, 'hay títulos de semana a la vista (' + vis.length + ')');
  const malF = vis.filter((x) => { const m = /^Semana (\d+) · (.+?)(?: hace \d+ sem)?$/.exec(x.t); return !m || m[2] !== rango(Number(m[1])); });
  chk(!malF.length, 'cada «Semana N» dice sus fechas ISO' + (malF.length ? ': ' + malF.slice(0, 3).map((x) => x.t).join(' | ') : ''));
  const dos = vis.filter((x) => x.h > x.lh * 1.6);
  chk(!dos.length, 'en una línea a ' + ANCHO + ' px' + (dos.length ? ': ' + dos.slice(0, 3).map((x) => x.t + ' (' + x.h + ' px)').join(' | ') : ''));
  // ── 2. PEDIR ──
  await evaluar(cli, `abaSwitchTab('proveedores')`); await T(3000);
  const C = JSON.parse(await evaluar(cli, `JSON.stringify([].map.call(document.querySelectorAll('#pg-abast .prov-card.pc'),function(c){var n=(c.querySelector('.pc-n')||{}).getAttribute?c.querySelector('.pc-n').getAttribute('data-prov'):'';
    return {n:n,est:(/est-(\w+)/.exec(c.className)||[])[1],sug:/Sugerido/.test(c.innerText),copiar:!!c.querySelector('.btn-wa'),nota:!!c.querySelector('.pc-wa-nota')}}))`));
  console.log('estados:', C.map((x) => x.n + ':' + x.est + (x.sug ? '+sug' : '')).join(' · '));
  console.log('tarjetas: ' + C.length + ' · con sugerido ' + C.filter((x) => x.sug).length + ' · con copiar ' + C.filter((x) => x.copiar).length);
  const conSug = C.filter((x) => x.sug);
  chk(conSug.every((x) => !x.copiar && x.nota), 'con sugerido sin pedir: sin «Copiar», con la nota (' + conSug.length + ' tarjetas)');
  const conCop = C.filter((x) => x.copiar);
  chk(conCop.length > 0, 'hay tarjetas para copiar (' + conCop.length + ')');
  let probadas = 0;
  for (const c of conCop.slice(0, 4)) {
    await evaluar(cli, `window.__clip=[]`);
    await evaluar(cli, `(function(){var c=[].filter.call(document.querySelectorAll('#pg-abast .prov-card.pc'),function(x){var n=x.querySelector('.pc-n');return n&&n.getAttribute('data-prov')===${JSON.stringify(c.n)};})[0];var b=c&&c.querySelector('.btn-wa');if(b)b.click();})()`);
    await T(500);
    const r = JSON.parse(await evaluar(cli, `(function(){var t=(window.__clip||[])[0]||'';var k=${JSON.stringify(c.n)}.toLowerCase().trim();
      var ocs=(_ocsRecibibles(${JSON.stringify(c.n)})||[]).filter(function(o){return !/^cancel/i.test(String(o.est||''))&&Number(o.q)>0;});
      var m={};ocs.forEach(function(o){m[o.prod]=Math.round(((m[o.prod]||0)+Number(o.q))*1000)/1000;});
      var l={};t.split('\\n').slice(1).forEach(function(x){var mm=/^• ([\\d.,]+)(?: kg)? (.+)$/.exec(x);if(mm)l[mm[2]]=Number(mm[1].replace(',','.'));});
      return JSON.stringify({t:t,ocs:m,lin:l});})()`));
    const iguales = JSON.stringify(Object.keys(r.ocs).sort().map((k) => [k, r.ocs[k]])) === JSON.stringify(Object.keys(r.lin).sort().map((k) => [k, r.lin[k]]));
    chk(!!r.t && iguales, c.n + ': el mensaje = sus OC (' + Object.keys(r.ocs).length + ' productos)' + (iguales ? '' : ' · msj ' + JSON.stringify(r.lin) + ' · oc ' + JSON.stringify(r.ocs)));
    probadas++;
  }
  console.log('mensajes comparados contra sus OC: ' + probadas);
  const err = await evaluar(cli, `JSON.stringify((window.__errs||window.__err||[]).slice?((window.__errs||window.__err||[]).slice(0,5)):[])`).catch(() => '[]');
  console.log('errores de consola:', err);
  console.log(mal ? '\n' + mal + ' MAL, ' + ok + ' ok' : '\nTODO OK (' + ok + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
