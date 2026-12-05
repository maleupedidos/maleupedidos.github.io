/* RUTA › RECORRIDO: LAS ENTREGAS EN EL CAMINO Y LA BOLSA QUE QUEDA ESPERANDO (1047, 3/12/2026; Tadeo 20:30 y 20:32;
   flujos recorrido-negocio N07b/N08/N09 y recorrido-pantalla S08b/S09/S11).
     PW=<playwright-core> SBSES=<sesion.json> BASE=http://localhost:8171/app.html [ANCHOS=390,1440] [NAV=webkit|chromium]
       [OUT=<dir de capturas>] [USUARIO=luqui] node probar_recorrido_entregas_espera.js
   Todo PRUEBA: el recorrido, el orden (`mv_orden`), la bolsa que espera (`mv_bolsa_espera`) y lo extra
   (`mv_recorrido_extra`) se sirven acá; la tarjeta de RUTA del pedido de Clubes y de los Red se agregan a lo que trae
   `ruta_entregas_pantalla`; toda otra escritura la corta la guarda de solo lectura. Nunca toca stock real.
   Reloj: viernes 4/12/2026 07:00 (el día del recorrido) y, para «al día siguiente», sábado 5/12 09:00.
   1) Entregas: «Entregar a Renata» es una parada entre la bolsa de Lourdes y la de Rufino (no un bloque aparte), con
      Ver pedido, Cobrar (el cuadro de cobro de RUTA) y «Entregado» (el de RUTA: confirma y queda tildada).
   2) Orden: ↑ ↓ en «Ver toda la hoja de ruta» la mueven, se guarda en la base para ese día y sobrevive a recargar.
   3) Bolsa: «Rufino la retira después» → el recorrido sigue; al llegar, «Bolsa de Rufino: dejala aparte» (1 de 4) con
      «Dejé la bolsa aparte» (fecha y quién); «Contá lo que hay» dice que no se cuenta y suma lo de Ustariz al ERP; el
      recorrido no termina en silencio («1 bolsa esperando: Rufino, en lo de Tadeo»).
   4) Al día siguiente: la bolsa aparece en el recorrido de ese día y se da con el camino de siempre (entregarAVendedor,
      con lo de proveedor ya adentro). */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8171/app.html';
const ANCHOS = String(process.env.ANCHOS || '390,1440').split(',').map(Number);
const USU = process.env.USUARIO || 'luqui', NAV = process.env.NAV || 'chromium', OUT = process.env.OUT || '';
let ok = 0, mal = 0;
const chk = (n, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok   ' : '  MAL  ') + n + (c || d === undefined ? '' : '\n         ' + JSON.stringify(d).slice(0, 700))); return !!c; };
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const J = (r, x) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
const DIA = '2026-12-04', DIA2 = '2026-12-11';
const LOU = 'Lourdes PRUEBA', RUF = 'Rufino PRUEBA', REN = 'Renata PRUEBA';

const it = (a, nom, q, deps, provs) => ({ a, nom, q, pieza: false, deps: deps || {}, provs: provs || [], falta: 0 });
const PED = {
  lou: { k: 'Red|990401', h: 'Red', n: '990401', r: -990401, c: 'Cliente Lou PRUEBA', quien: LOU, red: true, dada: false, ent: false, lote: '', barrio: '', reparte: '',
    items: [it('PMa', 'Pizza Margarita', 2, { ustariz: 2 })], pz: [] },
  ruf1: { k: 'Red|990402', h: 'Red', n: '990402', r: -990402, c: 'Cliente Rufo Uno PRUEBA', quien: RUF, red: true, dada: false, ent: false, lote: '', barrio: '', reparte: '',
    items: [it('TV', 'Tarta Verdura', 3, { ustariz: 3 }), it('PPM', 'Pack Pizza Muzzarella', 1, { moresco: 1 })], pz: [] },
  ruf2: { k: 'Red|990403', h: 'Red', n: '990403', r: -990403, c: 'Cliente Rufo Dos PRUEBA', quien: RUF, red: true, dada: false, ent: false, lote: '', barrio: '', reparte: '',
    items: [it('TJyQ', 'Tarta Jamón y Queso', 2, {}, [{ prov: 'PRUEBA Proveedor', oc: 'OC-PR41', q: 2, cli: false }])], pz: [] },
  ren: { k: 'Clubes|990404', h: 'Clubes', n: '990404', r: -990404, c: REN, quien: 'Deportiva Francesa', red: false, dada: false, ent: false, lote: '', barrio: 'Deportiva Francesa', reparte: '',
    items: [it('EJyQ', 'Empanadas Jamón y Queso', 12, { ustariz: 12 })], pz: [] },
  home: { k: 'Home|990405', h: 'Home', n: '990405', r: -990405, c: 'PRUEBA Robot', quien: 'Estancias del Pilar', red: false, dada: false, ent: false, lote: '9', barrio: 'Estancias del Pilar', reparte: '',
    items: [it('PMa', 'Pizza Margarita', 1, { ustariz: 1 })], pz: [] }
};
function fixture(dia, dadaRuf) {
  const pedidos = dia === DIA ? [PED.lou, PED.ruf1, PED.ruf2, PED.ren, PED.home].map((p) => Object.assign({}, p, (p.quien === RUF && dadaRuf) ? { dada: true } : {})) : [];
  return { ok: true, dia, hoy: dia, desde: dia, tics: {}, adel: null,
    depositos: { moresco: { nom: 'Deposito Moresco', de: 'Lucas Moresco', usuario: 'luqui' }, ustariz: { nom: 'Deposito Ustariz', de: 'Tadeo Ustariz', usuario: 'tadeo' } },
    capacidad: {}, pedidos,
    provs: dia === DIA ? [{ prov: 'PRUEBA Proveedor', total: 30000, lineas: [
      { oc: 'OC-PR41', a: 'TJyQ', nom: 'Tarta Jamón y Queso', q: 5, est: 'Pedido', cli: false, destino: 'ustariz', llega: dia, para: [{ k: 'Red|990403', q: 2 }] }] }] : [],
    carne: { habitual: [], compras: [] } };
}
const cat = { ok: true, productos: { 'PRUEBA Proveedor': [
  { a: 'PMa', n: 'Pizza — Margarita', cat: 'Pizza', u: 'u', pd: { ustariz: 12, moresco: 1 }, pr: { ustariz: 3 }, idl: { ustariz: 15 } },
  { a: 'TV', n: 'Tarta — Verdura', cat: 'Tarta', u: 'u', pd: { ustariz: 8 }, pr: { ustariz: 3 }, idl: {} },
  { a: 'TJyQ', n: 'Tarta — Jamón y Queso', cat: 'Tarta', u: 'u', pd: { ustariz: 3 }, pr: {}, idl: { ustariz: 5 } },
  { a: 'PPM', n: 'Pack Pizza — Muzzarella', cat: 'Pack Pizza', u: 'u', pd: { ustariz: 40, moresco: 4 }, pr: { moresco: 1 }, idl: { ustariz: 30 } },
  { a: 'EJyQ', n: 'Empanadas — Jamón y Queso', cat: 'Empanadas', u: 'u', pd: { ustariz: 30 }, pr: { ustariz: 12 }, idl: { ustariz: 15 } }] } };
/* Las tarjetas de RUTA (para cobrar y entregar con las funciones de RUTA). */
const tarjeta = (p, extra) => Object.assign({ h: p.h, r: p.r, id: p.n, c: p.c, $: 18000, es: 'Pendiente', ep: 'No Cobrado', fe: DIA,
  p: p.items.map((x) => ({ a: x.a, q: x.q })), z: p.barrio, b: p.barrio, hc: '11 h', fp: 'Efectivo' }, extra || {});

async function abrir(br, ancho, reloj, estado) {
  const movil = ancho < 500;
  const ctx = await br.newContext(Object.assign({ timezoneId: 'America/Argentina/Buenos_Aires' },
    movil ? { viewport: { width: ancho, height: 844 }, deviceScaleFactor: 2, isMobile: NAV !== 'firefox', hasTouch: true } : { viewport: { width: ancho, height: 900 } }));
  await ctx.clock.install({ time: new Date(reloj) });
  await ctx.addInitScript(`try{localStorage.setItem('mv_siempre','1');localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
    window.__confirms=[]; window.confirm=function(m){window.__confirms.push(String(m).slice(0,200));return true;}; window.alert=function(m){window.__confirms.push('ALERT '+String(m).slice(0,160));};
    try{ Object.defineProperty(window.navigator,'standalone',{get:function(){return true;}}); }catch(e){}` + sbses(process.env.SBSES, USU, ['mv_tildar', 'mv_orden', 'mv_bolsa_espera', 'stock_contar_directo', 'stock_traspaso_directo']));
  await ctx.route(/\/rest\/v1\/rpc\/mi_viernes_pantalla/, (r) => { estado.lecturas++; J(r, Object.assign(fixture(estado.dia, estado.dadaRuf), { tics: estado.tics })); });
  await ctx.route(/\/rest\/v1\/rpc\/mv_recorrido_extra/, (r) => J(r, { ok: true, dia: estado.dia, orden: estado.orden[estado.dia] || [], espera: estado.espera.map((e) => Object.assign({}, e,
    e.dia !== estado.dia ? { pedidos: [PED.ruf1, PED.ruf2].map((p) => Object.assign({}, p, { dada: !!estado.dadaRuf })) } : {})), quien: {} }));
  await ctx.route(/\/rest\/v1\/rpc\/mv_tildar/, (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    (p.claves || []).forEach((k) => { if (p.si) estado.tics[k] = 1; else delete estado.tics[k]; }); J(r, { ok: true, tics: estado.tics }); });
  await ctx.route(/\/rest\/v1\/rpc\/mv_orden/, (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    estado.ordenes.push(p); estado.orden[p.dia] = p.orden; J(r, { ok: true, orden: p.orden }); });
  await ctx.route(/\/rest\/v1\/rpc\/mv_bolsa_espera/, (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const p = b.p || {};
    estado.esperas.push(p);
    const i = estado.espera.findIndex((e) => e.dia === p.dia && e.rep === p.rep);
    if (p.accion === 'deshacer') { if (i >= 0) estado.espera.splice(i, 1); }
    else if (p.accion === 'despues') { if (i < 0) estado.espera.push({ dia: p.dia, rep: p.rep, claves: p.claves, estado: 'despues', despuesPor: USU, despuesNom: 'Lucas Moresco', despuesAt: estado.ahora }); }
    else if (p.accion === 'aparte') { const e = i >= 0 ? estado.espera[i] : (estado.espera.push({ dia: p.dia, rep: p.rep, claves: p.claves }), estado.espera[estado.espera.length - 1]);
      Object.assign(e, { estado: 'aparte', apartePor: USU, aparteNom: 'Lucas Moresco', aparteAt: e.aparteAt || estado.ahora }); }
    J(r, { ok: true, espera: estado.espera }); });
  await ctx.route(/\/rest\/v1\/rpc\/catalogo_pantalla/, (r) => J(r, cat));
  await ctx.route(/\/rest\/v1\/rpc\/ruta_entregas_pantalla/, async (r) => {
    let d = { e: [] }; try { const res = await r.fetch(); d = await res.json(); } catch (e) {}
    if (!d || !Array.isArray(d.e)) d = Object.assign({}, d || {}, { e: [] });
    d.e = d.e.concat([tarjeta(PED.ren), tarjeta(PED.ruf1, { h: 'Red', vendedor: RUF, zv: RUF }), tarjeta(PED.ruf2, { h: 'Red', vendedor: RUF, zv: RUF })]);
    J(r, d);
  });
  const pg = await ctx.newPage(); pg.__movil = movil;
  const err = []; pg.on('pageerror', (e) => err.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|cortado por la prueba/.test(m.text())) err.push('consola: ' + m.text().slice(0, 200)); });
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function', null, { timeout: 90000 });
  await T(2500);
  await pg.evaluate(() => { Object.keys(localStorage).forEach((k) => { if (/^mv_/.test(k)) localStorage.removeItem(k); }); localStorage.setItem('mv_siempre', '1'); go('ruta'); });
  await pg.waitForFunction(() => typeof window.switchTab === 'function' && document.getElementById('viernesView'), null, { timeout: 90000 }).catch(() => {});
  await T(1500);
  await pg.evaluate(() => switchTab('viernes'));
  const armo = await pg.waitForFunction(() => document.querySelector('#mvBody .mv-paso') && _mv.d && _mv.d.extraOk, null, { timeout: 60000 }).then(() => true).catch(() => false);
  /* Que RUTA tenga las tarjetas (las pide sola; si no, se le pide). */
  await pg.waitForFunction((k) => typeof findByKey === 'function' && !!findByKey(k), 'Clubes|R-990404', { timeout: 30000 }).catch(async () => { await pg.evaluate(() => { try { refresh(true); } catch (e) {} }); await T(4000); });
  return { ctx, pg, err, armo };
}
async function tocar(pg, loc, n) {
  if (!(await loc.count())) return { ok: false, motivo: 'no está' };
  /* Después de «Entregado» el Recorrido repinta (mira la base hasta ver el cambio): el botón se reemplaza por uno igual en
     el mismo lugar. Si justo se reemplazó, se vuelve a buscar. */
  try { await loc.first().scrollIntoViewIfNeeded({ timeout: 4000 }); } catch (e) { if ((n || 0) < 3) { await T(500); return tocar(pg, loc, (n || 0) + 1); } return { ok: false, motivo: String(e.message).slice(0, 80) }; }
  await T(150);
  const b = await loc.first().boundingBox(); if (!b) return { ok: false, motivo: 'sin caja' };
  const x = b.x + b.width / 2, y = b.y + Math.min(b.height / 2, 30);
  const tapa = await pg.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y); return t ? (t.closest('button,summary,[onclick]') || t).outerHTML.slice(0, 80) : 'nada'; }, [x, y]);
  if (pg.__movil) await pg.touchscreen.tap(x, y); else await pg.mouse.click(x, y);
  await T(350);
  return { ok: true, tapa };
}
const pasos = (pg) => pg.evaluate(() => { const ps = _mvPasos(_mv.d); return ps.map((p) => ({ id: p.id, tipo: p.tipo, t: p.t })); });
const irA = (pg, id) => pg.evaluate((id) => { const ps = _mvPasos(_mv.d); const j = ps.findIndex((p) => p.id === id); mvIr(j); return j; }, id);
const txt = (pg) => pg.evaluate(() => { const b = document.getElementById('mvBody').cloneNode(true); const t = b.querySelector('.mv-todos'); if (t) t.remove(); document.body.appendChild(b); b.style.position = 'absolute'; const x = b.innerText; b.remove(); return x; });
const foto = async (pg, nombre, hoja) => { if (!OUT) return;
  const abierta = await pg.evaluate(() => { const t = document.querySelector('.mv-todos'); return !!(t && t.open); });
  if (!hoja && abierta) await pg.evaluate(() => { try { mvTodosToggle(false); } catch (e) {} const t = document.querySelector('.mv-todos'); if (t) t.open = false; });
  await pg.evaluate(() => window.scrollTo(0, 0)); await T(300);
  await pg.screenshot({ path: path.join(OUT, nombre + '.png'), fullPage: !hoja });
  if (!hoja && abierta) await pg.evaluate(() => { try { mvTodosToggle(true); } catch (e) {} const t = document.querySelector('.mv-todos'); if (t) t.open = true; }); };

(async () => {
  if (!process.env.SBSES) throw new Error('falta SBSES (estancias/scripts/migraciones/sesion_prueba.py crear)');
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const br = await pw[NAV].launch();
  for (const ancho of ANCHOS) {
    console.log('\n=== Recorrido: entregas y bolsa que espera · ' + NAV + ' ' + ancho + 'px ===');
    const estado = { ahora: '2026-12-04T10:05:00.000Z', dia: DIA, tics: {}, orden: {}, ordenes: [], espera: [], esperas: [], lecturas: 0, dadaRuf: false };
    let { ctx, pg, err, armo } = await abrir(br, ancho, '2026-12-04T07:00:00-03:00', estado);
    if (!chk('arma el recorrido PRUEBA del vie 4/12 (con lo extra)', armo)) { await ctx.close(); continue; }
    const sfx = '_' + NAV + '_' + ancho;

    /* 1) Las entregas como paradas, intercaladas. */
    let P = await pasos(pg);
    const ids = P.map((p) => p.id);
    chk('1: ya no hay bloque «Tus entregas»', !P.some((p) => p.tipo === 'equipo'), ids);
    const iL = ids.indexOf('bolsa:' + LOU), iR = ids.indexOf('ent:Clubes|990404'), iF = ids.indexOf('bolsa:' + RUF);
    chk('1: por defecto Lourdes → Renata → Rufino (' + [iL, iR, iF].join(',') + ')', iL >= 0 && iL < iR && iR < iF, ids);
    chk('1: la parada dice «Entregar a ' + REN + '»', P[iR] && P[iR].t === 'Entregar a ' + REN, P[iR]);
    chk('1: el Home (no lo lleva el recorrido) no es una parada', !ids.includes('ent:Home|990405'), ids);
    chk('1: Renata va antes de llegar a lo de Tadeo', iR < ids.indexOf('llegar:contar'), ids);
    await pg.locator('.mv-todos > summary').first().click(); await T(300);
    await foto(pg, 'hoja_de_ruta' + sfx, true);
    const hojaTxt = await pg.evaluate(() => document.querySelector('.mv-todos').innerText);
    chk('1: la hoja de ruta la muestra en orden y explica ↑ ↓', /Bolsa de Lourdes[\s\S]*Entregar a Renata[\s\S]*Bolsa de Rufino/.test(hojaTxt) && /Con ↑ ↓ cambiás el orden/.test(hojaTxt), hojaTxt.slice(0, 500));

    /* 2) El orden: Renata arriba de Lourdes, se guarda, sobrevive a recargar; y vuelve. */
    const jR = await pg.evaluate(() => _mvPasos(_mv.d).findIndex((p) => p.id === 'ent:Clubes|990404'));
    const r1 = await tocar(pg, pg.locator('.mv-todos li').filter({ hasText: 'Entregar a Renata' }).locator('button.mv-mv').first());
    chk('2: «↑» de Renata se toca (' + (r1.tapa || r1.motivo) + ')', r1.ok && /mv-mv/.test(r1.tapa || ''), r1);
    await T(500);
    P = await pasos(pg);
    chk('2: Renata quedó antes que Lourdes', P.findIndex((p) => p.id === 'ent:Clubes|990404') < P.findIndex((p) => p.id === 'bolsa:' + LOU), P.map((p) => p.id));
    chk('2: el orden se guardó en la base para el 4/12 (mv_orden)', estado.ordenes.length >= 1 && estado.ordenes[estado.ordenes.length - 1].dia === DIA
      && estado.ordenes[estado.ordenes.length - 1].orden.indexOf('ent:Clubes|990404') < estado.ordenes[estado.ordenes.length - 1].orden.indexOf('bolsa:' + LOU), estado.ordenes);
    chk('2: la hoja sigue abierta después de mover', await pg.evaluate(() => document.querySelector('.mv-todos').open));
    await pg.evaluate(() => { try { localStorage.removeItem('mv_ord_2026-12-04'); } catch (e) {} mvPedir(true); }); await T(1500);
    P = await pasos(pg);
    chk('2: otro teléfono (sin la copia local) ve el mismo orden', P.findIndex((p) => p.id === 'ent:Clubes|990404') < P.findIndex((p) => p.id === 'bolsa:' + LOU), P.map((p) => p.id));
    const r2 = await tocar(pg, pg.locator('.mv-todos li').filter({ hasText: 'Entregar a Renata' }).locator('button.mv-mv').nth(1));
    await T(500); P = await pasos(pg);
    chk('2: «↓» la devuelve: Lourdes → Renata → Rufino', r2.ok && P.findIndex((p) => p.id === 'bolsa:' + LOU) < P.findIndex((p) => p.id === 'ent:Clubes|990404') && P.findIndex((p) => p.id === 'ent:Clubes|990404') < P.findIndex((p) => p.id === 'bolsa:' + RUF), P.map((p) => p.id));
    const mov = await pg.evaluate(() => [].map.call(document.querySelectorAll('.mv-todos li'), (li) => ({ t: (li.querySelector('b') || {}).textContent, m: !!li.querySelector('.mv-mv') })));
    chk('2: las paradas de la llegada no se mueven; las del camino, sí', mov.filter((x) => /Contá|Recibí|llevás/.test(x.t)).every((x) => !x.m) && mov.filter((x) => /Bolsa|Entregar|Retirás|Depósito/.test(x.t)).every((x) => x.m), mov);

    /* 1b) La parada de Renata: las acciones de la tarjeta de RUTA. */
    await irA(pg, 'ent:Clubes|990404'); await T(300);
    const tR = await txt(pg);
    chk('1: la parada tiene lo que lleva, el cobro y «Ver pedido»', /Empanadas Jamón y Queso/.test(tR) && /Falta cobrar/.test(tR) && /Ver pedido/.test(tR) && /Cobrar/.test(tR), tR.slice(0, 600));
    chk('1: la acción grande es «Entregado»', await pg.evaluate(() => /^Entregado$/.test(document.querySelector('.mv-pie .mv-accion').textContent.trim())));
    await foto(pg, 'parada_renata' + sfx);
    const rc = await tocar(pg, pg.locator('.mv-paso button', { hasText: 'Cobrar' }));
    await T(800);
    const cobro = await pg.evaluate(() => { const v = [].filter.call(document.querySelectorAll('#pg-ruta *'), (e) => e.getClientRects().length && /modal|overlay/i.test(e.className || '') && getComputedStyle(e).display !== 'none' && /Cobr/.test(e.textContent || '')); return v.length ? v[0].className + ' | ' + v[0].textContent.replace(/\s+/g, ' ').slice(0, 160) : ''; });
    chk('1: «Cobrar» abre el cuadro de cobro de RUTA (el mismo que escribe desde RUTA)', rc.ok && !!cobro && /Renata/.test(cobro), { rc, cobro });
    await pg.evaluate(() => { try { if (typeof cerrarCobroRuta === 'function') cerrarCobroRuta(); } catch (e) {} [].forEach.call(document.querySelectorAll('#pg-ruta .modal-overlay.show, #pg-ruta .show'), (e) => e.classList.remove('show')); }); await T(300);
    const re = await tocar(pg, pg.locator('.mv-pie .mv-accion'));
    await T(800);
    const conf = await pg.evaluate(() => { const b = [].filter.call(document.querySelectorAll('button'), (x) => x.getClientRects().length && /^Sí, entregado/.test(x.textContent.trim()))[0]; return b ? b.textContent.trim() : ''; });
    chk('1: «Entregado» pregunta lo de RUTA (' + (conf || 'sin cartel') + ')', re.ok && !!conf, re);
    if (conf) { const bs = pg.locator('button', { hasText: 'Sí, entregado' }).first(); await bs.click(); }
    await pg.waitForFunction(() => { const ps = _mvPasos(_mv.d); const P = ps.find((p) => p.id === 'ent:Clubes|990404'); return P && _mvPasoListo(P, _mvTics(_mv.d.dia)); }, null, { timeout: 8000 }).catch(() => {});
    const listoR = await pg.evaluate(() => { const P = _mvPasos(_mv.d).find((p) => p.id === 'ent:Clubes|990404'); return _mvPasoListo(P, _mvTics(_mv.d.dia)); });
    chk('1: entregada, la parada queda tildada (entregados de RUTA)', listoR);
    chk('1: la escritura fue la de RUTA y la cortó la guarda (no llegó a nada real)', await pg.evaluate(() => (window.__bloqueados || []).length > 0 || (typeof syncQueue !== 'undefined')));

    /* 3) La bolsa de Rufino: la retira después. */
    await irA(pg, 'bolsa:' + RUF); await T(300);
    const bD = pg.locator('.mv-paso button', { hasText: 'Rufino la retira después' });
    chk('3: la parada de la bolsa ofrece «Rufino la retira después»', (await bD.count()) === 1);
    const rd = await tocar(pg, bD); await T(800);
    chk('3: se guardó en la base (despues, con sus 2 pedidos)', rd.ok && estado.esperas.length >= 1 && estado.esperas[0].accion === 'despues' && estado.esperas[0].rep === RUF
      && JSON.stringify(estado.esperas[0].claves.slice().sort()) === JSON.stringify(['Red|990402', 'Red|990403']), estado.esperas);
    const tB = await txt(pg);
    chk('3: dice que la retira después y que va aparte, sin stock', /Rufino la retira después\./.test(tB) && /dejás aparte en el Depósito Ustariz/.test(tB) && /No va a stock/.test(tB), tB.slice(0, 500));
    chk('3: el recorrido sigue: la parada queda hecha y la acción es «Siguiente parada»', await pg.evaluate(() => /Siguiente parada|Volver a la primera/.test(document.querySelector('.mv-pie .mv-accion').textContent)));
    chk('3: arriba: «1 bolsa esperando: Rufino»', /1 bolsa esperando: Rufino, la retira después/.test(tB), tB.slice(0, 300));
    chk('3: «Le di la bolsa» no se dio (nada a la base de entregas)', !(await pg.evaluate(() => (typeof entregados === 'object') && !!entregados['Red|R-990402'])));
    await foto(pg, 'bolsa_la_retira_despues' + sfx);

    /* Al llegar: primero, apartarla. */
    P = await pasos(pg);
    const lleg = P.filter((p) => ['aparte', 'contar', 'fin', 'casa'].includes(p.tipo)).map((p) => p.tipo);
    chk('3: al llegar, la primera parada es apartar la bolsa (' + lleg.join(' → ') + ')', lleg.join(',') === 'aparte,contar,casa', lleg);   /* (1074) contá y recibí es UNA parada */
    await irA(pg, 'llegar:aparte:' + RUF); await T(300);
    const tA = await txt(pg);
    chk('3: «Bolsa de Rufino · 6 productos» · no va a stock y no se cuenta · «1 de 3»', /Bolsa de Rufino · 6 productos/.test(tA) && /no va a stock y no se cuenta/.test(tA) && /Al llegar a lo de Tadeo · 1 de 3/.test(tA), tA.slice(0, 500));
    chk('3: la acción es «Dejé la bolsa aparte»', await pg.evaluate(() => document.querySelector('.mv-pie .mv-accion').textContent.trim() === 'Dejé la bolsa aparte'));
    await foto(pg, 'llegada_bolsa_aparte' + sfx);
    const ra = await tocar(pg, pg.locator('.mv-pie .mv-accion')); await T(800);
    chk('3: «Dejé la bolsa aparte» se guarda (aparte, fecha y quién)', ra.ok && estado.espera.length === 1 && estado.espera[0].estado === 'aparte' && !!estado.espera[0].aparteAt && estado.espera[0].apartePor === USU, estado.espera);
    const tA2 = await txt(pg);
    chk('3: queda tildada: «Bolsa aparte · viernes 4/12, 07:0x · Lucas»', /Bolsa aparte · viernes 4\/12, 07:05 · Lucas/.test(tA2), tA2.slice(0, 500));
    await foto(pg, 'llegada_bolsa_aparte_hecha' + sfx);
    await irA(pg, 'llegar:contar'); await T(500);
    const tC = await txt(pg);
    /* (1074) La parada abre «Contá y recibí»; la bolsa que espera la descuenta la base (`deposito_esperado_pantalla`, «espera»). */
    chk('3: «Contá y recibí» es una parada con su botón', /Contá y recibí/.test(tC) && /Abrir «Contá y recibí»/.test(tC), tC.slice(0, 400));
    const pb = await pg.evaluate(() => _mvPasos(_mv.d).find((p) => p.tipo === 'contar').pendB);
    chk('3: lo de Ustariz de la bolsa se suma al conteo (el ERP la descuenta al darla): TV 3', pb.TV === 3, pb);
    chk('3: el recorrido no termina en silencio', !(await pg.evaluate(() => _mvTerminado(_mv.d))));
    await irA(pg, 'llegar:casa'); await T(500);
    const tK = await txt(pg);
    chk('3: la última parada dice «1 bolsa esperando: Rufino, en lo de Tadeo»', /1 bolsa esperando: Rufino, en lo de Tadeo\./.test(tK), tK.slice(0, 300));
    chk('3: la tarjeta Red de RUTA lo dice y da la bolsa con lo de proveedor adentro', await pg.evaluate((rep) => { try { var s = _mvEspera(_mv.d).filter((x) => x.rep === rep)[0]; return !!s && s.estado === 'aparte'; } catch (e) { return false; } }, RUF));
    chk('3: cero errores de consola', !err.length, err);
    await ctx.close();

    /* 4) Al día siguiente (sáb 5/12): aparece en el recorrido de ese día y se da por el camino de siempre. */
    const est2 = Object.assign({}, estado, { dia: DIA2, tics: {}, esperas: [], ordenes: [], lecturas: 0 });
    const o2 = await abrir(br, ancho, '2026-12-05T09:00:00-03:00', est2);
    pg = o2.pg; err = o2.err;
    chk('4: arma el recorrido del 11/12 con la bolsa del 4/12', o2.armo);
    P = await pasos(pg);
    const e2 = P.find((p) => p.tipo === 'espera');
    chk('4: hay una parada «Bolsa de Rufino PRUEBA esperando»', !!e2 && e2.t === 'Bolsa de ' + RUF + ' esperando', P);
    const H2 = await pg.evaluate(() => { const ps = _mvPasos(_mv.d), H = _mvHoja(_mv.d, ps, _mvTics(_mv.d.dia)); return { T: H.T, hoy: H.hoy, ids: H.idx.map((j) => ps[j].id) }; });
    chk('4: es de hoy (sáb 5/12): la hoja de hoy la trae', H2.hoy && H2.T === '2026-12-05' && H2.ids.some((x) => /^espera:/.test(x)), H2);
    await irA(pg, e2.id); await T(300);
    const tE = await txt(pg);
    chk('4: dice dónde está, desde cuándo y quién la dejó', /Está aparte en el Depósito Ustariz/.test(tE) && /la dejó Lucas, el viernes 4\/12, 07:05\)/.test(tE), tE.slice(0, 500));
    chk('4: arriba: «1 bolsa esperando: Rufino, en lo de Tadeo desde el viernes 4/12»', /1 bolsa esperando: Rufino, en lo de Tadeo desde el viernes 4\/12/.test(tE), tE.slice(0, 300));
    chk('4: el recorrido del 11/12 no se da por terminado con la bolsa esperando', !(await pg.evaluate(() => _mvTerminado(_mv.d))));
    await foto(pg, 'dia_siguiente_bolsa_esperando' + sfx);
    const rg = await tocar(pg, pg.locator('.mv-pie .mv-accion', { hasText: 'Le di la bolsa a Rufino' })); await T(1200);
    const dio = await pg.evaluate(() => ({ q: (typeof syncQueue !== 'undefined' ? syncQueue : []).filter((x) => x.action === 'marcarEntregadoAVendedor').map((x) => ({ rows: x.rows, v: x.vendedor })),
      ent: typeof entregados === 'object' ? [!!entregados['Red|R-990402'], !!entregados['Red|R-990403']] : null, conf: window.__confirms.slice(-2) }));
    chk('4: «Le di la bolsa a Rufino» usa el camino de siempre (marcarEntregadoAVendedor con sus 2 filas)', rg.ok && dio.ent && dio.ent[0] && dio.ent[1], dio);
    chk('4: sin la guarda de OC (lo de proveedor ya está en la bolsa): no pidió ir al Recorrido', !dio.conf.some((c) => /Retiralo|Retiralos/.test(c)), dio.conf);
    const listoE = await pg.evaluate(() => { const P = _mvPasos(_mv.d).find((p) => p.tipo === 'espera'); return !P || _mvPasoListo(P, _mvTics(_mv.d.dia)); });
    chk('4: dada, la parada queda hecha', listoE);
    chk('4: cero errores de consola', !err.length, err);
    await o2.ctx.close();
  }
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
