import { Sol, Planeta, Luna, Asteroide, Cometa, GM, SEG_POR_ANIO } from './agents.js';

// =====================================================================
//  Mundo: contiene a los agentes, el bus de mensajes y el reloj
// =====================================================================
const mundo = {
  t: 0,
  agentes: [],
  ondas: [],        // llamaradas viajando por el espacio
  pulsos: [],       // mensajes viajando (visual)
  chispas: [],      // partículas de explosiones
  nMensajes: 0,
  sol: null,
  anio() { return this.t / SEG_POR_ANIO; },
  planetas() { return this.agentes.filter(a => a instanceof Planeta && a.vivo); },
  agregar(a) { this.agentes.push(a); return a; },
  enviar(de, a, tipo, datos, visual = true) {
    a.recibir({ de, tipo, datos });
    this.nMensajes++;
    if (visual) this.pulsos.push({ de: { x: de.x, y: de.y }, a, t: 0, color: de.color });
    registrarLog(de, a, tipo, datos);
  },
  difundir(de, tipo, datos) {
    for (const a of this.agentes) if (a !== de && a instanceof Planeta) {
      a.recibir({ de, tipo, datos });
      this.nMensajes++;
    }
    registrarLog(de, null, tipo, datos);
  },
  registrar(de, a, tipo, datos) { registrarLog(de, a, tipo, datos); },
  explosion(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2, v = 10 + Math.random() * 40;
      this.chispas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vida: 1, color });
    }
  },
};

// ------------------------------------------------------------------ creación del sistema
function crearSistema() {
  mundo.sol = mundo.agregar(new Sol());
  const defs = [
    { nombre: 'Mercurio', orbita: 70, radio: 4, color: '#b5a593', atmosfera: 0.02, agua: 0, dinamo: 0.2, rol: 'Centinela abrasado' },
    { nombre: 'Venus', orbita: 105, radio: 7, color: '#e8c27a', atmosfera: 2.8, agua: 5, dinamo: 0.1, rol: 'Invernadero perpetuo' },
    { nombre: 'Tierra', orbita: 145, radio: 7.5, color: '#3d7fe0', atmosfera: 1, agua: 70, vida: 40, dinamo: 0.8, rol: 'Cuna de la vida' },
    { nombre: 'Marte', orbita: 185, radio: 5.5, color: '#d0613b', atmosfera: 0.4, agua: 12, dinamo: 0.15, rol: 'Aspirante a habitable' },
    { nombre: 'Júpiter', orbita: 330, radio: 18, color: '#d9a877', gaseoso: true, dinamo: 1, masaGrav: 9000, rol: 'Guardián gravitatorio' },
    { nombre: 'Saturno', orbita: 420, radio: 15, color: '#e6d197', gaseoso: true, anillos: true, dinamo: 0.7, masaGrav: 4000, rol: 'Pastor de anillos' },
    { nombre: 'Urano', orbita: 500, radio: 10, color: '#9fe3e8', gaseoso: true, dinamo: 0.5, masaGrav: 1500, rol: 'Vigía helado' },
    { nombre: 'Neptuno', orbita: 570, radio: 10, color: '#4a6ef0', gaseoso: true, dinamo: 0.5, masaGrav: 1500, rol: 'Frontera del sistema' },
  ];
  const planetas = defs.map(d => mundo.agregar(new Planeta(d)));
  const P = Object.fromEntries(planetas.map(p => [p.nombre, p]));
  mundo.agregar(new Luna(P['Tierra'], { nombre: 'Luna', color: '#cfcfcf', radio: 2.5, dist: 16, velAng: 2.2 }));
  mundo.agregar(new Luna(P['Marte'], { nombre: 'Fobos', color: '#9c8a7a', radio: 1.6, dist: 10, velAng: 4 }));
  mundo.agregar(new Luna(P['Júpiter'], { nombre: 'Ío', color: '#f2e06b', radio: 2.5, dist: 28, velAng: 2.5 }));
  mundo.agregar(new Luna(P['Júpiter'], { nombre: 'Europa', color: '#e9e2d0', radio: 2.2, dist: 36, velAng: 1.8 }));
  mundo.agregar(new Luna(P['Saturno'], { nombre: 'Titán', color: '#e3b35b', radio: 2.8, dist: 30, velAng: 1.5 }));
  mundo.agregar(new Luna(P['Neptuno'], { nombre: 'Tritón', color: '#d6e4ee', radio: 2, dist: 18, velAng: -2 }));
  for (let i = 0; i < 70; i++) crearAsteroideCinturon();
  crearCometa();
}

let nAst = 1, nCom = 1;
function crearAsteroideCinturon() {
  const r = 225 + Math.random() * 55, ang = Math.random() * Math.PI * 2, v = Math.sqrt(GM / r);
  mundo.agregar(new Asteroide(`Asteroide ${nAst++}`, Math.cos(ang) * r, Math.sin(ang) * r, -Math.sin(ang) * v, Math.cos(ang) * v));
}
function crearCometa() {
  const r = 620 + Math.random() * 80, ang = Math.random() * Math.PI * 2;
  const v = Math.sqrt(GM / r) * (0.4 + Math.random() * 0.12);
  const s = Math.random() < 0.5 ? 1 : -1;
  return mundo.agregar(new Cometa(`Cometa ${nCom++}`, Math.cos(ang) * r, Math.sin(ang) * r, -Math.sin(ang) * v * s, Math.cos(ang) * v * s));
}
function lanzarAsteroide() {
  const tierra = mundo.agentes.find(a => a.nombre === 'Tierra');
  const ang = Math.random() * Math.PI * 2, r = 700;
  const x = Math.cos(ang) * r, y = Math.sin(ang) * r;
  // apunta hacia donde estará la Tierra (aproximación simple)
  const vel = 110, t = r / vel;
  const fut = tierra.angulo + tierra.omega * t * 0.9;
  const tx = Math.cos(fut) * tierra.orbita, ty = Math.sin(fut) * tierra.orbita;
  const d = Math.hypot(tx - x, ty - y);
  const a = mundo.agregar(new Asteroide(`Errante ${nAst++}`, x, y, (tx - x) / d * vel * 0.55, (ty - y) / d * vel * 0.55, true));
  registrarLog({ nombre: 'Usuario', color: '#fff' }, a, 'lanzamiento', {});
  return a;
}

// ------------------------------------------------------------------ paso de simulación
function paso(dt) {
  mundo.t += dt;
  for (const a of mundo.agentes) if (a.vivo) a.paso(mundo, dt);

  // Llamaradas: la onda entrega el golpe al llegar a cada órbita
  for (const o of mundo.ondas) {
    o.r += 220 * dt;
    for (const p of mundo.planetas()) {
      if (!o.tocados.has(p) && Math.hypot(p.x, p.y) <= o.r) {
        o.tocados.add(p);
        p.recibir({ de: mundo.sol, tipo: 'llamarada', datos: { potencia: o.potencia } });
        mundo.nMensajes++;
      }
    }
  }
  mundo.ondas = mundo.ondas.filter(o => o.r < 700);

  // Júpiter perturba de vez en cuando el cinturón: nacen asteroides errantes
  if (Math.random() < dt * 0.08) {
    const cinturon = mundo.agentes.filter(a => a instanceof Asteroide && a.vivo && !a.errante);
    const a = cinturon[Math.floor(Math.random() * cinturon.length)];
    if (a) {
      a.errante = true; a.color = '#ff7755'; a.largoEstela = 40;
      a.vx *= 0.55; a.vy *= 0.55;
      registrarLog(mundo.agentes.find(p => p.nombre === 'Júpiter'), a, 'perturbación', {});
    }
  }

  mundo.agentes = mundo.agentes.filter(a => a.vivo);
  const enCinturon = mundo.agentes.filter(a => a instanceof Asteroide && !a.errante).length;
  if (enCinturon < 60 && Math.random() < dt) crearAsteroideCinturon();
  if (!mundo.agentes.some(a => a instanceof Cometa) && Math.random() < dt * 0.2) {
    const c = crearCometa();
    registrarLog(c, null, 'llega_al_sistema', {});
  }

  for (const p of mundo.pulsos) p.t += dt * 1.6;
  mundo.pulsos = mundo.pulsos.filter(p => p.t < 1 && p.a.vivo);
  for (const c of mundo.chispas) { c.x += c.vx * dt; c.y += c.vy * dt; c.vida -= dt * 1.2; }
  mundo.chispas = mundo.chispas.filter(c => c.vida > 0);
}

// =====================================================================
//  Render
// =====================================================================
const lienzo = document.getElementById('cielo');
const ctx = lienzo.getContext('2d');
const cam = { x: 0, y: 0, zoom: 1, seguir: null };
let W = 0, H = 0, DPR = 1;
const estrellas = Array.from({ length: 500 }, () => ({
  x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + 0.2, b: Math.random(), p: Math.random() * 6,
}));

function redimensionar() {
  DPR = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  lienzo.width = W * DPR; lienzo.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!cam.iniciada) { cam.zoom = Math.min(W, H) / 1050; cam.iniciada = true; }
}
window.addEventListener('resize', redimensionar);

const aPantalla = (x, y) => [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
const aMundo = (sx, sy) => [(sx - W / 2) / cam.zoom + cam.x, (sy - H / 2) / cam.zoom + cam.y];

function dibujar() {
  if (cam.seguir) {
    if (!cam.seguir.vivo) cam.seguir = null;
    else { cam.x += (cam.seguir.x - cam.x) * 0.12; cam.y += (cam.seguir.y - cam.y) * 0.12; }
  }
  ctx.fillStyle = '#02030a';
  ctx.fillRect(0, 0, W, H);
  // fondo de estrellas con paralaje
  for (const s of estrellas) {
    const x = ((s.x * W - cam.x * 0.05) % W + W) % W, y = ((s.y * H - cam.y * 0.05) % H + H) % H;
    ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(mundo.t * 0.5 + s.p)) * s.b;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const z = cam.zoom;

  // órbitas
  for (const p of mundo.planetas()) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbita, 0, Math.PI * 2);
    ctx.strokeStyle = p === seleccion ? '#8fa3ff66' : '#ffffff12';
    ctx.lineWidth = 1 / z;
    ctx.stroke();
  }
  // cinturón
  ctx.beginPath(); ctx.arc(0, 0, 252, 0, Math.PI * 2);
  ctx.strokeStyle = '#a89a8810'; ctx.lineWidth = 55; ctx.stroke();

  // ondas de llamarada
  for (const o of mundo.ondas) {
    ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,120,60,${0.5 * (1 - o.r / 700)})`;
    ctx.lineWidth = 6 * o.potencia; ctx.stroke();
  }

  dibujarSol(mundo.sol);

  // estelas
  for (const a of mundo.agentes) {
    if (!a.estela || a.estela.length < 4) continue;
    const e = a.estela;
    if (a instanceof Cometa) dibujarColaCometa(a);
    ctx.beginPath(); ctx.moveTo(e[0], e[1]);
    for (let i = 2; i < e.length; i += 2) ctx.lineTo(e[i], e[i + 1]);
    ctx.strokeStyle = a instanceof Cometa ? '#bfefff33' : '#ff775544';
    ctx.lineWidth = 1 / z; ctx.stroke();
  }

  for (const a of mundo.agentes) {
    if (a instanceof Planeta) dibujarPlaneta(a);
    else if (a instanceof Luna) dibujarCuerpoSimple(a, true);
    else if (a instanceof Asteroide) dibujarAsteroide(a);
    else if (a instanceof Cometa) dibujarCuerpoSimple(a, false, true);
  }

  // mensajes viajando entre agentes
  for (const p of mundo.pulsos) {
    const x = p.de.x + (p.a.x - p.de.x) * p.t, y = p.de.y + (p.a.y - p.de.y) * p.t;
    ctx.beginPath(); ctx.moveTo(p.de.x, p.de.y); ctx.lineTo(x, y);
    ctx.strokeStyle = hexA(p.color, 0.25 * (1 - p.t)); ctx.lineWidth = 1 / z; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3 / z, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0;
  }

  for (const c of mundo.chispas) {
    ctx.globalAlpha = c.vida; ctx.fillStyle = c.color;
    ctx.fillRect(c.x - 1, c.y - 1, 2, 2);
  }
  ctx.globalAlpha = 1;

  // selección
  if (seleccion && seleccion.vivo) {
    const r = seleccion.radio + 6 / z + 2 * Math.sin(mundo.t * 4) / z;
    ctx.beginPath(); ctx.arc(seleccion.x, seleccion.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#8fa3ff'; ctx.lineWidth = 1.5 / z; ctx.setLineDash([4 / z, 4 / z]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();

  // nombres (en coordenadas de pantalla para que se lean siempre igual)
  ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const a of mundo.agentes) {
    if (!(a instanceof Planeta || a instanceof Cometa || a instanceof Sol || (a instanceof Luna && z > 1.6))) continue;
    const [sx, sy] = aPantalla(a.x, a.y);
    ctx.fillStyle = a === seleccion ? '#fff' : '#9aa8d8';
    ctx.fillText(a.nombre, sx, sy + a.radio * z + 14);
  }
}

function dibujarSol(s) {
  const pulso = 1 + 0.03 * Math.sin(mundo.t * 3) + (s.avisoPendiente ? 0.1 * Math.sin(mundo.t * 25) : 0);
  const R = s.radio * pulso;
  const halo = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 5);
  halo.addColorStop(0, `rgba(255,200,80,${0.45 * s.luminosidad})`);
  halo.addColorStop(0.3, 'rgba(255,140,40,0.12)');
  halo.addColorStop(1, 'rgba(255,100,0,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, R * 5, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, '#ffd34d'); g.addColorStop(1, s.avisoPendiente ? '#ff5522' : '#ff9a1f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  // manchas solares según la actividad
  const n = Math.round(s.actividad * 6);
  ctx.fillStyle = '#b4560a66';
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + mundo.t * 0.15, d = R * (0.2 + (i % 3) * 0.22);
    ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.6, R * 0.07, 0, Math.PI * 2); ctx.fill();
  }
}

function dibujarPlaneta(p) {
  const R = p.radio;
  const lx = -p.x, ly = -p.y, ld = Math.hypot(lx, ly) || 1;
  const ux = lx / ld, uy = ly / ld;   // dirección hacia el Sol

  // atmósfera / halo
  if (p.atmosfera > 0.05 || p.gaseoso) {
    const tono = p.vida > 5 ? '120,255,170' : p.temperatura > 200 ? '255,180,90' : '150,190,255';
    const halo = ctx.createRadialGradient(p.x, p.y, R, p.x, p.y, R * (1.35 + Math.min(p.atmosfera, 3) * 0.12));
    halo.addColorStop(0, `rgba(${tono},${p.gaseoso ? 0.25 : Math.min(0.45, p.atmosfera * 0.2)})`);
    halo.addColorStop(1, `rgba(${tono},0)`);
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(p.x, p.y, R * 1.8, 0, Math.PI * 2); ctx.fill();
  }

  if (p.anillos) dibujarAnillos(p, true);

  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = p.color; ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);

  if (p.gaseoso) {
    // bandas de nubes
    for (let i = -4; i <= 4; i++) {
      ctx.fillStyle = i % 2 ? '#00000022' : '#ffffff18';
      ctx.fillRect(p.x - R, p.y + i * R * 0.22 + Math.sin(mundo.t + i + p.semilla) * R * 0.03, R * 2, R * 0.12);
    }
    if (p.nombre === 'Júpiter') {
      ctx.fillStyle = '#c0583a'; ctx.beginPath();
      ctx.ellipse(p.x + R * 0.3, p.y + R * 0.35, R * 0.22, R * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // océanos y continentes
    if (p.agua > 10) {
      ctx.fillStyle = hexA('#2a6fd6', Math.min(0.85, p.agua / 90));
      ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);
    }
    const verde = Math.min(1, p.vida / 60);
    for (let i = 0; i < 6; i++) {
      const a = p.semilla + i * 1.7 + mundo.t * 0.25, d = R * (0.25 + (i % 3) * 0.25);
      const col = mezclar(p.color, '#3fbf5a', verde);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * d, p.y + Math.sin(a * 1.3) * d * 0.7, R * 0.35, R * 0.22, a, 0, Math.PI * 2);
      ctx.fill();
    }
    // casquetes polares si hace frío y hay agua
    if (p.agua > 5 && p.temperatura < 20) {
      ctx.fillStyle = '#ffffffcc';
      ctx.fillRect(p.x - R, p.y - R, R * 2, R * 0.22);
      ctx.fillRect(p.x - R, p.y + R * 0.8, R * 2, R * 0.22);
    }
  }
  // iluminación: lado diurno hacia el Sol, noche al otro lado
  const luz = ctx.createRadialGradient(p.x + ux * R * 0.5, p.y + uy * R * 0.5, R * 0.1, p.x, p.y, R * 1.2);
  luz.addColorStop(0, 'rgba(255,255,255,0.25)');
  luz.addColorStop(0.5, 'rgba(0,0,0,0)');
  luz.addColorStop(1, 'rgba(0,0,10,0.85)');
  ctx.fillStyle = luz; ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);
  // luces de ciudades en la noche si hay mucha vida
  if (p.vida > 60) {
    ctx.fillStyle = '#ffd86b';
    for (let i = 0; i < 8; i++) {
      const a = p.semilla * 3 + i * 0.8, d = R * (0.3 + (i % 4) * 0.15);
      const cx = p.x + Math.cos(a) * d, cy = p.y + Math.sin(a) * d;
      if ((cx - p.x) * ux + (cy - p.y) * uy < -R * 0.2) ctx.fillRect(cx, cy, 0.7, 0.7);
    }
  }
  ctx.restore();

  if (p.anillos) dibujarAnillos(p, false);

  // escudo magnético
  if (p.escudo > 0.05) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 2.2, Math.atan2(uy, ux) - 1.2, Math.atan2(uy, ux) + 1.2);
    ctx.strokeStyle = `rgba(85,221,255,${p.escudo * 0.8})`;
    ctx.lineWidth = 2 / cam.zoom; ctx.shadowColor = '#55ddff'; ctx.shadowBlur = 12;
    ctx.stroke(); ctx.shadowBlur = 0;
  }
}

function dibujarAnillos(p, detras) {
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radio * 2.2, p.radio * 0.6, 0, detras ? Math.PI : 0, detras ? Math.PI * 2 : Math.PI);
  ctx.strokeStyle = '#e6d197aa'; ctx.lineWidth = p.radio * 0.35; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radio * 1.7, p.radio * 0.45, 0, detras ? Math.PI : 0, detras ? Math.PI * 2 : Math.PI);
  ctx.strokeStyle = '#bfa97588'; ctx.lineWidth = p.radio * 0.2; ctx.stroke();
  ctx.restore();
}

function dibujarCuerpoSimple(a, sombreado, brillo) {
  if (brillo) { ctx.shadowColor = a.color; ctx.shadowBlur = 15; }
  const g = ctx.createRadialGradient(a.x - a.x * 0.002, a.y - a.y * 0.002, 0, a.x, a.y, a.radio);
  g.addColorStop(0, '#ffffff'); g.addColorStop(sombreado ? 0.4 : 0.7, a.color); g.addColorStop(1, sombreado ? '#222' : a.color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, a.radio, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}

function dibujarColaCometa(c) {
  const r = Math.hypot(c.x, c.y), ux = c.x / r, uy = c.y / r;   // la cola apunta lejos del Sol
  const largo = Math.max(10, 6000 / r) * (c.hielo / 100 + 0.2);
  const g = ctx.createLinearGradient(c.x, c.y, c.x + ux * largo, c.y + uy * largo);
  g.addColorStop(0, 'rgba(190,240,255,0.55)'); g.addColorStop(1, 'rgba(190,240,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(c.x - uy * 3, c.y + ux * 3);
  ctx.lineTo(c.x + ux * largo - uy * largo * 0.15, c.y + uy * largo + ux * largo * 0.15);
  ctx.lineTo(c.x + ux * largo + uy * largo * 0.15, c.y + uy * largo - ux * largo * 0.15);
  ctx.lineTo(c.x + uy * 3, c.y - ux * 3);
  ctx.fill();
}

function dibujarAsteroide(a) {
  ctx.fillStyle = a.color;
  ctx.beginPath();
  a.forma.forEach((f, i) => {
    const ang = i / a.forma.length * Math.PI * 2 + mundo.t * 0.5;
    const x = a.x + Math.cos(ang) * a.radio * f, y = a.y + Math.sin(ang) * a.radio * f;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.closePath(); ctx.fill();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function mezclar(h1, h2, t) {
  const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
  const c = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

// =====================================================================
//  Interfaz
// =====================================================================
let seleccion = null;
const $ = id => document.getElementById(id);
const logEl = $('log');
const ICONOS = {
  alerta_llamarada: '⚠️', llamarada: '🔥', impacto: '💥', hielo: '🧊', senal_vida: '📡', respuesta: '📨',
  interceptado: '🛡️', perturbación: '🌀', absorbido: '🕳️', lanzamiento: '🚀', llega_al_sistema: '✨', desintegrado: '💨',
};
const ignorarLog = new Set(['respuesta']);

function registrarLog(de, a, tipo, datos) {
  if (ignorarLog.has(tipo) && Math.random() < 0.7) return;
  const li = document.createElement('li');
  const t = (mundo.t / SEG_POR_ANIO).toFixed(1);
  const destino = a ? ` → <span class="de" style="color:${a.color}">${a.nombre}</span>` : ' → <i>todos</i>';
  const extra = datos?.potencia ? ` (potencia ${datos.potencia.toFixed(2)})` : datos?.cantidad ? ` (${datos.cantidad.toFixed(1)})` : '';
  li.innerHTML = `<span class="t">${t}</span>${ICONOS[tipo] || '•'} <span class="de" style="color:${de.color}">${de.nombre}</span>${destino}: <span class="tipo">${tipo.replace(/_/g, ' ')}</span>${extra}`;
  logEl.prepend(li);
  while (logEl.children.length > 80) logEl.lastChild.remove();
}

function seleccionar(a) {
  seleccion = a; cam.seguir = a;
  if (a && a !== mundo.sol) cam.zoom = Math.max(cam.zoom, 2.2);
  actualizarLista(true);
}

let firmaLista = '';
function actualizarLista(forzar) {
  const principales = mundo.agentes.filter(a => a instanceof Sol || a instanceof Planeta || a instanceof Luna || a instanceof Cometa || (a instanceof Asteroide && a.errante));
  const firma = principales.map(a => a.id).join(',') + '|' + (seleccion?.id ?? '');
  if (!forzar && firma === firmaLista) return;
  firmaLista = firma;
  const ul = $('lista'); ul.innerHTML = '';
  let grupo = '';
  for (const a of principales) {
    const g = a instanceof Sol ? 'Estrella' : a instanceof Planeta ? 'Planetas' : a instanceof Luna ? 'Lunas' : a instanceof Cometa ? 'Cometas' : 'Asteroides errantes';
    if (g !== grupo) { grupo = g; const h = document.createElement('li'); h.className = 'grupo'; h.textContent = g; ul.append(h); }
    const li = document.createElement('li');
    if (a === seleccion) li.className = 'sel';
    li.innerHTML = `<span class="punto" style="background:${a.color};color:${a.color}"></span>${a.nombre}<span class="tipo">${a.tipo}</span>`;
    li.onclick = () => seleccionar(a);
    ul.append(li);
  }
  const resto = mundo.agentes.filter(a => a instanceof Asteroide && !a.errante).length;
  const li = document.createElement('li'); li.className = 'grupo'; li.textContent = `+ ${resto} asteroides del cinturón`;
  ul.append(li);
}

function actualizarInspector() {
  const el = $('inspector');
  const a = seleccion;
  if (!a || !a.vivo) {
    el.innerHTML = '<h2>Inspector</h2><p class="vacio">' + (a ? `${a.nombre} ya no existe.` : 'Haz clic en un planeta, luna o cometa para ver qué piensa.') + '</p>';
    return;
  }
  const filas = a.stats().map(([k, v, max, color]) => {
    if (typeof v === 'number') {
      const pct = Math.max(0, Math.min(100, v / max * 100));
      return `<tr><td>${k}</td><td>${max === 1 || max === 1.1 ? (v * 100).toFixed(0) + '%' : v.toFixed(max === 3 ? 2 : 0)}</td></tr>
              <tr><td colspan="2"><div class="barra-v"><i style="width:${pct}%;background:${color}"></i></div></td></tr>`;
    }
    return `<tr><td>${k}</td><td>${v}</td></tr>`;
  }).join('');
  el.innerHTML = `<h2>Inspector</h2><div class="ficha">
    <h3 style="color:${a.color}">${a.nombre}</h3>
    <div class="rol">${a.rol} · ${a.tipo}</div>
    <div class="pensamiento">💭 ${a.pensamiento}</div>
    <table>${filas}</table>
    ${a.memoria.length ? `<div class="memoria"><b>Memoria</b><ul>${a.memoria.map(m => `<li>${m}</li>`).join('')}</ul></div>` : ''}
  </div>`;
}

// ------------------------------------------------------------------ controles
let pausado = false, velocidad = 1;
$('pausa').onclick = () => { pausado = !pausado; $('pausa').textContent = pausado ? '▶' : '⏸'; };
$('velocidad').oninput = e => { velocidad = +e.target.value; $('velTxt').textContent = velocidad + 'x'; };
$('llamarada').onclick = () => mundo.sol.recibir({ de: { nombre: 'Usuario' }, tipo: 'forzar_llamarada', datos: {} });
$('asteroide').onclick = () => seleccionar(lanzarAsteroide());
$('cometa').onclick = () => { const c = crearCometa(); registrarLog(c, null, 'llega_al_sistema', {}); seleccionar(c); };
$('centrar').onclick = () => { cam.seguir = null; cam.x = 0; cam.y = 0; cam.zoom = Math.min(W, H) / 1050; };
window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); $('pausa').click(); } });

lienzo.addEventListener('wheel', e => {
  e.preventDefault();
  const [mx, my] = aMundo(e.clientX, e.clientY);
  cam.zoom = Math.max(0.3, Math.min(12, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
  if (!cam.seguir) { const [nx, ny] = aMundo(e.clientX, e.clientY); cam.x += mx - nx; cam.y += my - ny; }
}, { passive: false });

let arrastre = null;
lienzo.addEventListener('pointerdown', e => { arrastre = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, movido: false }; });
window.addEventListener('pointermove', e => {
  if (!arrastre) return;
  const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
  if (Math.hypot(dx, dy) > 4) { arrastre.movido = true; cam.seguir = null; lienzo.classList.add('arrastrando'); }
  if (arrastre.movido) { cam.x = arrastre.cx - dx / cam.zoom; cam.y = arrastre.cy - dy / cam.zoom; }
});
window.addEventListener('pointerup', e => {
  lienzo.classList.remove('arrastrando');
  if (arrastre && !arrastre.movido && e.target === lienzo) {
    const [mx, my] = aMundo(e.clientX, e.clientY);
    let mejor = null, mejorD = 14 / cam.zoom;
    for (const a of mundo.agentes) {
      const d = Math.hypot(a.x - mx, a.y - my) - a.radio;
      if (d < mejorD) { mejor = a; mejorD = d; }
    }
    if (mejor) seleccionar(mejor);
  }
  arrastre = null;
});
lienzo.addEventListener('dblclick', () => { cam.seguir = null; });

// ------------------------------------------------------------------ bucle principal
let ultimo = performance.now(), acumUI = 0;
function bucle(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000);
  ultimo = ahora;
  if (!pausado) {
    const total = dt * velocidad, n = Math.ceil(total / 0.02);
    for (let i = 0; i < n; i++) paso(total / n);
  }
  dibujar();
  acumUI += dt;
  if (acumUI > 0.25) {
    acumUI = 0;
    actualizarLista(false);
    actualizarInspector();
    $('anio').textContent = mundo.anio().toFixed(1);
    $('nAgentes').textContent = mundo.agentes.length;
    $('nMensajes').textContent = mundo.nMensajes;
  }
  requestAnimationFrame(bucle);
}

redimensionar();
crearSistema();
seleccionar(mundo.agentes.find(a => a.nombre === 'Tierra'));
cam.seguir = null; cam.zoom = Math.min(W, H) / 1050;
requestAnimationFrame(bucle);

// expuesto para depurar desde la consola
window.mundo = mundo;
