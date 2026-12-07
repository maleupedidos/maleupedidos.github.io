// Flujos: los 18 bugs del editor del 5/12/2026 (auditoría del Organizador), con clics reales. Base simulada en memoria.
//   node _tools/pruebas/probar_flujos_bugs.js        (FOTO=ruta.png deja una captura al final)
// El ERP a 1366×768 (el iframe queda ~1302×610, el lugar que le queda al editor en la pantalla de Tadeo) y el iPad (1024×1366).
const fs = require('fs'), assert = require('assert'), path = require('path');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, y, sig) => ({ id, titulo: t, quien: '', estado: 'ok', realidad: '', pantalla: '', registra: '', diferencia: '', verificado: true, pos: { x: 0, y }, siguientes: sig ? [{ a: sig }] : [] });
const FLOW = { id: 'prueba', titulo: 'Busqueda de Productos + entrega Rep. (prueba larga)', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], pasos: [
  paso('p1', 'Llega el pedido', 0, 'p2'), paso('p2', 'Se arma la lista', 140, 'p3'), paso('p3', 'Sale a buscar', 280, 'p4'), paso('p4', 'Vuelve con todo', 420),
  { id: 'v1', forma: 'persona', titulo: 'Proveedor A', texto: '', pos: { x: -400, y: 0 }, siguientes: [] },
  { id: 'v2', forma: 'persona', titulo: 'Proveedor B', texto: '', pos: { x: -400, y: 140 }, siguientes: [] },
  { id: 'v3', forma: 'persona', titulo: 'Proveedor C', texto: '', pos: { x: -400, y: 280 }, siguientes: [] },
  { id: 'n1', forma: 'nota', titulo: 'Categoria A', texto: '', pos: { x: 400, y: 0 }, siguientes: [] }],
  anotaciones: [
    { id: 't1', tipo: 'texto', pos: { x: -400, y: -60 }, w: 200, texto: 'Arriba de A' },
    { id: 'z1', tipo: 'flecha', de: { x: 100, y: 600 }, a: { x: 100, y: 600 }, forma: 'recta', linea: 'solida' },
    { id: 'f1', tipo: 'flecha', de: { id: 'n1', x: 510, y: 30 }, a: { id: 'v2', x: -290, y: 170 }, forma: 'recta', linea: 'solida' }] };

async function abrir(br, opc, extra) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head>' + styles + '<script>let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];window.__conflicto=null;'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:4}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];'
    + 'if(fn==="flujo_guardar_directo"){if(window.__conflicto){f=window.__conflicto;window.__conflicto=null;mt++;return {ok:false,conflicto:true,actualizado_por:"lucas",mtime:mt}}'
    + 'if(String(p.antes)!==String(mt))return {ok:false,conflicto:true,actualizado_por:"x",mtime:mt};f=p.datos;mt++;window.__guardados.push(JSON.parse(JSON.stringify(p.datos)));return {ok:true,mtime:mt,actualizado:new Date().toISOString()}}throw Error(fn)}'
    + '</script></head><body><div class="hdr">Maleu · Flujos</div><div class="pg on" id="p-flujos"><iframe id="flujosFrame" src="/flujos.html#prueba"></iframe></div><div class="statusbar">Estado</div></body></html>';
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('mermaid.min.js')) return r.fulfill({ path: root + '/flujos/node_modules/mermaid/dist/mermaid.min.js', contentType: 'text/javascript' });
    if (u.pathname === '/') return r.fulfill({ body: wrapper, contentType: 'text/html' });
    if (u.pathname === '/flujos.html') return r.fulfill({ path: FLUJOS, contentType: 'text/html' });
    return r.abort();
  });
  await page.goto('http://flujos.test/#prueba');
  await page.frameLocator('#flujosFrame').locator('[data-caja="p1"]').waitFor();
  const fr = page.frames().find(x => x.url().includes('flujos.html'));
  await page.waitForTimeout(500);
  return { ctx, page, fr, errs };
}
let ok = 0;
const pasa = m => { ok++; console.log('PASS ' + m); };
const T = ms => new Promise(r => setTimeout(r, ms));
const vis = (fr, sel) => fr.evaluate(s => { const e = document.querySelector(s), l = document.querySelector('#lienzo').getBoundingClientRect(), c = document.querySelector('#cuerpo').getBoundingClientRect(); if (!e) return null; const r = e.getBoundingClientRect(); return { r: { l: r.left, t: r.top, rr: r.right, b: r.bottom }, v: { l: Math.max(l.left, c.left), t: Math.max(l.top, c.top), rr: Math.min(l.right, c.right), b: Math.min(l.bottom, c.bottom) } }; }, sel);
const adentro = x => x && x.r.l >= x.v.l - 1 && x.r.rr <= x.v.rr + 1 && x.r.t >= x.v.t - 1 && x.r.b <= x.v.b + 1;
const paleta = async (fr, sel) => { await fr.locator('[data-paleta]').click(); await T(150); await fr.locator(sel).click(); await T(400); };

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 768 } });
  const tam = await page.evaluate(() => { const r = document.querySelector('#flujosFrame').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  console.log('iframe', tam.join('×'));

  // 2b. La flecha de largo cero que ya existía se limpia al abrir
  assert.equal(await fr.evaluate(() => (S.f.anotaciones || []).some(a => a.id === 'z1')), false, 'la flecha de largo cero sigue');
  pasa('2b la flecha de largo cero que ya estaba se limpia al abrir');
  // 13. Zoom automático no menos de 45 %
  assert(await fr.evaluate(() => S.zoom) >= 0.45, 'zoom < 45%'); pasa('13 zoom automático ≥ 45 % (' + Math.round(await fr.evaluate(() => S.zoom) * 100) + ' %)');
  // 11. Barra y leyenda en un renglón
  const fl = await fr.evaluate(() => ({ der: document.querySelector('.flota-der').offsetHeight, ley: (document.querySelector('.flota-izq .leyenda') || {}).offsetHeight || 0 }));
  assert(fl.der < 60 && fl.ley < 50, JSON.stringify(fl)); pasa('11 barra (' + fl.der + ' px) y leyenda (' + fl.ley + ' px) en un renglón');
  // 12. El título no se corta
  const ti = await fr.evaluate(() => { const t = document.querySelector('#titulo'); return { sw: t.scrollWidth, cw: t.clientWidth }; });
  assert(ti.sw <= ti.cw + 2, 'título cortado ' + JSON.stringify(ti)); pasa('12 título entero (' + ti.cw + ' px)');
  // 14. La flecha libre dice qué es
  await fr.locator('[data-paleta]').click(); await T(150);
  const ft = await fr.locator('[data-nueva-anot="flecha"]').evaluate(b => b.textContent + ' | ' + b.title);
  assert(/Flecha libre/.test(ft) && /no es parte del proceso/.test(ft), ft); await fr.locator('[data-paleta]').click(); await T(100);
  pasa('14 la flecha libre explica qué es');

  // 5 + 16 + 3. + Agregar › Persona dos veces con una caja elegida: no conecta, nace sin título, a la vista
  await fr.locator('[data-caja="v1"]').click(); await T(300);
  const sigAntes = await fr.evaluate(() => JSON.stringify(S.f.pasos.map(p => [p.id, p.siguientes.map(s => s.a)])));
  await paleta(fr, '[data-nueva-forma="persona"]'); const nA = await fr.evaluate(() => S.sel);
  await paleta(fr, '[data-nueva-forma="persona"]'); const nB = await fr.evaluate(() => S.sel);
  const tras = await fr.evaluate(([a, b]) => ({ sig: JSON.stringify(S.f.pasos.filter(p => p.id !== a && p.id !== b).map(p => [p.id, p.siguientes.map(s => s.a)])), na: S.f.pasos.find(p => p.id === a), nb: S.f.pasos.find(p => p.id === b), entran: S.f.pasos.filter(p => p.siguientes.some(s => s.a === a || s.a === b)).length }), [nA, nB]);
  assert.equal(tras.sig, sigAntes, 'se agregaron flechas'); assert.equal(tras.entran, 0); assert.equal(tras.na.siguientes.length, 0);
  pasa('5 «+ Agregar» con una caja elegida no conecta ni encadena');
  assert.equal(tras.na.titulo, ''); assert.equal(await fr.locator('[data-caja="' + nA + '"] .vacio').textContent(), 'Persona');
  assert.equal(await fr.locator('#e_titulo').getAttribute('placeholder'), 'Persona');
  pasa('16 la caja nueva nace sin título (el relleno se ve en gris)');
  assert(adentro(await vis(fr, '[data-caja="' + nB + '"]')), 'la persona nueva no se ve'); pasa('3a la caja nueva nace a la vista');
  // 18. Escape con el cursor en el nombre suelta la caja
  assert.equal(await fr.evaluate(() => document.activeElement.id), 'e_titulo');
  await page.keyboard.press('Escape'); await T(250);
  assert.equal(await fr.evaluate(() => S.sel), null, 'Escape no soltó'); pasa('18 Escape en el nombre suelta la caja recién creada');
  // 3. Nota sin nada elegido: a la vista, no detrás del panel
  await paleta(fr, '[data-nueva-forma="nota"]'); const nN = await fr.evaluate(() => S.sel);
  await T(300); assert(adentro(await vis(fr, '[data-caja="' + nN + '"]')), 'la nota nació fuera de la vista ' + JSON.stringify(await vis(fr, '[data-caja="' + nN + '"]')));
  pasa('3 la Nota sin nada elegido nace en el medio de lo que se ve');
  await page.keyboard.press('Escape'); await T(200);

  // 15. Texto dos veces: no encimados
  await paleta(fr, '[data-nueva-anot="texto"]'); await page.keyboard.type('uno'); await fr.evaluate(() => document.activeElement.blur()); await T(200);
  await fr.evaluate(() => { S.anot = null; S.sel = null; });
  await paleta(fr, '[data-nueva-anot="texto"]'); await page.keyboard.type('dos'); await fr.evaluate(() => document.activeElement.blur()); await T(200);
  const tx = await fr.evaluate(() => S.f.anotaciones.filter(a => a.tipo === 'texto' && (a.texto === 'uno' || a.texto === 'dos')).map(a => a.pos));
  assert.equal(tx.length, 2); assert(Math.abs(tx[0].x - tx[1].x) >= 24 || Math.abs(tx[0].y - tx[1].y) >= 24, JSON.stringify(tx));
  pasa('15 dos Textos seguidos no nacen encimados');
  await fr.evaluate(() => { S.anot = null; renderEditor(); });

  // 1. Flecha libre: el segundo clic a 25 px de la caja se engancha
  await fr.evaluate(() => { S.sel = null; S.anot = null; renderEditor(); });
  await paleta(fr, '[data-nueva-anot="flecha"]');
  const rn = await fr.locator('[data-caja="n1"]').boundingBox(), rp = await fr.locator('[data-caja="p2"]').boundingBox();
  await fr.locator('[data-caja="n1"]').click({ position: { x: rn.width / 2, y: rn.height / 2 } }); await T(150);
  await page.mouse.click(rp.x + rp.width + 25, rp.y + rp.height / 2); await T(400);   // boundingBox ya viene en coordenadas de la página
  // (7/12) caja → caja con la L es una CONEXIÓN del proceso (como un conector de Miro), no una flecha suelta
  const fa = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'n1').siguientes.map(s => s.a));
  assert.ok(fa.includes('p2'), 'la punta quedó suelta: ' + JSON.stringify(fa)); pasa('1 la flecha de la L se engancha a la caja aunque el clic caiga a 25 px (queda como conexión)');
  // 2. Dos clics en el mismo punto vacío: no nace una flecha de largo cero
  await fr.evaluate(() => { S.anot = null; S.sel = null; renderEditor(); });
  const nAnt = await fr.evaluate(() => S.f.anotaciones.length);
  await paleta(fr, '[data-nueva-anot="flecha"]');
  const fo = await page.evaluate(() => document.querySelector('#flujosFrame').getBoundingClientRect());
  const vac = await fr.evaluate(() => { const l = document.querySelector('#lienzo').getBoundingClientRect(); return { x: l.left + 60, y: l.top + 60 }; });
  await page.mouse.click(fo.left + vac.x, fo.top + vac.y); await T(150); await page.mouse.click(fo.left + vac.x, fo.top + vac.y); await T(300);
  assert.equal(await fr.evaluate(() => S.f.anotaciones.length), nAnt, 'nació una flecha de largo cero');
  assert(await fr.evaluate(() => !!S.nuevaFlecha), 'debería seguir esperando el segundo extremo');
  await fr.locator('[data-anot-cancelar]').click(); await T(150);
  pasa('2 dos clics en el mismo punto no crean una flecha invisible');

  // 4. Borrar una caja se lleva la flecha libre enganchada (f1 va de n1 a v2)
  await fr.locator('[data-caja="v2"]').click(); await T(300);
  await fr.locator('.ed-cab [data-borrar-paso]').click(); await T(100); await fr.locator('.ed-cab [data-borrar-paso]').click(); await T(400);
  assert.equal(await fr.evaluate(() => (S.f.anotaciones || []).some(a => a.tipo === 'flecha' && ((a.de && a.de.id === 'v2') || (a.a && a.a.id === 'v2')))), false);
  pasa('4 borrar una caja se lleva las flechas libres que llegaban a ella');

  // 17. Arrastrar una caja con otra elegida: el panel pasa a la arrastrada, y el encabezado dice el nombre
  await fr.locator('[data-caja="p1"]').click(); await T(300);
  const b3 = await fr.locator('[data-caja="v3"]').boundingBox();
  await page.mouse.move(b3.x + 40, b3.y + 10); await page.mouse.down(); await page.mouse.move(b3.x + 80, b3.y + 60, { steps: 8 }); await page.mouse.up(); await T(500);
  assert(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'v3').pos.y) > -400 + 0, 'no se movió');
  assert.equal(await fr.evaluate(() => S.sel), 'v3', 'el panel sigue en la otra caja');
  assert(/Proveedor C/.test(await fr.locator('.ed-cab b').textContent()), 'el encabezado no dice el nombre');
  pasa('17 mover una caja con otra elegida cambia el panel, y el encabezado dice el nombre');

  // 9. Doble clic en una caja: se escribe ahí mismo, encima de la caja (tanda C, como Miro)
  await fr.evaluate(() => { document.activeElement.blur(); S.sel = null; renderEditor(); });
  await fr.locator('[data-caja="p3"]').dblclick(); await T(300);
  assert.equal(await fr.evaluate(() => [S.sel, (document.activeElement.classList.contains('c-edit') ? 'c-edit' : document.activeElement.id)].join()), 'p3,c-edit'); pasa('9 doble clic en una caja pone el cursor en su nombre, ahí mismo');
  await page.keyboard.press('Escape'); await T(200);

  // 8. Zoom a mano, panel cerrado, clic en una caja del borde derecho: queda a la vista
  await fr.evaluate(() => { plegar('der', true); }); await T(300);
  await fr.locator('[data-zoom="1"]').click(); await fr.locator('[data-zoom="1"]').click(); await T(300);
  await fr.evaluate(() => { const e = document.querySelector('[data-caja="n1"]'), l = document.querySelector('#lienzo'); l.scrollLeft += e.getBoundingClientRect().right - l.getBoundingClientRect().right + 10; }); await T(200);
  await fr.locator('[data-caja="n1"]').click({ force: true }); await T(700);
  assert(adentro(await vis(fr, '[data-caja="n1"]')), 'el panel tapa la caja: ' + JSON.stringify(await vis(fr, '[data-caja="n1"]')));
  pasa('8 con zoom a mano, abrir el panel no tapa la caja elegida');
  await page.keyboard.press('Escape'); await T(150);

  // 6. Acomodar ↓: ninguna caja encima de otra, y el texto «Arriba de A» viaja con Proveedor A
  const ta0 = await fr.evaluate(() => { const a = S.f.anotaciones.find(x => x.id === 't1'), v = S.f.pasos.find(p => p.id === 'v1'); return { dx: a.pos.x - v.pos.x, dy: a.pos.y - v.pos.y }; });
  await fr.locator('[data-acomodar="TD"]').click(); await T(100); await fr.locator('[data-acomodar="TD"]').click(); await T(1500);
  const enc = await fr.evaluate(() => { const r = [...document.querySelectorAll('#plano [data-caja]')].map(e => [e.dataset.caja, e.getBoundingClientRect()]); const out = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1], b = r[j][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push(r[i][0] + '/' + r[j][0]); } return out; });
  assert.deepEqual(enc, [], 'cajas encimadas: ' + enc);
  const ta1 = await fr.evaluate(() => { const a = S.f.anotaciones.find(x => x.id === 't1'), v = S.f.pasos.find(p => p.id === 'v1'); return { dx: a.pos.x - v.pos.x, dy: a.pos.y - v.pos.y }; });
  assert(Math.abs(ta1.dx - ta0.dx) <= 10 && Math.abs(ta1.dy - ta0.dy) <= 10, JSON.stringify([ta0, ta1]));
  pasa('6 Acomodar ↓ no encima cajas y las anotaciones viajan con su caja');
  // 7. Acomodar →: el borde izquierdo del diagrama a la vista
  await fr.locator('[data-acomodar="LR"]').click(); await T(100); await fr.locator('[data-acomodar="LR"]').click(); await T(1500);
  const lr = await fr.evaluate(() => { const e = document.querySelector('#escenario').getBoundingClientRect(), l = document.querySelector('#lienzo').getBoundingClientRect(); return { e: e.left, l: l.left, ew: e.width, lw: l.width }; });
  assert(lr.e >= lr.l - 1 || lr.ew <= lr.lw, JSON.stringify(lr)); pasa('7 Acomodar → arranca por el borde izquierdo (no corta los dos lados)');
  await fr.evaluate(() => deshacer(false)); await fr.evaluate(() => deshacer(false)); await T(400);

  // 10. Conflicto: Lucas guardó otra caja en el medio; mi cambio y el suyo quedan los dos
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const g = JSON.parse(JSON.stringify(window.__guardados.at(-1) || f)); g.pasos.push({ id: 'lucas', forma: 'persona', titulo: 'La de Lucas', texto: '', pos: { x: 800, y: 800 }, siguientes: [] }); window.__conflicto = g; });
  await fr.evaluate(() => { const p = S.f.pasos.find(x => x.id === 'p4'); p.titulo = 'Vuelve con todo (mio)'; cambio(true); });
  await T(2500);
  const fin = await page.evaluate(() => f);
  assert(fin.pasos.some(p => p.id === 'lucas'), 'se perdió la caja de Lucas'); assert(fin.pasos.find(p => p.id === 'p4').titulo === 'Vuelve con todo (mio)', 'se perdió mi cambio');
  assert(await fr.evaluate(() => S.f.pasos.some(p => p.id === 'lucas')), 'la pantalla no muestra la de Lucas');
  pasa('10 si otro guarda en el medio, se juntan las dos versiones (no se tira lo mío ni lo suyo)');
  assert.equal(errs.length, 0, errs.join('\n'));
  if (process.env.FOTO) await page.screenshot({ path: process.env.FOTO });
  await ctx.close();

  // 12 en el iPad: título y «Datos» enteros
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true }));
  const ip = await fr.evaluate(() => { const t = document.querySelector('#titulo'), d = [...document.querySelectorAll('.cab button')].find(b => /Datos/.test(b.textContent)), r = d && d.getBoundingClientRect(); return { sw: t.scrollWidth, cw: t.clientWidth, datos: r ? r.right <= innerWidth + 1 : null }; });
  if (!(ip.sw <= ip.cw + 2)) console.log('DBG', await fr.evaluate(() => { const t = document.querySelector('#titulo'), cs = getComputedStyle(t); return { cab: document.querySelector('.cab').offsetWidth, fila: getComputedStyle(document.querySelector('.cab-fila')).flexWrap, fb: cs.flexBasis, fg: cs.flexGrow, mw: cs.maxWidth, w: cs.width, inner: innerWidth, padre: t.parentElement.className }; }));
  assert(ip.sw <= ip.cw + 2 && ip.datos !== false, JSON.stringify(ip)); pasa('12 en el iPad el título entra y «Datos» no se corta');
  assert.equal(errs.length, 0, errs.join('\n'));
  await ctx.close(); await br.close();
  console.log('TODO VERDE (' + ok + ' comprobaciones)');
})().catch(e => { console.error(e); process.exit(1); });
