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
   5. Desborde horizontal y fotos.
   (8/12/2026, tanda 3) Además:
   6. EJE COMPLETO: con Ventana N, Por semana y Por mes tienen N períodos (lo de antes del canal en 0, lo sin registro en
      null, nunca cortado); Año contra año tiene 12 meses y lo que todavía no pasó es null.
   7. MARGEN %: cada período = margen ÷ facturado; sin facturado, null («—», no 0% ni NaN); el promedio 3 meses ponderado;
      los cambios en «pp».
   8. AL MISMO DÍA: en Por semana y Por mes, el período en curso contra el anterior y el del año pasado al mismo día.
   9. POR DÍA DE LA SEMANA: cada período del desplegable × canal × métrica (× barrio con Todos), comparar con anterior /
      año pasado / sin comparar. Siete días; el promedio = total ÷ días con registro; lo que no pasó, null; el día por día
      con el eje completo (semana 7, mes del 1 al último, año 12); sin rótulos encimados. Y noviembre 2026 contra la base
      (REF.dow: entregas, facturado y días por día de la semana, con la regla de `_eerr_entregas`).
   Contra el código anterior (sin la vista nueva ni Margen %) da rojo: `PAGINA=<app viejo> node auditar_tendencia.js`. */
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
  var poner=function(o){ ['vtSubcanal','vtBarrio','vtDow','vtLect','vtMetric','vtWindow','vtDiaPer','vtDiaCmp'].forEach(function(id){ if(o[id]!==undefined){ var el=document.getElementById(id); if(el)el.value=o[id]; } }); TEND_REP=null; var t=performance.now(); rTendencia(); return performance.now()-t; };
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
  /* (8/12) Las métricas y los períodos que el desplegable TIENE que ofrecer: si falta uno, es rojo (no se saltea). */
  var metricas=['fact','mb','mbp','ped','ticket','casas','prod'], periodos=['week','month','yoy','dow'];
  metricas.concat(periodos).forEach(function(v){ if(opc('vtMetric').concat(opc('vtDow')).indexOf(v)<0)out.difs.push('el desplegable no tiene «'+v+'»'); });
  /* Unidades necesita el catálogo: se pide una vez antes de recorrer. */
  poner({vtMetric:'prod',vtDow:'month'}); for(var qc=0;qc<40&&!_tendCat;qc++)await pausa(500); poner({vtMetric:'fact'});
  var canales=opc('vtSubcanal'), n=0, malas=[], ejeMal=[], vaciasExpl=[];
  var hoyD=new Date();
  var mira=function(tag){
    var txt=document.getElementById('vtKpis').innerText+' '+document.getElementById('vtChart').textContent+' '+document.getElementById('vtTable').textContent;
    if(/NaN|undefined|Infinity|null/.test(txt))malas.push(tag+': '+(txt.match(/.{0,40}(NaN|undefined|Infinity|null).{0,20}/)||[''])[0]);
    /* «$-2k» está mal escrito siempre; «-$2k» solo puede ser un margen (el histórico tiene días con margen negativo). */
    if(/\\$-/.test(txt)||(!/·mb·/.test(tag)&&/-\\$/.test(txt)))malas.push(tag+': monto negativo · '+(txt.match(/.{0,30}(-\\$|\\$-).{0,12}/)||[''])[0]);
    if(/-0(,0)? ?(%|pp)/.test(txt))malas.push(tag+': un «-0%» · '+(txt.match(/.{0,40}-0(,0)? ?(%|pp)/)||[''])[0]);
    if(!document.getElementById('vtChart').innerHTML.trim())malas.push(tag+': gráfico vacío');
    if(/Sin datos para esta combinación/.test(txt))malas.push(tag+': «Sin datos para esta combinación»');
  };
  var tMax={};
  canales.forEach(function(sc){ periodos.forEach(function(pe){
    poner({vtSubcanal:sc,vtBarrio:'__all',vtDow:pe,vtLect:'mes',vtWindow:'12'});
    var barrios=document.getElementById('vtBarrio').disabled?['__all']:opc('vtBarrio');
    barrios.forEach(function(ba){ metricas.forEach(function(me){ ['mes','p3'].forEach(function(le){
      if(le==='p3'&&pe!=='month'&&pe!=='yoy')return;
      var tag=sc+'·'+ba+'·'+pe+'·'+me+'·'+le;
      var t=poner({vtSubcanal:sc,vtBarrio:ba,vtDow:pe,vtMetric:me,vtLect:le}); n++;
      if(document.getElementById('vtDow').value!==pe||document.getElementById('vtMetric').value!==me){ malas.push(tag+': la opción no existe'); return; }
      var kk=pe+'/'+le; tMax[kk]=Math.max(tMax[kk]||0,t);
      mira(tag);
      /* 6. Eje completo */
      var U=window._tendUltima||{};
      if(pe==='week'||pe==='month'){
        var se=U.serie||[];
        if(U.per!==pe)ejeMal.push(tag+': no dibujó la serie');
        else if(!se.length&&document.querySelector('#vtChart .empty')){
          /* Vacía, pero diciendo por qué (un canal sin ventas, un barrio que solo compra por kilo): no es un eje roto. */
          var why=document.querySelector('#vtChart .empty').textContent;
          if(/Sin datos/.test(why))ejeMal.push(tag+': vacía sin decir por qué'); else vaciasExpl.push(tag+': '+why.slice(0,90));
        }
        else if(se.length!==12)ejeMal.push(tag+': '+se.length+' períodos con Ventana 12');
        se.forEach(function(x){ if(x.sin&&x.v!=null)ejeMal.push(tag+': '+x.key+' sin registro con valor '+x.v); });
        if(me==='mbp')se.forEach(function(x){ var e=x.fact>0?x.mb/x.fact*100:null; if(!x.sin&&((e==null)!==(x.v==null)||(e!=null&&Math.abs(e-x.v)>0.01)))ejeMal.push(tag+': margen % de '+x.key+' = '+x.v+', margen ÷ facturado = '+e); });
      }else if(pe==='yoy'){
        (U.anios||[]).forEach(function(a){ if(a.vals.length!==12)ejeMal.push(tag+': '+a.a+' tiene '+a.vals.length+' meses');
          if(a.a===hoyD.getFullYear())a.vals.forEach(function(v,m){ if(m>hoyD.getMonth()&&v!=null)ejeMal.push(tag+': '+a.a+'-'+(m+1)+' todavía no pasó y vale '+v); }); });
      }else if(pe==='dow'){
        if(U.per!=='dow')ejeMal.push(tag+': no dibujó por día de la semana');
        else if(!U.vacio&&(U.dias||[]).length!==7)ejeMal.push(tag+': '+(U.dias||[]).length+' días de la semana');
      }
    }); }); });
  }); });
  /* 9. POR DÍA DE LA SEMANA: cada período del desplegable × canal × métrica (con barrio Todos), y comparar con. */
  var nd=0, diasMal=[], choquesD=[], paresD=0;
  var diasMes=function(y,m){ return new Date(y,m+1,0).getDate(); };
  var esperadoEje=function(k){
    if(k==='sem0'||k==='sem1')return 7;
    if(k==='mes0')return diasMes(hoyD.getFullYear(),hoyD.getMonth());
    var m=/^m:(\\d{4})-(\\d\\d)$/.exec(k); if(m)return diasMes(+m[1],+m[2]-1);
    if(k==='u3m')return 3; if(k==='u12m')return 12; if(/^a:/.test(k))return 12; if(k==='u4s')return 28;
    return null;
  };
  /* Rótulos encimados: se comparan de a pares las cajas que se ven, y se cuentan los pares mirados. */
  var chocan=function(sel,tag){
    var cs=[].map.call(document.querySelectorAll(sel),function(e){ return {t:e.textContent,b:e.getBoundingClientRect()}; }).filter(function(x){ return x.b.width>0; });
    for(var x=0;x<cs.length;x++)for(var y=x+1;y<cs.length;y++){ var A=cs[x].b,B=cs[y].b; paresD++;
      if(A.left<B.right-1&&B.left<A.right-1&&A.top<B.bottom-1&&B.top<A.bottom-1)choquesD.push(tag+': «'+cs[x].t+'» × «'+cs[y].t+'»'); }
  };
  if(opc('vtDow').indexOf('dow')>=0){
    poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'dow',vtMetric:'fact',vtDiaCmp:'ant'});
    var pers=opc('vtDiaPer');
    out.diaPeriodos=pers.length;
    ['sem0','sem1','u4s','mes0','u3m','u12m','rango'].forEach(function(k){ if(pers.indexOf(k)<0)diasMal.push('falta el período «'+k+'»'); });
    var tD0=performance.now();
    canales.forEach(function(sc){ metricas.forEach(function(me){ pers.forEach(function(pk){
      var tag='dow·'+sc+'·'+me+'·'+pk;
      poner({vtSubcanal:sc,vtBarrio:'__all',vtDow:'dow',vtMetric:me,vtDiaPer:pk,vtDiaCmp:'ant'}); nd++;
      mira(tag);
      var U=window._tendUltima||{};
      if(U.per!=='dow'){ diasMal.push(tag+': no dibujó'); return; }
      if(U.vacio)return;
      U.dias.forEach(function(d){
        if(!d.dias&&d.v!=null)diasMal.push(tag+': '+d.d+' sin días y vale '+d.v);
        if(d.v!=null&&!isFinite(d.v))diasMal.push(tag+': '+d.d+' = '+d.v);
        if(d.dias&&me!=='ticket'&&me!=='mbp'&&d.v==null)diasMal.push(tag+': '+d.d+' tiene '+d.dias+' días y no tiene valor');
        if(d.dias&&me==='fact'&&Math.abs(d.v-d.fact/d.dias)>0.5)diasMal.push(tag+': '+d.d+' el promedio no es total ÷ días ('+d.v+' vs '+d.fact+'/'+d.dias+')');
        if(d.dias&&me==='ped'&&Math.abs(d.v-d.ent/d.dias)>1e-9)diasMal.push(tag+': '+d.d+' entregas no es total ÷ días');
        if(me==='mbp'&&d.dias&&(d.fact>0?Math.abs(d.v-d.mb/d.fact*100)>0.05:d.v!=null))diasMal.push(tag+': '+d.d+' margen % mal');
      });
      /* Un reparto vie–dom con días de la semana que no pasaron no es un dato («Vie a dom: 0%» un lunes). */
      if(U.dias.some(function(d){ return !d.dias; })&&U.finde!=null)diasMal.push(tag+': reparto vie a dom ('+U.finde+'%) con días que no pasaron');
      if(/Vie a dom: 0%/.test(document.getElementById('vtKpis').innerText)&&U.dias.some(function(d){ return !d.dias; }))diasMal.push(tag+': «Vie a dom: 0%» con días que no pasaron');
      var e=U.eje, esp=esperadoEje(pk);
      if(!e)diasMal.push(tag+': sin día por día');
      else {
        if(esp!=null&&e.cats!==esp)diasMal.push(tag+': el día por día tiene '+e.cats+' categorías, debería '+esp);
        e.vals.forEach(function(v,i){ if((e.fut[i]||e.sin[i])&&v!=null)diasMal.push(tag+': categoría '+i+' no pasó / sin registro y vale '+v); });
        if(pk==='sem0'){ var hoyK=(hoyD.getDay()+6)%7; for(var q=hoyK;q<7;q++)if(!e.fut[q]||e.vals[q]!=null)diasMal.push(tag+': '+['lun','mar','mié','jue','vie','sáb','dom'][q]+' de esta semana todavía no pasó y no está vacío'); }
        if(pk==='mes0'){ for(var q2=hoyD.getDate()-1;q2<e.cats;q2++)if(e.vals[q2]!=null)diasMal.push(tag+': el día '+(q2+1)+' todavía no pasó y vale '+e.vals[q2]); }
      }
      if(sc==='__all'&&(me==='fact'||me==='ped'||me==='mbp')){
        chocan('#vtChart .vt-wrap .vt-bar-v, #vtChart .vt-wrap .vt-bar-s, #vtChart .vt-wrap .vt-xlbl, #vtChart .vt-wrap .vt-xsub, #vtChart .vt-wrap .vt-bar-n',tag+' barras');
        chocan('#vtChart .vt-dxd .vt-xlbl, #vtChart .vt-dxd .vt-val',tag+' día por día');
      }
    }); }); });
    out.tiempos['dow (promedio por pintada)']=Math.round((performance.now()-tD0)/Math.max(1,nd));
    /* Con cada barrio (canal Todos) y los tres modos de comparar. */
    poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'dow',vtDiaPer:'mes0'});
    var bars=document.getElementById('vtBarrio').disabled?['__all']:opc('vtBarrio');
    ['ant','anio','no'].forEach(function(cm){ bars.forEach(function(ba){ ['sem0','mes0',pers.filter(function(x){ return /^m:/.test(x); })[0],'a:'+(hoyD.getFullYear()-1),'u12m'].forEach(function(pk){ metricas.forEach(function(me){
      var tag='dow·'+ba+'·'+pk+'·'+me+'·'+cm; poner({vtSubcanal:'__all',vtBarrio:ba,vtDow:'dow',vtMetric:me,vtDiaPer:pk,vtDiaCmp:cm}); nd++; mira(tag);
      var U=window._tendUltima||{}; if(U.per!=='dow'){ diasMal.push(tag+': no dibujó'); return; }
      if(cm==='no'&&U.cmp)diasMal.push(tag+': «sin comparar» y compara');
      if(cm!=='no'&&!U.vacio&&!U.cmp)diasMal.push(tag+': no armó la comparación');
    }); }); }); });
    /* El cruce contra la base: noviembre 2026, todos los canales. */
    Object.keys(REF.dow||{}).forEach(function(ym){
      poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'dow',vtMetric:'fact',vtDiaPer:'m:'+ym,vtDiaCmp:'ant'});
      var U=window._tendUltima, R=REF.dow[ym]; if(!U||!U.dias){ out.difs.push('dow '+ym+': no dibujó'); return; }
      out['dow '+ym]=U.dias.map(function(d){ return d.d+' '+d.ent+' ent. $'+d.fact+' ('+d.dias+' días)'; }).join(' · ')+' · vie a dom '+(U.finde==null?'—':U.finde.toFixed(1)+'%');
      U.dias.forEach(function(d,i){
        if(d.ent!==R.ent[i])out.difs.push('dow '+ym+' '+d.d+': '+d.ent+' entregas, la base dice '+R.ent[i]);
        if(Math.abs(d.fact-R.fact[i])>1)out.difs.push('dow '+ym+' '+d.d+': $'+d.fact+', la base dice $'+R.fact[i]);
        if(d.dias!==R.dias[i])out.difs.push('dow '+ym+' '+d.d+': '+d.dias+' días, el calendario dice '+R.dias[i]);
      });
      var fin=R.ent[4]+R.ent[5]+R.ent[6], tt=R.ent.reduce(function(a,b){ return a+b; },0);
      if(Math.abs(U.finde-fin/tt*100)>0.05)out.difs.push('dow '+ym+': vie a dom '+U.finde+'%, la base '+(fin/tt*100).toFixed(2)+'%');
      if(!/Vie a dom: \\d+%/.test(document.getElementById('vtKpis').innerText))out.difs.push('dow '+ym+': no está el número «Vie a dom: X%»');
    });
  }else out.difs.push('no existe la vista «Por día de la semana»');
  out.combinacionesDias=nd; out.diasMal=diasMal.slice(0,30); out.nDiasMal=diasMal.length;
  out.ejeMal=ejeMal.slice(0,20); out.nEjeMal=ejeMal.length;
  out.vaciasExplicadas=vaciasExpl.length+' · '+vaciasExpl.slice(0,6).join(' | ');
  out.choquesDias=choquesD.slice(0,15); out.paresDias=paresD;
  if(diasMal.length)out.difs.push(diasMal.length+' problemas en Por día de la semana');
  if(ejeMal.length)out.difs.push(ejeMal.length+' problemas de eje (períodos de la ventana, futuro o margen %)');
  if(choquesD.length)out.difs.push(choquesD.length+' rótulos encimados en Por día de la semana (sobre '+paresD+' pares)');
  /* 7b. Margen %: el promedio de 3 meses ponderado (margen de los 3 ÷ facturado de los 3), y los cambios en pp. */
  if(opc('vtMetric').indexOf('mbp')>=0){
    poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:'month',vtLect:'mes',vtMetric:'mbp',vtWindow:'0'});
    var sm=(window._tendUltima.serie||[]).slice(), mp={}; sm.forEach(function(x,i){ mp[x.key]=i; });
    poner({vtLect:'p3'});
    var s3=window._tendUltima.serie||[], m3mal=0, m3ok=0;
    s3.forEach(function(x){ var i=mp[x.key]; if(i==null||i<2||x.sin)return; var tr=sm.slice(i-2,i+1); if(tr.some(function(q){ return q.sin; }))return;
      var f=0,m=0; tr.forEach(function(q){ f+=q.fact; m+=q.mb; }); var e=f>0?m/f*100:null; if(e==null||Math.abs(e-x.v)>0.05)m3mal++; else m3ok++; });
    out.mbpP3=m3ok+' meses ponderados ok, '+m3mal+' mal'; if(m3mal||!m3ok)out.difs.push('margen % con promedio 3 meses: '+m3mal+' meses no son ponderados ('+m3ok+' ok)');
    poner({vtLect:'mes',vtWindow:'12'});
    var tm=document.getElementById('vtTable').textContent;
    if(!/pp/.test(tm)||/\\d% vs '/.test(tm))out.difs.push('margen %: los cambios de la tabla no van en pp');
    if(!/Promedio ponderado/i.test(document.getElementById('vtKpis').innerText))out.difs.push('margen %: el promedio no dice que es ponderado');
  }else out.difs.push('no existe la métrica «Margen %»');
  /* 8. Al mismo día (Por semana y Por mes). */
  ['week','month'].forEach(function(pe){ ['fact','ped','mbp','ticket'].forEach(function(me){
    poner({vtSubcanal:'__all',vtBarrio:'__all',vtDow:pe,vtLect:'mes',vtMetric:me,vtWindow:'12'});
    var M=window._tendMismoDia, k=document.getElementById('vtKpis').innerText;
    if(!M||!/al mismo d[ií]a/i.test(k)){ out.difs.push('falta el KPI «al mismo día» en '+pe+'/'+me); return; }
    out['mismoDia '+pe+'/'+me]=k.split(/\\n/).slice(0,4).join(' · ');
    var se=window._tendUltima.serie, u=se[se.length-1];
    if(me==='fact'&&Math.round(M.cur)!==Math.round(u.fact))out.difs.push('al mismo día '+pe+': $'+M.cur+' no es lo que va del período ($'+u.fact+')');
    if(!/(vs|sin registro)/.test(M.l1)||!/(vs|sin registro)/.test(M.l2))out.difs.push('al mismo día '+pe+'/'+me+': falta la comparación ('+M.l1+' | '+M.l2+')');
    if(me==='mbp'&&/\\d%\\s+vs/.test(M.l1+M.l2))out.difs.push('al mismo día margen %: el cambio no va en pp');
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
  [['week','mes','12','fact'],['month','mes','12','fact'],['month','mes','0','fact'],['month','p3','12','fact'],['month','mes','12','ticket'],['month','mes','12','mbp']].forEach(function(v){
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
    console.log(JSON.stringify(r, null, 1).slice(0, 16000));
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
    await foto('mbp', pon({ vtDow: 'month', vtLect: 'mes', vtMetric: 'mbp', vtWindow: '12' }));
    const ant = await cdp.evaluar(cli, "(function(){var d=new Date();d=new Date(d.getFullYear(),d.getMonth()-1,1);return 'm:'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');})()");
    await foto('dias_mes', pon({ vtDow: 'dow', vtMetric: 'fact', vtDiaPer: ant, vtDiaCmp: 'ant' }));
    await foto('dias_ped_anio', pon({ vtDow: 'dow', vtMetric: 'ped', vtDiaPer: ant, vtDiaCmp: 'anio' }));
    await foto('dias_semana', pon({ vtDow: 'dow', vtMetric: 'fact', vtDiaPer: 'sem0', vtDiaCmp: 'ant' }));
    await foto('dias_anio', pon({ vtDow: 'dow', vtMetric: 'mbp', vtDiaPer: 'u12m', vtDiaCmp: 'anio' }));
    process.exitCode = (r.difs && r.difs.length) || r.nMalas ? 1 : 0;
    console.log(process.exitCode ? 'MAL: ' + ((r.difs || []).length) + ' diferencias, ' + (r.nMalas || 0) + ' combinaciones malas' : 'OK');
  } finally { try { cli.matar(); } catch (e) {} }
})();
