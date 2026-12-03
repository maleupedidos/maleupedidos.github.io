async (page) => {
  // Mide el scroll de los paneles laterales con la rueda: sobre el cuerpo, sobre el encabezado y sobre el fondo oscuro.
  // Devuelve cuánto se movió la ficha y cuánto la página de atrás. ANCHO por variable global del runner.
  const ANCHO = globalThis.__ANCHO || 1440, ALTO = ANCHO < 500 ? 844 : 900;
  await page.setViewportSize({ width: ANCHO, height: ALTO });
  await page.goto('http://localhost:8173/app.html?prueba=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    // La página de atrás, larga (como Clientes con 514 filas).
    const largo = document.createElement('div'); largo.id = '__largo'; largo.style.height = '4000px'; largo.textContent = 'fondo';
    document.body.appendChild(largo);
    const st = document.createElement('style'); st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; document.head.appendChild(st);
    ['reentrada', 'boot'].forEach((id) => { const t = document.getElementById(id); if (t) t.style.display = 'none'; });   // la pantalla de reentrada de ?prueba=1 tapa todo
    window.scrollTo(0, 300);
  });
  const res = {};
  const casos = [
    { nom: 'cliente', abrir: () => { const b = document.getElementById('crmDrawerBody'); b.innerHTML = Array.from({ length: 80 }, (_, i) => '<p style="margin:0;padding:10px 0">Pedido ' + i + '</p>').join(''); document.getElementById('crmDrawerTitle').textContent = 'Malena'; document.getElementById('crmDrawer').classList.add('on'); document.getElementById('crmDrawerBg').classList.add('on'); },
      cerrar: () => { if (typeof crmCloseDrawer === 'function') crmCloseDrawer(); else { document.getElementById('crmDrawer').classList.remove('on'); document.getElementById('crmDrawerBg').classList.remove('on'); } },
      cuerpo: '#crmDrawerBody', cab: '#crmDrawer .bbdd-drawer-head', fondo: '#crmDrawerBg' },
    { nom: 'pedido', abrir: () => { const b = document.getElementById('ordBody'); b.innerHTML = Array.from({ length: 80 }, (_, i) => '<p style="margin:0;padding:10px 16px">Renglón ' + i + '</p>').join(''); document.getElementById('ordBg').classList.add('open'); document.getElementById('ordDrawer').classList.add('open'); document.body.style.overflow = 'hidden'; },
      cerrar: () => { closeOrdDetail(); }, cuerpo: '#ordBody', cab: '#ordDrawer .ord-head', fondo: '#ordBg' },
  ];
  for (const c of casos) {
    await page.evaluate(() => window.scrollTo(0, 300));
    const y0 = await page.evaluate(() => window.scrollY);
    const w0 = await page.evaluate(() => document.body.getBoundingClientRect().width);
    await page.evaluate(c.abrir); await page.waitForTimeout(450);
    const r = { saltoAlAbrir: (await page.evaluate(() => document.body.getBoundingClientRect().width)) - w0, anchoBarra: await page.evaluate((s) => { const e = document.querySelector(s); return e.offsetWidth - e.clientWidth; }, c.cuerpo) };
    for (const [donde, sel] of [['cuerpo', c.cuerpo], ['encabezado', c.cab], ['fondo', c.fondo]]) {
      await page.evaluate((s) => { document.querySelector(s).scrollTop = 0; }, c.cuerpo);
      const py0 = await page.evaluate(() => window.scrollY);
      const bx = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 60), y: r.top + Math.min(r.height / 2, 25) }; }, sel);
      if (donde === 'fondo') { bx.x = 30; bx.y = 400; }
      bx.hit = await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); return e ? (e.id || e.className || e.tagName) : null; }, bx);
      await page.mouse.move(bx.x, bx.y);
      for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(120); }
      await page.waitForTimeout(400);
      r[donde] = { hit: bx.hit, ficha: await page.evaluate((s) => document.querySelector(s).scrollTop, c.cuerpo), fondo: (await page.evaluate(() => window.scrollY)) - py0 };
    }
    // Al final del todo: seguir con la rueda no tiene que mover el fondo.
    await page.evaluate((s) => { const e = document.querySelector(s); e.scrollTop = e.scrollHeight; }, c.cuerpo);
    const py1 = await page.evaluate(() => window.scrollY);
    const bxx = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, c.cuerpo);
    await page.mouse.move(bxx.x, bxx.y);
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(120); }
    await page.waitForTimeout(400);
    r.alFinal_fondo = (await page.evaluate(() => window.scrollY)) - py1;
    await page.evaluate(c.cerrar); await page.waitForTimeout(450);
    r.alCerrar = { scrollY: await page.evaluate(() => window.scrollY), antesDeAbrir: y0, overflowBody: await page.evaluate(() => document.body.style.overflow) };
    res[c.nom] = r;
  }
  return { ancho: ANCHO, res };
}
