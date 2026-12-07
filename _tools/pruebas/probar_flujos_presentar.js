// Flujos: MODO PRESENTACIÓN PASO A PASO (7/12/2026, tanda B 5, como «Presentar» de Miro y Lucidchart). Botón ▶ de la
// cabecera: pantalla solo para el dibujo, el paso iluminado y el resto apagado, la tarjeta con qué pasa / quién / qué
// registra, flechas e Inicio/Fin, clic en una caja la elige, nada se edita, Esc sale y deja la vista como estaba.
// Base simulada en memoria (nunca los datos de Tadeo); mouse y teclas reales.
//   node _tools/pruebas/probar_flujos_presentar.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba de presentar', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [], anotaciones: [],
  pasos: [paso('c1', 'Viaja al CRM', 260, 120, ['c2']), paso('c2', 'Suma la compra', 260, 250), paso('c3', 'Persona uno', 260, 520), paso('c4', 'Persona dos', 600, 520)] };
FLOW.pasos[1].quien = 'Lucas'; FLOW.pasos[1].realidad = 'La arma en el depósito Ustariz'; FLOW.pasos[1].registra = 'orden_compra'; FLOW.pasos[1].siguientes = [{ a: 'c3' }];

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


const estado = fr => fr.evaluate(() => ({ en: document.body.classList.contains('presentando'), act: (document.querySelector('#plano .caja.pres-act') || {}).dataset?.caja || null, txt: (document.getElementById('presCard') || {}).textContent || '' }));
const seVe = (fr, id) => fr.evaluate(id => { const e = document.querySelector('#plano [data-caja="' + id + '"]').getBoundingClientRect(), card = document.getElementById('presCard').getBoundingClientRect();
  return e.left >= 0 && e.right <= innerWidth && e.top >= 0 && e.bottom <= card.top; }, id);

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    const antes = await fr.evaluate(() => ({ z: S.zoom, x: document.getElementById('lienzo').scrollLeft, y: document.getElementById('cuerpo').scrollTop }));
    // 1 · ▶ arranca: solo el dibujo, el paso 1 iluminado y el resto apagado.
    await fr.locator('#btnPresentar').click(); await T(500);
    let e = await estado(fr);
    assert.ok(e.en && e.act === 'c1' && /Paso 1 de 4/.test(e.txt), JSON.stringify(e));
    const ocultos = await fr.evaluate(() => ['.lista', '.editor', '#cab', '#flota'].every(s => { const x = document.querySelector(s); return !x || getComputedStyle(x).display === 'none'; }));
    assert.ok(ocultos, 'quedó la lista, el panel, la cabecera o la barra a la vista');
    assert.ok(await fr.evaluate(() => +getComputedStyle(document.querySelector('#plano [data-caja="c2"]')).opacity < .5), 'el resto no se apagó');
    assert.ok(await seVe(fr, 'c1'), 'el paso 1 no está a la vista (o lo tapa la tarjeta)');
    pasa('▶ Presentar: pantalla solo para el dibujo, el paso 1 iluminado y el resto apagado');

    // 2 · → avanza; la tarjeta dice quién y qué pasa.
    await tecla(page, 'ArrowRight'); e = await estado(fr);
    assert.ok(e.act === 'c2' && /2 de 4/.test(e.txt) && /Lucas/.test(e.txt) && /La arma en el depósito Ustariz/.test(e.txt) && /orden_compra/.test(e.txt), JSON.stringify(e));
    assert.ok(await seVe(fr, 'c2'), 'el paso 2 no está a la vista');
    await page.screenshot({ path: path.join(os.tmpdir(), 'presentar_1.png') });
    pasa('→ avanza al paso 2 y la tarjeta dice quién (Lucas), qué pasa y qué registra');

    // 3 · nada se edita: escribir, Supr y arrastrar no tocan el flujo.
    const f0 = await fr.evaluate(() => JSON.stringify(S.f.pasos));
    await page.keyboard.type('xyz'); await tecla(page, 'Delete');
    const q = await centroDe(page, fr, '#plano [data-caja="c2"]');
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x + 80, q.y + 60, { steps: 5 }); await page.mouse.up(); await T(300);
    assert.strictEqual(await fr.evaluate(() => JSON.stringify(S.f.pasos)), f0, 'presentando se cambió el flujo');
    assert.ok((await estado(fr)).en, 'se salió solo');
    pasa('Presentando, escribir, Supr y arrastrar no cambian nada');

    // 4 · clic en otra caja va a ella; Fin e Inicio; al final «Siguiente» queda apagado.
    await fr.evaluate(() => { const c = document.querySelector('#plano [data-caja="c4"]').getBoundingClientRect(); window.__c4 = { x: c.left + c.width / 2, y: c.top + c.height / 2 }; });
    const c4 = await ifrXY(page, await fr.evaluate(() => window.__c4));
    await page.mouse.click(c4.x, c4.y); await T(300);
    assert.strictEqual((await estado(fr)).act, 'c4', 'clic en la caja no fue a ella');
    assert.ok(await fr.evaluate(() => !document.querySelector('#presCard [data-pres="1"]') && /Terminar/.test(document.getElementById('presCard').textContent)), 'el último no dice «Terminar»');   // (tanda C) en vez de «Siguiente» apagado
    await tecla(page, 'Home'); assert.strictEqual((await estado(fr)).act, 'c1');
    await tecla(page, 'End'); assert.strictEqual((await estado(fr)).act, 'c4');
    await fr.locator('#presCard [data-pres="-1"]').click(); await T(300); assert.strictEqual((await estado(fr)).act, 'c3');
    pasa('Clic en una caja va a ella; Inicio, Fin y «‹ Anterior» andan; en el último «Siguiente» se apaga');

    // 5 · Esc sale y deja todo como estaba.
    await tecla(page, 'Escape'); await T(300);
    e = await estado(fr);
    assert.ok(!e.en && !e.act && !(await fr.evaluate(() => !!document.getElementById('presCard'))), 'no salió del todo');
    const desp = await fr.evaluate(() => ({ z: S.zoom, x: document.getElementById('lienzo').scrollLeft, y: document.getElementById('cuerpo').scrollTop }));
    assert.ok(Math.abs(desp.z - antes.z) < 1e-6 && Math.abs(desp.x - antes.x) < 2 && Math.abs(desp.y - antes.y) < 2, 'la vista no volvió: ' + JSON.stringify([antes, desp]));
    assert.ok(await fr.evaluate(() => getComputedStyle(document.querySelector('.editor')).display !== 'none'), 'el panel no volvió');
    await tecla(page, 'r'); assert.ok(await fr.evaluate(() => S.f.pasos.length === 5), 'después de salir las teclas no vuelven a andar');
    pasa('Esc sale, vuelven el panel y la vista de antes, y las teclas andan otra vez');
    assert.deepStrictEqual(errs, []);
    console.log('presentar: ' + ok + ' de 5 bien');
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'presentar_falla.png') }).catch(() => {});
    console.log('FALLA: ' + e.message + '    foto: ' + path.join(os.tmpdir(), 'presentar_falla.png'));
    process.exitCode = 1;
  } finally { await br.close(); }
})();
