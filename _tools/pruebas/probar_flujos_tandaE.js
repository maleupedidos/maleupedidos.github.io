// Flujos: TANDA C, prioridad 2, segunda parte (7/12/2026). Doble clic en una caja escribe ahí mismo (sin abrir el panel);
// el «+» de la caja se puede tocar con el zoom bajo; con la ventana del ERP (cajón abierto) el lienzo es más ancho.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaE.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Tres carriles de 200 (y 0..600) desde x=0 hasta 1400; c1 en Tadeo, c2 en Lucas, c3 en CRM, c4 afuera (abajo).
const FLOW = { id: 'prueba', titulo: 'Prueba tanda E', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 0, y: 0 }, w: 1400, h: 600, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }, { t: 'CRM', f: 1 }] }],
  pasos: [paso('c1', 'Toma el pedido', 120, 60, ['c2'], 'Tadeo'), paso('c2', 'Arma la bolsa', 420, 260, ['c3'], 'Lucas'), paso('c3', 'Manda el aviso', 720, 460, ['c4'], 'CRM'), paso('c4', 'Cierra', 300, 800)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return [];'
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
const ifrXY = async (page, q) => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; };
// Un punto de la pantalla para un punto del plano (coordenadas del flujo).
const pantalla = async (page, fr, x, y) => ifrXY(page, await fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom }; }, [x, y]));
const pool = fr => fr.evaluate(() => JSON.parse(JSON.stringify(anots().find(a => a.carriles))));
const elegidas = fr => fr.evaluate(() => elegidas());
// Un punto del plano adentro de los carriles, a la vista y sin nada encima (lejos de 'evitar', en coordenadas del plano).
const libreEnPool = (fr, evitar) => fr.evaluate(ev => {
  const a = anots().find(x => x.carriles), pl = document.getElementById('plano').getBoundingClientRect(), li = document.getElementById('lienzo').getBoundingClientRect();
  for (let y = a.pos.y + 40; y < a.pos.y + a.h - 40; y += 25) for (let x = a.pos.x + a.w - 60; x > a.pos.x + 80; x -= 25) {
    if (ev && Math.hypot(x - ev.x, y - ev.y) < 150) continue;
    const px = pl.left + (x + S.off.x) * S.zoom, py = pl.top + (y + S.off.y) * S.zoom;
    if (px < li.left + 40 || px > li.right - 40 || py < li.top + 40 || py > li.bottom - 120) continue;
    const e = document.elementFromPoint(px, py);
    if (e && (e.id === 'plano' || e.id === 'lienzo' || e.closest('.a-carril')) && !S.f.pasos.some(p => { const q = cajaPlano(p); return x > q.x - 30 && x < q.x + q.w + 30 && y > q.y - 30 && y < q.y + q.h + 30; })) return { x, y };
  }
  return null;
}, evitar || null);

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1 · doble clic en una caja: se escribe encima de ella, Enter guarda; el panel no se abre.
    await fr.evaluate(() => { plegar('der', true); llevarAVista('c4'); }); await T(400);
    const c = await ifrXY(page, await fr.evaluate(() => { const r = document.querySelector('#plano [data-caja="c4"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
    await page.mouse.dblclick(c.x, c.y); await T(400);
    const ed = await fr.evaluate(() => { const a = document.activeElement, e = document.querySelector('#plano [data-caja="c4"]').getBoundingClientRect(), r = a.getBoundingClientRect(); return { cls: a.className, dx: Math.abs(r.left - e.left), dy: Math.abs(r.top - e.top), val: a.value }; });
    assert.ok(/c-edit/.test(ed.cls) && ed.dx < 3 && ed.dy < 3 && ed.val === 'Cierra', 'no se escribe encima de la caja: ' + JSON.stringify(ed));
    assert.ok(await fr.evaluate(() => document.body.classList.contains('der-cerrada')), 'el doble clic abrió el panel');
    await page.keyboard.press('Control+a'); await page.keyboard.type('Cierra el día'); await page.keyboard.press('Enter'); await T(400);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c4').titulo), 'Cierra el día');
    assert.ok(await fr.evaluate(() => /Cierra el día/.test(document.querySelector('#plano [data-caja="c4"]').textContent) && !document.querySelector('#plano .a-edit')), 'no se ve el nombre nuevo en la caja');
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaE_1.png') });
    pasa('Doble clic en una caja: se escribe encima, Enter guarda y el panel no se abre');

    // 2 · con el zoom al 35 %, el «+» de la caja elegida se toca (no lo tapan los tiradores) y crea la caja de al lado.
    await page.keyboard.press('Escape'); await T(200);
    await fr.evaluate(() => { S.zoomAuto = false; S.zoom = .35; S.zoomAplicado = null; aplicarZoom(); llevarAVista('c4'); }); await T(400);
    await fr.evaluate(() => seleccionar('c4')); await T(300);
    const mas = await fr.evaluate(() => { const b = document.querySelector('#plano [data-caja="c4"] .caja-mas.lado'); const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y); return { x, y, w: r.width, toca: !!(e && e.closest('.caja-mas')) }; });
    assert.ok(mas.toca && mas.w >= 22, 'el «+» no se puede tocar al 35 %: ' + JSON.stringify(mas));
    const n0 = await fr.evaluate(() => S.f.pasos.length);
    const q = await ifrXY(page, mas); await page.mouse.click(q.x, q.y); await T(600);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.length), n0 + 1, 'tocar el «+» no creó la caja');
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaE_2.png') });
    pasa('Al 35 % el «+» mide ' + Math.round(mas.w) + ' px, no lo tapan los tiradores y crea la caja');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaE_error.png') });
    console.log('FAIL', e.message); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); console.log(ok + ' ok'); }

  // 3 · con el ancho de la ventana del ERP con el cajón abierto (1158) y el panel abierto, el lienzo gana lugar.
  const br2 = await pw.chromium.launch();
  const v = await abrir(br2, { viewport: { width: 1158, height: 820 } });
  try {
    await v.fr.evaluate(() => { plegar('izq', true); plegar('der', false); }); await T(400);
    const lw = await v.fr.evaluate(() => document.getElementById('lienzo').clientWidth);
    assert.ok(lw >= 730, 'el lienzo sigue angosto: ' + lw + ' px');
    await v.page.screenshot({ path: path.join(os.tmpdir(), 'tandaE_3.png') });
    pasa('Con 1158 px y el panel abierto, el lienzo mide ' + lw + ' px (antes ~690)');
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
  finally { await v.ctx.close(); await br2.close(); console.log(ok + ' ok'); }
})();
