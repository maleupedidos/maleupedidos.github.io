// Flujos: MIRO, tanda 8 (etiquetas que se corren por la línea, varias etiquetas, anclaje al borde, saltos, copiar como imagen).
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
async function arrastrar(page, a, b, steps) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: steps || 12 }); await page.mouse.up(); await T(450); }

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await fr.evaluate(() => {
    S.f.pasos[0].siguientes[0].si = 'Sí';
    S.f.anotaciones.push({ id: 'F1', tipo: 'flecha', de: { x: 560, y: 420 }, a: { x: 760, y: 420 }, texto: 'hola' });
    S.f.anotaciones.push({ id: 'F2', tipo: 'flecha', de: { x: 700, y: 640 }, a: { x: 780, y: 640 } });
    S.f.anotaciones.push({ id: 'F3', tipo: 'flecha', de: { x: 660, y: 340 }, a: { x: 660, y: 500 } });
    S.zoomAuto = false; S.zoom = .8; dibujar();
  });
  await T(500);

  // 1. La etiqueta de una flecha del proceso se corre a lo largo (#134) y el doble clic la sigue editando.
  const e0 = await centro(fr, '#plano .etq[data-etq-de="c1:0"]'), z = await zoom(fr);
  await arrastrar(page, e0, { x: e0.x + 40, y: e0.y - 30 * z });
  const siT = await fr.evaluate(() => S.f.pasos[0].siguientes[0].siT);
  const e1 = await centro(fr, '#plano .etq[data-etq-de="c1:0"]');
  assert(siT != null && siT < .6 && Math.abs(e1.x - e0.x) < 3 && e1.y < e0.y - 15, 'etiqueta del proceso: ' + JSON.stringify({ siT, e0, e1 }));
  await page.mouse.dblclick(e1.x, e1.y); await T(400);
  assert(await fr.evaluate(() => !!document.querySelector('#plano .etq-edit')), 'el doble clic ya no edita la etiqueta');
  await page.keyboard.press('Escape'); await T(200); await tecla(page, 'Escape');
  pasa('la etiqueta de la flecha del proceso se arrastra por la línea (t=' + siT + ') y el doble clic la sigue escribiendo (#134)');

  // 2. Flecha libre: la etiqueta se corre; «+ Otro texto»; tamaño, color y que siga la línea (#135 #136).
  const l0 = await centro(fr, '#plano [data-anot-etq="F1"]');
  await arrastrar(page, l0, { x: l0.x + 60, y: l0.y + 20 });
  const t1 = (await anot(fr, 'F1')).etqT;
  assert(t1 > .7, 'la etiqueta libre no se corrió: ' + t1);
  await sel1(fr, 'a:F1'); await T(300);
  await fr.locator('#selbar [data-bt="texto-menu"]').click(); await fr.locator('#selbar [data-bt="etq-sumar"]').click(); await T(400);
  await fr.evaluate(() => { const i = document.querySelector('#plano .etq-edit'); i.value = ''; }); await page.keyboard.type('otro'); await page.keyboard.press('Enter'); await T(400);
  await sel1(fr, 'a:F1'); await T(300);
  for (const b of ['etq-mas', 'etq-color', 'etq-giro']) { await fr.locator('#selbar [data-bt="texto-menu"]').click(); await fr.locator('#selbar [data-bt="' + b + '"]').click(); await T(300); }
  const F1 = await anot(fr, 'F1'), n = await fr.locator('#plano [data-anot-etq="F1"]').count();
  assert(F1.etqs && F1.etqs[0].texto === 'otro' && n === 2 && F1.etqTam === 14.5 && F1.etqColor === 'gris' && F1.etqGira === true, 'etiquetas: ' + JSON.stringify({ F1, n }));
  pasa('flecha libre: la etiqueta se corre, admite otra («+ Otro texto»), y desde la barrita cambian tamaño, color y si sigue la línea (#135 #136)');
  await tecla(page, 'Escape');

  // 3. Anclaje al borde (#118): la punta soltada en el borde de c2 queda clavada ahí.
  await fr.evaluate(() => anotSeleccionar('F2')); await T(300);
  const c2 = await caja(fr, 'c2'), pt = await centro(fr, '#plano .a-punto[data-punto="a"]');
  const dst2 = await fr.evaluate(() => { const q = document.querySelector('#plano [data-caja="c2"]').getBoundingClientRect(); return { x: q.left + 2 * S.zoom, y: q.top + q.height * .3 }; }).then(async q => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; });
  await arrastrar(page, pt, dst2, 14);
  const F2 = await anot(fr, 'F2');
  assert(F2.a && F2.a.id === 'c2' && F2.a.ax === 0 && Math.abs(F2.a.ay - .3) < .08, 'anclaje: ' + JSON.stringify(F2.a));
  await fr.evaluate(() => { const p = S.f.pasos.find(q => q.id === 'c2'); p.pos = { x: p.pos.x + 100, y: p.pos.y }; dibujar(); }); await T(400);
  const fin = await fr.evaluate(() => S.aflPts.F2[1]), c2b = await caja(fr, 'c2');
  assert(Math.abs(fin.x - c2b.x) < 2 && Math.abs(fin.y - (c2b.y + c2b.h * F2.a.ay)) < 2, 'el ancla no siguió el borde: ' + JSON.stringify({ fin, c2b }));
  pasa('la punta soltada en el borde queda clavada en ese punto y lo sigue al mover la caja (#118)');
  await tecla(page, 'Escape');

  // 4. Saltos (#128): F3 cruza a F1; con «Saltos» hace el puentecito.
  await sel1(fr, 'a:F3'); await T(300);
  await fr.locator('#selbar [data-bt="saltos"]').click(); await T(400);
  const dd = await fr.evaluate(() => document.querySelector('#aflechas g[data-anot="F3"] .fl').getAttribute('d'));
  assert((await anot(fr, 'F3')).saltos === true && / A6,6 /.test(dd), 'saltos: ' + dd);
  pasa('«Saltos» hace un puentecito donde la flecha cruza otra línea (#128)');
  await tecla(page, 'Escape');

  // 5. Copiar como imagen (#53): Ctrl+Shift+C arma un PNG de lo elegido y lo manda al portapapeles.
  await fr.evaluate(() => {
    window.ClipboardItem = window.ClipboardItem || class { constructor(o) { this.o = o; } };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async it => { window.__clip = it; }, writeText: async () => {} } });
  });
  await clicEn(page, fr, c2b.x + 60, c2b.y + 20); await tecla(page, 'Control+Shift+c'); await T(1500);
  const img = await fr.evaluate(async () => {
    const b = S.ultimaImagen; if (!b) return null;
    const bm = await createImageBitmap(b), cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; const g = cv.getContext('2d'); g.drawImage(bm, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data; let oscuros = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) oscuros++;
    return { tipo: b.type, w: bm.width, h: bm.height, oscuros, clip: !!window.__clip };
  });
  assert(img && img.tipo === 'image/png' && img.w > 300 && img.oscuros > 200 && img.clip, 'imagen: ' + JSON.stringify(img));
  pasa('Ctrl+Shift+C copia lo elegido como imagen PNG (' + img.w + '×' + img.h + ', ' + img.oscuros + ' px dibujados) (#53)');

  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 5 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
