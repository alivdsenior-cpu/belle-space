// Prueba sin navegador: ejecuta la simulación con un DOM mínimo simulado
const el = () => ({ style:{}, classList:{add(){},remove(){}}, children:[], append(){}, prepend(c){this.children.unshift(c); }, get lastChild(){ const s=this; return {remove(){s.children.pop();}}; }, addEventListener(){}, getContext:()=>new Proxy({}, {get:(t,k)=> k in t ? t[k] : (()=>({addColorStop(){}}))}), set innerHTML(v){}, set textContent(v){} });
const els = {};
globalThis.document = { getElementById: id => (els[id] ??= el()), createElement: () => el() };
globalThis.window = { innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, addEventListener(){} };
let frames = 0, t = 0;
globalThis.performance = { now: () => t };
globalThis.requestAnimationFrame = f => { if (frames++ < 3600) { t += 16.7; queueMicrotask(() => f(t)); } else fin(); };
await import('../public/app.js');
function fin() {
  const m = globalThis.window.mundo;
  console.log('Años simulados:', m.anio().toFixed(2), '| agentes:', m.agentes.length, '| mensajes:', m.nMensajes);
  for (const p of m.planetas()) console.log(p.nombre.padEnd(9), `T=${p.temperatura.toFixed(0)}°C atm=${p.atmosfera.toFixed(2)} agua=${p.agua.toFixed(0)} vida=${p.vida.toFixed(0)} impactos=${p.impactos}`);
  const nan = m.agentes.filter(a => !isFinite(a.x) || !isFinite(a.y));
  console.log('Posiciones inválidas:', nan.length);
  console.log('Ejemplo de pensamiento (Tierra):', m.agentes.find(a=>a.nombre==='Tierra')?.pensamiento);
}
