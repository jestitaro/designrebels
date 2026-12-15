# PSMob · Recap 2026

## Versiones

- `./`: Clásica. Es la v2: flat, 13 historias, transiciones encadenadas.
- `recorrido/`: estilo Mercado Pago. Un personaje recorre un paisaje con parallax y en cada parada se abre una card con un objeto 3D. Tiene 8 historias.
- `universo/`: estilo Uber. Fondo espacial con órbitas, una frase de entrada, el dato grande y un remate corto, con productos 3D. Tiene 10 historias.

Recorrido y Universo comparten `assets/core.js` (motor y datos) y `assets/shell.css`. Solo animan transform y opacity, precargan las imágenes antes de abrir y no superponen la salida con la entrada. Los objetos 3D están en `assets/3d/` (WebP con transparencia).

Publicado en `projects/psmob-recap-2026/`.

Prototipo en HTML del módulo **Resumen del año** de PSMob. Más adelante pasa a nativo (iOS y Android).

## Qué muestra

13 historias con autoplay que también se pueden pasar a mano, como en Instagram:

1. Portada
2. Total de formularios
3. Quiebres
4. Precios
5. Exhibición
6. Otros
7. Muro (cámara)
8. Galería PDV
9. Galería POP
10. Chat en canales de PDV
11. Objetivos mensuales aprobados
12. Personaje del año
13. Cierre

Para Muro, PDV, POP y Chat se muestra el percentil en 7 franjas, con los textos de la definición funcional. Para Objetivos hay 3 rangos: más de 80%, entre 60% y 80%, y menos de 60%.

## Transiciones (v2)

Cada historia define cómo pasa a la siguiente (`exit`):

- `zoom`: un elemento crece hasta ser el fondo de la próxima. Pasa del blob a Formularios, de la columna amarilla a Quiebres, de la lata de arriba a Otros, de la polaroid a PDV, de la fachada violeta a POP, de tu burbuja a Objetivos y del hexágono al Cierre.
- `push`: la cámara camina por el pasillo, de Quiebres a Precios y a Exhibición.
- `iris`: obturador de cámara, de Otros al Muro.
- `dolly`: zoom que atraviesa la pantalla, de POP a Chat.
- `rise`: la siguiente sube desde abajo, de Objetivos a Personaje.

Dentro de cada historia también hay movimientos de cámara:

- Zoom al quiebre.
- Paneo por los precios.
- Zoom-out desde la punta de góndola.
- El anillo de objetivos entra girando.
- La card del personaje entra con un flip.

Estilo: envases sin contorno, bordes redondeados y sombra flat. Sin emojis. El percentil se muestra resumido y el texto completo de la definición queda en el `aria-label`.

## Interacción

- Tocar a la derecha avanza y tocar a la izquierda vuelve.
- Mantener apretado pausa.
- Deslizar hacia abajo cierra.
- En el teclado: flechas para navegar, espacio para pausar y Esc para cerrar.
- En el primer ingreso, si el resumen nuevo no se vio, se abre solo como destacada. El estado de "visto" se guarda en `localStorage` con la clave `psmob.recap.seen`.
- El módulo "Resumen del año" de la Home lista el año actual y los anteriores.
- En la Home hay un panel de demo para cambiar de perfil (Destacado, Promedio, Bajo) y simular el primer ingreso.

## Datos (contrato sugerido)

En `PROFILES`, dentro de `index.html`:

```js
{
  forms: { quiebres, precios, exhibicion, otros },
  muro: { n, p },
  pdv:  { n, p },
  pop:  { n, p },
  chat: { n, p },
  objetivos
}
```

- `n` es la cantidad.
- `p` es el percentil del usuario dentro de su cliente: 0 es el que menos cargó y 100 el que más.
- `objetivos` es el porcentaje de objetivos mensuales aprobados.

## Para el pase a nativo

- Las ilustraciones son vectoriales flat (SVG inline) y se pueden pasar a Lottie.
- Las animaciones usan solo transform y opacity, más el ancho y alto del blob de la portada.
- Los contadores y el anillo de objetivos se calculan con el tiempo de la historia, así que respetan la pausa.
- Tipografía: DM Sans y DM Mono, las de PSMob.
