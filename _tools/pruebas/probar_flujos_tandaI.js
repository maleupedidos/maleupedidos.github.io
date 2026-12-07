// DEPLOY: corre sola
// Flujos: TANDA E del Organizador (7/12/2026, pasada 4 de uso real). «+ abajo» crea SIEMPRE una caja nueva (nunca engancha
// una cercana) y, si la caja ya tenía salida, se mete en el medio (A → nueva → B); Sí antes que No; las puertas de entrada
// (Persona/Inicio) abren la presentación; alinear con una llave girada usa el marco que se ve; el título de la caja va sin
// «· »; una Persona desde «+ Agregar» no cae adentro de los carriles; el PDF dice cuántas hojas baja, las hojas se pisan un
// margen (nada cortado justo en el borde) y trae /ToUnicode (las tildes se copian bien).
// Base simulada en memoria (nunca los datos de Tadeo); mouse real para el «+».
//   node _tools/pruebas/probar_flujos_tandaI.js
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, extra) => Object.assign({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) }, extra || {});
// Carriles de 200 (y 0..600, x 0..1400). c1 → c2; c4 suelta abajo a la derecha con c5 justo debajo y SIN conexión.
const FLOW = { id: 'prueba', titulo: 'Prueba tanda I', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 0, y: 0 }, w: 1400, h: 600, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }, { t: 'CRM', f: 1 }] },
    { id: 'll', tipo: 'caja', titulo: 'Llave', color: 'crema', pos: { x: 1700, y: 300 }, w: 300, h: 40, ang: 90 }],
  pasos: [paso('c1', 'Toma el pedido', 120, 60, ['c2']), paso('c2', 'Arma la bolsa', 420, 260), paso('c4', 'Cierra', 1700, 800), paso('c5', 'Suelta', 1700, 940)] };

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
  return { ctx, page, errs, fr };
}
const T = ms => new Promise(r => setTimeout(r, ms));
let ok = 0, mal = 0;
const caso = async (n, fn) => { try { await fn(); ok++; console.log('PASS ' + n); } catch (e) { mal++; console.log('MAL  ' + n + ' — ' + e.message.split('\n')[0].slice(0, 260)); } };
const ifrXY = async (page, q) => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; };
const centro = (page, fr, sel) => fr.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sel).then(q => ifrXY(page, q));
const masAbajo = async (page, fr, id) => {
  await fr.evaluate(id => { soltarTodo(); seleccionar(id); llevarAVista(id); }, id); await T(400);
  const c = await centro(page, fr, '#plano [data-caja="' + id + '"] .caja-mas.abajo');
  await page.mouse.click(c.x, c.y); await T(900); await page.keyboard.press('Escape'); await T(200);
};

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .6; S.zoomAplicado = null; aplicarZoom(); }); await T(300);

    await caso('P1 · «+ abajo» con una caja suelta justo debajo crea una caja NUEVA (no engancha la de abajo)', async () => {
      const n0 = await fr.evaluate(() => S.f.pasos.length);
      await masAbajo(page, fr, 'c4');
      const r = await fr.evaluate(() => ({ n: S.f.pasos.length, sig: S.f.pasos.find(p => p.id === 'c4').siguientes.map(s => s.a) }));
      assert.ok(r.n === n0 + 1 && r.sig.length === 1 && r.sig[0] !== 'c5', JSON.stringify([n0, r]));
    });

    await caso('P2 · «+ abajo» en una caja que ya tiene salida se mete en el medio: c1 → nueva → c2', async () => {
      await masAbajo(page, fr, 'c1');
      const r = await fr.evaluate(() => { const a = S.f.pasos.find(p => p.id === 'c1').siguientes.map(s => s.a), n = S.f.pasos.find(p => p.id === a[0]); return { a, nSig: n && n.siguientes.map(s => s.a), nPos: n && n.pos, c1: S.f.pasos.find(p => p.id === 'c1').pos }; });
      assert.ok(r.a.length === 1 && r.a[0] !== 'c2' && JSON.stringify(r.nSig) === '["c2"]' && r.nPos.y > r.c1.y, JSON.stringify(r));
    });

    await caso('P3 · el título de la caja va «1 Toma el pedido», sin «· » antes del título', async () => {
      const t = await fr.evaluate(() => document.querySelector('#plano [data-caja="c1"]').textContent);
      assert.ok(/Toma el pedido/.test(t) && !/·\s*Toma el pedido/.test(t), JSON.stringify(t));
    });

    await caso('P3 · una decisión lee Sí antes que No aunque «No» esté guardada primero', async () => {
      const r = await fr.evaluate(() => {
        const f = S.f; f.pasos.push(Object.assign(nuevaCaja('paso'), { id: 'dd', forma: 'decision', titulo: '¿Pagó?', pos: { x: 2200, y: 100 }, siguientes: [{ a: 'dn', si: 'No' }, { a: 'ds', si: 'Sí' }] }),
          Object.assign(nuevaCaja('paso'), { id: 'dn', titulo: 'Reclamar', pos: { x: 2100, y: 300 }, siguientes: [] }), Object.assign(nuevaCaja('paso'), { id: 'ds', titulo: 'Entregar', pos: { x: 2400, y: 300 }, siguientes: [] }));
        cambio(false); dibujar(); const o = ordenLectura(f).map(p => p.id); return { si: o.indexOf('ds'), no: o.indexOf('dn') };
      });
      assert.ok(r.si >= 0 && r.si < r.no, JSON.stringify(r));
    });

    await caso('P2 · la presentación arranca por la puerta de entrada (una Persona sin flechas, dibujada abajo de todo)', async () => {
      const r = await fr.evaluate(() => { S.f.pasos.push(Object.assign(nuevaCaja('persona'), { id: 'pe', titulo: 'Cliente', pos: { x: 120, y: 1400 }, siguientes: [{ a: 'c4' }] })); cambio(false); dibujar(); return ordenLectura(S.f)[0].id; });
      assert.strictEqual(r, 'pe');
    });

    await caso('P2 · alinear con la llave girada 90° usa el marco que se VE (angosto y alto), no el acostado', async () => {
      const r = await fr.evaluate(() => { S.multi = ['c:c4', 'a:ll']; const u = unidadesAlinear().find(x => x.ks.includes('a:ll')), el = document.querySelector('#plano div[data-anot="ll"]'); S.multi = []; return { u: u && { w: Math.round(u.w), h: Math.round(u.h) }, ew: el.offsetWidth, eh: el.offsetHeight }; });
      assert.ok(r.u && Math.abs(r.u.w - r.eh) <= 1 && Math.abs(r.u.h - r.ew) <= 1 && r.u.h > r.u.w, JSON.stringify(r));
    });

    await caso('P3 · una Persona desde «+ Agregar» con la vista en medio de los carriles nace ARRIBA del bloque', async () => {
      await fr.evaluate(() => { soltarTodo(); S.sel = null; llevarAVista('c2'); }); await T(300);
      const r = await fr.evaluate(() => { const c = vistaCentro(), a = anots().find(x => x.carriles); agregarCaja('persona'); const p = S.f.pasos[S.f.pasos.length - 1]; return { c, p: p.pos, forma: formaDe(p), top: a.pos.y }; });
      await page.keyboard.press('Escape'); await T(200);
      assert.ok(r.forma === 'persona' && r.c.y > r.top && r.p.y + 80 <= r.top, JSON.stringify(r));
    });

    await caso('P3 · el menú dice cuántas hojas baja el PDF', async () => {
      const t = await fr.evaluate(() => hojasQueBajan());
      assert.ok(/^(una hoja|\d+ hojas) A[34]$/.test(t), JSON.stringify(t));
    });

    await caso('P3 · un flujo largo en varias hojas: cada hoja pisa a la siguiente (nada queda cortado justo en el borde)', async () => {
      const r = await fr.evaluate(() => { const p = planHojas(9000, 1400); return { cols: p.cols, filas: p.filas, cubre: p.cols * p.aw / p.s - (p.cols - 1) * PDF_PISA, pisa: PDF_PISA }; });
      assert.ok(r.cols > 1 && r.pisa > 0 && r.cubre >= 9000 - 1, JSON.stringify(r));
    });

    await caso('P3 · el PDF trae /ToUnicode (á copia como á) y baja', async () => {
      const r = await fr.evaluate(async () => { soltarTodo(); const okk = await descargarPDF(); if (!okk || !S.ultimoPdf) return { okk }; const t = new TextDecoder('latin1').decode(new Uint8Array(await S.ultimoPdf.arrayBuffer())); return { okk, tu: (t.match(/\/ToUnicode \d+ 0 R/g) || []).length, cmap: /beginbfchar[\s\S]*<E1> <00E1>/.test(t), euro: /<80> <20AC>/.test(t), eof: /%%EOF\s*$/.test(t) }; });
      assert.ok(r.okk && r.tu === 2 && r.cmap && r.euro && r.eof, JSON.stringify(r));
    });

    assert.deepStrictEqual(errs, [], 'errores en la página');
  } finally { await ctx.close(); await br.close(); }
  console.log(mal ? mal + ' MAL de ' + (ok + mal) : ok + ' de ' + ok + ' bien');
  process.exit(mal ? 1 : 0);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
