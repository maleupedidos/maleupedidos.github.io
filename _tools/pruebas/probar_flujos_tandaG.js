// Flujos: TANDA C, últimos P3 (7/12/2026). El divisor de carril agranda el bloque (como Miro); deslizar con el dedo pasa
// los pasos de la presentación; la ventanita de comentarios no tapa el panel; una llave nueva no reabre el panel.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaG.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Tres carriles de 200 (y 0..600) desde x=0 hasta 1400; c1 en Tadeo, c2 en Lucas, c3 en CRM, c4 afuera (abajo).
const FLOW = { id: 'prueba', titulo: 'Prueba tanda G', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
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

const R = (fr, sel) => fr.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; }, sel);

(async () => {
  const br = await pw.chromium.launch();
  {
    const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
    try {
      // 1 · arrastrar la raya entre Tadeo y Lucas 80 px hacia abajo: Tadeo crece, el bloque crece y Lucas/CRM bajan con sus cajas.
      await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); llevarAVista('c2'); }); await T(400);
      const antes = await fr.evaluate(() => ({ h: anots().find(a => a.carriles).h, y: Object.fromEntries(S.f.pasos.map(p => [p.id, p.pos.y])) }));
      const d = await ifrXY(page, await fr.evaluate(() => { const q = document.querySelector('#plano [data-carril-div="0"]').getBoundingClientRect(); return { x: q.left + q.width * .6, y: q.top + q.height / 2 }; }));
      await page.mouse.move(d.x, d.y); await page.mouse.down();
      for (let k = 1; k <= 8; k++) { await page.mouse.move(d.x, d.y + k * 6); await T(30); }
      await page.mouse.up(); await T(500);
      const desp = await fr.evaluate(() => ({ h: anots().find(a => a.carriles).h, hs: altosCarriles(anots().find(a => a.carriles)).map(Math.round), y: Object.fromEntries(S.f.pasos.map(p => [p.id, p.pos.y])) }));
      const dd = desp.h - antes.h;
      assert.ok(dd > 60 && dd < 100, 'el bloque no creció: ' + JSON.stringify([antes, desp]));
      assert.strictEqual(desp.y.c1, antes.y.c1, 'la caja de Tadeo se movió');
      assert.ok(desp.y.c2 - antes.y.c2 === dd && desp.y.c3 - antes.y.c3 === dd, 'las cajas de abajo no bajaron con su carril: ' + JSON.stringify([antes.y, desp.y]));
      assert.ok(Math.abs(desp.hs[1] - 200) <= 1 && Math.abs(desp.hs[2] - 200) <= 1, 'los carriles de abajo cambiaron de alto: ' + desp.hs);
      await page.screenshot({ path: path.join(os.tmpdir(), 'tandaG_1.png') });
      pasa('La raya del carril agranda Tadeo y el bloque (+' + dd + '); Lucas y CRM bajan enteros, con sus cajas');

      // 2 · con el panel abierto, la ventanita de comentarios de una caja de la derecha no tapa el panel.
      await fr.evaluate(() => { plegar('der', false); llevarAVista('c3'); }); await T(500);
      await fr.evaluate(() => abrirComentarios('c3')); await T(400);
      const pop = await R(fr, '#comPop'), li = await R(fr, '#lienzo');
      assert.ok(pop.r <= li.r + 1 && pop.l >= li.l - 1, 'la ventanita sale del lienzo: ' + JSON.stringify([pop, li]));
      await page.screenshot({ path: path.join(os.tmpdir(), 'tandaG_2.png') });
      await fr.evaluate(() => cerrarCom());
      pasa('La ventanita de comentarios queda adentro del lienzo y no tapa el panel');

      // 3 · con el panel plegado, una llave nueva (L) no lo reabre, y el doble clic en la llave tampoco.
      await fr.evaluate(() => { plegar('der', true); soltarTodo && soltarTodo(); llevarAVista('c4'); }); await T(300);
      await fr.evaluate(() => agregarAnot('llave')); await T(500);
      assert.ok(await fr.evaluate(() => document.body.classList.contains('der-cerrada')), 'la llave nueva reabrió el panel');
      const ll = await ifrXY(page, await fr.evaluate(() => { const q = document.querySelector('#plano div[data-anot].a-llave').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }));
      await page.mouse.dblclick(ll.x, ll.y); await T(400);
      assert.ok(await fr.evaluate(() => document.body.classList.contains('der-cerrada')), 'el doble clic en la llave reabrió el panel');
      await page.keyboard.press('Escape'); await T(200);
      pasa('Una llave nueva y el doble clic en ella no reabren el panel plegado');
      assert.deepStrictEqual(errs, []);
    } finally { await ctx.close(); }
  }
  // 4 · iPad: en la presentación, deslizar a la izquierda pasa al siguiente y a la derecha vuelve.
  {
    const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
    try {
      await fr.evaluate(() => presentar()); await T(600);
      const cdp = await ctx.newCDPSession(page);
      const desliza = async (x0, x1, y) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
        for (let k = 1; k <= 6; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * k / 6, y }] }); await T(20); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await T(500);
      };
      const i0 = await fr.evaluate(() => PRES.i);
      await desliza(800, 500, 500);
      const i1 = await fr.evaluate(() => PRES.i);
      await desliza(500, 800, 500);
      const i2 = await fr.evaluate(() => PRES.i);
      assert.ok(i1 === i0 + 1 && i2 === i0, 'deslizar no pasa los pasos: ' + [i0, i1, i2]);
      assert.ok(await fr.evaluate(() => document.body.classList.contains('presentando')), 'deslizar salió de la presentación');
      assert.deepStrictEqual(errs, []);
      pasa('Presentación en el iPad: deslizar a la izquierda avanza y a la derecha vuelve');
    } finally { await ctx.close(); await br.close(); }
  }
  console.log(ok + '/4 OK');
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
