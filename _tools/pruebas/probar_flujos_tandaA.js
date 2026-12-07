// Flujos: la TANDA A del uso real (7/12/2026, el Organizador armó el flujo del CRM como Tadeo y anotó lo que molesta):
// el texto se guarda al tocar afuera (y con Esc), en modo Texto el clic no cae en el «+», doble clic en una flecha corta
// le escribe el texto, «Ajustar» encuadra alto y ancho, las teclas andan después de tocar un botón, el «‹» del panel
// abre, «Copiar como imagen» copia (menú y Alt+Shift+C), el historial dice qué cambió y junta, y el estado de varias.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaA.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de la tanda A', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Viaja al CRM', 260, 120, ['c2']), paso('c2', 'Suma la compra', 260, 250), paso('c3', 'Persona uno', 260, 520), paso('c4', 'Persona dos', 600, 520)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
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

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // P1-1 · un texto nuevo se guarda al tocar afuera; Esc también guarda.
    await vacio(page, fr); await tecla(page, 't');
    const hueco = await ifrXY(page, await fr.evaluate(() => { const r = document.querySelector('#plano [data-caja="c3"]').getBoundingClientRect(); return { x: r.left + 40, y: r.top - 90 }; }));
    await page.mouse.click(hueco.x, hueco.y); await T(400);
    await page.keyboard.type('ó'); await T(150);
    await vacio(page, fr); await T(300);
    let as = await anotsDe(fr);
    assert.ok(as.some(a => a.tipo === 'texto' && a.texto === 'ó'), 'tocar afuera no guardó el texto: ' + JSON.stringify(as.map(a => a.texto)));
    assert.ok(!(await fr.evaluate(() => !!document.querySelector('#plano .a-edit'))), 'el editor quedó abierto');
    const idO = as.find(a => a.texto === 'ó').id;
    await page.mouse.dblclick(...Object.values(await centroDe(page, fr, '#plano div[data-anot="' + idO + '"]'))); await T(300);
    await page.keyboard.press('End'); await page.keyboard.type(' bien'); await tecla(page, 'Escape');
    assert.strictEqual((await anotsDe(fr)).find(a => a.id === idO).texto, 'ó bien', 'Esc no guardó');
    pasa('Texto: tocar afuera lo guarda y cierra el editor; Esc también guarda (como Miro)');

    // P1-1 · la etiqueta de una flecha también: doble clic en la flecha, escribir y tocar afuera.
    await vacio(page, fr);
    const fl = await centroDe(page, fr, '#plano [data-flecha="c1:0"]');
    await page.mouse.dblclick(fl.x, fl.y); await T(400);
    assert.ok(await fr.evaluate(() => !!document.querySelector('#plano .etq-edit')), 'el doble clic en la flecha no abrió su texto');
    await page.keyboard.type('se crea'); await vacio(page, fr); await T(300);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').siguientes[0].si), 'se crea');
    pasa('Etiqueta de flecha: tocar afuera la guarda');

    // P1-3 · con la caja elegida (el «+ abajo» encima de la flecha corta), doble clic ahí = el texto de la flecha.
    await vacio(page, fr);
    await fr.evaluate(() => { S.f.pasos.find(p => p.id === 'c1').siguientes[0].si = ''; delete S.f.pasos.find(p => p.id === 'c1').siguientes[0].si; dibujar(); });
    await T(300);
    await fr.locator('#plano [data-caja="c1"]').click(); await T(400);
    await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) a.blur(); });
    const mas = await centroDe(page, fr, '#plano [data-caja-hija="c1"]');
    const n0 = await fr.evaluate(() => S.f.pasos.length);
    await page.mouse.dblclick(mas.x, mas.y); await T(700);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.length), n0, 'el doble clic sobre el «+» creó una caja');
    assert.ok(await fr.evaluate(() => !!document.querySelector('#plano .etq-edit')), 'no abrió el texto de la flecha');
    await page.keyboard.type('automático'); await tecla(page, 'Enter');
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').siguientes[0].si), 'automático');
    // y un clic simple en el «+» sigue creando la hija
    await fr.locator('#plano [data-caja="c1"]').click(); await T(300);
    const mas2 = await centroDe(page, fr, '#plano [data-caja-hija="c1"]');
    await page.mouse.click(mas2.x, mas2.y); await T(700);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.length), n0 + 1, 'un clic en el «+» ya no crea');
    await fr.evaluate(() => { const p = S.f.pasos[S.f.pasos.length - 1]; S.sel = p.id; }); await tecla(page, 'Escape');
    await fr.evaluate(() => { const nuevo = S.f.pasos.find(p => !['c1', 'c2', 'c3', 'c4'].includes(p.id)); S.multi = ['c:' + nuevo.id]; borrarMulti(); });
    await T(300);
    pasa('Doble clic sobre el «+» que tapa una flecha corta: escribe el texto de la flecha y no crea nada; un clic sigue creando');

    // P1-2 · con T elegido, un clic en el hueco donde está el «+» del costado pone un texto (no una caja).
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c3"]').hover(); await T(200);
    const lado = await centroDe(page, fr, '#plano [data-caja-par="c3"]');
    await vacio(page, fr); await tecla(page, 't');
    const n1 = await fr.evaluate(() => S.f.pasos.length), t1 = (await anotsDe(fr)).length;
    await page.mouse.click(lado.x, lado.y); await T(500);
    await page.keyboard.type('o'); await vacio(page, fr); await T(300);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.length), n1, 'en modo Texto el clic creó una caja');
    assert.strictEqual((await anotsDe(fr)).length, t1 + 1, 'no puso el texto');
    pasa('Con T elegido, un clic entre dos cajas pone el texto y no cae en el «+»');

    // P1-4 · «Ajustar» encuadra el flujo entero (alto y ancho); el menú del zoom se cierra.
    await fr.evaluate(() => { for (let i = 0; i < 12; i++) S.f.pasos.push({ id: 'v' + i, titulo: 'Paso largo ' + i, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x: 260, y: 800 + i * 200 }, siguientes: [] }); cambio(); });
    await T(800); await vacio(page, fr);
    await tecla(page, 'Alt+1'); await T(600);
    const entra = async () => fr.evaluate(() => {
      const l = document.getElementById('lienzo').getBoundingClientRect(), c = document.getElementById('cuerpo').getBoundingClientRect();
      const top = Math.max(l.top, c.top), bot = Math.min(l.bottom, c.bottom), izq = Math.max(l.left, c.left), der = Math.min(l.right, c.right);
      return [...document.querySelectorAll('#plano [data-caja]')].filter(e => { const r = e.getBoundingClientRect(); return r.top < top - 1 || r.bottom > bot + 1 || r.left < izq - 1 || r.right > der + 1; }).map(e => e.dataset.caja);
    });
    assert.deepStrictEqual(await entra(), [], 'Alt+1 dejó cajas afuera');
    await fr.evaluate(() => zoomA(1)); await T(300);
    await fr.locator('#zoomPct').click(); await T(200);
    await fr.locator('[data-zm="ajustar"]').click(); await T(500);
    assert.deepStrictEqual(await entra(), [], '«Ajustar» del menú dejó cajas afuera');
    assert.ok(!(await fr.evaluate(() => !!document.getElementById('zoomMenu'))), 'el menú del zoom no se cerró');
    const z = await fr.evaluate(() => S.zoom);
    const foto = path.join(os.tmpdir(), 'tandaA_ajustar.png'); await page.screenshot({ path: foto }); console.log('   foto: ' + foto);
    await fr.evaluate(() => { S.f.pasos = S.f.pasos.filter(p => !/^v\d/.test(p.id)); cambio(); }); await T(500);
    await fr.evaluate(() => zoomA(1)); await T(300);
    pasa('«Ajustar» (Alt+1 y el menú) mete el flujo vertical entero (' + Math.round(z * 100) + ' %), y el menú se cierra');

    // P1-6 · el «‹» del panel derecho abre el panel.
    await vacio(page, fr);
    await fr.locator('[data-plegar="der"]').click(); await T(300);
    assert.ok(await fr.evaluate(() => document.body.classList.contains('der-cerrada')), 'no se plegó');
    // P1-5 · con el botón con el foco, las teclas sueltas andan
    const g0 = await fr.evaluate(() => PREF.grilla); await tecla(page, 'g');
    assert.notStrictEqual(await fr.evaluate(() => PREF.grilla), g0, 'con el foco en un botón, G no anduvo'); await tecla(page, 'g');
    await fr.locator('[data-plegar="der"]').click(); await T(300);
    assert.ok(!(await fr.evaluate(() => document.body.classList.contains('der-cerrada'))), 'el «‹» no abrió el panel');
    pasa('El «‹» del panel derecho lo abre (antes abría y cerraba en el mismo clic)');

    // P1-5 · con el foco en un campo del panel, tocar el dibujo devuelve las teclas.
    await fr.locator('#plano [data-caja="c3"]').click(); await T(400);
    await fr.locator('#e_titulo').click(); await T(150);
    await vacio(page, fr);
    assert.ok(await fr.evaluate(() => !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')), 'el campo se quedó con el foco');
    await tecla(page, 'l');
    assert.ok(await fr.evaluate(() => !!S.nuevaFlecha), 'después de tocar el dibujo, L no anduvo');
    await tecla(page, 'Escape'); await fr.evaluate(() => { S.nuevaFlecha = null; pintarAyudaFlecha(); });
    pasa('Las teclas sueltas andan con un botón con el foco, y tocar el dibujo se las devuelve a un campo');

    // P1-7 · «Copiar como imagen»: desde el menú del clic derecho, con Alt+Shift+C, y sin nada elegido = todo.
    await vacio(page, fr);
    await fr.evaluate(() => { S.ultimaImagen = null; });
    await fr.evaluate(() => llevarAVista('c1')); await T(300);
    const c1 = await centroDe(page, fr, '#plano [data-caja="c1"]');
    await page.mouse.click(c1.x, c1.y, { button: 'right' }); await T(300);
    await fr.locator('#ctxMenu [data-cm="png"]').click(); await fr.waitForFunction(() => !!S.ultimaImagen, null, { timeout: 15000 }).catch(() => {});
    assert.ok(await fr.evaluate(() => !!S.ultimaImagen && S.ultimaImagen.size > 1000), 'el menú no armó la imagen');
    await vacio(page, fr); await fr.evaluate(() => { S.ultimaImagen = null; });
    await tecla(page, 'Alt+Shift+C'); await fr.waitForFunction(() => !!S.ultimaImagen, null, { timeout: 15000 }).catch(() => {});
    assert.ok(await fr.evaluate(() => !!S.ultimaImagen && S.ultimaImagen.size > 1000), 'Alt+Shift+C sin nada elegido no armó la imagen del flujo');
    await vacio(page, fr); await page.mouse.click(vacio.ult.x, vacio.ult.y, { button: 'right' }); await T(300);
    assert.ok(await fr.evaluate(() => !!document.querySelector('#ctxMenu [data-cm="png"]')), 'el menú del vacío no ofrece copiar el flujo');
    await tecla(page, 'Escape');
    pasa('«Copiar como imagen» anda desde el menú y con Alt+Shift+C; sin nada elegido copia el flujo entero');

    // P2-11 · el estado de varias de una vez.
    await vacio(page, fr);
    await fr.evaluate(() => setMulti(['c:c1', 'c:c2', 'c:c3', 'c:c4'])); await T(300);
    await fr.locator('[data-multi-estado="ok"]').click(); await T(400);
    assert.deepStrictEqual(await fr.evaluate(() => S.f.pasos.map(p => p.estado)), ['ok', 'ok', 'ok', 'ok']);
    pasa('Con 4 elegidas, un toque las pasa todas a «Coincide»');

    // P2-10 + P2-9 · «Guardado…» con el panel plegado abre el panel con el historial; el historial dice qué cambió y junta.
    const ahora = Date.now(), iso = m => new Date(ahora - m * 60000).toISOString();
    await fr.evaluate(v => { window.parent.__versiones = v; }, [
      { n: 4, cuando: iso(1), por: 'Tadeo', motivo: 'guardado', cajas: 5, notas: 0, cambios: { mas: [['x1', 'Pasa a la tienda']], menos: [], ren: [], est: [], mov: ['x1'], edit: [], flechas: ['c1'], notas_mas: [], notas_menos: [], notas_edit: [] } },
      { n: 3, cuando: iso(2), por: 'Tadeo', motivo: 'guardado', cajas: 4, notas: 0, cambios: { mas: [], menos: [], ren: [['c1', 'Viaja', 'Viaja al CRM']], est: [], mov: ['c1'], edit: [], flechas: [], notas_mas: [], notas_menos: [], notas_edit: [] } },
      { n: 2, cuando: iso(3), por: 'Tadeo', motivo: 'guardado', cajas: 4, notas: 0, cambios: { mas: [], menos: [], ren: [], est: [], mov: ['c1', 'c2'], edit: [], flechas: [], notas_mas: [], notas_menos: [], notas_edit: [] } },
      { n: 1, cuando: iso(30), por: 'Tadeo', motivo: 'guardado', cajas: 4, notas: 0, cambios: { primera: true } }]);
    await vacio(page, fr);
    await fr.locator('[data-plegar="der"]').click(); await T(300);
    await fr.locator('#guardado').click(); await T(900);
    assert.ok(!(await fr.evaluate(() => document.body.classList.contains('der-cerrada'))), '«Guardado…» no abrió el panel');
    const filas = await fr.evaluate(() => [...document.querySelectorAll('#historial .hist > .hist-v')].map(e => e.innerText.replace(/\s+/g, ' ')));
    assert.strictEqual(filas.length, 2, 'no juntó: ' + JSON.stringify(filas));
    assert.ok(/3 guardados/.test(filas[0]) && /agregó «Pasa a la tienda»/.test(filas[0]) && /renombró «Viaja al CRM»/.test(filas[0]) && /movió 2 cajas/.test(filas[0]), 'la fila no dice qué cambió: ' + filas[0]);
    assert.ok(/más vieja/.test(filas[1]), filas[1]);
    await fr.locator('[data-hist-ver]').first().click(); await T(300);
    assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('#historial .hist-det .hist-v').length), 3, 'no se abrieron los 3 guardados');
    const foto2 = path.join(os.tmpdir(), 'tandaA_historial.png'); await page.screenshot({ path: foto2 }); console.log('   foto: ' + foto2);
    pasa('«Guardado…» abre el panel; el historial junta 3 guardados del mismo rato y dice: agregó, renombró, movió 2 (cada caja una vez)');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
    console.log('\ntandaA: ' + ok + ' de 10 bien');
  } catch (e) {
    const f = path.join(os.tmpdir(), 'tandaA_falla.png'); await page.screenshot({ path: f }).catch(() => {});
    console.log('FALLA: ' + e.message + '\n   foto: ' + f); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); }
})();
