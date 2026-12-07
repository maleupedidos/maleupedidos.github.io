// Flujos: COMENTARIOS EN UNA CAJA (7/12/2026, tanda B 4, como los de Miro). Clic derecho › Comentar, Enter manda,
// responder, el globito con la cantidad sin resolver, tocar el globito no agarra la caja, Resolver / Reabrir / Borrar lo
// propio, el panel de la caja y «Datos» los muestran, se guardan con el flujo y el historial dice «comentó».
// Base simulada en memoria (nunca los datos de Tadeo); mouse y teclas reales.
//   node _tools/pruebas/probar_flujos_comentarios.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de comentarios', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Viaja al CRM', 260, 120, ['c2']), paso('c2', 'Suma la compra', 260, 250), paso('c3', 'Persona uno', 260, 520), paso('c4', 'Persona dos', 600, 520)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";window.SESSION={nombre:"Tadeo"};let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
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


const com = (fr, id) => fr.evaluate(id => JSON.parse(JSON.stringify(S.f.pasos.find(p => p.id === id).comentarios || [])), id);
const badge = (fr, id) => fr.evaluate(id => { const b = document.querySelector('#plano [data-caja="' + id + '"] > .c-coment'); return b ? b.textContent : null; }, id);
const pop = fr => fr.evaluate(() => !!document.getElementById('comPop'));

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    // 1 · clic derecho en una caja › «Comentar»: se escribe y Enter lo manda; el globito dice 1.
    await fr.evaluate(() => llevarAVista('c1')); await T(200);
    let q = await centroDe(page, fr, '#plano [data-caja="c1"]');
    await page.mouse.click(q.x, q.y); await T(250);
    await page.mouse.click(q.x, q.y, { button: 'right' }); await T(250);
    await fr.locator('#ctxMenu [data-cm="comentar"]').click(); await T(300);
    assert.ok(await pop(fr), 'no se abrió la ventanita de comentarios');
    await page.keyboard.type('¿Esto lo hace Lucas?'); await tecla(page, 'Enter');
    let c = await com(fr, 'c1');
    assert.strictEqual(c.length, 1); assert.strictEqual(c[0].texto, '¿Esto lo hace Lucas?'); assert.strictEqual(c[0].por, 'Tadeo');
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c1').titulo), 'Viaja al CRM', 'lo escrito fue a la caja');
    assert.strictEqual(await badge(fr, 'c1'), '1');
    pasa('Clic derecho › Comentar, Enter manda (quién: Tadeo); la caja no se toca y el globito dice 1');

    // 2 · responder en el hilo.
    await fr.locator('#comPop [data-com-responder]').click(); await page.keyboard.type('Sí, los martes'); await tecla(page, 'Enter');
    c = await com(fr, 'c1'); assert.strictEqual((c[0].resp || []).length, 1); assert.strictEqual(c[0].resp[0].texto, 'Sí, los martes');
    assert.strictEqual(await badge(fr, 'c1'), '1', 'una respuesta no es otro comentario');
    await page.screenshot({ path: path.join(os.tmpdir(), 'comentarios_1.png') });
    pasa('Responder queda en el mismo hilo (el globito sigue en 1)');

    // 3 · Esc cierra; tocar el globito lo abre sin mover ni elegir la caja.
    await tecla(page, 'Escape'); assert.ok(!(await pop(fr)), 'Esc no cerró');
    await vacio(page, fr);
    const p0 = await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c1').pos }));
    q = await centroDe(page, fr, '#plano [data-caja="c1"] > .c-coment');
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x + 40, q.y + 30, { steps: 4 }); await page.mouse.up(); await T(300);
    assert.deepStrictEqual(await fr.evaluate(() => ({ ...S.f.pasos.find(p => p.id === 'c1').pos })), p0, 'arrastrar el globito movió la caja');
    await page.mouse.click(q.x, q.y); await T(300);
    assert.ok(await pop(fr), 'tocar el globito no abrió los comentarios');
    assert.ok(await fr.evaluate(() => document.querySelectorAll('#comPop .com-msg').length === 2));
    pasa('Esc cierra; el globito abre el hilo y arrastrarlo no mueve la caja');

    // 4 · el panel de la caja y «Datos» los muestran.
    await tecla(page, 'Escape');
    await fr.evaluate(() => seleccionar('c1')); await T(250);
    assert.ok(await fr.evaluate(() => /1 sin resolver/.test(document.getElementById('editor').textContent) && !!document.querySelector('#editor [data-comentar="c1"]')), 'el panel no los muestra');
    await fr.evaluate(() => { soltarTodo(); seleccionar('__datos'); }); await T(250);
    assert.ok(await fr.evaluate(() => !!document.querySelector('#editor [data-ir-com="c1"]')), '«Datos» no lista los sin resolver');
    await fr.locator('#editor [data-ir-com="c1"]').click(); await T(300);
    assert.ok(await pop(fr), 'ir desde «Datos» no abrió el hilo');
    pasa('El panel de la caja dice «1 sin resolver» y «Datos» lleva al hilo');

    // 5 · Resolver lo saca (sin globito), «Ver 1 resuelto» lo muestra, Reabrir lo trae.
    await fr.locator('#comPop [data-com-ok]').click(); await T(250);
    assert.strictEqual(await badge(fr, 'c1'), null, 'resuelto y sigue el globito');
    c = await com(fr, 'c1'); assert.ok(c[0].ok && c[0].ok_por === 'Tadeo');
    await fr.locator('#comPop [data-com-ver-ok]').click(); await T(200);
    await fr.locator('#comPop [data-com-reabrir]').click(); await T(250);
    assert.strictEqual(await badge(fr, 'c1'), '1', 'reabrir no trajo el globito');
    pasa('Resolver lo saca (y el globito), «Ver 1 resuelto» lo muestra y Reabrir lo trae');

    // 6 · borrar lo propio pide un segundo toque.
    const bor = fr.locator('#comPop .com-msg.resp [data-com-borrar]');
    await bor.click(); await T(150);
    assert.strictEqual(((await com(fr, 'c1'))[0].resp || []).length, 1, 'borró al primer toque');
    await fr.locator('#comPop .com-msg.resp [data-com-borrar]').click(); await T(250);
    assert.strictEqual(((await com(fr, 'c1'))[0].resp || []).length, 0, 'no borró la respuesta');
    pasa('Borrar lo propio pide confirmar con un segundo toque');

    // 7 · se guarda con el flujo; el historial dice «comentó».
    await T(1200);
    const g = await page.evaluate(() => window.__guardados[window.__guardados.length - 1]);
    const gc = g.pasos.find(p => p.id === 'c1').comentarios;
    assert.ok(gc && gc.length === 1 && gc[0].texto === '¿Esto lo hace Lucas?', 'no se guardó el comentario');
    const txt = await fr.evaluate(() => textoCambios(sumarCambios([{ por: 'Tadeo', cambios: { mas: [], menos: [], ren: [], est: [], mov: [], edit: [], flechas: [], com: ['c1'], notas_mas: [], notas_menos: [], notas_edit: [] } }])));
    assert.ok(/comentó en 1 caja/.test(txt) && !/editó/.test(txt), 'el historial dice: ' + txt);
    // 8 · la imagen sale sin globitos.
    const sinGlobos = await fr.evaluate(async () => { const orig = XMLSerializer.prototype.serializeToString; let vio = false; XMLSerializer.prototype.serializeToString = function (n) { const s = orig.call(this, n); if (/c-coment/.test(s.replace(/\.c-coment[^{]*\{[^}]*\}/g, ''))) vio = true; return s; }; await imagenDeSeleccion(true); XMLSerializer.prototype.serializeToString = orig; return !vio; });
    assert.ok(sinGlobos, 'la imagen lleva el globito');
    pasa('Se guarda con el flujo, el historial dice «comentó en 1 caja» y la imagen sale sin globitos');
    assert.deepStrictEqual(errs, []);
    console.log('comentarios: ' + ok + ' de 7 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'comentarios_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'comentarios_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
