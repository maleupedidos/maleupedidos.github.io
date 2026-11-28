/* MI PORTAL: «FALTÓ ALGO» (922, 28/11/2026, C.2 [c09], caso Inés y la tarta). A 390 con toques, como el representante
   robot (pruebarobot). El pedido es INVENTADO (990011, inyectado en el portal) y la base de la 922 está SIMULADA con
   page.route: no se escribe nada real.
     1. Un pedido ENTREGADO trae «Faltó algo» en la ficha; uno sin entregar, no.
     2. El formulario ofrece los productos que no son carne, con la cantidad que queda; botones de 44 px adentro de los 390.
     3. «No, no vino» → faltanteRed tiene:false; la ficha dice «va en tu próxima bolsa».
     4. «Sí, la tengo yo» → faltanteRed tiene:true; la ficha ofrece «Ya se la entregué»; ese producto ya no se ofrece.
     5. Hoy › «Lo que les debés a tus clientes» con los dos; «Ya se la entregué» → faltanteRedEntregado con su id.
   PW=<playwright-core> BASE=http://localhost:8181/app.html node probar_faltante_portal.js   (MOTOR=chromium si WebKit no abre) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8181/app.html';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let bien = 0, mal = 0; const chk = (t, ok, x) => { ok ? bien++ : mal++; console.log((ok ? '  BIEN ' : '  MAL  ') + t + (x !== undefined && !ok ? ' · ' + JSON.stringify(x).slice(0, 500) : '')); return ok; };
const PED = [
  { n: '990011', c: 'PRUEBA Inés', $: 36000, env: 3000, es: 'Entregado', ep: 'Cobrado', fe: '2026-11-27', row: -990011, t: '5490000000011',
    prods: [{ a: 'TV', q: 2 }, { a: 'TP', q: 1 }, { a: 'CLo', q: 1.1 }] },
  { n: '990012', c: 'PRUEBA Zoe', $: 12000, env: 3000, es: 'Pendiente', ep: 'No Cobrado', fe: '2026-12-04', row: -990012, t: '5490000000012',
    prods: [{ a: 'TV', q: 1 }] }
];
const NOM = { TV: 'Tarta Verdura', TP: 'Tarta Pollo', CLo: 'Lomo' };
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[process.env.MOTOR || 'webkit'].launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};`);
  /* La base de la 922, simulada. */
  const est = { l: [], llamadas: [], id: 0 };
  await ctx.route(/\/rest\/v1\/rpc\/(red_faltantes_pantalla|red_faltante_directo)/, async (route) => {
    const fn = /rpc\/([a-z_]+)/.exec(route.request().url())[1];
    let r = { ok: true, f: est.l };
    if (fn === 'red_faltante_directo') {
      const p = JSON.parse(route.request().postData() || '{}').p || {}; est.llamadas.push(p);
      if (p.action === 'faltanteRed') {
        const f = { id: ++est.id, k: 'Red|' + p.n, n: p.n, c: 'PRUEBA Inés', a: p.a, nom: NOM[p.a], q: p.q, tiene: p.tiene, est: p.tiene ? 'en_mano' : 'pendiente' };
        est.l.push(f); r = { ok: true, id: f.id, n: p.n, c: f.c, a: p.a, nom: f.nom, q: p.q, f: est.l };
      } else if (p.action === 'faltanteRedEntregado') {
        const f = est.l.find((x) => x.id === p.id); if (f) f.est = 'entregado';
        est.l = est.l.filter((x) => x.est !== 'entregado'); r = { ok: true, id: p.id, a: f && f.a, nom: f && f.nom, c: 'PRUEBA Inés', f: est.l };
      }
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r) });
  });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
  await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, ['pruebarobot', String(cred.pinRep)]);
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario, null, { timeout: 120000 });
  const yo = await pg.evaluate(() => SESSION.nombre);
  for (let i = 0; i < 30; i++) {
    if (await pg.evaluate(() => (document.querySelector('.pg.on') || {}).id === 'p-miportal' && typeof redFlHoy === 'function')) break;
    await pg.evaluate(() => { try { go('miportal'); } catch (e) {} }); await T(1500);
  }
  await pg.waitForFunction((nom) => !!localStorage.getItem('maleu_red_dash_' + nom), yo, { timeout: 90000 }).catch(() => {});
  const inyectar = () => pg.evaluate(([P, nom]) => {
    const c = JSON.parse(localStorage.getItem('maleu_red_dash_' + nom) || 'null'); if (!c || !c.data) return 'sin datos del portal';
    const d = c.data; d.pedidos = (d.pedidos || []).filter((x) => !/^9900/.test(String(x.n))).concat(P);
    renderDashboard(d); return 'ok';
  }, [PED, yo]);
  chk('se inyectan los pedidos en el portal', (await inyectar()) === 'ok');
  const tocar = async (sel) => { const el = await pg.$(sel); if (!el) return false; await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await T(250);
    const b = await el.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const arriba = await pg.evaluate(([s, x, y]) => { const t = document.elementFromPoint(x, y), e = document.querySelector(s); return !!t && (t === e || e.contains(t)); }, [sel, x, y]);
    if (!arriba) console.log('  (aviso) algo tapa ' + sel);
    await pg.touchscreen.tap(x, y); return arriba; };
  const caja = (sel) => pg.evaluate((s) => [...document.querySelectorAll(s)].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right) }; }), sel);
  const FL = '[data-fln="990011"]';
  const det = () => pg.evaluate((s) => (document.querySelector(s) || {}).textContent || '', FL);
  /* 1. sin entregar: nada */
  await pg.evaluate(() => redCliAbrirPed('990012', -990012)); await T(800);
  chk('un pedido sin entregar no ofrece «Faltó algo»', await pg.evaluate(() => !!document.getElementById('redCliOv') && !document.querySelector('[data-fln="990012"]')));
  await pg.evaluate(() => redCliCerrar());
  /* entregado: el botón */
  await pg.evaluate(() => redCliAbrirPed('990011', -990011));
  await pg.waitForFunction((s) => /Faltó algo/.test((document.querySelector(s) || {}).textContent || ''), FL, { timeout: 15000 }).catch(() => {});
  if (!chk('un pedido entregado trae «Faltó algo»', /Faltó algo/.test(await det()), await det())) {
    console.log('DIAG', JSON.stringify(await pg.evaluate(() => { let e = ''; 
      return { e: e, p: _redFl.p && _redFl.p.n, es: _redFl.p && _redFl.p.es, ok: _redFl.ok, caja: !!document.getElementById('det-falta'),
               lista: (_rutaList() || []).map((x) => x.n + ':' + x.es).slice(-6), prods: _redFl.p && _redFlProds(_redFl.p) }; })));
  }
  const bf = await caja(FL + ' .fl-abrir');
  chk('  «Faltó algo» de 44 px o más, adentro de los 390', bf.length === 1 && bf.every((b) => b.h >= 44 && b.l >= 0 && b.r <= 390), bf);
  /* 2. el formulario */
  chk('  se toca', await tocar(FL + ' .fl-abrir'));
  await pg.waitForSelector('#fl-prod', { timeout: 8000 }).catch(() => {});
  const ops = await pg.evaluate(() => [...document.querySelectorAll('#fl-prod option')].map((o) => o.value + ':' + o.dataset.max));
  chk('el formulario ofrece las dos tartas con lo que lleva (sin el lomo)', ops.join() === 'TV:2,TP:1', ops);
  const bts = await caja(FL + ' .fl-form .cb-acc button');
  chk('  «No, no vino» y «Sí, la tengo yo», de 44 px adentro de los 390', bts.map((b) => b.t).join('|') === 'No, no vino|Sí, la tengo yo' && bts.every((b) => b.h >= 44 && b.l >= 0 && b.r <= 390), bts);
  /* 3. no vino */
  await tocar(FL + ' .fl-form .cb-acc button:nth-child(1)');
  await pg.waitForFunction((s) => /próxima bolsa/.test((document.querySelector(s) || {}).textContent || ''), FL, { timeout: 15000 }).catch(() => {});
  const c1 = est.llamadas[0] || {};
  chk('«No, no vino» → faltanteRed TV ×1 tiene:false del 990011', c1.action === 'faltanteRed' && c1.n === '990011' && c1.a === 'TV' && c1.q === 1 && c1.tiene === false && /^rfl_/.test(c1.clientOpId || ''), c1);
  chk('  la ficha dice «Faltó 1 Tarta Verdura · va en tu próxima bolsa»', /Faltó 1 Tarta Verdura/.test(await det()) && /próxima bolsa/.test(await det()), await det());
  /* 4. la tengo yo, con el TP */
  await tocar(FL + ' .fl-abrir');
  await pg.waitForSelector('#fl-prod', { timeout: 8000 }).catch(() => {});
  const ops2 = await pg.evaluate(() => [...document.querySelectorAll('#fl-prod option')].map((o) => o.value + ':' + o.dataset.max));
  chk('  la segunda vez queda 1 TV por marcar', ops2.join() === 'TV:1,TP:1', ops2);
  await pg.selectOption('#fl-prod', 'TP');
  await tocar(FL + ' .fl-form .cb-acc button:nth-child(2)');
  await pg.waitForFunction((s) => /Ya se la entregué/.test((document.querySelector(s) || {}).textContent || ''), FL, { timeout: 15000 }).catch(() => {});
  const c2 = est.llamadas[1] || {};
  chk('«Sí, la tengo yo» → faltanteRed TP ×1 tiene:true', c2.action === 'faltanteRed' && c2.a === 'TP' && c2.q === 1 && c2.tiene === true, c2);
  chk('  la ficha ofrece «Ya se la entregué»', /La tenés vos/.test(await det()) && /Ya se la entregué/.test(await det()), await det());
  await tocar(FL + ' .fl-abrir');
  const ops3 = await pg.evaluate(() => [...document.querySelectorAll('#fl-prod option')].map((o) => o.value));
  chk('  el TP ya no se ofrece', ops3.join() === 'TV', ops3);
  await pg.evaluate(() => { redFlCerrar(); redCliCerrar(); });
  /* 5. Hoy */
  await pg.evaluate(() => { try { showScreen('dashboard'); setMainTab('hoy'); } catch (e) {} try { redFlHoy(); } catch (e) { window.__e = String(e); } });
  await T(500);
  const hoy = await pg.evaluate(() => { const b = document.getElementById('fl-card'); return b && !b.classList.contains('hidden') ? b.textContent : ''; });
  chk('Hoy › «Lo que les debés a tus clientes» con los dos', /Lo que les debés/.test(hoy) && /PRUEBA Inés/.test(hoy) && /1 Tarta Verdura/.test(hoy) && /1 Tarta Pollo/.test(hoy), hoy);
  const bh = await caja('#fl-card .cb-acc button');
  chk('  un solo «Ya se la entregué» (el que tiene), de 44 px adentro de los 390', bh.length === 1 && bh[0].h >= 44 && bh[0].l >= 0 && bh[0].r <= 390, bh);
  if (process.env.OUT) await pg.screenshot({ path: path.join(process.env.OUT, 'faltante_hoy.png'), fullPage: false });
  await pg.evaluate(() => { const b = document.querySelector('#fl-card .cb-acc button'); if (b) b.scrollIntoView({ block: 'center' }); });
  await tocar('#fl-card .cb-acc button');
  await pg.waitForFunction(() => !/Tarta Pollo/.test((document.getElementById('fl-card') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const c3 = est.llamadas[2] || {};
  chk('«Ya se la entregué» → faltanteRedEntregado con el id 2', c3.action === 'faltanteRedEntregado' && c3.id === 2, c3);
  chk('  sale de la lista; queda la que va en la bolsa', await pg.evaluate(() => { const t = (document.getElementById('fl-card') || {}).textContent || ''; return !/Tarta Pollo/.test(t) && /Tarta Verdura/.test(t); }));
  chk('sin errores de JS', !errs.length, errs);
  console.log('\n' + bien + ' bien · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
