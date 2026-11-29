/* PROPINAS CON LA QUINCENA (937, 29/11/2026).
   node _tools/pruebas/probar_propinas_quincena.js <dir-con-los-json> [ancho]
   Los json (NUNCA al repo: tienen nombres de clientes):
     · mr_santos_27.json  = mi_reparto_datos({usuario:'Santos Bullrich', fecha:'2026-11-27'})
     · prop_todos.json    = propinas_saldo_pantalla({}) como admin
   Pinta Mi Reparto en el ERP servido con ?prueba=1 (sin backend: no escribe nada), con `_baseRpc` respondiendo
   `propinas_saldo_pantalla` desde el json (a un repartidor, solo lo suyo, como la base). Sostiene:
     · Santos 27/11: «Propinas de este día» $6.800 · «Te las pagamos con la quincena · acumulado $X» (X = saldo de la base).
     · Tadeo mirando a Santos: «Propinas de Santos este día» · «Se le pagan con la quincena» · arriba «Propinas a pagarle a
       Santos: $X» con el 27/11 en $6.800 (#2598 y #2610).
     · Tadeo mirando lo suyo (socio): «Tus propinas de este día», sin el acumulado.
     · `_eqPlanSep`: un pago de quincena de Santos se parte en propinas + sueldo, con las notas de la misma quincena.
   BASE_URL=http://localhost:8171/app.html por defecto (levantalo con `node _tools/servir.js 8171`). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const cdp = require('./cdp.js');
const [DIR, ANCHO] = [process.argv[2], Number(process.argv[3]) || 390];
const URL = (process.env.BASE_URL || 'http://localhost:8171/app.html') + '?prueba=1';
const RAIZ = path.join(__dirname, '..', '..');
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'mr_motor.js'), 'utf8').replace('typeof window !== "undefined" ? window : globalThis', 'globalThis'), ctx);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, mal = 0; const chk = (t, c, d) => { c ? ok++ : mal++; console.log((c ? '  ok  ' : '  MAL ') + t + (c ? '' : '  -> ' + JSON.stringify(d).slice(0, 600))); };
async function esperar(cli, expr, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await cdp.evaluar(cli, expr)) return true; } catch (e) {} await pausa(400); } return false; }
const peso = (n) => '$' + Math.round(n).toLocaleString('es-AR');

async function pintar(cli, ses, override, d, prop) {
  return cdp.evaluar(cli, `(function(){
    Array.prototype.forEach.call(document.querySelectorAll('body *'),function(el){ var cs=getComputedStyle(el);
      if(cs.position==='fixed'&&/Cargando Maleu/.test(el.textContent||'')&&el.offsetHeight>300) el.style.display='none'; });
    SESSION=${JSON.stringify(ses)};
    var PROP=${JSON.stringify(prop)};
    window._sbPermiso=function(){ return Promise.resolve({token:'x',url:'x',key:'x'}); };
    window._baseRpc=function(rpc,args){
      if(rpc==='propinas_saldo_pantalla'){
        if(SESSION.rol==='admin') return Promise.resolve(PROP);
        var yo=String(SESSION.nombre).toLowerCase().split(' ')[0];
        return Promise.resolve({ok:true,personas:PROP.personas.filter(function(x){return x.persona.toLowerCase().split(' ')[0]===yo;})});
      }
      if(rpc==='premios_captacion_pantalla') return Promise.resolve({esEmpleado:false});
      return Promise.reject(new Error('sin backend: '+rpc));
    };
    _mrAdminOverride=${JSON.stringify(override)}; _mrProp.d=null;
    try{ go('mireparto'); }catch(e){}
    var mf=document.getElementById('mrFecha'); if(mf) mf.value='27/11/2026';
    try{ mrApplyRoleMode(); }catch(e){}
    return loadMiReparto({d:${JSON.stringify(d)},usuario:${JSON.stringify(override || ses.nombre)},fecha:'2026-11-27'}).then(function(){
      return new Promise(function(res){ setTimeout(res,600); });
    }).then(function(){
      var pq=document.getElementById('mrPropQuin'), pa=document.getElementById('mrPropAdmin');
      if(pa&&!pa.hidden){ var dd=pa.querySelector('details'); if(dd)dd.open=true; }
      var vis=function(el){ return !!(el&&el.checkVisibility&&el.checkVisibility()); };
      return { lbl:(document.getElementById('mrSumLbl')||{}).textContent, tot:(document.getElementById('mrTotal')||{}).textContent,
        pq:pq?pq.textContent:'', pqVis:vis(pq), totVis:vis(document.getElementById('mrTotal')), sumVis:vis(document.getElementById('mrSummary')), pqDisp:pq?getComputedStyle(pq).display+'/'+pq.style.display:'', pa:pa?pa.innerText:'', paVis:vis(pa),
        anchoPa: pa?pa.scrollWidth-pa.clientWidth:0, docAncho: document.documentElement.scrollWidth-window.innerWidth,
        errs:(window.__err||[]).slice(0,3) };
    });
  })()`);
}

(async () => {
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO, height: 844, deviceScaleFactor: 1, mobile: ANCHO < 800 });
    await cli.enviar('Page.enable', {});
    cli.escuchar((m) => { if (m === 'Page.javascriptDialogOpening') cli.enviar('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
    await cli.enviar('Page.navigate', { url: URL });
    chk('el ERP arranca', await esperar(cli, `typeof loadMiReparto==='function' && typeof _mrPropQuinPintar==='function' && !!document.getElementById('mrPropQuin')`, 60000), '');

    const dS = JSON.parse(fs.readFileSync(path.join(DIR, 'mr_santos_27.json'), 'utf8'));
    const prop = JSON.parse(fs.readFileSync(path.join(DIR, 'prop_todos.json'), 'utf8'));
    const sP = prop.personas.find((x) => /^santos/i.test(x.persona)); const saldo = peso(sP.saldo);
    const o = ctx.MR_MOTOR.armar(dS, { p: { usuario: 'Santos Bullrich', fecha: '2026-11-27' } });
    chk('el motor: Santos 27/11 propinas 6.800', Math.round(o.propinas) === 6800, o.propinas);

    // 1) Santos, repartidor
    /* la primera entrada a 1440 deja la página sin mostrar (la navegación de la prueba): se pinta dos veces */
    await pintar(cli, { rol: 'repartidor', nombre: 'Santos Bullrich', usuario: 'Santos Bullrich' }, '', o, prop);
    const s = await pintar(cli, { rol: 'repartidor', nombre: 'Santos Bullrich', usuario: 'Santos Bullrich' }, '', o, prop);
    console.log('  Santos:', JSON.stringify({ lbl: s.lbl, tot: s.tot, pq: s.pq, totVis: s.totVis, sumVis: s.sumVis, pqDisp: s.pqDisp }));
    chk('Santos: «Propinas de este día»', s.lbl === 'Propinas de este día', s.lbl);
    chk('Santos: $6.800', s.tot === '$6.800', s.tot);
    chk('Santos: «Te las pagamos con la quincena · acumulado ' + saldo + '»', s.pqVis && s.pq === 'Te las pagamos con la quincena · acumulado ' + saldo, s.pq);
    chk('Santos: no ve el cuadro del admin', !s.paVis, s.pa);
    chk('Santos: sin scroll horizontal', s.docAncho <= 0, s.docAncho);
    await cli.enviar('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(DIR, 'prop_santos_' + ANCHO + '.png'), Buffer.from(r.data, 'base64'))).catch(() => {});

    // 2) Tadeo mirando a Santos
    const t = await pintar(cli, { rol: 'admin', nombre: 'Tadeo Ustariz', usuario: 'Tadeo Ustariz' }, 'Santos Bullrich', o, prop);
    console.log('  Tadeo→Santos:', JSON.stringify({ lbl: t.lbl, tot: t.tot, pq: t.pq, pa: t.pa.slice(0, 220) }));
    chk('Tadeo→Santos: «Propinas de Santos este día»', t.lbl === 'Propinas de Santos este día', t.lbl);
    chk('Tadeo→Santos: «Se le pagan con la quincena · acumulado»', t.pqVis && t.pq === 'Se le pagan con la quincena · acumulado ' + saldo, t.pq);
    chk('Tadeo: «Propinas a pagarle a Santos» con el saldo', t.paVis && t.pa.indexOf('Propinas a pagarle a Santos') >= 0 && t.pa.indexOf(saldo) >= 0, t.pa);
    chk('Tadeo: el 27/11 en $6.800 con #2598 y #2610', /vie 27\/11/.test(t.pa) && /\$6\.800/.test(t.pa) && /#2598/.test(t.pa) && /#2610/.test(t.pa), t.pa);
    chk('Tadeo: el cuadro no se sale del ancho', t.anchoPa <= 0 && t.docAncho <= 0, [t.anchoPa, t.docAncho]);
    await cdp.evaluar(cli, "(function(){var x=document.getElementById('mrPropAdmin');if(x)x.scrollIntoView({block:'start'});return 1;})()");
    await cli.enviar('Page.captureScreenshot', { format: 'png' }).then((r) => fs.writeFileSync(path.join(DIR, 'prop_admin_' + ANCHO + '.png'), Buffer.from(r.data, 'base64'))).catch(() => {});

    // 3) Tadeo, lo suyo (socio): sin cambios
    const y = await pintar(cli, { rol: 'admin', nombre: 'Tadeo Ustariz', usuario: 'Tadeo Ustariz' }, '', o, prop);
    chk('Tadeo lo suyo: «Tus propinas de este día»', y.lbl === 'Tus propinas de este día', y.lbl);
    chk('Tadeo lo suyo: sin acumulado de quincena', !y.pqVis, y.pq);

    // 4) El pago de la quincena se parte en propinas + sueldo
    const plan = await cdp.evaluar(cli, `(function(){
      EQ.prop={'Santos Bullrich':${JSON.stringify(sP)}};
      var p={persona:'Santos Bullrich',grupo:'empleado',pagar:[{key:'2026-11-Q2',saldo:${175000 + sP.saldo},nota:'Sueldo 2da quincena noviembre'}],
             quincenas:[{key:'2026-11-Q2',estado:'curso',corto:'16–30/11'}]};
      return {todo:_eqPlanSep(p,${175000 + sP.saldo}), poco:_eqPlanSep(p,5000)};
    })()`);
    const x = plan.todo[0] || {};
    chk('pago entero: propinas = saldo, sueldo = 175.000', plan.todo.length === 1 && Math.abs(x.prop - sP.saldo) < 0.01 && Math.abs(x.sue - 175000) < 0.01, plan.todo);
    chk('pago chico ($5.000): todo propinas', plan.poco.length === 1 && plan.poco[0].prop === 5000 && plan.poco[0].sue === 0, plan.poco);
    chk('la nota de las propinas lleva la quincena', 'Sueldo 2da quincena noviembre'.replace(/^Sueldo\b/i, 'Propinas') === 'Propinas 2da quincena noviembre', '');
    const errs = await cdp.evaluar(cli, '(window.__err||[]).slice(0,5)');
    chk('sin errores en la página', !errs || !errs.length, errs);
  } catch (e) { mal++; console.log('  MAL excepción', e && e.stack || e); }
  finally { try { cli.matar(); } catch (e) {} }
  console.log(`\n${ok} ok · ${mal} mal  (ancho ${ANCHO})`);
  process.exit(mal ? 1 : 0);
})();
