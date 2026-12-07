// DEPLOY: corre sola
// Flujos v1534, tanda L (Organizador por Tadeo, 7/12/2026, pasada 6 de uso real), los dos P2 de la compu. El recorrido es
// el de la pasada: «Por responsable» › «+ abajo» en la caja 2 (mete la pregunta en el medio) › Forma › Decisión › dos
// «+ abajo» en la decisión › clic + Supr en el Sí › (P2-2) un «+ abajo» más.
//   P2-1. Al borrar el Sí quedaban «No» y «Opción 3»: las etiquetas automáticas se reacomodan a Sí / No / Opción 3…
//         (las que alguien escribió a mano no se tocan). Y con dos salidas, las flechas ya no comparten el tronco.
//   P2-2. Con tres salidas, ninguna flecha pasa por adentro (ni por el borde) de una caja, y las etiquetas no se pisan.
// En 1440 y 1024 con mouse real (el clic y el Supr), base simulada en memoria: nunca los flujos de Tadeo.
//   node _tools/pruebas/probar_flujos_tandaL2.js           (FLUJOS_HTML=<otro flujos.html>; FOTO=<ruta> saca capturas)
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const FLOW = { id: 'prueba', titulo: 'PRUEBA decisión', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [], pasos: [{ id: 'x', titulo: 'x', siguientes: [], pos: { x: 0, y: 0 } }] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:1}];'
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
  await page.frameLocator('#flujosFrame').locator('[data-caja="x"]').waitFor();
  await page.waitForTimeout(500);
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  // La plantilla «Por responsable» tal cual la arma el editor, con los nombres de la pasada 6.
  await fr.evaluate(async () => {
    const r = await armarPlantilla('carriles'), nom = [['Hace el pedido', 'Cliente'], ['Viaja al CRM', 'CRM'], ['Arma la bolsa', 'Tadeo'], ['Entrega', 'Lucas']];
    r.pasos.forEach((p, i) => { p.titulo = nom[i][0]; p.quien = nom[i][1]; });
    r.anotaciones[0].carriles.forEach((c, i) => { c.t = nom[i][1]; });
    S.f.pasos = r.pasos; S.f.anotaciones = r.anotaciones; cambio(false); renderCab(); renderCuerpo();
    plegar('der', true); S.zoomAuto = false; S.zoom = .55; S.zoomAplicado = null; aplicarZoom();
  });
  await page.waitForTimeout(400);
  const fb = await page.locator('#flujosFrame').boundingBox();
  return { ctx, page, errs, fr, fb };
}
const T = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const caso = async (n, fn) => { try { await fn(); ok++; console.log('PASS ' + n); } catch (e) { mal++; console.log('MAL  ' + n + ' — ' + e.message.split('\n')[0].slice(0, 300)); } };
// Lo que se ve: cajas pisadas por una flecha (con 4 px de aire: «por el borde» también cuenta), tramos encimados entre dos
// flechas de la misma caja, y etiquetas que se tocan.
const medir = V => V.fr.evaluate(() => {
  const R = {}; document.querySelectorAll('#plano [data-caja]').forEach(el => { R[el.dataset.caja] = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; });
  const fl = Object.entries(S.pflCamino).map(([k, pts]) => { const [pid, j] = k.split(':'), s = S.f.pasos.find(p => p.id === pid).siguientes[+j]; return { k, de: pid, a: s.a, si: s.si, pts }; });
  const pisa = [], enc = [], A = 4;
  fl.forEach(f => { for (let i = 0; i < f.pts.length - 1; i++) { const u = f.pts[i], v = f.pts[i + 1], x1 = Math.min(u.x, v.x), x2 = Math.max(u.x, v.x), y1 = Math.min(u.y, v.y), y2 = Math.max(u.y, v.y);
    Object.entries(R).forEach(([id, r]) => { if (id === f.de || id === f.a) return; if (x2 > r.x - A && x1 < r.x + r.w + A && y2 > r.y - A && y1 < r.y + r.h + A) pisa.push(f.k + ' pisa ' + id); }); } });
  const largo = f => f.pts.slice(1).reduce((t, v, i) => t + Math.abs(v.x - f.pts[i].x) + Math.abs(v.y - f.pts[i].y), 0);
  const comp = {};
  fl.forEach((f, i) => fl.slice(i + 1).forEach(g => { if (f.de !== g.de) return; let o = 0;
    f.pts.slice(1).forEach((v, a) => { const u = f.pts[a]; g.pts.slice(1).forEach((w, b) => { const t = g.pts[b];
      if (Math.abs(u.y - v.y) < .5 && Math.abs(t.y - w.y) < .5 && Math.abs(u.y - t.y) < 3) o += Math.max(0, Math.min(Math.max(u.x, v.x), Math.max(t.x, w.x)) - Math.max(Math.min(u.x, v.x), Math.min(t.x, w.x)));
      if (Math.abs(u.x - v.x) < .5 && Math.abs(t.x - w.x) < .5 && Math.abs(u.x - t.x) < 3) o += Math.max(0, Math.min(Math.max(u.y, v.y), Math.max(t.y, w.y)) - Math.max(Math.min(u.y, v.y), Math.min(t.y, w.y))); }); });
    const pc = Math.round(100 * o / Math.min(largo(f), largo(g))); if (pc > 10) enc.push(f.k + '≡' + g.k + ' ' + pc + '%'); comp[f.k + '|' + g.k] = pc; }));
  const etq = [...document.querySelectorAll('#plano [data-etq-de]')].map(e => { const r = e.getBoundingClientRect(); return { k: e.dataset.etqDe, t: e.textContent.trim(), l: r.left, r: r.right, t0: r.top, b: r.bottom }; }).filter(e => e.r > e.l);
  const tocan = []; etq.forEach((e, i) => etq.slice(i + 1).forEach(g => { if (e.l < g.r + 2 && g.l < e.r + 2 && e.t0 < g.b + 2 && g.t0 < e.b + 2) tocan.push(e.t + '×' + g.t); }));
  return { fl: fl.map(f => ({ k: f.k, si: f.si, a: f.a })), pisa, enc, comp, tocan, etq: etq.map(e => e.t) };
});
const idDe = (V, t) => V.fr.evaluate(t => (S.f.pasos.find(p => p.titulo === t) || {}).id, t);
const caja = async (V, id) => { const q = await V.fr.evaluate(i => { const r = document.querySelector('#plano [data-caja="' + i + '"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id); return { x: q.x + V.fb.x, y: q.y + V.fb.y }; };
const masAbajo = async (V, id) => {   // el «+ abajo» de la caja, con el mouse (aparece al pasar por encima de la caja elegida)
  const c = await caja(V, id); await V.page.mouse.click(c.x, c.y); await T(200);
  const b = await V.fr.evaluate(i => { const e = document.querySelector('#plano [data-caja-hija="' + i + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
  if (!b) throw new Error('no está el + abajo de ' + id);
  const n0 = await V.fr.evaluate(() => S.f.pasos.length);
  await V.page.mouse.move(c.x, c.y); await T(80); await V.page.mouse.click(b.x + V.fb.x, b.y + V.fb.y);
  for (let i = 0; i < 20 && await V.fr.evaluate(() => S.f.pasos.length) === n0; i++) await T(100);   // la caja nueva puede tardar un cuadro
  await T(150);
  const nueva = await V.fr.evaluate(() => S.sel);
  if (!nueva || nueva === id || await V.fr.evaluate(() => S.f.pasos.length) === n0) throw new Error('el + abajo de ' + id + ' no creó la caja');
  return nueva;
};
const ponerNombre = (V, id, t) => V.fr.evaluate(([i, t]) => { S.f.pasos.find(p => p.id === i).titulo = t; cambio(false); dibujar(); }, [id, t]);
const alPunto = async (V, k) => { const q = await V.fr.evaluate(k => { const p = document.querySelector('#flechas g[data-flecha="' + k + '"] .fl'), L = p.getTotalLength(), c = p.getScreenCTM(); for (const f of [.85, .75, .9, .6]) { const m = p.getPointAtLength(L * f), x = m.x * c.a + c.e, y = m.y * c.d + c.f, el = document.elementFromPoint(x, y); if (el && el.closest('g[data-flecha="' + k + '"]')) return { x, y }; } return null; }, k); if (!q) throw new Error('no se puede tocar la flecha ' + k); return { x: q.x + V.fb.x, y: q.y + V.fb.y }; };

async function recorrido(br, ancho) {
  const V = await abrir(br, { viewport: { width: ancho, height: 900 } }), { page, fr } = V, tag = ancho + ' · ';
  const foto = async n => { if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO + '_' + ancho + '_' + n + '.png' }); };
  try {
    const c2 = await idDe(V, 'Viaja al CRM');
    const d = await masAbajo(V, c2); await ponerNombre(V, d, '¿Su teléfono ya está en el CRM?');
    await fr.evaluate(i => { S.f.pasos.find(p => p.id === i).forma = 'decision'; cambio(true); dibujar(); }, d); await T(250);   // Forma › Decisión
    const r1 = await masAbajo(V, d); await ponerNombre(V, r1, 'Suma la compra a su ficha');
    const r2 = await masAbajo(V, d); await ponerNombre(V, r2, 'Crea su ficha: teléfono, nombre y lote');
    // «Uní las dos ramas a Arma la bolsa arrastrando el punto de abajo» (eso ya anda y lo prueba la tanda J: acá va directo)
    await fr.evaluate(([a, b]) => { const bolsa = S.f.pasos.find(p => p.titulo === 'Arma la bolsa').id; [a, b].forEach(i => S.f.pasos.find(p => p.id === i).siguientes.push({ a: bolsa })); cambio(true); dibujar(); }, [r1, r2]);
    await T(200);
    const antes = await medir(V);
    await caso(tag + 'tres salidas de la decisión: Sí, No, Opción 3', async () => {
      assert.deepStrictEqual(antes.fl.filter(f => f.k.startsWith(d)).map(f => f.si), ['Sí', 'No', 'Opción 3']);
    });
    // clic en el Sí y Supr
    const si = await alPunto(V, d + ':0'); await page.mouse.click(si.x, si.y); await T(200);
    assert.strictEqual(await fr.evaluate(() => S.flSel), d + ':0', 'el clic no eligió el Sí');
    await page.keyboard.press('Delete'); await T(300);
    await foto('dos');
    const m = await medir(V);
    await caso(tag + 'P2-1 · borrado el Sí, las dos que quedan se reacomodan a Sí y No', async () => {
      assert.deepStrictEqual(m.fl.filter(f => f.k.startsWith(d)).map(f => f.si), ['Sí', 'No']);
    });
    await caso(tag + 'P2-1 · con dos salidas, las flechas no comparten el recorrido', async () => {
      assert.ok(!m.enc.some(e => e.startsWith(d)), JSON.stringify(m.enc));
    });
    await caso(tag + 'P2-1 · una etiqueta escrita a mano no se toca', async () => {
      const r = await fr.evaluate(i => { const p = S.f.pasos.find(q => q.id === i); p.siguientes[1].si = 'Nuevo'; p.siguientes.push({ a: p.siguientes[0].a, si: 'Opción 4' }); cambio(true); const t = p.siguientes.map(s => s.si); p.siguientes.pop(); p.siguientes[1].si = 'No'; cambio(true); dibujar(); return t; }, d);
      assert.deepStrictEqual(r, ['Sí', 'Nuevo', 'Opción 4']);
    });
    const r3 = await masAbajo(V, d); await ponerNombre(V, r3, 'Lo deriva a Lucas');
    await fr.evaluate(i => { S.f.pasos.find(p => p.id === i).siguientes.push({ a: S.f.pasos.find(p => p.titulo === 'Arma la bolsa').id }); cambio(true); dibujar(); }, r3); await T(250);
    await foto('tres');
    const t = await medir(V);
    await caso(tag + 'P2-2 · con tres salidas: Sí, No, Opción 3', async () => {
      assert.deepStrictEqual(t.fl.filter(f => f.k.startsWith(d)).map(f => f.si), ['Sí', 'No', 'Opción 3']);
    });
    if (process.env.VOLCAR) console.log(JSON.stringify(await fr.evaluate(() => ({ R: Object.fromEntries([...document.querySelectorAll('#plano [data-caja]')].map(e => [e.dataset.caja + ' ' + e.textContent.trim().slice(0, 14), [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]])), F: Object.fromEntries(Object.entries(S.pflCamino).map(([k, p]) => [k + '→' + S.f.pasos.find(q => q.id === k.split(':')[0]).siguientes[+k.split(':')[1]].a, p.map(q => Math.round(q.x) + ',' + Math.round(q.y)).join(' ')])) }))));
    await caso(tag + 'P2-2 · ninguna flecha pasa por adentro ni por el borde de una caja', async () => {
      assert.deepStrictEqual(t.pisa, [], JSON.stringify(t.pisa));
    });
    await caso(tag + 'P2-2 · las salidas de la decisión no se enciman', async () => {
      assert.ok(!t.enc.some(e => e.startsWith(d)), JSON.stringify(t.enc));
    });
    await caso(tag + 'P2-2 · las etiquetas no se pisan', async () => {
      assert.deepStrictEqual(t.tocan, [], JSON.stringify(t.etq));
    });
    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

(async () => {
  const br = await pw.chromium.launch();
  try { await recorrido(br, 1440); await recorrido(br, 1024); }
  finally { await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
