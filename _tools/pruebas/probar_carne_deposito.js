/* RECIBIR › CARNE: EL DEPÓSITO USTARIZ DE ENTRADA (3/12/2026, Tadeo 12:35: «la carne va al Depósito Ustariz. Moresco solo
   tiene un freezer de congelados y no tiene capacidad ni frío para carne»). A 390, con el ROBOT. No escribe nada: no arma
   cola ni guarda tandas; solo mira qué depósito queda elegido.
     1. Al abrir una tanda nueva, el depósito elegido es Ustariz (y la línea plegada lo dice).
     2. Elegir Moresco pregunta «En el Depósito Moresco no se guarda carne. ¿Seguro?»; si dice que no, sigue Ustariz.
     3. Si dice que sí, queda Moresco (se puede, preguntando).
   PW=<playwright-core> BASE=http://localhost:8231/app.html [MOTOR=chromium] node probar_carne_deposito.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8177/app.html';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let bien = 0, mal = 0; const chk = (t, ok, x) => { ok ? bien++ : mal++; console.log((ok ? '  BIEN ' : '  MAL  ') + t + (x ? ' · ' + x : '')); return ok; };
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[process.env.MOTOR || 'webkit'].launch();
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.alert=function(){};
    window.__conf=[]; window.__confResp=false; window.confirm=function(m){window.__conf.push(String(m));return window.__confResp;};`);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof panelDoLogin === 'function' && (!!document.getElementById('loginUser') || (typeof SESSION !== 'undefined' && SESSION && SESSION.usuario)), null, { timeout: 90000 });
  if (!(await pg.evaluate(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario)))
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
  await pg.waitForFunction(() => typeof SESSION !== 'undefined' && SESSION && SESSION.usuario && typeof renderStCarne === 'function', null, { timeout: 150000 });
  for (let i = 0; i < 30; i++) {
    if (await pg.evaluate(() => (document.querySelector('.pg.on') || {}).id === 'p-busqueda')) break;
    await pg.evaluate(() => { try { go('busqueda'); } catch (e) {} }); await T(1500);
  }
  await pg.waitForFunction(() => typeof abaRecibirCarne === 'function', null, { timeout: 60000 });
  for (let i = 0; i < 20; i++) {
    if (await pg.evaluate(() => { const c = document.getElementById('stCarne'); return !!c && !!c.offsetParent; })) break;
    await pg.evaluate(() => { try { abaRecibirCarne(); } catch (e) {} }); await T(1500);
  }
  await pg.waitForFunction(() => { const c = document.getElementById('stCarne'); return !!c && !!c.offsetParent && typeof CARNE_DATA !== 'undefined' && !!CARNE_DATA; }, null, { timeout: 60000 });
  const deps = await pg.evaluate(() => stCarneDepsTodos().map((d) => ({ id: d.id, nom: d.nombre })));
  const U = deps.filter((d) => /ustariz/i.test(d.id + ' ' + (d.nom || '')))[0], M = deps.filter((d) => /moresco/i.test(d.id + ' ' + (d.nom || '')))[0];
  if (!chk('hay Ustariz y Moresco para elegir (' + deps.map((d) => d.id).join(', ') + ')', !!U && !!M)) { await br.close(); process.exit(1); }
  /* 1. Tanda nueva: sin depósito elegido → Ustariz. */
  const a = await pg.evaluate(() => { CARNE_VISTA = 'recibir'; CARNE_DEP = ''; renderStCarne();
    return { dep: CARNE_DEP, on: ((document.querySelector('#stCarne .stcar-depb.on') || {}).textContent || '') }; }).catch((e) => ({ err: String(e) }));
  chk('1. tanda nueva: viene marcado el Depósito Ustariz (' + a.dep + ')', a.dep === U.id, JSON.stringify(a));
  /* 2. Moresco, diciendo que no → sigue Ustariz. */
  const b = await pg.evaluate((m) => { window.__conf = []; window.__confResp = false; stCarneDep(m); return { dep: CARNE_DEP, conf: window.__conf.slice() }; }, M.id);
  chk('2. elegir Moresco pregunta «En el Depósito Moresco no se guarda carne. ¿Seguro?»', b.conf.length === 1 && b.conf[0] === 'En el Depósito Moresco no se guarda carne. ¿Seguro?', JSON.stringify(b.conf));
  chk('   y si dice que no, sigue Ustariz', b.dep === U.id, b.dep);
  /* 3. Moresco, diciendo que sí → Moresco. Volver a Ustariz no pregunta. */
  const c = await pg.evaluate(([m, u]) => { window.__conf = []; window.__confResp = true; stCarneDep(m); const d1 = CARNE_DEP; window.__conf = []; stCarneDep(u); return { d1, d2: CARNE_DEP, conf2: window.__conf.length }; }, [M.id, U.id]);
  chk('3. si dice que sí, queda Moresco; volver a Ustariz no pregunta', c.d1 === M.id && c.d2 === U.id && c.conf2 === 0, JSON.stringify(c));
  await pg.evaluate(() => { CARNE_DEP = ''; CARNE_PROV = ''; renderStCarne(); });
  chk('sin errores de página', !errs.length, errs.join(' | '));
  await br.close();
  console.log('\n' + bien + ' bien · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
