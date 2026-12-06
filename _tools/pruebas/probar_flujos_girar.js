// Flujos: GIRAR la llave (6/12/2026, Organizador: «la anotación llave no se puede girar»; Tadeo la quiere acostada debajo
// de Tienda Online / Auto Pedido / CRM, para marcar que las tres entran al ERP). Clics y toques reales, base simulada en
// memoria (nunca los datos de Tadeo). En compu (ERP a 1366×768) y en iPad (1024×1366, touch real por CDP).
//   node _tools/pruebas/probar_flujos_girar.js
// Lo que se prueba, como usuario:
//   1. Elegir la llave muestra la barrita con «Girar» (y no las otras formas).
//   2. Girar 4 veces: der → abajo → izq → arriba → der, sobre su centro, y vertical ↔ horizontal en pantalla.
//   3. La tecla R también gira (y escribiendo un texto, no).
//   4. Acostada (abajo) se lleva debajo de las tres cajas y se estira a lo ancho por su tirador (el «e»).
//   5. Se guarda en el flujo: recargar la pantalla la trae igual (dirección, largo y lugar).
//   6. iPad: el botón «Girar» se toca con el dedo (alto ≥ 44) y gira.
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const caja = (id, t, x, y, sig) => ({ id, forma: 'datos', titulo: t, texto: '', pos: { x, y }, siguientes: sig ? [{ a: sig }] : [] });
const FLOW = { id: 'prueba', titulo: 'CRM de Maleu (prueba de girar)', tipo: 'mapa', tema: 'Prueba', preguntas: [], arreglos: [], pasos: [
  caja('c1', 'Tienda Online', 0, 0, 'erp'), caja('c2', 'Auto Pedido', 260, 0, 'erp'), caja('c3', 'CRM', 520, 0, 'erp'), caja('erp', 'ERP', 260, 300)],
  anotaciones: [{ id: 'L', tipo: 'llave', pos: { x: 820, y: 0 }, largo: 120, dir: 'der', texto: 'Entran al ERP' }] };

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
const llave = fr => fr.evaluate(() => { const a = S.f.anotaciones.find(x => x.id === 'L'), el = document.querySelector('#plano div[data-anot="L"]');
  return { dir: a.dir, largo: a.largo, x: a.pos.x, y: a.pos.y, ew: el.offsetWidth, eh: el.offsetHeight, cls: el.className }; });
const centro = l => ({ x: l.x + l.ew / 2, y: l.y + l.eh / 2 });
const elegirLlave = async fr => { await fr.locator('#plano div[data-anot="L"] svg').click({ force: true }); await T(300); };
const selbar = fr => fr.evaluate(() => { const b = document.getElementById('selbar'); return b ? [...b.querySelectorAll('button')].map(x => x.textContent) : null; });

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });

  // 1. La barrita aparece al elegir la llave, con «Girar» solo (y desaparece al elegir una caja).
  await elegirLlave(fr);
  assert.deepEqual(await selbar(fr), ['Girar'], 'barrita de la llave');
  await fr.locator('[data-caja="c1"]').click(); await T(300);
  assert.equal(await selbar(fr), null, 'con una caja elegida no hay barrita');
  pasa('elegir la llave muestra la barrita con «Girar»; elegir una caja la saca');

  // 2. Girar 4 veces con el botón: der → abajo → izq → arriba → der, sobre su centro.
  await elegirLlave(fr);
  const l0 = await llave(fr), c0 = centro(l0), orden = [];
  for (let i = 0; i < 4; i++) {
    await fr.locator('#selbar [data-girar]').click(); await T(350);
    const l = await llave(fr), c = centro(l);
    orden.push(l.dir);
    const vert = l.dir === 'izq' || l.dir === 'der';
    assert(vert ? l.eh > l.ew : l.ew > l.eh, 'orientación en pantalla ' + JSON.stringify(l));
    assert(l.cls.includes('d-' + l.dir), 'la clase sigue a la dirección');
    assert(Math.abs(c.x - c0.x) <= 10 && Math.abs(c.y - c0.y) <= 10, 'gira sobre su centro ' + JSON.stringify([c0, c]));
    assert.deepEqual(await selbar(fr), ['Girar'], 'la barrita sigue después de girar');
  }
  assert.deepEqual(orden, ['abajo', 'izq', 'arriba', 'der'], orden.join(','));
  pasa('Girar 4 veces: ' + orden.join(' → ') + ', sobre su centro, vertical ↔ horizontal en pantalla');

  // 3. La R gira; escribiendo en un campo, no.
  await fr.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
  await page.keyboard.press('r'); await T(300);
  assert.equal((await llave(fr)).dir, 'abajo', 'R gira');
  const n0 = await fr.evaluate(() => document.querySelectorAll('input,textarea').length);
  await fr.evaluate(() => { const i = document.createElement('input'); i.id = '__t'; document.body.appendChild(i); i.focus(); });
  await page.keyboard.press('r'); await T(200);
  assert.equal((await llave(fr)).dir, 'abajo', 'escribiendo, la R no gira');
  await fr.evaluate(() => document.getElementById('__t').remove());
  pasa('la tecla R gira (abajo); escribiendo en un campo la R es una letra');

  // 4. Acostada debajo de las tres cajas: se arrastra y se estira a lo ancho por su tirador.
  await elegirLlave(fr);
  const r1 = await fr.locator('[data-caja="c1"]').boundingBox(), r3 = await fr.locator('[data-caja="c3"]').boundingBox();
  // (boundingBox de Playwright ya viene en coordenadas de la página, con el iframe incluido)
  let lb = await fr.locator('#plano div[data-anot="L"]').boundingBox();
  // Arrastrar: la punta izquierda de la llave a la esquina de abajo a la izquierda de Tienda Online, 16 px más abajo.
  const desde = { x: lb.x + 6, y: lb.y + lb.height / 2 }, hasta = { x: r1.x + 6, y: r1.y + r1.height + 16 + lb.height / 2 };
  await page.mouse.move(desde.x, desde.y); await page.mouse.down(); await page.mouse.move(hasta.x, hasta.y, { steps: 12 }); await page.mouse.up(); await T(400);
  lb = await fr.locator('#plano div[data-anot="L"]').boundingBox();
  assert(Math.abs(lb.x - r1.x) < 30 && lb.y > r1.y + r1.height && lb.y < r1.y + r1.height + 60, 'quedó debajo de Tienda Online ' + JSON.stringify([lb, r1]));
  await elegirLlave(fr);
  const tir = await fr.locator('#plano div[data-anot="L"] .a-tir.e').boundingBox();
  assert(tir, 'acostada, el tirador es el «e» (a lo ancho)');
  const fin = r3.x + r3.width;   // hasta el borde derecho de CRM
  const z = await fr.evaluate(() => S.zoom);
  await page.mouse.move(tir.x + tir.width / 2, tir.y + tir.height / 2); await page.mouse.down();
  await page.mouse.move(fin, tir.y + tir.height / 2, { steps: 15 }); await page.mouse.up(); await T(500);
  const l4 = await llave(fr); lb = await fr.locator('#plano div[data-anot="L"]').boundingBox();
  assert(l4.dir === 'abajo' && l4.largo > 120 + 200 / z, 'se estiró a lo ancho ' + JSON.stringify(l4));
  assert(lb.x <= r1.x + 30 && lb.x + lb.width >= r3.x + r3.width - 30, 'abarca de Tienda Online a CRM ' + JSON.stringify([lb, r1, r3]));
  assert(lb.height < 40, 'sigue acostada');
  pasa('acostada, se lleva debajo de las tres cajas y se estira a lo ancho (largo ' + l4.largo + ')');
  await page.screenshot({ path: require('os').tmpdir() + '/flujos_girar_1366.png' });

  // 5. Se guarda: el último guardado la trae así, y recargar la pantalla la muestra igual.
  await T(1200);
  const g = await page.evaluate(() => { const u = window.__guardados[window.__guardados.length - 1]; return u && u.anotaciones.find(a => a.id === 'L'); });
  assert(g && g.dir === 'abajo' && g.largo === l4.largo && g.pos.x === l4.x && g.pos.y === l4.y, 'guardada ' + JSON.stringify([g, l4]));
  await page.evaluate(() => { const i = document.getElementById('flujosFrame'); i.src = '/flujos.html?recarga=1#prueba'; });
  await page.waitForTimeout(800);
  fr = await frame(page);
  const l5 = await llave(fr);
  assert(l5.dir === 'abajo' && l5.largo === l4.largo && l5.x === l4.x && l5.y === l4.y && l5.ew > l5.eh, 'después de recargar ' + JSON.stringify([l4, l5]));
  pasa('se guarda en el flujo: recargada, sigue acostada, mismo largo y mismo lugar');
  assert.deepEqual(errs, [], 'sin errores en compu: ' + errs.join(' | '));
  await ctx.close();

  // 6. iPad: tocar la llave y tocar «Girar» con el dedo.
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  await fr.locator('#plano div[data-anot="L"] svg').tap({ force: true }); await T(400);
  assert.deepEqual(await selbar(fr), ['Girar'], 'iPad: barrita al tocar la llave');
  const bb = await fr.locator('#selbar [data-girar]').boundingBox();
  assert(bb.height >= 44, 'iPad: el botón mide al menos 44 de alto (' + bb.height + ')');
  const d0 = (await llave(fr)).dir;
  await fr.locator('#selbar [data-girar]').tap(); await T(400);
  const d1 = (await llave(fr)).dir;
  assert(d0 === 'der' && d1 === 'abajo', 'iPad: giró ' + d0 + ' → ' + d1);
  await page.screenshot({ path: require('os').tmpdir() + '/flujos_girar_ipad.png' });
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: «Girar» se toca con el dedo (' + Math.round(bb.height) + ' px de alto) y gira (der → abajo)');
  await br.close();
  console.log('\n' + ok + ' de 6 bien');
  process.exit(ok === 6 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
