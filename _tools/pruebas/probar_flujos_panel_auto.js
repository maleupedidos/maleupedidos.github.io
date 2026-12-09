// Flujos: el panel de la derecha se abre solo al tocar una caja, flecha o anotación, y se pliega solo al tocar el fondo,
// pero sólo si lo abrió el toque (como Miro). 9/12/2026, pedido de Tadeo 16:19.
// Base simulada en memoria (nunca los datos de Tadeo); mouse real.
//   node _tools/pruebas/probar_flujos_panel_auto.js          (FLUJOS_HTML=<ruta> prueba otra versión)
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba del panel', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'T', tipo: 'texto', pos: { x: 600, y: 380 }, w: 160, texto: 'Otro pedido' }],
  pasos: [paso('c1', 'El pedido llega al CRM', 260, 120, ['c2']), paso('c2', 'Quién es', 260, 320)] };

async function abrir(br) {
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('flujos_pleg_der', '1'); } catch (e) {} });   // Tadeo lo tiene plegado
  const page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:2}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){f=p.datos;mt++;return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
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
const verPanel = fr => fr.evaluate(() => { const e = document.getElementById('editorIn'); return e.innerText + ' ' + [...e.querySelectorAll('input,textarea')].map(x => x.value).join(' '); });
const cerrado = fr => fr.evaluate(() => document.body.classList.contains('der-cerrada'));
// El centro de algo del iframe, en coordenadas de la página (para el mouse real).
async function centro(page, fr, sel) {
  const ifr = await page.locator('#flujosFrame').boundingBox();
  const r = await fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
  assert.ok(r, 'no está ' + sel);
  return { x: r.x + ifr.x, y: r.y + ifr.y };
}
async function clic(page, fr, sel) { const c = await centro(page, fr, sel); await page.mouse.click(c.x, c.y); await T(350); }
// Un lugar vacío del dibujo (ni caja, ni flecha, ni anotación).
async function vacio(page, fr) {
  const ifr = await page.locator('#flujosFrame').boundingBox();
  const q = await fr.evaluate(() => {
    const l = document.getElementById('lienzo').getBoundingClientRect(), c = document.getElementById('cuerpo').getBoundingClientRect();
    const x0 = Math.max(l.left, c.left), y0 = Math.max(l.top, c.top), x1 = Math.min(l.right, c.right), y1 = Math.min(l.bottom, c.bottom);
    for (let y = y1 - 140; y > y0 + 20; y -= 23) for (let x = x0 + 30; x < x1 - 30; x += 29) {
      const e = document.elementFromPoint(x, y);
      if (e && (e.id === 'plano' || e.id === 'lienzo' || e.closest('#plano') && !e.closest('[data-caja],[data-anot],.fl,path,svg g,button,.flota,#selbar,.minimapa'))) return { x, y };
    }
    return null;
  });
  assert.ok(q, 'no encontré un lugar vacío');
  await page.mouse.click(q.x + ifr.x, q.y + ifr.y); await T(350);
}

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br);
  try {
    assert.ok(await cerrado(fr), 'arranca con el panel plegado (como lo tiene Tadeo)'); pasa('arranca plegado');

    // 1. Tocar una caja abre el panel con esa caja, sin mover la caja de lugar (el doble clic tiene que seguir cayendo ahí).
    const antes = await centro(page, fr, '[data-caja="c1"]');
    await clic(page, fr, '[data-caja="c1"]');
    assert.ok(!(await cerrado(fr)), 'tocar la caja no abrió el panel');
    assert.ok((await verPanel(fr)).includes('El pedido llega al CRM'), 'el panel no muestra la caja tocada');
    pasa('tocar una caja abre el panel con esa caja');
    const despues = await centro(page, fr, '[data-caja="c1"]');
    assert.ok(Math.hypot(antes.x - despues.x, antes.y - despues.y) < 3, 'la caja se movió al abrir el panel: ' + JSON.stringify([antes, despues]));
    pasa('la caja no se mueve al abrirse el panel');

    // 2. Otra caja: sigue abierto, ahora con la otra.
    await clic(page, fr, '[data-caja="c2"]');
    assert.ok(!(await cerrado(fr)) && (await verPanel(fr)).includes('Quién es'));
    pasa('tocar otra caja lo deja abierto con la otra');

    // 3. El fondo lo pliega.
    await vacio(page, fr);
    assert.ok(await cerrado(fr), 'tocar el fondo no lo plegó'); pasa('tocar el fondo lo pliega');

    // 4. Arrastrar una caja no abre el panel.
    const c = await centro(page, fr, '[data-caja="c1"]');
    await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 40, c.y + 30, { steps: 6 }); await page.mouse.move(c.x + 80, c.y + 40, { steps: 6 }); await page.mouse.up(); await T(350);
    assert.ok(await cerrado(fr), 'arrastrar una caja abrió el panel'); pasa('arrastrar una caja no lo abre');
    await vacio(page, fr); assert.ok(await cerrado(fr));

    // 5. Una anotación y una flecha también lo abren; el fondo lo pliega.
    await clic(page, fr, 'div[data-anot="T"]');
    assert.ok(!(await cerrado(fr)), 'tocar una anotación no abrió el panel'); pasa('tocar una anotación lo abre');
    await vacio(page, fr); assert.ok(await cerrado(fr)); pasa('y el fondo lo pliega');
    { const ifr = await page.locator('#flujosFrame').boundingBox();   // el medio del trazo, no el centro del grupo
      const q = await fr.evaluate(() => { const p = document.querySelector('g[data-flecha="c1:0"] .toque'), L = p.getTotalLength(), m = p.getPointAtLength(L * .5), c = p.getScreenCTM(); return { x: m.x * c.a + c.e, y: m.y * c.d + c.f }; });
      await page.mouse.click(q.x + ifr.x, q.y + ifr.y); await T(350); }
    assert.ok(await fr.evaluate(() => !!S.flSel), 'el clic no eligió la flecha');
    assert.ok(!(await cerrado(fr)), 'tocar una flecha no abrió el panel'); pasa('tocar una flecha lo abre');
    await vacio(page, fr); assert.ok(await cerrado(fr)); pasa('y el fondo lo pliega');

    // 6. Escribiendo en el panel, un toque en el fondo no lo pliega.
    await clic(page, fr, '[data-caja="c1"]');
    const campo = await fr.evaluate(() => { const e = document.querySelector('#editorIn textarea.campo, #editorIn input:not([type=hidden])'); if (!e) return null; e.setAttribute('data-prueba', '1'); return true; });
    assert.ok(campo, 'el panel no tiene un campo donde escribir');
    await clic(page, fr, '#editorIn [data-prueba]');
    await page.keyboard.type(' x', { delay: 30 });
    await vacio(page, fr);
    assert.ok(!(await cerrado(fr)), 'se plegó con Tadeo escribiendo en el panel'); pasa('escribiendo en el panel, el fondo no lo pliega');
    await vacio(page, fr);
    assert.ok(await cerrado(fr), 'el siguiente toque en el fondo (ya sin escribir) no lo plegó'); pasa('el toque siguiente sí lo pliega');

    // 7. Abierto a mano con el botón: la caja y el fondo no lo pliegan.
    await fr.evaluate(() => document.querySelector('[data-plegar="der"]').click()); await T(300);
    assert.ok(!(await cerrado(fr)));
    await clic(page, fr, '[data-caja="c2"]'); await vacio(page, fr);
    assert.ok(!(await cerrado(fr)), 'se plegó un panel que Tadeo abrió a mano'); pasa('abierto a mano, el fondo no lo pliega');

    // 8. Y si estaba abierto a mano, un clic en una caja no lo «adopta»: el fondo tampoco lo pliega después.
    await clic(page, fr, '[data-caja="c1"]'); await vacio(page, fr);
    assert.ok(!(await cerrado(fr))); pasa('abierto a mano sigue abierto después de varios clics');

    // 9. Plegado a mano vuelve a la regla: caja abre, fondo pliega.
    await fr.evaluate(() => document.querySelector('[data-plegar="der"]').click()); await T(300);
    assert.ok(await cerrado(fr));
    await clic(page, fr, '[data-caja="c2"]'); assert.ok(!(await cerrado(fr)));
    await vacio(page, fr); assert.ok(await cerrado(fr)); pasa('plegado a mano, vuelve a abrir y plegar solo');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | ')); pasa('sin errores en la página');
    console.log('\nTodo bien: ' + ok + ' chequeos.');
  } catch (e) { console.log('FALLA: ' + e.message + '  (' + ok + ' ok antes)'); process.exitCode = 1; }
  finally { await ctx.close(); await br.close(); }
})();
