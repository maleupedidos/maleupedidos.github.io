/* RUTA › RECORRIDO: LAS DECISIONES A, B y C DE TADEO (3/12/2026, 9:11 «sí a las tres»; flujos recorrido-negocio y
   recorrido-pantalla). Con un recorrido PRUEBA servido como respuesta de `mi_viernes_pantalla` (nunca stock real) y la
   sesión de la base en solo lectura (sbses_guarda.js).
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8155/app.html [ANCHOS=390,1440] [USUARIO=luqui] [APP=<html>]
       node probar_recorrido_abc.js
   A) Fuera del día: «Próximo recorrido · <día>» y ningún paso dice «hoy». «Salgo hoy» lo adelanta: el título dice «Hoy,
      … adelantado» y los pasos hablan de hoy. «Deshacer» vuelve.
   E) (1013) El adelanto vive en la base (`mv_adelantar`, servido acá): otro teléfono lo ve, y si la base no lo toma vuelve.
   B) «Le di la bolsa» deshabilitado hasta tener en mano lo que sale de un paso (freezer o proveedor), con «Para darla te
      falta» y el paso; «Ir al paso N» lleva ahí; tildado eso, se habilita. Lo que no tiene de dónde salir pregunta «Va sin».
   C) La carne es un paso de proveedor con su día: sin compra, «Cargar la carne» y la carne de las bolsas sin pieza; con
      la compra cargada, listo, con los cortes y las piezas cargadas. «Cargar la carne» abre Recibir › Carne. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8155/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number);
const USU = process.env.USUARIO || 'luqui';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 700))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
const masDias = (s, n) => { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const dow = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };

/* El recorrido de dentro de 2 días: Rep A (freezer Ustariz + PRUEBA Proveedor), Rep B (Ustariz + lomo SIN pieza = falta).
   El freezer de Lucas (Moresco) queda vacío: es el paso que dice «no sacás nada».
   La carne: el habitual se busca el día antes del recorrido (no hoy); `cargada` agrega la compra con sus piezas. */
function fixture(hoy, cargada) {
  const dia = masDias(hoy, 2), diaCarne = masDias(hoy, 1);
  const it = (a, nom, q, deps, provs, pieza, falta) => ({ a, nom, q, pieza: !!pieza, deps: deps || {}, provs: provs || [], falta: falta || 0 });
  return { ok: true, dia, hoy, desde: dia,
    depositos: { moresco: { nom: 'Deposito Moresco', de: 'Lucas Moresco', usuario: 'luqui' }, ustariz: { nom: 'Deposito Ustariz', de: 'Tadeo Ustariz', usuario: 'tadeo' } },
    capacidad: {},
    pedidos: [
      { k: 'Red|990101', h: 'Red', n: '990101', r: -990101, c: 'PRUEBA Cliente A', quien: 'PRUEBA Rep A', red: true, dada: false, ent: false, lote: '', barrio: '', reparte: '',
        items: [it('PMa', 'Pizza Margarita', 2, { ustariz: 2 }), it('TJyQ', 'Tarta Jamón y Queso', 3, {}, [{ prov: 'PRUEBA Proveedor', oc: 'OC-PR9', q: 3, cli: false }])], pz: [] },
      { k: 'Red|990102', h: 'Red', n: '990102', r: -990102, c: 'PRUEBA Cliente B', quien: 'PRUEBA Rep B', red: true, dada: false, ent: false, lote: '', barrio: '', reparte: '',
        items: [it('TV', 'Tarta Verdura', 1, { ustariz: 1 }), it('CLo', 'Carne Lomo', 1.2, {}, [], true, 1.2)], pz: [] },
      { k: 'Home|990103', h: 'Home', n: '990103', r: -990103, c: 'PRUEBA Robot', quien: 'Estancias del Pilar', red: false, dada: false, ent: false, lote: '9', barrio: 'Estancias del Pilar', reparte: '',
        items: [it('PMa', 'Pizza Margarita', 1, { ustariz: 1 })], pz: [] }],
    provs: [{ prov: 'PRUEBA Proveedor', total: 30000, lineas: [
      { oc: 'OC-PR9', a: 'TJyQ', nom: 'Tarta Jamón y Queso', q: 6, est: 'Pedido', cli: false, destino: 'ustariz', llega: dia, para: [{ k: 'Red|990101', q: 3 }] }] }],
    carne: { habitual: [{ prov: 'PRUEBA Carnes', n: 4, dow: dow(diaCarne), ult: masDias(hoy, -6) }],
      compras: cargada ? [{ id: 'CC-PR1', prov: 'PRUEBA Carnes', fecha: diaCarne, estado: 'Recibida', total: 250000,
        lineas: [{ a: 'CLo', corte: 'Carne Lomo', kg: 5.9, kgPed: null }, { a: 'CEn', corte: 'Carne Entraña', kg: 3.1, kgPed: null }],
        piezas: { CLo: { n: 5, kg: 5.973 } } }] : [] } };
}

async function textoPasos(pg) {
  /* El texto de cada paso, uno por uno (mvIr), y del encabezado. */
  return pg.evaluate(async () => {
    const n = _mvPasos(_mv.d).length, out = [];
    for (let i = 0; i < n; i++) { mvIr(i); await new Promise((r) => setTimeout(r, 30)); out.push(document.getElementById('mvBody').innerText); }
    mvIr(0); return out;
  });
}

(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES (estancias/scripts/migraciones/sesion_prueba.py crear)');
  const br = await pw.chromium.launch();
  for (const ancho of ANCHOS) {
    const movil = ancho < 500;
    console.log('\n=== Recorrido A·B·C · ' + ancho + 'px ===');
    const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
      movil ? { viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
    await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
      window.__confirms=[]; window.__confirmResp=true; window.confirm=function(m){window.__confirms.push(String(m).slice(0,200));return window.__confirmResp;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};
      try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU, ['mv_adelantar', 'mv_tildar', 'stock_contar_directo', 'stock_traspaso_directo']));
    const hoy = iso(new Date());
    const estado = { cargada: false, pedidos: [], adel: null, adelantar: [], adelFalla: false, tics: {}, tildar: [], ticFalla: false };
    /* (1014) Los tildes viven en la base: `mv_tildar` se sirve acá. `ticFalla` simula que no hay señal. */
    await ctx.route(/\/rest\/v1\/rpc\/mv_tildar/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const p = (b && b.p) || {};
      if (estado.ticFalla) return r.abort('internetdisconnected');
      estado.tildar.push(p);
      (p.claves || []).forEach((k) => { if (p.si) estado.tics[k] = 1; else delete estado.tics[k]; });
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, tics: estado.tics }) });
    });
    await ctx.route(/\/rest\/v1\/rpc\/mi_viernes_pantalla/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      estado.pedidos.push((b && b.p) || {});
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign(fixture(hoy, estado.cargada), { adel: estado.adel, tics: estado.tics })) });
    });
    /* (E, 1013) El adelanto vive en la base: `mv_adelantar` se sirve acá (la prueba nunca escribe). `adelFalla` simula que
       la base no lo toma. */
    await ctx.route(/\/rest\/v1\/rpc\/mv_adelantar/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const p = (b && b.p) || {}; estado.adelantar.push(p);
      if (estado.adelFalla) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, err: 'falla simulada' }) });
      estado.adel = p.si ? { dia: p.dia, hoy, por: USU, porNom: 'Lucas Moresco' } : null;
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, adel: estado.adel }) });
    });
    /* (LL, 3/12) «Al llegar a lo de Tadeo»: el stock y el ideal (catalogo_pantalla), el conteo y el pase se sirven acá; la
       prueba nunca escribe stock. `acomodar` = cuántas veces el primer conteo contesta «se está acomodando». */
    const cat = { ok: true, productos: { 'PRUEBA Proveedor': [
      { a: 'PMa', n: 'Pizza — Margarita', cat: 'Pizza', u: 'u', pd: { ustariz: 12, moresco: 1 }, pr: { ustariz: 1 }, idl: { ustariz: 15 } },
      { a: 'TV', n: 'Tarta — Verdura', cat: 'Tarta', u: 'u', pd: { ustariz: 5 }, pr: {}, idl: {} },
      { a: 'TJyQ', n: 'Tarta — Jamón y Queso', cat: 'Tarta', u: 'u', pd: { ustariz: 3 }, pr: {}, idl: { ustariz: 5 } },
      { a: 'PPM', n: 'Pack Pizza — Muzzarella', cat: 'Pack Pizza', u: 'u', pd: { ustariz: 40, moresco: 4 }, pr: { ustariz: 2 }, idl: { ustariz: 30 } },
      { a: 'EJyQ', n: 'Empanadas — Jamón y Queso', cat: 'Empanadas', u: 'u', pd: { ustariz: 20 }, pr: {}, idl: { ustariz: 15 } }],
      'PRUEBA Carnes': [{ a: 'CLo', n: 'Carne — Lomo', cat: 'Carne', u: 'kg', pd: { ustariz: 9 }, pr: {}, idl: { ustariz: 1 } }] } };
    estado.contar = []; estado.pases = []; estado.acomodar = 0;
    await ctx.route(/\/rest\/v1\/rpc\/catalogo_pantalla/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(cat) }));
    await ctx.route(/\/rest\/v1\/rpc\/stock_contar_directo/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const p = (b && b.p) || {}; estado.contar.push(p);
      if (p.abbr === 'PMa' && estado.acomodar > 0) { estado.acomodar--; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, acomodando: true, error: 'PMa se esta acomodando' }) }); }
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, directo: true, baseEscribio: true, abbr: p.abbr }) });
    });
    await ctx.route(/\/rest\/v1\/rpc\/stock_traspaso_directo/, (r) => {
      let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const p = (b && b.p) || {}; estado.pases.push(p);
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, directo: true, baseEscribio: true, abbr: p.abbr }) });
    });
    /* APP=<archivo>: sirve ese app.html (la vuelta atrás: `git show main:app.html > app_viejo_tmp.html`). */
    if (process.env.APP) { const html = require('fs').readFileSync(process.env.APP, 'utf8'); await ctx.route(/\/app\.html(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })); }
    const pg = await ctx.newPage();
    const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
    pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
    await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
    await T(2500);
    await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_/.test(k)) localStorage.removeItem(k); }); localStorage.setItem('mv_siempre', '1'); go('ruta'); });
    await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('viernesView'), null, { timeout: 90000 }).catch(() => {});
    await T(1500);
    await pg.evaluate(() => switchTab('viernes'));
    const armo = await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.carne, null, { timeout: 60000 }).then(() => true).catch(() => false);
    if (!chk('arma el recorrido PRUEBA', armo)) { await ctx.close(); continue; }
    const D = fixture(hoy, false);

    /* ── A ── (SIN_A=1 la saltea: para correr B y C contra una versión vieja) */
    if (!process.env.SIN_A) {
    const tit = await pg.evaluate(() => document.querySelector('.mv-dia').textContent);
    const TH = await pg.evaluate(() => _mvHoja(_mv.d, _mvPasos(_mv.d), _mvTics(_mv.d.dia)).T);
    chk('A + F: fuera del día dice «Próximo recorrido» con el día de la hoja: el de la carne, antes del recorrido (' + tit + ')', /^Próximo recorrido · \S+ \d+\/\d+$/.test(tit) && TH < D.dia && tit.indexOf(String(+TH.slice(8)) + '/' + (+TH.slice(5, 7))) >= 0, { tit, TH });
    const txt = await textoPasos(pg);
    const conHoy = txt.map((t, i) => ({ i: i + 1, l: t.split('\n').filter((l) => /\bhoy\b/i.test(l) && !/^Hoy es .*Salís hoy/i.test(l.trim()) && !/Salgo hoy/.test(l)) })).filter((x) => x.l.length);
    chk('A: ningún paso dice «hoy» fuera del día (' + txt.length + ' pasos mirados)', txt.length >= 5 && !conHoy.length, conHoy);
    chk('A: el freezer vacío dice «En este recorrido no sacás»', txt.some((t) => /En este recorrido no sacás nada de acá/.test(t)), txt.map((t) => t.slice(0, 80)));
    chk('A: el contador de la pestaña no apura fuera del día', await pg.evaluate(() => (document.getElementById('tabViernesCount') || {}).textContent === ''));
    chk('A: la primera lectura no manda `desde`', !estado.pedidos[0].desde, estado.pedidos);
    const nAntes = estado.pedidos.length;
    const bA = await pg.locator('.mv-adel-si button').first();
    chk('A: ofrece «Salgo hoy»', (await bA.count()) === 1);
    await bA.click(); await T(800);
    const titA = await pg.evaluate(() => document.querySelector('.mv-dia').textContent);
    chk('A: adelantado, el título dice hoy y el recorrido de su día (' + titA + ')', /^Hoy, .* · el recorrido del .*, adelantado$/.test(titA), titA);
    if (process.env.OUT) await pg.screenshot({ path: require('path').join(process.env.OUT, 'abc_' + ancho + '_adelantado.png') });
    chk('E: «Salgo hoy» se guarda en la base (mv_adelantar, si, ' + D.dia + ')', estado.adelantar.length === 1 && estado.adelantar[0].si === true && estado.adelantar[0].dia === D.dia, estado.adelantar);
    chk('E: y vuelve a leer el recorrido de la base', estado.pedidos.length > nAntes, estado.pedidos.length);
    chk('E: nada del adelanto en el teléfono', await pg.evaluate(() => localStorage.getItem('mv_adel') === null));
    chk('E: lo marqué yo: «Lo adelantaste a hoy»', /Lo adelantaste a hoy/.test(await pg.evaluate(() => document.querySelector('.mv-adel').textContent)));
    const txtA = await textoPasos(pg);
    chk('A: adelantado, el freezer vacío dice «Hoy no sacás»', txtA.some((t) => /Hoy no sacás nada de acá/.test(t)), txtA.map((t) => t.slice(0, 80)));
    chk('A: adelantado entero: la carne sin comprar también es de hoy', await pg.evaluate(() => { const c = _mvPasos(_mv.d).filter((p) => p.tipo === 'carne')[0]; return !!c && c.dia === _mvHoyIso() && /^Carne · hoy, /.test(c.s); }));
    chk('A: adelantado, el contador de la pestaña cuenta', await pg.evaluate(() => /^\d+$/.test((document.getElementById('tabViernesCount') || {}).textContent)));
    await pg.locator('.mv-adel .mv-lnk').click(); await T(600);
    chk('A: «Deshacer» vuelve al próximo recorrido', /^Próximo recorrido/.test(await pg.evaluate(() => document.querySelector('.mv-dia').textContent)) && !(await pg.evaluate(() => localStorage.getItem('mv_adel'))));
    chk('E: «Deshacer» también va a la base (mv_adelantar sin si)', estado.adelantar.length === 2 && !estado.adelantar[1].si, estado.adelantar);
    /* E: otro teléfono. Lo adelantó Tadeo desde el suyo: este, sin nada guardado, lo ve igual al volver a leer. */
    estado.adel = { dia: D.dia, hoy, por: 'tadeo', porNom: 'Tadeo Ustariz' };
    await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_adel/.test(k)) localStorage.removeItem(k); }); return mvPedir(true); }); await T(400);
    const titT = await pg.evaluate(() => document.querySelector('.mv-dia').textContent + ' | ' + ((document.querySelector('.mv-adel') || {}).textContent || ''));
    chk('E: lo adelantó otro desde su teléfono y acá se ve: «Lo adelantó Tadeo a hoy» (' + titT + ')', /adelantado/.test(titT) && /Lo adelantó Tadeo a hoy/.test(titT), titT);
    await pg.locator('.mv-adel .mv-lnk').click(); await T(600);
    /* E: la base no lo toma → vuelve como estaba y avisa. */
    estado.adelFalla = true;
    /* El cartel de Ruta es su propio showToast (del módulo, no el de window): se lee en pantalla, #rutToast. */
    await pg.locator('.mv-adel-si button').first().click(); await T(800);
    const fal = await pg.evaluate(() => ({ t: document.querySelector('.mv-dia').textContent, toasts: [(document.getElementById('rutToast') || {}).textContent || ''] }));
    chk('E: si la base no lo toma, vuelve a «Próximo recorrido» y avisa', /^Próximo recorrido/.test(fal.t) && fal.toasts.some((x) => /No se pudo adelantar/.test(x)), fal);
    estado.adelFalla = false;

    }
    /* ── F: la hoja de ruta ── */
    const f0 = await pg.evaluate(() => { mvIr(_mvHoja(_mv.d, _mvPasos(_mv.d), _mvTics(_mv.d.dia)).idx[0]); const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia)); return { solo: H.idx.map((j) => ps[j].tipo), desp: H.despues.length, prog: document.querySelector('.mv-prog span').textContent, pie: document.querySelectorAll('.mv-pie button').length, acc: document.querySelectorAll('.mv-pie .mv-accion').length }; });
    chk('F: la hoja del próximo día con algo es solo la carne; lo del recorrido va después (' + f0.desp + ' paradas)', f0.solo.length === 1 && f0.solo[0] === 'carne' && f0.desp >= 5 && f0.prog === 'Parada 1 de 1', f0);
    chk('F: abajo, una sola acción grande y las dos flechas', f0.pie === 3 && f0.acc === 1, f0);
    await pg.evaluate(() => { window.__dowCarne = _mv.d.carne.habitual[0].dow; _mv.d.carne.habitual[0].dow = new Date().getDay(); mvRender(); _mvContar(); }); await T(200);
    const f1 = await pg.evaluate(() => ({ t: document.querySelector('.mv-dia').textContent, adel: (document.querySelector('.mv-adel-si') || {}).textContent || '', n: (document.getElementById('tabViernesCount') || {}).textContent, acc: document.querySelector('.mv-pie .mv-accion').textContent }));
    chk('F: si hoy hay que buscar la carne: «Hoy, … · tu hoja de ruta», con «Cargar la carne» abajo (' + f1.t + ')', /^Hoy, \S+ \d+\/\d+ · tu hoja de ruta$/.test(f1.t) && f1.acc === 'Cargar la carne', f1);
    chk('F: y ofrece traer lo de después: «Después: …, N paradas. ¿Las hacés hoy?» (' + f1.adel + ')', /^Después: \S+ \d+\/\d+, \d+ paradas\. ¿Las hacés hoy\?Salgo hoy$/.test(f1.adel), f1.adel);
    chk('F: el contador de la pestaña cuenta la parada de hoy', f1.n === '1', f1.n);
    if (process.env.OUT) await pg.screenshot({ path: require('path').join(process.env.OUT, 'abc_' + ancho + '_hoja_hoy.png') });
    await pg.evaluate(() => { _mv.d.carne.habitual[0].dow = window.__dowCarne; mvRender(); _mvContar(); }); await T(200);

    /* ── C (sin cargar) ── */
    const ps = await pg.evaluate(() => _mvPasos(_mv.d).map((p) => ({ t: p.tipo, id: p.id, tt: p.t, s: p.s })));
    const iC = ps.findIndex((p) => p.t === 'carne');
    chk('C: la carne es un paso de proveedor, antes del recorrido porque se busca el día antes (paso ' + (iC + 1) + ')', iC === 0 && ps[0].tt === 'Retirás de PRUEBA Carnes', ps);
    if (iC >= 0) {
    await pg.evaluate((i) => mvIr(i), iC); await T(200);
    const c0 = await pg.evaluate(() => ({ s: document.querySelector('.mv-donde p').textContent, txt: document.querySelector('.mv-paso').innerText, btn: [].map.call(document.querySelectorAll('.mv-paso button'), (b) => b.textContent), acc: document.querySelector('.mv-pie .mv-accion').textContent }));
    chk('C: su día propio, y cuándo se suele buscar (' + c0.s + ')', /^Carne · \S+ \d+\/\d+ \(se suele buscar el \S+\)$/.test(c0.s), c0.s);
    chk('C: sin cargar, la carne de las bolsas que no tiene pieza (1,200 kg de Lomo para Rep B)', /1,200 kg[\s\S]*Carne Lomo[\s\S]*para PRUEBA Rep B/.test(c0.txt), c0.txt);
    chk('C: dice a dónde va: el Depósito Ustariz (Tadeo, 3/12 10:10 y 12:35: se dice depósito)', /La llevás al Depósito Ustariz \(principal\)\. La carne siempre sale de ahí/.test(c0.txt) && /Recibir › Carne, en el Depósito Ustariz/.test(c0.txt), c0.txt);
    chk('C: «Pagar al retirar» en la parada y «Cargar la carne» como acción grande del pie', c0.btn.indexOf('Pagar al retirar') >= 0 && c0.acc === 'Cargar la carne', c0);
    chk('C: sin cargar, el paso no está listo', await pg.evaluate((i) => !_mvPasoListo(_mvPasos(_mv.d)[i], _mvTics(_mv.d.dia)), iC));
    await pg.evaluate(() => { window.__irCarne = 0; const f = window.irRecibirCarne; window.irRecibirCarne = function () { window.__irCarne++; return f && f(); }; });
    const rC = await pg.locator('.mv-pie button', { hasText: 'Cargar la carne' }).click().then(() => true).catch((e) => String(e));
    await T(800);
    chk('C: «Cargar la carne» abre Recibir › Carne', rC === true && await pg.evaluate(() => window.__irCarne === 1), rC);
    await pg.evaluate(() => { go('ruta'); switchTab('viernes'); }); await T(800);
    }

    /* ── B ── */
    const iA = ps.findIndex((p) => p.id === 'bolsa:PRUEBA Rep A'), iB = ps.findIndex((p) => p.id === 'bolsa:PRUEBA Rep B');
    await pg.evaluate((i) => mvIr(i), iA); await T(200);
    const b0 = await pg.evaluate(() => ({ dis: document.querySelector('.mv-pie .mv-dar').disabled, falta: (document.querySelector('.mv-falta-box') || {}).innerText || '', ir: [].map.call(document.querySelectorAll('.mv-falta-box button'), (b) => b.textContent) }));
    chk('B: sin nada tildado, «Le di la bolsa» está deshabilitado', b0.dis === true, b0);
    if (process.env.OUT) { await pg.evaluate(() => { const b = document.querySelector('.mv-falta-box'); if (b) b.scrollIntoView({ block: 'start' }); }); await pg.screenshot({ path: require('path').join(process.env.OUT, 'abc_' + ancho + '_bolsa_falta.png') }); await pg.evaluate(() => window.scrollTo(0, 0)); }
    chk('B + F: dice qué falta y de qué parada o de qué día (Pizza del freezer de Tadeo, Tarta de PRUEBA Proveedor)', /Sacar del Depósito Ustariz · (parada \d|del \S+ \d+\/\d+):\s*(\d+ [^\n]*\n)*\d+ Pizza Margarita/.test(b0.falta) && /Retirar de PRUEBA Proveedor · (parada \d|del \S+ \d+\/\d+):\s*(\d+ [^\n]*\n)*\d+ Tarta Jamón y Queso/.test(b0.falta), b0.falta);
    const nTam = await pg.evaluate(() => { const b = document.querySelector('.mv-pie .mv-dar').getBoundingClientRect(); return Math.round(b.height); });
    chk('B: el botón deshabilitado sigue grande (' + nTam + ' px)', nTam >= 44);
    /* «Ir al paso» lleva al freezer; se tilda; vuelve a la bolsa. */
    const iUst = ps.findIndex((p) => p.id === 'dep:ustariz'), iProv = ps.findIndex((p) => p.id === 'prov:PRUEBA Proveedor');
    const irTxt = await pg.evaluate((i) => { const b = [].filter.call(document.querySelectorAll('.mv-falta-box button'), (x) => x.getAttribute('onclick') === 'mvIr(' + i + ')')[0]; if (!b) return ''; b.click(); return b.textContent; }, iUst); await T(300);
    chk('B: «' + irTxt + '» lleva al freezer de Tadeo', /^Ir a /.test(irTxt) && await pg.evaluate((i) => _mvPaso(_mv.d.dia, 99) === i, iUst), irTxt);
    chk('F: una parada de otro día, abierta a propósito, lo dice y deja volver a la hoja', /Esta parada es del \S+ \d+\/\d+/.test(await pg.evaluate(() => document.getElementById('mvBody').innerText)) && (await pg.locator('#mvBody .mv-lnk', { hasText: 'Volver a la hoja' }).count()) === 1);
    await pg.evaluate(() => [].forEach.call(document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]'), (li) => { if (li.getAttribute('aria-checked') !== 'true' && /PRUEBA Rep A/.test(li.textContent)) li.click(); }));
    await pg.evaluate((i) => mvIr(i), iA); await T(200);
    const b1 = await pg.evaluate(() => ({ dis: document.querySelector('.mv-pie .mv-dar').disabled, falta: (document.querySelector('.mv-falta-box') || {}).innerText || '' }));
    chk('B: con el freezer tildado, falta solo el proveedor', b1.dis && !/Pizza/.test(b1.falta) && /Tarta Jamón y Queso/.test(b1.falta), b1);
    chk('B: tocar el botón deshabilitado no da la bolsa', await pg.evaluate(() => { const q = (window.syncQueue || []).length; document.querySelector('.mv-pie .mv-dar').click(); return (window.syncQueue || []).length === q; }));
    await pg.evaluate((i) => mvIr(i), iProv); await T(200);
    await pg.evaluate(() => [].forEach.call(document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]'), (li) => { if (li.getAttribute('aria-checked') !== 'true') li.click(); }));
    await pg.evaluate((i) => mvIr(i), iA); await T(200);
    const b2 = await pg.evaluate(() => ({ dis: document.querySelector('.mv-pie .mv-dar').disabled, falta: !!document.querySelector('.mv-falta-box') }));
    chk('B: con todo en mano, «Le di la bolsa» se habilita y no hay «te falta»', !b2.dis && !b2.falta, b2);
    /* Rep B: el lomo no tiene pieza (falta sin origen) → se avisa y pregunta; lo suyo del freezer de Tadeo, tildado. */
    await pg.evaluate((i) => mvIr(i), iUst); await T(200);
    await pg.evaluate(() => [].forEach.call(document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]'), (li) => { if (li.getAttribute('aria-checked') !== 'true') li.click(); }));
    await pg.evaluate((i) => mvIr(i), iB); await T(200);
    const b3 = await pg.evaluate(() => ({ dis: document.querySelector('.mv-pie .mv-dar').disabled, avisos: [].map.call(document.querySelectorAll('.mv-paso .mv-aviso'), (a) => a.innerText).join(' | ') }));
    chk('B: Rep B (lo que sale de un paso, tildado) se puede dar, y avisa «Va sin» el lomo sin pieza', !b3.dis && /Va sin 1,200 kg Carne Lomo: avisale a PRUEBA/.test(b3.avisos), b3);
    await pg.evaluate(() => { window.__confirms = []; window.__confirmResp = false; });
    await pg.evaluate(() => document.querySelector('.mv-pie .mv-dar').click()); await T(300);
    const cf = await pg.evaluate(() => window.__confirms.slice());
    chk('B: dar la bolsa de Rep B pregunta «Va sin … ¿Le avisaste?» (y al decir que no, no la da)', cf.some((m) => /^Va sin 1,200 kg Carne Lomo\.[\s\S]*Le avisaste a PRUEBA/.test(m)), cf);
    await pg.evaluate(() => { window.__confirmResp = true; });

    /* ── T (1014): los tildes viven en la base ── */
    chk('T: cada tilde sube a la base (mv_tildar: ' + estado.tildar.length + ' envíos, ' + Object.keys(estado.tics).length + ' tildes)', estado.tildar.length > 0 && Object.keys(estado.tics).some((k) => /^dep:ustariz\|\|/.test(k)) && Object.keys(estado.tics).some((k) => /^prov:PRUEBA Proveedor\|\|/.test(k)), estado.tildar.slice(0, 3));
    chk('T: nada de tildes guardados en el teléfono', await pg.evaluate(() => Object.keys(localStorage).every((k) => !/^mv_tic_/.test(k)) && !(JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]')).length));
    /* Otro teléfono destilda uno: acá se ve al volver a leer. */
    const kOtro = Object.keys(estado.tics).filter((k) => /^dep:ustariz\|\|/.test(k))[0];
    delete estado.tics[kOtro];
    await pg.evaluate(() => mvPedir(true)); await T(400);
    await pg.evaluate((i) => mvIr(i), iUst); await T(200);
    const tOtro = await pg.evaluate((k) => { const t = _mvTics(_mv.d.dia); return { tiene: !!t[k], marcados: document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length, total: document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]').length }; }, kOtro);
    chk('T: lo que destildó otro teléfono se ve destildado acá (' + tOtro.marcados + ' de ' + tOtro.total + ')', !tOtro.tiene && tOtro.marcados === tOtro.total - 1, tOtro);
    /* Sin señal: se ve tildado igual, avisa, y sube solo cuando vuelve. */
    estado.ticFalla = true;
    await pg.evaluate(() => { const li = [].filter.call(document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]'), (x) => x.getAttribute('aria-checked') !== 'true')[0]; if (li) li.click(); }); await T(500);
    const tSin = await pg.evaluate(() => ({ cola: JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]').length, aviso: (document.querySelector('.mv-cola') || {}).textContent || '', marcados: document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length, total: document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]').length }));
    chk('T: sin señal, el tilde se ve en el acto y avisa que sube solo (' + tSin.aviso + ')', tSin.cola === 1 && /Sin señal: un tilde quedó guardado en este teléfono/.test(tSin.aviso) && tSin.marcados === tSin.total, tSin);
    estado.ticFalla = false;
    await pg.evaluate(() => _mvTicSubir()); await T(500);
    const tVuelve = await pg.evaluate(() => ({ cola: JSON.parse(localStorage.getItem('mv_ticq_' + _mv.d.dia) || '[]').length, aviso: !!document.querySelector('.mv-cola') }));
    chk('T: cuando vuelve la señal, sube y el aviso se va', tVuelve.cola === 0 && !tVuelve.aviso && !!estado.tics[kOtro], tVuelve);

    /* ── C (cargada) ── */
    if (iC >= 0) {
    estado.cargada = true;
    await pg.evaluate(() => mvPedir(true)); await T(800);
    await pg.evaluate((i) => mvIr(i), iC); await T(200);
    const c1 = await pg.evaluate((i) => ({ listo: _mvPasoListo(_mvPasos(_mv.d)[i], _mvTics(_mv.d.dia)), txt: document.querySelector('.mv-paso').innerText, s: document.querySelector('.mv-donde p').textContent }), iC);
    chk('C: con la compra cargada el paso queda listo', c1.listo, c1);
    chk('C: cargada, dice la compra y cada corte con sus piezas (Lomo 5 piezas, Entraña sin piezas todavía)', /Cargada: CC-PR1/.test(c1.txt) && /Carne Lomo\s*5 piezas cargadas/.test(c1.txt) && /Carne Entraña\s*sin piezas cargadas todavía/.test(c1.txt), c1.txt);
    chk('C: cargada, «Pagás al retirar» con el total ($250.000)', /250\.000/.test(c1.txt), c1.txt);
    chk('C: cargada, ya no dice cuándo se suele buscar', !/se suele buscar/.test(c1.s), c1.s);
    }
    /* ── F: «Saqué todo» y la hoja que avanza ── */
    await pg.evaluate((i) => { [].forEach.call(document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]'), () => {}); mvIr(i); }, iUst); await T(200);
    const kU = await pg.evaluate(() => Object.keys(_mvTics(_mv.d.dia)).filter((k) => /^dep:ustariz\|\|/.test(k)));
    await pg.evaluate((ks) => { _mvTicSet(ks, false); mvRender(); }, kU); await T(400);
    const s0 = await pg.evaluate(() => ({ acc: document.querySelector('.mv-pie .mv-accion').textContent, marc: document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length, tot: document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]').length }));
    await pg.locator('.mv-pie .mv-accion').click(); await T(400);
    const s1 = await pg.evaluate(() => ({ acc: document.querySelector('.mv-pie .mv-accion').textContent, marc: document.querySelectorAll('.mv-paso li.mv-f[aria-checked="true"]').length, tot: document.querySelectorAll('.mv-paso li.mv-f[role="checkbox"]').length }));
    chk('F: «Saqué todo» tilda la parada entera de una (' + s0.marc + ' → ' + s1.marc + ' de ' + s1.tot + ') y se queda ahí', s0.acc === 'Saqué todo' && s0.marc === 0 && s1.tot > 1 && s1.marc === s1.tot && s1.acc !== 'Saqué todo', { s0, s1 });
    if (iC >= 0) {
      const f2 = await pg.evaluate(() => { const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia)); return { T: H.T, t: document.querySelector('.mv-dia').textContent, carne: H.idx.some((j) => ps[j].tipo === 'carne' && ps[j].dia < H.T) }; });
      chk('F: hecha la carne, la hoja pasa al día del recorrido (' + f2.t + ')', f2.T === D.dia && /^Próximo recorrido · /.test(f2.t) && !f2.carne, f2);
    }
    /* ── LL: «Al llegar a lo de Tadeo» en tres paradas (3/12/2026, arreglo 3º del flujo recorrido-pantalla) ── */
    if (!process.env.SIN_LL) {
    const ids = await pg.evaluate(() => _mvPasos(_mv.d).map((p) => p.id));
    const iCnt = ids.indexOf('llegar:contar'), iFin = ids.indexOf('fin'), iCasa = ids.indexOf('llegar:casa');
    chk('LL: tres paradas al final, en orden: contar → recibir → casa', iCnt >= 0 && iFin === iCnt + 1 && iCasa === iFin + 1 && iCasa === ids.length - 1, ids);
    await pg.evaluate((i) => mvIr(i), iCnt);
    await pg.waitForFunction(() => document.querySelectorAll('.mv-paso .mv-num input').length > 0, null, { timeout: 15000 }).catch(() => {});
    const c0 = await pg.evaluate(() => ({ txt: document.querySelector('.mv-paso').innerText, filas: [].map.call(document.querySelectorAll('.mv-paso .mv-num input'), (x) => x.getAttribute('data-a') + '=' + x.value), acc: document.querySelector('.mv-pie .mv-accion').textContent }));
    chk('LL contar: «Contá lo que hay», 1 de 3, antes de bajar lo del auto', /Al llegar a lo de Tadeo · 1 de 3/i.test(c0.txt) && /Contá lo que hay/.test(c0.txt) && /antes de bajar lo del auto/.test(c0.txt), c0.txt.slice(0, 300));
    chk('LL contar: lo que tocó el recorrido (Pizza y Tarta Verdura del depósito, Tarta JyQ del proveedor), sin la carne (' + c0.filas.join(' ') + ')', c0.filas.length === 3 && c0.filas.indexOf('PMa=10') >= 0 && c0.filas.indexOf('TV=4') >= 0 && c0.filas.indexOf('TJyQ=3') >= 0, c0.filas);
    chk('LL contar: el ERP espera sin lo de la bolsa sin dar, y lo dice', /El ERP dice 10 \(2 más ya van en una bolsa\)/.test(c0.txt) && /todavía no diste ya salió del depósito/.test(c0.txt), c0.txt);
    chk('LL contar: la acción del pie es «Guardar el conteo»', c0.acc === 'Guardar el conteo', c0.acc);
    /* Escribiendo, un repintado de atrás no le saca el teclado. */
    await pg.locator('.mv-paso input[data-a="TV"]').fill('3');
    const foco = await pg.evaluate(() => { const a = document.activeElement; mvRender(); return document.activeElement === a && a.getAttribute('data-a') === 'TV' && a.value === '3'; });
    chk('LL contar: con un número a medio escribir, un repintado de atrás no le saca el campo', foco);
    await pg.evaluate(() => document.activeElement.blur()); await T(500);
    chk('LL contar: dice la diferencia («Contaste 1 de menos»)', /Contaste 1 de menos/.test(await pg.evaluate(() => document.querySelector('.mv-paso').innerText)));
    estado.contar = []; estado.acomodar = 1;
    await pg.locator('.mv-pie .mv-accion').click(); await T(300);
    chk('LL contar: mientras viaja, «Guardando…» y apagado', await pg.evaluate(() => { const b = document.querySelector('.mv-pie .mv-accion'); return b.textContent === 'Guardando…' && b.disabled; }));
    await pg.waitForFunction(() => /Conteo guardado/.test(document.querySelector('.mv-paso').innerText), null, { timeout: 20000 }).catch(() => {});
    const cP = {}; estado.contar.forEach((p) => { (cP[p.abbr] = cP[p.abbr] || []).push(p); });
    chk('LL contar: manda el conteo de Ustariz con lo de la bolsa sin dar sumado (PMa 12, TV 4, TJyQ 3)', ['PMa', 'TV', 'TJyQ'].every((a) => cP[a]) && cP.PMa.slice(-1)[0].cantidad === 12 && cP.TV.slice(-1)[0].cantidad === 4 && cP.TJyQ.slice(-1)[0].cantidad === 3 && estado.contar.every((p) => p.deposito === 'ustariz' && /\S/.test(p.clientOpId || '')), estado.contar);
    chk('LL contar: «se está acomodando» se reintenta solo, con el mismo clientOpId', cP.PMa && cP.PMa.length === 2 && cP.PMa[0].clientOpId === cP.PMa[1].clientOpId, cP.PMa);
    chk('LL contar: guardado, la parada queda lista', await pg.evaluate((i) => _mvPasoListo(_mvPasos(_mv.d)[i], _mvTics(_mv.d.dia)), iCnt));
    /* Recibir: sin el párrafo «salió del auto». */
    await pg.evaluate((i) => mvIr(i), iFin); await T(200);
    const r0 = await pg.evaluate(() => document.querySelector('.mv-paso').innerText);
    chk('LL recibir: 2 de 3, «Recibir de PRUEBA Proveedor» y sin el párrafo «salió del auto»', /Al llegar a lo de Tadeo · 2 de 3/i.test(r0) && /Recibir de PRUEBA Proveedor/.test(r0) && !/salió del auto/.test(r0), r0);
    /* ¿Qué te llevás a tu casa? */
    await pg.evaluate((i) => mvIr(i), iCasa);
    await pg.waitForFunction(() => document.querySelectorAll('.mv-paso .mv-num input').length > 0, null, { timeout: 15000 }).catch(() => {});
    const k0 = await pg.evaluate(() => ({ txt: document.querySelector('.mv-paso').innerText, filas: [].map.call(document.querySelectorAll('.mv-paso .mv-num input'), (x) => x.getAttribute('data-a') + '=' + x.value), acc: document.querySelector('.mv-pie .mv-accion').textContent }));
    chk('LL casa: lo que pasa del ideal, ya sugerido (PPM 40−2−30 = 8, EJyQ 20−15 = 5); no la pizza bajo el ideal ni la carne (' + k0.filas.join(' ') + ')', k0.filas.length === 2 && k0.filas.indexOf('PPM=8') >= 0 && k0.filas.indexOf('EJyQ=5') >= 0, k0.filas);
    chk('LL casa: avisa lo que falta recibir y lo que no tiene ideal', /Todavía no recibiste lo de PRUEBA Proveedor/.test(k0.txt) && /Sin ideal cargado, no sugiero nada de: [^.]*Verdura/.test(k0.txt), k0.txt);
    chk('LL casa: el pie dice cuánto («Me llevo 13 unidades»)', k0.acc === 'Me llevo 13 unidades', k0.acc);
    chk('LL casa: el cuadre está en la última parada', await pg.evaluate(() => !!document.querySelector('.mv-paso .mv-cuadre') && !!_mvPasos(_mv.d).slice(-1)[0].cuadre));
    await pg.locator('.mv-paso .mv-fcnt:has(input[data-a="PPM"]) .mv-nb').first().click(); await T(200);
    const k1 = await pg.evaluate(() => ({ v: document.querySelector('.mv-paso input[data-a="PPM"]').value, acc: document.querySelector('.mv-pie .mv-accion').textContent }));
    chk('LL casa: «−» baja uno y el pie lo sigue (PPM 7, «Me llevo 12 unidades»)', k1.v === '7' && k1.acc === 'Me llevo 12 unidades', k1);
    await pg.locator('.mv-paso input[data-a="EJyQ"]').fill('99');
    chk('LL casa: no deja llevarse más de lo libre (EJyQ 99 → 20)', await pg.evaluate(() => document.querySelector('.mv-paso input[data-a="EJyQ"]').value === '20'));
    await pg.locator('.mv-paso input[data-a="EJyQ"]').fill('5');
    await pg.evaluate(() => document.activeElement.blur()); await T(400);
    estado.pases = [];
    await pg.locator('.mv-pie .mv-accion').click();
    await pg.waitForFunction(() => /Listo: ya está en el Depósito Moresco/.test(document.querySelector('.mv-paso').innerText), null, { timeout: 20000 }).catch(() => {});
    chk('LL casa: pregunta antes de pasar', await pg.evaluate(() => window.__confirms.some((m) => /Pasás 12 unidades del Depósito Ustariz al Depósito Moresco/.test(m))));
    const pP = estado.pases.map((p) => p.abbr + ':' + p.cantidad + ':' + p.desde + '>' + p.hacia).sort();
    chk('LL casa: traspaso real Ustariz → Moresco (EJyQ 5, PPM 7)', pP.join(' ') === 'EJyQ:5:ustariz>moresco PPM:7:ustariz>moresco' && estado.pases.every((p) => /\S/.test(p.clientOpId || '')), estado.pases);
    chk('LL casa: guardado, la parada queda lista y lo dice', await pg.evaluate((i) => _mvPasoListo(_mvPasos(_mv.d)[i], _mvTics(_mv.d.dia)) && /Te llevaste 7 al Depósito Moresco/.test(document.querySelector('.mv-paso').innerText), iCasa));
    if (process.env.OUT) await pg.screenshot({ path: require('path').join(process.env.OUT, 'abc_' + ancho + '_casa.png'), fullPage: true });
    }
    /* (3/12/2026, Tadeo) En lo visible de RECORRIDO no se dice «freezer»: se dice depósito. */
    const conFreezer = (await textoPasos(pg)).filter((t) => /freezer/i.test(t)).map((t) => { const i = t.search(/freezer/i); return '…' + t.slice(Math.max(0, i - 70), i + 40).replace(/\s+/g, ' ') + '…'; });
    chk('ninguna parada dice «freezer» (se dice depósito)', !conFreezer.length, conFreezer);
    chk('cero errores de consola', err.length === 0, err);
    await ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
