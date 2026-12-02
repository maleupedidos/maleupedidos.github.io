/* #2614: «La cuenta de la juntada» con la copia de pagos de ANOCHE (sin el de Juan Cruz) tiene que traer la de ahora.
   Solo lectura (todo POST que escribe sale cortado). Se planta en la página una copia sin el pago de Juan Cruz y con hora
   de hace 10 min (VIEJA=1) — como la PWA abierta desde la noche — y se reabre la hoja. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW);
const REPO = path.join(__dirname, '..', '..');
const src = fs.readFileSync(path.join(REPO, '_tools/pruebas/escanear_claves_cuenta.js'), 'utf8');
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const INIT = eval(src.slice(src.indexOf('const INIT = ') + 'const INIT = '.length, src.indexOf('const LEER')).trim().replace(/;$/, ''));
const BASE = process.env.BASE || 'http://localhost:8165/app.html', MOTOR = process.env.MOTOR || 'chromium';
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
(async () => {
  const ses = JSON.parse(fs.readFileSync(process.env.SES_ADMIN, 'utf8'));
  const br = await pw[MOTOR].launch();
  const ctx = await br.newContext(MOTOR === 'webkit' ? { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true } : { viewport: { width: 1350, height: 900 } });
  await ctx.addInitScript(INIT(ses));
  await ctx.route('**/sw-panel.js', (r) => r.abort());
  const pg = await ctx.newPage();
  await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.D && Array.isArray(D.pedidos) && D.pedidos.length > 50 && typeof go === 'function', null, { timeout: 120000 });
  await pg.waitForTimeout(2500);
  const filas = () => pg.evaluate(() => { const o = document.getElementById('jcOv'); return o ? [].map.call(o.querySelectorAll('.jc-f'), (f) => f.textContent.replace(/\s+/g, ' ').trim()) : []; });
  const jc = (t) => (t.find((x) => x.indexOf('Juan Cruz Bottcher') === 0) || '');
  await pg.evaluate(() => jcAbrir('Home', '2614'));
  await pg.waitForFunction(() => { const k = Object.keys(_FCB).find((k) => /2614$/.test(k)); return k && _FCB[k] && _FCB[k].pagos; }, null, { timeout: 30000 });
  await pg.waitForTimeout(1000);
  chk('con la copia fresca, Juan Cruz «al día» («' + jc(await filas()) + '»)', /al día/.test(jc(await filas())));
  // La copia de anoche: sin el pago de Juan Cruz, pedida hace 10 minutos.
  const k = await pg.evaluate(() => { const k = Object.keys(_FCB).find((k) => /2614$/.test(k) && _FCB[k] && _FCB[k].pagos); const d = JSON.parse(JSON.stringify(_FCB[k]));
    d.pagos = d.pagos.filter((x) => !/Bottcher/.test(x.nota || '')); _FCB[k] = d; _FCB[k + '|t'] = Date.now() - 600000; jcCerrar(); return k; });
  await pg.evaluate(() => jcAbrir('Home', '2614'));
  await pg.waitForTimeout(300);
  const antes = jc(await filas());
  console.log('       al reabrir (antes de que llegue): «' + antes + '»');
  await pg.waitForTimeout(6000);
  const desp = await filas();
  chk('con la copia de anoche, al reabrir la hoja trae la de ahora: Juan Cruz «al día» («' + jc(desp) + '»)', /al día/.test(jc(desp)), desp);
  chk('y siguen faltando Simon y José ($25.000 cada uno)', ['Simon Zappella', 'José'].every((n) => desp.some((t) => t.indexOf(n) === 0 && /\$25\.000Pagó/.test(t))), desp);
  chk('Tadeo «al día»', desp.some((t) => t.indexOf('Tadeo Ustariz') === 0 && /al día/.test(t)), desp);
  // Que no pida de nuevo a cada repintado: 3 repintados seguidos con la copia recién traída → 0 pedidos nuevos.
  const n0 = await pg.evaluate((k) => { window.__nPed = 0; const f = window._fichaCobroPedir; window._fichaCobroPedir = function () { window.__nPed++; return f.apply(this, arguments); }; for (let i = 0; i < 3; i++) _comPintar('Home', '2614'); return _FCB[k + '|t']; }, k);
  await pg.waitForTimeout(1500);
  chk('con la copia fresca no vuelve a pedir en cada repintado (' + (await pg.evaluate(() => window.__nPed)) + ' pedidos)', (await pg.evaluate(() => window.__nPed)) === 0);
  await br.close();
  console.log(MOTOR + ': ' + ok + ' ok, ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})();
