// Flujos: PLANTILLAS (7/12/2026, tanda B 6, como el selector de plantillas de Miro y Lucidchart). «Nuevo flujo» muestra
// con qué arrancar: en blanco (como siempre), proceso simple, con una decisión, por responsable (carriles), mapa, y copia
// de otro flujo (sin sus comentarios). Son solo estructura: las cajas nacen sin nombre. Nada queda encimado.
// Base simulada en memoria con varios flujos (nunca los datos de Tadeo); mouse y teclas reales.
//   node _tools/pruebas/probar_flujos_plantillas.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'El de siempre', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'z1', tipo: 'texto', pos: { x: 600, y: 120 }, w: 200, texto: 'una nota' }],
  pasos: [paso('c1', 'Viaja al CRM', 260, 120, ['c2']), Object.assign(paso('c2', 'Suma la compra', 260, 250), { comentarios: [{ id: 'k', por: 'Lucas', at: '2026-12-06T10:00:00Z', texto: 'ojo', resp: [] }] })] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";window.SESSION={nombre:"Tadeo"};const fl={prueba:' + JSON.stringify(FLOW) + '},mt={prueba:1};window.__fl=fl;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{const cp=x=>JSON.parse(JSON.stringify(x));'
    + 'if(fn==="flujos_pantalla")return Object.values(fl).map(f=>({id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt[f.id],pasos:f.pasos.length}));'
    + 'if(fn==="flujo_pantalla")return fl[p.id]?{ok:true,flujo:cp(fl[p.id]),mtime:mt[p.id]}:{ok:false,error:"no existe"};if(fn==="flujos_nombres_pantalla"||fn==="flujo_versiones_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(fl[p.id]&&String(p.antes)!==String(mt[p.id]))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt[p.id]};fl[p.id]=cp(p.datos);mt[p.id]=(mt[p.id]||0)+1;return {ok:true,mtime:mt[p.id],actualizado:new Date().toISOString()}}throw Error(fn)}'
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
// Crea un flujo con la plantilla k tocando lo mismo que Tadeo: «Nuevo flujo», la plantilla, el nombre y Enter.
async function crear(page, fr, k, nombre, copiaDe) {
  await fr.locator('#btnNuevo').click(); await T(200);
  await fr.locator('#plantillas [data-plantilla="' + k + '"]').click(); await T(150);
  if (copiaDe) await fr.locator('#plantillaDe').selectOption(copiaDe);
  await fr.locator('#nuevoTitulo').fill(nombre); await page.keyboard.press('Enter');
  await fr.waitForFunction(n => S.f && S.f.titulo === n && document.querySelector('#plano [data-caja]'), nombre, { timeout: 10000 }); await T(500);
  return fr.evaluate(() => JSON.parse(JSON.stringify(S.f)));
}
const encimadas = fr => fr.evaluate(() => { const r = [...document.querySelectorAll('#plano [data-caja]')].map(e => [e.dataset.caja, e.getBoundingClientRect()]), m = [];
  r.forEach(([a, p], i) => r.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) m.push(a + '/' + b); })); return m; });

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1 · «Nuevo flujo» muestra las seis, con «En blanco» marcada; Esc las cierra.
    await fr.locator('#btnNuevo').click(); await T(200);
    const op = await fr.evaluate(() => [...document.querySelectorAll('#plantillas [data-plantilla]')].map(b => b.dataset.plantilla + (b.getAttribute('aria-checked') === 'true' ? '*' : '')));
    assert.deepStrictEqual(op, ['blanco*', 'simple', 'decision', 'carriles', 'mapa', 'copia']);
    await page.screenshot({ path: path.join(os.tmpdir(), 'plantillas_1.png') });
    await fr.locator('#nuevoTitulo').press('Escape'); await T(150);
    assert.ok(await fr.evaluate(() => document.getElementById('plantillas').classList.contains('oculto')), 'Esc no las cerró');
    pasa('«Nuevo flujo» muestra las seis plantillas («En blanco» marcada) y Esc las cierra');

    // 2 · Proceso simple: inicio → 3 pasos → fin, sin nombres, encadenados y sin encimarse.
    let f = await crear(page, fr, 'simple', 'Flujo simple');
    assert.deepStrictEqual(f.pasos.map(p => p.forma || 'paso'), ['inicio', 'paso', 'paso', 'paso', 'inicio']);
    assert.ok(f.pasos.every(p => !p.titulo), 'una caja nació con nombre inventado');
    assert.ok(f.pasos.slice(0, 4).every((p, i) => p.siguientes.length === 1 && p.siguientes[0].a === f.pasos[i + 1].id), 'no quedaron encadenadas');
    assert.deepStrictEqual(await encimadas(fr), []);
    pasa('«Proceso simple»: inicio, tres pasos y fin, sin nombres, encadenados y sin encimarse');

    // 3 · Con una decisión: Sí y No.
    f = await crear(page, fr, 'decision', 'Con decisión');
    const d = f.pasos.find(p => p.forma === 'decision');
    assert.deepStrictEqual(d.siguientes.map(s => s.si), ['Sí', 'No']);
    assert.deepStrictEqual(await encimadas(fr), []);
    pasa('«Con una decisión»: el rombo con sus caminos Sí y No, sin encimarse');

    // 4 · Por responsable: cuatro carriles y un paso en cada uno, de quien corresponde.
    f = await crear(page, fr, 'carriles', 'Por responsable');
    const pool = f.anotaciones.find(a => a.carriles);
    assert.deepStrictEqual(pool.carriles.map(l => l.t), ['Tadeo', 'Lucas', 'CRM', 'Tienda']);
    const enSu = await fr.evaluate(() => { const a = anots().find(x => x.carriles), hs = altosCarriles(a); let y = a.pos.y;
      return a.carriles.every((l, i) => { const y0 = y; y += hs[i]; const p = S.f.pasos.find(q => q.quien === l.t), r = cajaPlano(p), cy = r.y + r.h / 2, cx = r.x + r.w / 2; return cy > y0 && cy < y && cx > a.pos.x + 42 && cx < a.pos.x + a.w; }); });
    assert.ok(enSu, 'algún paso no quedó en su carril');
    const vz = await fr.evaluate(() => ({ der: document.body.classList.contains('der-cerrada'), z: S.zoom }));
    assert.ok(vz.der && vz.z >= .5, 'la plantilla abre con el panel abierto o muy chica: ' + JSON.stringify(vz));
    await page.screenshot({ path: path.join(os.tmpdir(), 'plantillas_carriles.png') });
    pasa('«Por responsable»: carriles Tadeo, Lucas, CRM y Tienda con un paso adentro de cada uno; abre con el panel plegado y al ' + Math.round(vz.z * 100) + ' %');

    // 5 · Mapa.
    f = await crear(page, fr, 'mapa', 'Un mapa');
    assert.strictEqual(f.tipo, 'mapa'); assert.strictEqual(f.pasos.length, 4); assert.strictEqual(f.pasos[0].siguientes.length, 3);
    assert.ok(await fr.evaluate(() => /Cajas/.test(document.getElementById('tabs').textContent)), 'no abrió como mapa');
    pasa('«Mapa / estructura»: una caja arriba y tres que cuelgan, abierto como mapa');

    // 6 · Copia de otro flujo: mismas cajas y notas, sin los comentarios; el original no se toca.
    f = await crear(page, fr, 'copia', 'Copia del de siempre', 'prueba');
    assert.deepStrictEqual(f.pasos.map(p => p.titulo), ['Viaja al CRM', 'Suma la compra']);
    assert.strictEqual((f.anotaciones || []).length, 1);
    assert.ok(f.pasos.every(p => !p.comentarios), 'se copiaron los comentarios');
    assert.ok(await page.evaluate(() => window.__fl.prueba.pasos[1].comentarios.length === 1), 'se tocó el original');
    pasa('«Copia de otro flujo»: mismas cajas y notas, sin los comentarios, y el original intacto');

    // 7 · En blanco: como siempre (un paso, elegido para escribirle el nombre).
    f = await crear(page, fr, 'blanco', 'En blanco');
    assert.strictEqual(f.pasos.length, 1); assert.strictEqual(f.pasos[0].titulo, 'Primer paso');
    assert.ok(await fr.evaluate(() => S.sel === S.f.pasos[0].id), 'no quedó elegido el primer paso');
    assert.strictEqual(await page.evaluate(() => Object.keys(window.__fl).length), 7, 'no se guardaron los seis flujos nuevos');
    pasa('«En blanco» queda como siempre; los seis flujos nuevos se guardaron en la base');
    assert.deepStrictEqual(errs, []);
    console.log('plantillas: ' + ok + ' de 7 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'plantillas_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'plantillas_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
