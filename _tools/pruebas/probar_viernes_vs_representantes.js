/* VIERNES CONTRA REPRESENTANTES, PEDIDO POR PEDIDO (2/12/2026, plan del viernes de Lucas, arreglo 0).
     PW=<playwright-core> SBSES=<sesion_prueba.py crear … luqui admin> [BASE=http://localhost:8173/app.html] [DIA=2026-12-04]
       [PLANTAR=1] node _tools/pruebas/probar_viernes_vs_representantes.js   (PLANTAR: un gramo de más, tiene que dar MAL)
   El 27/11 Lucas dejó VIERNES y usó Representantes (Mi Portal como admin) «porque eso sí daba bien». La regla: VIERNES muestra,
   por representante, LOS MISMOS pedidos, los mismos renglones y las mismas cantidades (la carne al gramo) que Representantes.
   Fuentes: VIERNES = `mi_viernes_pantalla` (sales_order_item, día de bolsa); Representantes = `dashboardVendedor` armado
   (`d.pedidos[].prods`). Como luqui, solo lectura (sbses_guarda corta toda escritura). Sin pedidos de Red ese día: sale con 2.
   Además mira lo que VIERNES no sabe ubicar: una parte de un renglón cubierta por una OC sin proveedor. */
'use strict';
const fs = require('fs'), path = require('path');
const pw = require(process.env.PW || 'playwright-core');
const sbses = require('./sbses_guarda.js');
const BASE = process.env.BASE || 'http://localhost:8173/app.html';
function proxViernes() { const d = new Date(Date.now() - 3 * 3600e3); d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7)); return d.toISOString().slice(0, 10); }
const DIA = process.env.DIA || proxViernes();
/* Sin SBSES (el robot nocturno): la sesión del robot por PIN, la misma de probar_mi_viernes.js. */
async function sesionRobot() {
  const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
  let u = process.env.ROBOT_USUARIO, pin = process.env.ROBOT_PIN;
  if (!u || !pin) { try { const j = JSON.parse(fs.readFileSync(path.join(require('os').homedir(), '.maleu', 'robot.json'), 'utf8')); u = j.usuario; pin = String(j.pin); } catch (e) {} }
  if (!u || !pin) throw new Error('sin SBSES ni credenciales del robot');
  const H = { apikey: PUB, Authorization: 'Bearer ' + PUB, 'Content-Type': 'application/json' };
  const lp = await (await fetch(SB + '/rest/v1/rpc/login_pin', { method: 'POST', headers: H, body: JSON.stringify({ p_usuario: u, p_pin: pin }) })).json();
  if (!lp || !lp.ok) throw new Error('login_pin: ' + JSON.stringify(lp).slice(0, 120));
  const t = await (await fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: lp.email, password: lp.clave }) })).json();
  if (!t || !t.access_token) throw new Error('token: ' + JSON.stringify(t).slice(0, 120));
  const f = path.join(require('os').tmpdir(), 'mv_ses_' + Date.now() + '.json');
  fs.writeFileSync(f, JSON.stringify({ access_token: t.access_token, refresh_token: t.refresh_token, usuario: lp.usuario || u }));
  return { f, u: lp.usuario || u };
}
let ok = 0, mal = 0; const chk = (t, c, d) => { if (c) { ok++; console.log('  ok   ' + t); } else { mal++; console.log('  MAL  ' + t + (d !== undefined ? '\n         ' + JSON.stringify(d).slice(0, 1500) : '')); } };
(async () => {
  let USU = 'luqui';
  if (!process.env.SBSES) { const r = await sesionRobot(); process.env.SBSES = r.f; USU = r.u; }
  const br = await pw.chromium.launch();
  const ctx = await br.newContext({ timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 1350, height: 900 } });
  await ctx.addInitScript(`try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(USU)},rol:'admin',nombre:'Lucas Moresco',ts:Date.now()}));}catch(e){}
    window.confirm=function(){return true;}; window.alert=function(){};` + sbses(process.env.SBSES, USU));
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await pg.goto(BASE + '?v=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => typeof window.go === 'function' && typeof _baseRpc === 'function' && typeof _lecArmaBase === 'function', null, { timeout: 90000 });
  await pg.waitForTimeout(3000);
  const R = await pg.evaluate(async ([dia, plantar]) => {
    const r3 = (x) => Math.round((Number(x) || 0) * 1000) / 1000;
    const A = await _baseRpc('mi_viernes_pantalla', { p: { dia } });
    const red = (A && A.pedidos || []).filter((p) => p.red);
    // PLANTAR=1: la prueba en la otra dirección. Un gramo de más en el primer renglón tiene que dar MAL.
    if (plantar && red[0] && red[0].items && red[0].items[0]) red[0].items[0].q = r3(red[0].items[0].q + 0.001);
    const reps = [...new Set(red.map((p) => p.quien))];
    const out = { dia: A && A.dia, reps: {}, sinProv: [] };
    red.forEach((p) => (p.items || []).forEach((it) => (it.provs || []).forEach((v) => { if (!String(v.prov || '').trim()) out.sinProv.push(p.k + ' ' + it.a + ' (' + (v.oc || 'sin OC') + ')'); })));
    for (const n of reps) {
      const b = await _lecArmaBase('dashboardVendedor', { p_nombre: n });
      const B = (b && b.d && b.d.pedidos) || [];
      const pa = red.filter((p) => p.quien === n);
      const nA = new Set(pa.map((p) => String(p.n)));
      const fila = { A: pa.length, faltanEnB: [], difs: [], soloEnB: [] };
      pa.forEach((p) => {
        const q = B.find((x) => String(x.n) === String(p.n));
        if (!q) { fila.faltanEnB.push(p.k); return; }
        const ia = {}, ib = {};
        (p.items || []).forEach((it) => { ia[it.a] = r3((ia[it.a] || 0) + it.q); });
        (q.prods || []).forEach((it) => { ib[it.a] = r3((ib[it.a] || 0) + it.q); });
        const ks = [...new Set(Object.keys(ia).concat(Object.keys(ib)))];
        const d = ks.filter((k) => ia[k] !== ib[k]).map((k) => k + ': VIERNES ' + (ia[k] || 0) + ' · Representantes ' + (ib[k] || 0));
        if (d.length) fila.difs.push(p.k + ' → ' + d.join(' | '));
      });
      // Lo que Representantes tiene para ese día (o el sábado, que va en la bolsa del viernes) y VIERNES no.
      const sab = new Date(dia + 'T12:00:00Z'); sab.setUTCDate(sab.getUTCDate() + 1); const sabIso = sab.toISOString().slice(0, 10);
      B.forEach((x) => { if ((x.fe === dia || x.fe === sabIso) && x.es !== 'Cancelado' && !nA.has(String(x.n))) fila.soloEnB.push('Red|' + x.n + ' ' + x.fe + ' ' + x.es); });
      out.reps[n] = fila;
    }
    return out;
  }, [DIA, process.env.PLANTAR === '1']);
  const reps = Object.keys(R.reps);
  console.log('       ' + DIA + ' · ' + reps.map((n) => n + ' ' + R.reps[n].A).join(' · '));
  if (!reps.length) { console.log('sin caso: no hay pedidos de Red para ' + DIA); await br.close(); process.exit(2); }
  reps.forEach((n) => {
    const f = R.reps[n];
    chk(n + ': los ' + f.A + ' pedidos de VIERNES están en Representantes', !f.faltanEnB.length, f.faltanEnB);
    chk(n + ': mismos renglones y cantidades (la carne al gramo)', !f.difs.length, f.difs);
    chk(n + ': Representantes no tiene pedidos del día que VIERNES no muestre', !f.soloEnB.length, f.soloEnB);
  });
  chk('ninguna parte de un renglón cubierta por una OC sin proveedor', !R.sinProv.length, R.sinProv);
  chk('sin errores de página', !errs.length, errs);
  await br.close();
  console.log('\n' + ok + ' ok · ' + mal + ' MAL');
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
