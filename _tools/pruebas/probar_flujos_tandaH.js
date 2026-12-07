// Flujos: TANDA D (7/12/2026), carriles como un frame de Miro: una caja nunca cambia de carril si no la movés vos. Estirar
// el bloque desde abajo agranda solo el último carril; «+ abajo» deja la caja nueva en el carril de la de arriba (y el carril
// crece); la presentación lee el quién del carril; Sí/No en orden; la flecha L entre dos cajas es una conexión.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_tandaH.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
// Tres carriles de 200 (y 0..600) desde x=0 hasta 1400; c1 en Tadeo, c2 en Lucas, c3 en CRM, c4 afuera (abajo).
const FLOW = { id: 'prueba', titulo: 'Prueba tanda H', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 0, y: 0 }, w: 1400, h: 600, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }, { t: 'CRM', f: 1 }] }],
  pasos: [paso('c1', 'Toma el pedido', 120, 60, ['c2'], 'Tadeo'), paso('c2', 'Arma la bolsa', 420, 260, ['c3'], 'Lucas'), paso('c3', 'Manda el aviso', 720, 460, ['c4'], 'CRM'), paso('c4', 'Cierra', 1700, 800)] };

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

const quienes = fr => fr.evaluate(() => Object.fromEntries(S.f.pasos.map(p => [p.id, [p.quien, (carrilDe(p) || {}).t || '']])));
const centro = (page, fr, sel) => fr.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, sel).then(q => ifrXY(page, q));

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    await fr.evaluate(() => { plegar('der', true); S.zoomAuto = false; S.zoom = .5; S.zoomAplicado = null; aplicarZoom(); }); await T(300);
    // 1 · estirar el bloque desde abajo (+150): crece SOLO el último carril; nadie cambia de responsable.
    const q0 = await quienes(fr);
    await fr.evaluate(() => { anotSeleccionar('pool', true); llevarAVista('c3'); }); await T(400);
    const t = await centro(page, fr, '#plano div[data-anot="pool"] > .c-tir[data-ctir="s"]');
    await page.mouse.move(t.x, t.y); await page.mouse.down();
    for (let k = 1; k <= 6; k++) { await page.mouse.move(t.x, t.y + k * 12.5); await T(30); }
    await page.mouse.up(); await T(500);
    const r1 = await fr.evaluate(() => ({ hs: altosCarriles(anots().find(a => a.carriles)).map(Math.round) }));
    assert.deepStrictEqual(r1.hs.slice(0, 2), [200, 200], 'los carriles de arriba cambiaron: ' + r1.hs);
    assert.ok(r1.hs[2] > 300, 'el último carril no creció: ' + r1.hs);
    assert.deepStrictEqual(await quienes(fr), q0, 'al estirar el bloque cambió el responsable de alguna caja');
    pasa('Estirar el bloque desde abajo agranda solo el último carril (' + r1.hs + '); nadie cambia de responsable');

    // 2 · «+ abajo» en la caja de Lucas: la nueva queda en Lucas, el carril de Lucas crece y CRM baja entero (con su caja).
    await fr.evaluate(() => { const a = anots().find(x => x.carriles); a.carriles[2].f = 200; a.h = 600; cambio(false); dibujar(); }); await T(300);
    await fr.evaluate(() => { seleccionar('c2'); llevarAVista('c2'); }); await T(400);
    const y3 = await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c3').pos.y);
    await page.mouse.click(...Object.values(await centro(page, fr, '#plano [data-caja="c2"] .caja-mas.abajo'))); await T(900);
    await page.keyboard.press('Escape'); await T(200);
    const r2 = await fr.evaluate(y3 => { const n = S.f.pasos[S.f.pasos.length - 1].id === 'c4' ? S.f.pasos.find(p => !['c1', 'c2', 'c3', 'c4'].includes(p.id)) : S.f.pasos.find(p => !['c1', 'c2', 'c3', 'c4'].includes(p.id)); const a = anots().find(x => x.carriles);
      return { n: n && [n.quien, (carrilDe(n) || {}).t], hs: altosCarriles(a).map(Math.round), c3: [S.f.pasos.find(p => p.id === 'c3').pos.y - y3, (carrilDe(S.f.pasos.find(p => p.id === 'c3')) || {}).t], de: S.f.pasos.find(p => p.id === 'c2').siguientes.map(x => x.a).includes(n && n.id) }; }, y3);
    assert.ok(r2.n && r2.n[0] === 'Lucas' && r2.n[1] === 'Lucas' && r2.de, 'la caja nueva no quedó en Lucas: ' + JSON.stringify(r2));
    assert.ok(r2.hs[1] > 200 && r2.hs[2] === 200 && r2.c3[0] === r2.hs[1] - 200 && r2.c3[1] === 'CRM', 'el carril no creció o CRM no bajó entero: ' + JSON.stringify(r2));
    pasa('«+ abajo» en Lucas: la caja nueva queda en Lucas, el carril crece (' + r2.hs + ') y CRM baja entero');

    // 3 · «+ abajo» en la última caja del último carril: queda adentro del bloque, en CRM, y el bloque crece.
    const h3 = await fr.evaluate(() => anots().find(x => x.carriles).h);
    await fr.evaluate(() => { seleccionar('c3'); llevarAVista('c3'); }); await T(400);
    await page.mouse.click(...Object.values(await centro(page, fr, '#plano [data-caja="c3"] .caja-mas.abajo'))); await T(900);
    await page.keyboard.press('Escape'); await T(200);
    const r3 = await fr.evaluate(() => { const ids = S.f.pasos.find(p => p.id === 'c3').siguientes.map(x => x.a), n = S.f.pasos.find(p => ids.includes(p.id) && p.id !== 'c4'); return { n: n && [n.quien, (carrilDe(n) || {}).t], h: anots().find(x => x.carriles).h }; });
    assert.ok(r3.n && r3.n[0] === 'CRM' && r3.n[1] === 'CRM' && r3.h > h3, 'debajo del último carril quedó afuera: ' + JSON.stringify([r3, h3]));
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaH_3.png') });
    pasa('«+ abajo» en el último carril: la caja queda adentro (CRM) y el bloque crece (' + h3 + ' → ' + r3.h + ')');

    // 4 · la presentación dice el responsable del carril aunque la caja tenga guardado otro.
    await fr.evaluate(() => { S.f.pasos.find(p => p.id === 'c2').quien = 'Viejo'; presentar(); }); await T(500);
    const lo = await fr.evaluate(() => { for (let k = 0; k < PRES.orden.length; k++) { presentarIr(k); const c = document.getElementById('presCard'); if (/Arma la bolsa/.test(c.textContent)) return (c.querySelector('.pres-quien') || {}).textContent; } return null; });
    await fr.evaluate(() => salirPresentacion()); await T(300);
    assert.strictEqual(lo, 'Lo hace: Lucas');
    pasa('La presentación dice «Lo hace: Lucas», el del carril, aunque la caja guardara otro');

    // 5 · una caja que sale del bloque pierde el quién que le había puesto el carril.
    await fr.evaluate(() => { const p = S.f.pasos.find(x => x.id === 'c1'); p.pos = { x: 300, y: 1500 }; cambio(false); dibujar(); }); await T(300);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(x => x.id === 'c1').quien), '', 'la caja sacada del bloque conservó el quién del carril');
    pasa('Una caja que sale del bloque pierde el quién que le había puesto el carril');

    // 6 · decisión con una salida sin texto + una rama nueva: la vieja pasa a «Sí» y la nueva es «No».
    await fr.evaluate(() => { const d = S.f.pasos.find(x => x.id === 'c4'); d.forma = 'decision'; d.siguientes = [{ a: 'c1' }]; cambio(false); dibujar(); }); await T(300);
    await fr.evaluate(() => agregarHija('c4')); await T(500); await page.keyboard.press('Escape'); await T(200);
    assert.deepStrictEqual(await fr.evaluate(() => S.f.pasos.find(x => x.id === 'c4').siguientes.map(s => s.si || '')), ['Sí', 'No']);
    pasa('Una rama nueva en una decisión: la salida vieja pasa a «Sí» y la nueva es «No»');

    // 7 · la herramienta L entre dos cajas crea una CONEXIÓN (cuenta para los números y la presentación), no una flecha suelta.
    await fr.evaluate(() => { soltarTodo(); S.zoom = .5; S.zoomAplicado = null; aplicarZoom(); llevarAVista('c2'); }); await T(400);
    const nA = await fr.evaluate(() => anots().length);
    await page.keyboard.press('l'); await T(200);
    await page.mouse.click(...Object.values(await centro(page, fr, '#plano [data-caja="c2"]'))); await T(250);
    await fr.evaluate(() => llevarAVista('c1')); await T(300);
    await page.mouse.click(...Object.values(await centro(page, fr, '#plano [data-caja="c1"]'))); await T(500);
    const r7 = await fr.evaluate(() => ({ con: S.f.pasos.find(p => p.id === 'c2').siguientes.map(s => s.a), anots: anots().length }));
    assert.ok(r7.con.includes('c1') && r7.anots === nA, 'la L no conectó las cajas: ' + JSON.stringify([r7, nA]));
    pasa('La flecha L de una caja a otra queda como conexión del proceso');
    assert.deepStrictEqual(errs, []);
  } finally { await ctx.close(); }
  {
    // 8 · ventana del ERP (1158×645) con el panel abierto, al 100 %: la barra de elegidas no tapa la caja de arriba ni
    //     la barra de abajo (se pone al costado), y el encabezado «Paso 3» va en un renglón.
    const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1158, height: 645 } });
    try {
      await fr.evaluate(() => { plegar('der', false); const ps = S.f.pasos; ps[1].pos = { x: 420, y: 260 }; ps[2].pos = { x: 420, y: 390 }; S.zoomAuto = false; S.zoom = 1; S.zoomAplicado = null; aplicarZoom(); dibujar(); }); await T(300);
      await fr.evaluate(() => llevarAVista('c3')); await T(300);
      await page.mouse.click(...Object.values(await centro(page, fr, '#plano [data-caja="c3"]'))); await T(500);
      const r8 = await fr.evaluate(() => { const ov = (p, q) => Math.max(0, Math.min(p.right, q.right) - Math.max(p.left, q.left)) * Math.max(0, Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top));
        const b = document.getElementById('selbar').getBoundingClientRect(), cajas = [...document.querySelectorAll('#plano [data-caja]')].filter(e => e.dataset.caja !== 'c3').map(e => e.getBoundingClientRect()), barras = [...document.querySelectorAll('#flota .flota-der, #flota .flota-izq > *, .herr')].map(e => e.getBoundingClientRect());
        const t = document.querySelector('.ed-cab b'); return { cajas: cajas.reduce((s, q) => s + ov(b, q), 0), barras: barras.reduce((s, q) => s + ov(b, q), 0), tit: t.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(t).lineHeight) || 24 }; });
      assert.ok(r8.cajas === 0 && r8.barras === 0, 'la barra de elegidas tapa algo: ' + JSON.stringify(r8));
      assert.ok(r8.tit < 30, 'el encabezado del panel va en dos renglones: ' + JSON.stringify(r8));
      await page.screenshot({ path: path.join(os.tmpdir(), 'tandaH_8.png') });
      pasa('Panel abierto en la ventana del ERP: la barra de elegidas no tapa la caja de arriba ni las barras; «Paso 3» en un renglón');

      // 9 · al 30 %, elegir la caja de más abajo deja su «+» de abajo a la vista (no debajo de la barra) y se puede tocar.
      await fr.evaluate(() => { soltarTodo(); plegar('der', true); const ps = S.f.pasos; ps[3].pos = { x: 420, y: 1500 }; S.zoom = .3; S.zoomAplicado = null; aplicarZoom(); dibujar(); }); await T(300);
      await fr.evaluate(() => { const c = document.getElementById('cuerpo'); c.scrollTop = 0; }); await T(200);
      await fr.evaluate(() => seleccionar('c4')); await T(600);
      const r9 = await fr.evaluate(() => { const m = document.querySelector('#plano [data-caja="c4"] .caja-mas.abajo').getBoundingClientRect(), e = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2); return e && e.closest && !!e.closest('.caja-mas.abajo'); });
      assert.ok(r9, 'al 30 % el «+» de abajo de la caja elegida queda tapado');
      pasa('Al 30 %, el «+» de abajo de la caja elegida queda a la vista y se puede tocar');
      assert.deepStrictEqual(errs, []);
    } finally { await ctx.close(); await br.close(); }
  }
  console.log(ok + '/9 OK');
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
