// DEPLOY: corre sola
// Flujos v1534, tanda L (Organizador por Tadeo, 7/12/2026, pasada 6 de uso real). P1:
//   En el iPad, el doble toque en una caja no abría la escritura: el touchend de #cuerpo hace preventDefault (para que
//   arrastrar no mueva la página) y eso se come el dblclick. La v1525 lo resolvió a mano solo para las flechas.
//   Ahora el doble toque en una caja también se detecta a mano, y el campo se enfoca DENTRO del toque (si se enfoca
//   después, en un setTimeout, el iPad no abre el teclado). Lo que se escribe entra entero.
// Toques reales por CDP (Input.dispatchTouchEvent) y texto por Input.insertText, que es lo que manda el teclado del iPad.
// Base simulada en memoria: nunca los flujos de Tadeo.
//   node _tools/pruebas/probar_flujos_tandaL.js            (FLUJOS_HTML=<otro flujos.html> para probar otra versión)
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, forma) => Object.assign({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) }, forma ? { forma } : {});
const FLOW = { id: 'prueba', titulo: 'PRUEBA doble toque', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Toma el pedido', 150, 60, ['c2']), paso('c2', '', 150, 300), paso('c3', 'Cobra', 520, 60)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:3}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){f=p.datos;mt++;return {ok:true,mtime:mt,actualizado:new Date().toISOString()};}return {ok:true};};'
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
  await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .8; S.zoomAplicado = null; aplicarZoom(); });
  await page.waitForTimeout(300);
  const fb = await page.locator('#flujosFrame').boundingBox();
  return { ctx, page, errs, fr, fb };
}
const T = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const caso = async (n, fn) => { try { await fn(); ok++; console.log('PASS ' + n); } catch (e) { mal++; console.log('MAL  ' + n + ' — ' + e.message.split('\n')[0].slice(0, 260)); } };
const rect = async (V, sel) => { const q = await V.fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }, sel); if (!q) throw new Error('no está ' + sel); return { l: q.l + V.fb.x, t: q.t + V.fb.y, w: q.w, h: q.h, cx: q.l + V.fb.x + q.w / 2, cy: q.t + V.fb.y + q.h / 2 }; };
const foco = V => V.fr.evaluate(() => { const a = document.activeElement; return { tag: a && a.tagName, cls: a && a.className, val: a && a.value, sel: S.sel, tit: Object.fromEntries(S.f.pasos.map(p => [p.id, p.titulo])), flSel: S.flSel }; });
const soltar = async V => { await V.fr.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); soltarTodo(); }); await T(200); };

async function ipad(br) {
  const V = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }), { page, ctx } = V, tag = 'iPad · ';
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (q, espera) => { await toque('touchStart', q.x, q.y); await T(50); await toque('touchEnd'); await T(espera == null ? 120 : espera); };
  const dobleToque = async q => { await tap(q, 110); await tap(q, 400); };
  try {
    await caso(tag + 'doble toque en una caja vacía: queda un campo con el foco, en la caja', async () => {
      const c = await rect(V, '[data-caja="c2"]'); await dobleToque({ x: c.cx, y: c.cy });
      const d = await foco(V);
      assert.ok(d.tag === 'TEXTAREA' && /c-edit/.test(d.cls) && d.sel === 'c2', JSON.stringify(d));
    });

    await caso(tag + 'lo que se escribe entra entero (Viaja, con la V que es atajo)', async () => {
      await cdp.send('Input.insertText', { text: 'Viaja' }); await T(150);
      const d = await foco(V);
      assert.strictEqual(d.val, 'Viaja', JSON.stringify(d));
    });

    await caso(tag + 'tocar afuera lo guarda como nombre de la caja', async () => {
      await soltar(V);
      const d = await foco(V);
      assert.strictEqual(d.tit.c2, 'Viaja', JSON.stringify(d.tit));
    });

    await caso(tag + 'doble toque en una caja con nombre: el campo trae el nombre y lo reemplaza entero', async () => {
      const c = await rect(V, '[data-caja="c1"]'); await dobleToque({ x: c.cx, y: c.cy });
      let d = await foco(V);
      assert.ok(d.tag === 'TEXTAREA' && d.val === 'Toma el pedido', JSON.stringify(d));
      await cdp.send('Input.insertText', { text: 'Recibe el pedido' }); await T(150); await soltar(V);
      d = await foco(V);
      assert.strictEqual(d.tit.c1, 'Recibe el pedido', JSON.stringify(d.tit));
    });

    await caso(tag + 'un toque solo elige la caja y no abre la escritura', async () => {
      const c = await rect(V, '[data-caja="c3"]'); await tap({ x: c.cx, y: c.cy }, 700);
      const d = await foco(V);
      assert.ok(d.sel === 'c3' && d.tag !== 'TEXTAREA', JSON.stringify(d));
      await soltar(V);
    });

    await caso(tag + 'dos toques en cajas distintas no abren la escritura', async () => {
      const a = await rect(V, '[data-caja="c1"]'), b = await rect(V, '[data-caja="c3"]');
      await tap({ x: a.cx, y: a.cy }, 110); await tap({ x: b.cx, y: b.cy }, 400);
      const d = await foco(V);
      assert.ok(d.tag !== 'TEXTAREA', JSON.stringify(d));
      await soltar(V);
    });

    await caso(tag + 'el doble toque en la flecha sigue escribiendo su texto (v1525)', async () => {
      const q = await V.fr.evaluate(() => { const p = document.querySelector('#flechas g[data-flecha="c1:0"] .fl'), L = p.getTotalLength(), m = p.getPointAtLength(L / 2), c = p.getScreenCTM(); return { x: m.x * c.a + c.e, y: m.y * c.d + c.f }; });
      await dobleToque({ x: q.x + V.fb.x, y: q.y + V.fb.y });
      const d = await foco(V);
      assert.ok(d.tag === 'INPUT' && /etq-edit/.test(d.cls), JSON.stringify(d));
      await soltar(V);
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

async function mouse(br) {
  const V = await abrir(br, { viewport: { width: 1440, height: 900 } }), { page } = V, tag = '1440 · ';
  try {
    await caso(tag + 'el doble clic en una caja sigue abriendo la escritura en la caja', async () => {
      const c = await rect(V, '[data-caja="c3"]'); await page.mouse.dblclick(c.cx, c.cy); await T(250);
      const d = await foco(V);
      assert.ok(d.tag === 'TEXTAREA' && d.val === 'Cobra', JSON.stringify(d));
      await page.keyboard.type('Cobra todo'); await page.keyboard.press('Enter'); await T(200);
      assert.strictEqual((await foco(V)).tit.c3, 'Cobra todo');
    });
    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

(async () => {
  const br = await pw.chromium.launch();
  try { await ipad(br); await mouse(br); }
  finally { await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
