// Flujos: guías rosas también con las ANOTACIONES, y tiradores chicos (6/12/2026, pedido 4, «como Miro»).
// Base simulada en memoria (nunca los datos de Tadeo); clics y toques reales.   node _tools/pruebas/probar_flujos_guias_anot.js
//   1. La llave al lado de la caja 1: al arrastrarla sale la línea rosa y se pega al centro de la caja.
//   2. Una caja de paso se pega al borde de una anotación (caja de anotación).
//   3. La caja de anotación se pega al centro de una caja de paso.
//   4. Compu: la llave elegida muestra solo los tiradores de las puntas, chicos (9 px) y fijos en la pantalla a
//      cualquier zoom; el pico de la llave queda a la vista (ningún tirador encima).
//   5. iPad: tiradores dibujados chicos (12 px) pero con 44 px para el dedo; la llave se ve debajo.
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
  const q = await fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom }; }, [x, y]);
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

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });

  // 1. La llave al lado de la caja 1: queda 6 por debajo del centro y se pega justo al centro, con la línea rosa.
  const c1 = await caja(fr, 'c1'), L0 = await anot(fr, 'L');
  const objetivo = c1.y + c1.h / 2 + 6 - L0.h / 2;
  const vivo = await arrastrarPlano(page, fr, { x: L0.pos.x + 12, y: L0.pos.y + 30 }, { x: -6, y: objetivo - L0.pos.y }, async () => { const v = await enVivo(fr); await sacarFoto(page, 'flujos_guia_llave.png'); return v; });
  const L1 = await anot(fr, 'L');
  assert(Math.abs(L1.pos.y + L1.h / 2 - (c1.y + c1.h / 2)) < 0.01, 'el centro de la llave quedó en el centro de la caja ' + JSON.stringify({ L1, c1 }));
  assert(vivo.lineas.some(c => /guia-al h/.test(c)), 'sale la línea rosa horizontal ' + JSON.stringify(vivo));
  assert.equal(await fr.evaluate(() => document.querySelectorAll('#plano .guia-al,#plano .distancia').length), 0, 'al soltar se van las guías');
  await fr.page().waitForFunction(() => window.__guardados.length >= 1 && window.__guardados.at(-1).anotaciones.find(a => a.id === 'L').pos.y !== 60, null, { timeout: 8000 }).catch(() => assert.fail('se guardó'));
  pasa('la llave se pega al centro de la caja 1 (y ' + L1.pos.y + '), con la línea rosa mientras se arrastra');

  // 2. La caja 2 se pega al borde izquierdo de la caja de anotación K.
  const c2 = await caja(fr, 'c2'), K = await anot(fr, 'K');
  const vivo2 = await arrastrarPlano(page, fr, { x: c2.x + 60, y: c2.y + 20 }, { x: K.pos.x + 5 - c2.x, y: 0 }, () => enVivo(fr));
  const c2b = await caja(fr, 'c2');
  assert.equal(c2b.x, K.pos.x, 'la caja de paso se pegó al borde de la anotación ' + JSON.stringify({ c2b, K: K.pos }));
  assert(vivo2.lineas.some(c => /guia-al v/.test(c)), 'línea vertical ' + JSON.stringify(vivo2));
  pasa('una caja de paso se pega a una anotación (x ' + c2b.x + ')');

  // 3. La caja de anotación se pega al centro (en x) de la caja 1.
  const K0 = await anot(fr, 'K'), cx = c1.x + c1.w / 2;
  await arrastrarPlano(page, fr, { x: K0.pos.x + 100, y: K0.pos.y + 60 }, { x: cx - K0.w / 2 + 5 - K0.pos.x, y: 0 });
  const K1 = await anot(fr, 'K');
  assert(Math.abs(K1.pos.x + K1.w / 2 - cx) < 0.01, 'K centrada con la caja 1 ' + JSON.stringify({ K1, cx }));
  pasa('la caja de anotación se pega al centro de la caja 1');

  // 4. Tiradores en la compu: la llave angosta muestra solo sus dos puntas; chicos y fijos en la pantalla.
  await fr.evaluate(() => anotSeleccionar('L')); await T(300);
  const tir = () => fr.evaluate(() => [...document.querySelectorAll('#plano div[data-anot="L"] > .c-tir')].filter(e => getComputedStyle(e).display !== 'none').map(e => { const r = e.getBoundingClientRect(); return { d: e.dataset.ctir, w: Math.round(r.width * 10) / 10 }; }));
  const t1 = await tir();
  assert.deepEqual(t1.map(t => t.d).sort(), ['n', 's'], 'solo las puntas ' + JSON.stringify(t1));
  assert(t1.every(t => Math.abs(t.w - 9) < 0.6), '9 px en la pantalla ' + JSON.stringify(t1));
  const pico = await fr.evaluate(() => { const e = document.querySelector('#plano div[data-anot="L"]'), r = e.getBoundingClientRect(), x = r.right - 3, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return t && !t.closest('.c-tir') && !!t.closest('div[data-anot="L"]'); });
  assert(pico, 'el pico de la llave no queda tapado');
  await fr.evaluate(() => { S.zoomAuto = false; S.zoom = .5; aplicarZoom(); }); await T(200);
  const t2 = await tir();
  assert(t2.every(t => Math.abs(t.w - 9) < 0.6), 'a 50 % siguen de 9 px ' + JSON.stringify(t2));
  await fr.evaluate(() => { S.zoom = 2; aplicarZoom(); }); await T(200);
  const t3 = await tir();
  assert(t3.every(t => Math.abs(t.w - 9) < 0.6) && t3.length === 8, 'a 200 % la llave ya no es chica: 8 tiradores de 9 px ' + JSON.stringify(t3));
  await fr.evaluate(() => { S.zoom = 1; aplicarZoom(); anotSeleccionar('K'); }); await T(200);
  const tk = await fr.evaluate(() => [...document.querySelectorAll('#plano div[data-anot="K"] > .c-tir')].filter(e => getComputedStyle(e).display !== 'none').length);
  assert.equal(tk, 8, 'la caja de anotación grande, sus 8');
  assert.deepEqual(errs, [], 'sin errores en compu: ' + errs.join(' | '));
  pasa('compu: llave con solo sus 2 puntas (8 al acercarse), 9 px a 50 %, 100 % y 200 %; el pico se ve');
  await ctx.close();

  // 5. iPad: dibujados chicos, 44 px para el dedo, la llave a la vista.
  ({ ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: false }));
  await fr.locator('#plano div[data-anot="L"] svg').tap({ force: true }); await T(400);
  assert.equal(await fr.evaluate(() => S.anot), 'L', 'iPad: elegida con el dedo');
  const ip = await fr.evaluate(() => {
    const L = document.querySelector('#plano div[data-anot="L"]'), vis = [...L.querySelectorAll(':scope > .c-tir')].filter(e => getComputedStyle(e).display !== 'none');
    const n = L.querySelector(':scope > .c-tir[data-ctir="n"]'), r = n.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const area = [[20, 0], [-20, 0], [0, -20]].every(([dx, dy]) => document.elementFromPoint(cx + dx, cy + dy) === n);
    const R = L.getBoundingClientRect(), t = document.elementFromPoint(R.right - 3, R.top + R.height / 2);
    return { vis: vis.map(e => e.dataset.ctir).sort(), w: Math.round(r.width * 10) / 10, area, pico: !!t && !t.closest('.c-tir') };
  });
  assert.deepEqual(ip.vis, ['n', 's'], 'iPad: solo las puntas ' + JSON.stringify(ip));
  assert(Math.abs(ip.w - 12) < 0.8, 'iPad: dibujado de 12 px ' + JSON.stringify(ip));
  assert(ip.area, 'iPad: 44 px para el dedo ' + JSON.stringify(ip));
  assert(ip.pico, 'iPad: el pico de la llave se ve ' + JSON.stringify(ip));
  await sacarFoto(page, 'flujos_tiradores_ipad.png');
  assert.deepEqual(errs, [], 'sin errores en iPad: ' + errs.join(' | '));
  pasa('iPad: tiradores de 12 px dibujados con 44 px de toque, solo las puntas; la llave se ve');
  await br.close();
  console.log('\n' + ok + ' de 5 bien');
  process.exit(ok === 5 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
