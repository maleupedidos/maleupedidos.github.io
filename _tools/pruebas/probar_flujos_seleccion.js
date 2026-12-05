// Flujos: elegir, mover, estirar y duplicar cada forma (5/12/2026, Tadeo 19:06: «tengo que poder seleccionar cada forma… si aprieto
// una flecha me debería dejar apretarla, y si mantengo el clic es para moverla… duplicar… achicar o agrandar»). Clics reales,
// base simulada en memoria. ERP a 1366×768.   node _tools/pruebas/probar_flujos_seleccion.js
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
const centroDe = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
// Un punto que está SOBRE el trazo de una flecha (la mitad de su largo), en coordenadas de la página.
const sobreTrazo = async (page, fr, sel) => {
  const fo = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  // Un punto del trazo donde ESA flecha sea la de arriba (si otra pasa por encima, el clic es de la otra).
  const q = await fr.evaluate(s => { const p = document.querySelector(s), g = p.closest('g'), c = p.getScreenCTM(), L = p.getTotalLength();
    for (const t of [.5, .35, .65, .2, .8, .1, .9, .45, .55]) { const m = p.getPointAtLength(L * t), x = c.a * m.x + c.c * m.y + c.e, y = c.b * m.x + c.d * m.y + c.f, e = document.elementFromPoint(x, y); if (e && e.closest('g') === g) return { x, y }; }
    throw new Error('ningún punto libre sobre ' + s); }, sel);
  return { x: fo.x + q.x, y: fo.y + q.y };
};
(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });

  // 1. Un clic en una flecha del proceso la elige
  let q = await sobreTrazo(page, fr, 'g[data-flecha="p3:0"] .toque');
  const fo0 = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  if (process.env.DBG) console.log('DBG', q, await fr.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.tagName + '.' + e.getAttribute('class') + ' ' + (e.closest('g') || {}).outerHTML?.slice(0, 80)); }, [q.x - fo0.x, q.y - fo0.y]));
  await page.mouse.click(q.x, q.y); await T(300);
  if (process.env.DBG) console.log('DBG2', await fr.evaluate(() => [S.flSel, S.sel, S.anot, typeof seleccionarFlecha]));
  assert.equal(await fr.evaluate(() => S.flSel), 'p3:0', 'la flecha no quedó elegida');
  assert(await fr.locator('g[data-flecha="p3:0"]').evaluate(g => g.classList.contains('sel')));
  assert(/Flecha/.test(await fr.locator('.ed-cab b').textContent())); assert.equal(await fr.locator('.p-punto').count(), 2);
  pasa('un clic en la flecha del proceso la elige (naranja, panel y dos puntas)');
  // 2. Su texto desde el panel
  await fr.locator('#fl_si').fill('Si llego'); await T(200);
  assert.equal(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'p3').siguientes[0].si), 'Si llego'); pasa('se le escribe el texto desde el panel');
  // 3. Arrastrar la punta de llegada a otra caja la reconecta
  const pa = await centroDe(fr.locator('.p-punto[data-extremo="a"]')), c4 = await centroDe(fr.locator('[data-caja="p1"]'));
  await page.mouse.move(pa.x, pa.y); await page.mouse.down(); await page.mouse.move(c4.x, c4.y, { steps: 10 }); await page.mouse.up(); await T(400);
  assert.equal(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'p3').siguientes.map(s => s.a).join()), 'p1', 'no se reconectó');
  pasa('arrastrar la punta a otra caja cambia adónde va');
  // 4. Mantener apretada la flecha y arrastrar: se corre (el codo)
  await fr.evaluate(async () => { S.f.pasos.find(p => p.id === 'p3').pos.x = 320; await dibujar(); }); await T(300);   // con codo: entre cajas alineadas la flecha es recta y no hay nada que correr
  const antesCodo = await fr.evaluate(() => JSON.stringify(S.f.pasos.find(p => p.id === 'p3').siguientes[0]));
  q = await sobreTrazo(page, fr, 'g[data-flecha="p3:0"] .toque');
  if (process.env.DBG) { const fo1 = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return { x: r.left, y: r.top }; }); console.log('DBG4', await fr.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y), g = e && e.closest('g'); return [e && e.tagName + '.' + e.getAttribute('class'), g && g.getAttribute('data-flecha'), g && g.getAttribute('data-eje'), document.querySelector('g[data-flecha="p3:0"] .fl').getAttribute('d')]; }, [q.x - fo1.x, q.y - fo1.y])); }
  await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x + 60, q.y + 15, { steps: 8 }); await page.mouse.up(); await T(300);
  assert.notEqual(await fr.evaluate(() => JSON.stringify(S.f.pasos.find(p => p.id === 'p3').siguientes[0])), antesCodo, 'no se movió');
  pasa('mantener apretada la flecha y arrastrar la corre');
  // 5. Supr borra la flecha elegida
  await page.mouse.click(q.x + 60, q.y + 15); await T(100);
  q = await sobreTrazo(page, fr, 'g[data-flecha="p3:0"] .toque'); await page.mouse.click(q.x, q.y); await T(250);
  assert.equal(await fr.evaluate(() => S.flSel), 'p3:0');
  await page.keyboard.press('Delete'); await T(300);
  assert.equal(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'p3').siguientes.length), 0); pasa('Supr borra la flecha elegida');

  // 6. La flecha libre pegada a dos cajas: arrastrarla la mueve entera
  q = await sobreTrazo(page, fr, 'g[data-anot="f1"] .toque');
  const f0 = await fr.evaluate(() => JSON.parse(JSON.stringify(S.aflPts.f1)));
  await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x + 50, q.y + 80, { steps: 8 }); await page.mouse.up(); await T(300);
  const f1 = await fr.evaluate(() => { const a = S.f.anotaciones.find(x => x.id === 'f1'); return { de: a.de, a: a.a, z: S.zoom }; });
  assert(f1.de.id == null && f1.a.id == null, 'siguió pegada');
  assert(Math.abs(f1.de.x - f0[0].x - 50 / f1.z) < 12 && Math.abs(f1.de.y - f0[0].y - 80 / f1.z) < 12, JSON.stringify([f0, f1]));
  pasa('la flecha libre pegada a cajas se mueve entera al arrastrarla');
  // 7. Achicar / agrandar: arrastrar su punta (queda elegida después de soltar)
  q = await sobreTrazo(page, fr, 'g[data-anot="f1"] .toque'); await page.mouse.click(q.x, q.y); await T(250);
  const pt = await centroDe(fr.locator('.a-punto[data-punto="a"]'));
  await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await page.mouse.move(pt.x - 90, pt.y, { steps: 8 }); await page.mouse.up(); await T(300);
  // Se mide el LARGO dibujado (si cae cerca de una caja, el imán la engancha: también vale).
  const largo = pts => Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  const f2 = await fr.evaluate(() => S.aflPts.f1), l1 = Math.hypot(f1.a.x - f1.de.x, f1.a.y - f1.de.y);
  assert(Math.abs(largo(f2) - l1) > 30, JSON.stringify([f1, f2])); pasa('la punta de la flecha libre se arrastra para achicarla o agrandarla');
  // 8. Duplicar la flecha libre con el botón
  const nA = await fr.evaluate(() => S.f.anotaciones.length);
  await fr.locator('#editorIn [data-duplicar]').click(); await T(400);
  const dup = await fr.evaluate(() => ({ n: S.f.anotaciones.length, sel: S.anot, a: S.f.anotaciones.at(-1) }));
  assert.equal(dup.n, nA + 1); assert.equal(dup.a.tipo, 'flecha'); assert.equal(dup.sel, dup.a.id); pasa('«Duplicar» copia la flecha libre (y queda elegida la copia)');
  // 9. Ctrl+D duplica una caja (sin flechas del proceso)
  await page.keyboard.press('Escape'); await fr.locator('[data-caja="v1"]').click(); await T(300); await fr.evaluate(() => document.activeElement.blur());
  const nP = await fr.evaluate(() => S.f.pasos.length);
  await page.keyboard.press('Control+d'); await T(500);
  const cp = await fr.evaluate(() => S.f.pasos.at(-1));
  assert.equal(await fr.evaluate(() => S.f.pasos.length), nP + 1); assert.equal(cp.titulo, 'Proveedor A'); assert.equal(cp.forma, 'persona'); assert.equal(cp.siguientes.length, 0);
  pasa('Ctrl+D duplica una caja');
  // 10. Ctrl+C / Ctrl+V un texto, dos veces: dos copias corridas
  await page.keyboard.press('Escape'); await T(100);
  await fr.locator('#plano div[data-anot="t1"]').click(); await T(250); await fr.evaluate(() => document.activeElement.blur());
  const nT = await fr.evaluate(() => S.f.anotaciones.filter(a => a.tipo === 'texto').length);
  await page.keyboard.press('Control+c'); await page.keyboard.press('Control+v'); await T(350); await fr.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Control+v'); await T(350);
  const ts = await fr.evaluate(() => S.f.anotaciones.filter(a => a.tipo === 'texto' && a.texto === 'Arriba de A').map(a => a.pos));
  assert.equal(ts.length, nT + 2 - (nT - 1)); assert(new Set(ts.map(p => p.x + ',' + p.y)).size === 3, JSON.stringify(ts));
  pasa('Ctrl+C y Ctrl+V pegan copias corridas');
  // Y se guarda
  await T(1500);
  const g = await page.evaluate(() => window.__guardados.at(-1));
  assert(g && g.pasos.length === nP + 1 && g.anotaciones.filter(a => a.tipo === 'texto' && a.texto === 'Arriba de A').length === 3, 'no llegó al guardado');
  pasa('todo llega al guardado');
  assert.equal(errs.length, 0, errs.join('\n'));
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await ctx.close(); await br.close();
  console.log('TODO VERDE (' + ok + ' comprobaciones)');
})().catch(e => { console.error(e); process.exit(1); });
