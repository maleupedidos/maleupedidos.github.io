/* RECIBIR DEL VIERNES, PROVEEDOR POR PROVEEDOR, CON LOS DATOS REALES (10/12/2026, Organizador: «Compras a la perfección»).
     PW=<playwright-core> SBSES_LUQUI=<sesion.json> SBSES_TADEO=<sesion.json> BASE=http://localhost:8177/app.html
       [RELOJ=2026-12-11T10:00:00-03:00] [ANCHO=390] [OUT=<dir>] [PROVS=Sevuchitas,…] [LLEGA=Cho:0,Mor:3]
       [QUIEN=Cuverry:tadeo] [CONTAR=Sevuchitas] node probar_recibir_viernes.js
   Con el reloj del viernes, como Lucas (y Cuverry como Tadeo), entra a Compras › Recibir, toca el proveedor, abre
   «Contá y recibí» y recibe con toques de verdad: «Cierra» en cada renglón o el número de LLEGA (por sigla). Compara lo
   pedido de la pantalla con las OC de la base y anota lo que HABRÍA mandado (`contar_y_recibir_directo`), que la guarda
   corta: nada llega a la base. Lo anotado se escribe en OUT/recibir_viernes.json para correrlo en seco
   (estancias/scripts/diagnostico/seco_recibir_viernes.py). Sin nombres de clientes en este archivo (repo público). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8177/app.html';
const RELOJ = process.env.RELOJ || '2026-12-11T10:00:00-03:00', ANCHO = Number(process.env.ANCHO || 390), OUT = process.env.OUT || '.';
const PROVS = String(process.env.PROVS || 'Sevuchitas,Bernardo Pisano,Le Unike,Claudia Polito,Cuverry,Carmín y Fuegos').split(',');
const LLEGA = {}; String(process.env.LLEGA || 'Cho:0,Mor:3').split(',').filter(Boolean).forEach((x) => { const [a, n] = x.split(':'); LLEGA[a] = n; });
const QUIEN = {}; String(process.env.QUIEN || 'Cuverry:tadeo').split(',').filter(Boolean).forEach((x) => { const [p, u] = x.split(':'); QUIEN[p] = u; });
const CONTAR = String(process.env.CONTAR || 'Sevuchitas').split(',');
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 900))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperar(pg, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { if (await pg.evaluate(fn, arg).catch(() => false)) return true; await T(250); } return false; }
/* Un repintado (llega el catálogo, las compras, lo de las bolsas) puede reemplazar el botón justo antes del toque: se
   reintenta con el elemento nuevo, como haría un dedo que vuelve a tocar. */
async function tocar(pg, sel, n) {
  for (let i = 0; i < 4; i++) {
    try { return await tocar1(pg, sel, n); } catch (e) { if (!/not attached|detached/i.test(e.message) || i === 3) throw e; await T(400); }
  }
}
async function tocar1(pg, sel, n) {
  const el = pg.locator(sel).nth(n || 0);
  if (!(await el.count())) return 'no está';
  await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox(); if (!r) return 'sin caja';
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const deb = await pg.evaluate(([x, y, s, i]) => { const e = document.elementFromPoint(x, y), t = document.querySelectorAll(s)[i]; return !!(e && t && (e === t || t.contains(e))); }, [x, y, sel, n || 0]);
  if (!deb) return 'tapado';
  if (ANCHO < 600) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
  return 'ok';
}
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

(async () => {
  const br = await pw.chromium.launch();
  const lote = [];
  for (const prov of PROVS) {
    const usu = QUIEN[prov] || 'luqui', ses = usu === 'tadeo' ? process.env.SBSES_TADEO : process.env.SBSES_LUQUI;
    console.log('\n== ' + prov + ' (como ' + usu + ', ' + ANCHO + 'px) ==');
    const movil = ANCHO < 600;
    const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
      movil ? { viewport: { width: ANCHO, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ANCHO, height: 900 } }));
    await ctx.clock.install({ time: new Date(RELOJ) });
    await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(usu)},rol:'admin',nombre:${JSON.stringify(usu === 'tadeo' ? 'Tadeo Ustariz' : 'Lucas Moresco')},ts:Date.now()}));localStorage.removeItem('cyr_borrador_ustariz');}catch(e){}
      window.__errs=[];window.addEventListener('error',function(e){window.__errs.push(String(e.message))});
      window.confirm=function(){return true;};window.alert=function(m){window.__errs.push('ALERT '+m);};` + sbses(ses, usu)
      /* Después de la guarda: anota el cuerpo ENTERO de lo que se habría mandado (la guarda solo guarda 90 letras). */
      + `;(function(){var f=window.fetch;window.__mandado=[];window.fetch=function(u,x){var s=String(u&&u.url||u);var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
          if(r&&!/_(pantalla|datos)$/.test(r[1])&&x&&x.body){try{window.__mandado.push({rpc:r[1],body:JSON.parse(x.body)});}catch(e){}}
          /* El servidor vive en HOY: con el reloj del viernes, «en curso» se fuerza (la función lo acepta). */
          if(r&&r[1]==='deposito_esperado_pantalla'&&${process.env.EN_CURSO === '0' ? 'false' : 'true'}&&x&&x.body){try{var bb=JSON.parse(x.body);bb.p=Object.assign({},bb.p,{en_curso:true});x=Object.assign({},x,{body:JSON.stringify(bb)});arguments[1]=x;}catch(e){}}
          /* DEOC=a:n,…: lo que «ya se fue en bolsas» de una compra sin recibir, para ver cómo lo dice la pantalla. */
          var DEOC=${JSON.stringify(process.env.DEOC || '')};
          if(r&&r[1]==='compras_llegadas_pantalla'&&DEOC){return f.apply(this,arguments).then(function(res){return res.clone().json().then(function(j){j=j||{};j.deOC=j.deOC||{};DEOC.split(',').forEach(function(z){var q=z.split(':');j.deOC[q[0]]=Number(q[1]);});return new Response(JSON.stringify(j),{status:200,headers:{'Content-Type':'application/json'}});});});}
          return f.apply(this,arguments);};})();`);
    const pg = await ctx.newPage();
    const cons = []; pg.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await esperar(pg, () => typeof cyrAbrir === 'function' && typeof window.go === 'function', 40000);
    await pg.evaluate(() => window.go('busqueda'));
    await esperar(pg, () => typeof window.abaRecibirIr === 'function' || typeof abaSwitchTab === 'function', 30000);
    await pg.evaluate((p) => { (window.abaRecibirIr || function (x) { _abaHjSel = x; abaSwitchTab('recibir'); })(p); }, prov);
    const hay = await esperar(pg, () => { const b = document.getElementById('recibirList'), bu = window.__abaBusqueda && window.__abaBusqueda(); return b && bu && bu.ts && /Recibir de|No hay nada/.test(b.innerText); }, 60000);
    const cab = await pg.evaluate(() => { const b = document.querySelector('#recibirList .hj-cab'); return b ? b.innerText : (document.getElementById('recibirList') || {}).innerText; });
    if (!chk('Compras › Recibir muestra «Recibir de ' + prov + '»', hay && norm(cab).indexOf(norm('Recibir de ' + prov)) >= 0, cab)) {
      /* Puede estar en otra solapa de proveedor: tocarla. */
      const i = await pg.evaluate((p) => [].findIndex.call(document.querySelectorAll('#recibirList .hj-prov'), (b) => b.innerText.indexOf(p) === 0), prov);
      if (i >= 0) { await tocar(pg, '#recibirList .hj-prov', i); await T(500); }
    }
    chk('toque en «Contá y recibí»', (await tocar(pg, '#recibirList .hj-conf')) === 'ok');
    const llego = await esperar(pg, () => !!document.querySelector('#cyrOv .cyr-parte') && _CYR && _CYR.d, 40000);
    if (!chk('la pantalla trae el depósito de la base', llego, await pg.evaluate(() => (document.getElementById('cyrOv') || {}).innerText || ''))) { await ctx.close(); continue; }
    /* Parte 1: el primero cuenta (Cierra en todo); los demás saltean («ya está contado»). */
    const cuenta = CONTAR.indexOf(prov) >= 0;
    const b2 = await pg.evaluate(() => document.querySelectorAll('#cyrOv .cyr-2b button').length);
    if (b2) chk(cuenta ? 'toque en «Contar de nuevo»' : 'toque en «Saltear, ya está contado»', (await tocar(pg, cuenta ? '#cyrOv .cyr-2b .cyr-pri' : '#cyrOv .cyr-2b .cyr-sec')) === 'ok');
    else if (!cuenta) { const l = await pg.locator('#cyrOv .cyr-link').count(); if (l) await tocar(pg, '#cyrOv .cyr-link'); }
    await T(300);
    /* Lo pedido de la pantalla contra las OC de la base (la misma respuesta, `provs`). */
    const f2 = await pg.evaluate(() => _CYR.f2.map((g) => ({ k: g.k, prov: g.prov, a: g.a, n: g.n, q: g.q, ocs: g.ocs })));
    const base = await pg.evaluate((p) => { const v = (_CYR.d.provs || []).filter((x) => x.prov === p)[0]; return v ? v.lineas.reduce((s, l) => s + Number(l.q), 0) : null; }, prov);
    const pant = f2.filter((g) => g.prov === prov).reduce((s, g) => s + g.q, 0);
    chk('«Pediste» de ' + prov + ' suma ' + pant + ' = las OC «Pedido» de la base (' + base + ')', base !== null && pant === base && f2.length > 0, f2);
    chk('solo entra ' + prov + ' (no otro proveedor)', f2.every((g) => g.prov === prov), f2.map((g) => g.prov));
    if (cuenta) {
      const n1 = await pg.evaluate(() => _CYR.f1.length);
      for (let i = 0; i < n1; i++) { const r = await tocar(pg, '#cyrOv #cyr1_' + i + ' .cyr-cierra'); if (r !== 'ok') { chk('Cierra de lo que había, fila ' + i, false, r); break; } }
    }
    /* Parte 2: Cierra, o el número de LLEGA. */
    for (let i = 0; i < f2.length; i++) {
      const g = f2[i];
      if (LLEGA[g.a] !== undefined) {
        const inp = pg.locator('#cyrOv #cyr2_' + i + ' input'); await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.fill(LLEGA[g.a]);
        await pg.locator('#cyrOv .cyr-pt').first().click(); await T(250);
        const t = await pg.evaluate((i) => document.getElementById('cyr2_' + i).innerText, i);
        chk(g.n + ': llegaron ' + LLEGA[g.a] + ' de ' + g.q, true);
        if (Number(LLEGA[g.a]) < g.q) chk('dice que faltan ' + (g.q - Number(LLEGA[g.a])) + ' y que se paga lo que llegó', new RegExp('Faltan ' + (g.q - Number(LLEGA[g.a]))).test(t), t);
      } else {
        const r = await tocar(pg, '#cyrOv #cyr2_' + i + ' .cyr-cierra');
        if (r !== 'ok') chk('Cierra de ' + g.n, false, r);
      }
    }
    if (process.env.DEOC) {
      const ya = await pg.evaluate(() => [...document.querySelectorAll('#cyrOv .cyr-bolsas')].map((e) => e.closest('.cyr-f').querySelector('.cyr-fn').textContent + ' → ' + e.textContent));
      const esp = process.env.DEOC.split(',').filter((z) => f2.some((g) => g.a === z.split(':')[0])).length;
      chk('dice lo que ya se fue en bolsas (' + esp + ' productos): ' + ya.join(' | '), ya.length === esp && ya.every((t) => /Ya se (fue|fueron) .* al depósito entran \d/.test(t)), ya);
    }
    const sinStock = await pg.evaluate(() => [...document.querySelectorAll('#cyrOv .cyr-de')].filter((e) => /Incluye lo de .*Stock/i.test(e.textContent)).length);
    chk('no dice «Incluye lo de Tadeo — Stock»', sinStock === 0, sinStock);
    const pie = await pg.evaluate(() => document.querySelector('#cyrOv .cyr-piet').innerText);
    const habil = await pg.evaluate(() => !document.querySelector('#cyrOv .cyr-ok').disabled);
    chk('Guardar se prende («' + pie + '»)', habil, pie);
    const ancha = await pg.evaluate(() => { const b = document.querySelector('#cyrOv .cyr-box'); return [].filter.call(b.querySelectorAll('*'), (e) => e.getBoundingClientRect().right > window.innerWidth + 1).map((e) => e.className).slice(0, 5); });
    chk('nada más ancho que la pantalla', !ancha.length, ancha);
    if (process.env.FOTOS) await pg.screenshot({ path: path.join(OUT, 'recibir_' + norm(prov).replace(/[^a-z]+/g, '_') + '_' + ANCHO + '.png'), fullPage: false });
    chk('toque en «Guardar»', (await tocar(pg, '#cyrOv .cyr-ok')) === 'ok');
    await T(1500);
    const mand = await pg.evaluate(() => window.__mandado.filter((m) => m.rpc === 'contar_y_recibir_directo'));
    if (chk('mandó UNA contar_y_recibir_directo (cortada por la guarda: nada llegó a la base)', mand.length === 1, await pg.evaluate(() => window.__bloqueados))) {
      const p = mand[0].body.p;
      const recs = p.recepciones || [];
      chk('la recepción es de ' + prov + ' y lleva ' + f2.length + ' renglones', recs.length === 1 && recs[0].prov === prov && recs[0].groups.length === f2.length, recs);
      lote.push({ prov, usu, p, f2 });
    }
    const errs = (await pg.evaluate(() => window.__errs || [])).concat(cons.filter((c) => !/Failed to load resource|net::ERR|favicon|cortado por la prueba/.test(c)));
    chk('cero errores de consola', !errs.length, errs.slice(0, 5));
    await ctx.close();
  }
  await br.close();
  fs.writeFileSync(path.join(OUT, 'recibir_viernes.json'), JSON.stringify(lote, null, 1));
  console.log('\n' + ok + ' ok · ' + mal + ' MAL   (lo anotado: ' + path.join(OUT, 'recibir_viernes.json') + ')');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
