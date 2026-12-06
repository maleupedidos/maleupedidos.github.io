// Flujos: ATAJOS DE MIRO, tanda 1 (6/12/2026, pedido grande «que se comporte como Miro»). Cada uno sale de la ayuda
// oficial (ver miro-checklist.md). Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_atajos.js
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

const elig = fr => fr.evaluate(() => elegidas().slice().sort());
const cuenta = fr => fr.evaluate(() => ({ c: S.f.pasos.length, a: (S.f.anotaciones || []).length }));
async function clicEn(page, fr, x, y) { const q = await enPantalla(fr, x, y); await page.mouse.click(q.x, q.y); await T(300); }
const tecla = async (page, k) => { await page.keyboard.press(k); await T(250); };

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, fr, errs } = await abrir(br, { viewport: { width: 1366, height: 1000 } });

  // 1. Ctrl+A elige todo (cajas y anotaciones); Esc suelta.
  await clicEn(page, fr, 300, 140); await tecla(page, 'Escape');   // el foco en el lienzo
  await tecla(page, 'Control+a');
  assert.deepEqual(await elig(fr), ['a:K', 'a:L', 'c:c1', 'c:c2'], 'Ctrl+A ' + JSON.stringify(await fr.evaluate(() => [elegidas(), document.activeElement && document.activeElement.tagName, document.hasFocus()])));
  await tecla(page, 'Escape');
  assert.deepEqual(await elig(fr), [], 'Esc suelta');
  pasa('Ctrl+A elige todo; Esc suelta');

  // 2. Flechas mueven de a 1; Shift+flecha de a 10.
  const c1 = await caja(fr, 'c1');
  await clicEn(page, fr, c1.x + 60, c1.y + 20);
  assert.deepEqual(await elig(fr), ['c:c1'], 'c1 elegida');
  await tecla(page, 'ArrowRight'); await tecla(page, 'Shift+ArrowDown');
  const c1b = await caja(fr, 'c1');
  assert(c1b.x === c1.x + 1 && c1b.y === c1.y + 10, 'flechas ' + JSON.stringify([c1, c1b]));
  await tecla(page, 'Control+z'); await tecla(page, 'Control+z');
  pasa('flechas mueven de a 1 y Shift+flecha de a 10 (' + JSON.stringify([c1b.x - c1.x, c1b.y - c1.y]) + ')');

  // 3. Enter edita: el cursor en el nombre.
  await fr.evaluate(() => seleccionar('c1', true)); await T(200);
  await tecla(page, 'Enter'); await T(200);
  assert.equal(await fr.evaluate(() => document.activeElement && document.activeElement.id), 'e_titulo', 'Enter pone el cursor en el nombre');
  await tecla(page, 'Escape');
  await fr.evaluate(() => anotSeleccionar('L')); await T(200);
  await tecla(page, 'Enter');
  assert(await fr.evaluate(() => !!document.querySelector('#plano .a-edit')), 'Enter edita la llave ahí mismo');
  await tecla(page, 'Escape');
  pasa('Enter edita la caja (nombre) y la anotación (ahí mismo)');

  // 4. Alt+flecha duplica al lado; Ctrl+Z la saca.
  await fr.evaluate(() => seleccionar('c1', true)); await T(200);
  const c1c = await caja(fr, 'c1');
  await tecla(page, 'Alt+ArrowRight'); await T(300);
  const nueva = await fr.evaluate(() => { const k = elegidas()[0], p = k && objDe(k); return p && { k, x: p.pos.x, y: p.pos.y, t: p.titulo }; });
  assert(nueva && nueva.k !== 'c:c1' && nueva.x === c1c.x + c1c.w + 40 && nueva.y === c1c.y && nueva.t === 'El pedido llega al CRM', 'Alt+→ ' + JSON.stringify([c1c, nueva]));
  assert.equal((await cuenta(fr)).c, 3);
  await tecla(page, 'Control+z');
  assert.equal((await cuenta(fr)).c, 2, 'Ctrl+Z la saca');
  pasa('Alt+→ duplica a la derecha (x ' + nueva.x + ') y queda elegida la copia');

  // 5. Ctrl+X corta la llave, Ctrl+V la pega.
  await fr.evaluate(() => anotSeleccionar('L')); await T(200);
  await tecla(page, 'Control+x');
  assert.equal((await cuenta(fr)).a, 1, 'cortada');
  await tecla(page, 'Control+v'); await T(300);
  assert.equal((await cuenta(fr)).a, 2, 'pegada');
  pasa('Ctrl+X corta y Ctrl+V pega');

  // 6. Varias: Ctrl+C / Ctrl+V copia las dos cajas con la flecha entre ellas; Backspace las borra.
  await fr.evaluate(() => setMulti(['c:c1', 'c:c2'])); await T(200);
  await tecla(page, 'Control+c'); await tecla(page, 'Control+v'); await T(400);
  const pegadas = await fr.evaluate(() => elegidas().map(k => objDe(k)).map(p => ({ id: p.id, sig: p.siguientes.map(s => s.a) })));
  assert(pegadas.length === 2 && pegadas.some(p => p.sig.length === 1 && pegadas.some(q => q.id === p.sig[0])), 'las copias quedan unidas ' + JSON.stringify(pegadas));
  await tecla(page, 'Backspace'); await T(300);
  assert.equal((await cuenta(fr)).c, 2, 'Backspace las borra');
  pasa('Ctrl+C / Ctrl+V con varias (con su flecha); Backspace borra de una');

  // 7. Alt+arrastrar: el original se queda, la copia va donde se suelta.
  const c2 = await caja(fr, 'c2');
  const a = await enPantalla(fr, c2.x + 60, c2.y + 20), z = await zoom(fr);
  await page.keyboard.down('Alt'); await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(a.x + 300 * z, a.y + 7 * z, { steps: 12 }); await page.mouse.up(); await page.keyboard.up('Alt'); await T(500);
  const c2b = await caja(fr, 'c2'), copia = await fr.evaluate(() => { const p = S.f.pasos.find(q => !['c1', 'c2'].includes(q.id)); return p && { x: p.pos.x, y: p.pos.y, t: p.titulo }; });
  assert(c2b.x === c2.x && c2b.y === c2.y, 'el original no se movió ' + JSON.stringify([c2, c2b]));
  assert(copia && copia.t === '¿Quién es?' && Math.abs(copia.x - (c2.x + 300)) <= 20 && Math.abs(copia.y - c2.y) <= 20, 'la copia donde se soltó ' + JSON.stringify(copia));
  assert.deepEqual(await fr.evaluate(() => S.f.pasos.find(q => q.id === 'c1').siguientes.map(s => s.a)), ['c2'], 'la flecha sigue yendo al original');
  pasa('Alt+arrastrar deja el original y suelta la copia (x ' + copia.x + ')');
  await tecla(page, 'Delete');
  assert.equal((await cuenta(fr)).c, 2, 'Supr borra la caja de una');
  pasa('Supr borra la caja elegida de una (Ctrl+Z la vuelve)');

  // 8. Zoom: Ctrl + / Ctrl − / Ctrl+0; Alt+1 todo; Alt+2 lo elegido.
  await fr.evaluate(() => { S.zoomAuto = false; S.zoom = 1; aplicarZoom(); }); await T(200);
  await tecla(page, 'Control+Equal'); const z1 = await zoom(fr);
  await tecla(page, 'Control+Minus'); await tecla(page, 'Control+Minus'); const z2 = await zoom(fr);
  await tecla(page, 'Control+Digit0'); const z3 = await zoom(fr);
  assert(Math.abs(z1 - 1.2) < .01 && Math.abs(z2 - 1 / 1.2) < .01 && z3 === 1, 'Ctrl ± 0 ' + [z1, z2, z3]);
  await tecla(page, 'Alt+Digit1'); assert(await fr.evaluate(() => S.zoomAuto), 'Alt+1 ajusta');
  await fr.evaluate(() => anotSeleccionar('K')); await T(200);
  await tecla(page, 'Alt+Digit2'); await T(200);
  const foco = await fr.evaluate(() => { const r = document.querySelector('#plano div[data-anot="K"]').getBoundingClientRect(), l = document.getElementById('lienzo').getBoundingClientRect(), c = document.getElementById('cuerpo').getBoundingClientRect(); return { dx: Math.round(r.left + r.width / 2 - (l.left + l.width / 2)), dy: Math.round(r.top + r.height / 2 - (c.top + c.height / 2)), z: S.zoom, w: Math.round(r.width) }; });
  assert(Math.abs(foco.dx) < 30 && Math.abs(foco.dy) < 30 && foco.z > 1.5, 'Alt+2 centra y acerca ' + JSON.stringify(foco));
  pasa('zoom: Ctrl+ (' + z1.toFixed(2) + '), Ctrl− (' + z2.toFixed(2) + '), Ctrl+0 (100 %), Alt+1 todo, Alt+2 la elegida (' + JSON.stringify(foco) + ')');
  await page.screenshot({ path: path.join(os.tmpdir(), 'flujos_atajos.png') });
  assert.deepEqual(errs, [], 'sin errores: ' + errs.join(' | '));
  await br.close();
  console.log('\n' + ok + ' de 9 bien');
  process.exit(ok === 9 ? 0 : 1);
})().catch(e => { console.error('FALLA:', e.message); process.exit(1); });
