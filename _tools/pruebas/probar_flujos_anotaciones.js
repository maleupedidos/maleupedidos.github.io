/* LAS ANOTACIONES DE FLUJOS (4/12/2026): texto, caja, llave y flecha libre, de punta a punta con el mouse, a 1440.
     PW=<playwright-core> URL=http://localhost:<puerto>/#prueba-anotaciones node _tools/pruebas/probar_flujos_anotaciones.js [foto.png]
       → contra una COPIA de Maleu/flujos (server.js + public + datos propios en el scratchpad, PORT=<puerto>), nunca
         contra los datos de Tadeo: rearma el flujo «prueba-anotaciones» en cada corrida.
     ERP=http://localhost:<puerto>/app.html TOKEN=<token> SBSES=<sesion_prueba.json> (+ PW) → lo mismo adentro de la tab
       Flujos del ERP, guardando DE VERDAD en la base el flujo «prueba-anotaciones-backend» (pasan solo
       flujo_guardar_directo y flujo_borrar_directo; sesion_prep inventa {ok:true} para todo otro POST), que al final
       se borra (con marca, como todo borrado de flujos).
   Mide: crear las cuatro, escribir en el lugar, color y dirección, enganchar flechas, mover, estirar, que no cuenten como
   pasos, Ctrl+Z / Ctrl+Y, que «Acomodar» no las mueva, recargar y que sigan (la base reordena claves: se compara canon),
   Supr. En el ERP también mide el FOCO del iframe: sin él, Supr y Ctrl+Z le llegaban a la página de afuera. */
'use strict';
const pw = require(process.env.PW || 'playwright-core');
const URL = process.env.URL || 'http://localhost:8237/#prueba-anotaciones';
/* ERP=http://localhost:8157/app.html TOKEN=<token> SBSES=<sesion.json> → lo mismo adentro de la tab Flujos del ERP, guardando
   DE VERDAD en la base un flujo de prueba (solo flujo_guardar_directo y flujo_borrar_directo pasan la guarda), que al final se borra. */
const ERP = process.env.ERP;
const OUT = process.argv[2];
const T = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0;
// La base guarda jsonb: reordena las claves. Se compara sin importar el orden.
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, c) => (o[c] = x[c], o), {}) : x);
const chk = (c, m, x) => { if (c) { ok++; console.log('  ok  ', m); } else { mal++; console.log('  MAL ', m, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } };
(async () => {
  const br = await pw.chromium.launch();
  const pg = await (await br.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && (!ERP || /flujos\.html/.test((m.location() || {}).url || ''))) errs.push(m.text()); });
  // El flujo de prueba se rearma de cero en cada corrida (3 pasos, sin anotaciones).
  const FIX = { id: ERP ? 'prueba-anotaciones-backend' : 'prueba-anotaciones', titulo: 'PRUEBA anotaciones (Backend)', tema: 'Prueba', tipo: 'proceso', preguntas: [], arreglos: [], pasos: [
    { id: 'p1aaaa', titulo: 'Entra el pedido', quien: 'Tienda', estado: 'ok', siguientes: [{ a: 'p2bbbb' }], pos: { x: 0, y: 0 } },
    { id: 'p2bbbb', titulo: 'Se arma la bolsa', quien: 'Lucas', estado: 'amarillo', siguientes: [{ a: 'p3cccc' }], pos: { x: 0, y: 160 } },
    { id: 'p3cccc', titulo: 'Sale el reparto', quien: 'Santos', estado: 'rojo', siguientes: [], pos: { x: 0, y: 320 } }] };
  async function abrirTodo(otraVez) {
    if (!ERP) {
      if (!otraVez) { await fetch(URL.split('#')[0].replace(/\/$/, '') + '/api/flujos/' + FIX.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(FIX) }); await pg.goto(URL); }
      else await pg.reload();
      await pg.waitForSelector('#plano [data-caja]'); return pg;
    }
    if (!otraVez) {
      await pg.addInitScript(require('./sesion_prep.js')(process.env.TOKEN).replace('|facturas_de_pedido)','|facturas_de_pedido|flujo_guardar_directo|flujo_borrar_directo)') + require('./sbses_guarda.js')(process.env.SBSES, 'tadeo', ['flujo_guardar_directo', 'flujo_borrar_directo']) + ";try{localStorage.setItem('maleu_sb_open','1')}catch(e){}");
      await pg.goto(ERP);
    } else await pg.reload();
    await pg.waitForFunction(() => typeof go === 'function', null, { timeout: 60000 }); await T(6000);
    let fr = null;
    for (let k = 0; k < 20 && !fr; k++) { await pg.evaluate(() => { try { go('flujos'); } catch (e) {} }); await T(1500); fr = pg.frames().find(f => /flujos\.html/.test(f.url())); }
    await fr.waitForFunction(() => typeof api === 'function' && typeof abrir === 'function', null, { timeout: 30000 }); await T(1500);
    if (!otraVez) await fr.evaluate(async X => { await api('PUT', '/api/flujos/' + X.id, X); }, FIX);
    await fr.evaluate(id => abrir(id), FIX.id);
    await fr.waitForSelector('#plano [data-caja]', { timeout: 30000 }); await T(800);
    return fr;
  }
  let D = await abrirTodo(false);
  const an = () => D.evaluate(() => JSON.parse(JSON.stringify(S.f.anotaciones || [])));
  const caja = id => D.locator('#plano [data-caja="' + id + '"]');
  const paleta = async k => { await D.click('[data-paleta]'); await D.click('[data-nueva-anot="' + k + '"]'); await T(400); };
  const pasos0 = await D.evaluate(() => resumen(S.f));

  // 1. Texto (sin nada elegido): nace en el medio y se escribe ahí mismo, multilínea, Ctrl+Enter guarda.
  await paleta('texto');
  chk(await D.locator('#plano .a-edit.multi').count() === 1, 'texto: se abre para escribir ahí mismo');
  await pg.keyboard.type('Esto lo decide Tadeo'); await pg.keyboard.press('Enter'); await pg.keyboard.type('segundo renglón'); await pg.keyboard.press('Control+Enter'); await T(300);
  let A = await an();
  chk(A.length === 1 && A[0].tipo === 'texto' && A[0].texto === 'Esto lo decide Tadeo\nsegundo renglón', 'texto guardado con dos renglones', A);
  // se corre a la derecha de los pasos (nace en el medio de la vista, encima del paso 3)
  { const b = await D.locator('#plano .a-texto').boundingBox(), p = await caja('p1aaaa').boundingBox();
    await pg.mouse.move(b.x + 20, b.y + 10); await pg.mouse.down(); await pg.mouse.move(p.x + p.width + 160 + 20, p.y + 10, { steps: 8 }); await pg.mouse.up(); await T(400); }
  A = await an();
  chk(A[0].pos.x !== 0 || A[0].pos.y !== 0, 'el texto se arrastra', A[0].pos);
  const tx = A[0];

  // 2. Caja con el paso 2 elegido: nace abrazándolo, título con Enter, color desde el Detalle.
  await caja('p2bbbb').click(); await T(200);
  await paleta('caja'); await pg.keyboard.type('Armado'); await pg.keyboard.press('Enter'); await T(300);
  await D.click('[data-anot-set="color"][data-v="naranja"]'); await T(300);
  A = await an(); const cj = A.find(a => a.tipo === 'caja');
  chk(cj && cj.titulo === 'Armado' && cj.color === 'naranja', 'caja con título y color', cj);
  const z = await D.evaluate(() => { const c = document.querySelector('#plano .a-caja'), p = document.querySelector('#plano [data-caja="p2bbbb"]'), r1 = c.getBoundingClientRect(), r2 = p.getBoundingClientRect();
    return { abraza: r1.left < r2.left && r1.right > r2.right && r1.top < r2.top && r1.bottom > r2.bottom, detras: document.elementFromPoint(r2.left + r2.width / 2, r2.top + r2.height / 2).closest('[data-caja]') !== null }; });
  chk(z.abraza, 'la caja nace abrazando al paso elegido'); chk(z.detras, 'la caja va DETRÁS: el paso sigue arriba y se puede tocar');

  // 3. Llave con el paso 3 elegido; giro desde el campo «Giro» del Detalle (6/12: gira libre, el giro a mano está en
  //    probar_flujos_girar.js); etiqueta.
  await caja('p3cccc').click(); await T(200);
  await paleta('llave'); await pg.keyboard.type('Lo hace Santos'); await pg.keyboard.press('Enter'); await T(300);
  await D.fill('#a_ang', '0'); await T(300);
  A = await an(); const ll = A.find(a => a.tipo === 'llave');
  chk(ll && ll.texto === 'Lo hace Santos' && ll.ang === 0 && ll.dir == null, 'llave con etiqueta, en 0° («}»)', ll);
  await D.fill('#a_ang', '90'); await T(200);
  chk(await D.evaluate(() => { const r = document.querySelector('#plano .a-llave').getBoundingClientRect(); return r.width > r.height; }), 'llave a 90°: acostada, más ancha que alta');
  await D.fill('#a_ang', '0'); await T(200);

  // 4. Flecha: del paso 1 (elegido) a un punto suelto, y otra de la caja de texto al paso 3.
  await caja('p1aaaa').click(); await T(200);
  await paleta('flecha');
  chk(await D.locator('#aAyuda').count() === 1, 'flecha: aparece la ayuda de dos clics');
  const b1 = await caja('p1aaaa').boundingBox();
  await pg.mouse.click(b1.x - 220, b1.y + 60); await T(400);
  A = await an(); const fl = A.find(a => a.tipo === 'flecha');
  chk(fl && fl.de.id === 'p1aaaa' && fl.a.id == null && fl.a.x != null, 'flecha del paso 1 a un punto suelto', fl);
  await D.click('[data-anot-set="forma"][data-v="codo"]'); await D.click('[data-anot-set="linea"][data-v="punteada"]'); await T(200);
  await D.fill('[data-anot-campo="texto"]', 'si falta algo'); await T(300);
  chk(await D.locator('#plano .a-fl-etq').innerText() === 'si falta algo', 'texto sobre la flecha');
  chk(await D.locator('#aflechas .a-fl.punt').count() === 1, 'flecha punteada');
  // segunda flecha: sin nada elegido, dos clics: del texto al paso 3
  await pg.keyboard.press('Escape'); await T(100);
  await paleta('flecha');
  const bt = await D.locator('#plano .a-texto').boundingBox(), b3 = await caja('p3cccc').boundingBox();
  await pg.mouse.click(bt.x + 30, bt.y + 10); await T(200); await pg.mouse.click(b3.x + 40, b3.y + 20); await T(400);
  A = await an(); const fl2 = A.filter(a => a.tipo === 'flecha')[1];
  chk(fl2 && fl2.de.id === tx.id && fl2.a.id === 'p3cccc', 'flecha de la anotación de texto al paso 3', fl2);

  // 5. Mover: el texto; la flecha que sale de él lo sigue.
  const d0 = await D.evaluate(() => document.querySelector('#aflechas g[data-tipo="flecha"]:last-of-type .fl').getAttribute('d'));
  await pg.keyboard.press('Escape'); await T(200);   // (6/12, tanda 6) la flecha recién hecha queda elegida y su barrita (como Miro) tapa el texto
  await pg.mouse.move(bt.x + 40, bt.y + 12); await pg.mouse.down(); await pg.mouse.move(bt.x + 140, bt.y + 90, { steps: 6 }); await pg.mouse.up(); await T(400);
  A = await an(); const tx2 = A.find(a => a.id === tx.id);
  chk(tx2.pos.x !== tx.pos.x && tx2.pos.y !== tx.pos.y, 'el texto se movió', [tx.pos, tx2.pos]);
  const d1 = await D.evaluate(() => document.querySelector('#aflechas g[data-tipo="flecha"]:last-of-type .fl').getAttribute('d'));
  chk(d0 !== d1, 'la flecha enganchada al texto lo siguió');

  // 6. Redimensionar: la caja por la esquina, la llave por la punta, el texto por el costado.
  await D.locator('#plano .a-caja').click({ position: { x: 8, y: 30 } }); await T(200);
  const tc = await D.locator('#plano .a-caja > .c-tir[data-ctir="se"]').boundingBox(), cj0 = (await an()).find(a => a.tipo === 'caja');
  await pg.mouse.move(tc.x + 6, tc.y + 6); await pg.mouse.down(); await pg.mouse.move(tc.x + 126, tc.y + 86, { steps: 6 }); await pg.mouse.up(); await T(300);
  const cj1 = (await an()).find(a => a.tipo === 'caja');
  chk(cj1.w > cj0.w && cj1.h > cj0.h && cj1.pos.x === cj0.pos.x, 'la caja se estiró por la esquina', [cj0, cj1]);
  await D.locator('#plano .a-llave svg').click(); await T(200);
  const tl = await D.locator('#plano .a-llave > .c-tir[data-ctir="s"]').boundingBox(), ll0 = (await an()).find(a => a.tipo === 'llave');
  await pg.mouse.move(tl.x + 6, tl.y + 6); await pg.mouse.down(); await pg.mouse.move(tl.x + 6, tl.y + 86, { steps: 5 }); await pg.mouse.up(); await T(300);
  const ll1 = (await an()).find(a => a.tipo === 'llave');
  chk(ll1.h > ll0.h, 'la llave se estiró', [ll0.h, ll1.h]);

  // 7. No son pasos: los contadores no cambian.
  chk(JSON.stringify(await D.evaluate(() => resumen(S.f))) === JSON.stringify(pasos0), 'Pasos, rojos y amarillos no cambian', await D.evaluate(() => resumen(S.f)));
  chk((await D.locator('#plano [data-caja]').count()) === 3, 'siguen siendo 3 cajas de paso');

  // 8. Deshacer / rehacer: el último estirón de la llave.
  await pg.keyboard.press('Control+z'); await T(400);
  chk((await an()).find(a => a.tipo === 'llave').h === ll0.h, 'Ctrl+Z deshace el estirón de la llave');
  await pg.keyboard.press('Control+y'); await T(400);
  chk((await an()).find(a => a.tipo === 'llave').h === ll1.h, 'Ctrl+Y lo rehace');

  // 9. Acomodar (cambió el 5/12, bug 6): las anotaciones ya no quedan donde estaban (quedaban en el aire): cada una viaja
  //    con la caja que tenía más cerca, a la misma distancia. Lo que se mide: no se crea ni se pierde ninguna, conservan
  //    todo menos el lugar, y cada una sigue a la misma distancia (±10) de su caja más cercana.
  const cercana = () => D.evaluate(() => (S.f.anotaciones || []).filter(a => a.pos).map(a => { let m = null, d = Infinity; S.f.pasos.forEach(p => { const dd = Math.hypot(p.pos.x + CAJA_W / 2 - (a.pos.x + (a.w || 0) / 2), p.pos.y + altoCaja(p) / 2 - (a.pos.y + (a.h || a.largo || 0) / 2)); if (dd < d) { d = dd; m = p; } }); return { id: a.id, caja: m.id, dx: a.pos.x - m.pos.x, dy: a.pos.y - m.pos.y }; }));
  const antesAc = await an(), relAntes = await cercana();
  await D.click('[data-acomodar="LR"]'); await D.click('[data-acomodar="LR"]'); await T(1500);
  const despAc = await an();
  const sinLugar = l => JSON.stringify(l.map(a => Object.assign({}, a, { pos: 0, de: a.de && a.de.id, a: a.a && a.a.id })));
  chk(sinLugar(antesAc) === sinLugar(despAc), 'Acomodar no crea, no pierde ni cambia las anotaciones (salvo el lugar)');
  const relDesp = await D.evaluate(r => r.map(x => { const a = S.f.anotaciones.find(y => y.id === x.id), p = S.f.pasos.find(y => y.id === x.caja); return { id: x.id, dx: a.pos.x - p.pos.x, dy: a.pos.y - p.pos.y }; }), relAntes);
  chk(relAntes.every((x, i) => Math.abs(x.dx - relDesp[i].dx) <= 10 && Math.abs(x.dy - relDesp[i].dy) <= 10), 'Acomodar: cada anotación viaja con su caja más cercana', { relAntes, relDesp });
  await pg.keyboard.press('Control+z'); await T(800);

  // 10. Guardar, recargar y que siga todo.
  await D.waitForFunction(() => !S.sucio && !S.guardando, null, { timeout: 15000 }); await T(300);
  const guardadas = await an();
  D = await abrirTodo(true); await T(1200);
  const recargadas = await an();
  chk(canon(guardadas) === canon(recargadas) && recargadas.length === 5, 'después de recargar siguen las 5 anotaciones, iguales', recargadas.length);
  chk(await D.locator('#plano div[data-anot]').count() === 3 && await D.locator('#aflechas g[data-anot]').count() === 2, 'se dibujan: 3 (texto, caja, llave) + 2 flechas');

  // 11. Supr borra la elegida; Ctrl+Z la trae de vuelta.
  await D.locator('#plano .a-texto').click(); await T(200);
  await pg.keyboard.press('Delete'); await T(400);
  A = await an();
  chk(!A.some(a => a.tipo === 'texto'), 'Supr borra la anotación elegida');
  const fs2 = A.filter(a => a.tipo === 'flecha')[1];
  chk(fs2 && fs2.de.id == null && fs2.de.x != null, 'la flecha que salía del texto queda con la punta suelta, no desaparece', fs2);
  await pg.keyboard.press('Control+z'); await T(400);
  chk((await an()).some(a => a.tipo === 'texto'), 'Ctrl+Z la devuelve');

  chk(errs.length === 0, 'sin errores en la consola', errs);
  if (OUT) { await pg.keyboard.press('Escape'); await pg.keyboard.press('Alt+1'); await T(500); await D.locator('#plano .a-caja').click({ position: { x: 8, y: 30 } }); await T(300); await pg.screenshot({ path: OUT }); console.log('foto:', OUT); }
  if (ERP) { await D.evaluate(id => api('DELETE', '/api/flujos/' + id), FIX.id); await T(800);
    const sigue = await D.evaluate(async id => (await api('GET', '/api/flujos')).some(f => f.id === id), FIX.id);
    chk(!sigue, 'el flujo de prueba se borró de la base (queda la marca, como todo borrado de flujos)'); }
  console.log('\n' + ok + ' ok · ' + mal + ' mal');
  await br.close(); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
