// Flujos: MIRO, tanda 6 (texto que gira, marco de varias, barrita según lo elegido, Ctrl+., Ctrl+Enter, el dedo
// arrastra sin esperar en el iPad, Sumar). 6/12/2026.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_miro3.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de guías con anotaciones', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [
    { id: 'L', tipo: 'llave', pos: { x: 540, y: 60 }, w: 24, h: 200, ang: 0, texto: 'Llave' },
    { id: 'K', tipo: 'caja', pos: { x: 760, y: 520 }, w: 200, h: 120, titulo: 'Zona', color: 'crema' }],
  pasos: [paso('c1', 'El pedido llega al CRM', 260, 120, ['c2']), paso('c2', '¿Quién es?', 260, 320)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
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
const anot = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.anotaciones.find(a => a.id === i))), id);
const caja = (fr, id) => fr.evaluate(i => { const p = S.f.pasos.find(q => q.id === i), e = document.querySelector('#plano [data-caja="' + i + '"]'); return { x: p.pos.x, y: p.pos.y, w: e.offsetWidth, h: e.offsetHeight }; }, id);
const zoom = fr => fr.evaluate(() => S.zoom);
// El punto de la pantalla (página) de un punto del plano.
const enPantalla = async (fr, x, y) => {
  const ifr = await fr.page().locator('#flujosFrame').boundingBox();
  // Si el punto quedó fuera de lo que se ve (o debajo de la barra de abajo), primero se corre la vista.
  const q = await fr.evaluate(([x, y]) => {
    const l = document.getElementById('lienzo'), c = document.getElementById('cuerpo'), L = l.getBoundingClientRect(), C = c.getBoundingClientRect();
    let r = document.getElementById('plano').getBoundingClientRect();
    const px = r.left + (x + S.off.x) * S.zoom, py = r.top + (y + S.off.y) * S.zoom;
    const arr = Math.max(L.top, C.top) + 40, aba = Math.min(L.bottom, C.bottom) - 120, izq = Math.max(L.left, C.left) + 40, der = Math.min(L.right, C.right) - 40;
    if (px < izq || px > der) l.scrollLeft += px - (izq + der) / 2;
    if (py < arr || py > aba) c.scrollTop += py - (arr + aba) / 2;
    r = document.getElementById('plano').getBoundingClientRect();
    return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom };
  }, [x, y]);
  return { x: q.x + ifr.x, y: q.y + ifr.y };
};
async function sacarFoto(page, nombre) { await page.screenshot({ path: path.join(os.tmpdir(), nombre) }); console.log('   foto: ' + path.join(os.tmpdir(), nombre)); }
// Arrastra con el mouse corriendo `d` (en unidades del plano); `mitad` corre en el medio, con el botón apretado.
async function arrastrarPlano(page, fr, desde, d, mitad) {
  const z = await zoom(fr), a = await enPantalla(fr, desde.x, desde.y);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(a.x + d.x * z, a.y + d.y * z, { steps: 16 }); await T(120);
  const r = mitad ? await mitad() : null;
  await page.mouse.up(); await T(400);
  return r;
}
const enVivo = fr => fr.evaluate(() => ({ lineas: [...document.querySelectorAll('#plano .guia-al')].map(e => e.className), marcas: document.querySelectorAll('#plano .distancia').length }));

const elig = fr => fr.evaluate(() => elegidas().slice().sort());
const cuenta = fr => fr.evaluate(() => ({ c: S.f.pasos.length, a: (S.f.anotaciones || []).length }));
async function clicEn(page, fr, x, y) { const q = await enPantalla(fr, x, y); await page.mouse.click(q.x, q.y); await T(300); }
const tecla = async (page, k) => { await page.keyboard.press(k); await T(250); };

const vista = fr => fr.evaluate(() => ({ z: S.zoom, sl: document.getElementById('lienzo').scrollLeft, st: document.getElementById('cuerpo').scrollTop }));
const sel1 = (fr, k) => fr.evaluate(k => setMulti([k]), k);
const centro = async (fr, sel) => { const ifr = await fr.page().locator('#flujosFrame').boundingBox(), r = await fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sel); return r && { x: r.x + ifr.x, y: r.y + ifr.y }; };
async function arrastrar(page, a, b, steps) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: steps || 12 }); await page.mouse.up(); await T(450); }
async function dedo(cdp, a, b) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] }); await T(60);
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 10, y: a.y + (b.y - a.y) * i / 10 }] }); await T(25); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await T(500);
}

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await fr.evaluate(() => {
    S.f.anotaciones.push({ id: 'T1', tipo: 'texto', pos: { x: 640, y: 760 }, w: 200, texto: 'Nota suelta' });
    S.f.anotaciones.push({ id: 'F1', tipo: 'flecha', de: { x: 560, y: 380 }, a: { x: 720, y: 380 } });
    S.zoomAuto = false; S.zoom = .8; dibujar();
  });
  await T(500);

  // 1. El texto gira con el círculo (#95).
  await sel1(fr, 'a:T1'); await T(300);
  const g = await centro(fr, '#plano div[data-anot="T1"] > .a-giro'), c = await centro(fr, '#plano div[data-anot="T1"]');
  assert(g, 'el texto elegido no tiene círculo de girar');
  const ang0 = Math.atan2(g.y - c.y, g.x - c.x), R = Math.hypot(g.x - c.x, g.y - c.y);
  await arrastrar(page, g, { x: c.x + R * Math.cos(ang0 + Math.PI / 3), y: c.y + R * Math.sin(ang0 + Math.PI / 3) }, 16);
  const tAng = (await anot(fr, 'T1')).ang || 0;
  assert(Math.abs(tAng - 60) <= 2, 'el texto giró ' + tAng);
  await fr.evaluate(() => { S.f.anotaciones.find(a => a.id === 'T1').ang = 0; dibujar(); }); await T(300);
  pasa('el texto gira con el círculo, como la llave y la caja (' + tAng + '°) (#95)');

  // 2. Varias elegidas: el marco estira todo junto (#76).
  await fr.evaluate(() => setMulti(['c:c1', 'a:K'])); await T(400);
  const n = await fr.locator('#plano .m-marco .m-tir').count();
  assert.equal(n, 8, 'el marco de varias no tiene 8 tiradores');
  const c1a = await caja(fr, 'c1'), Ka = await anot(fr, 'K');
  const se = await centro(fr, '#plano .m-marco .m-tir[data-mtir="se"]');
  await arrastrar(page, se, { x: se.x + 120, y: se.y + 120 });
  const c1b = await caja(fr, 'c1'), Kb = await anot(fr, 'K');
  assert(c1b.w > c1a.w + 20 && Kb.w > Ka.w + 20 && Kb.pos.x > Ka.pos.x && c1b.x === c1a.x, 'marco: ' + JSON.stringify({ c1a, c1b, Ka: [Ka.pos, Ka.w], Kb: [Kb.pos, Kb.w] }));
  assert.equal((await elig(fr)).join(), 'a:K,c:c1', 'después de estirar siguen elegidas las dos');
  pasa('con varias elegidas, el marco de 8 tiradores las estira juntas (c1 ' + c1a.w + '→' + c1b.w + ', K ' + Ka.w + '→' + Kb.w + ') (#76)');
  await tecla(page, 'Control+z'); await tecla(page, 'Escape');

  // 3. La barrita según lo elegido (#233 #234 #236).
  await sel1(fr, 'c:c1'); await T(300);
  await fr.locator('#selbar [data-bt="forma"]').click(); await fr.locator('#selbar [data-bt-forma="decision"]').click(); await T(400);
  assert.equal(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').forma), 'decision', 'Forma ▾ no cambió la forma');
  await sel1(fr, 'a:K'); await T(300); await fr.locator('#selbar [data-bt-color="azul"]').click(); await T(300);
  assert.equal((await anot(fr, 'K')).color, 'azul', 'el color de la caja');
  await sel1(fr, 'a:T1'); await T(300);
  await fr.locator('#selbar [data-bt="mas"]').click(); await T(250); await fr.locator('#selbar [data-bt="b"]').click(); await T(250); await fr.locator('#selbar [data-bt="lista"]').click(); await T(300);
  const t1 = await anot(fr, 'T1');
  assert(t1.tam === 16 && /b/.test(t1.fmt || '') && t1.texto === '• Nota suelta', 'texto: ' + JSON.stringify(t1));
  await sel1(fr, 'a:F1'); await T(300);
  await fr.locator('#selbar [data-bt="tipo"]').click(); await T(250); await fr.locator('#selbar [data-bt="puntas"]').click(); await T(250);
  await fr.locator('#selbar [data-bt="grosor"]').click(); await T(250); await fr.locator('#selbar [data-bt="color"]').click(); await fr.locator('#selbar [data-bt-color="rojo"]').click(); await T(300);
  const f1 = await anot(fr, 'F1');
  assert(f1.forma === 'codo' && f1.puntas === 'ambas' && f1.grosor === 'grueso' && f1.colorL === 'rojo', 'flecha: ' + JSON.stringify(f1));
  pasa('la barrita cambia según lo elegido: forma del paso, color de la caja, letra/negrita/lista del texto, tipo/puntas/grosor/color de la flecha (#233 #234 #236)');
  await tecla(page, 'Escape');

  // 4. Ctrl+. muestra las flechas de lo elegido (#54); Ctrl+Enter lleva a la barrita (#58).
  await sel1(fr, 'c:c2'); await T(300); await tecla(page, 'Control+Period');
  const cx = await fr.evaluate(() => { const d = document.getElementById('conectores'); return d && d.innerText; });
  assert(cx && /Entrantes \(1\)/i.test(cx) && /Salientes \(0\)/i.test(cx) && /El pedido llega/i.test(cx), 'Ctrl+. : ' + cx);
  await fr.locator('#conectores [data-cx-fl="c1:0"]').click(); await T(300);
  assert.equal(await fr.evaluate(() => S.flSel), 'c1:0', 'clic en la entrante no la eligió');
  await tecla(page, 'Escape'); await sel1(fr, 'c:c2'); await T(300); await tecla(page, 'Control+Enter');
  assert(await fr.evaluate(() => !!(document.activeElement && document.activeElement.closest('#selbar'))), 'Ctrl+Enter no llevó a la barrita');
  pasa('Ctrl+. lista Entrantes / Salientes / Circulares y elige la que se toca; Ctrl+Enter lleva el foco a la barrita (#54 #58)');
  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await ctx.close();

  // 5. iPad: apoyar el dedo en una forma y mover la arrastra sin esperar; el vacío mueve la pantalla; «Sumar» elige de a una.
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  const cdp = await ctx.newCDPSession(page);
  const p0 = await caja(fr, 'c2'), a = await enPantalla(fr, p0.x + 60, p0.y + 20), z = await zoom(fr);
  await dedo(cdp, a, { x: a.x + 160 * z, y: a.y });
  const p1 = await caja(fr, 'c2');
  assert(p1.x > p0.x + 100, 'el dedo no arrastró el paso: ' + p0.x + '→' + p1.x);
  const K0 = await anot(fr, 'K'), b = await enPantalla(fr, K0.pos.x + 100, K0.pos.y + 60);
  await dedo(cdp, b, { x: b.x, y: b.y + 120 * z });
  const K1 = await anot(fr, 'K');
  assert(K1.pos.y > K0.pos.y + 70, 'el dedo no arrastró la anotación: ' + K0.pos.y + '→' + K1.pos.y);
  const v0 = await vista(fr), va = await enPantalla(fr, 40, 700);
  await dedo(cdp, va, { x: va.x - 150, y: va.y - 150 });
  const v1 = await vista(fr);
  assert(v1.sl !== v0.sl || v1.st !== v0.st, 'el vacío ya no mueve la pantalla');
  const q1 = await enPantalla(fr, 320, 140); await page.touchscreen.tap(q1.x, q1.y); await T(400);
  await fr.locator('.herr [data-herr-sumar]').tap(); await T(200);
  const p2 = await caja(fr, 'c2'), q2 = await enPantalla(fr, p2.x + 60, p2.y + 20); await page.touchscreen.tap(q2.x, q2.y); await T(400);
  assert.equal((await elig(fr)).join(), 'c:c1,c:c2', 'Sumar no sumó con el dedo');
  pasa('iPad: el dedo arrastra paso y anotación sin esperar, el vacío mueve la pantalla, y «Sumar» elige de a una (#216 #64)');
  assert.deepStrictEqual(errs, [], 'errores de JS (iPad): ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 5 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
