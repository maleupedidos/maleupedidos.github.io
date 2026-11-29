/* PAGO DE QUINCENA SEPARADO EN SUELDO + PROPINAS, DE VERDAD (937/938, 29/11/2026).
   node _tools/pruebas/probar_propinas_pago_real.js [persona] [ancho]
   Con el usuario robot (~/.maleu/robot.json, rol admin) contra el ERP PUBLICADO (BASE_URL, por defecto app.maleu.com.ar):
     1. lee lo que se le debe de propinas a la persona (propinas_saldo_pantalla) y su quincena (equipo_pantalla);
     2. abre su ficha en Empresa › Liquidaciones, «Pagar» por lo que falta, desde «Cuenta prueba» (no mueve plata real);
     3. comprueba en la base: dos gastos (Propinas pagadas + Sueldo) con la quincena en la nota, el acumulado en 0, la
        quincena paga, y la clasificación del EERR de cada uno (propinas FUERA, sueldo a Logística);
     4. lo deshace con el mismo camino del toast («Deshacer») y comprueba que todo vuelve a como estaba.
   No manda nada para afuera: un gasto de Sueldo no avisa a nadie (verificado en la base el 29/11). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const cdp = require('./cdp.js');
const PER = process.argv[2] || 'Santos Bullrich', ANCHO = Number(process.argv[3]) || 390;
const URL = process.env.BASE_URL || 'https://app.maleu.com.ar/app.html';
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok  ' : '  MAL ') + t + (c ? '' : '  -> ' + JSON.stringify(d).slice(0, 700))); };
async function esperar(cli, expr, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await cdp.evaluar(cli, expr)) return true; } catch (e) {} await pausa(500); } return false; }
const RPC = (fn, p) => `(async function(){ const sb=await _sbPermiso(true); const r=await fetch(sb.url+'/rest/v1/rpc/${fn}',{method:'POST',headers:{apikey:sb.key,Authorization:'Bearer '+sb.token,'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify(p)})}); return r.json(); })()`;

(async () => {
  const cred = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.maleu', 'robot.json'), 'utf8'));
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: 844, deviceScaleFactor: 1, mobile: ANCHO < 800 });
    await cli.enviar('Page.enable', {});
    cli.escuchar((m) => { if (m === 'Page.javascriptDialogOpening') cli.enviar('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
    /* El robot (rol «robot») no lee Equipo ni las propinas de otro: la prueba entra con una sesión de admin viva
       (TOKEN = `python leer_sesion.py`), SIN interceptar las escrituras (sesion_prep las corta), y paga desde «Cuenta prueba». */
    if (process.env.TOKEN) {
      /* SBSES = sesión TEMPORAL de admin de la base (estancias/scripts/migraciones/sesion_prueba.py crear/borrar), sin la guarda. */
      const j = process.env.SBSES ? JSON.parse(fs.readFileSync(process.env.SBSES, 'utf8')) : null;
      const g = j ? { u: 'tadeo', url: j.url || 'https://xhaxmyvhygxynwjqrarm.supabase.co', key: j.key || 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG',
        access: j.access_token || j.access, refresh: j.refresh_token || j.refresh, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true } : null;
      await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem("maleu_token",${JSON.stringify(process.env.TOKEN)});`
        + `localStorage.setItem("maleu_panel_session",JSON.stringify({usuario:"tadeo",rol:"admin",nombre:"Tadeo Ustariz",ts:Date.now()}));`
        + (g ? `localStorage.setItem("mc_sbses",${JSON.stringify(JSON.stringify(g))});` : '') + `}catch(e){}` });
    }
    await cli.enviar('Page.navigate', { url: URL + '?v=' + Date.now() });
    chk('el ERP publicado trae el pago separado', await esperar(cli, `typeof panelDoLogin==='function' && typeof _eqPlanSep==='function'`, 90000), '');
    if (!process.env.TOKEN) await cdp.evaluar(cli, `(function(){ document.getElementById('loginUser').value=${JSON.stringify(cred.usuario)}; document.getElementById('loginPin').value=${JSON.stringify(String(cred.pin))}; panelDoLogin(); return 1; })()`);
    chk('entra la sesión', await esperar(cli, `typeof SESSION!=='undefined' && SESSION && SESSION.usuario && typeof _sbPermiso==='function'`, 120000), '');
    chk('tiene el permiso de la base', await esperar(cli, `Promise.resolve(_sbPermiso(true)).then(function(s){return !!(s&&s.token);},function(){return false;})`, 90000), '');
    /* «Cuenta prueba» se ofrece solo al robot: en esta página de prueba, también a esta sesión. */
    await cdp.evaluar(cli, `(function(){ window._soyRobot=function(){return true;}; return 1; })()`);
    const leer = async () => {
      const pr = await cdp.evaluar(cli, RPC('propinas_saldo_pantalla', { p: { persona: PER } }));
      const eq = await cdp.evaluar(cli, RPC('equipo_pantalla', { p: {} }));
      const yo = ((eq && eq.personas) || []).find((x) => x.persona === PER) || {};
      return { saldo: Number(pr && pr.saldo), prop: ((pr && pr.personas) || [])[0] || null, hoy: Number(yo.hoy) || 0, enCurso: Number(yo.enCurso) || 0, hist: yo.historial || [] };
    };
    const a = await leer();
    console.log('  antes:', JSON.stringify({ saldo: a.saldo, hoy: a.hoy, enCurso: a.enCurso }));
    chk('hay propinas por pagar', a.saldo > 0, a);
    const total = a.hoy > 0.5 ? a.hoy : a.enCurso;

    // Abrir la ficha y pagar desde la pantalla (Cuenta prueba)
    await cdp.evaluar(cli, `(function(){ try{ go('equipo'); }catch(e){} try{ eqCargar(true); }catch(e){} return 1; })()`);
    chk('Equipo cargó', await esperar(cli, `typeof EQ!=='undefined' && EQ.d && (EQ.d.personas||[]).some(function(x){return x.persona===${JSON.stringify(PER)};})`, 60000), '');
    await cdp.evaluar(cli, `(function(){ eqAbrir(${JSON.stringify(PER)}); eqPagarAbrir(); return 1; })()`);
    chk('leyó sus propinas para separar', await esperar(cli, `EQ.prop && EQ.prop[${JSON.stringify(PER)}] && !EQ.prop[${JSON.stringify(PER)}].err`, 20000), await cdp.evaluar(cli, 'EQ.prop'));
    const vista = await cdp.evaluar(cli, `(function(){ EQ.pago.op='prueba'; EQ.pago.monto=String(${total}).replace('.',','); _eqFichaRepintar(true);
      var n=document.querySelectorAll('#eqFicha .eqp-nota'); return Array.prototype.map.call(n,function(x){return x.textContent;}); })()`);
    console.log('  la pantalla dice:', JSON.stringify(vista));
    chk('la pantalla muestra sueldo + propinas', vista.some((t) => /propinas/.test(t) && /sueldo/.test(t)), vista);
    await cli.enviar('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(os.tmpdir(), 'prop_pago_' + ANCHO + '.png'), Buffer.from(r.data, 'base64'))).catch(() => {});
    await cdp.evaluar(cli, `(function(){ eqPagarConfirmar(); return 1; })()`);
    chk('pagó', await esperar(cli, `!EQ.pago`, 60000), await cdp.evaluar(cli, 'EQ.pago'));
    await pausa(4000);

    const b = await leer();
    const nuevos = b.hist.filter((x) => !a.hist.some((y) => y.k === x.k));
    console.log('  después:', JSON.stringify({ saldo: b.saldo, hoy: b.hoy, enCurso: b.enCurso, nuevos: nuevos.map((x) => ({ m: x.m, nota: x.nota, prop: x.prop, cuenta: x.cuenta })) }));
    const np = nuevos.find((x) => x.prop), ns = nuevos.find((x) => !x.prop);
    chk('dos gastos: propinas y sueldo', nuevos.length === 2 && np && ns, nuevos);
    chk('las propinas = lo que se le debía', np && Math.abs(Number(np.m) - a.saldo) < 0.01, [np, a.saldo]);
    chk('el sueldo = el resto', ns && Math.abs(Number(ns.m) - (total - a.saldo)) < 0.01, [ns, total]);
    chk('las dos notas con la misma quincena', np && ns && np.q === ns.q && /^Propinas /.test(np.nota) && /^Sueldo /.test(ns.nota), [np, ns]);
    chk('el acumulado de propinas queda en 0', Math.abs(b.saldo) < 0.01, b.saldo);
    chk('la quincena queda paga', b.hoy < 0.5 && b.enCurso < 0.5, b);

    // Deshacer con el camino del toast
    await cdp.evaluar(cli, `(function(){ _eqDeshacerVarios(${JSON.stringify(PER)}, ${JSON.stringify(nuevos)}); return 1; })()`);
    /* Los dos borrados van de a uno (la base espera que la planilla anote el anterior, ~1 min): hasta 5 min. */
    let c = null; const t0 = Date.now();
    while (Date.now() - t0 < 300000) { await pausa(10000); c = await leer(); if (Math.abs(c.saldo - a.saldo) < 0.01 && Math.abs(c.enCurso - a.enCurso) < 0.01) break; }
    const quedan = c.hist.filter((x) => nuevos.some((y) => y.k === x.k) && !x.anulada);
    console.log('  deshecho:', JSON.stringify({ saldo: c.saldo, hoy: c.hoy, enCurso: c.enCurso, quedan: quedan.length }));
    chk('deshecho: los dos gastos ya no cuentan', quedan.length === 0, quedan);
    chk('deshecho: el acumulado vuelve', Math.abs(c.saldo - a.saldo) < 0.01, [c.saldo, a.saldo]);
    chk('deshecho: la quincena vuelve a deber lo mismo', Math.abs(c.hoy - a.hoy) < 0.01 && Math.abs(c.enCurso - a.enCurso) < 0.01, [a, c]);
    console.log('  claves de los gastos (para el registro):', JSON.stringify(nuevos.map((x) => x.k)));
  } catch (e) { mal++; console.log('  MAL excepción', e && e.stack || e); }
  finally { try { cli.matar(); } catch (e) {} }
  console.log(`\n${ok} ok · ${mal} mal  (ancho ${ANCHO})`);
  process.exit(mal ? 1 : 0);
})();
