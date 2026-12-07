// Flujos: TANDA C, prioridad 1 (7/12/2026, tercera pasada del Organizador). El interior de los carriles es lienzo, como
// un frame de Miro (banda, clic que suelta, doble clic que no escribe en el título oculto, se agarran por los nombres);
// «Acomodar» deja cada caja en su carril; y una letra después de tocar afuera no pisa lo escrito.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaC.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Tres carriles de 200 (y 0..600) desde x=0 hasta 1400; c1 en Tadeo, c2 en Lucas, c3 en CRM, c4 afuera (abajo).
const FLOW = { id: 'prueba', titulo: 'Prueba tanda C', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 0, y: 0 }, w: 1400, h: 600, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }, { t: 'CRM', f: 1 }] }],
  pasos: [paso('c1', 'Toma el pedido', 120, 60, ['c2'], 'Tadeo'), paso('c2', 'Arma la bolsa', 420, 260, ['c3'], 'Lucas'), paso('c3', 'Manda el aviso', 720, 460, ['c4'], 'CRM'), paso('c4', 'Cierra', 300, 800)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(String(p.antes)!==String(mt))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt};f=p.datos;mt++;window.__guardados.push(JSON.parse(JSON.stringify(p.datos)));return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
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
  await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
  await page.waitForTimeout(600);
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  return { ctx, page, errs, fr };
}
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };
const T = ms => new Promise(r => setTimeout(r, ms));
const tecla = async (page, k) => { await page.keyboard.press(k); await T(250); };
const ifrXY = async (page, q) => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; };
// Un punto de la pantalla para un punto del plano (coordenadas del flujo).
const pantalla = async (page, fr, x, y) => ifrXY(page, await fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom }; }, [x, y]));
const pool = fr => fr.evaluate(() => JSON.parse(JSON.stringify(anots().find(a => a.carriles))));
const elegidas = fr => fr.evaluate(() => elegidas());
// Un punto del plano adentro de los carriles, a la vista y sin nada encima (lejos de 'evitar', en coordenadas del plano).
const libreEnPool = (fr, evitar) => fr.evaluate(ev => {
  const a = anots().find(x => x.carriles), pl = document.getElementById('plano').getBoundingClientRect(), li = document.getElementById('lienzo').getBoundingClientRect();
  for (let y = a.pos.y + 40; y < a.pos.y + a.h - 40; y += 25) for (let x = a.pos.x + a.w - 60; x > a.pos.x + 80; x -= 25) {
    if (ev && Math.hypot(x - ev.x, y - ev.y) < 150) continue;
    const px = pl.left + (x + S.off.x) * S.zoom, py = pl.top + (y + S.off.y) * S.zoom;
    if (px < li.left + 40 || px > li.right - 40 || py < li.top + 40 || py > li.bottom - 120) continue;
    const e = document.elementFromPoint(px, py);
    if (e && (e.id === 'plano' || e.id === 'lienzo' || e.closest('.a-carril')) && !S.f.pasos.some(p => { const q = cajaPlano(p); return x > q.x - 30 && x < q.x + q.w + 30 && y > q.y - 30 && y < q.y + q.h + 30; })) return { x, y };
  }
  return null;
}, evitar || null);

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1440, height: 900 } });
  try {
    await fr.evaluate(() => { S.zoom = 0.6; S.zoomAuto = false; S.zoomAplicado = null; aplicarZoom(); llevarAVista('pool'); }); await T(500);
    const p0 = await pool(fr);

    // 1 · arrastrar adentro de un carril (en un lugar sin cajas) hace la banda y elige las cajas que toca; el carril no se mueve.
    let a = await pantalla(page, fr, 80, 30), b = await pantalla(page, fr, 700, 380);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x + 30, a.y + 30, { steps: 3 }); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); await T(400);
    let el = await elegidas(fr);
    assert.ok(el.includes('c:c1') && el.includes('c:c2'), 'la banda no eligió c1 y c2: ' + el);
    assert.ok(!el.includes('a:pool'), 'la banda eligió los carriles');
    let p1 = await pool(fr); assert.deepStrictEqual(p1.pos, p0.pos, 'se movieron los carriles');
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaC_1.png') });
    pasa('Arrastrar adentro del carril hace la banda (elige c1 y c2) y los carriles no se mueven');

    // 2 · un clic adentro (sin cajas) suelta lo elegido, no elige los carriles.
    const L = await libreEnPool(fr); assert.ok(L, 'no hay un lugar libre adentro de los carriles');
    a = await pantalla(page, fr, L.x, L.y);
    await page.mouse.click(a.x, a.y); await T(400);
    el = await elegidas(fr);
    const debajo = () => fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return [...document.elementsFromPoint(r.left + (x + S.off.x) * S.zoom, r.top + (y + S.off.y) * S.zoom)].slice(0, 4).map(z => z.tagName + '.' + z.className + '#' + z.id).join(' > '); }, [L.x, L.y]);
    assert.strictEqual(el.length, 0, 'un clic adentro dejó algo elegido: ' + el + ' · debajo: ' + (await debajo()));
    pasa('Un clic adentro de un carril suelta todo (no elige los carriles)');

    // 3 · doble clic adentro no escribe en el título oculto de los carriles; con los carriles elegidos, una letra tampoco.
    await page.mouse.dblclick(a.x, a.y); await T(400);
    assert.ok(!(await fr.evaluate(() => !!document.querySelector('#plano .a-edit'))), 'el doble clic abrió un editor');
    await fr.evaluate(() => anotSeleccionar('pool', true)); await T(200);
    await fr.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await page.keyboard.press('x'); await T(300);
    assert.strictEqual((await pool(fr)).titulo, '', 'una letra escribió en el título de los carriles');
    assert.ok(!(await fr.evaluate(() => !!document.querySelector('#plano .a-edit'))), 'una letra abrió un editor en los carriles');
    pasa('Doble clic adentro y una letra con los carriles elegidos no escriben en el título oculto');

    // 4 · los carriles se agarran por los nombres: arrastrar el nombre los mueve con lo de adentro.
    await page.keyboard.press('Escape'); await T(200);
    const c1a = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c1').pos }));
    const n = await ifrXY(page, await fr.evaluate(() => { const r = document.querySelector('#plano .a-carril-nom[data-carril="1"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
    await page.mouse.move(n.x, n.y); await page.mouse.down(); await page.mouse.move(n.x + 20, n.y + 10, { steps: 3 }); await page.mouse.move(n.x + 60, n.y + 30, { steps: 5 }); await page.mouse.up(); await T(400);
    p1 = await pool(fr); const c1b = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c1').pos }));
    assert.ok(p1.pos.x > p0.pos.x && p1.pos.y > p0.pos.y, 'arrastrar el nombre no movió los carriles');
    assert.ok(c1b.x - c1a.x === p1.pos.x - p0.pos.x && c1b.y - c1a.y === p1.pos.y - p0.pos.y, 'la caja de adentro no acompañó');
    await tecla(page, 'Control+z'); p1 = await pool(fr); assert.deepStrictEqual(p1.pos, p0.pos, 'Ctrl+Z no los volvió');
    pasa('Los carriles se agarran por el nombre (con lo de adentro) y Ctrl+Z los vuelve');

    // 5 · «Acomodar» deja cada caja en su carril y no mueve los carriles; lo de afuera no queda encima.
    await fr.evaluate(() => { S.f.pasos.find(p => p.id === 'c3').pos = { x: 80, y: 430 }; S.f.pasos.find(p => p.id === 'c1').pos = { x: 900, y: 20 }; dibujar(); }); await T(300);
    const btn = fr.locator('[data-acomodar]').first();
    await btn.click(); await T(200); await btn.click(); await T(1500);
    const r = await fr.evaluate(() => {
      const a = anots().find(x => x.carriles), hs = altosCarriles(a); let y = a.pos.y; const tope = hs.map(h => { const t = [y, y + h]; y += h; return t; });
      const lane = id => { const q = cajaPlano(S.f.pasos.find(p => p.id === id)), cy = q.y + q.h / 2; return tope.findIndex(t => cy >= t[0] && cy < t[1]); };
      const q4 = cajaPlano(S.f.pasos.find(p => p.id === 'c4'));
      const xs = ['c1', 'c2', 'c3'].map(id => S.f.pasos.find(p => p.id === id).pos.x);
      return { pos: a.pos, lanes: ['c1', 'c2', 'c3'].map(lane), afuera: q4.y >= a.pos.y + a.h || q4.x >= a.pos.x + a.w, xs };
    });
    assert.deepStrictEqual(r.lanes, [0, 1, 2], 'Acomodar sacó una caja de su carril: ' + JSON.stringify(r));
    assert.deepStrictEqual(r.pos, p0.pos, 'Acomodar movió los carriles');
    assert.ok(r.afuera, 'la caja de afuera quedó encima de los carriles');
    assert.ok(r.xs[0] < r.xs[1] && r.xs[1] < r.xs[2], 'adentro no quedaron en el orden del proceso: ' + r.xs);
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaC_5.png') });
    pasa('«Acomodar» deja cada caja en su carril, en orden, sin mover los carriles ni encimar lo de afuera');

    // 6 · escribir un texto con la T, tocar afuera (adentro de un carril) y apretar T de nuevo: lo escrito no se pisa.
    await fr.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); soltarTodo(); });
    const L1 = await libreEnPool(fr); a = await pantalla(page, fr, L1.x, L1.y);
    await page.keyboard.press('t'); await T(200); await page.mouse.click(a.x, a.y); await T(500);
    await page.keyboard.type('Hola'); await T(200);
    const L2 = await libreEnPool(fr, L1); assert.ok(L2, 'no hay un segundo lugar libre'); b = await pantalla(page, fr, L2.x, L2.y);
    await page.mouse.click(b.x, b.y); await T(500);
    const tx = await fr.evaluate(() => anots().filter(x => x.tipo === 'texto').map(x => x.texto));
    assert.deepStrictEqual(tx, ['Hola'], 'el texto no quedó guardado: ' + tx);
    assert.strictEqual((await elegidas(fr)).length, 0, 'quedó algo elegido después del clic afuera');
    await page.keyboard.press('t'); await T(300);
    const tx2 = await fr.evaluate(() => anots().filter(x => x.tipo === 'texto').map(x => x.texto));
    assert.deepStrictEqual(tx2, ['Hola'], 'la T pisó lo escrito: ' + tx2);
    assert.strictEqual((await pool(fr)).titulo, '', 'la T escribió en los carriles');
    await page.keyboard.press('Escape');
    pasa('Texto escrito, clic afuera (adentro del carril) y T: lo escrito queda y no se elige nada');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaC_error.png') });
    console.log('FAIL', e.message); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); console.log(ok + ' ok'); }
})();
