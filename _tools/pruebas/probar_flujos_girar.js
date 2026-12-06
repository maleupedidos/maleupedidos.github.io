// Flujos: GIRAR la llave como en Word (6/12/2026). Tadeo, vía Organizador: «quiere girar la llave como en Word, a mano y al
// ángulo que quiera» (la primera versión de esa mañana era un botón «Girar» de a 90°: se sacó). La quiere acostada debajo de
// Tienda Online / Auto Pedido / CRM para marcar que las tres entran al ERP. Clics, arrastres y toques reales (touch por
// CDP en el iPad), base simulada en memoria: nunca los datos de Tadeo.   node _tools/pruebas/probar_flujos_girar.js
// Lo que se prueba, como usuario:
//   1. Una llave de antes ({largo, dir}) se convierte al abrir sin moverse de lugar.
//   2. Elegirla muestra el círculo de girar y las agarraderas; ya no hay botón «Girar».
//   3. Girar arrastrando el círculo: a 45° (con Shift, de a 15°), a 90° (imán) y a un ángulo libre. La R suma 90°.
//   4. Acostada, se lleva debajo de las tres cajas y se estira por sus dos puntas hasta abarcarlas (en su eje, no en el de
//      la pantalla).
//   5. El campo «Giro» del panel acompaña al círculo, y no hay rombo del pico (se sacó: «copiemos a Miro»).
//   6. Se guarda: recargada, sigue igual (ángulo, largo y lugar).
//   7. La caja de anotación también gira y se estira en su eje; las cajas de pasos no tienen círculo.
//   8. iPad: los tiradores se agarran en 44 px, y con el dedo se gira (45° y 90°) y se estira.
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const caja = (id, t, x, y, sig) => ({ id, forma: 'datos', titulo: t, texto: '', pos: { x, y }, siguientes: sig ? [{ a: sig }] : [] });
const FLOW = { id: 'prueba', titulo: 'CRM de Maleu (prueba de girar)', tipo: 'mapa', tema: 'Prueba', preguntas: [], arreglos: [], pasos: [
  caja('c1', 'Tienda Online', 0, 0, 'erp'), caja('c2', 'Auto Pedido', 260, 0, 'erp'), caja('c3', 'CRM', 520, 0, 'erp'), caja('erp', 'ERP', 260, 320)],
  anotaciones: [
    { id: 'L', tipo: 'llave', pos: { x: 820, y: 0 }, largo: 120, dir: 'der', texto: 'Entran al ERP' },           // de antes, vertical
    { id: 'V', tipo: 'llave', pos: { x: 0, y: 520 }, largo: 200, dir: 'abajo', texto: 'Vieja acostada' },       // de antes, acostada
    { id: 'K', tipo: 'caja', pos: { x: 900, y: 300 }, w: 200, h: 120, titulo: 'Zona', color: 'azul' }] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head>' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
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
const dato = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.anotaciones.find(x => x.id === i))), id);
const LL = (fr, id = 'L') => fr.locator('#plano div[data-anot="' + id + '"]');
const centroBB = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const visibles = (fr, id, sel) => fr.evaluate(([i, s]) => [...document.querySelectorAll('#plano div[data-anot="' + i + '"] > ' + s)].filter(e => getComputedStyle(e).display !== 'none').length, [id, sel]);
// El punto de la pantalla a `r` px del centro de la forma, en la dirección que deja el círculo a `g` grados.
const aGrados = (c, g, r) => ({ x: c.x + r * Math.sin(g * Math.PI / 180), y: c.y - r * Math.cos(g * Math.PI / 180) });
async function arrastrarMouse(page, a, b, shift) {
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 12 }); await page.mouse.up();
  if (shift) await page.keyboard.up('Shift');
  await T(400);
}
async function girarMouse(page, fr, id, g, shift) {
  const c = centroBB(await LL(fr, id).boundingBox()), h = centroBB(await fr.locator('#plano div[data-anot="' + id + '"] > .a-giro').boundingBox());
  // (6/12) El círculo está abajo a la izquierda (como Miro) y gira lo que se corre desde donde se agarró.
  const ang0 = (await dato(fr, id)).ang || 0, hAng = Math.atan2(h.x - c.x, -(h.y - c.y)) * 180 / Math.PI;
  await arrastrarMouse(page, h, aGrados(c, hAng + g - ang0, 160), shift);
  return (await dato(fr, id)).ang || 0;
}

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });

  // 1. Las llaves de antes se convierten en el mismo lugar.
  const L0 = await dato(fr, 'L'), V0 = await dato(fr, 'V');
  const vCaja = await fr.evaluate(() => { const a = S.f.anotaciones.find(x => x.id === 'V'); return cajaGirada(a, a.w, a.h); });
  assert(L0.ang === 0 && L0.w === 24 && L0.h === 120 && L0.pos.x === 820 && L0.pos.y === 0 && L0.dir == null && L0.largo == null, 'L convertida ' + JSON.stringify(L0));
  assert(V0.ang === 90 && V0.h === 200 && Math.abs(vCaja.x - 0) < 1 && Math.abs(vCaja.y - 520) < 1 && Math.abs(vCaja.w - 200) < 1 && Math.abs(vCaja.h - 24) < 1, 'V convertida en el mismo lugar ' + JSON.stringify([V0, vCaja]));
  const vb = await LL(fr, 'V').boundingBox(); assert(vb.width > vb.height * 4, 'V se ve acostada ' + JSON.stringify(vb));
  pasa('las llaves de antes se convierten al abrir sin moverse: «}» queda en 0°, la acostada en 90° y en el mismo lugar');

  // 2. Elegida: círculo, rombo y agarraderas. Sin botón «Girar».
  await LL(fr).locator('svg').click({ force: true }); await T(300);
  assert.equal(await fr.evaluate(() => S.anot), 'L', 'elegida');
  assert.equal(await visibles(fr, 'L', '.a-giro'), 1, 'círculo de girar');
  assert.equal(await fr.locator('#plano .a-pico').count(), 0, 'sin rombo del pico');
  assert.equal(await visibles(fr, 'L', '.c-tir'), 2, 'angosta: solo las dos puntas (6/12, pedido 4: antes eran las cuatro de los lados)');
  assert.equal(await fr.evaluate(() => [...document.querySelectorAll('button')].filter(b => /^\s*Girar/.test(b.textContent) && b.offsetParent).length), 0, 'sin botón «Girar»');
  assert.equal(await fr.locator('[data-caja="c1"] .a-giro').count(), 0, 'una caja de paso no tiene círculo');
  pasa('elegida: círculo de girar y agarraderas (sin rombo); sin botón «Girar»; las cajas de pasos no giran');

  // 3. Girar a mano.
  assert.equal(await girarMouse(page, fr, 'L', 47, true), 45, 'Shift: de a 15° → 45');
  let b = await LL(fr).boundingBox(); assert(Math.abs(b.width - b.height) < b.height * 0.3, 'a 45° se ve en diagonal ' + JSON.stringify(b));
  assert.equal(await girarMouse(page, fr, 'L', 93, false), 90, 'imán: 93 → 90');
  b = await LL(fr).boundingBox(); assert(b.width > b.height * 3, 'a 90° se ve acostada ' + JSON.stringify(b));
  const libre = await girarMouse(page, fr, 'L', 33, false); assert(Math.abs(libre - 33) <= 1, 'ángulo libre ' + libre);
  await fr.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await page.keyboard.press('r'); await T(300);
  assert.equal((await dato(fr, 'L')).ang, libre + 90, 'R suma 90');
  assert.equal(await girarMouse(page, fr, 'L', 88, false), 90, 'imán: 88 → 90');
  pasa('girar con el círculo: 45° (Shift), 90° (imán), ' + libre + '° libre, y la R suma 90°');

  // 4. Acostada debajo de las tres cajas, estirada por sus dos puntas.
  const r1 = await fr.locator('[data-caja="c1"]').boundingBox(), r2 = await fr.locator('[data-caja="c2"]').boundingBox(), r3 = await fr.locator('[data-caja="c3"]').boundingBox();
  b = await LL(fr).boundingBox();
  // Se agarra del cuerpo, lejos del medio (ahí están las agarraderas de los costados).
  await arrastrarMouse(page, { x: b.x + b.width * 0.25, y: b.y + b.height / 2 }, { x: r2.x + r2.width / 2 - b.width * 0.25, y: r2.y + r2.height + 26 });
  b = await LL(fr).boundingBox();
  assert(b.y > r2.y + r2.height && b.y < r2.y + r2.height + 50 && Math.abs(centroBB(b).x - (r2.x + r2.width / 2)) < 15, 'debajo de Auto Pedido ' + JSON.stringify([b, r2]));
  if (await fr.evaluate(() => S.anot) !== 'L') { await LL(fr).locator('svg').click({ force: true }); await T(300); }
  // A 90°, la punta «n» (el principio del largo) queda a la derecha y la «s» a la izquierda: se estira en el eje de la llave.
  const tn = centroBB(await LL(fr).locator('> .c-tir[data-ctir="n"]').boundingBox());
  await arrastrarMouse(page, tn, { x: r3.x + r3.width - 2, y: tn.y + 6 });
  const ts = centroBB(await LL(fr).locator('> .c-tir[data-ctir="s"]').boundingBox());
  await arrastrarMouse(page, ts, { x: r1.x + 2, y: ts.y - 6 });
  b = await LL(fr).boundingBox(); const L4 = await dato(fr, 'L');
  assert(L4.ang === 90 && b.height < 40, 'sigue acostada ' + JSON.stringify([L4, b]));
  assert(Math.abs(b.x - r1.x) < 20 && Math.abs(b.x + b.width - (r3.x + r3.width)) < 20, 'abarca de Tienda Online a CRM ' + JSON.stringify([b, r1, r3]));
  assert(L4.w === 24, 'el grosor no cambió (se estiró el largo, no el ancho de pantalla) ' + L4.w);
  pasa('acostada debajo de las tres cajas y estirada por sus dos puntas hasta abarcarlas (largo ' + L4.h + ', grosor igual)');

  // 5. El campo «Giro» del panel dice lo mismo que el dibujo.
  const L5 = await dato(fr, 'L');
  assert.equal(await fr.locator('#a_ang').inputValue(), '90', 'el campo Giro acompaña');
  pasa('el campo «Giro» del panel acompaña al círculo (90)');
  await page.keyboard.press('Escape'); await T(200);
  await page.screenshot({ path: os.tmpdir() + '/flujos_girar_1366.png' });

  // 6. Se guarda y vuelve igual.
  await T(1500);
  const g = await page.evaluate(() => { const u = window.__guardados[window.__guardados.length - 1]; return u && u.anotaciones.find(a => a.id === 'L'); });
  assert(g && g.ang === 90 && g.h === L5.h && g.w === L5.w && g.pos.x === L5.pos.x && g.pos.y === L5.pos.y && g.dir == null, 'guardada ' + JSON.stringify([g, L5]));
  const bAntes = await LL(fr).boundingBox();
  await page.evaluate(() => { const i = document.getElementById('flujosFrame'); i.src = '/flujos.html?recarga=1#prueba'; });
  await page.waitForTimeout(800); fr = await frame(page);
  const L6 = await dato(fr, 'L'), bDesp = await LL(fr).boundingBox();
  assert(L6.ang === 90 && L6.h === L5.h && L6.pos.x === L5.pos.x && L6.pos.y === L5.pos.y, 'recargada ' + JSON.stringify([L5, L6]));
  assert(Math.abs(bAntes.x - bDesp.x) < 2 && Math.abs(bAntes.width - bDesp.width) < 2, 'se ve igual ' + JSON.stringify([bAntes, bDesp]));
  pasa('se guarda en el flujo: recargada, mismo ángulo, largo y lugar');

  // 7. La caja de anotación también gira, y se estira en su eje.
  await LL(fr, "K").click({ position: { x: 60, y: 6 } }); await T(300);
  assert.equal(await girarMouse(page, fr, 'K', 31, true), 30, 'caja a 30°');
  const K0 = await dato(fr, 'K'), te = centroBB(await LL(fr, 'K').locator('> .c-tir[data-ctir="e"]').boundingBox());
  const dirE = { x: Math.cos(30 * Math.PI / 180), y: Math.sin(30 * Math.PI / 180) }, z = await fr.evaluate(() => S.zoom);
  await arrastrarMouse(page, te, { x: te.x + dirE.x * 60 * z, y: te.y + dirE.y * 60 * z });
  const K1 = await dato(fr, 'K');
  assert(K1.ang === 30 && Math.abs(K1.w - (K0.w + 60)) <= 3 && K1.h === K0.h, 'la caja girada se estira en su eje ' + JSON.stringify([K0, K1]));
  pasa('la caja de anotación gira (30°) y se estira en su propio eje');
  assert.deepEqual(errs, [], 'sin errores en compu: ' + errs.join(' | '));
  await ctx.close();

  // 8. iPad: con el dedo.
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const dedo = async (a, c) => { await toque('touchStart', a.x, a.y); for (let i = 1; i <= 14; i++) { await toque('touchMove', a.x + (c.x - a.x) * i / 14, a.y + (c.y - a.y) * i / 14); await T(16); } await toque('touchEnd'); await T(500); };
  await LL(fr).locator('svg').tap({ force: true }); await T(400);
  assert.equal(await fr.evaluate(() => S.anot), 'L', 'iPad: elegida con el dedo');
  // El área que se agarra: 44 px (a 20 px del centro del tirador sigue siendo el tirador). Hacia adentro, la «s» de una
  // llave corta se encuentra con las agarraderas del grosor: de ella se miran los otros tres lados.
  const area = await fr.evaluate(() => [['.a-giro', 4], ['.c-tir[data-ctir="s"]', 3]].map(([s, n]) => {
    const e = document.querySelector('#plano div[data-anot="L"] > ' + s), r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return [[20, 0], [-20, 0], [0, 20], [0, -20]].slice(0, n).every(([dx, dy]) => document.elementFromPoint(cx + dx, cy + dy) === e) ? 1 : s; }));
  assert.deepEqual(area, [1, 1], 'iPad: tiradores de 44 px ' + JSON.stringify(area));
  const gIpad = async gr => { const c = centroBB(await LL(fr).boundingBox()), h = centroBB(await LL(fr).locator('> .a-giro').boundingBox()), ang0 = (await dato(fr, 'L')).ang || 0, hAng = Math.atan2(h.x - c.x, -(h.y - c.y)) * 180 / Math.PI; await dedo(h, aGrados(c, hAng + gr - ang0, 200)); return (await dato(fr, 'L')).ang; };
  const a45 = await gIpad(45), a90 = await gIpad(92);
  assert(Math.abs(a45 - 45) <= 1 && a90 === 90, 'iPad: giró ' + a45 + ' y ' + a90);
  const h0 = (await dato(fr, 'L')).h, tsI = centroBB(await LL(fr).locator('> .c-tir[data-ctir="s"]').boundingBox());
  await dedo(tsI, { x: tsI.x - 120, y: tsI.y });
  const h1 = (await dato(fr, 'L')).h;
  assert(h1 > h0 + 60, 'iPad: se estiró con el dedo ' + h0 + ' → ' + h1);
  assert.equal(await fr.locator('#a_ang').inputValue(), '90', 'iPad: el campo Giro acompaña');
  await page.screenshot({ path: os.tmpdir() + '/flujos_girar_ipad.png' });
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: tiradores de 44 px; con el dedo gira (' + a45 + '° y 90°), y se estira (' + h0 + ' → ' + h1 + ')');
  await br.close();
  console.log('\n' + ok + ' de 8 bien');
  process.exit(ok === 8 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
