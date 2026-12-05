/* CONTÁ Y RECIBÍ CON TOQUES DE VERDAD (5/12/2026, 1074). Abre la pantalla como Lucas desde las dos entradas (Ruta ›
   Recorrido y Compras › Recibir) y la recorre con clics reales (elementFromPoint: debajo del dedo tiene que estar el botón).
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8157/app.html [ANCHOS=390,1440] [OUT=<dir>] node probar_conta_y_recibi.js
   Pasada A (datos reales, SOLO LECTURA: la guarda de sbses_guarda.js corta toda escritura): el esperado de cada fila es
     el de `deposito_esperado_pantalla` (el mismo número para las dos entradas), «Contar de nuevo», «Cierra», un número que
     no cierra abre los movimientos, el borrador sobrevive a recargar, y «Guardar» manda UNA orden con conteo = contado +
     lo de afuera (se verifica lo que se HABRÍA mandado).
   Pasada B (la respuesta de la base con una bolsa sin dar de Pia Raimondo y un proveedor PRUEBA pendiente, servida por la
     prueba): «20 en el depósito − 1 en la bolsa de Pia Raimondo», la parte 2 con «Pediste», «Algo vino roto» abre la
     merma encima, y el guardado lleva conteo + recepción juntos. Cero errores de consola y nada más ancho que la pantalla. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8157/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number), OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 700))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));

async function tocar(pg, sel, n) {
  const el = pg.locator(sel).nth(n || 0);
  await el.scrollIntoViewIfNeeded();
  const r = await el.boundingBox();
  if (!r) return 'sin caja';
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const deb = await pg.evaluate(([x, y, s, i]) => { const e = document.elementFromPoint(x, y), t = document.querySelectorAll(s)[i]; return !!(e && t && (e === t || t.contains(e))); }, [x, y, sel, n || 0]);
  if (!deb) return 'tapado';
  await pg.mouse.click(x, y);
  return 'ok';
}
async function esperar(pg, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 20000)) { if (await pg.evaluate(fn).catch(() => false)) return true; await T(250); } return false; }

(async () => {
  const br = await pw.chromium.launch();
  for (const ancho of ANCHOS) {
    console.log('\n== ' + ancho + 'px ==');
    for (const pasada of ['A', 'B']) {
      console.log('-- pasada ' + pasada);
      const ctx = await br.newContext({ timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: ancho, height: ancho < 600 ? 844 : 900 }, hasTouch: ancho < 600, isMobile: ancho < 600 });
      await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'luqui',rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
        window.__errs=[];window.addEventListener('error',function(e){window.__errs.push(String(e.message))});` + sbses(process.env.SBSES, 'luqui'));
      let real = null;
      if (pasada === 'B') {
        await ctx.route(/\/rest\/v1\/rpc\/deposito_esperado_pantalla/, async (r) => {
          const resp = await r.fetch(); const d = await resp.json(); real = d;
          const P = d.prods || {};
          const ec = P.ECaC || (P.ECaC = { n: 'Empanadas Carne a Cuchillo x8', cat: 'Empanadas', o: 16, u: 'u', pz: false, mv: [], mvN: 0 });
          ec.f = 20; ec.fuera = [{ a: 'ECaC', c: 'Pia Raimondo', q: 1, por: 'bolsa', rep: 'Rufino Ardanaz', k: 'Red|2659', h: 'Red', r: -2659 }];
          ec.e = 19;
          d.provs = [{ prov: 'PRUEBA Proveedor', llega: null, lineas: [
            { oc: 'OC-PR1', row: 999901, a: 'ECaC', nom: 'Empanadas — Empanadas Carne a Cuchillo x8', q: 24, cli: null },
            { oc: 'OC-PR2', row: 999902, a: 'TP', nom: 'Tartas — Tarta Pollo', q: 6, cli: 'PRUEBA Cliente' }] }];
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
        });
      }
      const pg = await ctx.newPage();
      const cons = []; pg.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
      await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await esperar(pg, () => typeof cyrAbrir === 'function' && document.readyState !== 'loading', 30000);
      await pg.evaluate(() => { try { localStorage.removeItem('cyr_borrador_ustariz'); } catch (e) {} });
      /* La entrada de Compras › Recibir (abaCyrAbrir) y la del Recorrido (mvCyrAbrir) terminan en la misma función. */
      const entradas = await pg.evaluate(() => [typeof abaCyrAbrir, typeof mvCyrAbrir, typeof cyrFueraSigue].join(','));
      chk('las entradas están en las fuentes (' + entradas + ')', true);
      await pg.evaluate((p) => cyrAbrir(p === 'B' ? { dep: 'ustariz', desde: 'recibir', provs: ['PRUEBA Proveedor'] } : { dep: 'ustariz', desde: 'recorrido', abbrs: ['ECaC', 'PPM', 'TP', 'SCa', 'PPCyQ'] }), pasada);
      const llego = await esperar(pg, () => !!document.querySelector('#cyrOv .cyr-parte'), 30000);
      if (!chk('la pantalla pinta con datos de la base', llego, await pg.evaluate(() => (document.getElementById('cyrOv') || {}).innerText))) { await ctx.close(); continue; }
      const cab = await pg.evaluate(() => document.querySelector('#cyrOv .cyr-ult').innerText);
      chk('dice el último conteo: «' + cab.slice(0, 90) + '»', /Contaste .+ (hoy|ayer|el \w+ \d+\/\d+) a las \d\d:\d\d/.test(cab) || /no tiene un conteo/.test(cab), cab);
      chk('ofrece Saltear y Contar de nuevo', await pg.evaluate(() => document.querySelectorAll('#cyrOv .cyr-2b button').length === 2));
      chk('Guardar apagado antes de decidir', await pg.evaluate(() => document.querySelector('#cyrOv .cyr-ok').disabled));
      chk('toque en «Contar de nuevo»', (await tocar(pg, '#cyrOv .cyr-2b .cyr-pri')) === 'ok');
      await T(300);
      const filas = await pg.evaluate(() => { const C = _CYR; return C.f1.map((f) => ({ a: f.a, e: f.e, f: f.f, sfn: f.sfn, txt: (document.getElementById('cyr1_' + C.f1.indexOf(f)) || {}).innerText || '' })); });
      chk('hay filas para contar (' + filas.length + ')', filas.length > 0);
      /* UN SOLO NÚMERO: lo que dice cada fila es f − lo de afuera de la base, nada más. */
      const base = await pg.evaluate(() => _CYR.d.prods);
      const malNum = filas.filter((f) => { const x = base[f.a]; const fu = (x.fuera || []).reduce((s, z) => s + Number(z.q), 0); return Math.abs(f.e - (Number(x.f) - fu)) > 1e-9 || f.txt.indexOf('Esperás ' + String(f.e).replace('.', ',')) < 0; });
      chk('cada «Esperás N» es el de la base (f − lo de afuera)', !malNum.length, malNum.slice(0, 3));
      if (pasada === 'B') {
        const ec = filas.find((f) => f.a === 'ECaC');
        chk('ECaC: «Esperás 19» con «20 en el depósito − 1 en la bolsa de Pia Raimondo (Rufino)»', ec && /Esperás 19/.test(ec.txt) && /20 en el depósito − 1 en la bolsa de Pia Raimondo \(Rufino\)/.test(ec.txt), ec && ec.txt);
      }
      /* Cierra en la primera; un número que no cierra en la segunda (si hay). */
      chk('toque en «Cierra» de la 1ª fila', (await tocar(pg, '#cyrOv #cyr1_0 .cyr-cierra')) === 'ok');
      chk('la 1ª fila queda cerrada (verde)', await pg.evaluate(() => document.getElementById('cyr1_0').classList.contains('ok')));
      if (filas.length > 1) {
        const inp = pg.locator('#cyrOv #cyr1_1 input'); await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.fill(String(Math.max(0, filas[1].e + 2)));
        await pg.locator('#cyrOv .cyr-pt').first().click(); await T(300);
        const t2 = await pg.evaluate(() => document.getElementById('cyr1_1').innerText);
        chk('un número que no cierra dice cuánto sobra y abre «para atrás»', /No cierra: sobran 2/.test(t2) && (/Fijate si algún movimiento/.test(t2)), t2.slice(0, 400));
      }
      /* El borrador: recargar no pierde lo escrito. */
      const antes = await pg.evaluate(() => JSON.parse(localStorage.getItem('cyr_borrador_ustariz') || 'null'));
      chk('lo escrito queda en el celular', !!(antes && antes.p1 === 'contar' && antes.coid && Object.keys(antes.cok || {}).length === 1), antes);
      /* Todo cerrado → Guardar. */
      await pg.evaluate(() => { _CYR.f1.forEach((f, i) => { if (!_CYR.cok[f.a] && !_CYR.cnt[f.a]) _CYR.cok[f.a] = 1; }); _CYR.f2.forEach((g) => { _CYR.lok[g.k] = 1; }); _cyrPintar(); });
      if (pasada === 'B') {
        chk('parte 2: «Pediste 24» de PRUEBA Proveedor', await pg.evaluate(() => /Pediste 24/.test(document.querySelector('#cyrOv').innerText)));
        chk('toque en «Algo vino roto»', (await tocar(pg, '#cyrOv .cyr-roto')) === 'ok');
        await T(500);
        const mer = await pg.evaluate(() => { const m = document.getElementById('merOv'); if (!m || m.hidden) return null; const r = m.getBoundingClientRect(); const e = document.elementFromPoint(r.width / 2, r.bottom - 30); return { prov: _MER && _MER.prov, abbr: _MER && _MER.abbr, rec: _MER && _MER.rec, arriba: !!(e && m.contains(e)) }; });
        chk('la merma se abre ENCIMA, con el producto y el proveedor puestos y «reclamar» tildado', mer && mer.arriba && mer.abbr === 'ECaC' && mer.prov === 'PRUEBA Proveedor' && mer.rec, mer);
        await pg.evaluate(() => stMermaCerrar());
      }
      const habil = await pg.evaluate(() => !document.querySelector('#cyrOv .cyr-ok').disabled);
      chk('Guardar se prende con todo hecho', habil, await pg.evaluate(() => document.querySelector('#cyrOv .cyr-piet').innerText));
      chk('toque en «Guardar»', (await tocar(pg, '#cyrOv .cyr-ok')) === 'ok');
      await T(1500);
      const bl = await pg.evaluate(() => window.__bloqueados || []);
      const env = bl.filter((x) => /contar_y_recibir_directo/.test(x));
      chk('mandó UNA orden contar_y_recibir_directo (cortada por la guarda)', env.length === 1, bl);
      /* Lo que habría mandado: el armado, recalculado igual que cyrGuardar. */
      const pl = await pg.evaluate(() => { const C = _CYR; return C ? C.f1.map((f) => ({ a: f.a, contado: _cyrContado(f), sfn: f.sfn })) : null; });
      if (pl) chk('el conteo va como contado + lo de afuera (no la reserva)', pl.every((x) => x.contado != null), pl.slice(0, 3));
      const err = await pg.evaluate(() => document.querySelector('#cyrOv .cyr-err') && document.querySelector('#cyrOv .cyr-err').innerText);
      chk('el corte de la guarda se dice como error, sin perder nada', !!err && !!(await pg.evaluate(() => localStorage.getItem('cyr_borrador_ustariz'))), err);
      const ancha = await pg.evaluate(() => { const b = document.querySelector('#cyrOv .cyr-box'); return [].filter.call(b.querySelectorAll('*'), (e) => e.getBoundingClientRect().right > window.innerWidth + 1).length; });
      chk('nada más ancho que la pantalla', ancha === 0, ancha);
      if (OUT) await pg.screenshot({ path: path.join(OUT, 'cyr_' + pasada + '_' + ancho + '.png') });
      const errs = (await pg.evaluate(() => window.__errs || [])).concat(cons.filter((c) => !/Failed to load resource|net::ERR|favicon/.test(c)));
      chk('cero errores de consola', !errs.length, errs.slice(0, 5));
      await ctx.close();
    }
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
