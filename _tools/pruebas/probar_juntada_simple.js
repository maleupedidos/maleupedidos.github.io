/* LA JUNTADA SIMPLE (30/11/2026, encargo F, 954). El caso real del viernes 27/11 (asado en lo de Tati, Home #2614), cargado
   DESDE CERO en una juntada PRUEBA, como lo haría Tadeo: a 390, WebKit, con toques y teclado de verdad.
   Entra como el ROBOT. Todo POST que escribe se corta MENOS las tres escrituras de la juntada (`juntada_integrante_directo`,
   `juntada_persona_directo`, `juntada_gasto_directo`): esas van DE VERDAD a la base, en el grupo «Pedido Home 990930» (un
   pedido PRUEBA que solo existe en memoria, Maleu $103.202). Al final se sacan; las filas las borra `limpiar` (abajo).
     1. toca «La cuenta de la juntada» en la ficha → la hoja aparte, sin las acciones del pedido;
     2. escribe 6 nombres con Enter (el que pidió ya está), y el gasto «Josefina $80.000 · verduras»;
     3. exige: «7 personas · $26.172 cada uno» / «Total $183.202 = Maleu $103.202 + verduras $80.000», Josefina «le deben
        $53.828», los otros 6 con $26.172; quién le pasa a quién con a lo sumo una persona partida y montos a $100;
     4. «Pagó» de un toque con deshacer, y la base lo guarda; renombrar; nada de «acompañante»; entra en 390;
     5. lo cuenta: tiempo y toques.
   PW=<playwright-core> BASE=http://localhost:8080/app.html OUT=<dir> node probar_juntada_simple.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8080/app.html', OUT = process.env.OUT || os.tmpdir(), MOTOR = process.env.MOTOR || 'webkit';
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 900) : '')); } };
const VAN = ['juntada_integrante_directo', 'juntada_persona_directo', 'juntada_gasto_directo'];
const CORTE = `try{localStorage.setItem('maleu_ensayo','1');}catch(e){} window.confirm=function(){return true;}; window.alert=function(){};
  (function(){var f=window.fetch, van=${JSON.stringify(VAN)};window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(r&&van.indexOf(r[1])>=0)return f.apply(this,arguments);
    if(m!=='GET'&&m!=='HEAD'&&!/auth\\/v1\\/|login_pin/.test(s)&&(/script\\.google\\.com/.test(s)||(r&&/(_directo|cobrar|anotar|guardar|borrar|marcar|limpiar|aplicar|escribir|crear|alta|cerrar|resolver|descobr|deshacer|_set|salir|revisar)/.test(r[1]))||!r)){
      return Promise.resolve(new Response(JSON.stringify({ok:false,err:'cortado por la prueba'}),{status:200,headers:{'Content-Type':'application/json'}}));}
    return f.apply(this,arguments);};})();`;
const H = 'Home', N = '990930', PIDIO = 'Tadeo', NOMS = ['Simón Zappella', 'Juan Cruz Bottcher', 'José', 'Josefina Del Bono', 'Tati', 'Sofía'];
(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const br = await pw[MOTOR].launch();
  let pg, toques = 0;
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: MOTOR !== 'firefox', hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(CORTE);
    pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push('JS: ' + String(e.message).slice(0, 160)));
    pg.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Sofi' : undefined));
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof panelDoLogin === 'function' && !!document.getElementById('loginUser'), null, { timeout: 90000 });
    await pg.evaluate(([u, p]) => { document.getElementById('loginUser').value = u; document.getElementById('loginPin').value = p; panelDoLogin(); }, [cred.usuario, String(cred.pin)]);
    await pg.waitForFunction(() => typeof D !== 'undefined' && D && Array.isArray(D.pedidos) && D.pedidos.length > 50, null, { timeout: 150000 });
    await T(2000);
    /* El pedido PRUEBA en memoria (juntada, sin pagos a Maleu) y el botón de la ficha, a la vista. */
    await pg.evaluate(([h, n, pid]) => {
      D.pedidos.push({ k: h + '|' + n, h, n, r: -1, c: pid, tel: '', $: 103202, co: 50000, es: 'Entregado', ep: 'No Cobrado', grp: 'Sí', fe: '27/11', p: [{ a: 'PRUEBA', q: 1 }] });
      const p = _comPed(h, n); _FCB[_comK(p)] = { pagos: [] };
      const w = document.createElement('div'); w.id = 'pruebaFicha'; w.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:900;background:#fff;padding:12px 0';
      w.innerHTML = _comMandarBtnHTML(p); document.body.appendChild(w);
    }, [H, N, PIDIO]);
    const tap = async (loc, que) => { await loc.waitFor({ state: 'visible', timeout: 15000 }); await loc.tap(); toques++; if (que) console.log('       toque: ' + que); };
    const t0 = Date.now();
    await tap(pg.locator('#pruebaFicha .com-cuenta-b'), 'La cuenta de la juntada');
    await pg.waitForSelector('#jcOv.open .jc');
    const limpia = await pg.evaluate(() => { const t = document.getElementById('jcOv').innerText; return { t: t.slice(0, 200), malas: ['No se entregó', 'Lo consiguió', 'Pesar', 'Editar productos', 'Cancelar pedido', 'Cobrar'].filter((x) => t.indexOf(x) >= 0) }; });
    chk('la hoja se abre sola, sin las acciones del pedido', limpia.malas.length === 0, limpia);
    /* Los 6 nombres: un toque en el campo y después Enter para cada uno (el foco queda en el campo). */
    const id = await pg.evaluate(([h, n]) => _comId(h, n), [H, N]);
    await tap(pg.locator('#' + id + '-q'), 'el campo «¿Quiénes comieron?»');
    for (const nm of NOMS) {
      await pg.keyboard.type(nm, { delay: 15 });
      await pg.keyboard.press('Enter');
      await pg.waitForFunction(([id, nm]) => { const e = document.getElementById(id + '-q'); return e && e.value === '' && document.activeElement === e && (document.getElementById('jcOv').innerText || '').indexOf(nm) >= 0; }, [id, nm], { timeout: 15000 });
    }
    /* El gasto: «+ Gasto de afuera», quién, cuánto, «Verduras», «Sumar el gasto». */
    await pg.waitForFunction(() => !document.querySelector('#jcOv .jc-f.pend'), null, { timeout: 20000 });
    await tap(pg.locator('#jcOv .jc-mas', { hasText: 'Gasto de afuera' }), '+ Gasto de afuera');
    await tap(pg.locator('#' + id + '-gq'), 'quién lo pagó'); await pg.selectOption('#' + id + '-gq', 'Josefina Del Bono');
    await tap(pg.locator('#' + id + '-gm'), 'cuánto'); await pg.keyboard.type('80000', { delay: 15 });
    await tap(pg.locator('#jcOv .jc-ch button', { hasText: 'Verduras' }), 'Verduras');
    await tap(pg.locator('#jcOv .jc-acc .jc-btn'), 'Sumar el gasto');
    await pg.waitForFunction(() => /Josefina puso \$80\.000/.test(document.getElementById('jcOv').innerText) && !document.querySelector('#jcOv .jc-gf'), null, { timeout: 20000 });
    const seg = Math.round((Date.now() - t0) / 100) / 10;
    console.log('       cargado en ' + seg + ' s con ' + toques + ' toques (y 6 nombres con Enter)');
    chk('el caso del viernes se carga en menos de 1 min y con unos 10 toques', seg < 60 && toques <= 10, { seg, toques });
    /* Lo que se ve. */
    const L = await pg.evaluate(([h, n]) => {
      const ov = document.getElementById('jcOv'), q = (s) => { const e = ov.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
      return { r1: q('.jc-r1'), r2: q('.jc-r2'), filas: [].map.call(ov.querySelectorAll('.jc-f'), (f) => f.innerText.replace(/\s+/g, ' ').trim()),
        gastos: [].map.call(ov.querySelectorAll('.jc-g'), (f) => f.innerText.replace(/\s+/g, ' ').trim()), todo: ov.innerText,
        plan: _jcPlan(_comCuenta(_comPed(h, n))).map((t) => ({ de: t.de.nombre, a: t.a.maleu ? 'Maleu' : t.a.nombre, r: t.r })),
        scrollW: Math.max(document.documentElement.scrollWidth, ov.querySelector('.jc-hoja').scrollWidth), ancho: Math.round(ov.querySelector('.jc-hoja').getBoundingClientRect().width) };
    }, [H, N]);
    console.log('       «' + L.r1 + '» / «' + L.r2 + '»'); L.filas.forEach((f) => console.log('       fila: «' + f + '»')); L.gastos.forEach((f) => console.log('       gasto: «' + f + '»'));
    chk('arriba: «7 personas · $26.172 cada uno»', L.r1 === '7 personas · $26.172 cada uno', L.r1);
    chk('arriba: «Total $183.202 = Maleu $103.202 + verduras $80.000»', L.r2 === 'Total $183.202 = Maleu $103.202 + verduras $80.000', L.r2);
    chk('una fila por persona, en el orden en que se cargaron', L.filas.length === 7 && /^Tadeo/.test(L.filas[0]) && NOMS.every((nm, i) => L.filas[i + 1].indexOf(nm) === 0), L.filas);
    chk('Josefina: «le deben $53.828»', /le deben \$53\.828/.test(L.filas[4]), L.filas[4]);
    chk('los otros 6: $26.172 y «Pagó»', [0, 1, 2, 3, 5, 6].every((i) => /\$26\.172 Pagó$/.test(L.filas[i])), L.filas);
    chk('el gasto en una línea: «Josefina puso $80.000 · verduras»', L.gastos.length === 1 && /^Josefina puso \$80\.000 · verduras/.test(L.gastos[0]), L.gastos);
    chk('sin «acompañante» ni «partes»', !/acompa|partes/i.test(L.todo), L.todo.match(/.{0,30}(acompa|partes).{0,30}/i));
    /* Quién le pasa a quién. */
    const veces = {}; L.plan.forEach((t) => { veces[t.de] = (veces[t.de] || 0) + 1; });
    const partidos = Object.keys(veces).filter((k) => veces[k] > 1), aM = L.plan.filter((t) => t.a === 'Maleu').reduce((s, t) => s + t.r, 0), aJ = L.plan.filter((t) => /Josefina/.test(t.a)).reduce((s, t) => s + t.r, 0);
    console.log('       plan: ' + L.plan.map((t) => t.de.split(' ')[0] + '→' + t.a.split(' ')[0] + ' ' + t.r).join(' · '));
    chk('a lo sumo una persona parte su pago', partidos.length <= 1 && Object.keys(veces).length === 6, veces);
    chk('montos a $100', L.plan.every((t) => t.r % 100 === 0), L.plan);
    chk('a Maleu ~$103.202 y a Josefina ~$53.828 (redondeo de a $100)', Math.abs(aM - 103202) <= 200 && Math.abs(aJ - 53828) <= 200, { aM, aJ });
    chk('7 transferencias (6 personas, una partida)', L.plan.length === 7, L.plan.length);
    await tap(pg.locator('#jcOv .jc-plan > summary'), 'Quién le pasa a quién');
    const lineas = await pg.locator('#jcOv .jc-plan .jc-t').count();
    chk('plegado, y al tocarlo muestra las 7', lineas === 7, lineas);
    chk('entra en 390', L.scrollW <= 390 && L.ancho <= 390, L);
    await pg.screenshot({ path: path.join(OUT, 'juntada_simple_390.png') });
    await pg.locator('#jcOv .jc-hoja').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await pg.screenshot({ path: path.join(OUT, 'juntada_simple_390_abajo.png') });
    await pg.locator('#jcOv .jc-hoja').evaluate((e) => { e.scrollTop = 0; });
    /* «Pagó» con deshacer, y la base. */
    const fila = (nm) => pg.locator('#jcOv .jc-f', { hasText: nm }).first();
    const base = () => pg.evaluate(([h, n]) => _jntRpc('juntada_pantalla', { grp: _comLbl(_comPed(h, n)) }).then((r) => (r.integrantes || []).filter((m) => m.pago).map((m) => m.nombre)), [H, N]);
    await tap(fila('Tati').locator('.jc-pago'), 'Pagó (Tati)');
    await pg.waitForFunction(() => { const a = document.getElementById('jcAviso'); return a && !a.hidden && /Pagó Tati/.test(a.innerText); }, null, { timeout: 5000 });
    chk('Pagó: la fila se tacha al instante y aparece «Deshacer»', await fila('Tati').evaluate((f) => f.classList.contains('ya') && f.querySelector('.jc-pago.on') !== null));
    await T(1500);
    chk('Pagó: la base lo guardó', (await base()).join(',') === 'Tati', await base());
    await tap(pg.locator('#jcAviso button', { hasText: 'Deshacer' }), 'Deshacer');
    await T(1500);
    chk('Deshacer: vuelve sin pagar, también en la base', !(await fila('Tati').evaluate((f) => f.classList.contains('ya'))) && (await base()).length === 0, await base());
    await tap(fila('Simón').locator('.jc-pago'), 'Pagó (Simón)'); await T(1500);
    const pl = await pg.evaluate(() => [].map.call(document.querySelectorAll('#jcOv .jc-plan .jc-t.ya'), (e) => e.innerText.replace(/\s+/g, ' ')));
    chk('el que pagó queda tachado en quién le pasa a quién', pl.length >= 1 && pl.every((t) => /^Simón/.test(t)), pl);
    /* Renombrar (Editar la lista → Cambiar nombre: «Sofi»). */
    await tap(pg.locator('#jcOv .jc-pie .jc-l', { hasText: 'Editar la lista' }), 'Editar la lista');
    chk('Editar: «Guardar en clientes» en los que no tienen ficha', await fila('Sofía').locator('button', { hasText: 'Guardar en clientes' }).count() === 1);
    await tap(fila('Sofía').locator('button', { hasText: 'Cambiar nombre' }), 'Cambiar nombre (Sofía → Sofi)');
    await pg.waitForFunction(() => [].some.call(document.querySelectorAll('#jcOv .jc-n > b'), (b) => b.textContent === 'Sofi'), null, { timeout: 10000 });
    chk('renombrar: ahora dice «Sofi», la cuenta sigue igual', await pg.evaluate(() => document.querySelector('#jcOv .jc-r1').innerText.trim()) === '7 personas · $26.172 cada uno');
    chk('sin errores de JS', errs.length === 0, errs);
  } catch (e) { mal++; console.log('  MAL  reventó: ' + (e && e.stack || e)); try { await pg.screenshot({ path: path.join(OUT, 'juntada_simple_error.png') }); } catch (x) {} }
  /* Sacar a todos y el gasto (siempre). Las filas quedan dadas de baja; `limpiar` las borra. */
  try {
    if (pg) await pg.evaluate(async ([h, n]) => {
      const p = _comPed(h, n), d = await _jntRpc('juntada_pantalla', { grp: _comLbl(p) });
      for (const g of (d.gastos || [])) await _jntRpc('juntada_gasto_directo', { grp: _comLbl(p), id: g.id, quitar: true });
      for (const m of (d.integrantes || [])) await _jntRpc('juntada_integrante_directo', { action: 'juntadaIntegrante', grp: _comLbl(p), nombre: m.nombre, quitar: true });
    }, [H, N]);
  } catch (e) { console.log('  (no pude sacar a todos: ' + e.message + ')'); }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal'); process.exit(mal ? 1 : 0);
})();
