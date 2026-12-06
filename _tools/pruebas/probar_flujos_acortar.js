// Flujos: ACORTAR una flecha como en Miro (6/12/2026). Tadeo, vía Organizador: quería achicar la flecha de «Orden de Venta»
// a la caja «1» (crm-de-maleu-negocio). Criterio del día: «no inventemos cosas, copiemos a Miro». En Miro el largo de una
// flecha entre dos formas sale de dónde están las formas: se acorta moviéndolas. Base simulada en memoria (nunca los datos
// de Tadeo); clics y arrastres reales.   node _tools/pruebas/probar_flujos_acortar.js
// Lo que se prueba, como usuario:
//   1. Arrastrar una caja sola: las flechas la siguen.
//   2. Arrastrar en el vacío elige con un rectángulo (de la caja 1 para abajo); arrastrar una de las elegidas sube todo
//      junto: la flecha desde «Orden de Venta» queda a la mitad, la que llega desde otro lado se acomoda sola, y nada se
//      encima.
//   3. Shift+clic suma cajas a la selección, y se arrastran juntas.
//   4. Arrastrar la flecha corre su codo (la quiebra), no la mueve: las cajas no se mueven.
//   5. Se guarda: recargado, sigue igual.
//   6. iPad (como Miro en tablet): mantener apretado el vacío y arrastrar arma el rectángulo; después, mantener apretada
//      una elegida y arrastrarla sube todo junto. Arrastrar sin esperar mueve la pantalla y no elige nada.
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const caja = (id, t, x, y, sig) => ({ id, forma: 'datos', titulo: t, texto: '', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'CRM de Maleu (prueba de acortar)', tipo: 'mapa', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [], pasos: [
  caja('ov', 'Orden de Venta', 260, 0, ['c1']), caja('otro', 'Otra entrada', 620, 0, ['c1']),
  caja('c1', '1', 260, 600, ['c2', 'c3']), caja('c2', '2', 120, 820), caja('c3', '3', 400, 820)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head>' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:5}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(String(p.antes)!==String(mt))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt};f=p.datos;mt++;window.__guardados.push(JSON.parse(JSON.stringify(p.datos)));return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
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
  return { ctx, page, errs, fr: await frame(page) };
}
async function frame(page) {
  await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
  await page.waitForTimeout(500);
  return page.frames().find(x => x.url().includes('flujos.html'));
}
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };
const T = ms => new Promise(r => setTimeout(r, ms));
const centro = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const pos = fr => fr.evaluate(() => Object.fromEntries(S.f.pasos.map(p => [p.id, { ...p.pos }])));
const bb = (fr, id) => fr.locator('[data-caja="' + id + '"]').boundingBox();
// El largo en pantalla de la flecha: del borde de abajo de una caja al de arriba de la otra.
const largo = async (fr, a, b) => (await bb(fr, b)).y - ((await bb(fr, a)).y + (await bb(fr, a)).height);
async function arrastrar(page, a, b) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 14 }); await page.mouse.up(); await T(500); }
const encimadas = fr => fr.evaluate(() => { const r = [...document.querySelectorAll('#plano [data-caja]')].map(e => [e.dataset.caja, e.getBoundingClientRect()]), out = [];
  r.forEach(([i, a], n) => r.slice(n + 1).forEach(([j, b]) => { if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) out.push(i + '/' + j); })); return out; });
const flechaVa = (fr, clave) => fr.evaluate(k => { const g = document.querySelector('#aflechas g[data-flecha="' + k + '"], g[data-flecha="' + k + '"]'); return g && g.querySelector('path.fl').getAttribute('d'); }, clave);

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1200 } });
  const z = await fr.evaluate(() => S.zoom);

  // 1. Una caja sola: la flecha la sigue.
  if (process.env.DBG) { console.log('DBG', z, await bb(fr, 'c3'), await fr.evaluate(() => { const r = document.querySelector('[data-caja="c3"]').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [innerHeight, e && e.outerHTML.slice(0, 120)]; })); }
  let P0 = await pos(fr); const d0 = await flechaVa(fr, 'ov:0');
  await arrastrar(page, centro(await bb(fr, 'c3')), { x: centro(await bb(fr, 'c3')).x + 40 * z, y: centro(await bb(fr, 'c3')).y });
  let P1 = await pos(fr);
  assert(P1.c3.x > P0.c3.x && P1.c1.x === P0.c1.x, 'se movió solo la 3 ' + JSON.stringify([P0.c3, P1.c3]));
  assert.notEqual(await flechaVa(fr, 'c1:1'), null, 'la flecha a la 3 sigue');
  assert.equal(await flechaVa(fr, 'ov:0'), d0, 'las otras flechas, quietas');
  pasa('arrastrar una caja sola: la flecha que le llega la sigue');

  // 2. Rectángulo en el vacío, de la caja 1 para abajo, y arrastrar todo para arriba.
  const L0 = await largo(fr, 'ov', 'c1'), b1 = await bb(fr, 'c1'), b2 = await bb(fr, 'c2'), b3 = await bb(fr, 'c3');
  const ini = { x: b2.x - 15, y: b1.y - 15 }, fin = { x: b3.x + b3.width + 15, y: b3.y + b3.height + 15 };
  await arrastrar(page, ini, fin);
  const elegidas = await fr.evaluate(() => elegidas().slice().sort());
  assert.deepEqual(elegidas, ['c:c1', 'c:c2', 'c:c3'], 'el rectángulo eligió de la 1 para abajo ' + JSON.stringify(elegidas));
  P0 = await pos(fr);
  const subir = L0 / 2;
  await arrastrar(page, centro(b1), { x: centro(b1).x, y: centro(b1).y - subir });
  P1 = await pos(fr);
  const dy = ['c1', 'c2', 'c3'].map(k => P1[k].y - P0[k].y), dx = ['c1', 'c2', 'c3'].map(k => P1[k].x - P0[k].x);
  assert(dy[0] < 0 && dy.every(v => v === dy[0]) && dx.every(v => v === dx[0]), 'subieron juntas ' + JSON.stringify([dy, dx]));
  assert(P1.ov.y === P0.ov.y && P1.otro.y === P0.otro.y, 'Orden de Venta y la otra entrada, quietas');
  const L1 = await largo(fr, 'ov', 'c1');
  assert(Math.abs(L1 - L0 / 2) < 15 * z + 8, 'la flecha quedó a la mitad ' + L0 + ' → ' + L1);
  assert.deepEqual(await encimadas(fr), [], 'nada encimado');
  assert.notEqual(await flechaVa(fr, 'otro:0'), null, 'la flecha desde la otra entrada sigue llegando');
  await page.screenshot({ path: os.tmpdir() + '/flujos_acortar_1366.png' });
  pasa('rectángulo en el vacío de la 1 para abajo, y arrastrado para arriba: todo junto, la flecha a la mitad (' + Math.round(L0) + ' → ' + Math.round(L1) + ' px) y nada encimado');

  // 3. Shift+clic suma cajas, y se arrastran juntas.
  await page.mouse.click(5 + (await page.locator('#flujosFrame').boundingBox()).x + 400, 140); await T(200);   // soltar todo
  await fr.evaluate(() => soltarTodo && soltarTodo()); await T(200);
  await fr.locator('[data-caja="c2"]').click(); await T(200);
  await page.keyboard.down('Shift'); await fr.locator('[data-caja="c3"]').click(); await page.keyboard.up('Shift'); await T(200);
  const el3 = await fr.evaluate(() => elegidas().slice().sort());
  assert.deepEqual(el3, ['c:c2', 'c:c3'], 'Shift+clic sumó la 3 ' + JSON.stringify(el3));
  P0 = await pos(fr);
  const c2b = await bb(fr, 'c2');
  await arrastrar(page, centro(c2b), { x: centro(c2b).x, y: centro(c2b).y + 60 * z });
  P1 = await pos(fr);
  assert(P1.c2.y > P0.c2.y && P1.c2.y - P0.c2.y === P1.c3.y - P0.c3.y && P1.c1.y === P0.c1.y, 'la 2 y la 3 bajaron juntas ' + JSON.stringify([P0, P1]));
  pasa('Shift+clic suma cajas y se arrastran juntas');

  // 4. Arrastrar la flecha la quiebra (corre el codo); las cajas no se mueven.
  await fr.evaluate(() => soltarTodo && soltarTodo()); await T(200);
  P0 = await pos(fr); const antes = await fr.evaluate(() => JSON.stringify(S.f.pasos.find(p => p.id === 'otro').siguientes[0]));
  const q = await fr.evaluate(() => { const p = document.querySelector('g[data-flecha="otro:0"] .toque'), L = p.getTotalLength(), m = p.getPointAtLength(L * .5), c = p.getScreenCTM(); return { x: m.x * c.a + c.e, y: m.y * c.d + c.f }; });
  const fo = await page.locator('#flujosFrame').boundingBox();
  await arrastrar(page, { x: q.x + fo.x, y: q.y + fo.y }, { x: q.x + fo.x + 50, y: q.y + fo.y + 40 });
  P1 = await pos(fr);
  assert.deepEqual(P1, P0, 'ninguna caja se movió');
  assert.notEqual(await fr.evaluate(() => JSON.stringify(S.f.pasos.find(p => p.id === 'otro').siguientes[0])), antes, 'el codo se corrió');
  pasa('arrastrar la flecha la quiebra (corre el codo); las cajas quedan quietas');

  // 5. Recargar.
  await T(1500); const Pg = await pos(fr);
  await page.evaluate(() => { document.getElementById('flujosFrame').src = '/flujos.html?recarga=1#prueba'; });
  await page.waitForTimeout(800); fr = await frame(page);
  assert.deepEqual(await pos(fr), Pg, 'recargado, igual');
  pasa('recargado: las cajas quedan donde se dejaron');
  assert.deepEqual(errs, [], 'sin errores: ' + errs.join(' | '));
  await ctx.close();

  // 6. iPad, con el dedo (touch real por CDP).
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const dedo = async (a, c, espera) => { await toque('touchStart', a.x, a.y); await T(espera); for (let i = 1; i <= 14; i++) { await toque('touchMove', a.x + (c.x - a.x) * i / 14, a.y + (c.y - a.y) * i / 14); await T(16); } await toque('touchEnd'); await T(500); };
  let i1 = await bb(fr, 'c1'), i2 = await bb(fr, 'c2'), i3 = await bb(fr, 'c3');
  // Sin esperar: no elige nada.
  await dedo({ x: i2.x - 15, y: i1.y - 15 }, { x: i3.x + i3.width + 15, y: i3.y + i3.height + 15 }, 0);
  assert.deepEqual(await fr.evaluate(() => elegidas()), [], 'arrastrar sin esperar no elige');
  assert.equal(await fr.locator('#banda').count(), 0, 'sin rectángulo colgado');
  // Manteniendo apretado: rectángulo.
  i1 = await bb(fr, 'c1'); i2 = await bb(fr, 'c2'); i3 = await bb(fr, 'c3');
  await dedo({ x: i2.x - 15, y: i1.y - 15 }, { x: i3.x + i3.width + 15, y: i3.y + i3.height + 15 }, 600);
  const eD = await fr.evaluate(() => elegidas().slice().sort());
  assert.deepEqual(eD, ['c:c1', 'c:c2', 'c:c3'], 'iPad: el rectángulo eligió de la 1 para abajo ' + JSON.stringify(eD));
  // Y se suben juntas: mantener apretada la 1 y arrastrar.
  P0 = await pos(fr); const Li0 = await largo(fr, 'ov', 'c1'); i1 = await bb(fr, 'c1');
  await dedo(centro(i1), { x: centro(i1).x, y: centro(i1).y - Li0 / 2 }, 600);
  P1 = await pos(fr); const Li1 = await largo(fr, 'ov', 'c1');
  const dyI = ['c1', 'c2', 'c3'].map(k => P1[k].y - P0[k].y);
  assert(dyI[0] < 0 && dyI.every(v => v === dyI[0]) && P1.ov.y === P0.ov.y, 'iPad: subieron juntas ' + JSON.stringify(dyI));
  assert.deepEqual(await encimadas(fr), [], 'iPad: nada encimado');
  await page.screenshot({ path: os.tmpdir() + '/flujos_acortar_ipad.png' });
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: arrastrar sin esperar no elige; mantener apretado el vacío y arrastrar arma el rectángulo; la 1 para abajo sube junta (' + Math.round(Li0) + ' -> ' + Math.round(Li1) + ' px)');
  await br.close();
  console.log('\n' + ok + ' de 6 bien');
  process.exit(ok === 6 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
