# Belle Space — Ecosistema solar multiagente

Simulación de un sistema solar donde **cada cuerpo celeste es un agente autónomo** que sigue el ciclo *percibir → decidir → actuar* y se comunica con los demás por un bus de mensajes.

## Agentes

| Agente | Comportamiento |
|---|---|
| ☀️ Sol | Ciclo de manchas solares; acumula carga, avisa y lanza llamaradas que viajan como onda. |
| 🌍 Planetas | Eligen la mejor acción: escudo magnético, liberar atmósfera, activar volcanes o enviar señales de vida. La vida surge con agua y temperatura adecuadas. |
| 🪐 Gigantes | Atraen asteroides errantes para proteger a los planetas interiores. |
| 🌙 Lunas | Interceptan asteroides que se acercan a su planeta. |
| ☄️ Asteroides | Se mueven con gravedad real; pueden impactar planetas. |
| 🧊 Cometas | Llevan hielo al planeta cercano con menos agua. |

## Uso

Requiere Node.js (sin dependencias).

```bash
npm run dev      # http://localhost:3000
node test/simulacion.mjs   # prueba sin navegador
```

**Controles:** botones para llamarada / asteroide / cometa, control de velocidad, barra espaciadora para pausar, rueda para zoom, arrastrar para mover y clic en un cuerpo para ver sus pensamientos, datos y memoria.

## Estructura

- `public/agents.js` — agentes y su lógica de decisión
- `public/app.js` — motor de simulación, render e interfaz
- `public/index.html`, `public/style.css` — página y estilos
- `server.mjs` — servidor estático sin dependencias
- `test/simulacion.mjs` — prueba headless
