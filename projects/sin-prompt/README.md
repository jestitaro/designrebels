# Hágalo usted mismo · QuartzSales 2026

Saludo de fin de año de QuartzSales. Cada persona recibe del destino a alguien del equipo para escribirle, y después puede hacer todas las postales que quiera: a alguien del equipo o a cualquier persona con nombre libre (clientes, proveedores). Las postales se descargan para mandarlas por su cuenta: como postal interactiva en HTML (se da vuelta al tocarla, sin servidor ni internet) o como PDF con frente y dorso tipo Polaroid. Antes de descargar se elige si se comparte en la sección Postales. Hay un minijuego de rompecabezas con ranking.

Publicado en `projects/sin-prompt/` (un solo `index.html` autocontenido).

## Acceso: nombre y contraseña

Cada persona elige su nombre de la lista. La primera vez crea una contraseña (se pide que no sea personal); después la usa para entrar desde cualquier dispositivo. Se guarda con bcrypt en Supabase; 8 intentos fallidos bloquean 15 minutos. Para resetear una: Supabase → Table Editor → `credentials` → borrar la fila de esa persona (cierra también sus sesiones).

Es una barrera razonable para un saludo interno: el primero que elige un nombre crea su contraseña.

## Datos

Lo personal (sesión y borradores) vive en el navegador. Mis saludos se sincroniza con Supabase: las postales privadas se guardan en `private_postcards` y solo las ve su autor, desde cualquier dispositivo. Lo compartido (Postales publicadas y ranking del juego) también va a Supabase cuando `source/src/config/backend.js` tiene URL y clave `anon`; sin eso, todo queda local. Detalle y puesta en marcha en `supabase/README.md`.

## Recorrido

1. Home: “Hágalo usted mismo”, la receta (“Vamos a necesitar…”) y el acceso.
2. El destino decide: revelación del destinatario asignado (fijo).
3. Creador: elegir postal o dibujar (herramientas a la izquierda, pasos a la derecha, una idea como inspiración). Mensaje escrito a mano: no se puede pegar ni arrastrar texto. Vista previa con dorso, pregunta de si se comparte y descarga en HTML o PDF (`source/src/lib/postcardExport.jsx`).
4. Mis saludos: todas las postales hechas, cada una se vuelve a ver y descargar, y una tarjeta “Nuevo saludo” (alguien del equipo u otra persona).
5. Minijuego “Armá el arbolito”: rompecabezas de 16 piezas, cronómetro y ranking.
6. Postales: las que su autor eligió compartir.

Nav persistente para volver a Mis saludos, Postales o el juego en cualquier momento. El progreso y los borradores sobreviven a recargar.

## LEGO Q

El hero muestra el isotipo armado con piezas LEGO reales (variante volumen, generada por `source/scripts/build-q.mjs`): el hover lo desarma, un click en una pieza arma el arbolito con esas mismas 41 piezas, otro click vuelve a la Q. El manual interactivo está en `#/lego-q` (sin link desde la home), y los entregables (JSON, `.ldr`, inventario, manual por capas, vistas) en [`lego-q/`](./lego-q/).

## Desarrollo

```bash
cd source
npm install
npm run dev      # desarrollo
npm run build    # genera dist/ y copia el index.html autocontenido a ../index.html
npm run build:q  # regenera la LEGO Q (modelos, .ldr, inventarios, manuales)
```

Para conectar Supabase: copiá `source/.env.example` a `source/.env`, completá las variables y volvé a buildear. Pasos de base de datos en [`supabase/README.md`](./supabase/README.md).

## Estructura

```
index.html                 build publicado (autocontenido)
supabase/schema.sql        tablas, RLS, RPC, storage
source/src/
  config/participants.js   lista demo editable + semilla del sorteo
  config/postcards.js      catálogo de postales y "prompts para humanos"
  lib/api/demo.js          adaptador demo (localStorage, mismas validaciones)
  lib/api/supabase.js      adaptador real (solo llama RPC)
  lib/assign.js            PRNG y sorteo en ciclo
  lib/exportPng.jsx        postal completa (frente + dorso) a PNG
  components/              PostcardArt (SVG), Postcard, Tree3D, Brick, Envelope…
  screens/                 Intro, Reveal, Choose, Creator, DrawEditor, TreeScreen, Game, Gallery, Mailbox, Journey
```

## Decisiones

- **Sin Three.js.** El árbol y las piezas son CSS 3D: liviano, nítido, sin WebGL. Alcanza para girarlo, explorarlo y animar el encastre.
- **Poppins** como pidió el brief (el manual de marca indica Nunito para comunicación externa; es un cambio de una línea en `lib/fonts.js` si se prefiere).
- Accesibilidad: navegación por teclado en todo (incluido el juego: Tab + Enter coloca la pieza), foco visible, diálogos con trampa de foco, `prefers-reduced-motion` respetado, objetivos táctiles de 44 px.
