/* CAMBIAR UNA PIEZA DE CARNE EN UN PEDIDO DE RED, CON TOQUES DE VERDAD (10/12/2026, 1144).
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8177/app.html PED=Red|2743 [USUARIO=luqui] [ANCHO=390]
       [OUT=<dir>] node probar_editar_carne_red.js
   Lucas, 17:05, con un Red: «No me deja sacarla y poner otra · Me resta de a un kg». Abre la ficha del pedido (datos reales),
   «Editar productos», y comprueba: la carne NO tiene «−/+» (va por pieza), ningún número de stock o kilos con más de 3
   decimales, sacar la pieza y elegir otra del mismo corte, el total sale de las piezas, y «Guardar» manda `editarPedido`
   con `piezas: {agregar, soltar}`. La guarda de solo lectura CORTA el guardado: nada llega a la base. Lo que se habría
   mandado queda en OUT/editar_carne.json para correrlo en seco (estancias/scripts/diagnostico/seco_como.py). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8177/app.html', PED = process.env.PED || 'Red|2743';
const USU = process.env.USUARIO || 'luqui', ANCHO = Number(process.env.ANCHO || 390), OUT = process.env.OUT || '.';
const [HOJA, NUM] = PED.split('|');
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 900))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperar(pg, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { if (await pg.evaluate(fn, arg).catch(() => false)) return true; await T(250); } return false; }
/* La ficha se repinta mientras llegan datos: si el botón se reemplaza en el medio, se reintenta. */
async function tocar(pg, loc) {
  for (let i = 0; i < 4; i++) { try { return await tocar1(pg, loc); } catch (e) { if (i === 3) return 'error: ' + String(e.message).split('\n')[0]; await T(800); } }
}
async function tocar1(pg, loc) {
  if (!(await loc.count())) return 'no está';
  await loc.first().scrollIntoViewIfNeeded();
  const r = await loc.first().boundingBox(); if (!r) return 'sin caja';
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const h = await loc.first().elementHandle();
  const deb = await pg.evaluate(([x, y, t]) => { const e = document.elementFromPoint(x, y); return !!(e && t && (e === t || t.contains(e))); }, [x, y, h]);
  if (!deb) return 'tapado';
  if (ANCHO < 600) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
  return 'ok';
}

(async () => {
  const br = await pw.chromium.launch();
  const movil = ANCHO < 600;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
    window.__errs=[];window.addEventListener('error',function(e){window.__errs.push(String(e.message))});
    window.__confirms=[];window.confirm=function(m){window.__confirms.push(String(m));return true;};window.alert=function(m){window.__confirms.push('ALERT '+m);};` + sbses(process.env.SBSES, USU)
    + `;(function(){var f=window.fetch;window.__mandado=[];window.fetch=function(u,x){var s=String(u&&u.url||u);var m=String((x&&x.method)||'GET').toUpperCase();
        if(m!=='GET'&&x&&x.body&&!/_(pantalla|datos)$|permiso_base/.test(s)){try{window.__mandado.push({u:s.replace(/^https:\\/\\/[^/]+/,'').slice(0,60),body:JSON.parse(x.body)});}catch(e){}}return f.apply(this,arguments);};})();`);
  const pg = await ctx.newPage();
  const cons = []; pg.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await esperar(pg, () => typeof window.openOrdDetail === 'function' && typeof abrirEditorPedido === 'function' && D && Array.isArray(D.pedidos) && D.pedidos.length > 0, 60000);
  const ped = await pg.evaluate(([h, n]) => { const p = D.pedidos.filter((x) => x.h === h && String(x.n) === n)[0]; return p ? { p: p.p, es: p.es, tot: p.$ } : null; }, [HOJA, NUM]);
  if (!chk('el pedido ' + PED + ' está en el ERP', !!ped)) { await br.close(); process.exit(1); }
  await pg.evaluate(([h, n]) => window.openOrdDetail(h, n), [HOJA, NUM]);
  /* En la ficha de un Red no hay «Editar productos»: se va por «Ver en Pedidos», como lo hizo Lucas. */
  await esperar(pg, () => [].some.call(document.querySelectorAll('button'), (b) => /_ordGo\('pedidos'|_ordEditar/.test(b.getAttribute('onclick') || '') && b.offsetParent), 30000);
  const enFicha = pg.locator('button[onclick*="_ordEditar"]').filter({ visible: true });
  if (await enFicha.count()) chk('toque en «Editar productos» de la ficha', (await tocar(pg, enFicha)) === 'ok');
  else {
    chk('toque en «Ver en Pedidos»', (await tocar(pg, pg.locator('button[onclick*="_ordGo(\'pedidos\'"]').filter({ visible: true }))) === 'ok');
    const sel = 'button[onclick*="abrirEditorPedido(\'' + HOJA + '\',\'' + NUM + '\'"]';
    await esperar(pg, (s) => [].some.call(document.querySelectorAll(s), (b) => b.offsetParent), 40000, sel);
    chk('toque en «Editar productos» de la tarjeta', (await tocar(pg, pg.locator(sel).filter({ visible: true }))) === 'ok');
  }
  const llego = await esperar(pg, () => { const c = document.querySelector('.edc'); return !!(c && c.querySelector('.edc-pz.mia')); }, 40000);
  const edTxt = await pg.evaluate(() => { const e = document.querySelector('.ede-lista'); return e ? e.parentElement.innerText : ''; });
  if (!chk('la carne aparece en su sección, con sus piezas', llego, edTxt.slice(0, 600))) { await br.close(); process.exit(1); }
  /* Ningún «−/+» para la carne: los renglones de la lista común son solo de productos por unidad. */
  const filas = await pg.evaluate(() => [].map.call(document.querySelectorAll('.ede-lista .ede-f .ede-n'), (e) => e.innerText.split('\n')[0]));
  const conKg = await pg.evaluate(() => [].filter.call(document.querySelectorAll('.ede-lista .ede-f'), (f) => /asado|banderita|peceto|vac[ií]o|entra[ñn]a|colita|bife|lomo|matambre/i.test(f.innerText)).length);
  chk('la carne no tiene «−/+» de a 1 kg (' + filas.length + ' renglones por unidad: ' + filas.join(', ') + ')', conKg === 0, filas);
  /* Ningún número largo. */
  const largos = await pg.evaluate(() => (document.getElementById('drawer') || document.body).innerText.match(/\d+[.,]\d{4,}/g) || []);
  chk('ningún número con más de 3 decimales en la ficha y el editor', !largos.length, largos);
  await pg.evaluate(() => { window.__renders = []; ['render', 'renderPedidos', 'renderEditor', 'abrirEditorPedido', 'cancelarEditor', 'edCarneSoltar', 'edCarneTomar', '_edCarnePintar'].forEach((f) => { const o = window[f]; if (typeof o !== 'function') return; window[f] = function () { window.__renders.push(f + ' ' + Math.round(performance.now()) + ' ' + String(new Error().stack).split(String.fromCharCode(10)).slice(2, 6).map((x) => x.trim().replace(/https?:[^ )]*app.html[^:]*/, '')).join(' < ')); return o.apply(this, arguments); }; }); });
  /* Sacar la pieza (la primera «mía») y elegir otra del mismo corte. */
  const mia = await pg.evaluate(() => { const ed = Object.keys(window).filter((k) => /^_ed_/.test(k)).map((k) => window[k])[0]; const b = document.querySelector('.edc .edc-pz.mia'); const id = /'([^']+)'\)$/.exec(b.getAttribute('onclick'))[1]; const p = _carnePieza(id); return { id, abbr: p.abbr, peso: p.peso, uid: ed.uid }; });
  const kgAntes = await pg.evaluate((a) => { const ed = Object.keys(window).filter((k) => /^_ed_/.test(k)).map((k) => window[k])[0]; return ed.lineas.filter((l) => l.a === a)[0].q; }, mia.abbr);
  chk('toque en la × de la pieza ' + mia.id + ' (' + mia.peso + ' kg de ' + mia.abbr + ')', (await tocar(pg, pg.locator('.edc .edc-pz.mia').first())) === 'ok');
  await T(300);
  console.log('         renders:', JSON.stringify(await pg.evaluate(() => window.__renders), null, 1));
  console.log('         editor:', JSON.stringify(await pg.evaluate((uid) => { const b = document.getElementById(uid); const ed = window['_ed_' + uid]; return { existe: !!b, txt: b && b.innerText.slice(0, 700), carne: !!document.getElementById(uid + '-carne'), nEdc: document.querySelectorAll('[id$="-carne"]').length, oculto: b && b.classList.contains('hidden'), html: b && b.innerHTML.length, ed: !!ed, sol: ed && ed.pzSol, lin: ed && ed.lineas.filter((l) => l.kg).map((l) => [l.a, l.q]) }; }, mia.uid)));
  await pg.screenshot({ path: path.join(OUT, 'tras_sacar.png') });
  console.log('         selects:', JSON.stringify(await pg.evaluate(() => [].map.call(document.querySelectorAll('select.edc-sel'), (x) => ({ vis: !!x.offsetParent, n: x.options.length })))), JSON.stringify(await pg.evaluate(() => [].map.call(document.querySelectorAll('.edc'), (x) => x.innerText.slice(0, 300)))));
  const sel = pg.locator('.edc select.edc-sel').filter({ visible: true }).first();
  await sel.scrollIntoViewIfNeeded(); await sel.selectOption(mia.abbr); await T(400);
  const libres = await pg.evaluate((viejo) => [].map.call(document.querySelectorAll('.edc .edc-pz.libre'), (b) => /'([^']+)'\)$/.exec(b.getAttribute('onclick'))[1]).filter((x) => x !== viejo), mia.id);
  if (!chk('el corte ofrece otras piezas libres (' + libres.length + ')', libres.length > 0)) { await br.close(); process.exit(1); }
  const nueva = await pg.evaluate((id) => { const p = _carnePieza(id); return { id, peso: p.peso }; }, libres[0]);
  const i = await pg.evaluate((id) => [].findIndex.call(document.querySelectorAll('.edc .edc-pz.libre'), (b) => b.getAttribute('onclick').indexOf("'" + id + "'") > 0), nueva.id);
  chk('toque en la pieza ' + nueva.id + ' (' + nueva.peso + ' kg)', (await tocar(pg, pg.locator('.edc .edc-pz.libre').nth(i))) === 'ok');
  await T(400);
  const kgDesp = await pg.evaluate((a) => { const ed = Object.keys(window).filter((k) => /^_ed_/.test(k)).map((k) => window[k])[0]; return ed.lineas.filter((l) => l.a === a)[0].q; }, mia.abbr);
  const esperado = Math.round((kgAntes - mia.peso + nueva.peso) * 1000) / 1000;
  chk('los kilos salen de las piezas: ' + kgAntes + ' − ' + mia.peso + ' + ' + nueva.peso + ' = ' + esperado + ' (dice ' + kgDesp + ')', Math.abs(kgDesp - esperado) < 0.0005);
  const txtCarne = await pg.evaluate(() => document.querySelector('.edc').innerText);
  chk('la nueva pieza queda en el pedido y dice los kilos con 3 decimales', txtCarne.indexOf(String(esperado.toFixed(3)).replace('.', ',') + ' kg') >= 0, txtCarne.slice(0, 400));
  const largos2 = await pg.evaluate(() => (document.getElementById('drawer') || document.body).innerText.match(/\d+[.,]\d{4,}/g) || []);
  chk('sigue sin números largos', !largos2.length, largos2);
  const ancha = await pg.evaluate(() => [].filter.call(document.querySelectorAll('.edc *, .ede-lista *'), (e) => e.getBoundingClientRect().right > window.innerWidth + 1).length);
  chk('nada más ancho que la pantalla', ancha === 0, ancha);
  if (process.env.FOTOS) await pg.screenshot({ path: path.join(OUT, 'editar_carne_' + ANCHO + '.png') });
  const g = pg.locator('button[onclick*="guardarEditor"]').filter({ visible: true });
  chk('toque en «Guardar»', (await tocar(pg, g)) === 'ok');
  await T(2500);
  const mand = await pg.evaluate(() => window.__mandado.filter((m) => m.body && (m.body.action === 'editarPedido' || (m.body.p && m.body.p.action === 'editarPedido'))));
  const todos = mand.map((m) => m.body.p || m.body); console.log('         editarPedido x' + todos.length + ': ' + JSON.stringify(todos.map((b) => ({ previa: b.previa, piezas: b.piezas, n: b.lineas && b.lineas.length }))));
  const body = todos.filter((b) => !b.previa).pop() || null;
  chk('mandó editarPedido con la pieza que sale y la que entra (cortado por la guarda)', !!body && body.piezas && body.piezas.soltar.indexOf(mia.id) >= 0 && body.piezas.agregar.indexOf(nueva.id) >= 0,
    { body: body && body.piezas, mandado: await pg.evaluate(() => window.__mandado.map((m) => m.u + ' ' + JSON.stringify(m.body).slice(0, 200))), bloq: await pg.evaluate(() => window.__bloqueados) });
  chk('el resumen antes de guardar dijo la carne', (await pg.evaluate(() => window.__confirms.join(' | '))).indexOf('Carne:') >= 0, await pg.evaluate(() => window.__confirms));
  fs.writeFileSync(path.join(OUT, 'editar_carne.json'), JSON.stringify({ ped: PED, soltar: mia, agregar: nueva, kg: esperado, body }, null, 1));
  const errs = (await pg.evaluate(() => window.__errs || [])).concat(cons.filter((c) => !/Failed to load resource|net::ERR|favicon|cortado por la prueba/.test(c)));
  chk('cero errores de consola', !errs.length, errs.slice(0, 5));
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
