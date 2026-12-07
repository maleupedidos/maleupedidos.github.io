// DEPLOY: corre sola
// Flujos v1533, tanda K (P2 y P3 de la pasada 5 de uso real, Organizador por Tadeo, 7/12/2026), copiando a Miro:
//   P2-1. Ninguna flecha atraviesa una caja: «+ abajo» en una decisión que ya tenía salida dejaba la flecha del Sí
//         pasando por adentro de la caja nueva. Ahora el recorrido rodea la caja que estorba.
//   P2-2. Una decisión con tres salidas: las tres bajaban por el mismo punto y se encimaban. Ahora cada una sale de su
//         punto del rombo, separadas, y ninguna se superpone con otra ni cruza una caja.
//   P3.   La tercera salida de una decisión lleva texto («Opción 3»); el menú rápido arranca por «Paso».
// Base simulada en memoria (nunca los flujos de Tadeo), a 1440 con mouse real.
//   node _tools/pruebas/probar_flujos_tandaK2.js            (FLUJOS_HTML=<otro flujos.html> para probar otra versión)
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, forma) => Object.assign({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => typeof a === 'string' ? { a } : a) }, forma ? { forma } : {});
// A: la decisión d1 con el Sí a c3 (abajo de todo) y el No a c4, que quedó EN EL MEDIO del camino del Sí (lo de m04).
// B: la decisión d2 con tres salidas a cajas en fila (lo de b03: Efectivo / Transferencia / Mercado Pago).
// C: la decisión d3 con una sola salida, para «+ abajo» de verdad.
const FLOW = { id: 'prueba', titulo: 'PRUEBA ruteo', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [
    paso('d1', '¿Ya está en el CRM?', 100, 40, [{ a: 'c3', si: 'Sí' }, { a: 'c4', si: 'No' }], 'decision'), paso('c4', 'Suma la compra', 100, 260), paso('c3', 'Arma la bolsa', 100, 440),
    paso('d2', 'Cobra', 700, 40, [{ a: 'e1', si: 'Efectivo' }, { a: 'e2', si: 'Transferencia' }, { a: 'e3', si: 'Mercado Pago' }], 'decision'), paso('e1', 'Efectivo', 700, 260), paso('e2', 'Transferencia', 960, 260), paso('e3', 'Mercado Pago', 1220, 260),
    paso('d3', '¿Pagó?', 100, 700, ['f1'], 'decision'), paso('f1', 'Entrega', 100, 1000)
  ] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:9}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){f=p.datos;mt++;return {ok:true,mtime:mt,actualizado:new Date().toISOString()};}return {ok:true};};'
    + '</script></head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html; charset=utf-8' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html; charset=utf-8' });
    return r.abort();
  });
  await page.goto('http://flujos.test/#prueba');
  await page.frameLocator('#flujosFrame').locator('[data-caja="d1"]').waitFor();
  await page.waitForTimeout(600);
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); });
  await page.waitForTimeout(300);
  const fb = await page.locator('#flujosFrame').boundingBox();
  return { ctx, page, errs, fr, fb };
}
const T = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const caso = async (n, fn) => { try { await fn(); ok++; console.log('PASS ' + n); } catch (e) { mal++; console.log('MAL  ' + n + ' — ' + e.message.split('\n')[0].slice(0, 300)); } };
const rect = async (V, sel) => { const q = await V.fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }, sel); if (!q) throw new Error('no está ' + sel); return { l: q.l + V.fb.x, t: q.t + V.fb.y, w: q.w, h: q.h, cx: q.l + V.fb.x + q.w / 2, cy: q.t + V.fb.y + q.h / 2 }; };
// Lo que se dibujó: cada flecha con sus puntos y las cajas que pisa (sin contar la de salida ni la de llegada, con 2 px
// de tolerancia en el plano), y los tramos de dos flechas distintas que van encimados.
const medir = V => V.fr.evaluate(() => {
  const R = {}; document.querySelectorAll('#plano [data-caja]').forEach(el => { R[el.dataset.caja] = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; });
  const fl = Object.entries(S.pflCamino).map(([k, pts]) => { const [pid, j] = k.split(':'), s = S.f.pasos.find(p => p.id === pid).siguientes[+j]; return { k, de: pid, a: s.a, si: s.si, pts }; });
  const pisa = [], enc = [];
  fl.forEach(f => { for (let i = 0; i < f.pts.length - 1; i++) { const u = f.pts[i], v = f.pts[i + 1], x1 = Math.min(u.x, v.x), x2 = Math.max(u.x, v.x), y1 = Math.min(u.y, v.y), y2 = Math.max(u.y, v.y);
    Object.entries(R).forEach(([id, r]) => { if (id === f.de || id === f.a) return; if (x2 > r.x + 2 && x1 < r.x + r.w - 2 && y2 > r.y + 2 && y1 < r.y + r.h - 2) pisa.push(f.k + ' pisa ' + id); }); } });
  const segs = fl.flatMap(f => f.pts.slice(1).map((v, i) => ({ k: f.k, u: f.pts[i], v })));
  segs.forEach((s, i) => segs.slice(i + 1).forEach(t => { if (s.k === t.k) return;
    const h1 = Math.abs(s.u.y - s.v.y) < .5, h2 = Math.abs(t.u.y - t.v.y) < .5;
    if (h1 && h2 && Math.abs(s.u.y - t.u.y) < 3) { const o = Math.min(Math.max(s.u.x, s.v.x), Math.max(t.u.x, t.v.x)) - Math.max(Math.min(s.u.x, s.v.x), Math.min(t.u.x, t.v.x)); if (o > 6) enc.push(s.k + '≡' + t.k); }
    const v1 = Math.abs(s.u.x - s.v.x) < .5, v2 = Math.abs(t.u.x - t.v.x) < .5;
    if (v1 && v2 && Math.abs(s.u.x - t.u.x) < 3) { const o = Math.min(Math.max(s.u.y, s.v.y), Math.max(t.u.y, t.v.y)) - Math.max(Math.min(s.u.y, s.v.y), Math.min(t.u.y, t.v.y)); if (o > 6) enc.push(s.k + '≡' + t.k); }
  }));
  return { fl, pisa, enc };
});

(async () => {
  const br = await pw.chromium.launch();
  const V = await abrir(br, { viewport: { width: 1440, height: 900 } }), { page, fr } = V;
  try {
    const foto = async n => { if (process.env.FOTO) { await fr.evaluate(() => { plegar('izq', true); S.zoom = .5; S.zoomAplicado = null; aplicarZoom(); }); await T(300); await page.screenshot({ path: process.env.FOTO + '_' + n + '.png' }); await fr.evaluate(() => { plegar('izq', false); S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); }); await T(300); V.fb = await page.locator('#flujosFrame').boundingBox(); } };
    await foto('a');
    await caso('P2-1 · el Sí de la decisión no atraviesa la caja del No que quedó en el medio', async () => {
      const m = await medir(V), sus = m.pisa.filter(x => x.startsWith('d1'));
      assert.deepStrictEqual(sus, []);
      const si = m.fl.find(f => f.k === 'd1:0'); assert.ok(si.pts.length > 4, 'rodea: ' + JSON.stringify(si.pts));
    });

    await caso('P2-2 · decisión con tres salidas: salen de tres puntos distintos del rombo, separados', async () => {
      const m = await medir(V), xs = ['d2:0', 'd2:1', 'd2:2'].map(k => m.fl.find(f => f.k === k).pts[0].x).sort((a, b) => a - b);
      assert.ok(xs[1] - xs[0] >= 20 && xs[2] - xs[1] >= 20, JSON.stringify(xs));
    });

    await caso('P2-2 · ninguna de las tres se encima con otra ni cruza una caja', async () => {
      const m = await medir(V);
      assert.deepStrictEqual({ pisa: m.pisa.filter(x => x.startsWith('d2')), enc: m.enc.filter(x => /d2/.test(x)) }, { pisa: [], enc: [] });
    });

    await caso('P2-2 · la salida del medio sigue saliendo de la punta de abajo si su caja está justo abajo', async () => {
      const r = await fr.evaluate(() => { const el = document.querySelector('#plano [data-caja="d2"]'); return { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight }; });
      const p = (await medir(V)).fl.find(f => f.k === 'd2:0').pts[0];
      assert.ok(Math.abs(p.y - r.y) < 30 && Math.abs(p.x - r.x) <= 24, JSON.stringify({ p, r }));
    });

    await caso('P2-1 · «+ abajo» en una decisión que ya tenía salida: ninguna flecha atraviesa una caja', async () => {
      const c = await rect(V, '#plano [data-caja="d3"]'); await page.mouse.move(c.cx, c.cy); await T(300);
      const b = await rect(V, '#plano [data-caja="d3"] .caja-mas.abajo'); await page.mouse.click(b.cx, b.cy); await T(700);
      await fr.evaluate(() => { document.activeElement && document.activeElement.blur(); plegar('der', true); soltarTodo(); }); await T(300);
      const m = await medir(V), d3 = m.fl.filter(f => f.de === 'd3');
      assert.ok(d3.length === 2, 'dos salidas: ' + d3.length);
      assert.deepStrictEqual(m.pisa, []);
    });

    await caso('P3 · la tercera salida de una decisión lleva texto («Opción 3»)', async () => {
      const c = await rect(V, '#plano [data-caja="d3"]'); await page.mouse.move(c.cx, c.cy); await T(300);
      const b = await rect(V, '#plano [data-caja="d3"] .caja-mas.abajo'); await page.mouse.click(b.cx, b.cy); await T(700);
      await fr.evaluate(() => { document.activeElement && document.activeElement.blur(); plegar('der', true); soltarTodo(); }); await T(300);
      const sis = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'd3').siguientes.map(s => s.si || ''));
      assert.deepStrictEqual(sis, ['Sí', 'No', 'Opción 3']);
      const etq = await fr.evaluate(() => [...document.querySelectorAll('#plano .etq')].map(e => e.textContent));
      assert.ok(etq.includes('Opción 3'), 'se ve en el plano: ' + JSON.stringify(etq));
    });

    await caso('P2 · con la tercera salida tampoco hay flechas que crucen cajas ni se encimen', async () => {
      const m = await medir(V);
      assert.deepStrictEqual({ pisa: m.pisa, enc: m.enc.filter(x => /d3/.test(x)) }, { pisa: [], enc: [] });
    });

    await foto('b');
    await caso('P3 · el menú rápido arranca por «Paso»', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.lado');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(p.cx + 160, p.cy + 10, { steps: 8 }); await page.mouse.up(); await T(300);
      const fs_ = await fr.evaluate(() => [...document.querySelectorAll('#menuRapido [data-rapida]')].map(b => b.dataset.rapida));
      await page.keyboard.press('Escape'); await T(200);
      assert.ok(fs_[0] === 'paso' && fs_.length === 8 && fs_.includes('inicio'), JSON.stringify(fs_));
    });

    await caso('P2 · mover una caja encima de un camino: la flecha la rodea al soltarla', async () => {
      await fr.evaluate(() => { const e2 = S.f.pasos.find(p => p.id === 'e2'), e1 = S.f.pasos.find(p => p.id === 'e1'); e1.pos = { x: 700, y: 440 }; e2.pos = { x: 700, y: 240 }; e2.siguientes = []; cambio(false); dibujar(); }); await T(400);
      const m = await medir(V), R = await fr.evaluate(() => ['d2', 'e1', 'e2'].map(id => { const el = document.querySelector('#plano [data-caja="' + id + '"]'); return id + ':' + [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join(','); }));
      await foto('c');
      assert.ok(!m.pisa.length, JSON.stringify(m.pisa) + ' ' + R.join(' ') + ' ' + JSON.stringify(m.fl.filter(f => f.de === 'd2').map(f => f.pts.map(q => Math.round(q.x) + ',' + Math.round(q.y)).join(' '))));
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
