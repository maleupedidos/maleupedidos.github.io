// DEPLOY: corre sola
// Flujos v1532, tanda K (Organizador por Tadeo, 7/12/2026, pasada 5 de uso real). Los tres P1, copiando a Miro:
//   1. La raya entre dos carriles tapaba la flecha que la cruza: un clic ahí no la elegía y arrastrar estiraba el carril.
//      Ahora la flecha va por encima; la raya se agarra donde no hay flecha (y eso tiene que seguir andando).
//   2. Con una caja elegida, la L le ponía «l» de nombre. Ningún atajo de una letra escribe en lo elegido; con una caja
//      elegida la L arranca la flecha desde ella. Las letras que no son atajo siguen arrancando a escribir.
//   3. En el iPad, una flecha elegida no se podía borrar con el dedo. Ahora sale su barrita (#selbar): Texto, Borrar, «···».
// En 1440 con mouse real y en el iPad (toques por CDP). Base simulada en memoria: nunca los flujos de Tadeo.
//   node _tools/pruebas/probar_flujos_tandaK.js            (FLUJOS_HTML=<otro flujos.html> para probar otra versión)
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Dos carriles (Tadeo arriba, Lucas abajo; la raya en y=200). c1 → c2 baja derecho cruzando la raya; c3 → c4 baja en L.
const FLOW = { id: 'prueba', titulo: 'PRUEBA carriles', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'car', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 40, y: 20 }, w: 1000, h: 360, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }] }],
  pasos: [paso('c1', 'Toma el pedido', 150, 60, ['c2']), paso('c2', 'Arma la bolsa', 150, 260), paso('c3', 'Cobra', 480, 60, ['c4']), paso('c4', 'Entrega', 720, 260)] };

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
const rect = async (V, sel) => { const q = await V.fr.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }, sel); if (!q) throw new Error('no está ' + sel); return { l: q.l + V.fb.x, t: q.t + V.fb.y, w: q.w, h: q.h, cx: q.l + V.fb.x + q.w / 2, cy: q.t + V.fb.y + q.h / 2 }; };
// El punto de la flecha que cruza la raya entre carriles (la altura del medio de la raya), en pantalla.
const cruce = async (V, clave) => {
  const q = await V.fr.evaluate(k => {
    const p = document.querySelector('#flechas g[data-flecha="' + k + '"] .fl'), r = document.querySelector('#plano .a-carril-div[data-carril-div="0"]').getBoundingClientRect(), y = r.top + r.height / 2;
    const L = p.getTotalLength(), c = p.getScreenCTM(); let mejor = null;
    for (let i = 0; i <= 400; i++) { const m = p.getPointAtLength(L * i / 400), sx = m.x * c.a + c.e, sy = m.y * c.d + c.f; if (sx < r.left + 10 || sx > r.right - 10) continue; const d = Math.abs(sy - y); if (!mejor || d < mejor.d) mejor = { x: sx, y: sy, d }; }
    return mejor;
  }, clave);
  if (!q || q.d > 1.5) throw new Error('la flecha ' + clave + ' no cruza la raya: ' + JSON.stringify(q));
  return { x: q.x + V.fb.x, y: q.y + V.fb.y };
};
const estado = V => V.fr.evaluate(() => ({ n: S.f.pasos.length, sig: Object.fromEntries(S.f.pasos.map(p => [p.id, p.siguientes.map(s => s.a)])), tit: Object.fromEntries(S.f.pasos.map(p => [p.id, p.titulo])), flSel: S.flSel, sel: S.sel, nueva: S.nuevaFlecha ? (S.nuevaFlecha.de && S.nuevaFlecha.de.id) || 'sin-origen' : null, altos: (typeof altosCarriles === 'function' ? altosCarriles(S.f.anotaciones.find(a => a.id === 'car')) : []).map(Math.round), barra: [...document.querySelectorAll('#selbar button')].filter(b => b.offsetParent && getComputedStyle(document.querySelector('#selbar')).visibility !== 'hidden').map(b => b.textContent.trim()), menu: [...document.querySelectorAll('#ctxMenu [data-cm]')].map(b => b.dataset.cm) }));
const limpio = async V => { await V.fr.evaluate(() => { if (S.nuevaFlecha) { S.nuevaFlecha = null; pintarAyudaFlecha(); } const m = document.querySelector('#ctxMenu'); if (m) m.remove(); soltarTodo(); }); await T(150); };
const reponer = async V => { await V.fr.evaluate(F => { herramienta('v'); document.body.classList.remove('con-espacio');   // la «h» deja la mano puesta
    const viejo = S.f.anotaciones.find(a => a.id === 'car'); Object.assign(viejo, JSON.parse(JSON.stringify(F.anotaciones[0]))); S.f.pasos = JSON.parse(JSON.stringify(F.pasos)); cambio(false); dibujar(); }, FLOW); await T(300); await limpio(V); };

async function mouse(br) {
  const V = await abrir(br, { viewport: { width: 1440, height: 900 } }), { page, fr } = V, tag = '1440 · ';
  try {
    for (const k of ['c1:0', 'c3:0']) {
      await caso(tag + '1 · un clic justo donde la flecha ' + k + ' cruza la raya la elige', async () => {
        await limpio(V); const m = await cruce(V, k);
        await page.mouse.click(m.x, m.y); await T(250);
        assert.strictEqual((await estado(V)).flSel, k);
      });
    }

    await caso(tag + '1 · arrastrar desde el cruce NO estira el carril', async () => {
      await limpio(V); const antes = (await estado(V)).altos, m = await cruce(V, 'c1:0');
      await page.mouse.move(m.x, m.y); await page.mouse.down(); await page.mouse.move(m.x, m.y + 30, { steps: 6 }); await page.mouse.up(); await T(300);
      const d = await estado(V);
      assert.deepStrictEqual(d.altos, antes, 'los carriles no cambian de alto');
      await reponer(V);
    });

    await caso(tag + '1 · la raya se sigue agarrando donde no hay flecha (estira el carril de arriba)', async () => {
      await limpio(V); const antes = (await estado(V)).altos, r = await rect(V, '#plano .a-carril-div[data-carril-div="0"]');
      const x = r.l + r.w - 40;   // lejos de las dos flechas
      await page.mouse.move(x, r.cy); await page.mouse.down(); await page.mouse.move(x, r.cy + 30, { steps: 6 }); await page.mouse.up(); await T(300);
      const d = await estado(V);
      assert.ok(d.altos[0] > antes[0] + 20, JSON.stringify({ antes, despues: d.altos }));
      await reponer(V);
    });

    await caso(tag + '2 · con una caja elegida, la L no le toca el nombre y arranca la flecha desde ella', async () => {
      await limpio(V); const c = await rect(V, '#plano [data-caja="c2"]');
      await page.mouse.click(c.cx, c.cy); await T(200);
      await page.keyboard.press('l'); await T(200);
      const d = await estado(V);
      assert.ok(d.tit.c2 === 'Arma la bolsa' && d.nueva === 'c2', JSON.stringify({ tit: d.tit.c2, nueva: d.nueva }));
      const b = await rect(V, '#plano [data-caja="c4"]'); await page.mouse.click(b.cx, b.cy); await T(400);
      const e = await estado(V);
      assert.ok(e.sig.c2.includes('c4') && e.tit.c2 === 'Arma la bolsa', JSON.stringify(e.sig));
      await reponer(V);
    });

    for (const k of ['r', 'o', 's', 'v', 'h', 'g', 't', 'L']) {
      await caso(tag + '2 · con una caja elegida, la tecla «' + k + '» no escribe en la caja', async () => {
        await limpio(V); const c = await rect(V, '#plano [data-caja="c2"]');
        await page.mouse.click(c.cx, c.cy); await T(200);
        await page.keyboard.press(k === 'L' ? 'Shift+L' : k); await T(250);
        const d = await estado(V); await page.keyboard.press('Escape'); await T(100);
        await reponer(V);
        assert.strictEqual(d.tit.c2, 'Arma la bolsa');
      });
    }

    await caso(tag + '2 · con una caja elegida, la R pone un paso nuevo al lado (como sin nada elegido)', async () => {
      await limpio(V); const c = await rect(V, '#plano [data-caja="c2"]');
      await page.mouse.click(c.cx, c.cy); await T(200);
      await page.keyboard.press('r'); await T(400);
      const d = await estado(V); await page.keyboard.press('Escape'); await reponer(V);
      assert.ok(d.n === 5 && d.tit.c2 === 'Arma la bolsa', JSON.stringify({ n: d.n, tit: d.tit.c2 }));
    });

    await caso(tag + '2 · una letra que NO es atajo sigue arrancando a escribir el nombre (como en Miro)', async () => {
      await limpio(V); const c = await rect(V, '#plano [data-caja="c2"]');
      await page.mouse.click(c.cx, c.cy); await T(200);
      await page.keyboard.press('a'); await T(300);
      const v = await fr.evaluate(() => { const t = document.querySelector('#e_titulo'); return t && t.value; });
      await fr.evaluate(() => document.activeElement && document.activeElement.blur()); await reponer(V);
      await fr.evaluate(() => plegar('der', true)); await T(200);
      assert.strictEqual(v, 'a');
    });

    await caso(tag + '3 · elegida una flecha, sale su barrita con Texto, Borrar y «···»', async () => {
      await limpio(V); const m = await cruce(V, 'c3:0');
      await page.mouse.click(m.x, m.y); await T(300);
      const d = await estado(V);
      assert.ok(d.flSel === 'c3:0' && d.barra.includes('Borrar') && d.barra.includes('Texto') && d.barra.some(t => t.includes('·')), JSON.stringify(d.barra));
    });

    await caso(tag + '3 · el «···» de la flecha trae su menú (texto, enderezar, borrar) y Borrar la borra', async () => {
      const b = await rect(V, '#selbar [data-mas-menu]'); await page.mouse.click(b.cx, b.cy); await T(250);
      const d = await estado(V);
      assert.deepStrictEqual(d.menu, ['fl-texto', 'fl-enderezar', 'borrar']);
      const x = await rect(V, '#ctxMenu [data-cm="borrar"]'); await page.mouse.click(x.cx, x.cy); await T(300);
      const e = await estado(V);
      assert.ok(e.sig.c3.length === 0 && !e.flSel && !e.barra.length, JSON.stringify(e));
      await reponer(V);
    });

    await caso(tag + '3 · clic derecho en una flecha: la elige y abre su menú', async () => {
      await limpio(V); const m = await cruce(V, 'c1:0');
      await page.mouse.click(m.x, m.y, { button: 'right' }); await T(250);
      const d = await estado(V); await limpio(V);
      assert.ok(d.flSel === 'c1:0' && d.menu.includes('fl-enderezar'), JSON.stringify(d));
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

async function ipad(br) {
  const V = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }), { page, fr, ctx } = V, tag = 'iPad · ';
  const cdp = await ctx.newCDPSession(page);
  const toque = (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const tocar = async q => { await toque('touchStart', q.x, q.y); await T(60); await toque('touchEnd'); await T(400); };
  try {
    await caso(tag + '1 · un toque donde la flecha cruza la raya la elige', async () => {
      const m = await cruce(V, 'c1:0'); await tocar(m);
      assert.strictEqual((await estado(V)).flSel, 'c1:0');
    });

    await caso(tag + '3 · la flecha elegida muestra la barrita con Borrar', async () => {
      const d = await estado(V);
      assert.ok(d.barra.includes('Borrar'), JSON.stringify(d.barra));
    });

    await caso(tag + '3 · tocar Borrar con el dedo la borra', async () => {
      const b = await rect(V, '#selbar [data-fl-sb-borrar]'); await tocar({ x: b.cx, y: b.cy });
      const d = await estado(V);
      assert.ok(d.sig.c1.length === 0 && !d.flSel && !d.barra.length, JSON.stringify(d));
      await reponer(V);
    });

    await caso(tag + '3 · también desde «···» › Borrar', async () => {
      const m = await cruce(V, 'c3:0'); await tocar(m);
      const b = await rect(V, '#selbar [data-mas-menu]'); await tocar({ x: b.cx, y: b.cy });
      const x = await rect(V, '#ctxMenu [data-cm="borrar"]'); await tocar({ x: x.cx, y: x.cy });
      const d = await estado(V);
      assert.ok(d.sig.c3.length === 0 && !d.flSel, JSON.stringify(d));
      await reponer(V);
    });

    assert.deepStrictEqual(V.errs, [], 'errores en la página');
  } finally { await V.ctx.close(); }
}

(async () => {
  const br = await pw.chromium.launch();
  try { await mouse(br); await ipad(br); }
  finally { await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
