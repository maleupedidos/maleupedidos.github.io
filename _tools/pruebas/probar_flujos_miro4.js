// Flujos: MIRO, tanda 4 (bloquear y proteger, capas, menú «…» y clic derecho, barrita con una sola forma, Filtrar,
// estilo de la flecha libre y copiar/pegar estilo, doble clic en la punta). 6/12/2026.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_miro4.js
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
const paso_ = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.pasos.find(q => q.id === i) || null)), id);
const orden = fr => fr.evaluate(() => S.f.anotaciones.map(a => a.id).join(','));
const hay = (fr, sel) => fr.evaluate(s => !!document.querySelector(s), sel);
async function clicDerecho(page, fr, x, y) { const q = await enPantalla(fr, x, y); await page.mouse.click(q.x, q.y, { button: 'right' }); await T(300); }
const cm = (page, v) => page.frameLocator('#flujosFrame').locator('#ctxMenu [data-cm="' + v + '"]').click();

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await fr.evaluate(() => {
    S.f.anotaciones.push({ id: 'F1', tipo: 'flecha', de: { x: 620, y: 380 }, a: { x: 840, y: 380 }, forma: 'recta', linea: 'solida' },
      { id: 'F2', tipo: 'flecha', de: { x: 620, y: 440 }, a: { x: 840, y: 440 }, forma: 'recta', linea: 'solida' },
      { id: 'T1', tipo: 'texto', pos: { x: 260, y: 560 }, w: 200, texto: 'Uno' }, { id: 'T2', tipo: 'texto', pos: { x: 280, y: 600 }, w: 200, texto: 'Dos' });
    S.zoomAuto = false; S.zoom = 1; dibujar();
  });
  await T(500);
  const c1 = await caja(fr, 'c1');
  await clicEn(page, fr, c1.x + 60, c1.y + 20); await tecla(page, 'Escape');

  // 1. Ctrl+Shift+L bloquea: no se mueve, no se borra, no se escribe; sin tiradores; con candado. Otra vez, desbloquea.
  await clicEn(page, fr, 780, 600); await tecla(page, 'Control+Shift+L');
  let k = await anot(fr, 'K');
  const marca = await fr.evaluate(() => { const e = document.querySelector('#plano div[data-anot="K"]'); return { bloq: e.classList.contains('bloq'), tir: [...e.querySelectorAll('.c-tir')].filter(t => t.offsetWidth).length, badge: getComputedStyle(e, '::after').backgroundImage.slice(0, 20) }; });
  assert(k.bloq === true && marca.bloq && marca.tir === 0 && /url/.test(marca.badge), 'no quedó bloqueada: ' + JSON.stringify({ bloq: k.bloq, marca }));
  await sacarFoto(page, 'flujos_miro4_candado.png');
  await arrastrarPlano(page, fr, { x: 780, y: 600 }, { x: 120, y: 60 });
  await tecla(page, 'Delete'); await page.keyboard.type('xx'); await T(300);
  let k2 = await anot(fr, 'K');
  assert(k2 && k2.pos.x === k.pos.x && k2.pos.y === k.pos.y && k2.titulo === k.titulo, 'la bloqueada cambió: ' + JSON.stringify(k2));
  await clicEn(page, fr, 780, 600); await tecla(page, 'Control+Shift+L');
  assert(!(await anot(fr, 'K')).bloq, 'Ctrl+Shift+L no desbloqueó');
  pasa('Ctrl+Shift+L bloquea (no se mueve, ni se borra, ni se escribe; candado y sin tiradores) y desbloquea (#31 #82 #184)');
  await tecla(page, 'Escape');

  // 2. La barrita con una sola forma: candado, Duplicar y «…». Bloqueada no entra en Ctrl+A.
  await clicEn(page, fr, c1.x + 60, c1.y + 20);
  const sb = await fr.evaluate(() => { const b = document.getElementById('selbar'); return b ? [...b.querySelectorAll('button')].map(x => x.dataset.candado != null ? 'candado' : x.dataset.masMenu != null ? '…' : x.textContent.trim()) : null; });
  assert(sb && sb.includes('candado') && sb.includes('…') && sb.includes('Duplicar'), 'barrita con una: ' + JSON.stringify(sb));
  await page.frameLocator('#flujosFrame').locator('#selbar [data-candado]').click(); await T(300);
  assert((await paso_(fr, 'c1')).bloq === true, 'el candado de la barrita no bloqueó');
  await arrastrarPlano(page, fr, { x: c1.x + 60, y: c1.y + 20 }, { x: 100, y: 0 });
  assert((await paso_(fr, 'c1')).pos.x === c1.x, 'la caja bloqueada se movió');
  await tecla(page, 'Escape'); await tecla(page, 'Control+a');
  const todas = await elig(fr);
  assert(!todas.includes('c:c1') && todas.length > 3, 'Ctrl+A eligió la bloqueada: ' + todas);
  pasa('la barrita aparece con una sola forma (candado, Duplicar, «…»); bloqueada no se arrastra ni entra en Ctrl+A (#229 #237 #71 #181)');

  // 3. «…» con varias: Filtrar deja un solo tipo.
  await page.frameLocator('#flujosFrame').locator('#selbar [data-mas-menu]').click(); await T(300);
  const tipos = await fr.evaluate(() => [...document.querySelectorAll('#ctxMenu [data-filtrar]')].map(b => b.dataset.filtrar));
  await page.frameLocator('#flujosFrame').locator('#ctxMenu [data-filtrar="flecha"]').click(); await T(300);
  const fil = await elig(fr);
  assert(tipos.length >= 3 && fil.join() === 'a:F1,a:F2', 'Filtrar: ' + JSON.stringify({ tipos, fil }));
  pasa('«…» con varias: Filtrar deja solo un tipo (' + tipos.join(', ') + ') (#70 #231 #239)');
  await tecla(page, 'Escape');

  // 4. Clic derecho en el vacío: Desbloquear todo. Protegido (Ctrl+Shift+P) no se desbloquea así.
  await clicEn(page, fr, 280, 580); await tecla(page, 'Control+Shift+P');
  assert((await anot(fr, 'T1')).bloq === 'prot', 'Ctrl+Shift+P no protegió');
  await tecla(page, 'Control+Shift+L');
  assert((await anot(fr, 'T1')).bloq === 'prot', 'Ctrl+Shift+L sacó el protegido');
  await tecla(page, 'Escape'); await clicDerecho(page, fr, 700, 200);
  assert(await hay(fr, '#ctxMenu [data-cm="desbloquear-todo"]'), 'el clic derecho en el vacío no abrió el menú');
  await cm(page, 'desbloquear-todo'); await T(300);
  const tras = { c1: (await paso_(fr, 'c1')).bloq, t1: (await anot(fr, 'T1')).bloq };
  assert(!tras.c1 && tras.t1 === 'prot', 'Desbloquear todo: ' + JSON.stringify(tras));
  await clicEn(page, fr, 280, 580); await tecla(page, 'Control+Shift+P');
  assert(!(await anot(fr, 'T1')).bloq, 'Ctrl+Shift+P no desprotegió');
  pasa('clic derecho en el vacío › Desbloquear todo; el protegido solo sale con Ctrl+Shift+P (#32 #183 #242 #182)');
  await tecla(page, 'Escape');

  // 5. Capas: RePág / AvPág y con Shift un lugar; y desde el clic derecho.
  const o0 = await orden(fr);
  await clicEn(page, fr, 280, 580); await tecla(page, 'PageUp'); const o1 = await orden(fr);
  await tecla(page, 'PageDown'); const o2 = await orden(fr);
  await tecla(page, 'Shift+PageUp'); const o3 = await orden(fr);
  assert(o1.endsWith('T1') && o2.startsWith('T1') && o3.indexOf('T1') > o2.indexOf('T1'), 'capas: ' + [o0, o1, o2, o3].join(' / '));
  await tecla(page, 'Escape'); await clicDerecho(page, fr, 300, 615);
  assert(await hay(fr, '#ctxMenu [data-cm="frente"]'), 'el clic derecho sobre el texto no ofrece el orden');
  await cm(page, 'frente'); await T(400);
  const o4 = await orden(fr);
  assert(o4.endsWith('T2'), 'Traer al frente desde el menú: ' + o4);
  pasa('RePág / AvPág (y con Shift) y el clic derecho ordenan las capas: ' + o0 + ' → ' + o4 + ' (#33 #34 #187 #188 #241)');
  await tecla(page, 'Escape');

  // 6. Flecha libre con estilo (curva, grosor, color, puntas) y copiar/pegar estilo.
  await clicEn(page, fr, 730, 380);
  assert(await fr.evaluate(() => S.anot === 'F1'), 'no eligió F1');
  const opc = (k, v) => page.frameLocator('#flujosFrame').locator('#editorIn [data-anot-set="' + k + '"][data-v="' + v + '"]').click().then(() => T(250));
  if (await fr.evaluate(() => document.body.classList.contains('der-cerrada'))) await fr.evaluate(() => plegar('der', false));
  await opc('forma', 'curva'); await opc('grosor', 'grueso'); await opc('colorL', 'rojo'); await opc('puntas', 'ambas');
  const f1 = await fr.evaluate(() => { const g = document.querySelector('#aflechas g[data-anot="F1"]'), p = g.querySelector('path.fl'); return { d: p.getAttribute('d'), ini: p.getAttribute('marker-start'), st: g.getAttribute('style') }; });
  assert(/Q/.test(f1.d) && f1.ini && /3\.2/.test(f1.st) && /C0392B/i.test(f1.st), 'la flecha no tomó el estilo: ' + JSON.stringify(f1));
  await tecla(page, 'Control+Alt+c'); await tecla(page, 'Escape');
  await clicEn(page, fr, 730, 440); await tecla(page, 'Control+Alt+v');
  const f2 = await anot(fr, 'F2');
  assert(f2.forma === 'curva' && f2.grosor === 'grueso' && f2.colorL === 'rojo' && f2.puntas === 'ambas', 'pegar estilo: ' + JSON.stringify(f2));
  await sacarFoto(page, 'flujos_miro4_flechas.png');
  pasa('flecha libre curva, gruesa, roja y con dos puntas; Ctrl+Alt+C / Ctrl+Alt+V copian el estilo (#124 #126 #127 #52 #197 #132)');

  // 7. Doble clic en una punta: vuelve a recta.
  const pt = await fr.evaluate(() => { const e = document.querySelector('#plano .a-punto'), r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const ifr = await page.locator('#flujosFrame').boundingBox();
  await page.mouse.dblclick(pt.x + ifr.x, pt.y + ifr.y); await T(400);
  assert((await anot(fr, 'F2')).forma === 'recta', 'el doble clic en la punta no la enderezó');
  pasa('doble clic en una punta de la flecha la vuelve a su recorrido (#123)');

  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 7 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
