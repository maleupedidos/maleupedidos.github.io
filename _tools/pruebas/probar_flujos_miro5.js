// Flujos: MIRO, tanda 5 (Tab y Ctrl+flechas, grupos con teclado, Ctrl+B/I/U, listas y links, tiradores del texto,
// escalar, tamaño exacto, meter una caja, barras con teclado, copiar entre pestañas). 6/12/2026.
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
const paso_ = (fr, id) => fr.evaluate(i => JSON.parse(JSON.stringify(S.f.pasos.find(q => q.id === i) || null)), id);
const foco = fr => fr.evaluate(() => document.activeElement === document.body ? 'body' : (document.activeElement.dataset && Object.keys(document.activeElement.dataset)[0]) || document.activeElement.tagName);

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });
  await fr.evaluate(() => { S.f.anotaciones.push({ id: 'T1', tipo: 'texto', pos: { x: 640, y: 760 }, w: 200, texto: 'Nota suelta' }); S.zoomAuto = false; S.zoom = .8; dibujar(); });
  await T(500);
  const c1 = await caja(fr, 'c1');
  await clicEn(page, fr, c1.x + 60, c1.y + 20); await tecla(page, 'Escape');

  // 1. Tab / Shift+Tab recorren; Ctrl+flechas va a la de al lado; Ctrl+Alt+Shift+flecha la suma.
  await tecla(page, 'Tab'); const t1 = await elig(fr); await tecla(page, 'Tab'); const t2 = await elig(fr); await tecla(page, 'Shift+Tab'); const t3 = await elig(fr);
  assert(t1.length === 1 && t2.length === 1 && t1[0] !== t2[0] && t3[0] === t1[0], 'Tab: ' + [t1, t2, t3].join(' / '));
  await tecla(page, 'Escape'); await clicEn(page, fr, c1.x + 60, c1.y + 20);
  await tecla(page, 'Control+ArrowDown'); const cd = await elig(fr);
  await tecla(page, 'Control+ArrowUp'); await tecla(page, 'Control+Alt+Shift+ArrowDown'); const cs = await elig(fr);
  assert(cd.join() === 'c:c2' && cs.join() === 'c:c1,c:c2', 'Ctrl+flechas: ' + cd + ' / ' + cs);
  pasa('Tab / Shift+Tab recorren; Ctrl+↓ va a la de abajo; Ctrl+Alt+Shift+↓ la suma (#46 #47 #56)');

  // 2. Grupo: Ctrl+Shift+↓ entra, Ctrl+Shift+↑ sale, Alt+Fin al último; doble clic + arrastrar mueve uno solo.
  await tecla(page, 'Control+g'); await tecla(page, 'Escape');
  await clicEn(page, fr, c1.x + 60, c1.y + 20); const g0 = await elig(fr);
  await tecla(page, 'Control+Shift+ArrowDown'); const g1 = await elig(fr);
  await tecla(page, 'Alt+End'); const g2 = await elig(fr);
  await tecla(page, 'Control+Shift+ArrowUp'); const g3 = await elig(fr);
  assert(g0.length === 2 && g1.join() === 'c:c1' && g2.join() === 'c:c2' && g3.length === 2, 'grupo con teclado: ' + [g0, g1, g2, g3].join(' / '));
  await tecla(page, 'Escape');
  const c2 = await caja(fr, 'c2'), q = await enPantalla(fr, c2.x + 60, c2.y + 20);
  await page.mouse.dblclick(q.x, q.y); await T(400);
  await fr.evaluate(() => document.activeElement && document.activeElement.blur());
  await arrastrarPlano(page, fr, { x: c2.x + 60, y: c2.y + 20 }, { x: 200, y: 0 });
  const a1 = await caja(fr, 'c1'), a2 = await caja(fr, 'c2');
  assert(a1.x === c1.x && a2.x > c2.x + 150, 'doble clic + arrastrar: c1 ' + c1.x + '→' + a1.x + ', c2 ' + c2.x + '→' + a2.x);
  pasa('grupo: Ctrl+Shift+↓/↑ entra y sale, Alt+Fin va al último; doble clic + arrastrar mueve uno solo (#48 #59 #180 #72 #177)');
  await tecla(page, 'Escape');

  // 3. Ctrl+B / I / U.
  await clicEn(page, fr, 700, 772); await tecla(page, 'Control+b'); await tecla(page, 'Control+i'); await tecla(page, 'Control+u');
  const fm = await fr.evaluate(() => { const e = document.querySelector('#plano div[data-anot="T1"]'), cs = getComputedStyle(e); return { fmt: S.f.anotaciones.find(a => a.id === 'T1').fmt, w: cs.fontWeight, s: cs.fontStyle, d: cs.textDecorationLine }; });
  assert(fm.fmt === 'biu' && fm.w === '700' && fm.s === 'italic' && /underline/.test(fm.d), 'formato: ' + JSON.stringify(fm));
  pasa('Ctrl+B / Ctrl+I / Ctrl+U (#45)');
  await tecla(page, 'Escape');

  // 4. Listas y links.
  await tecla(page, 't'); await clicEn(page, fr, 260, 900);
  await page.keyboard.type('- uno'); await page.keyboard.press('Enter'); await page.keyboard.type('dos'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.type('fin');
  await page.keyboard.press('Control+Enter'); await T(400);
  const li = await fr.evaluate(() => S.f.anotaciones.filter(a => a.tipo === 'texto').pop().texto);
  assert(li === '• uno\n• dos\nfin', 'lista: ' + JSON.stringify(li));
  await clicEn(page, fr, 700, 772); await tecla(page, 'Enter');
  await fr.evaluate(() => { const t = document.querySelector('#plano .a-edit'); t.setSelectionRange(0, 4); const dt = new DataTransfer(); dt.setData('text/plain', 'https://maleu.com.ar'); t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await page.keyboard.press('Control+Enter'); await T(400);
  const ln = await fr.evaluate(() => ({ t: S.f.anotaciones.find(a => a.id === 'T1').texto, a: (document.querySelector('#plano div[data-anot="T1"] a.lnk') || {}).href }));
  assert(ln.t === '[Nota](https://maleu.com.ar) suelta' && /maleu\.com\.ar/.test(ln.a || ''), 'link: ' + JSON.stringify(ln));
  pasa('«- » arranca una lista y Enter en blanco la termina; pegar un link sobre texto marcado lo enlaza (#156 #157)');
  await tecla(page, 'Escape');

  // 5. Texto: borde izquierdo y punto de la letra; Ctrl+Alt+Shift+= agranda; tamaño exacto en el panel.
  await clicEn(page, fr, 700, 772);
  let t = await anot(fr, 'T1');
  const izq = await fr.evaluate(() => { const r = document.querySelector('#plano div[data-anot="T1"] .a-tir.w').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const ifr = await page.locator('#flujosFrame').boundingBox();
  await page.mouse.move(izq.x + ifr.x, izq.y + ifr.y); await page.mouse.down(); await page.mouse.move(izq.x + ifr.x - 48, izq.y + ifr.y, { steps: 8 }); await page.mouse.up(); await T(400);
  let t2b = await anot(fr, 'T1');
  assert(t2b.w > t.w + 40 && t2b.pos.x < t.pos.x - 40 && t2b.pos.x + t2b.w === t.pos.x + t.w, 'borde izquierdo: ' + JSON.stringify([t.pos, t.w, t2b.pos, t2b.w]));
  await clicEn(page, fr, t2b.pos.x + 60, 772);
  const dot = await fr.evaluate(() => { const r = document.querySelector('#plano div[data-anot="T1"] .a-tam').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(dot.x + ifr.x, dot.y + ifr.y); await page.mouse.down(); await page.mouse.move(dot.x + ifr.x + 80, dot.y + ifr.y, { steps: 8 }); await page.mouse.up(); await T(400);
  const tam = (await anot(fr, 'T1')).tam;
  assert(tam > 16, 'el punto no agrandó la letra: ' + tam);
  await tecla(page, 'Escape'); await clicEn(page, fr, 780, 600);
  const k0 = await anot(fr, 'K'); await tecla(page, 'Control+Alt+Shift+Equal'); const k1 = await anot(fr, 'K');
  assert(k1.w === Math.round(k0.w * 1.1) && k1.h === Math.round(k0.h * 1.1), 'Ctrl+Alt+Shift+= : ' + [k0.w, k0.h, k1.w, k1.h]);
  if (await fr.evaluate(() => document.body.classList.contains('der-cerrada'))) await fr.evaluate(() => plegar('der', false));
  await page.frameLocator('#flujosFrame').locator('#editorIn [data-anot-tam="w"]').fill('300'); await page.keyboard.press('Tab'); await T(400);
  assert((await anot(fr, 'K')).w === 300, 'el ancho exacto no quedó');
  pasa('texto: borde izquierdo y punto de la letra (' + tam + ' px); Ctrl+Alt+Shift+= agranda 10 %; ancho exacto en el panel (#87 #57 #90)');
  await tecla(page, 'Escape');

  // 6. Meter una caja en una flecha del proceso.
  await fr.evaluate(() => { S.zoomAuto = false; S.zoom = .8; aplicarZoom(); });
  const n0 = (await fr.evaluate(() => S.f.pasos.length));
  await fr.evaluate(() => seleccionarFlecha('c1:0')); await T(300);
  if (await fr.evaluate(() => document.body.classList.contains('der-cerrada'))) await fr.evaluate(() => plegar('der', false));
  await page.frameLocator('#flujosFrame').locator('#editorIn [data-fl-meter]').click(); await T(600);
  const mc = await fr.evaluate(() => { const c1 = S.f.pasos.find(p => p.id === 'c1'), m = S.f.pasos.find(p => p.id === c1.siguientes[0].a); return { n: S.f.pasos.length, mid: m.id, sig: m.siguientes.map(s => s.a) }; });
  assert(mc.n === n0 + 1 && mc.mid !== 'c2' && mc.sig.join() === 'c2', 'meter una caja: ' + JSON.stringify(mc));
  pasa('«Meter una caja» deja una nueva entre las dos conectadas (#139)');
  await fr.evaluate(() => document.activeElement && document.activeElement.blur()); await tecla(page, 'Escape');

  // 7. Barras con teclado: las flechas recorren los botones; B vuelve al lienzo. Sin nada elegido, las flechas mueven la vista.
  await fr.evaluate(() => document.querySelector('#flota .flota-der button').focus());
  const f0 = await fr.evaluate(() => document.activeElement.outerHTML.slice(0, 40)); await tecla(page, 'ArrowRight'); const f1 = await fr.evaluate(() => document.activeElement.outerHTML.slice(0, 40));
  await tecla(page, 'b'); const f2 = await foco(fr);
  const v0 = await vista(fr); await tecla(page, 'ArrowRight'); await tecla(page, 'ArrowDown'); const v1 = await vista(fr);
  assert(f0 !== f1 && f2 === 'body' && v1.sl > v0.sl && v1.st > v0.st, 'barras y vista con teclado: ' + JSON.stringify({ f0, f1, f2, v0, v1 }));
  pasa('en la barra las flechas recorren y B vuelve al lienzo; sin nada elegido las flechas mueven la vista (#50 #60 #38)');

  // 8. Copiar queda guardado para otro flujo u otra pestaña.
  await clicEn(page, fr, c1.x + 60, c1.y + 20); await tecla(page, 'Control+c');
  const porta = await fr.evaluate(() => !!localStorage.getItem('flujos_porta'));
  assert(porta, 'lo copiado no quedó guardado');
  pasa('lo copiado queda guardado en el aparato para pegarlo en otro flujo o pestaña (#195)');

  assert.deepStrictEqual(errs, [], 'errores de JS: ' + errs.join(' | '));
  await br.close();
  console.log(ok + ' de 8 bien');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
