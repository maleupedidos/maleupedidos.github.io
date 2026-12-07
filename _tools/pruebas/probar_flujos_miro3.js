// Flujos: MIRO, tanda 3 (conectores desde el «+», L y T, Shift/Ctrl al dibujar, escribir sobre lo elegido, Ctrl+Backspace,
// doble clic en la flecha, V/H, G, F1, menú del %, zoom 2000 %, medidas al estirar, Ctrl+C con texto). 6/12/2026.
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
const paso_ = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.pasos.find(q => q.id === i) || null)), id);
const enIframe = async (fr, sel) => { const ifr = await fr.page().locator('#flujosFrame').boundingBox(); const r = await fr.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); return { x: r.x + ifr.x, y: r.y + ifr.y }; };
const verMas = (fr, id, cual) => fr.evaluate(([i, c]) => { document.querySelector('#plano [data-caja="' + i + '"]').classList.add('sel'); }, [id, cual]);

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://flujos.test' });
  // Una caja suelta debajo de c2 (no la apunta nadie) y zoom 1.
  await fr.evaluate(() => { const p = JSON.parse(JSON.stringify(S.f.pasos[1])); p.id = 'c3'; p.titulo = 'Caja suelta'; p.pos = { x: 260, y: 520 }; p.siguientes = []; S.f.pasos.push(p); S.zoomAuto = false; S.zoom = 1; dibujar(); });
  await T(500);
  const c1 = await caja(fr, 'c1');
  await clicEn(page, fr, c1.x + 60, c1.y + 20); await tecla(page, 'Escape');

  // 1. (7/12/2026, tanda E, N4-P1-1 — cambió la regla) El «+» de abajo de c2 crea SIEMPRE una caja nueva: no propone
  //    la flecha a la caja suelta de abajo ni la engancha. Conectar es arrastrar el «+» (caso 2). Antes (#109-#111) el clic
  //    conectaba con c3, y Tadeo terminaba con flechas que no quería. Se deshace para que el resto siga igual.
  await clicEn(page, fr, 280, 340);
  let b = await enIframe(fr, '#plano [data-caja-hija="c2"]');
  await page.mouse.move(b.x, b.y); await T(300);
  const prop = await fr.evaluate(() => ({ destino: !!document.querySelector('#plano [data-caja="c3"].destino') }));
  assert(!prop.destino, 'el «+» de abajo todavía propone engancharse con la caja de abajo: ' + JSON.stringify(prop));
  let n0 = await cuenta(fr);
  await page.mouse.click(b.x, b.y); await T(500);
  await tecla(page, 'Escape');
  let c2 = await paso_(fr, 'c2'), n1 = await cuenta(fr);
  assert(!c2.siguientes.some(s => s.a === 'c3') && n1.c === n0.c + 1, 'el clic no creó una caja nueva: ' + JSON.stringify({ sig: c2.siguientes, n0, n1 }));
  await fr.evaluate(() => { deshacer(); soltarTodo(); }); await T(400);
  pasa('el «+» de abajo crea una caja nueva aunque haya una suelta debajo (no la engancha)');

  // 2. Arrastrar el «+» del costado de c1 hasta c3 los conecta.
  await tecla(page, 'Escape'); await fr.evaluate(() => { S.zoomAuto = false; S.zoom = .6; aplicarZoom(); }); await T(200);
  await fr.evaluate(() => { const l = document.getElementById('lienzo'), c = document.getElementById('cuerpo'), r = document.getElementById('plano').getBoundingClientRect(), L = l.getBoundingClientRect(); l.scrollLeft += r.left + (480 + S.off.x) * S.zoom - (L.left + L.width / 2); c.scrollTop += r.top + (420 + S.off.y) * S.zoom - (L.top + 380); }); await T(200);
  await clicEn(page, fr, c1.x + 60, c1.y + 20);
  const d3 = await enPantalla(fr, 370, 550);
  b = await enIframe(fr, '#plano [data-caja-par="c1"]');
  await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(d3.x, d3.y, { steps: 14 }); await T(150);
  const enMedio = await fr.evaluate(() => ({ destino: !!document.querySelector('#plano [data-caja="c3"].destino'), linea: !!document.querySelector('#plano .fl-previa') }));
  await page.mouse.up(); await T(500);
  let p1 = await paso_(fr, 'c1'); n1 = await cuenta(fr);
  assert(enMedio.destino && enMedio.linea && p1.siguientes.some(s => s.a === 'c3') && n1.c === n0.c, 'arrastrar el «+» no conectó: ' + JSON.stringify({ enMedio, sig: p1.siguientes, n1 }));
  // Soltado en el vacío (v1531, como Miro): abre el menú de creación rápida; elegir «Paso» la crea ahí, conectada.
  await tecla(page, 'Escape'); await clicEn(page, fr, 300, 540);
  const vac = await enPantalla(fr, 760, 820);
  b = await enIframe(fr, '#plano [data-caja-hija="c3"]');
  await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(vac.x, vac.y, { steps: 14 }); await page.mouse.up(); await T(400);
  const bm = await enIframe(fr, '#menuRapido [data-rapida="paso"]'); await page.mouse.click(bm.x, bm.y); await T(700);
  const c3 = await paso_(fr, 'c3'), n2 = await cuenta(fr), nueva = c3.siguientes.length ? await paso_(fr, c3.siguientes[0].a) : null;
  assert(n2.c === n0.c + 1 && nueva && Math.abs(nueva.pos.x + 110 - 760) < 30 && Math.abs(nueva.pos.y - 790) < 40, 'soltar en el vacío no creó la caja conectada ahí: ' + JSON.stringify({ n2, nueva: nueva && nueva.pos }));
  pasa('arrastrar el «+» hasta otra caja la conecta; soltado en el vacío y elegido «Paso» en el menú rápido, crea una conectada ahí (#108 #111)');
  await fr.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await tecla(page, 'Escape');

  // 3. L dibuja una flecha; Shift la deja horizontal; Ctrl la deja suelta sobre una caja.
  await fr.evaluate(() => { S.sel = null; S.anot = null; renderEditor(); }); await T(200);
  await tecla(page, 'l');
  assert(await fr.evaluate(() => !!S.nuevaFlecha), 'L no empezó la flecha');
  await clicEn(page, fr, 620, 100);
  const q2 = await enPantalla(fr, 820, 135); await page.keyboard.down('Shift'); await page.mouse.click(q2.x, q2.y); await page.keyboard.up('Shift'); await T(400);
  let fa = await fr.evaluate(() => JSON.parse(JSON.stringify(S.f.anotaciones.filter(a => a.tipo === 'flecha').pop() || null)));
  assert(fa && fa.de.y === fa.a.y && fa.a.x > fa.de.x, 'Shift no dejó la flecha horizontal: ' + JSON.stringify(fa));
  await tecla(page, 'Escape'); await tecla(page, 'l');
  await clicEn(page, fr, 620, 700);
  const sobre = await enPantalla(fr, c1.x + 100, c1.y + 30); await page.keyboard.down('Control'); await page.mouse.click(sobre.x, sobre.y); await page.keyboard.up('Control'); await T(400);
  fa = await fr.evaluate(() => JSON.parse(JSON.stringify(S.f.anotaciones.filter(a => a.tipo === 'flecha').pop())));
  assert(fa.a.id == null && fa.a.x != null, 'Ctrl no dejó la punta suelta: ' + JSON.stringify(fa.a));
  pasa('L dibuja una flecha; Shift la deja derecha y Ctrl no la engancha (#7 #107 #113 #114)');
  await tecla(page, 'Escape');

  // 4. T pone un texto donde hacés clic y se escribe ahí.
  await tecla(page, 't'); await clicEn(page, fr, 640, 880);
  await page.keyboard.type('Hola Miro'); await page.keyboard.press('Control+Enter'); await T(400);
  const tx = await fr.evaluate(() => JSON.parse(JSON.stringify(S.f.anotaciones.filter(a => a.tipo === 'texto').pop() || null)));
  assert(tx && tx.texto === 'Hola Miro' && Math.abs(tx.pos.x - 640) <= 20, 'T no puso el texto: ' + JSON.stringify(tx));
  pasa('T y un clic ponen un texto ahí y se escribe de una (#2 #152)');

  // 5. Con algo elegido, escribir mete el texto; Ctrl+Backspace lo limpia.
  await tecla(page, 'Escape'); await clicEn(page, fr, 300, 540);
  await page.keyboard.type('Cobrar'); await T(300);
  let t3 = await fr.evaluate(() => S.f.pasos.find(q => q.id === 'c3').titulo);
  assert(t3 === 'Cobrar', 'escribir con la caja elegida no puso el nombre: ' + t3);
  await fr.evaluate(() => document.activeElement.blur()); await tecla(page, 'Escape');
  await clicEn(page, fr, 770, 600);   // la caja de anotación K
  await page.keyboard.type('Zona nueva'); await page.keyboard.press('Enter'); await T(400);
  let k = await anot(fr, 'K');
  assert(k.titulo === 'Zona nueva', 'escribir con la caja de anotación elegida: ' + k.titulo);
  await clicEn(page, fr, 770, 600); await tecla(page, 'Control+Backspace');
  k = await anot(fr, 'K');
  assert(k.titulo === '', 'Ctrl+Backspace no limpió: ' + k.titulo);
  pasa('elegir y escribir mete el texto (caja y anotación); Ctrl+Backspace lo limpia (#148 #154 #37 #198)');
  await tecla(page, 'Escape');

  // 6. Doble clic en una flecha entre pasos: se escribe su etiqueta.
  const pf = await enIframe(fr, '#plano g[data-flecha="c1:0"] path.fl');
  await page.mouse.dblclick(pf.x, pf.y); await T(400);
  const etq = await fr.evaluate(() => !!document.querySelector('#plano .etq-edit'));
  assert(etq, 'el doble clic en la flecha no abrió su etiqueta');
  await page.keyboard.type('Sí'); await page.keyboard.press('Enter'); await T(300);
  const si = await fr.evaluate(() => (S.f.pasos[0].siguientes.find(s => s.si) || {}).si);   // c1 tiene dos flechas que comparten el tronco: vale cualquiera
  assert(si === 'Sí', 'la etiqueta no se guardó: ' + si);
  pasa('doble clic en la flecha entre pasos escribe su etiqueta (#133)');
  await tecla(page, 'Escape');

  // 7. H: arrastrar mueve la vista, no la caja; V vuelve. G apaga y prende la grilla. F1 abre los atajos.
  await tecla(page, 'h');
  const v0 = await vista(fr), pc1 = (await paso_(fr, 'c1')).pos;
  await arrastrarPlano(page, fr, { x: c1.x + 60, y: c1.y + 30 }, { x: -120, y: -80 });
  const v1 = await vista(fr), pc1b = (await paso_(fr, 'c1')).pos, mano = await fr.evaluate(() => document.body.classList.contains('modo-mano'));
  assert(mano && pc1b.x === pc1.x && pc1b.y === pc1.y && (v1.sl !== v0.sl || v1.st !== v0.st), 'la mano no movió la vista: ' + JSON.stringify({ mano, pc1, pc1b, v0, v1 }));
  await tecla(page, 'v');
  assert(!(await fr.evaluate(() => document.body.classList.contains('modo-mano'))), 'V no volvió a elegir');
  await tecla(page, 'g'); const gr = await fr.evaluate(() => getComputedStyle(document.getElementById('lienzo')).backgroundImage);
  await tecla(page, 'g'); const gr2 = await fr.evaluate(() => getComputedStyle(document.getElementById('lienzo')).backgroundImage);
  assert(gr === 'none' && gr2 !== 'none', 'G no apagó/prendió la grilla: ' + gr + ' / ' + gr2.slice(0, 30));
  await tecla(page, 'F1'); const at = await fr.evaluate(() => document.querySelectorAll('#atajos tr').length);
  await tecla(page, 'Escape'); const at2 = await fr.evaluate(() => !!document.getElementById('atajos'));
  assert(at > 15 && !at2, 'F1: ' + at + ' ' + at2);
  pasa('H mueve la vista y V vuelve; G apaga la grilla; F1 muestra los atajos (#1 #43 #19)');

  // 8. Menú del %: 100 %, grilla de líneas, medidas al estirar. Zoom hasta 2000 %.
  await page.frameLocator('#flujosFrame').locator('#zoomPct').click(); await T(300);
  assert(await fr.evaluate(() => !!document.getElementById('zoomMenu')), 'el % no abrió el menú');
  await sacarFoto(page, 'flujos_miro3_menu.png');
  await page.frameLocator('#flujosFrame').locator('[data-zm="g:lineas"]').click(); await T(200);
  await page.frameLocator('#flujosFrame').locator('[data-zm="medidas"]').click(); await T(200);
  await page.frameLocator('#flujosFrame').locator('[data-zm="100"]').click(); await T(300);
  const pref = await fr.evaluate(() => ({ lin: document.body.classList.contains('grilla-lineas'), med: PREF.medidas, z: S.zoom, guardado: JSON.parse(localStorage.getItem('flujos_pref')) }));
  assert(pref.lin && pref.med && pref.z === 1 && pref.guardado.grilla === 'lineas', 'menú del %: ' + JSON.stringify(pref));
  await tecla(page, 'Escape');
  for (let i = 0; i < 20; i++) await page.keyboard.press('Control+='); await T(300);
  const zmax = await zoom(fr);
  assert(zmax > 19 && zmax <= 20, 'el zoom no llega a 2000 %: ' + zmax);
  await tecla(page, 'Control+0');
  pasa('el % abre el menú (ajustar, 100 %, grilla, imán, guías, medidas, ruedita) y el zoom llega a 2000 % (#211 #99 #97 #100 #92 #209)');

  // 9. Medidas al estirar: un rótulo con ancho × alto.
  await clicEn(page, fr, 770, 600);
  const kk = await anot(fr, 'K'), tir = await enPantalla(fr, kk.pos.x + kk.w, kk.pos.y + kk.h);
  await page.mouse.move(tir.x, tir.y); await page.mouse.down(); await page.mouse.move(tir.x + 60, tir.y + 40, { steps: 10 }); await T(100);
  const dim = await fr.evaluate(() => { const d = document.getElementById('dimEtq'); return d ? d.textContent : null; });
  await page.mouse.up(); await T(300);
  assert(dim && /^\d+ × \d+$/.test(dim), 'no salió el rótulo de medidas: ' + dim);
  pasa('al estirar sale el rótulo ancho × alto (' + dim + ') (#89)');

  // 10. Ctrl+C deja el texto en el portapapeles.
  // http://flujos.test no es un origen seguro y no tiene portapapeles: se pone uno que anota (en el ERP, https, está el de verdad).
  await fr.evaluate(() => { if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__clip = t; return Promise.resolve(); }, readText: () => Promise.resolve(window.__clip) } }); });
  await tecla(page, 'Escape'); await clicEn(page, fr, 280, 340); await tecla(page, 'Control+c');
  const clip = await fr.evaluate(() => navigator.clipboard.readText());
  assert(clip === '¿Quién es?', 'Ctrl+C no dejó el texto: ' + clip);
  pasa('Ctrl+C deja el texto de lo elegido en el portapapeles (#196)');

  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 10 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
