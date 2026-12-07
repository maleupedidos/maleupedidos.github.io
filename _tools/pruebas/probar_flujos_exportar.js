// Flujos: EXPORTAR A PDF E IMPRIMIR (7/12/2026, tanda B 3, como el «Exportar» de Miro y Lucidchart). El botón de la
// cabecera abre el menú; el PDF que se baja es válido (se lee byte por byte: hoja A4 acostada, una imagen JPEG con el
// encabezado); Ctrl+P imprime el flujo entero ajustado a la hoja y no la pantalla; el menú del lienzo también exporta.
// Base simulada en memoria (nunca los datos de Tadeo); mouse y teclas reales.
//   node _tools/pruebas/probar_flujos_exportar.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de exportar', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Toma el pedido', 260, 120, ['c2']), paso('c2', 'Arma la bolsa', 800, 120, ['c3']), paso('c3', 'Manda el aviso', 1340, 120)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(Object.assign({ acceptDownloads: true }, opc)), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:2}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return window.__versiones||[];'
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
const tecla = async (page, k) => { await page.keyboard.press(k); await T(250); };
const cuenta = fr => fr.evaluate(() => S.f.pasos.length);
// Un clic en un lugar vacío del dibujo: suelta lo elegido y deja el foco en el lienzo (donde andan las letras).
async function vacio(page, fr) {
  const ifr = await page.locator('#flujosFrame').boundingBox();
  const q = await fr.evaluate(() => {
    const l = document.getElementById('lienzo').getBoundingClientRect(), c = document.getElementById('cuerpo').getBoundingClientRect();
    const x0 = Math.max(l.left, c.left), y0 = Math.max(l.top, c.top), x1 = Math.min(l.right, c.right), y1 = Math.min(l.bottom, c.bottom);
    for (let y = y1 - 140; y > y0 + 20; y -= 23) for (let x = x0 + 30; x < x1 - 30; x += 29) {
      const e = document.elementFromPoint(x, y);
      if (e && (e.id === 'plano' || e.id === 'lienzo' || e.closest('#plano') && !e.closest('[data-caja],[data-anot],.fl,path,svg g,button,.flota,#selbar'))) return { x, y };
    }
    return null;
  });
  assert.ok(q, 'no encontré un lugar vacío');
  await page.mouse.click(q.x + ifr.x, q.y + ifr.y); await T(300);
  vacio.ult = { x: q.x + ifr.x, y: q.y + ifr.y };
  if (await fr.evaluate(() => elegidas().length)) { await tecla(page, 'Escape'); }
  await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) a.blur(); });
}


const ifrXY = async (page, q) => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; };
const centroDe = async (page, fr, sel) => ifrXY(page, await fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel));
const anotsDe = fr => fr.evaluate(() => JSON.parse(JSON.stringify(anots())));




// Lee el PDF como lo leería un visor: cada objeto donde dice la tabla xref, y la imagen adentro.
function leerPdf(buf) {
  const t = buf.toString('latin1');
  assert.ok(t.startsWith('%PDF-1.4') && t.trimEnd().endsWith('%%EOF'), 'no parece un PDF');
  const sx = +t.match(/startxref\n(\d+)/)[1]; assert.ok(t.slice(sx).startsWith('xref'), 'startxref no apunta a la tabla');
  const filas = t.slice(sx).split('\n').slice(3, 8).map(l => +l.slice(0, 10));
  filas.forEach((o, i) => assert.ok(t.slice(o).startsWith((i + 1) + ' 0 obj'), 'la tabla xref apunta mal al objeto ' + (i + 1)));
  const mb = t.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/), w = +t.match(/\/Width (\d+)/)[1], h = +t.match(/\/Height (\d+)/)[1], len = +t.match(/\/DCTDecode \/Length (\d+)/)[1];
  const ini = t.indexOf('stream\n', t.indexOf('/DCTDecode')) + 7, jpg = buf.subarray(ini, ini + len);
  assert.ok(jpg[0] === 0xFF && jpg[1] === 0xD8 && jpg[len - 2] === 0xFF && jpg[len - 1] === 0xD9, 'la imagen no es un JPEG entero');
  assert.strictEqual(t.slice(ini + len, ini + len + 10), '\nendstream', 'el largo de la imagen está mal');
  return { pw: +mb[1], ph: +mb[2], w, h, jpg };
}

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1 · el botón de la cabecera abre el menú con las cuatro salidas.
    await fr.locator('#btnExportar').click(); await T(200);
    const items = await fr.evaluate(() => [...document.querySelectorAll('#expMenu [data-exp]')].map(b => b.dataset.exp));
    assert.deepStrictEqual(items, ['pdf', 'imprimir', 'png', 'copiar']);
    await page.screenshot({ path: path.join(os.tmpdir(), 'exportar_menu.png') });
    await tecla(page, 'Escape'); assert.ok(!(await fr.evaluate(() => !!document.getElementById('expMenu'))), 'Esc no cerró el menú');
    pasa('«Exportar» en la cabecera: PDF, imprimir, imagen y copiar; Esc lo cierra');

    // 2 · Descargar PDF: un PDF válido, A4 acostada (el flujo es ancho), con la imagen entera adentro.
    await fr.locator('#btnExportar').click(); await T(200);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), fr.locator('#expMenu [data-exp="pdf"]').click()]);
    assert.strictEqual(dl.suggestedFilename(), 'Prueba de exportar.pdf');
    const buf = fs.readFileSync(await dl.path()), pdf = leerPdf(buf);
    assert.ok(Math.abs(pdf.pw - 841.89) < .1 && Math.abs(pdf.ph - 595.28) < .1, 'no es A4 acostada: ' + pdf.pw + '×' + pdf.ph);
    const jp = path.join(os.tmpdir(), 'exportar_hoja.jpg'); fs.writeFileSync(jp, pdf.jpg);
    const dim = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, pdf.jpg.toString('base64'));
    assert.deepStrictEqual(dim, [pdf.w, pdf.h], 'la imagen no abre o no mide lo que dice el PDF');
    pasa('«Descargar PDF» baja «Prueba de exportar.pdf»: válido, A4 acostada, imagen ' + pdf.w + '×' + pdf.h);

    // 3 · la hoja tiene encabezado (nombre, estado, fecha, leyenda) arriba del dibujo, y las tres cajas.
    const hoja = await fr.evaluate(async () => { const cv = await hojaDelFlujo(), g = cv.getContext('2d'), cab = Math.round(Math.max(96, Math.min(180, cv.width * .055)));
      const d = g.getImageData(0, 0, cv.width, cab).data; let tinta = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && d[i + 1] < 120) tinta++;
      const e = g.getImageData(0, cab, cv.width, cv.height - cab).data; let amar = 0; for (let i = 0; i < e.length; i += 4) if (e[i] > 230 && e[i + 1] > 200 && e[i + 2] < 210 && e[i + 2] > 120) amar++;
      return { tinta, amar, w: cv.width, h: cv.height }; });
    assert.ok(hoja.tinta > 300, 'el encabezado está vacío'); assert.ok(hoja.amar > 3000, 'no se ven las cajas en la hoja');
    pasa('La hoja lleva encabezado escrito y el dibujo con sus cajas');

    // 4 · Ctrl+P en el diagrama imprime el flujo (no la pantalla), ajustado a una hoja acostada; con algo elegido, igual entero.
    await fr.evaluate(() => { window.__impresos = []; window.__imprimir = w => window.__impresos.push({ img: w.document.querySelector('img').naturalWidth, page: w.document.querySelector('style').textContent, tit: w.document.title }); });
    await vacio(page, fr); await tecla(page, 'Control+p'); await T(800);
    let imp = await fr.evaluate(() => window.__impresos);
    assert.strictEqual(imp.length, 1, 'Ctrl+P no imprimió el flujo');
    assert.ok(/size:A4 landscape/.test(imp[0].page) && imp[0].img > 0 && imp[0].tit === 'Prueba de exportar', JSON.stringify(imp[0]));
    const ancho1 = await fr.evaluate(() => S.ultimaImpresion.ancho);
    await fr.evaluate(() => seleccionar('c1')); await T(200);
    await fr.evaluate(() => imprimirFlujo()); await T(500);
    assert.strictEqual(await fr.evaluate(() => S.ultimaImpresion.ancho), ancho1, 'con una caja elegida imprimió solo esa');
    await T(800); assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('iframe[title="Impresión del flujo"]').length), 0, 'quedó la hoja de impresión colgada');
    pasa('Ctrl+P imprime el flujo entero en A4 acostada (también con algo elegido) y no deja nada colgado');

    // 5 · el menú del lienzo vacío también baja el PDF; «Descargar imagen» baja un PNG.
    await vacio(page, fr);
    await page.mouse.click(vacio.ult.x, vacio.ult.y, { button: 'right' }); await T(250);
    assert.ok(await fr.evaluate(() => !!document.querySelector('#ctxMenu [data-cm="pdf"]') && !!document.querySelector('#ctxMenu [data-cm="imprimir"]')), 'el menú del lienzo no tiene PDF e imprimir');
    const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), fr.locator('#ctxMenu [data-cm="pdf"]').click()]);
    leerPdf(fs.readFileSync(await dl2.path()));
    await fr.locator('#btnExportar').click(); await T(200);
    const [dl3] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), fr.locator('#expMenu [data-exp="png"]').click()]);
    const png = fs.readFileSync(await dl3.path());
    assert.ok(dl3.suggestedFilename() === 'Prueba de exportar.png' && png.subarray(1, 4).toString() === 'PNG', 'no bajó un PNG');
    pasa('Clic derecho en el lienzo › «Descargar el flujo en PDF» anda; «Descargar imagen» baja el PNG');
    assert.deepStrictEqual(errs, []);
    console.log('exportar: ' + ok + ' de 5 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'exportar_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'exportar_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
