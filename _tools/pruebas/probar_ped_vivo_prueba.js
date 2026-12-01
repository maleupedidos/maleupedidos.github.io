/* Encargo 4: una señal de pedidos de un pedido que NO tengo (PRUEBA del robot) no baja la lista entera; uno que SÍ
   tenía y no vuelve (borrado) sí. Corre sobre el ERP local con ?prueba=1, sin backend: se reemplazan _pedArmaClaves
   (devuelve lo que se le diga) y _pedVivoTodo (cuenta). APP=<url> para probar otra copia. */
const cdp = require('./cdp.js');
const URL = process.env.APP || 'http://localhost:8080/app.html?prueba=1';
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const cli = await cdp.abrir(); let mal = 0;
  const ok = (c, t, x) => { console.log((c ? '  ok   ' : '  MAL  ') + t + (c ? '' : ' · ' + JSON.stringify(x))); if (!c) mal++; };
  try {
    await cli.enviar('Page.enable'); await cli.enviar('Page.navigate', { url: URL });
    let listo = false;
    for (let i = 0; i < 120 && !listo; i++) { await pausa(500); listo = await cdp.evaluar(cli, `typeof _pedVivoSenal==='function'&&typeof _sbClavePedido==='function'`).catch(() => false); }
    if (!listo) throw new Error('el ERP no arrancó');
    await cdp.evaluar(cli, `(function(){ if(typeof D==='undefined'||!D){ D={}; } window.__todo=0; window.__pedidos=[];
      window._palancaVal=(function(v){ return function(k){ return k==='pedidosArma'?'si':v(k); }; })(window._palancaVal);
      window._pedVivoTodo=function(){ window.__todo++; return Promise.resolve(true); };
      window._pedArmaClaves=function(ids){ window.__pedidos.push(ids); return Promise.resolve(window.__vuelve||[]); };
      D.pedidos=[{h:'Home',n:'2593',c:'Real',es:'Pendiente',p:[]}]; return 1; })()`);
    const senal = async (ids, vuelve) => {
      await cdp.evaluar(cli, `(function(){ window.__todo=0; window.__vuelve=${JSON.stringify(vuelve)}; _pedVivoSenal({n:${ids.length},ids:${JSON.stringify(ids)}}); return 1; })()`);
      await pausa(1500);
      return cdp.evaluar(cli, `({todo:window.__todo, pidio:window.__pedidos.length})`);
    };
    let r = await senal(['Home|907447'], []);
    ok(r.todo === 0, 'un pedido PRUEBA que nunca tuve no baja la lista entera', r);
    r = await senal(['Red|907320', 'Home|907321'], []);
    ok(r.todo === 0, 'dos PRUEBA juntos tampoco', r);
    r = await senal(['Home|2593'], []);
    ok(r.todo === 1, 'uno que TENÍA y no vuelve (borrado) sí baja la lista entera', r);
    r = await senal(['Home|2593', 'Home|907447'], [{ h: 'Home', n: '2593', c: 'Real', es: 'Entregado', p: [] }]);
    ok(r.todo === 0, 'el real vuelve y el PRUEBA no: aplica el real, sin la lista entera', r);
    const es = await cdp.evaluar(cli, `(D.pedidos.filter(function(q){return q.n==='2593';})[0]||{}).es`);
    ok(es === 'Entregado', 'y el real quedó actualizado', es);
  } catch (e) { console.log('  MAL  reventó: ' + e.message); mal++; }
  finally { cli.matar(); }
  console.log(mal ? mal + ' MAL' : 'todo bien'); process.exit(mal ? 1 : 0);
})();
