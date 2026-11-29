/* LOS ACOMPAÑANTES SIN FICHA EN «¿QUIÉNES COMIERON?» (29/11/2026, encargo M, 926). Entra como el ROBOT a 390 (WebKit con
   toque; MOTOR=chromium si no abre). Todo POST que escribe se corta MENOS `juntada_integrante_directo`: los comensales y
   sus contadores se escriben DE VERDAD en `order_group_member`, en el grupo «Pedido Home 990927» (un pedido PRUEBA que
   solo existe en memoria), con added_by = robot, que es lo que barre la limpieza del robot.
     1. suma 3 comensales (el que pidió es el primero), total $103.203;
     2. con TOQUES: «+ acompañante» en Dos (→ 1) y dos veces en Tres (→ 2);
     3. exige: «son 6 (3 sin registrar)», cada uno $17.201, Dos «y 1 más» le toca $34.402 (2 partes), Tres «y 2 más» $51.600
        (3 partes), la suma da el total, «faltan 6», y el detalle copiado (Mandar la cuenta) con «Son 6» y quién paga por quién;
     4. vuelve los dos a 0 con «−», saca a los 3, y lee la base: ninguna fila viva, ningún contador distinto de 0.
     PW=<playwright-core> BASE=http://localhost:8187/app.html OUT=<dir> node probar_acompanantes.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8187/app.html', OUT = process.env.OUT || os.tmpdir(), MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 700) : '')); } };
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(r&&r[1]==='juntada_integrante_directo')return f.apply(this,arguments);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const H = 'Home', N = '990927', NOMS = ['Uno PruebaM', 'Dos PruebaM', 'Tres PruebaM'];
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  let pg;
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    await T(2000);
    /* El pedido PRUEBA en memoria y la juntada dibujada como en la ficha, a la vista. */
    await pg.evaluate(([h, n, pid]) => {
      D.pedidos.push({ k: h + '|' + n, h, n, r: -1, c: pid, tel: '', $: 103203, co: 50000, es: 'Pendiente', ep: 'No Cobrado', grp: 'Sí', fe: '27/11', p: [{ a: 'PRUEBA', q: 1 }] });
      const p = _comPed(h, n); _FCB[_comK(p)] = { pagos: [] };   /* la lectura de pagos (821) sin pagos: así hay «Faltan» */
      const w = document.createElement('div'); w.id = 'pruebaCom'; w.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;background:#fff;padding:12px 16px';
      w.innerHTML = _comHTML(p, 'ficha'); document.body.appendChild(w);
    }, [H, N, NOMS[0]]);
    const sumar = async (nm) => { const r = await pg.evaluate(([h, n, nm]) => _comEscribir(_comPed(h, n), { nombre: nm }), [H, N, nm]); chk('se sumó ' + nm + ' en la base', r === true, r); };
    for (const nm of NOMS) await sumar(nm);
    await T(800);
    const fila = (nm) => pg.locator('#pruebaCom .com-fila', { hasText: nm }).first();
    const tocar = async (nm, txt) => {
      const b = fila(nm).locator('.com-acmp button', { hasText: txt }).first();
      await b.tap();
      await pg.waitForFunction((nm) => !document.querySelector('#pruebaCom .com-acmp button:disabled') && !(_COM.masV && Object.keys(_COM.masV).length), nm, { timeout: 20000 });
      await T(600);
    };
    chk('cada comensal tiene «+ acompañante»', await pg.locator('#pruebaCom .com-acmp button', { hasText: '+ acompañante' }).count() === 3);
    await tocar('Dos PruebaM', '+ acompañante');
    await tocar('Tres PruebaM', '+ acompañante');
    await tocar('Tres PruebaM', '+');
    const L = await pg.evaluate(([h, n]) => {
      const p = _comPed(h, n), C = _comCuenta(p), w = document.getElementById('pruebaCom');
      const txt = (s) => { const e = w.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ') : ''; };
      const filas = [].map.call(w.querySelectorAll('.com-lista')[0].querySelectorAll('.com-fila'), (f) => f.innerText.replace(/\s+/g, ' '));
      return { cuenta: txt('.com-cuenta'), filas, toca: C.P.map((x) => x.toca), n: C.n, sinReg: C.sinReg, total: C.total, faltan: _comFaltanTxt(C), alts: _comFaltanAlts(C),
        linea: _comLineaHTML(p).replace(/<[^>]+>/g, ''), copia: _comMandarTexto(_comMandarDatos(p)),
        base: _COM.d[_comCk(p)].integrantes.map((m) => m.nombre + ':' + m.mas), scrollW: document.documentElement.scrollWidth,
        anchoW: Math.round(w.getBoundingClientRect().width), anchoMax: Math.max.apply(null, [].map.call(w.querySelectorAll('.com-fila'), (f) => Math.round(f.getBoundingClientRect().right))) };
    }, [H, N]);
    console.log('       cuenta: «' + L.cuenta + '»'); L.filas.forEach((f) => console.log('       fila: «' + f + '»'));
    console.log('       faltan: «' + L.faltan + '» · línea: «' + L.linea + '»'); console.log('       copia:\n         ' + L.copia.split('\n').join('\n         '));
    await pg.screenshot({ path: path.join(OUT, 'acompanantes_390.png') });
    chk('la base devolvió los contadores (Uno 0, Dos 1, Tres 2)', L.base.join(',') === 'Uno PruebaM:0,Dos PruebaM:1,Tres PruebaM:2', L.base);
    chk('son 6 (3 sin registrar), cada uno $17.201', /Cada uno: \$17\.201/.test(L.cuenta) && /son 6 \(3 sin registrar\)/.test(L.cuenta) && L.n === 6 && L.sinReg === 3, L);
    chk('le toca 17.201 / 34.402 / 51.600 y suma el total', L.toca.join(',') === '17201,34402,51600' && L.toca.reduce((a, b) => a + b, 0) === L.total, L.toca);
    chk('Dos: «y 1 más», 2 partes', /Dos PruebaM y 1 más/.test(L.filas[1]) && /Le toca \$34\.402 \(2 partes\)/.test(L.filas[1]) && /1 acompañante/.test(L.filas[1]), L.filas[1]);
    chk('Tres: «y 2 más», 3 partes', /Tres PruebaM y 2 más/.test(L.filas[2]) && /Le toca \$51\.600 \(3 partes\)/.test(L.filas[2]) && /2 acompañantes/.test(L.filas[2]), L.filas[2]);
    chk('Uno: sin acompañantes, 1 parte', !/más/.test(L.filas[0]) && /Le toca \$17\.201(?! \()/.test(L.filas[0]) && /\+ acompañante/.test(L.filas[0]), L.filas[0]);
    chk('Faltan cuenta 6 personas', L.alts.every((a) => !/faltan 3\b/.test(a)) && L.alts.some((a) => /faltan 6/.test(a)) && /faltan 6/.test(L.linea), { alts: L.alts, linea: L.linea });
    chk('Faltan nombra al que trae gente con su +N', L.alts.some((a) => /Dos PruebaM \+1/.test(a)), L.alts);
    chk('detalle copiado: «Son 6 · cada uno $17.201» y quién paga por quién', /Son 6 · cada uno \$17\.201/.test(L.copia) && /• Dos y 1 más \$34\.402/.test(L.copia) && /• Tres y 2 más \$51\.600/.test(L.copia) && /• Uno \$17\.201/.test(L.copia), L.copia);
    chk('entra en 390', L.scrollW <= 390 && L.anchoMax <= 390, L);
    /* Vuelta a 0 */
    await tocar('Dos PruebaM', '−'); await tocar('Tres PruebaM', '−'); await tocar('Tres PruebaM', '−');
    const Z = await pg.evaluate(([h, n]) => { const p = _comPed(h, n), C = _comCuenta(p); return { base: _COM.d[_comCk(p)].integrantes.map((m) => m.nombre + ':' + m.mas), n: C.n, cuenta: document.querySelector('#pruebaCom .com-cuenta').innerText.replace(/\s+/g, ' '), mas: [].filter.call(document.querySelectorAll('#pruebaCom .com-nom'), (e) => /y \d+ más/.test(e.textContent)).length }; }, [H, N]);
    console.log('       en 0: «' + Z.cuenta + '»');
    chk('de vuelta en 0: son 3, sin «sin registrar» ni «y N más»', Z.n === 3 && /son 3/.test(Z.cuenta) && !/sin registrar/.test(Z.cuenta) && Z.mas === 0 && Z.base.join(',') === 'Uno PruebaM:0,Dos PruebaM:0,Tres PruebaM:0', Z);
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); }
  /* Sacar a los 3 (siempre, aunque algo haya fallado) */
  try {
    if (pg) for (const nm of NOMS) await pg.evaluate(([h, n, nm]) => _comEscribir(_comPed(h, n), { nombre: nm }, true), [H, N, nm]);
  } catch (e) { console.log('  (no pude sacar a los 3: ' + e.message + ')'); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
