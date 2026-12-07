// Flujos: MIRO, tanda 2 (rueda = zoom, panear con derecho/medio, Shift esconde la barrita, estirar con Shift/Alt,
// Ctrl sin grilla, círculo de girar abajo a la izquierda, mover anotaciones con el dedo). Tanda 1 (6/12/2026, pedido grande «que se comporte como Miro»). Cada uno sale de la ayuda
// oficial (ver miro-checklist.md). Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_miro2.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de guías con anotaciones', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [
    { id: 'L', tipo: 'llave', pos: { x: 540, y: 60 }, w: 24, h: 200, ang: 0, texto: 'Llave' },
    { id: 'K', tipo: 'caja', pos: { x: 760, y: 520 }, w: 200, h: 120, titulo: 'Zona', color: 'crema' }],
  pasos: [paso('c1', 'El pedido llega al CRM', 260, 120, ['c2']), paso('c2', '¿Quién es?', 260, 320)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:2}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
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
const anot = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.anotaciones.find(a => a.id === i))), id);
const caja = (fr, id) => fr.evaluate(i => { const p = S.f.pasos.find(q => q.id === i), e = document.querySelector('#plano [data-caja="' + i + '"]'); return { x: p.pos.x, y: p.pos.y, w: e.offsetWidth, h: e.offsetHeight }; }, id);
const zoom = fr => fr.evaluate(() => S.zoom);
// El punto de la pantalla (página) de un punto del plano.
const enPantalla = async (fr, x, y) => {
  const ifr = await fr.page().locator('#flujosFrame').boundingBox();
  const q = await fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom }; }, [x, y]);
  return { x: q.x + ifr.x, y: q.y + ifr.y };
};
async function sacarFoto(page, nombre) { await page.screenshot({ path: path.join(os.tmpdir(), nombre) }); console.log('   foto: ' + path.join(os.tmpdir(), nombre)); }
// Arrastra con el mouse corriendo `d` (en unidades del plano); `mitad` corre en el medio, con el botón apretado.
async function arrastrarPlano(page, fr, desde, d, mitad) {
  const z = await zoom(fr), a = await enPantalla(fr, desde.x, desde.y);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(a.x + d.x * z, a.y + d.y * z, { steps: 16 }); await T(120);
  const r = mitad ? await mitad() : null;
  await page.mouse.up(); await T(400);
  return r;
}
const enVivo = fr => fr.evaluate(() => ({ lineas: [...document.querySelectorAll('#plano .guia-al')].map(e => e.className), marcas: document.querySelectorAll('#plano .distancia').length }));

const elig = fr => fr.evaluate(() => elegidas().slice().sort());
const cuenta = fr => fr.evaluate(() => ({ c: S.f.pasos.length, a: (S.f.anotaciones || []).length }));
async function clicEn(page, fr, x, y) { const q = await enPantalla(fr, x, y); await page.mouse.click(q.x, q.y); await T(300); }
const tecla = async (page, k) => { await page.keyboard.press(k); await T(250); };

const vista = fr => fr.evaluate(() => ({ z: S.zoom, sl: document.getElementById('lienzo').scrollLeft, st: document.getElementById('cuerpo').scrollTop }));

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  const c1 = await caja(fr, 'c1');
  await clicEn(page, fr, c1.x + 60, c1.y + 20); await tecla(page, 'Escape');
  await fr.evaluate(() => { S.zoomAuto = false; S.zoom = 1; aplicarZoom(); }); await T(200);

  // 1. Rueda del mouse = zoom; trackpad (pasitos con decimales) = desplaza; pellizcar (Ctrl+rueda) = zoom.
  const centro = await enPantalla(fr, c1.x + 110, c1.y + 30);
  await page.mouse.move(centro.x, centro.y);
  let v0 = await vista(fr); await page.mouse.wheel(0, 100); await T(250); let v1 = await vista(fr);
  assert(v1.z < v0.z - .05, 'rueda abajo aleja ' + JSON.stringify([v0, v1]));
  await page.mouse.wheel(0, -100); await page.mouse.wheel(0, -100); await T(250); const v2 = await vista(fr);
  assert(v2.z > v1.z + .1, 'rueda arriba acerca ' + JSON.stringify([v1, v2]));
  await fr.evaluate(() => { window.__w = []; window.addEventListener('wheel', e => window.__w.push(e.defaultPrevented)); });
  await page.mouse.wheel(0, 37.5); await page.mouse.wheel(0, 12.25); await T(400); const v3 = await vista(fr);
  // Trackpad, dos dedos: desplaza (a mano: el lienzo tiene overflow:hidden desde 900 px) y no hace zoom.
  assert(Math.abs(v3.z - v2.z) < 1e-6 && Math.abs(v3.st - v2.st - 49.75) < 2, 'trackpad desplaza ' + JSON.stringify([v2, v3]));
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -12.5); await page.keyboard.up('Control'); await T(250);
  const v4 = await vista(fr); assert(v4.z > v3.z, 'pellizcar acerca ' + JSON.stringify([v3, v4]));
  pasa('rueda del mouse = zoom (' + v0.z.toFixed(2) + ' → ' + v1.z.toFixed(2) + ' → ' + v2.z.toFixed(2) + '); trackpad: dos dedos desplazan (sin zoom); pellizcar acerca');

  // 2. Arrastrar con el derecho o el del medio mueve la pantalla; el derecho no abre el menú.
  await fr.evaluate(() => { S.zoom = 2.5; aplicarZoom(); window.__menu = []; window.addEventListener('contextmenu', e => window.__menu.push(e.defaultPrevented)); }); await T(300);
  for (const boton of ['right', 'middle']) {
    const a = await vista(fr), q = await enPantalla(fr, c1.x + 300, c1.y + 300);
    await page.mouse.move(q.x, q.y); await page.mouse.down({ button: boton }); await page.mouse.move(q.x - 120, q.y - 90, { steps: 8 }); await page.mouse.up({ button: boton }); await T(250);
    const b = await vista(fr);
    assert(b.sl - a.sl > 60 && b.st - a.st > 40, boton + ' desplaza ' + JSON.stringify([a, b]));
  }
  const menu = await fr.evaluate(() => window.__menu);
  assert(menu.every(x => x === true), 'sin menú del navegador ' + JSON.stringify(menu));
  pasa('arrastrar con el botón derecho o el del medio mueve la pantalla (sin menú del navegador)');
  await fr.evaluate(() => { S.zoom = 1; aplicarZoom(); }); await T(200);

  // 3. Shift esconde la barrita de la selección.
  await fr.evaluate(() => setMulti(['c:c1', 'c:c2'])); await T(300);
  const sb = () => fr.evaluate(() => { const b = document.getElementById('selbar'); return b && getComputedStyle(b).visibility; });
  assert.equal(await sb(), 'visible');
  await page.keyboard.down('Shift'); await T(100); const oculta = await sb(); await page.keyboard.up('Shift'); await T(100);
  assert(oculta === 'hidden' && await sb() === 'visible', 'Shift esconde ' + oculta);
  await tecla(page, 'Escape');
  pasa('mantener Shift esconde la barrita y al soltar vuelve');

  // 4. Estirar: Shift mantiene la proporción; Alt desde el centro.
  await fr.evaluate(() => { S.zoomAuto = true; S.zoomAplicado = null; aplicarZoom(); anotSeleccionar('K'); }); await T(300);   // que K entre en la vista
  const K0 = await anot(fr, 'K'), z = await zoom(fr);
  const tse = await fr.locator('div[data-anot="K"] > .c-tir[data-ctir="se"]').boundingBox(), ifr = await page.locator('#flujosFrame').boundingBox();
  const ps = { x: tse.x + tse.width / 2, y: tse.y + tse.height / 2 };   // boundingBox ya viene en coordenadas de la página
  await page.keyboard.down('Shift'); await page.mouse.move(ps.x, ps.y); await page.mouse.down(); await page.mouse.move(ps.x + 100 * z, ps.y + 10 * z, { steps: 8 }); await page.mouse.up(); await page.keyboard.up('Shift'); await T(300);
  const K1 = await anot(fr, 'K');
  assert(Math.abs(K1.w / K1.h - K0.w / K0.h) < .02 && K1.w > K0.w + 80 && K1.pos.x === K0.pos.x && K1.pos.y === K0.pos.y, 'Shift proporción ' + JSON.stringify([K0, K1]));
  const te = await fr.locator('div[data-anot="K"] > .c-tir[data-ctir="e"]').boundingBox(), pe = { x: te.x + te.width / 2, y: te.y + te.height / 2 };
  await page.keyboard.down('Alt'); await page.mouse.move(pe.x, pe.y); await page.mouse.down(); await page.mouse.move(pe.x + 40 * z, pe.y, { steps: 8 }); await page.mouse.up(); await page.keyboard.up('Alt'); await T(300);
  const K2 = await anot(fr, 'K');
  assert(Math.abs((K2.pos.x + K2.w / 2) - (K1.pos.x + K1.w / 2)) < 1 && K2.w >= K1.w + 60 && K2.h === K1.h, 'Alt desde el centro ' + JSON.stringify([K1, K2]));
  pasa('estirar: Shift mantiene la proporción (' + K0.w + '×' + K0.h + ' → ' + K1.w + '×' + K1.h + '); Alt estira desde el centro (' + K1.w + ' → ' + K2.w + ')');

  // 5. Ctrl mientras se arrastra: sin grilla.
  const c2 = await caja(fr, 'c2'), q2 = await enPantalla(fr, c2.x + 60, c2.y + 20);
  await page.mouse.move(q2.x, q2.y); await page.mouse.down(); await page.keyboard.down('Control');
  await page.mouse.move(q2.x + 13 * z, q2.y + 7 * z, { steps: 10 }); await page.mouse.up(); await page.keyboard.up('Control'); await T(300);
  const c2b = await caja(fr, 'c2');
  // Miro: Ctrl apaga solo la grilla; las guías de alineación siguen pegando. Lo que se mide: no cayó en la grilla.
  assert((c2b.x % 20 !== 0 || c2b.y % 20 !== 0) && Math.abs(c2b.x - c2.x) > 5, 'Ctrl sin grilla ' + JSON.stringify([c2, c2b]));
  const q3 = await enPantalla(fr, c2b.x + 60, c2b.y + 20);
  await page.mouse.move(q3.x, q3.y); await page.mouse.down(); await page.mouse.move(q3.x + 3 * z, q3.y + 2 * z, { steps: 6 }); await page.mouse.move(q3.x + 6 * z, q3.y + 4 * z, { steps: 4 }); await page.mouse.up(); await T(300);
  const c2c = await caja(fr, 'c2');
  assert(c2c.x % 20 === 0 && c2c.y % 20 === 0, 'sin Ctrl vuelve a la grilla ' + JSON.stringify(c2c));
  pasa('Ctrl apretado al arrastrar apaga la grilla (' + JSON.stringify([c2b.x, c2b.y].map(Math.round)) + '); sin Ctrl vuelve a la grilla');

  // 6. El círculo de girar, abajo a la izquierda.
  await fr.evaluate(() => anotSeleccionar('L')); await T(250);
  const pos = await fr.evaluate(() => { const L = document.querySelector('#plano div[data-anot="L"]').getBoundingClientRect(), g = document.querySelector('#plano div[data-anot="L"] > .a-giro').getBoundingClientRect(); return { gx: g.left + g.width / 2, gy: g.top + g.height / 2, l: L.left, b: L.bottom, w: g.width }; });
  assert(pos.gx < pos.l && pos.gy > pos.b && Math.abs(pos.w - 20) < 1, 'abajo a la izquierda ' + JSON.stringify(pos));
  await page.screenshot({ path: path.join(os.tmpdir(), 'flujos_miro2_giro.png') });
  pasa('el círculo de girar está abajo a la izquierda, como Miro (20 px fijos)');
  assert.deepEqual(errs, [], 'sin errores en compu: ' + errs.join(' | '));
  await ctx.close();

  // 7. iPad: mantener apretada la llave y arrastrar la mueve; deslizar sin esperar TAMBIÉN la mueve (6/12, tanda 6: Miro en tablet).
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const L0 = await anot(fr, 'L'), zi = await zoom(fr), p0 = await enPantalla(fr, L0.pos.x + 12, L0.pos.y + 50);
  await toque('touchStart', p0.x, p0.y); await T(500);
  for (let i = 1; i <= 12; i++) { await toque('touchMove', p0.x + 160 * zi * i / 12, p0.y + 80 * zi * i / 12); await T(16); }
  await toque('touchEnd'); await T(500);
  const L1 = await anot(fr, 'L');
  assert(Math.abs(L1.pos.x - L0.pos.x - 160) <= 12 && Math.abs(L1.pos.y - L0.pos.y - 80) <= 12, 'iPad: la llave se movió ' + JSON.stringify([L0.pos, L1.pos]));
  const p1 = await enPantalla(fr, L1.pos.x + 12, L1.pos.y + 50);
  await toque('touchStart', p1.x, p1.y); for (let i = 1; i <= 8; i++) { await toque('touchMove', p1.x, p1.y - 20 * i); await T(16); } await toque('touchEnd'); await T(400);
  const L2 = await anot(fr, 'L');
  assert(L2.pos.x === L1.pos.x && L1.pos.y - L2.pos.y >= 100, 'iPad: deslizar sin esperar la mueve (como Miro) ' + JSON.stringify([L1.pos, L2.pos]));
  // Un dedo sobre el vacío, sin esperar: desplaza. Dos dedos que se abren: zoom.
  const pv = await enPantalla(fr, 900, 300), w0 = await vista(fr);
  await toque('touchStart', pv.x, pv.y); for (let i = 1; i <= 10; i++) { await toque('touchMove', pv.x + 12 * i, pv.y + 9 * i); await T(16); } await toque('touchEnd'); await T(300);
  const w1 = await vista(fr);
  assert(w0.sl - w1.sl > 80 && w0.st - w1.st > 60 && w1.z === w0.z, 'iPad: un dedo desplaza ' + JSON.stringify([w0, w1, await fr.evaluate(() => [document.getElementById('cuerpo').scrollHeight - document.getElementById('cuerpo').clientHeight])]));
  const dos = (a, b) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x, y: a.y, id: 1 }, { x: b.x, y: b.y, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pv.x - 50, y: pv.y, id: 1 }, { x: pv.x + 50, y: pv.y, id: 2 }] });
  for (let i = 1; i <= 10; i++) { await dos({ x: pv.x - 50 - 5 * i, y: pv.y }, { x: pv.x + 50 + 5 * i, y: pv.y }); await T(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await T(300);
  const w2 = await vista(fr), pagina = await page.evaluate(() => window.visualViewport ? window.visualViewport.scale : 1);
  assert(w2.z / w1.z > 1.8 && w2.z / w1.z < 2.2 && pagina === 1, 'iPad: pellizcar agranda el lienzo (no la página) ' + JSON.stringify([w1.z, w2.z, pagina]));
  await page.screenshot({ path: path.join(os.tmpdir(), 'flujos_miro2_ipad.png') });
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: mantener apretada la llave y arrastrar la mueve (+' + (L1.pos.x - L0.pos.x) + ', +' + (L1.pos.y - L0.pos.y) + '); deslizar sin esperar también (como Miro); un dedo en el vacío desplaza; pellizcar agranda el lienzo ×' + (w2.z / w1.z).toFixed(2));
  await br.close();
  console.log('\n' + ok + ' de 7 bien');
  process.exit(ok === 7 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
