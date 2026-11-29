/* EL FALTANTE DE UN REPRESENTANTE SIN BOLSA (28/11/2026, encargo K punto 4). Entra como el ROBOT (modo ensayo, todo POST
   que escribe se corta) y abre Ruta › Armado a 390 (WebKit con toque; MOTOR=chromium si WebKit no abre). La respuesta de
   `ruta_entregas_pantalla` se intercepta y se le suma un faltante «No vino» de «PRUEBA SinBolsa»:
     A. sin ningún pedido Red de él → arriba de Armado sale «Para la próxima entrega de PRUEBA SinBolsa» con el renglón;
     B. con un pedido Red suyo por dar → el renglón suelto NO sale (va adentro de su «Sacar para…», como en la 922).
   Sin errores de JS. Captura faltante_suelto_390.png en OUT.
     PW=<playwright-core> BASE=http://localhost:8163/app.html OUT=<dir> node probar_faltante_suelto.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8163/app.html', OUT = process.env.OUT || os.tmpdir(), MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 600) : '')); } };
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const REP = 'PRUEBA SinBolsa';
const FAL = { id: 999001, rep: REP, a: 'TCa', nom: 'Tarta de Calabaza', q: 1, c: 'Inés Prueba', n: '990999', k: 'Red|990999' };
const hoyISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  for (const caso of ['A', 'B']) {
    console.log('\n=== ' + caso + (caso === 'A' ? ': sin pedidos suyos' : ': con un pedido suyo por dar') + ' (390, ' + MOTOR + ') ===');
    const br = await pw[MOTOR].launch();
    try {
      const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });   /* en vivo el SW se come las llamadas y route no las ve */
      await ctx.addInitScript(CORTE);
      let tocadas = 0;
      await ctx.route(/\/rest\/v1\/rpc\/ruta_entregas_(pantalla|base)/, async (route) => {
        const resp = await route.fetch(); let j; try { j = await resp.json(); } catch (e) { return route.fulfill({ response: resp }); }
        const o = Array.isArray(j) ? j[0] : j; const d = (o && (o.ruta_entregas_pantalla || o.ruta_entregas_base)) || o;
        d.faltantes = (d.faltantes || []).concat([FAL]);
        if (caso === 'B') d.e = (d.e || []).concat([{ id: '990998', h: 'Red', r: -990998, c: 'Otro Cliente', t: '', d: REP, b: REP, sb: REP, l: '1', de: '', fe: hoyISO(), feCli: hoyISO(),
          es: 'Pendiente', o: 'Deposito', fp: '', ep: 'No Cobrado', $: 1000, p: [{ a: 'TCa', q: 1 }], oD: {}, ocF: {}, retira: REP }]);
        tocadas++;
        return route.fulfill({ response: resp, body: JSON.stringify(j), headers: Object.assign({}, resp.headers(), { 'content-type': 'application/json' }) });
      });
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
      await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
      await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
      await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
      await pg.evaluate(() => go('ruta')); await T(1500);
      await pg.evaluate(() => { try { switchTab('armado'); } catch (e) {} });
      await pg.waitForFunction(() => { const l = document.getElementById('armadoList'); return l && l.innerHTML.length > 50; }, null, { timeout: 60000 }).catch(() => {});
      await T(3000);
      const r = await pg.evaluate((rep) => {
        const l = document.getElementById('armadoList'), cards = l ? l.querySelectorAll('.rut-fl-suelto') : [];
        const c = cards[0];
        return { n: cards.length, txt: c ? c.innerText.replace(/\s+/g, ' ') : '', h: c ? Math.round(c.getBoundingClientRect().height) : 0,
          w: c ? Math.round(c.getBoundingClientRect().width) : 0, scrollW: document.documentElement.scrollWidth,
          sacar: [].some.call(l ? l.querySelectorAll('.armado-card') : [], (x) => /Sacar para PRUEBA SinBolsa/.test(x.textContent) && /le faltó a Inés/.test(x.textContent)),
          largo: l ? l.innerHTML.length : 0 };
      }, REP);
      console.log('       tarjeta: «' + r.txt.slice(0, 160) + '»');
      chk(caso + ': la respuesta de la base se interceptó (' + tocadas + ')', tocadas > 0);
      chk(caso + ': Armado pintó (' + r.largo + ' caracteres)', r.largo > 50, r);
      if (caso === 'A') {
        chk('A: sale UNA tarjeta suelta', r.n === 1, r);
        chk('A: dice para quién, qué y a quién le faltó', /Para la próxima entrega de PRUEBA SinBolsa/.test(r.txt) && /1 Tarta de Calabaza · le faltó a Inés \(#990999\)/.test(r.txt) && /va en su próxima bolsa/.test(r.txt), r);
        chk('A: se ve y entra en 390 (' + r.w + '×' + r.h + ', scroll ' + r.scrollW + ')', r.h > 40 && r.w <= 390 && r.scrollW <= 390, r);
        await pg.screenshot({ path: path.join(OUT, 'faltante_suelto_390.png') });
      } else {
        chk('B: NO sale la tarjeta suelta', r.n === 0, r);
        chk('B: el faltante va adentro de «Sacar para PRUEBA SinBolsa»', r.sacar, r);
      }
      chk(caso + ': sin errores de JS', errs.length === 0, errs);
    } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
    await br.close();
  }
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
