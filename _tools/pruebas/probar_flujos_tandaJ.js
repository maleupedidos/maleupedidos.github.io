// DEPLOY: corre sola
// Flujos v1531: LAS FLECHAS COMO EN MIRO (Organizador por Tadeo, 7/12/2026: «funciona demasiado mal poner una "flecha"
// adentro de un Flujo» y «¿cómo hago para eliminar esta flecha?»).
//   1. Pasando el mouse por una caja salen sus 4 puntos de conexión; arrastrar uno saca una flecha SÓLIDA con punta.
//   2. Soltada arriba de una caja o a menos de 20 px, se engancha a esa caja.
//   3. Soltada en el vacío abre el menú de creación rápida; sin elegir nada (Escape, clic afuera) la flecha se borra.
//   4. Con la L: clic en la caja A y clic en la caja B = conector.
//   5. Clic sobre una flecha la elige y Supr la borra; la zona para tocarla es de 10 px a cada lado en pantalla, con
//      cualquier zoom (antes, 16 del dibujo: a zoom 60 % eran 5 px).
// En 1440 y 1024 con mouse real, y en el iPad (toques por CDP). Base simulada en memoria: nunca los flujos de Tadeo.
//   node _tools/pruebas/probar_flujos_tandaJ.js
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// c1 → c2 en vertical (la flecha es una raya derecha); c3 y c4 sueltas; una flecha libre que sale de c3.
const FLOW = { id: 'prueba', titulo: 'PRUEBA flechas', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'af', tipo: 'flecha', de: { x: 900, y: 80 }, a: { x: 900, y: 420 }, forma: 'recta', linea: 'solida' }],
  pasos: [paso('c1', 'Toma el pedido', 100, 60, ['c2']), paso('c2', 'Arma la bolsa', 100, 320), paso('c3', 'Cobra', 480, 60), paso('c4', 'Entrega', 480, 320)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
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
  await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); });
  await page.waitForTimeout(300);
  const fb = await page.locator('#flujosFrame').boundingBox();
  return { ctx, page, errs, fr, fb };
}
const T = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const caso = async (n, fn) => { try { await fn(); ok++; console.log('PASS ' + n); } catch (e) { mal++; console.log('MAL  ' + n + ' — ' + e.message.split('\n')[0].slice(0, 260)); } };
// Coordenadas de pantalla (la página de afuera) de un rectángulo del iframe.
const rect = async (V, sel) => { const q = await V.fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }, sel); if (!q) throw new Error('no está ' + sel); return { l: q.l + V.fb.x, t: q.t + V.fb.y, w: q.w, h: q.h, cx: q.l + V.fb.x + q.w / 2, cy: q.t + V.fb.y + q.h / 2 }; };
// El medio de una flecha, en pantalla.
const medioFlecha = async (V, sel) => { const q = await V.fr.evaluate(s => { const p = document.querySelector(s); const L = p.getTotalLength(), m = p.getPointAtLength(L / 2), c = p.getScreenCTM(); return { x: m.x * c.a + c.e, y: m.y * c.d + c.f }; }, sel); return { x: q.x + V.fb.x, y: q.y + V.fb.y }; };
const estado = V => V.fr.evaluate(() => ({ n: S.f.pasos.length, sig: Object.fromEntries(S.f.pasos.map(p => [p.id, p.siguientes.map(s => s.a)])), anots: (S.f.anotaciones || []).map(a => a.id), flSel: S.flSel, anot: S.anot, menu: !!document.querySelector('#menuRapido'), previa: !!document.querySelector('#plano .fl-previa') }));
const limpio = async V => { await V.fr.evaluate(() => { if (typeof cerrarMenuRapido === 'function') cerrarMenuRapido(); soltarTodo(); }); await T(150); };

async function mouse(br, ancho, alto) {
  const V = await abrir(br, { viewport: { width: ancho, height: alto } }), { page, fr } = V, tag = ancho + ' · ';
  try {
    await caso(tag + '1 · pasando el mouse por una caja salen sus 4 puntos de conexión', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(300);
      const vis = await fr.evaluate(() => [...document.querySelectorAll('#plano [data-caja="c3"] .caja-mas')].filter(e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).pointerEvents !== 'none').map(e => e.className.replace('caja-mas ', '')).sort());
      assert.deepStrictEqual(vis, ['abajo', 'arriba', 'izq', 'lado']);
    });

    await caso(tag + '1 · arrastrar el punto de arriba saca una flecha SÓLIDA con punta', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.arriba');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(p.cx + 60, p.cy - 120, { steps: 8 }); await T(100);
      const l = await fr.evaluate(() => { const s = document.querySelector('#plano svg.fl-previa'), l = s && s.querySelector('line'); return l && { solida: s.classList.contains('solida'), dash: getComputedStyle(l).strokeDasharray, punta: l.getAttribute('marker-end'), y1: +l.getAttribute('y1'), cajaY: S.f.pasos.find(q => q.id === 'c3').pos.y + S.off.y }; });
      await page.mouse.up(); await T(300);
      assert.ok(l && l.solida && l.dash === 'none' && l.punta === 'url(#puntaPrev)', JSON.stringify(l));
      assert.ok(Math.abs(l.y1 - l.cajaY) < 2, 'sale del borde de arriba: ' + JSON.stringify(l));
    });

    await caso(tag + '3 · soltada en el vacío abre el menú rápido; Escape la borra y no crea nada', async () => {
      const r = await estado(V);   // el caso anterior la dejó soltada en el vacío
      assert.ok(r.menu && r.previa && r.n === 4, 'menú abierto con la flecha: ' + JSON.stringify(r));
      const formas = await fr.evaluate(() => [...document.querySelectorAll('#menuRapido [data-rapida]')].map(b => b.dataset.rapida));
      assert.ok(formas.length === 8 && formas.includes('decision'), JSON.stringify(formas));
      await page.keyboard.press('Escape'); await T(250);
      const d = await estado(V);
      assert.ok(!d.menu && !d.previa && d.n === 4 && d.sig.c3.length === 0, JSON.stringify(d));
    });

    await caso(tag + '3 · clic afuera del menú también la borra sin crear nada', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.lado');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(p.cx + 140, p.cy - 30, { steps: 8 }); await page.mouse.up(); await T(300);
      assert.ok((await estado(V)).menu, 'menú abierto');
      await page.mouse.click(c.l - 60, c.t + c.h + 90); await T(300);   // vacío, lejos del menú
      const d = await estado(V);
      assert.ok(!d.menu && !d.previa && d.n === 4 && d.sig.c3.length === 0, JSON.stringify(d));
    });

    await caso(tag + '3 · elegir una forma del menú la crea donde terminó la flecha, conectada', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.lado');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(p.cx + 150, p.cy + 10, { steps: 8 }); await page.mouse.up(); await T(300);
      const b = await rect(V, '#menuRapido [data-rapida="decision"]'); await page.mouse.click(b.cx, b.cy); await T(500);
      await page.keyboard.press('Escape'); await T(200);
      const d = await estado(V), nueva = await fr.evaluate(() => { const id = S.f.pasos.find(q => q.id === 'c3').siguientes[0]?.a, p = S.f.pasos.find(q => q.id === id); return p && { forma: p.forma, x: p.pos.x }; });
      assert.ok(d.n === 5 && d.sig.c3.length === 1 && nueva && nueva.forma === 'decision' && nueva.x > 480 + 220, JSON.stringify({ d, nueva }));
      await fr.evaluate(() => { const c3 = S.f.pasos.find(q => q.id === 'c3'), id = c3.siguientes[0].a; c3.siguientes = []; S.f.pasos = S.f.pasos.filter(q => q.id !== id); cambio(false); dibujar(); }); await T(300);
    });

    await caso(tag + '2 · soltada a 15 px de una caja (afuera) se engancha a esa caja', async () => {
      await limpio(V);
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.abajo'), d4 = await rect(V, '#plano [data-caja="c4"]');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(d4.l + d4.w + 15, d4.cy, { steps: 10 }); await T(80);
      const marcada = await fr.evaluate(() => document.querySelector('#plano [data-caja="c4"]').classList.contains('destino'));
      await page.mouse.up(); await T(400);
      const d = await estado(V);
      assert.ok(marcada && d.n === 4 && JSON.stringify(d.sig.c3) === '["c4"]' && !d.menu, JSON.stringify({ marcada, d }));
    });

    await caso(tag + '2 · soltada a 40 px de una caja NO se engancha (abre el menú)', async () => {
      await fr.evaluate(() => { S.f.pasos.find(q => q.id === 'c3').siguientes = []; cambio(false); dibujar(); }); await limpio(V); await T(200);
      const c = await rect(V, '#plano [data-caja="c3"]'); await page.mouse.move(c.cx, c.cy); await T(250);
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.abajo'), d4 = await rect(V, '#plano [data-caja="c4"]');
      await page.mouse.move(p.cx, p.cy); await page.mouse.down(); await page.mouse.move(d4.l + d4.w + 40, d4.cy, { steps: 10 }); await page.mouse.up(); await T(300);
      const d = await estado(V);
      await page.keyboard.press('Escape'); await T(200);
      assert.ok(d.menu && d.sig.c3.length === 0, JSON.stringify(d));
    });

    await caso(tag + '4 · con la L: clic en una caja y clic en otra = conector', async () => {
      await limpio(V);
      await page.keyboard.press('l'); await T(150);
      const a = await rect(V, '#plano [data-caja="c2"]'), b = await rect(V, '#plano [data-caja="c4"]');
      await page.mouse.click(a.cx, a.cy); await T(200); await page.mouse.move(b.cx - 30, b.cy, { steps: 5 }); await T(80);
      const solida = await fr.evaluate(() => !!document.querySelector('#plano svg.fl-previa.solida'));
      await page.mouse.click(b.cx, b.cy); await T(400);
      const d = await estado(V);
      assert.ok(solida && d.sig.c2.includes('c4') && d.anots.length === 1, JSON.stringify({ solida, d }));
      await fr.evaluate(() => { S.f.pasos.find(q => q.id === 'c2').siguientes = []; cambio(false); dibujar(); }); await limpio(V); await T(200);
    });

    await caso(tag + '5 · a zoom 60 %, un clic a 8 px de la flecha la elige y Supr la borra', async () => {
      await limpio(V);
      const m = await medioFlecha(V, '#flechas g[data-flecha="c1:0"] .fl');
      await page.mouse.click(m.x + 8, m.y); await T(250);
      assert.strictEqual((await estado(V)).flSel, 'c1:0', 'elegida');
      await page.keyboard.press('Delete'); await T(300);
      const d = await estado(V);
      assert.ok(d.sig.c1.length === 0 && !d.flSel, JSON.stringify(d));
    });

    await caso(tag + '5 · a 16 px de la flecha ya no la elige (la zona es de ~10 px)', async () => {
      await fr.evaluate(() => { S.f.pasos.find(q => q.id === 'c1').siguientes = [{ a: 'c2' }]; cambio(false); dibujar(); }); await limpio(V); await T(200);
      const m = await medioFlecha(V, '#flechas g[data-flecha="c1:0"] .fl');
      await page.mouse.click(m.x + 16, m.y); await T(250);
      assert.strictEqual((await estado(V)).flSel, null);
    });

    await caso(tag + '5 · a zoom 30 %, a 8 px también la elige (la zona no se achica con el zoom)', async () => {
      await fr.evaluate(() => { S.zoom = .3; S.zoomAplicado = null; aplicarZoom(); }); await limpio(V); await T(300);
      const m = await medioFlecha(V, '#flechas g[data-flecha="c1:0"] .fl');
      await page.mouse.click(m.x + 8, m.y); await T(250);
      const sel = (await estado(V)).flSel;
      await fr.evaluate(() => { S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); }); await limpio(V); await T(300);
      assert.strictEqual(sel, 'c1:0');
    });

    await caso(tag + '5 · la flecha libre: clic a 8 px la elige y Supr la borra', async () => {
      await limpio(V);
      const m = await medioFlecha(V, 'g[data-anot="af"] .fl');
      await page.mouse.click(m.x + 8, m.y); await T(250);
      assert.strictEqual((await estado(V)).anot, 'af', 'elegida');
      await page.keyboard.press('Delete'); await T(300);
      assert.ok(!(await estado(V)).anots.includes('af'));
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

async function ipad(br) {
  const V = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }), { page, fr, ctx } = V, tag = 'iPad · ';
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const tocar = async q => { await toque('touchStart', q.x, q.y); await T(60); await toque('touchEnd'); await T(400); };
  const dedo = async (a, c) => { await toque('touchStart', a.x, a.y); for (let i = 1; i <= 14; i++) { await toque('touchMove', a.x + (c.x - a.x) * i / 14, a.y + (c.y - a.y) * i / 14); await T(16); } await toque('touchEnd'); await T(500); };
  try {
    await caso(tag + '5 · un toque a 12 px de la flecha la elige', async () => {
      const m = await medioFlecha(V, '#flechas g[data-flecha="c1:0"] .fl');
      await tocar({ x: m.x + 12, y: m.y });
      assert.strictEqual((await estado(V)).flSel, 'c1:0');
      await limpio(V);
    });

    await caso(tag + '1+2 · elegida la caja, arrastrar con el dedo su punto de la izquierda hasta otra caja la conecta', async () => {
      const c = await rect(V, '#plano [data-caja="c4"]'); await tocar({ x: c.cx, y: c.cy });
      const p = await rect(V, '#plano [data-caja="c4"] .caja-mas.izq'), d2 = await rect(V, '#plano [data-caja="c2"]');
      await dedo({ x: p.cx, y: p.cy }, { x: d2.cx, y: d2.cy });
      const d = await estado(V);
      assert.ok(JSON.stringify(d.sig.c4) === '["c2"]' && d.n === 4, JSON.stringify(d));
      await fr.evaluate(() => { S.f.pasos.find(q => q.id === 'c4').siguientes = []; cambio(false); dibujar(); }); await limpio(V); await T(200);
    });

    await caso(tag + '3 · con el dedo, soltada en el vacío abre el menú; tocar una forma la crea conectada', async () => {
      const c = await rect(V, '#plano [data-caja="c3"]'); await tocar({ x: c.cx, y: c.cy });
      const p = await rect(V, '#plano [data-caja="c3"] .caja-mas.lado');
      await dedo({ x: p.cx, y: p.cy }, { x: p.cx + 160, y: p.cy + 20 });
      assert.ok((await estado(V)).menu, 'menú abierto');
      const b = await rect(V, '#menuRapido [data-rapida="paso"]'); await tocar({ x: b.cx, y: b.cy });
      const d = await estado(V);
      assert.ok(d.n === 5 && d.sig.c3.length === 1 && !d.menu, JSON.stringify(d));
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

(async () => {
  const br = await pw.chromium.launch();
  try { await mouse(br, 1440, 900); await mouse(br, 1024, 768); await ipad(br); }
  finally { await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
