// Flujos: lo nuevo NUNCA nace encima de otra cosa (como Miro: va al lugar libre más cercano). 6/12/2026, antes del día
// en que Tadeo arma sus 13 flujos. Cajas con R, textos con T + clic encima de una caja, «+ Agregar» › Texto y Llave,
// Sí/No con lo de abajo ocupado, el + del costado con un texto al lado, Ctrl+D de una caja y de un texto.
// Base simulada en memoria (nunca los datos de Tadeo); teclas y mouse reales.
//   node _tools/pruebas/probar_flujos_lugar.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig) => ({ id, titulo: t, quien: '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => ({ a })) });
const FLOW = { id: 'prueba', titulo: 'Prueba del lugar libre', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [
    { id: 'L', tipo: 'llave', pos: { x: 540, y: 60 }, w: 24, h: 200, ang: 0, texto: 'Llave' },
    { id: 'T', tipo: 'texto', pos: { x: 560, y: 300 }, w: 160, texto: 'Un texto al lado' },
    { id: 'Z', tipo: 'caja', pos: { x: 220, y: 60 }, w: 320, h: 500, titulo: 'Zona', color: 'crema' }],
  pasos: [paso('c1', 'El pedido llega al CRM', 260, 120, ['c2']), Object.assign(paso('c2', '¿Es cliente?', 260, 300), { forma: 'decision' }),
    paso('c3', 'Lo que ya estaba abajo', 120, 470), paso('c4', 'Otra abajo', 420, 470)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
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
  if (await fr.evaluate(() => elegidas().length)) { await tecla(page, 'Escape'); }
  await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) a.blur(); });
}


// Todo lo que ocupa lugar (sin zonas ni flechas libres), y los pares que se pisan.
const pisadas = fr => fr.evaluate(() => {
  const rs = S.f.pasos.filter(q => q.pos).map(cajaPlano).concat(anots().filter(a => a.tipo !== 'flecha' && a.tipo !== 'caja').map(rectAnot).filter(Boolean));
  const mal = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) mal.push(a.id + ' pisa ' + b.id);
  }
  return { n: rs.length, mal };
});
const sinPisar = async (fr, que) => { const r = await pisadas(fr); assert.deepStrictEqual(r.mal, [], que + ': ' + r.mal.join(', ')); return r.n; };

(async () => {
  const br = await pw.chromium.launch();
  const { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1366, height: 900 } });
  try {
    await sinPisar(fr, 'el flujo de prueba ya arrancaba pisado');
    // 1. Diez cajas seguidas con R, sin nada elegido: todas al centro de lo que se ve.
    for (let i = 0; i < 10; i++) { await vacio(page, fr); await tecla(page, 'r'); await T(250); }
    const n1 = await sinPisar(fr, 'R ×10');
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.length), 14);
    pasa('Diez cajas seguidas con R: ninguna pisa a otra ni a los textos (' + n1 + ' cosas)');

    // 2. T y clic ENCIMA de una caja: el texto va al lado libre más cercano.
    await vacio(page, fr);
    const c1 = await fr.evaluate(() => { const r = document.querySelector('#plano [data-caja="c1"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const fb = await page.locator('#flujosFrame').boundingBox();
    for (let i = 0; i < 3; i++) {
      await vacio(page, fr); await tecla(page, 't');
      await page.mouse.click(c1.x + fb.x, c1.y + fb.y); await T(400);
      await page.keyboard.type('ó'); await tecla(page, 'Control+Enter');
    }
    assert.strictEqual(await fr.evaluate(() => anots().filter(a => a.tipo === 'texto' && a.texto === 'ó').length), 3, 'no quedaron los 3 textos');
    await sinPisar(fr, 'T + clic encima de una caja');
    const lejos = await fr.evaluate(() => { const c = S.f.pasos.find(p => p.id === 'c1'); return Math.max(...anots().filter(a => a.texto === 'ó').map(a => Math.hypot(a.pos.x - c.pos.x, a.pos.y - c.pos.y))); });
    assert.ok(lejos < 600, 'los textos se fueron lejos (' + Math.round(lejos) + ')');
    pasa('Tres textos «ó» puestos con un clic encima de una caja: quedan al lado, sin pisar nada');

    // 3. «+ Agregar» › Texto, Llave y Zona, dos veces cada uno.
    for (const t of ['texto', 'llave', 'texto', 'llave', 'caja']) {
      await vacio(page, fr);
      await fr.locator('[data-paleta]').first().click(); await T(200);
      await fr.locator('[data-nueva-anot="' + t + '"]').first().click(); await T(400);
      if (t !== 'llave') await tecla(page, 'Escape');
    }
    await sinPisar(fr, '«+ Agregar» › texto / llave');
    const zonas = await fr.evaluate(() => { const zs = anots().filter(a => a.tipo === 'caja').map(rectAnot); return zs.length === 2 && !(zs[0].x < zs[1].x + zs[1].w && zs[0].x + zs[0].w > zs[1].x && zs[0].y < zs[1].y + zs[1].h && zs[0].y + zs[0].h > zs[1].y); });
    assert.ok(zonas, 'la zona nueva pisa a la otra zona');
    pasa('«+ Agregar» › Texto, Llave y Zona: nacen en lugar libre (la zona tampoco pisa la otra zona)');

    // 4. Sí / No de una decisión con lo de abajo ocupado.
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c2"]').click(); await T(400);
    await fr.evaluate(() => { if (document.body.classList.contains('der-cerrada')) plegar('der', false); renderEditor(); });
    await fr.locator('[data-si-no]').first().click(); await T(500);
    assert.deepStrictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c2').siguientes.map(s => s.si)), ['Sí', 'No']);
    await sinPisar(fr, 'Sí / No');
    pasa('Sí / No con lo de abajo ocupado: las dos cajas nuevas buscan su lugar');

    // 5. El + del costado con un texto justo al lado.
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c1"]').hover(); await T(200);
    await fr.locator('#plano [data-caja-par="c1"]').click({ force: true }); await T(500);
    await sinPisar(fr, 'el + del costado');
    pasa('El + del costado con un texto al lado: la caja nueva no lo tapa');

    // 6. Ctrl+D tres veces de una caja y de un texto.
    await vacio(page, fr);
    await fr.locator('#plano [data-caja="c4"]').click(); await T(300);
    await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) a.blur(); });
    for (let i = 0; i < 3; i++) { await tecla(page, 'Control+d'); await fr.evaluate(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) a.blur(); }); }
    await vacio(page, fr);
    await fr.evaluate(() => anotSeleccionar('T'));
    for (let i = 0; i < 3; i++) await tecla(page, 'Control+d');
    assert.strictEqual(await fr.evaluate(() => anots().filter(a => a.texto === 'Un texto al lado').length), 4, 'no duplicó el texto');
    const nf = await sinPisar(fr, 'Ctrl+D');
    const foto = path.join(os.tmpdir(), 'lugar_libre.png');
    await fr.evaluate(() => { soltarTodo(); S.zoomAuto = true; aplicarZoom(); }); await T(600); await tecla(page, "Alt+1"); await page.screenshot({ path: foto }); console.log('   foto: ' + foto);
    pasa('Ctrl+D ×3 de una caja y de un texto: cada copia en su lugar (' + nf + ' cosas, ninguna pisada)');

    // 7. Lo guardado es lo que se ve: recargar y seguir sin nada pisado.
    await T(1200);
    await page.reload(); await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor(); await T(900);
    const fr2 = page.frames().find(x => x.url().includes('flujos.html'));
    await sinPisar(fr2, 'después de recargar');
    pasa('Después de recargar, sigue sin nada pisado');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
    console.log('\nlugar: ' + ok + ' de 7 bien');
  } catch (e) {
    const f = path.join(os.tmpdir(), 'lugar_falla.png'); await page.screenshot({ path: f }).catch(() => {});
    console.log('FALLA: ' + e.message + '\n   foto: ' + f); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); }
})();
