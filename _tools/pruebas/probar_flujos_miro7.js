// Flujos: MIRO, tanda 7 (selección precisa con clic largo, distancias con Alt, auto layout, conectar con Ctrl+K).
// 6/12/2026.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_miro3.js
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
  // Si el punto quedó fuera de lo que se ve (o debajo de la barra de abajo), primero se corre la vista.
  const q = await fr.evaluate(([x, y]) => {
    const l = document.getElementById('lienzo'), c = document.getElementById('cuerpo'), L = l.getBoundingClientRect(), C = c.getBoundingClientRect();
    let r = document.getElementById('plano').getBoundingClientRect();
    const px = r.left + (x + S.off.x) * S.zoom, py = r.top + (y + S.off.y) * S.zoom;
    const arr = Math.max(L.top, C.top) + 40, aba = Math.min(L.bottom, C.bottom) - 120, izq = Math.max(L.left, C.left) + 40, der = Math.min(L.right, C.right) - 40;
    if (px < izq || px > der) l.scrollLeft += px - (izq + der) / 2;
    if (py < arr || py > aba) c.scrollTop += py - (arr + aba) / 2;
    r = document.getElementById('plano').getBoundingClientRect();
    return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom };
  }, [x, y]);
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
const sel1 = (fr, k) => fr.evaluate(k => setMulti([k]), k);
const centro = async (fr, sel) => { const ifr = await fr.page().locator('#flujosFrame').boundingBox(), r = await fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sel); return r && { x: r.x + ifr.x, y: r.y + ifr.y }; };

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await fr.evaluate(() => {
    S.f.pasos.push({ id: 'c3', titulo: 'Tercera', quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x: 560, y: 160 }, siguientes: [] });
    S.zoomAuto = false; S.zoom = .8; dibujar();
  });
  await T(500);

  // 1. Selección precisa (#65): rectángulo normal toca c1 y c2; con clic largo, solo la que queda cubierta.
  const c1 = await caja(fr, 'c1'), c2 = await caja(fr, 'c2');
  let a = await enPantalla(fr, c1.x - 30, c1.y - 30), z = await zoom(fr);
  let b = { x: a.x + (c1.w + 60) * z, y: a.y + (c2.y - c1.y + 60) * z };   // cubre c1 entera y c2 hasta la mitad
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up(); await T(400);
  const n1 = await elig(fr);
  await tecla(page, 'Escape'); await clicEn(page, fr, c1.x - 30, c1.y - 60);
  a = await enPantalla(fr, c1.x - 30, c1.y - 30); b = { x: a.x + (c1.w + 60) * z, y: a.y + (c2.y - c1.y + 60) * z };   // la vista pudo correrse
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await T(700); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up(); await T(400);
  const n2 = await elig(fr);
  assert(n1.join() === 'c:c1,c:c2' && n2.join() === 'c:c1', 'precisa: normal ' + n1 + ' / clic largo ' + n2);
  pasa('clic largo y arrastrar elige solo lo cubierto al 90 % (normal: ' + n1.length + ', precisa: ' + n2.length + ') (#65)');
  await tecla(page, 'Escape');

  // 2. Alt: distancias al pasar por encima (#91).
  await clicEn(page, fr, c1.x + 60, c1.y + 20);   // un clic de verdad: el foco queda en el lienzo (como Tadeo)
  const p3 = await enPantalla(fr, 600, 180);
  await page.mouse.move(p3.x, p3.y); await page.keyboard.down('Alt'); await page.mouse.move(p3.x + 2, p3.y + 2); await T(250);
  const ds = await fr.evaluate(() => [...document.querySelectorAll('#plano .distancia.alt span')].map(e => e.textContent));
  await page.keyboard.up('Alt'); await T(200);
  const ds2 = await fr.evaluate(() => document.querySelectorAll('#plano .distancia.alt').length);
  const c3 = await caja(fr, 'c3'), esperado = c3.x - (c1.x + c1.w);
  assert(ds.includes(esperado + ' px') && ds2 === 0, 'Alt: ' + JSON.stringify(ds) + ' esperado ' + esperado + ' · al soltar ' + ds2);
  pasa('con Alt, pasar por encima de otra forma muestra la distancia (' + ds.join(', ') + ') y al soltar se va (#91)');

  // 3. Auto layout (#104 #232): arrastrar el ícono a la derecha las pone en fila.
  await fr.evaluate(() => setMulti(['c:c1', 'c:c2', 'c:c3'])); await T(400);
  const ic = await centro(fr, '#plano .m-marco .m-auto');
  assert(ic, 'no está el ícono de auto layout');
  await page.mouse.move(ic.x, ic.y); await page.mouse.down(); await page.mouse.move(ic.x + 90, ic.y + 4, { steps: 10 }); await page.mouse.up(); await T(500);
  const f = await fr.evaluate(() => ['c1', 'c2', 'c3'].map(i => { const p = S.f.pasos.find(q => q.id === i), e = document.querySelector('#plano [data-caja="' + i + '"]'); return { x: p.pos.x, y: p.pos.y, w: e.offsetWidth }; }).sort((a, b) => a.x - b.x));
  const h1 = f[1].x - f[0].x - f[0].w, h2 = f[2].x - f[1].x - f[1].w;
  assert(f[0].y === f[1].y && f[1].y === f[2].y && h1 === h2 && h1 > 0, 'auto layout: ' + JSON.stringify(f));
  pasa('auto layout: arrastrar el ícono a la derecha las deja en fila, con el mismo espacio (' + h1 + ' px) (#104 #232)');
  await tecla(page, 'Control+z'); await tecla(page, 'Escape');

  // 4. Conectar con el teclado (#115).
  await sel1(fr, 'c:c2'); await T(300);
  await tecla(page, 'Control+k');
  const ay = await fr.evaluate(() => !!document.getElementById('kAyuda'));
  await tecla(page, 'Control+ArrowRight');
  const dest = (await elig(fr))[0];
  await tecla(page, 'Control+k'); await T(300);
  const sig = await fr.evaluate(d => (S.f.pasos.find(p => p.id === 'c2').siguientes || []).map(s => s.a), dest);
  assert(ay && dest && dest !== 'c:c2' && sig.includes(dest.slice(2)) && !(await fr.evaluate(() => !!document.getElementById('kAyuda'))), 'Ctrl+K: ' + JSON.stringify({ ay, dest, sig }));
  pasa('Ctrl+K, Ctrl+flecha hasta la otra, Ctrl+K: quedan conectadas (c2 → ' + dest + ') (#115)');

  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 4 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
