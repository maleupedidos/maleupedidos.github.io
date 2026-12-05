// Flujos: nombrar una caja con los nombres del ERP (5/12/2026, 1076). Las lecturas y escrituras se simulan en memoria; nada llega a la base.
//   node _tools/pruebas/probar_flujos_nombres.js            (FOTO=ruta.png deja una captura con la lista abierta)
// Prueba: la lista aparece al enfocar (3 grupos), filtra con «Le», elegir con click guarda titulo + ref {tipo,id,nombre} y
// llega al guardado; cambiar el texto suelta la ref; escribir el nombre entero sin elegirlo lo vincula al salir; el «Quién»
// de un paso con teclado («tatu» + Enter); en el iPad (1024 táctil) con un toque; y si la base no contesta, texto libre sin errores.
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const NOMBRES = [
  { grupo: 'Proveedores', tipo: 'proveedor', id: 'b9f4fca0-0000-0000-0000-000000000001', nombre: 'Le Unike', detalle: 'proveedor', buscar: 'le unike le unike' },
  { grupo: 'Proveedores', tipo: 'proveedor', id: 'a4497c92-0000-0000-0000-000000000002', nombre: 'Carmin y Fuegos', detalle: 'proveedor', buscar: 'carmin y fuegos frigorifico first' },
  { grupo: 'Proveedores', tipo: 'proveedor', id: 'fe11620f-0000-0000-0000-000000000003', nombre: 'Bocado', detalle: 'detectado', buscar: 'bocado' },
  { grupo: 'Proveedores', tipo: 'proveedor', id: 'c494f0c9-0000-0000-0000-000000000004', nombre: 'Mamma Nicoletta', detalle: 'detectado', buscar: 'mamma nicoletta' },
  { grupo: 'Equipo', tipo: 'equipo', id: 'Santos Bullrich', nombre: 'Santos Bullrich', detalle: 'Tatu', buscar: 'santos bullrich tatu' },
  { grupo: 'Equipo', tipo: 'equipo', id: 'Lucas Moresco', nombre: 'Lucas Moresco', detalle: '', buscar: 'lucas moresco' },
  { grupo: 'Representantes', tipo: 'representante', id: 'Lourdes Thomas', nombre: 'Lourdes Thomas', detalle: 'Lou', buscar: 'lourdes thomas lou' },
];
const flow = { id: 'prueba', titulo: 'Viernes de prueba', tipo: 'proceso', preguntas: [], arreglos: [], pasos: [
  { id: 'p1', titulo: 'Busca los productos', quien: '', estado: 'amarillo', realidad: '', pantalla: '', registra: '', diferencia: '', verificado: false, pos: { x: 0, y: 0 }, siguientes: [{ a: 'per' }] },
  { id: 'per', forma: 'persona', titulo: 'Persona', texto: '', pos: { x: 0, y: 260 }, siguientes: [] }] };

async function abrir(br, ctxOpc, nombresFallan) {
  const ctx = await br.newContext(ctxOpc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  // La base simulada va en el <head>: si va después del iframe, el iframe puede arrancar antes y no encuentra _baseRpcCrudo.
  const wrapper = '<!doctype html><html><head>' + styles + '<script>'
    + 'let f=' + JSON.stringify(flow) + ';window.__guardados=[];window.__pedidosNombres=0;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{...f,mtime:"1"}];if(fn==="flujo_pantalla")return {ok:true,flujo:f};'
    + 'if(fn==="flujo_guardar_directo"){f=p.datos;window.__guardados.push(JSON.parse(JSON.stringify(p.datos)));return {ok:true}}'
    + 'if(fn==="flujos_nombres_pantalla"){window.__pedidosNombres++;' + (nombresFallan ? 'throw Error("sin permiso de la base")' : 'return ' + JSON.stringify(NOMBRES)) + '}throw Error(fn)}</script>'
    + '</head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html' });
    return r.abort();
  });
  await page.goto('http://flujos.test/#prueba');
  await page.frameLocator('#flujosFrame').locator('[data-caja="per"]').waitFor();
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  await page.waitForTimeout(400);
  return { ctx, page, fr, errs };
}
const caja = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.pasos.find(p => p.id === i))), id);
const lista = fr => fr.evaluate(() => { const b = document.querySelector('#sugerencias'); return { abierta: !b.hidden, grupos: [...b.querySelectorAll('.sg-grupo')].map(x => x.textContent), items: [...b.querySelectorAll('.sg-it')].map(x => x.firstChild.textContent) }; });

(async () => {
  const br = await pw.chromium.launch();
  // ── Compu, 1440 ──
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1440, height: 900 } });
  await fr.evaluate(() => seleccionar('per')); await page.waitForTimeout(200);
  const t = fr.locator('#e_titulo');
  await t.click(); await page.waitForTimeout(300);
  let l = await lista(fr);
  assert(l.abierta, 'la lista no se abrió al enfocar'); assert.deepEqual(l.grupos, ['Proveedores', 'Equipo', 'Representantes']); assert.equal(l.items.length, NOMBRES.length);
  console.log('PASS al enfocar: 3 grupos, ' + l.items.length + ' nombres');
  await t.fill(''); await t.pressSequentially('Le', { delay: 40 }); await page.waitForTimeout(200);
  l = await lista(fr); assert.deepEqual(l.items, ['Le Unike'], 'con «Le» tendría que quedar solo Le Unike (no Mamma Nicoletta, que lo tiene en el medio): ' + l.items);
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await fr.locator('#sugerencias .sg-it', { hasText: 'Le Unike' }).click(); await page.waitForTimeout(1500);
  let c = await caja(fr, 'per');
  assert.equal(c.titulo, 'Le Unike'); assert.deepEqual(c.ref, { tipo: 'proveedor', id: NOMBRES[0].id, nombre: 'Le Unike' });
  assert(!(await lista(fr)).abierta, 'la lista quedó abierta después de elegir');
  assert.equal(await fr.locator('.ref-erp').textContent(), 'Proveedor del ERP');
  assert.equal(await fr.locator('[data-caja="per"]').evaluate(e => e.textContent.includes('Le Unike')), true, 'la caja del dibujo no dice Le Unike');
  const g = await page.evaluate(() => window.__guardados.at(-1));
  assert(g && g.pasos.find(p => p.id === 'per').ref.id === NOMBRES[0].id, 'el guardado no llevó la ref');
  console.log('PASS elegir con click: titulo + ref en la caja, en el dibujo y en el guardado');
  await fr.locator('#e_titulo').press('End'); await fr.locator('#e_titulo').pressSequentially(' 2'); await page.waitForTimeout(200);
  c = await caja(fr, 'per'); assert.equal(c.titulo, 'Le Unike 2'); assert.equal(c.ref, undefined, 'cambió el texto y la ref sigue');
  assert.equal(await fr.locator('.ref-erp').count(), 0);
  console.log('PASS cambiar el texto suelta la ref');
  await fr.locator('#e_titulo').fill('le unike'); await fr.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(400);
  c = await caja(fr, 'per'); assert.equal(c.titulo, 'Le Unike'); assert.equal(c.ref && c.ref.id, NOMBRES[0].id);
  console.log('PASS escrito entero sin elegir: se vincula al salir, con la forma del ERP');
  await fr.locator('#e_titulo').fill('Un cliente cualquiera'); await fr.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(400);
  c = await caja(fr, 'per'); assert.equal(c.titulo, 'Un cliente cualquiera'); assert.equal(c.ref, undefined);
  console.log('PASS texto libre sigue andando');
  // El «Quién lo hace» de un paso, con teclado.
  await fr.evaluate(() => seleccionar('p1')); await page.waitForTimeout(200);
  const q = fr.locator('#e_quien'); await q.click(); await q.pressSequentially('tatu', { delay: 30 }); await page.waitForTimeout(150);
  l = await lista(fr); assert.deepEqual(l.items, ['Santos Bullrich']);
  await q.press('Enter'); await page.waitForTimeout(300);
  c = await caja(fr, 'p1'); assert.equal(c.quien, 'Santos Bullrich'); assert.deepEqual(c.quienRef, { tipo: 'equipo', id: 'Santos Bullrich', nombre: 'Santos Bullrich' }); assert.equal(c.ref, undefined);
  console.log('PASS «Quién lo hace» con teclado: tatu + Enter');
  assert.equal(await page.evaluate(() => window.__pedidosNombres), 1, 'la lista se pidió más de una vez');
  console.log('PASS la lista se pide una sola vez');
  assert.equal(errs.length, 0, errs.join('\n')); await ctx.close();

  // ── iPad, 1024 táctil ──
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false }));
  await fr.evaluate(() => seleccionar('per')); await page.waitForTimeout(200);
  await fr.locator('#e_titulo').tap(); await fr.locator('#e_titulo').fill(''); await fr.locator('#e_titulo').pressSequentially('Le'); await page.waitForTimeout(300);
  const box = await fr.locator('#sugerencias').boundingBox(), inpBox = await fr.locator('#e_titulo').boundingBox();
  assert(box && box.width > 150 && box.x + box.width <= 1024 + 1, 'la lista se sale de la pantalla en el iPad: ' + JSON.stringify(box));
  assert(Math.abs(box.x - inpBox.x) < 2, 'la lista no está alineada con el campo');
  await fr.locator('#sugerencias .sg-it', { hasText: 'Le Unike' }).tap(); await page.waitForTimeout(400);
  c = await caja(fr, 'per'); assert.equal(c.titulo, 'Le Unike'); assert.equal(c.ref && c.ref.tipo, 'proveedor');
  console.log('PASS iPad: con un toque');
  assert.equal(errs.length, 0, errs.join('\n')); await ctx.close();

  // ── Sin la lista (la base no contesta) ──
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1440, height: 900 } }, true));
  await fr.evaluate(() => seleccionar('per')); await page.waitForTimeout(200);
  await fr.locator('#e_titulo').click(); await fr.locator('#e_titulo').fill('Le Unike'); await page.waitForTimeout(300);
  assert(!(await lista(fr)).abierta); c = await caja(fr, 'per'); assert.equal(c.titulo, 'Le Unike'); assert.equal(c.ref, undefined);
  assert.equal(errs.length, 0, errs.join('\n'));
  console.log('PASS sin la lista: texto libre, sin errores');
  await ctx.close(); await br.close();
  console.log('TODO VERDE');
})().catch(e => { console.error(e); process.exit(1); });
