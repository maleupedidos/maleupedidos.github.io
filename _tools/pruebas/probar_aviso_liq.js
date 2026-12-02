/* EL AVISO DE LIQUIDACIONES DE RED EN INICIO (2/12/2026, 990). Sesión de admin de prueba, toda escritura cortada.
 *   PW=<playwright-core> SES_ADMIN=<sesion.json> [BASE=http://localhost:8165/app.html] [MOTOR=webkit|chromium] node _tools/pruebas/probar_aviso_liq.js
 * Mira que el aviso salga de la base (una tarjeta por representante, un renglón por LQ con lo compensado y lo transferido
 * separados), que no diga «rindió» ni pegue lo compensado con la cuenta, que «Ya verifiqué» llame a
 * red_liq_verificar_directo con los ids y lo saque al instante, y que si la base no lo guarda vuelva y lo diga.
 * Depende de que haya alguna LQ pagada en las últimas 48 h sin verificar: sin eso dice «sin caso» y sale con 2. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const src = fs.readFileSync(path.join(__dirname, 'escanear_claves_cuenta.js'), 'utf8');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const INIT = eval(src.slice(src.indexOf('const INIT = ') + 'const INIT = '.length, src.indexOf('const LEER')).trim().replace(/;$/, ''));
const BASE = process.env.BASE || 'http://localhost:8165/app.html', MOTOR = process.env.MOTOR || 'webkit';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw[MOTOR].launch();
  const ctx = await br.newContext(MOTOR === 'webkit' ? { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { viewport: { width: 1350, height: 900 } });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function', null, { timeout: 120000 });
  await pg.evaluate(() => go('inicio'));
  await pg.waitForFunction(() => document.querySelector('#liqAvisos .liq-av'), null, { timeout: 30000 }).catch(() => {});
  /* Los nombres de las cuentas (989) llegan a los ~3 s del arranque: en un celular sin copia, el aviso se pinta antes con
     la clave y se repinta cuando llegan. Se lee después de eso (y se dice si se repintó). */
  await pg.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('mc_ctanoms') || 'null'); } catch (e) { return false; } }, null, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(800);
  const L = await pg.evaluate(() => [].map.call(document.querySelectorAll('#liqAvisos .liq-av'), (c) => ({ t: c.innerText.replace(/\s+/g, ' ').trim(), ids: (c.querySelector('.liq-av-ok') || {}).getAttribute && c.querySelector('.liq-av-ok').getAttribute('data-ids') })));
  console.log('       ' + JSON.stringify(L).slice(0, 900));
  if (!L.length) { console.log('sin caso: no hay liquidaciones de las últimas 48 h sin verificar'); await br.close(); process.exit(2); }
  chk('una tarjeta por representante (' + L.length + ')', new Set(L.map((x) => x.t.split(' Le pagamos')[0])).size === L.length, L);
  chk('ninguna dice «rindió» ni «compensado con su quincena · Galicia»', L.every((x) => !/rindió|quincena · /.test(x.t)), L);
  chk('cada renglón empieza con el id de la LQ, la fecha y el total', L.every((x) => (x.ids || '').split(',').every((id) => new RegExp(id + ' · \\d{2}/\\d{2} \\d{2}:\\d{2} · \\$').test(x.t))), L);
  const lou = L.find((x) => /LQ-0013/.test(x.ids || ''));
  if (lou) {
    chk('LQ-0013: «$100.000 compensado con el efectivo de Jaime #2593 + $101.100 por Galicia ($10 de redondeo)»', /\$100\.000 compensado con el efectivo de Jaime #2593 \+ \$101\.100 por Galicia \(\$10 de redondeo\)/.test(lou.t), lou.t);
    chk('LQ-0014 en la misma tarjeta: «$13.827 por Galicia · Ajuste escala…»', /LQ-0014 · 01\/12 13:06 · \$13\.827/.test(lou.t) && /\$13\.827 por Galicia · Ajuste escala/.test(lou.t), lou.t);
    chk('arriba el total de las dos: «Le pagamos $214.937 en 2 liquidaciones»', /Le pagamos \$214\.937 en 2 liquidaciones/.test(lou.t), lou.t);
  }
  // «Ya verifiqué» con la escritura cortada por la prueba: se saca al instante, vuelve y lo dice.
  const b = pg.locator('#liqAvisos .liq-av-ok').first();
  /* La escritura cortada contesta enseguida y la tarjeta vuelve: se mide el MÍNIMO desde el toque, no el de después. */
  await pg.evaluate(() => { window.__liqMin = document.querySelectorAll('#liqAvisos .liq-av').length; const f = window._liqAvisosHTML;
    window._liqAvisosHTML = function () { const h = f.apply(this, arguments); window.__liqMin = Math.min(window.__liqMin, (h.match(/class="card liq-av"/g) || []).length); return h; }; });
  await (MOTOR === 'webkit' ? b.tap() : b.click());
  const al = await pg.evaluate(() => window.__liqMin);
  await pg.waitForTimeout(2500);
  const vuelve = await pg.evaluate(() => document.querySelectorAll('#liqAvisos .liq-av').length);
  const corte = await pg.evaluate(() => (window.__cortados || []).filter((x) => /red_liq_verificar_directo/.test(x)).length);
  chk('«Ya verifiqué» llama a red_liq_verificar_directo (' + corte + ') y lo saca al instante (' + L.length + ' → ' + al + ')', corte >= 1 && al === L.length - 1, { al, corte });
  chk('si la base no lo guarda, vuelve (' + vuelve + ')', vuelve === L.length);
  // Con la base contestando ok: se va y no vuelve; y lo pedido son los ids de esa tarjeta.
  await pg.evaluate(() => { const f = window._jntRpc; window.__verif = []; window._jntRpc = function (fn, p) { if (fn === 'red_liq_verificar_directo') { window.__verif.push(p); return Promise.resolve({ ok: true, nuevas: (p.ids || []).length }); } return f.apply(this, arguments); }; });
  await (MOTOR === 'webkit' ? b.tap() : b.click());
  await pg.waitForTimeout(2000);
  const fin = await pg.evaluate(() => ({ n: document.querySelectorAll('#liqAvisos .liq-av').length, v: window.__verif, copia: JSON.parse(localStorage.getItem('mc_liqav') || '{}') }));
  chk('con la base ok: se va y no vuelve; manda los ids de la tarjeta (' + JSON.stringify(fin.v) + ')', fin.n === L.length - 1 && fin.v.length === 1 && fin.v[0].ids.join(',') === L[0].ids, fin);
  chk('sin errores de página', !errs.length, errs);
  await br.close();
  console.log(MOTOR + ': ' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
