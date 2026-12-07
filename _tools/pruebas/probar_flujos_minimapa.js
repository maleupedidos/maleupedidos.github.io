// Flujos: MINIMAPA (7/12/2026, tanda B 2, como el de Miro y Lucidchart). Arranca apagado, el botón de la barra lo
// prende y se acuerda; muestra el flujo entero con el recuadro de lo que se ve; tocar o arrastrar ahí lleva la vista;
// sigue al scroll; en el celular no aparece. Base simulada en memoria (nunca los datos de Tadeo); mouse real.
//   node _tools/pruebas/probar_flujos_minimapa.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba del minimapa', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Toma el pedido', 260, 120, ['c2']), paso('c2', 'Arma la bolsa', 260, 250), paso('c3', 'Manda el aviso', 260, 520), paso('c5', 'La lejana', 2600, 1700)] };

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



const visible = fr => fr.evaluate(() => { const m = document.getElementById('minimapa'); return !!m && getComputedStyle(m).display !== 'none' && m.offsetWidth > 0; });
const vista = fr => fr.evaluate(() => { const v = vistaEnPlano(); return { x: v.x, y: v.y, w: v.w, h: v.h }; });
const enVista = (fr, id) => fr.evaluate(id => { const el = document.querySelector('#plano [data-caja="' + id + '"]').getBoundingClientRect(), L = document.getElementById('lienzo').getBoundingClientRect(), C = document.getElementById('cuerpo').getBoundingClientRect();
  return el.left >= Math.max(L.left, C.left) && el.right <= Math.min(L.right, C.right) && el.top >= Math.max(L.top, C.top) && el.bottom <= Math.min(L.bottom, C.bottom); }, id);

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1 · arranca apagado; el botón lo prende y lo pinta.
    assert.ok(!(await visible(fr)), 'el minimapa arrancó prendido');
    await fr.locator('#flota [data-minimapa]').click(); await T(300);
    assert.ok(await visible(fr), 'el botón no lo prendió');
    assert.ok(await fr.evaluate(() => document.querySelector('#flota [data-minimapa]').classList.contains('act') && localStorage.getItem('flujos_minimapa') === '1'));
    const pintado = await fr.evaluate(() => { const c = document.querySelector('#minimapa canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
    assert.ok(pintado > 500, 'el minimapa está vacío');
    pasa('Arranca apagado; el botón de la barra lo prende (queda marcado) y dibuja el flujo');

    // 2 · el recuadro es lo que se ve.
    const vis = await vista(fr), mv = await fr.evaluate(() => { const m = document.getElementById('minimapa'); return { v: m._vista, m: m._map }; });
    assert.ok(Math.abs(mv.v.vx - (mv.m.ox + vis.x * mv.m.s)) < 1 && Math.abs(mv.v.vw - vis.w * mv.m.s) < 1, 'el recuadro no coincide con la vista');
    assert.ok(!(await enVista(fr, 'c5')), 'la caja lejana ya se veía: la prueba no prueba nada');
    await page.screenshot({ path: path.join(os.tmpdir(), 'minimapa_1.png') });
    pasa('El recuadro naranja coincide con lo que se ve; la caja lejana está afuera');

    // 3 · tocar en el minimapa donde está la caja lejana la trae a la vista.
    const ifr = await page.locator('#flujosFrame').boundingBox();
    const pto = await fr.evaluate(() => { const m = document.getElementById('minimapa'), r = m.getBoundingClientRect(), el = document.querySelector('#plano [data-caja="c5"]'), P = document.getElementById('plano').getBoundingClientRect(), e = el.getBoundingClientRect(), z = S.zoom;
      const wx = (e.left + e.width / 2 - P.left) / z, wy = (e.top + e.height / 2 - P.top) / z; return { x: r.left + m._map.ox + wx * m._map.s, y: r.top + m._map.oy + wy * m._map.s }; });
    await page.mouse.click(ifr.x + pto.x, ifr.y + pto.y); await T(300);
    assert.ok(await enVista(fr, 'c5'), 'tocar el minimapa no llevó la vista a la caja lejana');
    pasa('Tocar en el minimapa lleva la vista a ese lugar (la caja lejana queda a la vista)');

    // 4 · arrastrar adentro de la lejana a la primera: la vista la sigue (la escala no se corre mientras arrastrás).
    const mmPto = id => fr.evaluate(id => { const m = document.getElementById('minimapa'), r = m.getBoundingClientRect(), e = document.querySelector('#plano [data-caja="' + id + '"]').getBoundingClientRect(), P = document.getElementById('plano').getBoundingClientRect(), z = S.zoom;
      return { x: r.left + m._map.ox + (e.left + e.width / 2 - P.left) / z * m._map.s, y: r.top + m._map.oy + (e.top + e.height / 2 - P.top) / z * m._map.s }; }, id);
    const de = await mmPto('c5'), a = await mmPto('c1');
    await page.mouse.move(ifr.x + de.x, ifr.y + de.y); await page.mouse.down();
    await page.mouse.move(ifr.x + (de.x + a.x) / 2, ifr.y + (de.y + a.y) / 2, { steps: 5 }); await page.mouse.move(ifr.x + a.x, ifr.y + a.y, { steps: 5 }); await page.mouse.up(); await T(300);
    assert.ok(await enVista(fr, 'c1'), 'arrastrar no llevó la vista a la primera caja');
    assert.ok(!(await enVista(fr, 'c5')), 'la vista no se movió');
    assert.strictEqual(await fr.evaluate(() => elegidas().length), 0, 'arrastrar en el minimapa eligió algo del dibujo');
    pasa('Arrastrar en el minimapa mueve la vista con el mouse (y no elige nada del dibujo)');

    // 5 · mover la vista por otro lado (rueda) actualiza el recuadro.
    const antes = await fr.evaluate(() => ({ ...document.getElementById('minimapa')._vista }));
    await page.mouse.move(ifr.x + 600, ifr.y + 400); await page.mouse.wheel(0, 300); await T(400);
    const desp = await fr.evaluate(() => ({ ...document.getElementById('minimapa')._vista }));
    assert.ok(Math.abs(desp.vy - antes.vy) > 1 || Math.abs(desp.vx - antes.vx) > 1 || Math.abs(desp.vw - antes.vw) > 1, 'el recuadro no siguió a la rueda');
    pasa('Mover la vista con la rueda mueve el recuadro');

    // 6 · se acuerda al volver a abrir; el botón lo apaga.
    await page.reload(); await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor(); await T(600);
    const fr2 = page.frames().find(x => x.url().includes('flujos.html'));
    assert.ok(await visible(fr2), 'no se acordó que estaba prendido');
    await fr2.locator('#flota [data-minimapa]').click(); await T(200);
    assert.ok(!(await visible(fr2)) && (await fr2.evaluate(() => localStorage.getItem('flujos_minimapa'))) === '', 'el botón no lo apagó');
    await fr2.locator('#flota [data-minimapa]').click(); await T(200);
    pasa('Se acuerda al volver a abrir; el mismo botón lo apaga');

    // 7 · en el celular no aparece aunque esté prendido.
    await page.setViewportSize({ width: 390, height: 800 }); await T(500);
    assert.ok(!(await visible(fr2)), 'en el celular aparece');
    pasa('En el celular no se muestra');
    assert.deepStrictEqual(errs, []);
    console.log('minimapa: ' + ok + ' de 7 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'minimapa_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'minimapa_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
