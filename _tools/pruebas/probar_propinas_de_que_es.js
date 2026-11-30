/* CADA MONTO DE LA QUINCENA DICE DE QUÉ ES (30/11/2026, 956). Tadeo, en Liquidaciones › Santos 16–30/11: «estaría bueno
   en el detalle del sueldo quincenal, cada monto aclarar de qué es al trabajador».
     Liquidaciones (admin):  SBSES=<ses.json> BASE_URL=... node _tools/pruebas/probar_propinas_de_que_es.js <token> <ancho> liq
     Mi Reparto (Santos):    SBSES=<ses_santos.json> PREP_SESION='{usuario:"santos",rol:"equipo",nombre:"Santos Bullrich",ts:Date.now()}'
                             BASE_URL=... node _tools/pruebas/probar_propinas_de_que_es.js <token> <ancho> mr
   Solo lectura (guarda de SBSES). Toques reales (mouse de CDP, touch a 390), entrando por el menú. Sostiene:
     · liq: la quincena 16–30/11 de Santos sigue dando $202.782; «Sueldo de la quincena 16–30/11»; el premio dice
       «Cliente nuevo: …»; las propinas se abren en «Propinas en efectivo» y «Redondeos de transferencias», los
       subtotales suman $12.782, y el Home #2629 dice «pagó $86.900 por $86.893».
     · mr: Santos ve «Tus propinas, para cobrar con la quincena», con los mismos grupos y el mismo porqué. */
'use strict';
const { abrir, evaluar } = require('./cdp.js');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, ANCHO_S, PARTE] = process.argv.slice(2), ANCHO = Number(ANCHO_S || 390), MOVIL = ANCHO < 700;
const URL = process.env.BASE_URL || 'http://localhost:8080/app.html';
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, PARTE === 'mr' ? 'santos' : 'tadeo');
const SIN_APPS = ";try{localStorage.removeItem('maleu_apps_prueba')}catch(e){}";
let ok = 0, mal = 0;
const chk = (c, t) => { if (c) { ok++; console.log('  ok  ', t); } else { mal++; console.log('  MAL ', t); } };
const num = (s) => Number(String(s || '').replace(/[^0-9,-]/g, '').replace(',', '.')) || 0;
(async () => {
  const cli = await abrir();
  await cli.enviar('Runtime.enable'); await cli.enviar('Page.enable');
  await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP + SBSES + SIN_APPS });
  await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: MOVIL ? 844 : 900, deviceScaleFactor: 1, mobile: MOVIL });
  if (MOVIL) await cli.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cli.enviar('Page.navigate', { url: URL });
  await T(14000);
  const ev = (x) => evaluar(cli, x);
  const tocarEl = async (expr, nom) => {
    const c = JSON.parse(await ev(`(function(){var e=${expr};if(!e||!e.checkVisibility())return 'null';e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();
      var x=r.left+Math.min(r.width/2,140),y=r.top+r.height/2,t=document.elementFromPoint(x,y);return JSON.stringify({x:x,y:y,tapa:!t||!(e===t||e.contains(t)),quien:t?(t.id||'')+'.'+String(t.className&&t.className.baseVal!=null?t.className.baseVal:t.className).slice(0,60)+' en '+((t.closest('[id]')||{}).id||''):'nada',r:[Math.round(r.left),Math.round(r.width),Math.round(r.top),Math.round(r.height),innerWidth,innerHeight]})})()`));
    if (!c) { chk(false, 'se ve ' + nom); return false; }
    if (c.tapa) { chk(false, nom + ' está tapado por ' + c.quien + ' ' + JSON.stringify(c.r)); return false; }
    if (MOVIL) for (const type of ['touchStart', 'touchEnd']) await cli.enviar('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c.x, y: c.y }] });
    else for (const type of ['mousePressed', 'mouseReleased']) await cli.enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
    if (!MOVIL) await cli.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ANCHO - 100, y: 500 });
    return true;
  };
  const irA = async (p, nom) => {
    for (let i = 0; i < 5; i++) {
      if (await ev(`cur`) === p) return true;
      const vis = await ev(`!![].filter.call(document.querySelectorAll('.bn[data-p="${p}"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4&&r.width>0})[0]`);
      if (vis) await tocarEl(`[].filter.call(document.querySelectorAll('.bn[data-p="${p}"]'),function(x){var r=x.getBoundingClientRect();return x.checkVisibility()&&r.right>4&&r.left<innerWidth-4})[0]`, 'el menú ' + nom);
      else if (await ev(`!!document.querySelector('.hdr-burger')&&document.querySelector('.hdr-burger').checkVisibility()`)) { await tocarEl(`document.querySelector('.hdr-burger')`, 'la hamburguesa'); await T(700); continue; }
      await T(1500);
    }
    return (await ev(`cur`)) === p;
  };

  /* La quincena 16–30/11 de la ficha que está EN la pantalla. Se busca cada vez: la ficha se repinta (y las de los
     costados del carrusel tienen la misma quincena), así que una marca puesta por la prueba se pierde. */
  const Q = "[].filter.call(document.querySelectorAll('#eqFicha .eqf-q'),function(x){var r=x.getBoundingClientRect();return /16.30\\/11/.test(x.querySelector('.eqf-q-h').textContent)&&x.checkVisibility()&&r.left>=0&&r.left<innerWidth-50})[0]";
  if (PARTE !== 'mr') {
    chk(await irA('equipo', 'Liquidaciones'), 'el menú lleva a Liquidaciones');
    for (let i = 0; i < 30 && !(await ev(`!!document.querySelector('.eq-row[data-p^="Santos"]')`)); i++) await T(1000);
    await tocarEl(`document.querySelector('.eq-row[data-p^="Santos"]')`, 'Santos');
    let q = '';
    for (let i = 0; i < 20; i++) { q = await ev(`(function(){var q=[].filter.call(document.querySelectorAll('#eqFicha .eqf-q'),function(x){return /16.30\\/11/.test(x.querySelector('.eqf-q-h').textContent)})[0];if(!q)return '';q.setAttribute('data-pq','1');return q.querySelector('.eqf-tot').textContent})()`); if (q) break; await T(1000); }
    chk(!!q, 'se ve la quincena 16–30/11 de Santos');
    /* La ficha entra deslizándose desde la derecha: hasta que no está en la pantalla, un toque cae en el aire. */
    for (let i = 0; i < 20; i++) { const l = Number(await ev(`(function(){var e=${Q};return e?Math.round(e.getBoundingClientRect().left):-1})()`)); if (l >= 0 && l < ANCHO - 100) break; await T(300); }
    await T(400);
    chk(num(q.split('Falta')[1] || q) === 202782 || /202\.782/.test(q), 'la quincena da $202.782: «' + q.trim() + '»');
    const lin = JSON.parse(await ev(`JSON.stringify([].map.call(${Q}.querySelectorAll('.eqf-l'),function(l){return l.querySelector('.eqf-c').textContent+'|'+l.querySelector('.eqf-m').textContent})) `));
    console.log('   renglones:', lin.join(' · '));
    chk(lin.some((x) => /^Sueldo de la quincena 16.30\/11\|\$175\.000/.test(x)), 'el sueldo dice de qué quincena es');
    /* el premio */
    await tocarEl(`[].filter.call(${Q}.querySelectorAll('details.eqf-l > summary'),function(s){return /Premios/.test(s.textContent)})[0]`, 'Premios'); await T(500);
    const prem = await ev(`[].map.call(${Q}.querySelectorAll('details.eqf-l[open] .eqf-dn'),function(x){return x.textContent}).join(' | ')`);
    chk(/^Cliente nuevo: /.test(prem), 'el premio dice «' + prem + '»');
    await tocarEl(`[].filter.call(${Q}.querySelectorAll('details.eqf-l > summary'),function(s){return /Premios/.test(s.textContent)})[0]`, 'cerrar Premios'); await T(300);
    /* las propinas */
    await tocarEl(`[].filter.call(${Q}.querySelectorAll('details.eqf-l > summary'),function(s){return /Propinas/.test(s.textContent)})[0]`, 'Propinas'); await T(600);
    const gr = JSON.parse(await ev(`JSON.stringify([].map.call(${Q}.querySelectorAll('details.eqf-l[open] .eqf-dg'),function(g){return {t:g.querySelector('b').textContent,m:g.querySelector('.eqf-m').textContent,n:g.parentNode.querySelectorAll('.eqf-d').length}}))`));
    console.log('   grupos:', JSON.stringify(gr));
    chk(gr.map((g) => g.t).join('|') === 'Propinas en efectivo|Redondeos de transferencias', 'dos grupos: efectivo y redondeos');
    chk(gr.reduce((s, g) => s + num(g.m), 0) === 12782, 'los subtotales suman $12.782');
    chk(gr.reduce((s, g) => s + g.n, 0) === 14, 'las 14 propinas, cada una en su grupo');
    const r2629 = await ev(`(function(){var e=[].filter.call(${Q}.querySelectorAll('.eqf-pr .eqf-d'),function(d){return /2629/.test(d.textContent)})[0];return e?e.closest('.eqf-pr').querySelector('b').textContent+' › '+e.textContent:''})()`);
    chk(/Redondeos de transferencias/.test(r2629) && /pagó \$86\.900 por \$86\.893/.test(r2629), 'Home #2629: ' + r2629);
    const r2506 = await ev(`(function(){var e=[].filter.call(${Q}.querySelectorAll('.eqf-pr .eqf-d'),function(d){return /2506/.test(d.textContent)})[0];return e?e.closest('.eqf-pr').querySelector('b').textContent+' › '+e.textContent:''})()`);
    chk(/Propinas en efectivo/.test(r2506) && /pagó \$132\.000 por \$131\.100/.test(r2506), 'Home #2506: ' + r2506);
    const corta = await ev(`[].filter.call(${Q}.querySelectorAll('.eqf-pr .eqf-dc small'),function(s){return s.scrollWidth>s.clientWidth+1}).length`);
    chk(Number(corta) === 0, 'ningún porqué queda cortado (' + corta + ')');
  } else {
    chk(await irA('mireparto', 'Mi Reparto'), 'el menú lleva a Mi Reparto');
    let s = '';
    for (let i = 0; i < 30; i++) { s = await ev(`(function(){var b=document.getElementById('mrPropAdmin');return b&&!b.hidden&&b.checkVisibility()?b.querySelector('summary').textContent:''})()`); if (s) break; await T(1000); }
    chk(/^Tus propinas, para cobrar con la quincena/.test(s), 'Santos ve: «' + s + '»');
    await tocarEl(`document.querySelector('#mrPropAdmin summary')`, 'sus propinas'); await T(600);
    const gr = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('#mrPropAdmin .mr-pg'),function(g){return {t:g.querySelector('.mr-pg-h span').firstChild.textContent,m:g.querySelector('.mr-pg-h b').textContent,n:g.querySelectorAll('li').length}}))`));
    console.log('   grupos:', JSON.stringify(gr));
    chk(gr.map((g) => g.t).join('|') === 'Propinas en efectivo|Redondeos de transferencias', 'dos grupos: efectivo y redondeos');
    const tot = gr.reduce((x, g) => x + num(g.m), 0);
    /* Lo ganado: si ya se pagó algo, el subtítulo dice «ya pagadas $X de $GANADAS»; si no, es el número del encabezado. */
    const sub = await ev(`(document.querySelector('#mrPropAdmin .mr-pr-sub')||{}).textContent||''`);
    const gan = /ya pagadas .* de (\$[0-9.]+)/.test(sub) ? num(sub.match(/ de (\$[0-9.]+)/)[1]) : num(s);
    chk(tot === gan, 'los subtotales (' + tot + ') dan lo ganado (' + gan + ') · ' + sub);
    const r = await ev(`(function(){var e=[].filter.call(document.querySelectorAll('#mrPropAdmin li'),function(d){return /2629/.test(d.textContent)})[0];return e?e.textContent:''})()`);
    chk(/pagó \$86\.900 por \$86\.893/.test(r), 'Home #2629: ' + r);
    const bl = JSON.parse(await ev(`JSON.stringify(window.__bloqueados||[])`));
    chk(!bl.some((x) => /directo/.test(x)), 'no se escribió nada');
  }
  console.log('\n' + ok + ' ok · ' + mal + ' MAL (' + (PARTE || 'liq') + ', ' + ANCHO + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
