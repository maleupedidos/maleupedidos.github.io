// DEPLOY: corre sola
// Flujos v1530: «Duplicar» de la barrita flotante (Tadeo, 7/12/2026: «no me deja duplicar», con una caja «ERP» cilindro
// elegida). El clic de la barrita lo atendía un listener en captura que cortaba la propagación y solo sabía de
// [data-multi-duplicar]: el [data-duplicar] de una sola forma (manejador en burbuja) no corría nunca.
// Con mouse real: Duplicar con una caja y con una anotación elegidas; y que el candado y el «···» sigan andando.
// Base simulada en memoria (nunca los flujos de Tadeo).
//   node _tools/pruebas/probar_flujos_duplicar.js
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, extra) => Object.assign({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: [] }, extra || {});
const FLOW = { id: 'prueba', titulo: 'PRUEBA duplicar', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'tx', tipo: 'texto', texto: 'Una nota suelta', pos: { x: 600, y: 300 } }],
  pasos: [paso('c1', 'Toma el pedido', 100, 60), { id: 'erp', forma: 'datos', titulo: 'ERP', texto: '', pos: { x: 100, y: 300 }, siguientes: [] }] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:2}];'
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
const centro = async (V, sel) => { const q = await V.fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); if (!q) throw new Error('no está ' + sel); return { x: q.x + V.fb.x, y: q.y + V.fb.y }; };
const cuenta = V => V.fr.evaluate(() => ({ pasos: S.f.pasos.length, datos: S.f.pasos.filter(p => p.forma === 'datos').length, anots: (S.f.anotaciones || []).length, sel: S.sel, anot: S.anot }));

async function bateria(br, opc, tag) {
  const V = await abrir(br, opc), { page, fr } = V;
  const clic = async q => { if (opc.hasTouch) await page.touchscreen.tap(q.x, q.y); else await page.mouse.click(q.x, q.y); await T(400); };
  try {
    await caso(tag + 'Duplicar con la caja «ERP» (cilindro) elegida crea otra igual', async () => {
      await clic(await centro(V, '#plano [data-caja="erp"]'));
      const a = await cuenta(V); assert.strictEqual(a.sel, 'erp', 'elegida');
      await clic(await centro(V, '#selbar [data-duplicar]'));
      const d = await cuenta(V);
      assert.ok(d.pasos === a.pasos + 1 && d.datos === 2, JSON.stringify({ a, d }));
      const nueva = await fr.evaluate(() => { const p = S.f.pasos.filter(q => q.forma === 'datos').find(q => q.id !== 'erp'); return p && p.titulo; });
      assert.strictEqual(nueva, 'ERP');
    });

    await caso(tag + 'Duplicar con una anotación (texto) elegida crea otra', async () => {
      await fr.evaluate(() => { soltarTodo(); plegar('der', true); }); await T(300);   // duplicar abre el panel, que tapa el dibujo
      await clic(await centro(V, '#plano div[data-anot="tx"]'));
      const a = await cuenta(V); assert.strictEqual(a.anot, 'tx', 'elegida');
      await clic(await centro(V, '#selbar [data-duplicar]'));
      const d = await cuenta(V);
      assert.ok(d.anots === a.anots + 1, JSON.stringify({ a, d }));
    });

    await caso(tag + 'el candado de la barrita bloquea y desbloquea', async () => {
      await fr.evaluate(() => { soltarTodo(); plegar('der', true); }); await T(300);   // duplicar abre el panel, que tapa el dibujo
      await clic(await centro(V, '#plano [data-caja="c1"]'));
      await clic(await centro(V, '#selbar [data-candado]'));
      const b1 = await fr.evaluate(() => bloqueada('c:c1'));
      await clic(await centro(V, '#selbar [data-candado]'));
      const b2 = await fr.evaluate(() => bloqueada('c:c1'));
      assert.ok(b1 === true && b2 === false, JSON.stringify({ b1, b2 }));
    });

    await caso(tag + 'el «···» de la barrita abre el menú', async () => {
      await clic(await centro(V, '#selbar [data-mas-menu]'));
      const m = await fr.evaluate(() => !!document.querySelector('#ctxMenu'));
      await page.keyboard.press('Escape'); await T(150);
      assert.ok(m, 'no abrió #ctxMenu');
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

(async () => {
  const br = await pw.chromium.launch();
  try {
    await bateria(br, { viewport: { width: 1440, height: 900 } }, '1440 · ');
    await bateria(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }, 'iPad · ');
  } finally { await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
