// Flujos: VARIAS ELEGIDAS y GRUPOS (5/12/2026, Tadeo 19:38: «seleccionar 2 formas a la misma vez? y que tenga la opción de Agrupar?»). Antes: elegir, mover, estirar y duplicar cada forma (5/12/2026, Tadeo 19:06: «tengo que poder seleccionar cada forma… si aprieto
// una flecha me debería dejar apretarla, y si mantengo el clic es para moverla… duplicar… achicar o agrandar»). Clics reales,
// base simulada en memoria. ERP a 1366×768.   node _tools/pruebas/probar_flujos_grupos.js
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
const pos = (fr, id) => fr.evaluate(i => { const o = S.f.pasos.find(p => p.id === i) || S.f.anotaciones.find(a => a.id === i); return Object.assign({ g: o.grupo || null }, o.pos); }, id);
(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });
  const multi = () => fr.evaluate(() => S.multi.slice().sort());
  // 1. Clic y Shift+clic: dos elegidas
  await fr.locator('[data-caja="v1"]').click(); await T(250); await fr.evaluate(() => document.activeElement.blur());
  await fr.locator('[data-caja="v3"]').click({ modifiers: ['Shift'] }); await T(300);
  assert.deepEqual(await multi(), ['c:v1', 'c:v3']); assert.equal(await fr.locator('#plano [data-caja].sel').count(), 2);
  assert(/2 formas elegidas/.test(await fr.locator('.ed-cab b').textContent()));
  pasa('Shift+clic elige dos formas a la vez (las dos marcadas y el panel lo dice)');
  // 2. Arrastrar una mueve las dos
  const a0 = await pos(fr, 'v1'), b0 = await pos(fr, 'v3');
  await arrastrar(page, await centroDe(fr.locator('[data-caja="v1"]')), 0, 70);
  const a1 = await pos(fr, 'v1'), b1 = await pos(fr, 'v3');
  assert(a1.y - a0.y >= 60 && (b1.y - b0.y) === (a1.y - a0.y) && b1.x === b0.x, JSON.stringify([a0, a1, b0, b1]));
  pasa('arrastrar una de las elegidas mueve las dos');
  // 3. Shift+clic en una anotación la suma, y Agrupar
  await fr.locator('#plano div[data-anot="t1"]').click({ modifiers: ['Shift'] }); await T(300);
  assert.deepEqual(await multi(), ['a:t1', 'c:v1', 'c:v3']);
  await fr.locator('#editorIn [data-agrupar]').click(); await T(300);
  const g = (await pos(fr, 'v1')).g; assert(g && (await pos(fr, 'v3')).g === g && (await pos(fr, 't1')).g === g, 'no quedaron agrupadas');
  assert(/Grupo/.test(await fr.locator('.ed-cab b').textContent()));
  pasa('Agrupar junta cajas y anotaciones en un grupo');
  // 4. Soltar con un clic en el vacío, y un clic en cualquiera elige el grupo entero
  const fo = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const vacio = () => fr.evaluate(() => { const l = document.querySelector('#lienzo').getBoundingClientRect(); for (let y = l.top + 40; y < l.bottom - 120; y += 25) for (let x = l.left + 40; x < l.right - 40; x += 25) { const e = document.elementFromPoint(x, y); if (e && ['lienzo', 'escenario', 'plano', 'flechas', 'aflechas'].includes(e.id)) return { x, y }; } return null; });
  let v = await vacio(); await page.mouse.click(fo.x + v.x, fo.y + v.y); await T(250);
  assert.deepEqual(await multi(), []); assert.equal(await fr.evaluate(() => S.sel), null);
  await fr.locator('[data-caja="v3"]').click(); await T(300);
  assert.deepEqual(await multi(), ['a:t1', 'c:v1', 'c:v3']); pasa('un clic en cualquiera del grupo lo elige entero (y el vacío lo suelta)');
  // 5. Arrastrar el texto del grupo mueve las cajas
  const c0 = await pos(fr, 'v3'), t0 = await pos(fr, 't1');
  await arrastrar(page, await centroDe(fr.locator('#plano div[data-anot="t1"]')), 60, 0);
  const c1 = await pos(fr, 'v3'), t1p = await pos(fr, 't1');
  assert(t1p.x - t0.x >= 40 && c1.x - c0.x === t1p.x - t0.x, JSON.stringify([c0, c1, t0, t1p])); pasa('arrastrar la anotación del grupo mueve todo el grupo');
  // 6. Doble clic edita una sola
  await fr.locator('[data-caja="v3"]').dblclick(); await T(300);   // v1 quedó debajo de v2 con los arrastres
  assert.equal(await fr.evaluate(() => [S.sel, S.multi.length, (document.activeElement.classList.contains('c-edit') ? 'c-edit' : document.activeElement.id)].join()), 'v3,0,e_titulo'); pasa('doble clic en una del grupo la edita sola');
  await page.keyboard.press('Escape'); await T(200);
  // 7. Ctrl+D duplica el grupo entero, como un grupo nuevo
  await fr.locator('[data-caja="v3"]').click(); await T(300); await fr.evaluate(() => document.activeElement.blur());
  const n0 = await fr.evaluate(() => S.f.pasos.length + S.f.anotaciones.length);
  await page.keyboard.press('Control+d'); await T(600);
  const dup = await fr.evaluate(() => ({ n: S.f.pasos.length + S.f.anotaciones.length, m: S.multi.length, gs: [...new Set(S.multi.map(k => (k[0] === 'c' ? S.f.pasos.find(p => p.id === k.slice(2)) : S.f.anotaciones.find(a => a.id === k.slice(2))).grupo))] }));
  assert.equal(dup.n, n0 + 3); assert.equal(dup.m, 3); assert(dup.gs.length === 1 && dup.gs[0] && dup.gs[0] !== g, JSON.stringify(dup));
  pasa('Ctrl+D duplica el grupo entero como un grupo nuevo');
  // 8. Desagrupar (Ctrl+Shift+G)
  await page.keyboard.press('Control+Shift+g'); await T(300);
  assert.equal(await fr.evaluate(() => S.multi.filter(k => (k[0] === 'c' ? S.f.pasos.find(p => p.id === k.slice(2)) : S.f.anotaciones.find(a => a.id === k.slice(2))).grupo).length), 0);
  pasa('Ctrl+Shift+G desagrupa');
  // 9. Shift+arrastrar en el vacío: rectángulo sobre p1 y p2
  v = await vacio(); await page.mouse.click(fo.x + v.x, fo.y + v.y); await T(200);
  const r1 = await fr.locator('[data-caja="p1"]').boundingBox(), r2 = await fr.locator('[data-caja="p2"]').boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.move(r1.x - 30, r1.y - 25); await page.mouse.down(); await page.mouse.move(r2.x + r2.width + 20, r2.y + r2.height + 10, { steps: 10 }); await page.mouse.up();
  await page.keyboard.up('Shift'); await T(300);
  const mr = await multi(); assert(mr.includes('c:p1') && mr.includes('c:p2') && !mr.includes('c:p4'), JSON.stringify(mr));
  pasa('Shift+arrastrar en el vacío elige con un rectángulo');
  // 9b. (Tadeo 19:55) Arrastrar el vacío SIN Shift también elige con el rectángulo, y NO mueve la pantalla.
  v = await vacio(); await page.mouse.click(fo.x + v.x, fo.y + v.y); await T(200);
  const sc0 = await fr.evaluate(() => [document.querySelector('#lienzo').scrollLeft, document.querySelector('#cuerpo').scrollTop].join());
  const q1 = await fr.locator('[data-caja="p1"]').boundingBox(), q2 = await fr.locator('[data-caja="p2"]').boundingBox();
  await page.mouse.move(q1.x - 30, q1.y - 25); await page.mouse.down(); await page.mouse.move(q2.x + q2.width + 20, q2.y + q2.height + 10, { steps: 10 }); await page.mouse.up(); await T(300);
  const mr2 = await multi(); assert(mr2.includes('c:p1') && mr2.includes('c:p2') && !mr2.includes('c:p4'), JSON.stringify(mr2));
  assert.equal(await fr.evaluate(() => [document.querySelector('#lienzo').scrollLeft, document.querySelector('#cuerpo').scrollTop].join()), sc0, 'arrastrar el vacío movió la pantalla');
  pasa('arrastrar el vacío (sin Shift) elige con el rectángulo y no mueve la pantalla');
  // 10. Borrar varias (dos toques) y se limpian sus flechas
  await fr.locator('#editorIn [data-multi-borrar]').click(); await T(100); await fr.locator('#editorIn [data-multi-borrar]').click(); await T(400);
  const q = await fr.evaluate(() => ({ ids: S.f.pasos.map(p => p.id), flechas: S.f.pasos.flatMap(p => p.siguientes.map(s => s.a)) }));
  assert(!q.ids.includes('p1') && !q.ids.includes('p2') && !q.flechas.includes('p2') && !q.flechas.includes('p1'), JSON.stringify(q));
  pasa('borrar varias (dos toques) se lleva también sus flechas');
  // 12. (Tadeo 20:18) Con el panel cerrado, elegir NO lo abre; con varias, la barrita flotante agrupa sin el panel.
  v = await vacio(); await page.mouse.click(fo.x + v.x, fo.y + v.y); await T(200);
  await fr.evaluate(() => plegar('der', true)); await T(300);
  const cerrado = () => fr.evaluate(() => document.body.classList.contains('der-cerrada'));
  await fr.locator('[data-caja="p3"]').click(); await T(300);
  assert.equal(await fr.evaluate(() => S.sel), 'p3'); assert(await cerrado(), 'elegir una caja abrió el panel');
  await fr.locator('[data-caja="p4"]').click({ modifiers: ['Shift'] }); await T(300);
  assert(await cerrado(), 'elegir varias abrió el panel');
  assert(await fr.locator('#selbar').isVisible(), 'no apareció la barrita');
  const sb = await fr.locator('#selbar').boundingBox(), b3 = await fr.locator('[data-caja="p3"]').boundingBox();
  // (tanda C, N-P2-2) arriba de la selección, salvo que ahí tape otra caja: entonces abajo
  const tapaOtra = await fr.evaluate(() => { const b = document.getElementById('selbar').getBoundingClientRect(); return [...document.querySelectorAll('#plano [data-caja]')].some(e => { const q = e.getBoundingClientRect(); return b.left < q.right && b.right > q.left && b.top < q.bottom && b.bottom > q.top; }); });
  assert(!tapaOtra && (sb.y + sb.height <= b3.y + 2 || sb.y >= b3.y + b3.height - 2), 'la barrita tapa una caja o está encima de la selección');
  await fr.locator('#selbar [data-agrupar]').click(); await T(300);
  const gg = await fr.evaluate(() => [S.f.pasos.find(p => p.id === 'p3').grupo, S.f.pasos.find(p => p.id === 'p4').grupo]);
  assert(gg[0] && gg[0] === gg[1], 'la barrita no agrupó'); assert(await fr.locator('#selbar [data-desagrupar]').isVisible());
  assert(await cerrado(), 'agrupar abrió el panel');
  pasa('con el panel cerrado, elegir no lo abre y la barrita flotante agrupa');
  await fr.locator('[data-caja="p3"]').dblclick(); await T(400);
  assert(await cerrado(), 'el doble clic abrió el panel'); assert.equal(await fr.evaluate(() => (document.activeElement.classList.contains('c-edit') ? 'c-edit' : document.activeElement.id)), 'c-edit');   // (tanda C) se escribe en la caja, el panel no se abre
  assert.equal(await fr.locator('#selbar [data-agrupar], #selbar [data-desagrupar]').count(), 0, 'con una sola elegida la barrita ofrece agrupar');
  pasa('el doble clic escribe en la caja sin abrir el panel (la barrita queda la de una sola, como Miro: sin Agrupar)');
  await page.keyboard.press('Escape'); await T(200); await page.keyboard.press('Escape'); await T(200);   // Esc sale de escribir; otro Esc suelta
  assert.equal(await fr.locator('#selbar').count(), 0, 'la barrita quedó flotando sin nada elegido');
  // 11. Todo llega al guardado (el grupo incluido)
  await T(1500);
  const gd = await page.evaluate(() => window.__guardados.at(-1));
  assert(gd.pasos.find(p => p.id === 'v1').grupo === g && gd.anotaciones.find(a => a.id === 't1').grupo === g, 'el grupo no se guardó');
  pasa('el grupo se guarda en el flujo');
  assert.equal(errs.length, 0, errs.join('\n'));
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await ctx.close(); await br.close();
  console.log('TODO VERDE (' + ok + ' comprobaciones)');
})().catch(e => { console.error(e); process.exit(1); });
