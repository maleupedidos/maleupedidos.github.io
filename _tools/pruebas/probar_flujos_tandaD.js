// Flujos: TANDA C, prioridad 2, primera parte (7/12/2026). Números por orden de lectura; la presentación cuenta el
// inicio y las decisiones (con sus salidas) y dice quién; el carril decide el «quién» y una caja nueva no queda sobre la
// raya; no se aprueba con comentarios abiertos; «Listo» cierra el panel; al recargar vuelve al último flujo; la llave
// nace derecha y sin foco; el texto de la T va donde se hizo clic; estirar actualiza el «Alto» del panel.
// Base simulada en memoria (nunca los datos de Tadeo).
//   node _tools/pruebas/probar_flujos_tandaD.js
const fs = require('fs'), assert = require('assert'), path = require('path'), os = require('os');
const pw = require(process.env.PW || require('child_process').execFileSync(process.execPath, [path.join(__dirname, '../pw_buscar.js')], { encoding: 'utf8' }).trim());
const root = path.resolve(__dirname, '../../..').replaceAll('\\', '/');
const FLUJOS = process.env.FLUJOS_HTML || root + '/maleupedidos.github.io/flujos.html';
const paso = (id, t, x, y, sig, quien) => ({ id, titulo: t, quien: quien || '', vida: '', erp: '', registra: '', estado: 'amarillo', pos: { x, y }, siguientes: (sig || []).map(a => typeof a === 'string' ? { a } : a) });
const forma = (id, k, t, x, y, sig) => ({ id, forma: k, titulo: t, texto: '', pos: { x, y }, siguientes: (sig || []).map(a => typeof a === 'string' ? { a } : a) });
// En el arreglo, el orden de creación (c3 primero); leyendo, ini → c1 → d → (Sí) c2 · (No) c3.
const FLOW = { id: 'prueba', titulo: 'Prueba tanda D', tipo: 'proceso', tema: 'Prueba', preguntas: [], arreglos: [],
  anotaciones: [{ id: 'pool', tipo: 'caja', titulo: '', color: 'crema', pos: { x: 900, y: 0 }, w: 900, h: 400, carriles: [{ t: 'Tadeo', f: 1 }, { t: 'Lucas', f: 1 }] }],
  pasos: [paso('c3', 'Tercero', 300, 420), forma('ini', 'inicio', 'Arranca', 300, -140, ['c1']), paso('c2', 'Segundo', 0, 420), paso('c1', 'Primero', 300, 40, ['d'], 'Tadeo'),
    forma('d', 'decision', '¿Está en la base?', 300, 200, [{ a: 'c2', si: 'Sí' }, { a: 'c3', si: 'No' }]), paso('c4', 'En el carril de Lucas', 1100, 250)] };

async function abrir(br, opc) {
  const ctx = await br.newContext(opc), page = await ctx.newPage();
  const panel = fs.readFileSync(root + '/maleupedidos.github.io/_src/panel.src.html', 'utf8');
  const styles = [...panel.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(m => m[0]).join('');
  const wrapper = '<!doctype html><html><head><meta charset="utf-8">' + styles + '<script>window.cur="flujos";window.SESSION={nombre:"Tadeo"};let f=' + JSON.stringify(FLOW) + ';let mt=1;window.__guardados=[];'
    + 'window._baseRpcCrudo=async(fn,{p})=>{if(fn==="flujos_pantalla")return [{id:f.id,titulo:f.titulo,tema:f.tema,tipo:f.tipo,estado:"borrador",mtime:mt,pasos:6}];'
    + 'if(fn==="flujo_pantalla")return {ok:true,flujo:JSON.parse(JSON.stringify(f)),mtime:mt};if(fn==="flujos_nombres_pantalla")return [];if(fn==="flujo_versiones_pantalla")return [];'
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
const ifrXY = async (page, q) => { const fb = await page.locator('#flujosFrame').boundingBox(); return { x: q.x + fb.x, y: q.y + fb.y }; };
const pantalla = async (page, fr, x, y) => ifrXY(page, await fr.evaluate(([x, y]) => { const r = document.getElementById('plano').getBoundingClientRect(); return { x: r.left + (x + S.off.x) * S.zoom, y: r.top + (y + S.off.y) * S.zoom }; }, [x, y]));

(async () => {
  const br = await pw.chromium.launch();
  let { ctx, page, errs, fr } = await abrir(br, { viewport: { width: 1440, height: 900 } });
  try {
    // 1 · los números siguen la lectura (inicio → flechas, Sí antes que No), no el orden de creación.
    const nums = await fr.evaluate(() => numeros());
    assert.deepStrictEqual([nums.c1, nums.c2, nums.c3], [1, 2, 3], 'numeración: ' + JSON.stringify(nums));
    const enCaja = await fr.evaluate(() => document.querySelector('#plano [data-caja="c3"]').textContent);
    assert.ok(/^\s*3/.test(enCaja) || enCaja.includes('3'), 'la caja c3 no dice 3: ' + enCaja);
    pasa('Los números van por orden de lectura: Primero 1, Segundo (Sí) 2, Tercero (No) 3');

    // 2 · el carril decide el «quién», y una caja nueva sobre la raya queda adentro de un carril.
    await fr.evaluate(() => cambio(false)); await T(200);
    assert.strictEqual(await fr.evaluate(() => S.f.pasos.find(p => p.id === 'c4').quien), 'Lucas', 'el quién no siguió al carril');
    const nueva = await fr.evaluate(() => { const p = { id: nuevoId(), titulo: 'Nueva', quien: '', estado: 'amarillo', realidad: '', pantalla: '', registra: '', diferencia: '', verificado: false, siguientes: [], pos: { x: 1400, y: 170 } }; S.f.pasos.push(p); trasAgregar(p); return p.id; });
    await T(400);
    const q = await fr.evaluate(id => { const p = S.f.pasos.find(x => x.id === id), r = cajaPlano(p); return { y: r.y, h: r.h, quien: p.quien }; }, nueva);
    assert.ok(q.y >= 200 && q.y + q.h <= 400, 'la caja nueva quedó cruzada sobre la raya: ' + JSON.stringify(q));
    assert.strictEqual(q.quien, 'Lucas');
    pasa('Una caja en el carril «Lucas» dice Lucas, y una nueva sobre la raya queda entera en un carril');

    // 3 · la presentación arranca en el inicio, pasa por la decisión con sus salidas y dice quién.
    await page.keyboard.press('Escape'); await T(200);
    await fr.evaluate(() => { soltarTodo(); });
    await fr.locator('#btnPresentar').click(); await T(700);
    const orden = await fr.evaluate(() => PRES.orden);
    assert.deepStrictEqual(orden.slice(0, 3), ['ini', 'c1', 'd'], 'orden de la presentación: ' + orden);
    await fr.evaluate(() => presentarIr(1)); await T(300);
    let card = await fr.evaluate(() => document.getElementById('presCard').textContent);
    assert.ok(card.includes('Lo hace: Tadeo'), 'no dice quién: ' + card);
    await fr.evaluate(() => presentarIr(2)); await T(300);
    card = await fr.evaluate(() => document.getElementById('presCard').textContent);
    assert.ok(/Si Sí → 2 · Segundo/.test(card) && /Si No → 3 · Tercero/.test(card), 'la decisión no cuenta sus salidas: ' + card);
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaD_pres.png') });
    await fr.evaluate(() => presentarIr(PRES.orden.length - 1)); await T(300);
    assert.ok(await fr.evaluate(() => /Terminar/.test(document.getElementById('presCard').textContent)), 'el último no dice Terminar');
    await page.keyboard.press('Escape'); await T(400);
    pasa('Presentación: inicio → Primero (Lo hace: Tadeo) → decisión con «Si Sí → 2» y «Si No → 3»; el último dice Terminar');

    // 4 · con un comentario abierto no se aprueba, y nunca dice «todo en verde».
    await fr.evaluate(() => { S.f.pasos.forEach(p => { if (esPaso(p)) p.estado = 'ok'; }); S.f.pasos.find(p => p.id === 'c1').comentarios = [{ id: 'k1', por: 'Lucas', at: new Date().toISOString(), texto: '¿Y el lote?', resp: [] }]; seleccionar('__datos'); }); await T(300);
    let txt = await fr.evaluate(() => document.getElementById('editorIn').textContent);
    assert.ok(/1 comentario sin resolver/.test(txt), 'no avisa el comentario abierto: ' + txt.slice(0, 300));
    assert.ok(await fr.evaluate(() => document.querySelector('#d_estado option[value="aprobado"]').disabled), 'se puede elegir Aprobado con un comentario abierto');
    await fr.evaluate(() => { S.f.pasos.find(p => p.id === 'c1').comentarios[0].ok = true; renderEditor(); }); await T(200);
    txt = await fr.evaluate(() => document.getElementById('editorIn').textContent);
    assert.ok(!/todo en verde/i.test(txt) && /Se puede aprobar/.test(txt), 'el texto de aprobar: ' + txt.slice(0, 300));
    pasa('Con un comentario abierto no se puede aprobar; resuelto, dice «Se puede aprobar» (nunca «todo en verde»)');

    // 5 · «Listo» en Datos del flujo cierra el panel.
    await fr.evaluate(() => { if (document.body.classList.contains('der-cerrada')) plegar('der', false); }); await T(200);
    await fr.locator('#editorIn [data-cerrar]').click(); await T(300);
    assert.ok(await fr.evaluate(() => document.body.classList.contains('der-cerrada')), '«Listo» no cerró el panel');
    pasa('«Listo» en Datos del flujo cierra el panel');

    // 6 · la llave nace derecha (0°) y sin un campo con foco.
    await fr.evaluate(() => { soltarTodo(); agregarAnot('llave'); }); await T(500);
    const ll = await fr.evaluate(() => { const a = anots().find(x => x.tipo === 'llave'); const ae = document.activeElement; return { ang: a.ang, foco: ae && /INPUT|TEXTAREA/.test(ae.tagName) }; });
    assert.strictEqual(ll.ang, 0, 'la llave nació girada'); assert.ok(!ll.foco, 'la llave nació con un campo con foco');
    pasa('La llave nace a 0° y sin un campo con foco');

    // 7 · estirar la llave con el tirador de abajo actualiza el «Alto» del panel.
    await fr.evaluate(() => { const a = anots().find(x => x.tipo === 'llave'); plegar('der', false); anotSeleccionar(a.id, true); llevarAVista(a.id); }); await T(400);
    const h0 = await fr.evaluate(() => anots().find(x => x.tipo === 'llave').h);
    const tir = await ifrXY(page, await fr.evaluate(() => { const a = anots().find(x => x.tipo === 'llave'); const e = document.querySelector('#plano div[data-anot="' + a.id + '"] .c-tir[data-ctir="s"]'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
    await page.mouse.move(tir.x, tir.y); await page.mouse.down(); await page.mouse.move(tir.x, tir.y + 20, { steps: 3 }); await page.mouse.move(tir.x, tir.y + 120, { steps: 6 }); await page.mouse.up(); await T(400);
    const al = await fr.evaluate(() => { const a = anots().find(x => x.tipo === 'llave'), i = document.querySelector('#editorIn [data-anot-tam="h"]'); return { h: a.h, campo: i ? +i.value : null }; });
    assert.ok(al.h > h0 + 40, 'no se estiró: ' + h0 + ' → ' + al.h);
    assert.strictEqual(al.campo, al.h, 'el campo Alto no se actualizó: ' + JSON.stringify(al));
    pasa('Estirar la llave actualiza el campo «Alto» del panel (' + h0 + ' → ' + al.h + ')');

    // 8 · el texto de la T aparece donde se hizo clic (aunque haya algo cerca).
    await fr.evaluate(() => { soltarTodo(); const a = document.activeElement; if (a && a.blur) a.blur(); llevarAVista('c1'); }); await T(300);
    const pt = await fr.evaluate(() => { const p = S.f.pasos.find(x => x.id === 'c1'); return { x: p.pos.x + 420, y: p.pos.y }; });
    const sc = await pantalla(page, fr, pt.x, pt.y);
    await page.keyboard.press('t'); await T(200); await page.mouse.click(sc.x, sc.y); await T(500);
    await page.keyboard.type('Acá'); await page.keyboard.press('Control+Enter'); await T(300);
    const tx = await fr.evaluate(() => anots().find(x => x.tipo === 'texto' && x.texto === 'Acá'));
    assert.ok(tx && Math.abs(tx.pos.x - pt.x) <= 20 && Math.abs(tx.pos.y - (pt.y - 12)) <= 20, 'el texto se fue lejos del clic: ' + JSON.stringify([tx && tx.pos, pt]));
    pasa('El texto de la T aparece donde se hizo clic');

    // 8b · la barra de elegidas no tapa la caja de arriba (si abajo queda libre).
    await fr.evaluate(() => { soltarTodo(); const a = S.f.pasos.find(p => p.id === 'c2'), b = S.f.pasos.find(p => p.id === 'c3'); a.pos = { x: 0, y: 700 }; b.pos = { x: 0, y: 800 }; dibujar(); }); await T(300);
    await fr.evaluate(() => { llevarAVista('c3'); }); await T(300);
    const cb = await ifrXY(page, await fr.evaluate(() => { const r = document.querySelector('#plano [data-caja="c3"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
    await page.mouse.click(cb.x, cb.y); await T(400);
    const solape = await fr.evaluate(() => { const b = document.getElementById('selbar'), c = document.querySelector('#plano [data-caja="c2"]'); if (!b) return 'sin barra'; const p = b.getBoundingClientRect(), q = c.getBoundingClientRect(); return Math.max(0, Math.min(p.right, q.right) - Math.max(p.left, q.left)) * Math.max(0, Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)); });
    assert.strictEqual(solape, 0, 'la barra de elegidas tapa la caja de arriba: ' + solape);
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaD_selbar.png') });
    pasa('La barra de elegidas no tapa la caja de arriba (se pone abajo)');

    // 9 · al recargar sin flujo en la dirección, vuelve al último abierto.
    await T(1500);
    await fr.evaluate(() => { history.replaceState(null, '', location.pathname); location.reload(); });
    await T(500);
    await page.frameLocator('#flujosFrame').locator('[data-caja="c1"]').waitFor({ timeout: 15000 });
    const fr2 = page.frames().find(x => x.url().includes('flujos.html'));
    assert.strictEqual(await fr2.evaluate(() => S.f && S.f.id), 'prueba', 'no reabrió el último flujo');
    pasa('Al recargar (sin flujo en la dirección) reabre el último flujo');

    assert.deepStrictEqual(errs, [], 'errores en la página: ' + errs.join(' | '));
  } catch (e) {
    await page.screenshot({ path: path.join(os.tmpdir(), 'tandaD_error.png') });
    console.log('FAIL', e.message); process.exitCode = 1;
  } finally { await ctx.close(); await br.close(); console.log(ok + ' ok'); }
})();
