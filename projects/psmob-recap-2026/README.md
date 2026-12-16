# PSMob · Recap 2026

## Versiones

- `./`: v3 "Pasillo". El año se recorre caminando por un pasillo de supermercado. En cada parada el celular recibe una notificación con el dato; al tocarla se abre la card. Al final del pasillo aparece el 2027.
- `v2/`: Clásica. Es la versión flat, con 13 historias.

### Flujo de la app (prototipo)

1. **Elegir un caso:** Excelente, Bueno o Malo, para ver los distintos mensajes.
2. **Ingresar:** la Home replica el Figma UNILEVER-MOBILE, con íconos Unicons.
3. **Recap sin ver:** aparece como noticia destacada a pantalla completa, con "Ver mi recap" u "Omitir".
4. **Después:** el recap queda como primera destacada del carrusel y en Favoritos, como "Resumen del año", con la lista de años.
5. **Cerrar sesión** (desde el menú) vuelve a elegir un caso.

### Cómo está hecha la v3

- **Pasillo:** es un video de un solo recorrido, de punta a punta (`assets/pasillo.mp4`, 8,4 s, 810×1440, 30 fps, keyframe cada 6 cuadros para que el salto entre paradas sea inmediato). Sale de los primeros 10,5 s del video de 12 s, 1,25× más rápido.
- **Paradas:** cada historia es un tiempo del video (`STOP0 + i × STEP`; el cierre va a `END`, con la luz del fondo a la vista). Avanzar reproduce el tramo hasta la parada siguiente; volver salta directo.
- **Celular:** de frente, abajo. Sube cuando llega un dato, emite la señal y muestra la notificación "Nuevo dato: …". Al tocarla (o al tocar a la derecha) baja y se abre la card. Si nadie la toca en 6,5 s, se abre sola para que el recap siga en autoplay.
- **Apertura y cierre:** dos placas con la misma estructura. La apertura lleva el año en tonos fríos (`assets/3d/num-AAAA-inicio.webp`) y el cierre el año que viene en tonos cálidos (`assets/3d/num-AAAA.webp`), con productos, mensaje y "Ver de nuevo". "Compartir" está sacado por ahora.
- **Logo:** por ahora va el isotipo de QuartzSales (`assets/brand/`) en el header y en la notificación, hasta tener el de PSMob.
- **Galería PDV y POP:** polaroids con `assets/gondola.webp` y `assets/exhibidor-pop.webp`, armadas con los productos 3D del proyecto.
- **Mensajes de percentil:** son los de la definición resumidos. El texto completo queda en el `aria-label`.
- **Objetivos:** se muestran según la definición (más del 80%, entre 60% y 80%, menos del 60%).
- **Nativo:** el video se reproduce por tramos (AVPlayer / ExoPlayer con seek a la parada). Solo se animan transform y opacity.

## Qué muestra

En la v2, 13 historias con autoplay que también se pueden pasar a mano, como en Instagram:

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
