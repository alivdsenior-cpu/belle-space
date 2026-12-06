// =====================================================================
//  Agentes del ecosistema solar.
//  Cada cuerpo celeste es un agente autónomo con el ciclo clásico:
//    percibir(mundo)  ->  decidir()  ->  actuar(mundo, dt)
//  y se comunica con los demás a través de un bus de mensajes.
// =====================================================================

export const GM = 300000;              // gravedad del Sol (unidades de la simulación)
export const SEG_POR_ANIO = 20;        // la Tierra tarda ~20 s en dar una vuelta

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let siguienteId = 1;

// ------------------------------------------------------------------ base
export class Agente {
  constructor({ nombre, tipo, rol, color, radio }) {
    this.id = siguienteId++;
    this.nombre = nombre;
    this.tipo = tipo;
    this.rol = rol;
    this.color = color;
    this.radio = radio;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.vivo = true;
    this.bandeja = [];          // mensajes recibidos pendientes de procesar
    this.memoria = [];          // recuerdos recientes (lo que le pasó)
    this.pensamiento = 'Despertando…';
    this.accion = 'ninguna';
    this.percepcion = {};
  }
  recibir(msg) { this.bandeja.push(msg); }
  recordar(texto, mundo) {
    this.memoria.unshift(`[${mundo.anio().toFixed(1)}] ${texto}`);
    if (this.memoria.length > 6) this.memoria.pop();
  }
  // Ciclo de vida del agente en cada paso
  paso(mundo, dt) {
    this.percepcion = this.percibir(mundo);
    const decision = this.decidir(mundo);
    this.bandeja.length = 0;
    this.actuar(mundo, dt, decision);
  }
  percibir() { return {}; }
  decidir() { return null; }
  actuar() {}
  stats() { return []; }
}

// ------------------------------------------------------------------ Sol
export class Sol extends Agente {
  constructor() {
    super({ nombre: 'Sol', tipo: 'estrella', rol: 'Fuente de energía y ritmo del sistema', color: '#ffcc55', radio: 28 });
    this.luminosidad = 1;
    this.actividad = 0.3;           // manchas solares 0..1
    this.cargaLlamarada = 0;        // energía magnética acumulada
    this.avisoPendiente = null;     // llamarada anunciada que aún no se libera
    this.cicloFase = Math.random() * Math.PI * 2;
  }
  percibir(mundo) {
    const planetas = mundo.agentes.filter(a => a instanceof Planeta);
    const vidaTotal = planetas.reduce((s, p) => s + p.vida, 0);
    return { planetas: planetas.length, vidaTotal, forzada: this.bandeja.some(m => m.tipo === 'forzar_llamarada') };
  }
  decidir(mundo) {
    const p = this.percepcion;
    if (this.avisoPendiente) return { tipo: 'esperar' };
    if (p.forzada || this.cargaLlamarada >= 1) return { tipo: 'anunciar_llamarada' };
    return { tipo: 'brillar' };
  }
  actuar(mundo, dt, d) {
    // Ciclo solar de ~11 "años"
    this.cicloFase += dt * (Math.PI * 2) / (11 * SEG_POR_ANIO);
    this.actividad = 0.5 + 0.5 * Math.sin(this.cicloFase);
    this.luminosidad = 0.95 + 0.1 * this.actividad;
    this.cargaLlamarada += dt * (0.01 + 0.05 * this.actividad) * Math.random() * 2;

    if (d.tipo === 'anunciar_llamarada') {
      const potencia = 0.6 + Math.random() * 0.4 + 0.4 * this.actividad;
      this.avisoPendiente = { potencia, en: 1.5 };
      this.cargaLlamarada = 0;
      mundo.difundir(this, 'alerta_llamarada', { potencia });
      this.pensamiento = `Mi campo magnético está al límite. Aviso a todos: llamarada de potencia ${potencia.toFixed(2)} en 1.5 s.`;
      this.recordar(`Anuncié llamarada (${potencia.toFixed(2)})`, mundo);
    } else if (this.avisoPendiente) {
      this.avisoPendiente.en -= dt;
      if (this.avisoPendiente.en <= 0) {
        mundo.ondas.push({ r: this.radio, potencia: this.avisoPendiente.potencia, tocados: new Set() });
        this.pensamiento = '¡Libero la llamarada! La onda viaja hacia los planetas.';
        this.avisoPendiente = null;
      }
    } else {
      this.pensamiento = `Brillo al ${(this.luminosidad * 100).toFixed(0)}%. Ciclo solar: ${(this.actividad * 100).toFixed(0)}% de actividad. Vida total que alimento: ${this.percepcion.vidaTotal.toFixed(0)}.`;
    }
  }
  stats() {
    return [
      ['Luminosidad', this.luminosidad, 1.1, '#ffcc55'],
      ['Actividad (manchas)', this.actividad, 1, '#ff8844'],
      ['Carga magnética', Math.min(1, this.cargaLlamarada), 1, '#ff4466'],
    ];
  }
}

// ------------------------------------------------------------------ Planeta
export class Planeta extends Agente {
  constructor(cfg) {
    super({ ...cfg, tipo: cfg.gaseoso ? 'gigante gaseoso' : 'planeta rocoso' });
    this.orbita = cfg.orbita;
    this.angulo = Math.random() * Math.PI * 2;
    this.omega = Math.sqrt(GM / this.orbita ** 3);
    this.gaseoso = !!cfg.gaseoso;
    this.anillos = !!cfg.anillos;
    this.atmosfera = cfg.atmosfera ?? 1;       // efecto invernadero relativo
    this.agua = cfg.agua ?? 0;                 // 0..100
    this.vida = cfg.vida ?? 0;                 // 0..100
    this.energia = 100;                        // energía del núcleo (dinamo)
    this.escudo = 0;                           // magnetosfera activa 0..1
    this.dinamo = cfg.dinamo ?? 0.5;           // capacidad de generar escudo
    this.masaGrav = cfg.masaGrav ?? 0;         // influencia gravitatoria sobre asteroides
    this.temperatura = 0;
    this.impactos = 0;
    this.alertaHasta = 0;
    this.ultimaSenal = 0;
    this.semilla = Math.random() * 1000;
    this.posicionar();
  }
  posicionar() {
    this.x = Math.cos(this.angulo) * this.orbita;
    this.y = Math.sin(this.angulo) * this.orbita;
  }
  calcularTemperatura(sol) {
    // equilibrio radiativo + efecto invernadero (en °C)
    const teq = 264 * Math.pow(sol.luminosidad, 0.25) / Math.sqrt(this.orbita / 145);
    const invernadero = this.gaseoso ? 0 : 33 * this.atmosfera ** 1.6;
    return teq + invernadero - 273;
  }
  percibir(mundo) {
    const sol = mundo.sol;
    const msgs = this.bandeja;
    const alerta = msgs.find(m => m.tipo === 'alerta_llamarada');
    const golpe = msgs.filter(m => m.tipo === 'llamarada');
    const impactos = msgs.filter(m => m.tipo === 'impacto');
    const hielo = msgs.filter(m => m.tipo === 'hielo');
    const senales = msgs.filter(m => m.tipo === 'senal_vida');
    const vecinos = mundo.agentes.filter(a => a instanceof Planeta && a !== this)
      .sort((a, b) => dist(a, this) - dist(b, this));
    return { sol, alerta, golpe, impactos, hielo, senales, vecino: vecinos[0], temp: this.calcularTemperatura(sol) };
  }
  decidir(mundo) {
    const p = this.percepcion;
    // Utilidad de cada opción; el agente elige la de mayor valor
    const opciones = [];
    if (p.alerta) {
      const riesgo = p.alerta.datos.potencia * (145 / this.orbita) * (1 + this.vida / 50);
      opciones.push({ tipo: 'activar_escudo', u: this.energia > 15 ? riesgo * 2 : 0,
        porque: `alerta de llamarada (riesgo ${riesgo.toFixed(2)})` });
    }
    if (!this.gaseoso) {
      if (p.temp > 45 && this.atmosfera > 0.15)
        opciones.push({ tipo: 'liberar_atmosfera', u: (p.temp - 45) / 40, porque: `hace ${p.temp.toFixed(0)}°C, demasiado calor` });
      if (p.temp < -5 && this.atmosfera < 2.5 && this.energia > 30)
        opciones.push({ tipo: 'vulcanismo', u: (-5 - p.temp) / 60, porque: `hace ${p.temp.toFixed(0)}°C, necesito calentar` });
      if (this.vida > 35 && mundo.t - this.ultimaSenal > 6)
        opciones.push({ tipo: 'enviar_senal', u: 0.3 + this.vida / 200, porque: 'mi vida es compleja y quiere contactar' });
    } else {
      const amenaza = mundo.agentes.find(a => a instanceof Asteroide && a.errante && dist(a, this) < 140);
      if (amenaza) opciones.push({ tipo: 'pastorear', u: 0.9, objetivo: amenaza, porque: `${amenaza.nombre} vaga cerca` });
    }
    if (p.senales.length) opciones.push({ tipo: 'responder', u: 0.25, a: p.senales[0].de, porque: 'recibí una señal' });
    opciones.push({ tipo: 'evolucionar', u: 0.2, porque: 'todo está en calma' });
    opciones.sort((a, b) => b.u - a.u);
    return opciones[0];
  }
  actuar(mundo, dt, d) {
    const p = this.percepcion;
    // Movimiento orbital
    this.angulo += this.omega * dt;
    this.posicionar();
    this.vx = -Math.sin(this.angulo) * this.omega * this.orbita;
    this.vy = Math.cos(this.angulo) * this.omega * this.orbita;

    // Reacciones a eventos recibidos
    for (const g of p.golpe) {
      const dano = g.datos.potencia * (145 / this.orbita) * 25 * (1 - this.escudo * 0.85);
      this.vida = clamp(this.vida - dano * (this.vida > 0 ? 1 : 0), 0, 100);
      this.atmosfera = clamp(this.atmosfera - dano * 0.004, 0, 4);
      if (this.vida > 0 || !this.gaseoso) this.recordar(`Llamarada: daño ${dano.toFixed(1)} (escudo ${(this.escudo * 100).toFixed(0)}%)`, mundo);
    }
    for (const im of p.impactos) {
      this.impactos++;
      const dano = im.datos.masa * (this.gaseoso ? 0.5 : 18);
      this.vida = clamp(this.vida - dano, 0, 100);
      this.agua = clamp(this.agua + im.datos.masa * 2, 0, 100);
      this.recordar(`Impacto de ${im.de.nombre} (vida −${dano.toFixed(0)})`, mundo);
    }
    for (const h of p.hielo) {
      this.agua = clamp(this.agua + h.datos.cantidad, 0, 100);
      this.recordar(`${h.de.nombre} me regaló ${h.datos.cantidad.toFixed(1)} de agua`, mundo);
    }

    this.temperatura = p.temp;
    this.energia = clamp(this.energia + dt * 4 * this.dinamo, 0, 100);
    this.escudo = clamp(this.escudo - dt * 0.12, 0, 1);

    // Ejecutar la decisión
    switch (d.tipo) {
      case 'activar_escudo':
        this.escudo = clamp(this.dinamo + 0.3, 0, 1);
        this.energia -= 15;
        this.pensamiento = `El Sol avisa de una llamarada. Activo la magnetosfera al ${(this.escudo * 100).toFixed(0)}% para proteger ${this.vida > 0 ? 'mi vida' : 'mi atmósfera'}.`;
        this.recordar('Activé escudo magnético', mundo);
        break;
      case 'liberar_atmosfera':
        this.atmosfera = clamp(this.atmosfera - dt * 0.015, 0, 4);
        this.pensamiento = `Tengo ${p.temp.toFixed(0)}°C. Dejo escapar atmósfera para enfriarme.`;
        break;
      case 'vulcanismo':
        this.atmosfera = clamp(this.atmosfera + dt * 0.04, 0, 4);
        this.energia -= dt * 3;
        this.pensamiento = `Tengo ${p.temp.toFixed(0)}°C. Activo volcanes para engrosar la atmósfera.`;
        break;
      case 'enviar_senal': {
        const destino = p.vecino;
        if (destino) {
          mundo.enviar(this, destino, 'senal_vida', { vida: this.vida });
          this.pensamiento = `Mi biosfera (${this.vida.toFixed(0)}%) envía una señal a ${destino.nombre}. ¿Hay alguien ahí?`;
          this.recordar(`Envié señal a ${destino.nombre}`, mundo);
        }
        this.ultimaSenal = mundo.t;
        break;
      }
      case 'responder':
        mundo.enviar(this, d.a, 'respuesta', { vida: this.vida });
        this.pensamiento = `Recibí la señal de ${d.a.nombre}. Respondo: ${this.vida > 5 ? 'aquí también hay vida' : 'aquí solo hay roca'}.`;
        break;
      case 'pastorear':
        d.objetivo.desviar(this, dt, mundo);
        this.pensamiento = `${d.objetivo.nombre} se acerca. Lo atraigo con mi gravedad para proteger a los planetas interiores.`;
        break;
      default:
        this.pensamiento = this.gaseoso
          ? `Giro a ${this.orbita} u del Sol vigilando el cinturón de asteroides.`
          : `Temperatura ${p.temp.toFixed(0)}°C, agua ${this.agua.toFixed(0)}%. ${this.habitable() ? 'Las condiciones permiten que la vida crezca.' : 'Sin condiciones para la vida.'}`;
    }

    // Dinámica de la vida (crecimiento logístico si es habitable)
    if (!this.gaseoso) {
      if (this.habitable()) {
        const semillaVida = this.vida < 1 ? 0.02 : 0;
        this.vida = clamp(this.vida + dt * (semillaVida + 0.06 * this.vida * (1 - this.vida / 100)) * 1.5, 0, 100);
        if (this.vida >= 1 && this.vida - dt < 1) this.recordar('¡Surgió la vida!', mundo);
      } else {
        this.vida = clamp(this.vida - dt * 0.8, 0, 100);
      }
      // la vida consume algo de agua y el calor la evapora
      if (p.temp > 80) this.agua = clamp(this.agua - dt * 0.4, 0, 100);
    }
  }
  habitable() {
    return !this.gaseoso && this.temperatura > -10 && this.temperatura < 50 && this.agua > 10 && this.atmosfera > 0.3;
  }
  stats() {
    const base = [
      ['Temperatura', `${this.temperatura.toFixed(0)} °C`],
      ['Energía del núcleo', this.energia, 100, '#ffaa33'],
      ['Escudo magnético', this.escudo, 1, '#55ddff'],
    ];
    if (!this.gaseoso) base.push(
      ['Atmósfera', this.atmosfera, 3, '#a0c8ff'],
      ['Agua', this.agua, 100, '#3388ff'],
      ['Vida', this.vida, 100, '#44ff88'],
    );
    base.push(['Impactos recibidos', String(this.impactos)]);
    return base;
  }
}

// ------------------------------------------------------------------ Luna
export class Luna extends Agente {
  constructor(planeta, cfg) {
    super({ ...cfg, tipo: 'luna', rol: `Guardiana de ${planeta.nombre}` });
    this.planeta = planeta;
    this.dist = cfg.dist;
    this.angulo = Math.random() * Math.PI * 2;
    this.velAng = cfg.velAng ?? 2;
    this.intercepciones = 0;
    this.objetivo = null;
  }
  percibir(mundo) {
    const amenazas = mundo.agentes.filter(a => a instanceof Asteroide && a.vivo
      && dist(a, this.planeta) < this.dist * 3.5);
    amenazas.sort((a, b) => dist(a, this.planeta) - dist(b, this.planeta));
    return { amenaza: amenazas[0] };
  }
  decidir() {
    if (this.percepcion.amenaza) return { tipo: 'interceptar', objetivo: this.percepcion.amenaza };
    return { tipo: 'mareas' };
  }
  actuar(mundo, dt, d) {
    const P = this.planeta;
    if (!P.vivo) { this.vivo = false; return; }
    let rx = Math.cos(this.angulo) * this.dist, ry = Math.sin(this.angulo) * this.dist;
    if (d.tipo === 'interceptar') {
      // gira hacia el ángulo del asteroide y se interpone
      const objetivoAng = Math.atan2(d.objetivo.y - P.y, d.objetivo.x - P.x);
      let diff = Math.atan2(Math.sin(objetivoAng - this.angulo), Math.cos(objetivoAng - this.angulo));
      this.angulo += clamp(diff, -6 * dt, 6 * dt);
      this.pensamiento = `${d.objetivo.nombre} amenaza a ${P.nombre}. Me interpongo en su camino.`;
      if (dist(this, d.objetivo) < this.radio + d.objetivo.radio + 3) {
        d.objetivo.vivo = false;
        mundo.explosion(d.objetivo.x, d.objetivo.y, d.objetivo.color);
        this.intercepciones++;
        mundo.enviar(this, P, 'interceptado', { asteroide: d.objetivo.nombre });
        this.recordar(`Intercepté a ${d.objetivo.nombre}`, mundo);
      }
    } else {
      this.angulo += this.velAng * dt;
      this.pensamiento = `Orbito ${P.nombre} y estabilizo su eje con mis mareas.`;
      if (P.vida > 0) P.vida = clamp(P.vida + dt * 0.05, 0, 100);
    }
    rx = Math.cos(this.angulo) * this.dist; ry = Math.sin(this.angulo) * this.dist;
    this.x = P.x + rx; this.y = P.y + ry;
  }
  stats() { return [['Intercepciones', String(this.intercepciones)], ['Protege a', this.planeta.nombre]]; }
}

// ------------------------------------------------------------------ cuerpos libres (gravedad real)
class CuerpoLibre extends Agente {
  integrar(mundo, dt) {
    const pasos = 4, h = dt / pasos;
    for (let i = 0; i < pasos; i++) {
      let ax = 0, ay = 0;
      const r2 = this.x * this.x + this.y * this.y, r = Math.sqrt(r2);
      ax -= GM * this.x / (r2 * r); ay -= GM * this.y / (r2 * r);
      for (const p of mundo.planetas()) {
        if (!p.masaGrav) continue;
        const dx = p.x - this.x, dy = p.y - this.y, d2 = dx * dx + dy * dy + 400, d = Math.sqrt(d2);
        ax += p.masaGrav * dx / (d2 * d); ay += p.masaGrav * dy / (d2 * d);
      }
      this.vx += ax * h; this.vy += ay * h;
      this.x += this.vx * h; this.y += this.vy * h;
    }
    this.estela.push(this.x, this.y);
    if (this.estela.length > this.largoEstela * 2) this.estela.splice(0, 2);
  }
  comprobarColisiones(mundo) {
    if (Math.hypot(this.x, this.y) < mundo.sol.radio) {
      this.vivo = false;
      mundo.explosion(this.x, this.y, '#ffcc55');
      mundo.registrar(this, mundo.sol, 'absorbido', {});
      return true;
    }
    for (const p of mundo.planetas()) {
      if (dist(this, p) < p.radio + this.radio) {
        this.vivo = false;
        mundo.explosion(this.x, this.y, this.color);
        mundo.enviar(this, p, 'impacto', { masa: this.masa });
        return true;
      }
    }
    return false;
  }
}

export class Asteroide extends CuerpoLibre {
  constructor(nombre, x, y, vx, vy, errante = false) {
    super({ nombre, tipo: 'asteroide', rol: 'Roca del cinturón', color: errante ? '#ff7755' : '#a89a88', radio: 2 + Math.random() * 2 });
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.masa = 0.5 + Math.random();
    this.errante = errante;
    this.estela = [];
    this.largoEstela = errante ? 40 : 0;
    this.forma = Array.from({ length: 7 }, () => 0.7 + Math.random() * 0.5);
  }
  desviar(gigante, dt, mundo) {
    // el gigante gaseoso tira del asteroide hacia sí hasta tragárselo
    const dx = gigante.x - this.x, dy = gigante.y - this.y, d = Math.hypot(dx, dy);
    this.vx += dx / d * 25 * dt; this.vy += dy / d * 25 * dt;
    if (d < gigante.radio + 6) {
      this.vivo = false;
      mundo.explosion(this.x, this.y, gigante.color);
      mundo.registrar(gigante, this, 'absorbido', {});
      gigante.recordar(`Absorbí a ${this.nombre}`, mundo);
    }
  }
  percibir(mundo) {
    const cerca = mundo.planetas().map(p => ({ p, d: dist(p, this) })).sort((a, b) => a.d - b.d)[0];
    return { cerca };
  }
  decidir() { return { tipo: this.errante ? 'vagar' : 'orbitar' }; }
  actuar(mundo, dt) {
    this.integrar(mundo, dt);
    const r = Math.hypot(this.x, this.y);
    if (r > 1400) { this.vivo = false; return; }
    if (this.comprobarColisiones(mundo)) return;
    const c = this.percepcion.cerca;
    this.pensamiento = this.errante
      ? `Viajo errante. Lo más cercano es ${c.p.nombre} a ${c.d.toFixed(0)} u.`
      : `Giro en el cinturón a ${r.toFixed(0)} u del Sol.`;
  }
  stats() { return [['Masa', this.masa.toFixed(2)], ['Estado', this.errante ? 'errante' : 'en el cinturón']]; }
}

export class Cometa extends CuerpoLibre {
  constructor(nombre, x, y, vx, vy) {
    super({ nombre, tipo: 'cometa', rol: 'Mensajero de hielo', color: '#bfefff', radio: 3.5 });
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.hielo = 100;
    this.masa = 0.4;
    this.estela = [];
    this.largoEstela = 120;
    this.regalados = new Map();   // planeta -> último tiempo de entrega
  }
  percibir(mundo) {
    const r = Math.hypot(this.x, this.y);
    const cercanos = mundo.planetas().filter(p => !p.gaseoso && dist(p, this) < 70);
    return { r, cercanos };
  }
  decidir(mundo) {
    const p = this.percepcion;
    const sediento = p.cercanos
      .filter(pl => mundo.t - (this.regalados.get(pl) ?? -99) > 8)
      .sort((a, b) => a.agua - b.agua)[0];
    if (sediento && this.hielo > 5) return { tipo: 'regalar_hielo', a: sediento };
    if (p.r < 160) return { tipo: 'sublimar' };
    return { tipo: 'viajar' };
  }
  actuar(mundo, dt, d) {
    this.integrar(mundo, dt);
    if (Math.hypot(this.x, this.y) > 1600 || this.hielo <= 0) {
      this.vivo = false;
      mundo.registrar(this, null, 'desintegrado', {});
      return;
    }
    if (this.comprobarColisiones(mundo)) return;
    const r = this.percepcion.r;
    if (d.tipo === 'regalar_hielo') {
      const cantidad = Math.min(this.hielo, 6 + Math.random() * 6);
      this.hielo -= cantidad;
      this.regalados.set(d.a, mundo.t);
      mundo.enviar(this, d.a, 'hielo', { cantidad });
      this.pensamiento = `${d.a.nombre} tiene solo ${d.a.agua.toFixed(0)}% de agua. Le dejo caer ${cantidad.toFixed(1)} de hielo.`;
      this.recordar(`Regalé hielo a ${d.a.nombre}`, mundo);
    } else if (d.tipo === 'sublimar') {
      this.hielo -= dt * 1.2;
      this.pensamiento = `El Sol me calienta (${r.toFixed(0)} u). Mi cola crece y pierdo hielo: ${this.hielo.toFixed(0)}%.`;
    } else {
      this.pensamiento = `Viajo por el sistema exterior con ${this.hielo.toFixed(0)}% de hielo.`;
    }
    this.largoEstela = Math.round(40 + 200 * clamp(1 - r / 500, 0, 1));
  }
  stats() { return [['Hielo', this.hielo, 100, '#bfefff'], ['Distancia al Sol', `${Math.hypot(this.x, this.y).toFixed(0)} u`]]; }
}
