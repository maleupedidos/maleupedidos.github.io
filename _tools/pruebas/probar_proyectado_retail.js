/* LA TARJETA PROYECTADO DE INICIO › VENTAS RETAIL (29/11/2026, encargo L). Sale SOLO si en el período elegido queda algo
   por entregar (no cancelado, sin entregar, con fecha de entrega en el período); si no, no sale y la grilla queda en 4.
   Entra como el ROBOT (modo ensayo: todo POST que escribe se corta), a 390 (WebKit con toque; MOTOR=chromium si no abre).
   Para cada período (semana en curso, semana anterior, mes en curso, mes anterior) cuenta lo pendiente por su cuenta,
   sin las funciones del ERP, y exige: tarjeta ⇔ hay pendiente, y monto = Facturado + pendiente. Después le suma a
   D.pedidos un pedido Home de PRUEBA sin entregar con fecha de hoy (solo en memoria) y exige que aparezca con +$12.345.
     PW=<playwright-core> BASE=http://localhost:8187/app.html OUT=<dir> node probar_proyectado_retail.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', OUT = process.env.OUT || os.tmpdir(), MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
/* Lee la tarjeta y cuenta lo pendiente del período a mano (misma definición que pidió el Organizador). */
const LEER = (k) => {
  rtPer(k);
  const P = _rtPeriodo(k, new Date()), iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let hasta = P.h;   /* el período en curso se mira hasta su último día, no hasta hoy */
  if (P.tipo === 'sem' && P.sem) hasta = iso(P.sem.hasta); else if (P.tipo === 'mes') hasta = iso(new Date(P.desde.getFullYear(), P.desde.getMonth() + 1, 0));
  let n = 0, f = 0;
  (D.pedidos || []).forEach((p) => {
    if (!p || p.hist || p.es === 'Cancelado' || p.es === 'Entregado') return;
    if (p.h === 'Red' && String(p.ev || '').trim() === 'Entregado') return;
    if (['Home', 'Pilar', 'Clubes', 'Red', 'B2B'].indexOf(p.h) < 0 || !String(p.c || '').trim() || !(Number(p.$) > 0)) return;
    const dia = String(p.dee || '').slice(0, 10); if (!/^\d{4}-\d\d-\d\d$/.test(dia) || dia < P.d || dia > hasta) return;
    n++; f += Number(p.$);
  });
  const box = document.getElementById('hRetail'), num = (s) => Number(String(s || '').replace(/[^\d]/g, '')) || 0;
  const ks = box ? [].slice.call(box.querySelectorAll('.rt-kpis > .rt-k')) : [], pr = box && box.querySelector('.rt-k.proy');
  const kv = (el) => el ? num(el.querySelector('.rt-kv').textContent.split('\n')[0]) : 0;
  const rects = ks.map((e) => e.getBoundingClientRect()), grid = box && box.querySelector('.rt-kpis');
  /* sin hueco: cada fila de la grilla llena el ancho (la última tarjeta termina donde termina la grilla) */
  const gr = grid ? grid.getBoundingClientRect() : null, filas = {};
  rects.forEach((r) => { const y = Math.round(r.top); filas[y] = Math.max(filas[y] || 0, Math.round(r.right)); });
  const huecos = gr ? Object.keys(filas).filter((y) => Math.abs(filas[y] - Math.round(gr.right)) > 2).length : -1;
  return { k, d: P.d, h: hasta, pendN: n, pendF: f, hayKpis: !!grid, cards: ks.length, proy: !!pr, proyV: kv(pr), fact: kv(ks[0]),
    clase: grid ? grid.className : '', huecos, filas: Object.keys(filas).length, txt: pr ? pr.innerText.replace(/\s+/g, ' ') : '',
    igual: /igual a lo facturado/.test(box ? box.textContent : ''), scrollW: document.documentElement.scrollWidth };
};
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    await pg.evaluate(() => go('inicio')); await T(2500);
    const hoy = new Date(), ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const semK = await pg.evaluate(() => 's:' + _rtPeriodo('sem', new Date()).sem.k), semAntK = await pg.evaluate(() => _rtMover('sem', new Date(), -1));
    const per = [semK, semAntK, 'm:' + ym(hoy), 'm:' + ym(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1))];
    let vistos = { con: 0, sin: 0 };
    for (const k of per) {
      const r = await pg.evaluate(LEER, k);
      console.log('\n  ' + k + ' (' + r.d + ' → ' + r.h + '): pendiente ' + r.pendN + ' · $' + r.pendF + ' · facturado $' + r.fact + ' · tarjeta ' + (r.proy ? '$' + r.proyV : 'no') + ' · ' + r.cards + ' tarjetas en ' + r.filas + ' filas');
      if (!r.hayKpis) { console.log('       (período sin entregas: no hay tarjetas, nada que mirar)'); continue; }
      vistos[r.pendN > 0 ? 'con' : 'sin']++;
      chk(k + ': tarjeta ⇔ queda algo por entregar', r.proy === (r.pendN > 0), r);
      if (r.proy) chk(k + ': monto = facturado + pendiente', r.proyV === r.fact + r.pendF, r);
      chk(k + ': nunca dice «igual a lo facturado»', !r.igual, r);
      chk(k + ': grilla sin hueco y en 390 (' + r.clase + ')', r.huecos === 0 && r.scrollW <= 390 && (r.proy ? r.cards === 5 : r.cards === 4 && /rt-kpis4/.test(r.clase)), r);
    }
    console.log('\n  === con un pedido Home de PRUEBA sin entregar, hoy (solo en memoria) ===');
    const base = await pg.evaluate(LEER, semK);
    await pg.evaluate(() => { const d = new Date(), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      D.pedidos.push({ k: 'Home|999999', n: '999999', h: 'Home', c: 'Prueba Proyectado', $: 12345, co: 5000, es: 'Pendiente', ep: 'No Cobrado', dee: iso, fe: iso, p: [] }); });
    const r = await pg.evaluate(LEER, semK);
    console.log('       tarjeta: «' + r.txt + '»');
    if (r.hayKpis) {
      chk('inyectado: la tarjeta aparece', r.proy, r);
      chk('inyectado: monto = facturado + pendiente previo + 12.345', r.proyV === r.fact + base.pendF + 12345 && r.pendF === base.pendF + 12345, { r, antes: base.pendF });
      chk('inyectado: 5 tarjetas sin hueco, en 390', r.cards === 5 && r.huecos === 0 && r.scrollW <= 390, r);
      await pg.evaluate(() => document.getElementById('hRetail').scrollIntoView());
      await pg.screenshot({ path: path.join(OUT, 'proyectado_390.png') });
    } else console.log('       (la semana no tiene entregas: sin tarjetas)');
    await pg.evaluate(() => { D.pedidos = D.pedidos.filter((p) => p.n !== '999999'); });
    await pg.evaluate(LEER, semK);
    await pg.evaluate(() => document.getElementById('hRetail').scrollIntoView());
    await pg.screenshot({ path: path.join(OUT, 'sin_proyectado_390.png') });
    chk('se miró al menos un período SIN pendiente (' + vistos.sin + ') y uno CON (' + (vistos.con + 1) + ', contando el inyectado)', vistos.sin > 0 && (vistos.con + (r.proy ? 1 : 0)) > 0, vistos);
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
