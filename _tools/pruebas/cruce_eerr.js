#!/usr/bin/env node
/* EL TABLERO DE GRUPO MATRIZ = RESULTADOS › ECONÓMICO (24/11/2026, 833 · rehecho el 30/11/2026, 942).

   Desde la 942 la base arma `eerr_month_line` (lo que lee el tablero, vista `tablero_eerr_mes`) desde el LIBRO, el mismo
   que dibuja Resultados › ECONÓMICO (`eerr_libros_pantalla`). Esta prueba abre el ERP con datos reales y, para el mes en
   curso y los dos anteriores, compara los 12 renglones y cada cuenta del libro contra lo que tiene el tablero, al peso
   (tolerancia $1). Solo lee. El mes en curso el tablero lo recalcula el cron cada 30 min: si algo se cargó en esa media
   hora, puede diferir (de noche, cuando corre el robot, no).
   Hasta el 30/11 comparaba `_eerrCalc` del panel (la regla vieja, borrada) contra `eerr_mes_base`.

   Suelta:   SESION=<archivo de sesion_prueba.py> [BASE=http://localhost:8080/app.html] node cruce_eerr.js
             VOLCAR=<json>   guarda lo leído
   Robot:    const { EXPR } = require('../pruebas/cruce_eerr.js'); await ev(EXPR) */
'use strict';
const fs = require('fs');

/* Los renglones del libro con las claves del tablero (las de `_eerr_libro_lineas`, 942). Si cambia uno, cambia el otro. */
const LINEAS = `function(L){
  var R=(L&&L.R)||{},m={};
  var REN=[['ventas','ventas'],['cmv','costo'],['dif','diferencias'],['mb','margen_bruto'],['var','gastos_venta'],['mc','margen_contribucion'],
    ['fij','fijos'],['ro','resultado_operativo'],['fin','intereses'],['imp','impuestos'],['ext','extraordinarios'],['neto','resultado']];
  var cod={};REN.forEach(function(x){m[x[1]]=Number(R[x[0]])||0;cod[x[0]]=x[1];});
  ((L&&L.cuentas)||[]).forEach(function(c){ var p=cod[c.ren]; if(!p||c.ren==='fuera'||Math.abs(Number(c.v)||0)<0.005)return;
    m[p+'.'+String(c.c).replace(/^(v|cmv|dif|var|fij|fin|imp|ext)_/,'')]=Number(c.v)||0; });
  return m;
}`;

/* Lo que corre ADENTRO de la página: el libro y el tablero de cada mes. Devuelve {ok, meses:{ym:{erp, base}}, difs}:
   `erp` es el libro (lo que muestra Resultados) y `base` lo que tiene el tablero. */
const expr = () => `(async function(){
  var pausa=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
  for(var i=0;i<120&&!(typeof _baseRpc==='function'&&typeof _sbPermiso==='function');i++)await pausa(500);
  var lin=(${LINEAS});
  var h=new Date(), out={ok:true,meses:{},difs:[],hoy:h.toISOString()};
  var sb=null; try{ sb=await _sbPermiso(true); }catch(e){}
  if(!sb||!sb.token)return {ok:false,meses:{},difs:['sin sesión de la base']};
  for(var k=2;k>=0;k--){
    var d=new Date(h.getFullYear(),h.getMonth()-k,1), ym=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    out.meses[ym]={};
    try{ var b=await _baseRpc('eerr_libros_pantalla',{p_mes:ym}); out.meses[ym].erp=lin(b&&b.L); }
    catch(e){ out.difs.push(ym+': el libro: '+String(e&&e.message||e).slice(0,160)); }
    try{ var r=await fetch(sb.url+'/rest/v1/tablero_eerr_mes?mes=eq.'+ym+'&select=renglon,monto,calculado_el',{headers:{apikey:sb.key,Authorization:'Bearer '+sb.token}});
      var t=await r.json(), bm={}; if(!r.ok||!Array.isArray(t))throw new Error('contestó '+r.status);
      t.forEach(function(x){bm[x.renglon]=Number(x.monto)||0;}); out.meses[ym].base=bm; }
    catch(e){ out.meses[ym].base=null; out.difs.push(ym+': el tablero: '+String(e&&e.message||e).slice(0,160)); }
  }
  return out;
})()`;
const EXPR = expr();

/* Compara {erp, base} de cada mes al peso. Devuelve {ok, difs, resumen}. */
/* (30/11/2026) El mes EN CURSO el tablero lo recalcula el cron cada 30 min: una venta cargada en esa media hora lo deja
   atrás del libro sin que nada esté mal (el robot del deploy lo vio: +$7.900 de una venta recién entregada). Sus
   diferencias van a `avisos`, no frenan. Los meses cerrados, al peso y estrictos. */
function comparar(r) {
  const difs = (r.difs || []).slice(), avisos = [], resumen = [];
  const h = r.hoy ? new Date(r.hoy) : new Date(), ymHoy = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0');
  Object.keys(r.meses || {}).forEach((ym) => {
    const e = r.meses[ym].erp || {}, b = r.meses[ym].base, lista = ym === ymHoy ? avisos : difs;
    if (!b) return;
    let n = 0;
    Object.keys(Object.assign({}, e, b)).forEach((k) => {
      n++;
      if (!(k in b)) { lista.push(ym + ' · ' + k + ': falta en el tablero (libro ' + Math.round(e[k]) + ')'); return; }
      if (!(k in e)) { lista.push(ym + ' · ' + k + ': falta en el libro (tablero ' + Math.round(b[k]) + ')'); return; }
      if (Math.abs(e[k] - b[k]) > 1) lista.push(ym + ' · ' + k + ': libro ' + Math.round(e[k]) + ' / tablero ' + Math.round(b[k]));
    });
    resumen.push({ mes: ym, renglones: n, resultadoErp: Math.round(e.resultado), resultadoBase: Math.round(b.resultado),
      ventasErp: Math.round(e.ventas), ventasBase: Math.round(b.ventas) });
  });
  return { ok: !difs.length, difs, avisos, resumen };
}
module.exports = { EXPR, expr, comparar, LINEAS };

if (require.main === module) (async () => {
  const cdp = require('./cdp.js');
  const S = process.env.SESION, BASE = process.env.BASE || 'http://localhost:8080/app.html';
  if (!S || !fs.existsSync(S)) { console.log('falta SESION=<archivo de sesion_prueba.py>'); process.exit(1); }
  const ses = JSON.parse(fs.readFileSync(S, 'utf8'));
  const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
  const usuario = ses.usuario || 'tadeo';
  /* Solo lecturas (*_pantalla, *_datos, *_base): todo otro POST a la base o a Apps Script se corta. Nada se imprime. */
  const PREP = `try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:${JSON.stringify(usuario)},rol:'admin',ts:Date.now()}));
    localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: usuario, url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}
    (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
      var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
      if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
      return f.apply(this,arguments);};})();`;
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await cli.enviar('Emulation.setTimezoneOverride', { timezoneId: 'America/Argentina/Buenos_Aires' }).catch(() => {});
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: BASE });
    for (let i = 0; i < 120; i++) { try { if (await cdp.evaluar(cli, "typeof go==='function'&&!!window.D")) break; } catch (e) {} await new Promise((r) => setTimeout(r, 500)); }
    let r = await cdp.evaluar(cli, expr());
    if (typeof r === 'string') r = JSON.parse(r);
    if (process.env.VOLCAR) fs.writeFileSync(process.env.VOLCAR, JSON.stringify(r, null, 1));
    const c = comparar(r);
    c.resumen.forEach((x) => console.log(x.mes + ' · ' + x.renglones + ' renglones · ventas libro $' + x.ventasErp + ' / tablero $' + x.ventasBase
      + ' · resultado libro $' + x.resultadoErp + ' / tablero $' + x.resultadoBase));
    c.difs.forEach((d) => console.log('  DIFIERE ' + d));
    console.log('\n' + (c.ok ? '0 diferencias' : c.difs.length + ' diferencias'));
    process.exitCode = c.ok ? 0 : 1;
  } finally { try { cli.matar(); } catch (e) {} }
})();
