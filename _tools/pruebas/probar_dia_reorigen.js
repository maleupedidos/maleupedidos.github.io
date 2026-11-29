/* CAMBIAR EL DÍA DE UN PEDIDO PASAMANOS (29/11/2026, encargo O, 928). La base (`pedido_dia_directo` → `_dia_reorigen`)
   vuelve a decidir de dónde sale y contesta `reorigen`; lo probado de la base está en seco (928: A todo del freezer, B lo
   que no alcanza sigue en OC, C a otro viernes no toca nada). Acá, a 390 y como el ROBOT: el cambio de día del ERP
   (`cambiarFechaEntrega`) con la respuesta interceptada (no escribe), y lo que se le dice al que lo cambió:
     A. todo sale del freezer  → «Entrega actualizada · ahora sale del freezer: 2 Margarita»
     B. no alcanza              → «… ahora sale del freezer: 2 Pizza Margarita · 5 siguen por compra»
     C. sin `reorigen`          → «Entrega actualizada» (como siempre)
     PW=<playwright-core> BASE=http://localhost:8187/app.html node probar_dia_reorigen.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(r&&r[1]==='pedido_dia_directo')return f.apply(this,arguments);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const CASOS = [
  { k: 'A', reo: [{ a: 'PMa', q: 2, quedaOc: 0 }], re: /^Entrega actualizada · ahora sale del freezer: 2 Pizza Margarita$/ },
  { k: 'B', reo: [{ a: 'PMa', q: 2, quedaOc: 5 }], re: /^Entrega actualizada · ahora sale del freezer: 2 Pizza Margarita · 5 siguen por compra$/ },
  { k: 'C', reo: null, re: /^Entrega actualizada$/ }];
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    let caso = null; const mandado = [];
    await ctx.route(/\/rest\/v1\/rpc\/pedido_dia_directo/, (route) => { mandado.push(JSON.parse(route.request().postData() || '{}'));
      const b = { ok: true, directo: true, aceptada: true, orden: 1 }; if (caso && caso.reo) b.reorigen = caso.reo;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) }); });
    const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    await T(1500);
    await pg.evaluate(() => { window.__toasts = []; const t0 = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); try { return t0.apply(this, arguments); } catch (e) {} };
      D.pedidos.push({ k: 'Home|990960', h: 'Home', n: '990960', r: -990960, c: 'PRUEBA Robot', $: 23000, es: 'Pendiente', ep: 'No Cobrado', dee: '2026-12-11', de: 'Viernes', p: [{ a: 'PMa', q: 2 }] }); });
    for (const c of CASOS) {
      caso = c;
      const t = await pg.evaluate(() => { window.__toasts = []; const inp = document.createElement('input'); inp.type = 'date';
        inp.dataset.h = 'Home'; inp.dataset.n = '990960'; inp.dataset.r = '-990960'; inp.dataset.orig = '2026-12-11'; inp.value = '2026-11-29';
        document.body.appendChild(inp); cambiarFechaEntrega(inp); return true; });
      await pg.waitForFunction(() => (window.__toasts || []).some((m) => /^Entrega actualizada/.test(m) && !/guardando/.test(m)), null, { timeout: 20000 }).catch(() => {});
      const ts = await pg.evaluate(() => window.__toasts.filter((m) => !/guardando/.test(m)));
      console.log('       ' + c.k + ': «' + (ts[0] || '') + '»');
      chk(c.k + ': lo que se le dice', c.re.test(ts[0] || ''), ts);
      await T(800);
    }
    chk('mandó el cambio de día a la base (3 veces, a hoy)', mandado.length === 3 && mandado.every((m) => (m.p || m).fecha === '2026-11-29' || JSON.stringify(m).indexOf('2026-11-29') >= 0), mandado);
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
