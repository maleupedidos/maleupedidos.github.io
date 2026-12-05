/* Candados del robot (4/12/2026, alerta #1027).

   QUÉ PASÓ: el robot nocturno (auditoria_flujos.js, bloque «Red: la bolsa») puso el reloj de la página en el viernes
   siguiente y tocó «Le di la bolsa» de una representante real: la bolsa REAL de una representante. Buscaba un botón de dar la bolsa
   «que fuera de PRUEBA», pero lo comprobaba sobre todo el panel de RUTA (que decía «Sigue: PRUEBA Robot») y después
   tocaba el PRIMER botón que veía. La base aceptó: 4 pedidos reales entregados a la representante y 14 unidades fuera
   del Depósito Ustariz.

   Dos candados, independientes (si uno falla, el otro frena):
   1. EN EL TOQUE (`ES_PRUEBA_FN`): un toque que escribe solo vale sobre un elemento que demuestra ser de PRUEBA.
      - Si su `onclick` trae claves de pedido («Red|2645», como «Le di la bolsa» y «Entregado»), TODAS tienen que ser de
        pedidos PRUEBA. Es lo más firme: el botón dice a qué pedido le escribe.
      - Si no trae claves: su `onclick` nombra a PRUEBA, o la tarjeta más chica que lo tiene SOLO a él dice PRUEBA. La
        subida se corta en la pantalla (#rutaView, #armadoView…) y no lee el «Sigue: …»: RUTA muestra UNA parada por vez,
        así que la pantalla entera tiene un solo botón y el «Sigue: PRUEBA Robot» la hacía pasar por PRUEBA. Es el bug.
   2. EN LA RED (`GUARDA_INIT`, se instala antes que el ERP): toda escritura a la base o a Apps Script se revisa ANTES de
      salir del navegador. Si nombra un representante que no es PRUEBA, o un pedido que no es de un cliente o
      representante PRUEBA (por hoja|número, por fila, o por clave «Red|2660»), no sale: el ERP recibe un 418 y la
      escritura queda en `window.__bloqueos`, que el robot informa como MAL.

   Lo prueba `_tools/pruebas/probar_robot_guarda.js` (sin base: todo contra un servidor falso). */

/* Corre en la página. `e`: el elemento; `sel`: el selector con que se lo buscó. */
const ES_PRUEBA_FN = `function(e, sel){
  var PR=/prueba/i, oc=e.getAttribute('onclick')||'';
  var ks=oc.match(/(Home|Red|Clubes|Catering|B2B|Pilar|Domiciliario|Estancias|Tienda|Venta Directa)[|]R?-?[0-9]+/g);
  if(ks){ var S=typeof window.__guardaRefs==='function'?window.__guardaRefs():{};
    return ks.every(function(k){ var m=/^(.+)[|]R?-?([0-9]+)$/.exec(k); return !!(m&&S['n:'+m[1]+'|'+m[2]]); }); }
  if(PR.test(oc))return true;
  function propio(a){ var c=a.cloneNode(true); [].slice.call(c.querySelectorAll('*')).forEach(function(x){ if(/^[\\s]*Sigue\\b/.test(x.textContent||'')&&x.parentNode)x.parentNode.removeChild(x); }); return c.textContent||''; }
  for(var a=e.parentElement;a&&a!==document.body;a=a.parentElement){
    if(a.querySelectorAll(sel).length>1)return false;
    if(/^(rutaView|armadoView|cobrosView|pg-|p-)/.test(a.id||''))return false;
    if(PR.test(propio(a)))return true;
  }
  return false;
}`;

const GUARDA_INIT = `
window.__bloqueos=[]; window.__pruebaRefs=window.__pruebaRefs||[];
window.__esPrueba=${ES_PRUEBA_FN};
(function(){
  var PR=/prueba/i, HOJAS=/^(Home|Red|Clubes|Catering|B2B|Pilar|Domiciliario|Estancias|Tienda|Venta Directa)$/;
  function num(n){ return String(n==null?'':n).replace(/^R-?/,'').replace(/[^0-9-]/g,''); }
  function refs(){
    var s={};
    /* La fila que mandan Ruta y la bolsa es la r del pedido (source_row; −n en los que nacieron en la base). */
    function add(h,n,c,v,r){ if(!(PR.test(c||'')||PR.test(v||'')))return; var k=num(n); if(h==null||!k)return; s['n:'+h+'|'+k]=1; s['r:-'+k]=1; if(Number(r))s['r:'+Number(r)]=1; }
    try{ var P=(typeof D!=='undefined'&&D&&D.pedidos)||[]; P.forEach(function(p){ add(p.h,p.n,p.c,p.v||p.vend||p.vendedor||p.quien||p.z,p.r); }); }catch(e){}
    try{ (window.__pruebaRefs||[]).forEach(function(k){ s[k]=1; }); }catch(e){}
    /* Los pedidos PRUEBA que creó el robot (marcarPrueba): sobreviven a una recarga de la página. */
    try{ JSON.parse(localStorage.getItem('robot_prueba_refs')||'[]').forEach(function(k){ s[k]=1; }); }catch(e){}
    return s;
  }
  function malo(o,S){
    var out=[];
    (function w(x,k){
      if(x==null)return;
      if(Array.isArray(x)){ x.forEach(function(y){ w(y,k); }); return; }
      if(typeof x==='object'){
        if(x.hoja!=null&&x.id!=null&&HOJAS.test(String(x.hoja))){ var kk='n:'+x.hoja+'|'+num(x.id); if(!S[kk])out.push(x.hoja+' #'+num(x.id)); }
        /* (5/12/2026, #1030) Un renglón de recepción de una OC de PRUEBA (proveedor y producto PRUEBA): sus «rows» son filas
           de la OC, no de un pedido. Leídas como pedidos, el candado frenaba la recepción PRUEBA y la bolsa quedaba sin llegar. */
        var ocPrueba=x.prov!=null&&PR.test(String(x.prov))&&PR.test(String(x.abbr||x.prod||''));
        Object.keys(x).forEach(function(c){ if(ocPrueba&&/^rows?$/i.test(c))return; w(x[c],c); });
        return;
      }
      var v=String(x).trim();
      if(/^(vendedor|representante|rep|repNombre)$/i.test(k||'')&&v&&!PR.test(v))out.push(k+'='+v);
      if(/^rows?$/i.test(k||'')&&/^-?[0-9]+$/.test(v)&&Number(v)!==0&&!S['r:'+Number(v)])out.push('fila '+v);
      var m=/^([A-Za-z ]+)[|]R?-?([0-9]+)$/.exec(v); if(m&&HOJAS.test(m[1])&&!S['n:'+m[1]+'|'+m[2]])out.push(v);
    })(o,'');
    return out;
  }
  window.__guardaMalo=function(b){ return malo(b,refs()); };
  window.__guardaRefs=refs;
  var LECTURA=/_pantalla|_datos|_light|robot_verificar|robot_limpiar|ui_medicion|ui_uso|auth[/]v1[/]/;
  var f=window.fetch;
  window.fetch=function(u,x){
    var s=String(u&&u.url||u), m=String((x&&x.method)||(u&&u.method)||'GET').toUpperCase();
    if(m==='POST'&&/[/]rpc[/]|script[.]google|macros[/]s[/]/.test(s)&&!LECTURA.test(s)){
      var b=null; try{ b=JSON.parse(String((x&&x.body)||'')||'{}'); }catch(e){ b=null; }
      var bad=b?malo(b,refs()):[];
      if(bad.length){
        var it={u:s.replace(/^.*[/]rpc[/]/,'rpc/').slice(0,70),b:String((x&&x.body)||'').slice(0,900),t:Date.now(),
          r:'418 BLOQUEADO por el robot, no es PRUEBA: '+bad.slice(0,6).join(', ')};
        window.__bloqueos.push(it); try{ if(window.__posts)window.__posts.push(it); }catch(e){}
        return Promise.resolve(new Response(JSON.stringify({ok:false,error:'robot: escritura bloqueada, no es PRUEBA',bloqueado:bad}),{status:418,headers:{'Content-Type':'application/json'}}));
      }
      /* (5/12/2026, #1030) EL ALTA DE UN PEDIDO PRUEBA ANOTA SU NÚMERO ANTES DE CONTESTAR. Un pedido recién creado no está en
         D.pedidos, y el robot lo anotaba después (marcarPrueba): el cobro que sale solo al volver el alta («Ya me pagó» sin
         señal) o el pago a cuenta de la propina llegaban antes y el candado los frenaba. Solo si el cliente es PRUEBA. */
      var pa=b&&(b.p||b), altaPrueba=/alta/i.test(s)&&pa&&PR.test(String(pa.nombre||pa.cliente||''));
      if(altaPrueba)return f.apply(this,arguments).then(function(r){
        return r.clone().text().then(function(t){
          var mm=/"n"\\s*:\\s*"?(\\d+)/.exec(t)||/"ref"\\s*:\\s*"?(\\d+)/.exec(t);
          if(mm){ var h=HOJAS.test(String(pa.canal||''))?String(pa.canal):'Home', ks=['n:'+h+'|'+mm[1],'r:-'+mm[1]];
            window.__pruebaRefs.push(ks[0],ks[1]);
            try{ var g=JSON.parse(localStorage.getItem('robot_prueba_refs')||'[]'); localStorage.setItem('robot_prueba_refs',JSON.stringify(g.concat(ks).slice(-400))); }catch(e){} }
          return r;
        },function(){ return r; });
      });
    }
    return f.apply(this,arguments);
  };
})();`;

module.exports = { GUARDA_INIT, ES_PRUEBA_FN };
