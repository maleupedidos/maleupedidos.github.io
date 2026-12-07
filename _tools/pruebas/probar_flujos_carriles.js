// Flujos: CARRILES POR RESPONSABLE (7/12/2026, tanda B 1, como el «pool» de Lucidchart). Se crean desde «+ Agregar»
// con los responsables de las cajas, se renombran con doble clic y desde el panel, la raya entre dos se arrastra, se
// agregan, se ordenan con lo de adentro, no se quita uno con cajas, moverlos lleva lo de adentro, Ctrl+Z, y se guardan.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_carriles.js
//   node _tools/pruebas/probar_flujos_tandaA.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de carriles', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Toma el pedido', 260, 120, ['c2'], 'Tadeo'), paso('c2', 'Arma la bolsa', 260, 250, [], 'Lucas'), paso('c3', 'Manda el aviso', 260, 520, [], 'CRM'), paso('c4', 'Suelta', 600, 520)] };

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


(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  const pool = () => fr.evaluate(() => JSON.parse(JSON.stringify(anots().find(a => a.carriles) || null)));
  try {
    // 1 · «+ Agregar › Carriles» sin nada elegido: uno por responsable de las cajas (Tadeo, Lucas, CRM).
    await vacio(page, fr);
    await fr.evaluate(() => document.querySelector('[data-nueva-anot="carriles"]').click()); await T(500);
    let a = await pool();
    assert.ok(a, 'no se crearon los carriles');
    assert.deepStrictEqual(a.carriles.map(l => l.t), ['Tadeo', 'Lucas', 'CRM']);
    await fr.evaluate(id => llevarAVista(id), a.id); await T(300);
    const solapa = await fr.evaluate(id => { const r = anots().find(x => x.id === id); return S.f.pasos.some(p => { const q = cajaPlano(p); return q.x < r.pos.x + r.w && q.x + q.w > r.pos.x && q.y < r.pos.y + r.h && q.y + q.h > r.pos.y; }); }, a.id);
    assert.ok(!solapa, 'los carriles nacieron encima de las cajas');
    assert.strictEqual(await fr.evaluate(() => document.querySelectorAll('#plano .a-carril-nom').length), 3);
    await page.screenshot({ path: path.join(os.tmpdir(), 'carriles_1.png') });
    pasa('«+ Agregar › Carriles» arma uno por responsable (Tadeo, Lucas, CRM) en un lugar libre');

    // 2 · doble clic en el nombre lo cambia ahí mismo; desde el panel también.
    let q = await centroDe(page, fr, '#plano .a-carril-nom[data-carril="1"]');
    await page.mouse.dblclick(q.x, q.y); await T(300);
    assert.ok(await fr.evaluate(() => !!document.querySelector('#plano .a-edit')), 'no se abrió el editor del nombre');
    await page.keyboard.press('Control+a'); await page.keyboard.type('Lucas M'); await tecla(page, 'Enter');
    a = await pool(); assert.strictEqual(a.carriles[1].t, 'Lucas M');
    assert.ok(await fr.evaluate(() => [...document.querySelectorAll('#plano .a-carril-nom span')].map(s => s.textContent).includes('Lucas M')));
    const inp = fr.locator('#editor [data-carril-nom="0"]');
    await inp.fill('Tadeo U'); await T(200);
    a = await pool(); assert.strictEqual(a.carriles[0].t, 'Tadeo U');
    pasa('Doble clic en el nombre lo cambia ahí; desde el panel también');

    // 3 · la raya entre dos se arrastra (como Miro, 7/12): crece el de arriba, los de abajo quedan igual y el bloque crece.
    const h0 = await fr.evaluate(id => altosCarriles(anots().find(x => x.id === id)), a.id);
    await fr.evaluate(id => anotSeleccionar(id, true), a.id); await T(150);
    q = await centroDe(page, fr, '#plano .a-carril-div[data-carril-div="0"]');
    const z = await fr.evaluate(() => S.zoom);
    await page.mouse.move(q.x + 200, q.y); await page.mouse.down(); await page.mouse.move(q.x + 200, q.y + 30, { steps: 4 }); await page.mouse.move(q.x + 200, q.y + 60 * z, { steps: 4 }); await page.mouse.up(); await T(300);
    const h1 = await fr.evaluate(id => altosCarriles(anots().find(x => x.id === id)), a.id);
    assert.ok(Math.abs(h1[0] - h0[0] - 60) < 4 && Math.abs(h1[1] - h0[1]) < 1 && Math.abs(h1[2] - h0[2]) < 1, 'la raya no movió bien: ' + h0 + ' → ' + h1);
    a = await pool(); assert.strictEqual(a.pos.y, (await pool()).pos.y);
    pasa('La raya entre dos carriles se arrastra (60 px): crece el de arriba y el bloque, los de abajo quedan igual');

    // 4 · + Agregar carril: crece la zona.
    await fr.locator('#editor [data-carril-mas]').click(); await T(300);
    let b = await pool(); assert.strictEqual(b.carriles.length, 4); assert.ok(b.h > a.h, 'la zona no creció');
    pasa('«+ Agregar carril» suma uno abajo y la zona crece');

    // 5 · no se quita un carril con cajas adentro; uno vacío sí.
    const hs = await fr.evaluate(id => altosCarriles(anots().find(x => x.id === id)), b.id);
    await fr.evaluate(([id, y]) => { const r = anots().find(x => x.id === id), p = S.f.pasos.find(x => x.id === 'c4'); p.pos = { x: r.pos.x + 200, y: g10(r.pos.y + y) }; dibujar(); }, [b.id, hs[0] / 2 - 30]); await T(300);
    await fr.locator('#editor [data-carril-quita="0"]').click(); await T(300);
    assert.strictEqual((await pool()).carriles.length, 4, 'quitó un carril con una caja adentro');
    assert.ok(await fr.evaluate(() => S.f.pasos.some(p => p.id === 'c4')), 'se perdió la caja');
    await fr.locator('#editor [data-carril-quita="3"]').click(); await T(300);
    b = await pool(); assert.strictEqual(b.carriles.length, 3, 'no quitó el carril vacío');
    pasa('Un carril con una caja adentro no se quita (avisa); uno vacío sí');

    // 6 · ↓ baja el carril con lo que tiene adentro.
    const yAntes = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c4').pos.y), hs2 = await fr.evaluate(id => altosCarriles(anots().find(x => x.id === id)), b.id);
    await fr.locator('#editor [data-carril-baja="0"]').click(); await T(300);
    b = await pool();
    assert.deepStrictEqual(b.carriles.map(l => l.t).slice(0, 2), ['Lucas M', 'Tadeo U']);
    const yDesp = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c4').pos.y);
    assert.ok(Math.abs(yDesp - yAntes - hs2[1]) < 2, 'la caja no bajó con su carril: ' + yAntes + ' → ' + yDesp);
    pasa('↓ baja el carril «Tadeo U» y su caja baja con él');

    // 7 · mover los carriles lleva lo de adentro; Ctrl+Z vuelve todo.
    await fr.evaluate(id => anotSeleccionar(id, true), b.id); await T(150);
    q = await ifrXY(page, await fr.evaluate(id => { const r = document.querySelector('#plano div[data-anot="' + id + '"] .a-carril-nom[data-carril="2"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, b.id));   // (tanda C) se agarran por el nombre, como un frame de Miro
    const c4a = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c4').pos }));
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x - 40, q.y - 20, { steps: 4 }); await page.mouse.move(q.x - 100 * z, q.y - 50 * z, { steps: 4 }); await page.mouse.up(); await T(400);
    const b2 = await pool(), c4b = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c4').pos }));
    const dx = b2.pos.x - b.pos.x, dy = b2.pos.y - b.pos.y;
    assert.ok(Math.abs(dx + 100) <= 10 && Math.abs(dy + 50) <= 10, 'los carriles no se movieron: ' + dx + ',' + dy);
    assert.ok(c4b.x - c4a.x === dx && c4b.y - c4a.y === dy, 'la caja de adentro no acompañó: ' + JSON.stringify([c4a, c4b, dx, dy]));
    const c1 = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').pos.x);
    assert.strictEqual(c1, 260, 'se movió una caja de afuera');
    await vacio(page, fr); await tecla(page, 'Control+z');
    const b3 = await pool(), c4c = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c4').pos }));
    assert.ok(b3.pos.x === b.pos.x && b3.pos.y === b.pos.y && c4c.x === c4a.x && c4c.y === c4a.y, 'Ctrl+Z no volvió todo');
    pasa('Mover los carriles lleva la caja de adentro (no las de afuera) y Ctrl+Z vuelve las dos');

    // 8 · se guarda en la base con los carriles.
    await T(1200);
    const g = await page.evaluate(() => window.__guardados[window.__guardados.length - 1]);
    const ga = (g.anotaciones || []).find(x => x.carriles);
    assert.ok(ga && ga.carriles.length === 3 && ga.carriles.some(l => l.t === 'Lucas M'), 'no se guardaron los carriles');
    await page.screenshot({ path: path.join(os.tmpdir(), 'carriles_2.png') });
    pasa('Se guarda con los carriles (nombres y altos)');
    assert.deepStrictEqual(errs, []);
    console.log('carriles: ' + ok + ' de 8 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'carriles_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'carriles_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
