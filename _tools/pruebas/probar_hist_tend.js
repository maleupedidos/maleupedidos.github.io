/* SESION=<archivo de estancias/scripts/migraciones/sesion_prueba.py> [FOTOS=<dir>] node probar_hist_tend.js <390|1440>  (servidor local en :8080) */
/* Tendencia con el histórico (8/12/2026, 1098). Sesión real de la base, solo lectura.
   node probar_hist_tend.js <ancho> */
'use strict';
const fs = require('fs'), path = require('path');
const R = __dirname + '/';
const cdp = require(R + 'cdp.js');
const W = Number(process.argv[2] || 1440);
const OUT = process.env.FOTOS || path.join(require('os').tmpdir(), 'fotos_historico'); if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
const ses = JSON.parse(fs.readFileSync(process.env.SESION, 'utf8'));
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const PREP = `try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;

const EXPR = `(async function(){
  var pausa=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
  go('ventas');
  for(var i=0;i<240&&!(typeof VD!=='undefined'&&VD&&VD.length);i++)await pausa(500);
  vSwitchTab('tendencia'); await pausa(300);
  for(var j=0;j<60&&!_VH;j++)await pausa(500);
  var out={vh:!!_VH,nvh:_VH?_VH.ventas.length:0,difs:[],filas:[]};
  var poner=function(o){ ['vtSubcanal','vtBarrio','vtDow','vtMetric','vtWindow'].forEach(function(id){ if(o[id]!==undefined){ var el=document.getElementById(id); if(el)el.value=o[id]; } }); TEND_REP=null; rTendencia(); };
  var serie=function(){ return ((window._tendUltima||{}).serie||[]); };
  /* 1. Por mes, todos, facturación: el histórico suma lo del Excel sin Catering */
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtMetric:'fact',vtWindow:'0'});
  var s=serie(), hf=0, hn=0, vivo=0;
  s.forEach(function(x){ if(x.key<'2026')hf+=x.fact, hn+=x.n; else vivo+=x.fact; });
  out.filas.push({primero:s[0]&&s[0].key, ultimo:s[s.length-1]&&s[s.length-1].key, n:s.length, histFact:Math.round(hf), histN:hn});
  if(Math.round(hf)!==64339512)out.difs.push('histórico por mes '+Math.round(hf)+' (esperado 64339512 = 66809512 - Catering 2470000)');
  if(hn!==1471)out.difs.push('pedidos históricos '+hn+' (esperado 1471)');
  out.sinDato=[].map.call(document.querySelectorAll('#vtTable .row.vt-sin>div:first-child'),function(e){return e.textContent;});
  out.pie=(document.querySelector('#vtChart .vt-pie')||{}).textContent;
  out.chartHueco=document.querySelectorAll('#vtChart .vt-hueco').length;
  out.lineasHist=document.querySelectorAll('#vtChart .vt-line.hist').length;
  /* 2. Lo vivo no cambia: 2026 igual con y sin histórico */
  var conH={}; s.forEach(function(x){ if(x.key>='2026')conH[x.key]=Math.round(x.fact); });
  var guard=_VH; _VH=null; _vhErr='x'; _vhErrT=Date.now(); rTendencia();
  var sinH={}; serie().forEach(function(x){ if(x.key>='2026')sinH[x.key]=Math.round(x.fact); });
  _VH=guard; _vhErr=''; rTendencia();
  Object.keys(sinH).forEach(function(k){ if(conH[k]!==sinH[k])out.difs.push('2026 cambió con el histórico: '+k+' '+conH[k]+' vs '+sinH[k]); });
  out.filas.push({mesesVivoComparados:Object.keys(sinH).length});
  /* 3. Por semana, todos: ni NaN ni errores */
  poner({vtDow:'week',vtWindow:'0'});
  var sw=serie(); out.filas.push({semanas:sw.length,primera:sw[0]&&sw[0].key,huecosSem:document.querySelectorAll('#vtChart .vt-hueco').length});
  if(/NaN|undefined/.test(document.getElementById('vtChart').textContent+document.getElementById('vtTable').textContent))out.difs.push('NaN/undefined en semana');
  /* 4. Año contra año */
  poner({vtDow:'yoy',vtMetric:'fact'});
  out.yoy=(window._tendUltima||{}).anios;
  out.kpisYoy=document.getElementById('vtKpis').innerText;
  out.winOculto=document.getElementById('vtWinWrap').style.display;
  if(/NaN|undefined/.test(document.getElementById('vtChart').textContent+document.getElementById('vtTable').textContent+out.kpisYoy))out.difs.push('NaN/undefined en yoy');
  out.desborde=[document.documentElement.scrollWidth,document.documentElement.clientWidth,(document.getElementById('vTend')||{}).scrollWidth,(document.getElementById('vTend')||{}).clientWidth];
  out.err=window.__err.slice(0,5);
  return JSON.stringify(out);
})()`;

(async () => {
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: W < 600 ? 844 : 1000, deviceScaleFactor: 1, mobile: W < 600 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    await cli.enviar('Page.navigate', { url: 'http://localhost:8080/app.html' });
    for (let i = 0; i < 120; i++) { try { if (await cdp.evaluar(cli, "typeof go==='function'&&!!window.D")) break; } catch (e) {} await new Promise((r) => setTimeout(r, 500)); }
    let r = await cdp.evaluar(cli, EXPR); if (typeof r === 'string') r = JSON.parse(r);
    console.log(JSON.stringify(r, null, 1).slice(0, 5000));
    const foto = async (nombre, js) => {
      await cdp.evaluar(cli, js); await new Promise((x) => setTimeout(x, 600));
      await cdp.evaluar(cli, "document.getElementById('vTend').scrollIntoView({block:'start',inline:'nearest'});window.scrollTo(0,window.scrollY-60);");
      const shot = await cli.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: W < 600 ? 1900 : 1500, scale: 1 } });
      fs.writeFileSync(path.join(OUT, nombre + '_' + W + '.png'), Buffer.from(shot.data, 'base64'));
    };
    await foto('mes', "(function(){document.getElementById('vtDow').value='month';document.getElementById('vtWindow').value='0';rTendencia();})()");
    await foto('yoy', "(function(){document.getElementById('vtDow').value='yoy';rTendencia();})()");
    await foto('sem', "(function(){document.getElementById('vtDow').value='week';document.getElementById('vtWindow').value='16';rTendencia();})()");
    process.exitCode = (r.difs && r.difs.length) ? 1 : 0;
  } finally { try { cli.matar(); } catch (e) {} }
})();
