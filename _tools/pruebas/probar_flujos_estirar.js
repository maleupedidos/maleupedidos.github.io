// Flujos: ESTIRAR cajas y anotaciones (5/12/2026, v1495), con mouse y con el dedo (iPad, touch real por CDP). Antes: elegir, mover y duplicar (5/12/2026, Tadeo 19:06: «tengo que poder seleccionar cada forma… si aprieto
// una flecha me debería dejar apretarla, y si mantengo el clic es para moverla… duplicar… achicar o agrandar»). Clics reales,
// base simulada en memoria. ERP a 1366×768.   node _tools/pruebas/probar_flujos_estirar.js
// El ERP a 1366×768 (el iframe queda ~1302×610, el lugar que le queda al editor en la pantalla de Tadeo) y el iPad (1024×1366).
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, y, sig) => ({ id, titulo: t, quien: '', estado: 'ok', realidad: '', pantalla: '', registra: '', diferencia: '', verificado: true, pos: { x: 0, y }, siguientes: sig ? [{ a: sig }] : [] });
const FLOW = { id: 'prueba', titulo: 'Busqueda de Productos + entrega Rep. (prueba larga)', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], pasos: [
  paso('p1', 'Llega el pedido', 0, 'p2'), paso('p2', 'Se arma la lista', 140, 'p3'), paso('p3', 'Sale a buscar', 280, 'p4'), paso('p4', 'Vuelve con todo', 420),
  { id: 'v1', forma: 'persona', titulo: 'Proveedor A', texto: '', pos: { x: -400, y: 0 }, siguientes: [] },
  { id: 'v2', forma: 'persona', titulo: 'Proveedor B', texto: '', pos: { x: -400, y: 140 }, siguientes: [] },
  { id: 'v3', forma: 'persona', titulo: 'Proveedor C', texto: '', pos: { x: -400, y: 280 }, siguientes: [] },
  { id: 'n1', forma: 'nota', titulo: 'Categoria A', texto: '', pos: { x: 400, y: 0 }, siguientes: [] }],
  anotaciones: [
    { id: 't1', tipo: 'texto', pos: { x: -400, y: -60 }, w: 200, texto: 'Arriba de A' },
    { id: 'z1', tipo: 'flecha', de: { x: 100, y: 600 }, a: { x: 100, y: 600 }, forma: 'recta', linea: 'solida' },
    { id: 'f1', tipo: 'flecha', de: { id: 'n1', x: 510, y: 30 }, a: { id: 'v2', x: -290, y: 170 }, forma: 'recta', linea: 'solida' }] };

async function abrir(br, opc, extra) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head>' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];window.__conflicto=null;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(window.__conflicto){f=window.__conflicto;window.__conflicto=null;mt++;return {ok:false,conflicto:true,actualizado_por:"lucas",mtime:mt}}'
    + 'if(String(p.antes)!==String(mt))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt};f=p.datos;mt++;window.__guardados.push(JSON.parse(JSON.stringify(p.datos)));return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
    + '</script></head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html' });
    return r.abort();
  });
  await page.goto('http://flujos.test/#prueba');
  await page.frameLocator('#flujosFrame').locator('[data-caja="p1"]').waitFor();
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  await page.waitForTimeout(500);
  return { ctx, page, fr, errs };
}
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };
const T = ms => new Promise(r => setTimeout(r, ms));
const centroDe = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const arrastrar = async (page, a, dx, dy) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(a.x + dx, a.y + dy, { steps: 10 }); await page.mouse.up(); await T(400); };
const caja = (fr, id) => fr.evaluate(i => { const p = S.f.pasos.find(q => q.id === i), el = document.querySelector('[data-caja="' + i + '"]'); return { w: p.w, h: p.h, x: p.pos.x, y: p.pos.y, ew: el.offsetWidth, eh: el.offsetHeight, el: el.offsetLeft, et: el.offsetTop, z: S.zoom }; }, id);
(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });
  // 1. Elegir una caja muestra las ocho agarraderas
  await fr.locator('[data-caja="p2"]').click(); await T(300); await fr.evaluate(() => document.activeElement.blur());
  assert.equal(await fr.locator('[data-caja="p2"] > .c-tir').evaluateAll(l => l.filter(e => getComputedStyle(e).display !== 'none').length), 8);
  assert.equal(await fr.locator('[data-caja="p1"] > .c-tir').evaluateAll(l => l.filter(e => getComputedStyle(e).display !== 'none').length), 0);
  pasa('la caja elegida muestra 8 agarraderas (las otras, ninguna)');
  // 2. Esquina de abajo a la derecha: más ancha y más alta, y la flecha que sale de abajo sale del borde nuevo
  const a0 = await caja(fr, 'p2');
  await arrastrar(page, await centroDe(fr.locator('[data-caja="p2"] > .c-tir[data-ctir="se"]')), 100, 60);
  const a1 = await caja(fr, 'p2');
  assert(a1.w >= 220 + 100 / a1.z - 20 && a1.ew === a1.w, JSON.stringify([a0, a1])); assert(a1.h && a1.eh >= a1.h - 1 && a1.eh > a0.eh + 30, JSON.stringify([a0, a1]));
  // La flecha arranca SOBRE el borde de la caja nueva (abajo o de costado, según dónde quedó la de abajo).
  const sale = await fr.evaluate(() => { const d = document.querySelector('g[data-flecha="p2:0"] .fl').getAttribute('d').match(/M([\d.-]+),([\d.-]+)/); return { x: +d[1], y: +d[2] }; });
  const enX = sale.x >= a1.el - 4 && sale.x <= a1.el + a1.ew + 4, enY = sale.y >= a1.et - 4 && sale.y <= a1.et + a1.eh + 4;
  const borde = (enX && (Math.abs(sale.y - a1.et) <= 4 || Math.abs(sale.y - (a1.et + a1.eh)) <= 4)) || (enY && (Math.abs(sale.x - a1.el) <= 4 || Math.abs(sale.x - (a1.el + a1.ew)) <= 4));
  assert(borde, 'la flecha no sale del borde nuevo: ' + JSON.stringify([sale, a1]));
  pasa('estirar de la esquina agranda ancho y alto, y la flecha sigue pegada al borde nuevo');
  // 3. Borde izquierdo: crece hacia la izquierda, el borde derecho no se mueve
  await arrastrar(page, await centroDe(fr.locator('[data-caja="p2"] > .c-tir[data-ctir="w"]')), -60, 0);
  const a2 = await caja(fr, 'p2');
  assert(a2.x < a1.x - 30 && Math.abs((a2.x + a2.w) - (a1.x + a1.w)) <= 10, JSON.stringify([a1, a2])); pasa('el borde izquierdo la agranda hacia la izquierda');
  // 4. Achicar: borde derecho hacia adentro, con mínimo de 120
  await arrastrar(page, await centroDe(fr.locator('[data-caja="p2"] > .c-tir[data-ctir="e"]')), -600, 0);
  const a3 = await caja(fr, 'p2'); assert.equal(a3.w, 120); pasa('achicar tiene un mínimo (120)');
  // 5. Arrastrar el medio de la caja la sigue moviendo (no la estira)
  const m0 = await caja(fr, 'p4');
  await arrastrar(page, await centroDe(fr.locator('[data-caja="p4"]')), 80, 0);
  const m1 = await caja(fr, 'p4'); assert(m1.x > m0.x + 40 && !m1.w, JSON.stringify([m0, m1])); pasa('arrastrar la caja desde el medio la mueve (no la estira)');
  // 6. Se guarda, y Acomodar lo respeta (mismo tamaño, sin encimar)
  await T(1500); let g = await page.evaluate(() => window.__guardados.at(-1).pasos.find(p => p.id === 'p2'));
  assert.equal(g.w, a3.w); assert.equal(g.h, a1.h); pasa('el tamaño se guarda');
  await fr.locator('[data-acomodar="TD"]').click(); await T(100); await fr.locator('[data-acomodar="TD"]').click(); await T(1500);
  const a4 = await caja(fr, 'p2'); assert(a4.w === a3.w && a4.h === a1.h && a4.ew === a3.w, JSON.stringify(a4));
  const enc = await fr.evaluate(() => { const r = [...document.querySelectorAll('#plano [data-caja]')].map(e => [e.dataset.caja, e.getBoundingClientRect()]); const o = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], b = r[j][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) o.push(r[i][0] + '/' + r[j][0]); } return o; });
  assert.deepEqual(enc, []); pasa('Acomodar respeta el tamaño y no encima');
  // 7. La anotación «caja» se estira desde cualquier borde
  await fr.evaluate(async () => { S.f.anotaciones.push({ id: 'k1', tipo: 'caja', pos: { x: 600, y: 300 }, w: 200, h: 120, titulo: 'Grupo', color: 'crema' }); await dibujar(); anotSeleccionar('k1'); }); await T(300);
  await arrastrar(page, await centroDe(fr.locator('div[data-anot="k1"] > .c-tir[data-ctir="s"]')), 0, 70);
  await arrastrar(page, await centroDe(fr.locator('div[data-anot="k1"] > .c-tir[data-ctir="ne"]')), 50, -30);
  const k = await fr.evaluate(() => S.f.anotaciones.find(a => a.id === 'k1'));
  assert(k.h > 120 + 70 && k.w > 220 && k.pos.y < 300, JSON.stringify(k)); pasa('la anotación «caja» se estira desde los bordes y las esquinas');
  // 9. (Tadeo 19:24) Un clic en el vacío suelta lo elegido; arrastrar el fondo para moverse, no.
  const fo = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const vacio = () => fr.evaluate(() => { const l = document.querySelector('#lienzo').getBoundingClientRect(); for (let y = l.top + 40; y < l.bottom - 120; y += 25) for (let x = l.left + 40; x < l.right - 40; x += 25) { const e = document.elementFromPoint(x, y); if (e && ['lienzo', 'escenario', 'plano', 'flechas', 'aflechas'].includes(e.id)) return { x, y }; } return null; });
  const vac = await vacio(); assert(vac, 'no encontré un lugar vacío');
  await fr.locator('[data-caja="p1"]').click(); await T(250); await fr.evaluate(() => document.activeElement.blur());
  // (Tadeo 19:55) La pantalla se mueve SOLO con Espacio + arrastrar, y eso no suelta lo elegido.
  const sc0 = await fr.evaluate(() => [document.querySelector('#lienzo').scrollLeft, document.querySelector('#cuerpo').scrollTop].join());
  await page.keyboard.down('Space');
  await page.mouse.move(fo.x + vac.x, fo.y + vac.y); await page.mouse.down(); await page.mouse.move(fo.x + vac.x + 120, fo.y + vac.y + 60, { steps: 8 }); await page.mouse.up();
  await page.keyboard.up('Space'); await T(250);
  assert.equal(await fr.evaluate(() => S.sel), 'p1', 'Espacio + arrastrar soltó la caja');
  assert.notEqual(await fr.evaluate(() => [document.querySelector('#lienzo').scrollLeft, document.querySelector('#cuerpo').scrollTop].join()), sc0, 'Espacio + arrastrar no movió la pantalla');
  const v2 = await vacio(), cx = fo.x + v2.x, cy = fo.y + v2.y;
  await page.mouse.click(cx, cy); await T(250);
  assert.equal(await fr.evaluate(() => S.sel), null, 'el clic en el vacío no soltó la caja');
  assert.equal(await fr.locator('#plano [data-caja].sel').count(), 0);
  await fr.evaluate(() => anotSeleccionar('k1')); await T(200); await page.mouse.click(cx, cy); await T(250);
  assert.equal(await fr.evaluate(() => S.anot), null, 'no soltó la anotación');
  await fr.evaluate(() => seleccionarFlecha('p2:0')); await T(200); await page.mouse.click(cx, cy); await T(250);
  assert.equal(await fr.evaluate(() => S.flSel), null, 'no soltó la flecha'); assert.equal(await fr.locator('g.sel[data-flecha]').count(), 0);
  pasa('un clic en el vacío suelta caja, anotación o flecha; Espacio + arrastrar mueve la pantalla sin soltar');
  assert.equal(errs.length, 0, errs.join('\n'));
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await ctx.close();

  // 8. iPad: elegir con el dedo y estirar con el dedo (touch real por CDP)
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const toque = async (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  await fr.locator('[data-caja="p3"]').tap(); await T(400);
  assert.equal(await fr.evaluate(() => S.sel), 'p3', 'el toque no eligió la caja'); await fr.evaluate(() => document.activeElement.blur());
  const t0 = await caja(fr, 'p3'), h = await centroDe(fr.locator('[data-caja="p3"] > .c-tir[data-ctir="e"]'));
  if (process.env.DBG) { await fr.evaluate(() => { window.__ev = []; ['pointerdown','pointermove','pointerup','touchstart','touchmove'].forEach(t => document.addEventListener(t, e => window.__ev.push(t + ':' + (e.target.className || e.target.tagName)), true)); }); const fo = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return [r.left, r.top]; }); console.log('DBG en el punto:', await fr.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.tagName + '.' + e.className + ' ' + getComputedStyle(e).display); }, [h.x - fo[0], h.y - fo[1]])); }
  await toque('touchStart', h.x, h.y); for (let i = 1; i <= 10; i++) { await toque('touchMove', h.x + i * 8, h.y); await T(16); } await toque('touchEnd'); await T(500);
  if (process.env.DBG) console.log('DBG ev', JSON.stringify((await fr.evaluate(() => window.__ev)).slice(0, 12)));
  const t1 = await caja(fr, 'p3');
  assert(t1.w > 220 + 40 && Math.abs(t1.x - t0.x) < 2, JSON.stringify([t0, t1])); pasa('iPad: se elige con un toque y se estira con el dedo');
  assert.equal(errs.length, 0, errs.join('\n'));
  await ctx.close(); await br.close();
  console.log('TODO VERDE (' + ok + ' comprobaciones)');
})().catch(e => { console.error(e); process.exit(1); });
