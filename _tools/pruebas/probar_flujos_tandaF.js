// Flujos: TANDA C, cierre (7/12/2026). En el iPad, doble toque en una flecha escribe su texto (N-P2-9); Esc con el menú
// «···» abierto cierra el menú y no suelta lo elegido; el Sí/No no tapa la punta; los nombres sugeridos no arrancan con «».
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaF.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Tres carriles de 200 (y 0..600) desde x=0 hasta 1400; c1 en Tadeo, c2 en Lucas, c3 en CRM, c4 afuera (abajo).
const FLOW = { id: 'prueba', titulo: 'Prueba tanda F', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 0, y: 0 }, w: 1400, h: 600, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }, { t: 'CRM', f: 1 }] }],
  pasos: [paso('c1', 'Toma el pedido', 120, 60, ['c2'], 'Tadeo'), paso('c2', 'Arma la bolsa', 420, 260, ['c3'], 'Lucas'), paso('c3', 'Manda el aviso', 720, 460, ['c4'], 'CRM'), paso('c4', 'Cierra', 300, 800)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [{nombre:"",grupo:"Personas"},{nombre:"Lucas Moresco",grupo:"Personas"}];if(fn==="flujo_versiones_pantalla")return [];'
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

const centroFlecha = (fr, cl) => fr.evaluate(cl => { const g = document.querySelector('#plano g[data-flecha="' + cl + '"] path'); const L = g.getTotalLength(), p = g.getPointAtLength(L / 2), pl = document.getElementById('plano').getBoundingClientRect(); return { x: pl.left + p.x * S.zoom, y: pl.top + p.y * S.zoom }; }, cl);

(async () => {
  const br = await pw.chromium.launch();
  // 1 · iPad: doble toque en una flecha → se escribe ahí mismo; Enter guarda el «Sí».
  {
    const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
    try {
      await fr.evaluate(() => { plegar('der', true); llevarAVista('c2'); }); await T(400);
      const m = await ifrXY(page, await centroFlecha(fr, 'c1:0'));
      await page.touchscreen.tap(m.x, m.y); await T(150); await page.touchscreen.tap(m.x, m.y); await T(500);
      const r = await fr.evaluate(() => ({ etq: !!document.querySelector('#plano .etq-edit'), foco: document.activeElement.className }));
      assert.ok(r.etq && /etq-edit/.test(r.foco), 'el doble toque no abrió el texto de la flecha: ' + JSON.stringify(r));
      await page.keyboard.type('Sí'); await page.keyboard.press('Enter'); await T(400);
      assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').siguientes[0].si), 'Sí');
      // un solo toque no escribe nada
      const m2 = await ifrXY(page, await centroFlecha(fr, 'c2:0'));
      await T(800); await page.touchscreen.tap(m2.x, m2.y); await T(700);
      assert.ok(!(await fr.evaluate(() => !!document.querySelector('#plano .etq-edit'))), 'un toque solo abrió el texto');
      await page.screenshot({ path: path.join(os.tmpdir(), 'tandaF_1.png') });
      assert.deepStrictEqual(errs, []);
      pasa('iPad: doble toque en una flecha escribe su texto ahí mismo (un toque solo, no)');
    } finally { await ctx.close(); }
  }
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 2 · Esc con el «···» abierto: cierra el menú y lo elegido sigue elegido; el segundo Esc lo suelta.
    await fr.evaluate(() => { plegar('der', true); llevarAVista('c2'); seleccionar('c2'); toggleMulti('c:c3'); }); await T(400);
    const antes = await elegidas(fr);
    await page.frameLocator('#flujosFrame').locator('#selbar [data-mas-menu]').click(); await T(300);
    assert.ok(await fr.evaluate(() => !!document.getElementById('ctxMenu')), 'no abrió el menú ···');
    await tecla(page, 'Escape');
    const r2 = await fr.evaluate(() => ({ menu: !!document.getElementById('ctxMenu'), n: elegidas().length }));
    assert.ok(!r2.menu && r2.n === antes.length && r2.n >= 2, 'Esc con el menú abierto soltó lo elegido: ' + JSON.stringify([antes, r2]));
    await tecla(page, 'Escape');
    assert.ok((await elegidas(fr)).length < 2, 'el segundo Esc no soltó lo elegido');
    pasa('Esc con el menú «···» abierto cierra el menú y deja lo elegido; el segundo Esc lo suelta');

    // 3 · un «No» en una flecha con el último tramo corto no tapa la punta; letra de 13 px.
    await fr.evaluate(() => { const p = S.f.pasos; p[1].pos = { x: 420, y: 260 }; p[2].pos = { x: 720, y: 285 }; p[1].siguientes[0].si = 'No'; dibujar(); llevarAVista('c3'); }); await T(400);
    const r3 = await fr.evaluate(() => {
      const e = document.querySelector('#plano .etq[data-etq-de="c2:0"]'), er = e.getBoundingClientRect(), pts = S.pflCamino['c2:0'], fin = pts[pts.length - 1], pl = document.getElementById('plano').getBoundingClientRect();
      const fx = pl.left + fin.x * S.zoom, fy = pl.top + fin.y * S.zoom;
      return { tapa: fx > er.left - 6 && fx < er.right + 6 && fy > er.top - 6 && fy < er.bottom + 6, fs: parseFloat(getComputedStyle(e).fontSize) };
    });
    assert.ok(!r3.tapa && r3.fs >= 13, 'el «No» tapa la punta o es chico: ' + JSON.stringify(r3));
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaF_3.png') });
    pasa('El «No» no tapa la punta de la flecha y va en ' + r3.fs + ' px');

    // 4 · los nombres sugeridos no arrancan con una fila vacía
    const l = await fr.evaluate(async () => { NOMBRES.lista = null; NOMBRES.fallo = 0; await cargarNombres(); return NOMBRES.lista.map(x => x.nombre); });
    assert.deepStrictEqual(l, ['Lucas Moresco'], 'la lista de nombres trae vacíos: ' + JSON.stringify(l));
    pasa('Los nombres sugeridos no traen la fila vacía');
    assert.deepStrictEqual(errs, []);
  } finally { await ctx.close(); await br.close(); }
  console.log(ok + '/4 OK');
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
