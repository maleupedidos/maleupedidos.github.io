/* Cliente CDP minimo, copiado de _tools/humo.js para reusarlo en diagnosticos. */
const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process');
const CHROMES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  /* Linux (GitHub Actions, el robot nocturno — 4/11/2026) */
  '/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'
];
function buscarChrome(){ if(process.env.CHROME_BIN&&fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN; for(const c of CHROMES) if(fs.existsSync(c)) return c; throw new Error('no hay Chrome'); }
/* (2/12/2026) 40 s y no 15: en el runner de GitHub el robot reventó a los 15 s justos con «Chrome no abrio el puerto» (run
   47005415928, 21:42) y 0 pasos, en una corrida y no en las anteriores. `proc` deja de esperar si Chrome ya se murió. */
async function esperarPagina(puerto, intentos=160, proc){
  for(let i=0;i<intentos;i++){
    if(proc&&proc.exitCode!==null) break;
    try{ const r=await fetch('http://127.0.0.1:'+puerto+'/json/list'); const l=await r.json();
      const p=l.find(t=>t.type==='page'&&t.webSocketDebuggerUrl); if(p) return p.webSocketDebuggerUrl; }catch(e){}
    await new Promise(r=>setTimeout(r,250));
  }
  throw new Error('Chrome no abrio el puerto');
}
function conectar(url){
  const ws=new WebSocket(url); let id=0; const pend=new Map(); const oy=[];
  ws.addEventListener('message',ev=>{ const m=JSON.parse(ev.data);
    if(m.id&&pend.has(m.id)){ const{ok,mal}=pend.get(m.id); pend.delete(m.id); m.error?mal(new Error(m.error.message)):ok(m.result); }
    else if(m.method) oy.forEach(f=>f(m.method,m.params)); });
  const listo=new Promise((res,rej)=>{ ws.addEventListener('open',res); ws.addEventListener('error',()=>rej(new Error('no conecte'))); });
  return { listo,
    enviar(method,params){ return new Promise((ok,mal)=>{ const i=++id; pend.set(i,{ok,mal}); ws.send(JSON.stringify({id:i,method,params:params||{}})); }); },
    escuchar(f){ oy.push(f); }, cerrar(){ try{ws.close();}catch(e){} } };
}
/* Lanza Chrome y espera su puerto. Si no abre, reintenta UNA vez con otro puerto y otro perfil, y el error dice qué
   contestó Chrome (código de salida y lo último que escribió): antes, con stdio 'ignore', no quedaba ningún rastro. */
function lanzar(chrome){
  const perfil=fs.mkdtempSync(path.join(os.tmpdir(),'maleu-diag-'));
  const puerto=9222+Math.floor(Math.random()*500);
  const args=['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--remote-debugging-address=127.0.0.1','--remote-debugging-port='+puerto,'--user-data-dir='+perfil,'about:blank'];
  if(process.platform==='linux') args.unshift('--no-sandbox','--disable-dev-shm-usage');
  const proc=spawn(chrome,args,{stdio:['ignore','ignore','pipe']});
  let err=''; proc.stderr.on('data',(b)=>{ err=(err+b.toString()).slice(-1500); });
  return {proc,perfil,puerto,err:()=>err};
}
function soltar(l){ try{l.proc.kill();}catch(e){} try{fs.rmSync(l.perfil,{recursive:true,force:true});}catch(e){} }
async function abrir(opts){
  const chrome=buscarChrome();
  let l=lanzar(chrome), wsUrl=null, ult='';
  for(let intento=1;intento<=2&&!wsUrl;intento++){
    if(intento===2){ soltar(l); l=lanzar(chrome); }
    try{ wsUrl=await esperarPagina(l.puerto,160,l.proc); }
    catch(e){ ult='intento '+intento+': '+(l.proc.exitCode!==null?'Chrome salió con código '+l.proc.exitCode:'Chrome sigue vivo sin puerto')
      +' · '+String(l.err()).replace(/\s+/g,' ').trim().slice(-600); console.error('  cdp: '+ult); }
  }
  if(!wsUrl){ soltar(l); throw new Error('Chrome no abrio el puerto ('+chrome+' · '+ult+')'); }
  const proc=l.proc, perfil=l.perfil;
  const cli=conectar(wsUrl); await cli.listo;
  cli.matar=()=>{ try{cli.cerrar();}catch(e){} try{proc.kill();}catch(e){} try{fs.rmSync(perfil,{recursive:true,force:true});}catch(e){} };
  return cli;
}
async function evaluar(cli, expr){
  const r=await cli.enviar('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails){ const d=r.exceptionDetails; throw new Error((d.exception&&(d.exception.description||d.exception.value))||d.text); }
  return r.result.value;
}
module.exports={abrir,evaluar};
