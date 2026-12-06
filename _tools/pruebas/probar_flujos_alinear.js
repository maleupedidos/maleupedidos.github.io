// Flujos: ALINEAR y DISTRIBUIR como en Miro (6/12/2026). Tadeo, vía Organizador: «que todas las cajas queden con el mismo
// espacio entre una y otra» (crm-de-maleu-negocio, cajas 1 a 5). Base simulada en memoria (nunca los datos de Tadeo);
// clics y toques reales.   node _tools/pruebas/probar_flujos_alinear.js
//   1. Elegir de la 1 a la 5 con un rectángulo, Alinear ▾ › Distribuir en vertical: mismo espacio entre todas, la 1 y la 5
//      no se mueven, las flechas siguen. Después Alinear › Centro: todas centradas.
//   2. Ctrl+Z vuelve atrás.
//   3. Con dos elegidas: Izquierda alinea; Distribuir está apagado (hacen falta 3).
//   4. Se guarda: recargado, sigue igual.
//   5. iPad: mantener apretado el vacío y arrastrar, tocar Alinear › Distribuir en vertical.
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, forma) => ({ id, forma, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'CRM de Maleu (prueba de alinear)', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [], pasos: [
  paso('ov', 'Orden de Venta', 260, 0, ['c1'], 'inicio'),
  paso('c1', 'El pedido llega al CRM', 260, 119, ['c2']),
  paso('c2', '¿Quién es? Una persona = un teléfono, aunque tenga dos casas', 280, 262, ['c3']),
  paso('c3', '¿Cuál es su casa? El lote, no la dirección del pedido', 240, 423, ['c4']),
  paso('c4', '¿Es del equipo?', 260, 586, ['c5']),
  paso('c5', '¿Esta compra es de la casa?', 260, 736, ['c6']),
  paso('c6', '¿Cómo viene la casa?', 260, 900)] };
const CINCO = ['c1', 'c2', 'c3', 'c4', 'c5'];

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head>' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:6}];'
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
  await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor();
  await page.waitForTimeout(600);
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  // Que entre todo el flujo a la vista.
  await fr.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Ajustar/.test(x.textContent)); if (b) b.click(); });
  await page.waitForTimeout(400);
  return { ctx, page, errs, fr };
}
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };
const T = ms => new Promise(r => setTimeout(r, ms));
const bb = (fr, id) => fr.locator('[data-caja="' + id + '"]').boundingBox();
const cajas = fr => fr.evaluate(ids => ids.map(id => { const p = S.f.pasos.find(q => q.id === id), e = document.querySelector('#plano [data-caja="' + id + '"]'); return { id, x: p.pos.x, y: p.pos.y, w: e.offsetWidth, h: e.offsetHeight }; }), CINCO);
const huecos = cs => cs.slice(1).map((c, i) => c.y - (cs[i].y + cs[i].h));
const flechaVa = (fr, clave) => fr.evaluate(k => { const g = document.querySelector('g[data-flecha="' + k + '"]'); return g && g.querySelector('path.fl') && g.querySelector('path.fl').getAttribute('d'); }, clave);
async function arrastrar(page, a, b) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 14 }); await page.mouse.up(); await T(400); }
async function rectangulo(page, fr) {
  const b1 = await bb(fr, 'c1'), b5 = await bb(fr, 'c5'), xs = await Promise.all(CINCO.map(id => bb(fr, id)));
  const l = Math.min(...xs.map(b => b.x)) - 30, r = Math.max(...xs.map(b => b.x + b.width)) + 30;
  await arrastrar(page, { x: l, y: b1.y - 12 }, { x: r, y: b5.y + b5.height + 12 });
}
const opcion = (fr, txt) => fr.locator('#selbar .alin-menu button', { hasText: txt });

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1100 } });

  // 1. De la 1 a la 5, Distribuir en vertical; después Centro.
  const C0 = await cajas(fr), H0 = huecos(C0);
  assert(Math.max(...H0) - Math.min(...H0) > 5, 'arranca con espacios distintos ' + JSON.stringify(H0));
  await rectangulo(page, fr);
  assert.deepEqual(await fr.evaluate(() => elegidas().slice().sort()), CINCO.map(k => 'c:' + k), 'eligió de la 1 a la 5');
  await fr.locator('#selbar [data-alin-menu]').click();
  assert(await opcion(fr, 'Distribuir en vertical').isVisible(), 'abre el menú');
  await opcion(fr, 'Distribuir en vertical').click(); await T(600);
  const C1 = await cajas(fr), H1 = huecos(C1);
  assert(Math.max(...H1) - Math.min(...H1) <= 1, 'mismo espacio entre todas ' + JSON.stringify(H1));
  assert(C1[0].y === C0[0].y && C1[4].y + C1[4].h === C0[4].y + C0[4].h, 'la 1 y la 5 no se mueven');
  assert.deepEqual(C1.map(c => c.x), C0.map(c => c.x), 'distribuir en vertical no corre de costado');
  assert(await flechaVa(fr, 'c2:0'), 'las flechas siguen');
  assert.equal(await fr.evaluate(() => elegidas().length), 5, 'siguen elegidas');
  assert(!(await opcion(fr, 'Distribuir en vertical').isVisible()), 'el menú se cierra');
  await fr.locator('#selbar [data-alin-menu]').click();
  await opcion(fr, 'Centro').click(); await T(600);
  const C2 = await cajas(fr), cx = C2.map(c => c.x + c.w / 2);
  assert(Math.max(...cx) - Math.min(...cx) <= 1, 'centradas ' + JSON.stringify(cx));
  assert.deepEqual(C2.map(c => c.y), C1.map(c => c.y), 'centrar no cambia la altura');
  await page.screenshot({ path: os.tmpdir() + '/flujos_alinear.png' });
  pasa('de la 1 a la 5: Distribuir en vertical deja ' + Math.round(H1[0]) + ' px entre todas (antes ' + H0.map(Math.round).join('/') + '); Centro las centra');

  // 2. Ctrl+Z.
  await page.keyboard.press('Control+z'); await T(500);
  const C3 = await cajas(fr);
  assert.deepEqual(C3.map(c => c.x), C1.map(c => c.x), 'Ctrl+Z deshace el centrado');
  await page.keyboard.press('Control+y'); await T(500);
  assert.deepEqual((await cajas(fr)).map(c => c.x), C2.map(c => c.x), 'Ctrl+Y lo rehace');
  pasa('Ctrl+Z / Ctrl+Y');

  // 3. Dos elegidas: Izquierda; Distribuir apagado.
  await page.mouse.click(5, 300); await T(200);
  await fr.evaluate(() => setMulti(['c:c4', 'c:c6'])); await T(200);
  await fr.evaluate(() => { const p = S.f.pasos.find(q => q.id === 'c6'); p.pos.x = 300; dibujar(); }); await T(500);
  await fr.evaluate(() => setMulti(['c:c4', 'c:c6'])); await T(200);
  await fr.locator('#selbar [data-alin-menu]').click();
  assert(await opcion(fr, 'Distribuir en vertical').isDisabled(), 'con dos, distribuir apagado');
  await opcion(fr, 'Izquierda').click(); await T(600);
  const xs = await fr.evaluate(() => ['c4', 'c6'].map(id => S.f.pasos.find(q => q.id === id).pos.x));
  assert(xs[0] === xs[1], 'izquierda ' + xs);
  pasa('con dos: Izquierda las alinea; Distribuir pide 3 o más');

  // 4. Recargado.
  await T(1200);
  const guard = await page.evaluate(() => { const g = window.__guardados; return g[g.length - 1].pasos.map(p => [p.id, p.pos.x, p.pos.y]); });
  const enMem = await fr.evaluate(() => S.f.pasos.map(p => [p.id, p.pos.x, p.pos.y]));
  assert.deepEqual(guard, enMem, 'lo guardado es lo que se ve');
  await page.evaluate(() => { document.getElementById('flujosFrame').src = '/flujos.html?recarga=1#prueba'; });
  await T(800); await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor(); await T(600);
  fr = page.frames().find(x => x.url().includes('flujos.html'));
  const H4 = huecos(await cajas(fr));
  assert(Math.max(...H4) - Math.min(...H4) <= 1, 'recargado, mismo espacio ' + JSON.stringify(H4));
  assert.deepEqual(errs, [], 'sin errores: ' + errs.join(' | '));
  pasa('se guarda: recargado, sigue igual');
  await ctx.close();

  // 6. Guías al arrastrar (flujo como el de Tadeo, recién abierto).
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1100 } }));
  const z = await fr.evaluate(() => S.zoom);
  const D = await fr.evaluate(() => Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map(id => { const p = S.f.pasos.find(q => q.id === id), e = document.querySelector('#plano [data-caja="' + id + '"]'); return [id, { x: p.pos.x, y: p.pos.y, w: e.offsetWidth, h: e.offsetHeight }]; })));
  // La 3, casi al medio entre la 2 y la 4: se pega al medio y salen las marcas «=».
  const medio = (D.c2.y + D.c2.h + D.c4.y - D.c3.h) / 2, dy = (medio - D.c3.y + 3) * z;
  let b3 = await bb(fr, 'c3'), a3 = { x: b3.x + b3.width / 2, y: b3.y + b3.height / 2 };
  await page.mouse.move(a3.x, a3.y); await page.mouse.down(); await page.mouse.move(a3.x, a3.y + dy, { steps: 12 }); await T(100);
  const igualesEnVivo = await fr.locator('#plano .distancia.igual').count();
  await page.screenshot({ path: os.tmpdir() + '/flujos_guias_vivo.png' });
  await page.mouse.up(); await T(500);
  const D3 = await fr.evaluate(() => { const g = id => S.f.pasos.find(q => q.id === id).pos; return { c3: g('c3') }; });
  const gA = D3.c3.y - (D.c2.y + D.c2.h), gB = D.c4.y - (D3.c3.y + D.c3.h);
  assert(Math.abs(gA - gB) <= 1, 'la 3 quedó al medio ' + [gA, gB]);
  assert(igualesEnVivo >= 2, 'mientras arrastra salen las marcas iguales (' + igualesEnVivo + ')');
  pasa('arrastrar la 3 cerca del medio: se pega al medio (' + Math.round(gA) + ' / ' + Math.round(gB) + ') con las marcas «=»');
  // La 2 (corrida 20 a la derecha) casi alineada: se pega a la columna.
  let b2 = await bb(fr, 'c2'), a2 = { x: b2.x + b2.width / 2, y: b2.y + b2.height / 2 };
  await page.mouse.move(a2.x, a2.y); await page.mouse.down(); await page.mouse.move(a2.x - (D.c2.x - D.c1.x - 3) * z, a2.y, { steps: 12 }); await T(100);
  const lineaV = await fr.locator('#plano .guia-al.v').count();
  await page.screenshot({ path: os.tmpdir() + '/flujos_guias_linea.png' });
  await page.mouse.up(); await T(500);
  const x2 = await fr.evaluate(() => S.f.pasos.find(q => q.id === 'c2').pos.x);
  assert.equal(x2, D.c1.x, 'la 2 se alineó con la 1');
  assert(lineaV >= 1, 'con línea rosa');
  assert.equal(await fr.locator('#plano .guia-al, #plano .distancia').count(), 0, 'al soltar se van las guías');
  await page.screenshot({ path: os.tmpdir() + '/flujos_guias.png' });
  // Varias elegidas también se pegan: la 4 y la 5 juntas, casi a la distancia de la 1 a la 2.
  await fr.evaluate(() => setMulti(['c:c4', 'c:c5'])); await T(200);
  const P = await fr.evaluate(() => Object.fromEntries(S.f.pasos.map(p => { const e = document.querySelector('#plano [data-caja="' + p.id + '"]'); return [p.id, { y: p.pos.y, h: e.offsetHeight }]; })));
  const ref12 = P.c2.y - (P.c1.y + P.c1.h), meta = P.c3.y + P.c3.h + ref12, dy4 = (meta - P.c4.y + 3) * z;
  let b4 = await bb(fr, 'c4'), a4 = { x: b4.x + b4.width / 2, y: b4.y + b4.height / 2 };
  await page.mouse.move(a4.x, a4.y); await page.mouse.down(); await page.mouse.move(a4.x, a4.y + dy4, { steps: 12 }); await page.mouse.up(); await T(500);
  const P2 = await fr.evaluate(() => Object.fromEntries(['c3', 'c4', 'c5'].map(id => [id, S.f.pasos.find(q => q.id === id).pos.y])));
  assert(Math.abs((P2.c4 - (P.c3.y + P.c3.h)) - ref12) <= 1, 'las dos juntas se pegaron a la distancia de la 1 a la 2 ' + (P2.c4 - (P.c3.y + P.c3.h)) + ' vs ' + ref12);
  assert(Math.abs((P2.c5 - P2.c4) - (P.c5.y - P.c4.y)) < .01, 'la 5 viajó con la 4');
  assert.deepEqual(errs, [], 'sin errores: ' + errs.join(' | '));
  pasa('la 2 se alinea a la columna con línea rosa; dos elegidas juntas se pegan a la misma distancia que la 1 y la 2');
  await ctx.close();

  // 5. iPad.
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const xs5 = await Promise.all(CINCO.map(id => bb(fr, id)));
  const a = { x: Math.min(...xs5.map(b => b.x)) - 30, y: xs5[0].y - 12 }, c = { x: Math.max(...xs5.map(b => b.x + b.width)) + 30, y: xs5[4].y + xs5[4].height + 12 };
  await toque('touchStart', a.x, a.y); await T(600);
  for (let i = 1; i <= 14; i++) { await toque('touchMove', a.x + (c.x - a.x) * i / 14, a.y + (c.y - a.y) * i / 14); await T(16); }
  await toque('touchEnd'); await T(500);
  assert.equal(await fr.evaluate(() => elegidas().length), 5, 'iPad: eligió las 5');
  const btn = await fr.locator('#selbar [data-alin-menu]').boundingBox();
  assert(btn.height >= 44, 'iPad: Alinear de 44 px ' + btn.height);
  await fr.locator('#selbar [data-alin-menu]').tap(); await T(200);
  await opcion(fr, 'Distribuir en vertical').tap(); await T(600);
  const HI = huecos(await cajas(fr));
  assert(Math.max(...HI) - Math.min(...HI) <= 1, 'iPad: mismo espacio ' + JSON.stringify(HI));
  await page.screenshot({ path: os.tmpdir() + '/flujos_alinear_ipad.png' });
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: rectángulo con el dedo, Alinear › Distribuir en vertical');
  await br.close();
  console.log('\n' + ok + ' de 7 bien');
  process.exit(ok === 7 ? 0 : 1);
})().catch(e => { console.error('FALLA', e.message); process.exit(1); });
