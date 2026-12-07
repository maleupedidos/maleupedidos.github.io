// Flujos: MIRO, tanda 10 (lo de prioridad baja): S · R · O, apagar las letras sueltas, Ctrl+F buscar y reemplazar,
// y una caja que pasa a ser texto suelto. 6/12/2026.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_miro9.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de la tanda 10', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [
    { id: 'L', tipo: 'llave', pos: { x: 540, y: 60 }, w: 24, h: 200, ang: 0, texto: 'Llave' },
    { id: 'T', tipo: 'texto', pos: { x: 600, y: 380 }, w: 160, texto: 'Otro pedido' }],
  pasos: [paso('c1', 'El pedido llega al CRM', 260, 120, ['c2']), paso('c2', '¿Quién es?', 260, 320)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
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
  if (await fr.evaluate(() => elegidas().length)) { await tecla(page, 'Escape'); }
  await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) a.blur(); });
}

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1. S abre las formas.
    await vacio(page, fr);
    // 0. Un clic en el vacío trae el teclado al dibujo (venía del ERP): G prende/apaga la grilla.
    const g0 = await fr.evaluate(() => PREF.grilla); await tecla(page, 'g');
    assert.notStrictEqual(await fr.evaluate(() => PREF.grilla), g0, 'el clic en el vacío no le pasó el teclado al dibujo');
    await tecla(page, 'g');
    pasa('Un clic en el vacío del dibujo le pasa el teclado (aunque viniera del ERP)');
    await tecla(page, 's');
    assert.ok(await fr.evaluate(() => !document.getElementById('paleta').classList.contains('oculto')), 'S no abrió las formas');
    await tecla(page, 'Escape');
    assert.ok(await fr.evaluate(() => document.getElementById('paleta').classList.contains('oculto')), 'Escape no cerró las formas');
    pasa('S abre las formas y Escape las cierra');

    // 2. R y O sin nada elegido.
    let n = await cuenta(fr);
    await tecla(page, 'r'); await T(300);
    assert.strictEqual(await cuenta(fr), n + 1, 'R no agregó una caja');
    const nueva = await fr.evaluate(() => ({ f: formaDe(S.f.pasos.find(p => p.id === S.sel)), foco: document.activeElement && document.activeElement.id }));
    assert.strictEqual(nueva.f, 'paso'); assert.strictEqual(nueva.foco, 'e_titulo', 'la caja nueva no quedó lista para escribir');
    await vacio(page, fr);
    n = await cuenta(fr);
    await tecla(page, 'o'); await T(300);
    assert.strictEqual(await cuenta(fr), n + 1, 'O no agregó un óvalo');
    assert.strictEqual(await fr.evaluate(() => formaDe(S.f.pasos[0])), 'inicio', 'el óvalo no es un Inicio / Fin');
    pasa('R pone un paso y O un Inicio / Fin (con el título listo para escribir)');

    // 3. R con la llave elegida sigue girando.
    await vacio(page, fr);
    n = await cuenta(fr);
    await fr.evaluate(() => anotSeleccionar('L'));
    await tecla(page, 'r');
    const L = await fr.evaluate(() => S.f.anotaciones.find(a => a.id === 'L').ang);
    assert.strictEqual(L, 90, 'R no giró la llave (ang=' + L + ')');
    assert.strictEqual(await cuenta(fr), n, 'R con la llave elegida agregó una caja');
    pasa('R con la llave elegida la gira 90° y no agrega nada');

    // 4. Apagar las letras sueltas desde la lista de atajos (F1).
    await vacio(page, fr);
    await tecla(page, 'F1');
    await fr.locator('#atajos [data-una-tecla]').click(); await T(200);
    assert.strictEqual(await fr.evaluate(() => PREF.unaTecla), false);
    assert.ok(/"unaTecla":false/.test(await fr.evaluate(() => localStorage.getItem('flujos_pref'))), 'no quedó guardado');
    await tecla(page, 'F1');
    assert.ok(!(await fr.evaluate(() => !!document.getElementById('atajos'))), 'F1 no cerró la lista');
    await vacio(page, fr);
    n = await cuenta(fr);
    await tecla(page, 'r'); await tecla(page, 'o'); await tecla(page, 's');
    assert.strictEqual(await cuenta(fr), n, 'con las letras apagadas, R/O igual agregaron');
    assert.ok(await fr.evaluate(() => document.getElementById('paleta').classList.contains('oculto')), 'con las letras apagadas, S igual abrió');
    await fr.evaluate(() => { PREF.unaTecla = true; guardarPref(); });
    pasa('Las letras sueltas se apagan desde F1, queda guardado, y R/O/S no hacen nada');

    // 5. Ctrl+F: buscar, ir y venir, reemplazar todo, y Ctrl+Z lo deshace.
    await vacio(page, fr);
    await tecla(page, 'Control+f');
    assert.ok(await fr.evaluate(() => document.activeElement && document.activeElement.dataset.bus === 'q'), 'Ctrl+F no abrió el buscador');
    await page.keyboard.type('pedido'); await T(300);
    const busN = () => fr.evaluate(() => document.getElementById('busN').textContent);
    assert.strictEqual(await busN(), '1 de 2');
    assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('#plano .hallada').length), 2, 'no marcó las dos');
    await tecla(page, 'Enter'); assert.strictEqual(await busN(), '2 de 2');
    await tecla(page, 'Enter'); assert.strictEqual(await busN(), '1 de 2');
    await tecla(page, 'Shift+Enter'); assert.strictEqual(await busN(), '2 de 2');
    await fr.locator('#buscarL [data-bus="por"]').fill('encargo');
    await fr.locator('#buscarL [data-bus="todo"]').click(); await T(700);
    let txt = await fr.evaluate(() => [S.f.pasos.find(p => p.id === 'c1').titulo, S.f.anotaciones.find(a => a.id === 'T').texto]);
    assert.deepStrictEqual(txt, ['El encargo llega al CRM', 'Otro encargo']);
    const foto = path.join(os.tmpdir(), 'miro9_buscar.png'); await page.screenshot({ path: foto }); console.log('   foto: ' + foto);
    await tecla(page, 'Escape');
    assert.ok(!(await fr.evaluate(() => !!document.getElementById('buscarL'))), 'Escape no cerró el buscador');
    assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('#plano .hallada').length), 0, 'quedaron marcas');
    await vacio(page, fr);
    await tecla(page, 'Control+z'); await T(400);
    txt = await fr.evaluate(() => [S.f.pasos.find(p => p.id === 'c1').titulo, S.f.anotaciones.find(a => a.id === 'T').texto]);
    assert.deepStrictEqual(txt, ['El pedido llega al CRM', 'Otro pedido'], 'Ctrl+Z no deshizo el reemplazo de un saque');
    pasa('Ctrl+F busca en cajas y textos, Enter / Shift+Enter van y vienen, «Reemplazar todo» cambia 2 y Ctrl+Z vuelve todo junto');

    // 6. Forma ▾ cambia la forma sin perder el texto ni las flechas (#141), y → Texto suelto (#149).
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c1"]').click(); await T(400);
    await fr.locator('#selbar button', { hasText: 'Forma' }).first().click(); await T(200);
    await fr.locator('#selbar [data-bt-forma="decision"]').click(); await T(600);
    const r141 = await fr.evaluate(() => { const p = S.f.pasos.find(q => q.id === 'c1'); return [formaDe(p), p.titulo, p.siguientes.length]; });
    assert.deepStrictEqual(r141, ['decision', 'El pedido llega al CRM', 1], 'Forma ▾ perdió algo: ' + r141);
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c2"]').click(); await T(400);
    await fr.locator('#selbar button', { hasText: 'Forma' }).first().click(); await T(200);
    const vis = await fr.evaluate(() => { const r = document.querySelector('#selbar [data-bt-forma="__texto"]').getBoundingClientRect(), l = document.getElementById('lienzo').getBoundingClientRect(); return r.bottom <= Math.min(innerHeight, l.bottom) && r.top >= 0; });
    assert.ok(vis, 'el menú Forma se sale de la pantalla');
    await fr.locator('#selbar [data-bt-forma="__texto"]').click(); await T(600);
    const r6 = await fr.evaluate(() => ({ c2: S.f.pasos.some(p => p.id === 'c2'), c1sig: S.f.pasos.find(p => p.id === 'c1').siguientes.length,
      txt: (S.f.anotaciones.find(a => a.tipo === 'texto' && a.texto === '¿Quién es?') || {}).id, anot: S.anot }));
    assert.ok(!r6.c2, 'la caja sigue estando'); assert.ok(r6.txt, 'no apareció el texto'); assert.strictEqual(r6.c1sig, 0, 'quedó una flecha colgando');
    assert.strictEqual(r6.anot, r6.txt, 'el texto nuevo no quedó elegido');
    await vacio(page, fr); await tecla(page, 'Control+z'); await T(400);
    assert.ok(await fr.evaluate(() => S.f.pasos.some(p => p.id === 'c2') && S.f.pasos.find(p => p.id === 'c1').siguientes.length === 1), 'Ctrl+Z no trajo la caja con su flecha');
    pasa('Forma ▾ cambia a Decisión sin perder texto ni flecha; › Texto suelto convierte la caja (con su texto) y Ctrl+Z la devuelve con la flecha');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
    console.log('\nmiro9: ' + ok + ' de 7 bien');
  } catch (e) {
    const f = path.join(os.tmpdir(), 'miro9_falla.png'); await page.screenshot({ path: f }).catch(() => {});
    console.log('FALLA: ' + e.message + '\n   foto: ' + f); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); }
})();
