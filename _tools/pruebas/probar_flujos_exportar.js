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




// Lee el PDF como lo leería un visor: cada objeto donde dice la tabla xref, las hojas, la imagen y los textos.
function leerPdf(buf) {
  const t = buf.toString('latin1');
  assert.ok(t.startsWith('%PDF-1.4') && t.trimEnd().endsWith('%%EOF'), 'no parece un PDF');
  const sx = +t.match(/startxref\n(\d+)/)[1]; assert.ok(t.slice(sx).startsWith('xref'), 'startxref no apunta a la tabla');
  const n = +t.slice(sx).match(/xref\n0 (\d+)/)[1], filas = t.slice(sx).split('\n').slice(3, 3 + n - 1).map(l => +l.slice(0, 10));
  filas.forEach((o, i) => assert.ok(t.slice(o).startsWith((i + 1) + ' 0 obj'), 'la tabla xref apunta mal al objeto ' + (i + 1)));
  const mb = t.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/), w = +t.match(/\/Width (\d+)/)[1], h = +t.match(/\/Height (\d+)/)[1], len = +t.match(/\/DCTDecode \/Length (\d+)/)[1];
  const ini = t.indexOf('stream\n', t.indexOf('/DCTDecode')) + 7, jpg = buf.subarray(ini, ini + len);
  assert.ok(jpg[0] === 0xFF && jpg[1] === 0xD8 && jpg[len - 2] === 0xFF && jpg[len - 1] === 0xD9, 'la imagen no es un JPEG entero');
  assert.strictEqual(t.slice(ini + len, ini + len + 10), '\nendstream', 'el largo de la imagen está mal');
  // los textos: «/F1 9.00 Tf … (texto) Tj»
  const textos = [...t.matchAll(/\/F(\d) ([\d.]+) Tf [^\n]*?\(((?:\\.|[^\\)])*)\) Tj/g)].map(m => ({ neg: m[1] === '2', tam: +m[2], s: m[3].replace(/\\([()\\])/g, '$1').replace(/\\(\d{3})/g, (_, o) => Buffer.from([parseInt(o, 8)]).toString('latin1')) }));
  return { pw: +mb[1], ph: +mb[2], w, h, jpg, hojas: +t.match(/\/Count (\d+)/)[1], textos };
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

    // 2 · Descargar PDF: válido, y el TEXTO va como texto (se busca y se copia), con letra de 3 mm o más. Este flujo es
    //     ancho (1.300 px): en una A4 la letra quedaría chica, así que va en UNA A3 acostada.
    await fr.locator('#btnExportar').click(); await T(200);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), fr.locator('#expMenu [data-exp="pdf"]').click()]);
    assert.strictEqual(dl.suggestedFilename(), 'Prueba de exportar.pdf');
    const buf = fs.readFileSync(await dl.path()), pdf = leerPdf(buf);
    assert.ok(Math.abs(pdf.pw - 1190.55) < .1 && Math.abs(pdf.ph - 841.89) < .1 && pdf.hojas === 1, 'no es una A3 acostada: ' + pdf.pw + '×' + pdf.ph + ' · ' + pdf.hojas + ' hojas');
    const ss = pdf.textos.map(x => x.s);
    ['Prueba de exportar', 'Toma el pedido', 'Arma la bolsa', 'Manda el aviso'].forEach(x => assert.ok(ss.some(y => y.includes(x)), 'el PDF no tiene el texto «' + x + '»: ' + JSON.stringify(ss)));
    const enCajas = pdf.textos.filter(x => /Toma el pedido|Arma la bolsa|Manda el aviso/.test(x.s)).map(x => x.tam);
    assert.ok(Math.min(...enCajas) >= 8.4, 'la letra de las cajas queda chica: ' + enCajas.join(', ') + ' pt');
    const dim = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, pdf.jpg.toString('base64'));
    assert.deepStrictEqual(dim, [pdf.w, pdf.h], 'la imagen no abre o no mide lo que dice el PDF');
    pasa('«Descargar PDF»: una A3 acostada, con el texto como texto («Toma el pedido»…) en ' + Math.min(...enCajas).toFixed(1) + ' pt');

    // 3 · un flujo MUY ancho va en varias hojas A3, cada una con su encabezado «Hoja N de M»; la letra no baja de 3 mm.
    const ancho = await fr.evaluate(async () => {
      const ps = S.f.pasos; ps[2].pos = { x: 5200, y: 120 }; ps.push({ id: 'c4', titulo: 'Cobra', quien: '', estado: 'ok', siguientes: [], pos: { x: 2600, y: 900 } }); dibujar(); await new Promise(r => setTimeout(r, 300));
      const H = await hojasDelFlujo(), b = await pdfDeHojas(H), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      return { b64: btoa(s), plan: { nom: H.plan.nom, hojas: H.hojas.length, s: H.plan.s } };
    });
    const pdf2 = leerPdf(Buffer.from(ancho.b64, 'base64'));
    assert.ok(pdf2.hojas >= 2 && ancho.plan.nom === 'A3', 'el flujo ancho no se partió en varias A3: ' + JSON.stringify(ancho.plan));
    assert.ok(pdf2.textos.some(x => /Hoja 1 de \d/.test(x.s)) && pdf2.textos.some(x => new RegExp('Hoja ' + pdf2.hojas + ' de ' + pdf2.hojas).test(x.s)), 'falta el «Hoja N de M»');
    const t2 = pdf2.textos.filter(x => /Toma el pedido|Arma la bolsa|Manda el aviso|Cobra/.test(x.s)).map(x => x.tam);
    assert.ok(t2.length >= 4 && Math.min(...t2) >= 8.4, 'en varias hojas la letra quedó chica: ' + t2.join(', '));
    fs.writeFileSync(path.join(os.tmpdir(), 'exportar_ancho.pdf'), Buffer.from(ancho.b64, 'base64'));
    pasa('Un flujo muy ancho va en ' + pdf2.hojas + ' hojas A3 con «Hoja N de M», letra ' + Math.min(...t2).toFixed(1) + ' pt');
    await fr.evaluate(() => { S.f.pasos.pop(); S.f.pasos[2].pos = { x: 1340, y: 120 }; dibujar(); }); await T(300);

    // 4 · Ctrl+P imprime las mismas hojas (A3 acostada, texto de verdad encima del dibujo); con algo elegido, igual entero.
    await fr.evaluate(() => { window.__impresos = []; window.__imprimir = w => { const d = w.document; window.__impresos.push({ img: d.querySelector('img').naturalWidth, page: d.querySelector('style').textContent, tit: d.title, textos: [...d.querySelectorAll('.d span')].map(x => x.textContent), html: d.documentElement.outerHTML }); }; });
    await vacio(page, fr); await tecla(page, 'Control+p'); await T(1200);
    let imp = await fr.evaluate(() => window.__impresos.map(x => ({ img: x.img, page: x.page.slice(0, 60), tit: x.tit, textos: x.textos })));
    assert.strictEqual(imp.length, 1, 'Ctrl+P no imprimió el flujo');
    assert.ok(/size:A3 landscape/.test(imp[0].page) && imp[0].img > 0 && imp[0].tit === 'Prueba de exportar', JSON.stringify(imp[0]).slice(0, 300));
    assert.ok(['Toma el pedido', 'Arma la bolsa', 'Manda el aviso'].every(x => imp[0].textos.some(t => t.includes(x))), 'la hoja impresa no lleva el texto: ' + imp[0].textos);
    // cómo se ve la hoja: se abre el mismo HTML en una página aparte (con la foto como data:) y se saca una foto
    const vista = await fr.evaluate(async () => { const H = await hojasDelFlujo(), r = new FileReader(); const du = await new Promise(ok => { r.onload = () => ok(r.result); r.readAsDataURL(H.blob); }); return window.__impresos[0].html.replace(/blob:[^"']+/g, du); });
    const pv = await ctx.newPage(); await pv.setViewportSize({ width: 1600, height: 1140 }); await pv.setContent(vista); await T(500);
    await pv.screenshot({ path: path.join(os.tmpdir(), 'exportar_hoja.png') }); await pv.close();
    const ancho1 = await fr.evaluate(() => S.ultimaImpresion.ancho);
    await fr.evaluate(() => seleccionar('c1')); await T(200);
    await fr.evaluate(() => imprimirFlujo()); await T(800);
    assert.strictEqual(await fr.evaluate(() => S.ultimaImpresion.ancho), ancho1, 'con una caja elegida imprimió solo esa');
    await T(800); assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('iframe[title="Impresión del flujo"]').length), 0, 'quedó la hoja de impresión colgada');
    pasa('Ctrl+P imprime las mismas hojas (A3 acostada, con el texto como texto), también con algo elegido, y no deja nada colgado');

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
