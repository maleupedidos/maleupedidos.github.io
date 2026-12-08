/* Auditoría de Ventas › Tendencia (8/12/2026). Sesión real de la base, SOLO LECTURA (corta todo POST que no sea lectura).
   SESION=<sesion_prueba.json> REF=<ref.json> [PUERTO=8157] [FOTOS=<dir>] node auditar_tendencia.js <390|1440>

   REF = {"ent":{"2026-03":96,...},"fact":{"2026-03":7036200,...},"hist":{"2024-03":{"n":111,"fact":2496960},...}}
   (los números de la base: sales_order y sales_order_hist; ver la bitácora del 8/12).

   Mide:
   1. ENTREGAS POR MES estables: con lo que esté cargado, con D.pedidos vacío y con D.pedidos completo dan lo mismo, y
      cierran contra la base (REF.ent). Facturado contra REF.fact (±1 %, el mes en curso no se compara).
   2. El histórico por mes contra la base (REF.hist).
   3. Todas las combinaciones de canal × barrio × período × métrica × lectura: sin NaN, undefined, Infinity ni errores.
   4. Cuánto tarda rTendencia() en cada modo.
   5. Desborde horizontal y fotos. */
'use strict';
const fs = require('fs'), path = require('path');
const cdp = require(__dirname + '/cdp.js');
const W = Number(process.argv[2] || 1440);
const PUERTO = Number(process.env.PUERTO || 8157);
const OUT = process.env.FOTOS || path.join(require('os').tmpdir(), 'fotos_tendencia'); if (!fs.existsSync(OUT)) fs.mkdirSync(OUT);
const ses = JSON.parse(fs.readFileSync(process.env.SESION, 'utf8'));
const REF = process.env.REF ? JSON.parse(fs.readFileSync(process.env.REF, 'utf8')) : { ent: {}, fact: {}, hist: {} };
const SB = 'https://xhaxmyvhygxynwjqrarm.supabase.co', PUB = 'sb_publishable_IVIVgOV-t_ugcQz1zQNwsw_U-4yOMZG';
const PREP = `try{localStorage.setItem('maleu_panel_session',JSON.stringify({usuario:'tadeo',rol:'admin',ts:Date.now()}));
  localStorage.setItem('mc_sbses',${JSON.stringify(JSON.stringify({ u: 'tadeo', url: SB, key: PUB, access: ses.access_token, refresh: ses.refresh_token, hasta: Date.now() + 50 * 60e3, modo: 'si', todos: true }))});}catch(e){}
  window.__err=[];window.addEventListener('error',function(e){window.__err.push(String(e.message));});
  (function(){var ce=console.error;console.error=function(){try{window.__err.push('console.error: '+[].map.call(arguments,String).join(' ').slice(0,200));}catch(e){}return ce.apply(console,arguments);};})();
  (function(){var f=window.fetch;window.fetch=function(u,x){var s=String(u&&u.url||u),m=String((x&&x.method)||'GET').toUpperCase();
    var r=/\\/rest\\/v1\\/rpc\\/([a-z0-9_]+)/.exec(s);
    if(m==='POST'&&(/script\\.google\\.com/.test(s)||(r&&(!/_(pantalla|datos|base)$|^permiso_base$/.test(r[1])||/directo/.test(r[1])))))return Promise.resolve(new Response('{"ok":false,"err":"cortado"}',{status:200,headers:{'Content-Type':'application/json'}}));
    return f.apply(this,arguments);};})();`;

const EXPR = `(async function(){
  var REF=${JSON.stringify(REF)};
  var pausa=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
  go('ventas');
  for(var i=0;i<240&&!(typeof VD!=='undefined'&&VD&&VD.length);i++)await pausa(500);
  if(${process.env.SIN_VK?'true':'false'}){ VD.forEach(function(v){ delete v.vk; }); _vpMemo=null; }   /* SIN_VK=1: la lista como antes de la 1100, para ver que la prueba agarra el bug */
  vSwitchTab('tendencia'); await pausa(300);
  for(var j=0;j<60&&!_VH;j++)await pausa(500);
  var out={periodoInicial:document.getElementById('vtDow').value,W:${W},vd:VD.length,dped:(D&&D.pedidos||[]).length,vh:_VH?_VH.ventas.length:0,difs:[],avisos:[],tiempos:{}};
  var poner=function(o){ ['vtSubcanal','vtBarrio','vtDow','vtLect','vtMetric','vtWindow'].forEach(function(id){ if(o[id]!==undefined){ var el=document.getElementById(id); if(el)el.value=o[id]; } }); TEND_REP=null; var t=performance.now(); rTendencia(); return performance.now()-t; };
  var serie=function(){ return ((window._tendUltima||{}).serie||[]); };
  var porMes=function(){ var o={}; serie().forEach(function(x){ var m=/^(\\d{4})-M(\\d\\d)$/.exec(x.key); if(m)o[m[1]+'-'+String(+m[2]+1).padStart(2,'0')]={n:x.n,fact:Math.round(x.fact),mb:Math.round(x.mb)}; }); return o; };
  var hoy=new Date(), ymHoy=hoy.getFullYear()+'-'+String(hoy.getMonth()+1).padStart(2,'0');

  /* 1. Entregas estables */
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'mes',vtMetric:'ped',vtWindow:'0'});
  var a=porMes();
  var dpGuard=D.pedidos; D.pedidos=[]; _vpMemo=null; poner({});
  var b=porMes();
  D.pedidos=dpGuard; _vpMemo=null;
  for(var k=0;k<120&&(!D.pedidos||D.pedidos.length<300);k++)await pausa(500);
  poner({});
  var c=porMes();
  out.entregas={};
  Object.keys(REF.ent).forEach(function(m){
    var x=[a[m]&&a[m].n,b[m]&&b[m].n,c[m]&&c[m].n]; out.entregas[m]=x.join('/')+' base '+REF.ent[m];
    if(m===ymHoy)return;
    if(!(x[0]===x[1]&&x[1]===x[2]))out.difs.push('entregas '+m+' cambian según lo cargado: '+x.join('/'));
    else if(x[0]!==REF.ent[m])out.difs.push('entregas '+m+' = '+x[0]+', la base dice '+REF.ent[m]);
  });
  Object.keys(REF.fact).forEach(function(m){ if(m===ymHoy)return; var v=c[m]&&c[m].fact; if(v==null||Math.abs(v-REF.fact[m])>REF.fact[m]*0.01)out.difs.push('facturado '+m+' = '+v+', la base dice '+REF.fact[m]); else if(v!==REF.fact[m])out.avisos.push('facturado '+m+' '+v+' vs base '+REF.fact[m]); });
  /* 2. El histórico */
  Object.keys(REF.hist).forEach(function(m){ var x=c[m], r=REF.hist[m]; if(!x){ out.difs.push('histórico '+m+' no aparece'); return; }
    if(x.n!==r.n||Math.abs(x.fact-r.fact)>1)out.difs.push('histórico '+m+': '+x.n+' / $'+x.fact+' vs base '+r.n+' / $'+r.fact); });
  out.mesCompleto=c;

  /* 3. Combinaciones */
  var opc=function(id){ return [].map.call(document.getElementById(id).options,function(o){return o.value;}); };
  var canales=opc('vtSubcanal'), periodos=['week','month','yoy','-1','5'], metricas=['fact','mb','ped','ticket','casas'], n=0, malas=[];
  var tMax={};
  canales.forEach(function(sc){ periodos.forEach(function(pe){
    poner({vtSubcanal:sc,vtBarrio:'__all',vtDow:pe,vtLect:'mes',vtWindow:'12'});
    var barrios=document.getElementById('vtBarrio').disabled?['__all']:opc('vtBarrio');
    barrios.forEach(function(ba){ metricas.forEach(function(me){ ['mes','p3'].forEach(function(le){
      if(le==='p3'&&pe!=='month'&&pe!=='yoy')return;
      var t=poner({vtSubcanal:sc,vtBarrio:ba,vtDow:pe,vtMetric:me,vtLect:le}); n++;
      var kk=pe+'/'+le; tMax[kk]=Math.max(tMax[kk]||0,t);
      var txt=document.getElementById('vtKpis').innerText+' '+document.getElementById('vtChart').textContent+' '+document.getElementById('vtTable').textContent;
      if(/NaN|undefined|Infinity|null/.test(txt))malas.push(sc+'·'+ba+'·'+pe+'·'+me+'·'+le+': '+(txt.match(/.{0,40}(NaN|undefined|Infinity|null).{0,20}/)||[''])[0]);
      if(/-\\$|\\$-/.test(txt))malas.push(sc+'·'+ba+'·'+pe+'·'+me+'·'+le+': monto negativo');
      if(!document.getElementById('vtChart').innerHTML.trim())malas.push(sc+'·'+ba+'·'+pe+'·'+me+'·'+le+': gráfico vacío');
    }); }); });
  }); });
  out.combinaciones=n; out.malas=malas.slice(0,40); out.nMalas=malas.length;
  Object.keys(tMax).forEach(function(k){ out.tiempos[k]=Math.round(tMax[k]); });

  /* 4. Tiempos de la primera pintada de cada vista con todos */
  [['month','mes','0'],['month','p3','0'],['yoy','mes','0'],['week','mes','0'],['week','mes','12']].forEach(function(v){
    var t=poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:v[0],vtLect:v[1],vtMetric:'fact',vtWindow:v[2]});
    out.tiempos['todos '+v.join('/')]=Math.round(t);
  });
  /* 4b. Lo visual que se mide: montos que se pisan, mínimo en un mes parcial, tabla de origen desbordada */
  var choques=[];
  [['week','mes','12','fact'],['month','mes','12','fact'],['month','mes','0','fact'],['month','p3','12','fact'],['month','mes','12','ticket'],['-1','mes','12','fact']].forEach(function(v){
    poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:v[0],vtLect:v[1],vtWindow:v[2],vtMetric:v[3]});
    var cs=[].map.call(document.querySelectorAll('#vtChart .vt-val'),function(e){ return {t:e.textContent,b:e.getBoundingClientRect()}; });
    for(var x=0;x<cs.length;x++)for(var y=x+1;y<cs.length;y++){ var A=cs[x].b,B=cs[y].b;
      if(A.left<B.right-1&&B.left<A.right-1&&A.top<B.bottom-1&&B.top<A.bottom-1)choques.push(v.join('/')+': '+cs[x].t+' × '+cs[y].t); }
    out['rotulos '+v.join('/')]=cs.length;
  });
  out.choques=choques.slice(0,10); if(choques.length)out.difs.push(choques.length+' montos del gráfico se pisan');
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'mes',vtWindow:'12',vtMetric:'fact'});
  out.kpisMes=document.getElementById('vtKpis').innerText.replace(/\\s+/g,' ');
  if(/M[íi]nimo · ene '26/i.test(out.kpisMes))out.difs.push('el mínimo por mes es ene-26, que es parcial');
  var og=document.getElementById('vtOrigen'); for(var q=0;q<20&&og&&og.hidden;q++)await pausa(300);
  if(og&&!og.hidden){ out.origen=[og.scrollWidth,og.clientWidth]; if(og.scrollWidth>og.clientWidth+1)out.difs.push('Casas nuevas por origen se sale de su caja ('+og.scrollWidth+' > '+og.clientWidth+')'); }
  /* 4c. Comparaciones justas: contra un parcial no hay %; con un barrio, jun-dic 2025 van sin registro */
  var fila=function(txt){ return [].filter.call(document.querySelectorAll('#vtTable .row'),function(r){ return r.firstElementChild&&r.firstElementChild.textContent.indexOf(txt)===0; })[0]; };
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'mes',vtWindow:'0',vtMetric:'fact'});
  var fb=fila('Febrero 2026'); out.feb26=fb?fb.lastElementChild.textContent:null;
  if(!fb||!/^—/.test(fb.lastElementChild.textContent.trim()))out.difs.push('feb-26 se compara contra ene-26 parcial: '+out.feb26);
  var bOpc=opc('vtBarrio').filter(function(v){ return v!=='__all'; });
  if(bOpc.length){
    poner({vtBarrio:bOpc[0]}); out.barrioProbado=bOpc[0];
    var ms25=['Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map(function(m){ var r=fila(m+' 2025'); return m+':'+(r?(r.classList.contains('vt-sin')?'sin':'$'+r.children[2].textContent):'no está'); });
    out.barrio2025=ms25.join(' ');
    if(ms25.some(function(x){ return !/:sin$/.test(x); }))out.difs.push('con barrio, 2025 no va sin registro: '+out.barrio2025);
    poner({vtDow:'week',vtWindow:'0'});
    if(/NaN|undefined/.test(document.getElementById('vtTable').textContent))out.difs.push('NaN con barrio por semana');
  }
  /* 4d. Promedio 3 meses: el «vs '25» compara promedio contra promedio */
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'p3',vtWindow:'0',vtMetric:'fact'});
  var c3=(window._tendComp||[]).join(' ');
  out.p3comp=(c3.match(/[+-]?\d+% contra el mismo promedio de 2025[^<]*/)||[''])[0];
  if(/contra (Ago|Sep|Oct|Nov|Dic) '25/.test(c3))out.difs.push('con promedio 3 meses compara contra un mes suelto de 2025');
  /* 5. Desborde */
  poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'mes',vtMetric:'fact',vtWindow:'12'});
  out.desborde=[document.documentElement.scrollWidth,document.documentElement.clientWidth,(document.getElementById('vTend')||{}).scrollWidth,(document.getElementById('vTend')||{}).clientWidth];
  /* 6. Lo que tarda en llegar: las dos lecturas que Tendencia necesita */
  out.red=performance.getEntriesByType('resource').filter(function(e){ return /rpc\\/(ventas_pantalla|historico_ventas_pantalla)/.test(e.name); })
    .map(function(e){ return e.name.replace(/.*rpc\\//,'')+' '+Math.round(e.duration)+' ms '+Math.round((e.encodedBodySize||e.transferSize||0)/1024)+' KB'; });
  out.err=window.__err.slice(0,8);
  return JSON.stringify(out);
})()`;

(async () => {
  const cli = await cdp.abrir();
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Runtime.enable');
    await cli.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: W < 600 ? 844 : 1000, deviceScaleFactor: 1, mobile: W < 600 });
    await cli.enviar('Page.addScriptToEvaluateOnNewDocument', { source: PREP });
    const t0 = Date.now();
    await cli.enviar('Page.navigate', { url: 'http://localhost:' + PUERTO + '/' + (process.env.PAGINA || 'app.html') });
    for (let i = 0; i < 120; i++) { try { if (await cdp.evaluar(cli, "typeof go==='function'&&!!window.D")) break; } catch (e) {} await new Promise((r) => setTimeout(r, 500)); }
    let r = await cdp.evaluar(cli, EXPR); if (typeof r === 'string') r = JSON.parse(r);
    r.total_s = Math.round((Date.now() - t0) / 1000);
    console.log(JSON.stringify(r, null, 1).slice(0, 9000));
    const foto = async (nombre, js) => {
      await cdp.evaluar(cli, js); await new Promise((x) => setTimeout(x, 700));
      await cdp.evaluar(cli, "document.getElementById('vTend').scrollIntoView({block:'start',inline:'nearest'});window.scrollTo(0,window.scrollY-60);");
      const shot = await cli.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: W < 600 ? 2000 : 1500, scale: 1 } });
      fs.writeFileSync(path.join(OUT, nombre + '_' + W + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const pon = (o) => "(function(){var o=" + JSON.stringify(o) + ";Object.keys(o).forEach(function(k){document.getElementById(k).value=o[k];});rTendencia();})()";
    await foto('semana', pon({ vtSubcanal: '__all', vtBarrio: '__all', vtDow: 'week', vtLect: 'mes', vtMetric: 'fact', vtWindow: '12' }));
    await foto('mes', pon({ vtDow: 'month', vtWindow: '12' }));
    await foto('mes_p3', pon({ vtDow: 'month', vtLect: 'p3', vtWindow: '0' }));
    await foto('yoy', pon({ vtDow: 'yoy', vtLect: 'mes' }));
    await foto('yoy_ped', pon({ vtDow: 'yoy', vtMetric: 'ped' }));
    await foto('viernes', pon({ vtDow: '5', vtMetric: 'fact', vtWindow: '12' }));
    process.exitCode = (r.difs && r.difs.length) || r.nMalas ? 1 : 0;
  } finally { try { cli.matar(); } catch (e) {} }
})();
