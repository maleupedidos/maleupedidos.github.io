/* LA TAB «FLUJOS» DEL ERP DIBUJA IGUAL QUE LA APP LOCAL (2/12/2026, encargo 13, 995).
     SBSES=<sesion.json> BASE=http://localhost:8156/app.html node _tools/pruebas/probar_flujos_tab.js <token> [flujo=viernes-de-lucas]
     LOCAL=http://localhost:8090   (la app de Tadeo; solo se LEE)   MOCK=0 → lee la base de verdad (después de importar)
   Sin MOCK=0, las funciones flujo* del ERP se contestan con los JSON de Maleu/flujos/datos (lo mismo que ve la app local),
   así se compara sin escribir nada en la base. Compara, caja por caja (data-caja): lugar (left/top), ancho y alto, forma,
   estado y texto; y las flechas (data-flecha) y sus etiquetas. Después, a 393: la pantalla es de solo lectura (sin «Nuevo
   flujo», sin «+ Agregar», sin borrar) y un cambio no sale a la base. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const T = (ms) => new Promise((r) => setTimeout(r, ms));
const [TOKEN, FLUJO_A] = process.argv.slice(2);
const FLUJO = FLUJO_A || 'viernes-de-lucas';
const BASE = process.env.BASE || 'http://localhost:8080/app.html';
const LOCAL = process.env.LOCAL || 'http://localhost:8090';
const DATOS = process.env.DATOS || path.join(__dirname, '..', '..', '..', 'flujos', 'datos');
const MOCK = process.env.MOCK !== '0';
if (!TOKEN) { console.error('falta el token'); process.exit(2); }
const PREP = require('./sesion_prep.js')(TOKEN);
const SBSES = require('./sbses_guarda.js')(process.env.SBSES, process.env.USUARIO || 'tadeo');
let ok = 0, mal = 0;
const chk = (c, m, extra) => { if (c === true) { ok++; console.log('  ok  ', m); } else { mal++; console.log('  MAL ', m, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } return c === true; };

/* Lo que se mide del dibujo, en las dos pantallas (adentro del documento donde está el plano). */
const MEDIR = `(function(){var cs=[].slice.call(document.querySelectorAll('[data-caja]'));
  return {cajas:cs.map(function(c){return {id:c.dataset.caja,forma:c.dataset.forma,cls:c.className.replace(/\\bsel\\b/,'').replace(/\\s+/g,' ').trim(),
    l:c.style.left,t:c.style.top,w:c.offsetWidth,h:c.offsetHeight,txt:(c.innerText||'').replace(/\\s+/g,' ').trim()};}).sort(function(a,b){return a.id<b.id?-1:1;}),
   flechas:document.querySelectorAll('[data-flecha]').length,
   etiquetas:[].slice.call(document.querySelectorAll('#flechas text, .etq, [data-etq-flecha]')).map(function(e){return (e.textContent||'').trim();}).filter(Boolean).sort()};})()`;

(async () => {
  const br = await pw.chromium.launch();
  /* ── 1. La app local, con el flujo abierto ── */
  const cl = await br.newContext({ viewport: { width: 1440, height: 900 } });
  const pl = await cl.newPage();
  await pl.goto(LOCAL + '/#' + FLUJO, { waitUntil: 'domcontentloaded' });
  await pl.waitForFunction(() => document.querySelectorAll('[data-caja]').length > 0, null, { timeout: 60000 });
  await T(2500);
  const A = await pl.evaluate(MEDIR);
  chk(A.cajas.length > 0, 'la app local dibujó «' + FLUJO + '» (' + A.cajas.length + ' cajas, ' + A.flechas + ' flechas)');
  await cl.close();

  /* ── 2. El ERP, tab Flujos ── */
  const archivos = fs.readdirSync(DATOS).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(DATOS, f), 'utf8')));
  async function abrirErp(ancho) {
    const ce = await br.newContext({ viewport: { width: ancho, height: ancho < 700 ? 852 : 900 }, isMobile: ancho < 700, hasTouch: ancho < 700 });
    await ce.addInitScript({ content: PREP + SBSES });
    const pe = await ce.newPage();
    await pe.goto(BASE, { waitUntil: 'domcontentloaded' });
    await pe.waitForFunction(() => typeof go === 'function' && typeof SESSION !== 'undefined' && SESSION && SESSION.rol, null, { timeout: 120000 });
    if (MOCK) await pe.evaluate((ARCH) => {
      const D = {}; ARCH.forEach((f) => { D[f.id] = { f, mt: Date.parse(f.actualizado || '2026-12-01') || 1 }; });
      window.__flujosEscritos = [];
      const res = (f) => { const ps = f.pasos || [], p = f.tipo === 'mapa' ? ps : ps.filter((x) => !x.forma || x.forma === 'paso');
        return { id: f.id, titulo: f.titulo, tema: f.tema || 'Sin tema', estado: f.estado || 'borrador', tipo: f.tipo === 'mapa' ? 'mapa' : 'proceso', mtime: D[f.id].mt,
          pasos: p.length, rojos: p.filter((x) => x.estado === 'rojo').length, amarillos: p.filter((x) => x.estado === 'amarillo').length,
          preguntas: (f.preguntas || []).filter((q) => !q.respondida).length }; };
      const orig = window._baseRpcCrudo;
      window._baseRpcCrudo = function (rpc, args) {
        if (!/^flujo/.test(rpc)) return orig.apply(this, arguments);
        const p = (args && args.p) || {};
        if (rpc === 'flujos_pantalla') return Promise.resolve(Object.keys(D).map((k) => res(D[k].f)));
        if (rpc === 'flujo_pantalla') return Promise.resolve(D[p.id] ? { ok: true, flujo: JSON.parse(JSON.stringify(D[p.id].f)), mtime: D[p.id].mt } : { ok: false, error: 'no existe' });
        window.__flujosEscritos.push(rpc);
        return Promise.resolve({ ok: false, error: 'la prueba no escribe' });
      };
    }, archivos);
    await pe.evaluate(() => go('flujos'));
    const fr = await (await pe.waitForSelector('#flujosFrame[src]', { timeout: 30000 })).contentFrame();
    await fr.waitForFunction(() => document.querySelectorAll('[data-abrir]').length > 0, null, { timeout: 60000 });
    return { ce, pe, fr };
  }
  const E = await abrirErp(1440);
  chk(await E.pe.evaluate(() => { const b = document.querySelector('.bn[data-p="flujos"]'); return !!b && b.offsetParent !== null; }), 'el menú del ERP tiene «Flujos» a la vista (admin)');
  await E.fr.evaluate((id) => { document.querySelector('[data-abrir="' + id + '"]').click(); }, FLUJO);
  await E.fr.waitForFunction(() => document.querySelectorAll('[data-caja]').length > 0, null, { timeout: 60000 });
  await T(2500);
  const B = await E.fr.evaluate(MEDIR);
  chk(B.cajas.length === A.cajas.length, 'mismas cajas: ' + B.cajas.length + ' en el ERP y ' + A.cajas.length + ' en la app local');
  const dif = [];
  A.cajas.forEach((a) => { const b = B.cajas.find((x) => x.id === a.id);
    if (!b) { dif.push(a.id + ': no está en el ERP'); return; }
    ['forma', 'cls', 'l', 't', 'txt'].forEach((k) => { if (a[k] !== b[k]) dif.push(a.id + '.' + k + ': ' + a[k] + ' / ' + b[k]); });
    if (Math.abs(a.w - b.w) > 1 || Math.abs(a.h - b.h) > 1) dif.push(a.id + ' tamaño: ' + a.w + '×' + a.h + ' / ' + b.w + '×' + b.h); });
  chk(dif.length === 0, 'cada caja en el mismo lugar, del mismo tamaño, con la misma forma y el mismo texto', dif.slice(0, 12));
  chk(B.flechas === A.flechas, 'mismas flechas: ' + B.flechas + ' / ' + A.flechas);
  chk(JSON.stringify(B.etiquetas) === JSON.stringify(A.etiquetas), 'mismas etiquetas en las flechas (' + A.etiquetas.length + ')', { erp: B.etiquetas, local: A.etiquetas });
  const formas = {}; A.cajas.forEach((c) => { formas[c.forma] = (formas[c.forma] || 0) + 1; });
  console.log('       formas en «' + FLUJO + '»: ' + JSON.stringify(formas));
  chk(await E.fr.evaluate(() => !!document.querySelector('[data-paleta]') && !document.body.classList.contains('solo')), 'en la compu se edita: está «+ Agregar»');
  await E.pe.screenshot({ path: (process.env.CAPTURAS || '.') + '/flujos_erp_1440.png' });
  await E.ce.close();

  /* ── 3. El celular: solo lectura ── */
  const C = await abrirErp(393);
  await C.fr.evaluate((id) => { document.querySelector('[data-abrir="' + id + '"]').click(); }, FLUJO);
  await C.fr.waitForFunction(() => document.querySelectorAll('[data-caja]').length > 0, null, { timeout: 60000 });
  await T(1500);
  const sl = await C.fr.evaluate(() => ({ solo: document.body.classList.contains('solo'),
    visibles: ['#btnNuevo', '[data-paleta]', '[data-borrar-flujo]', '[data-acomodar]'].filter((s) => { const e = document.querySelector(s); return e && e.offsetParent !== null; }) }));
  chk(sl.solo && sl.visibles.length === 0, 'a 393 es de solo lectura: sin Nuevo flujo, + Agregar, Acomodar ni Borrar', sl);
  /* Un cambio por código (como lo haría un arrastre): no sale nada a la base. */
  await C.fr.evaluate(() => { try { S.f.titulo += ' x'; cambio(); } catch (e) {} });
  await T(1500);
  const esc = MOCK ? await C.pe.evaluate(() => window.__flujosEscritos.length) : 0;
  chk(esc === 0, 'a 393 un cambio no se guarda en la base', esc);
  await C.pe.screenshot({ path: (process.env.CAPTURAS || '.') + '/flujos_erp_393.png' });
  await C.ce.close();
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
