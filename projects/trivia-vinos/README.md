# Quiz de Vinos · QuartzSales

Trivia multijugador en tiempo real: cada jugador participa desde su celular, todos al mismo tiempo. 5 preguntas, ruleta de categorías, puntaje por respuesta correcta + bonus por velocidad. El ranking final define el orden en que cada uno elige su vino.

## Cómo se juega

1. Quien organiza abre la página y toca **Crear sala** (ideal: notebook o una pantalla que quede abierta).
2. Comparte el link con los 3 jugadores. Cada uno entra desde su celu y pone su nombre.
3. El organizador toca **Empezar**. Desde ahí la partida avanza sola: ruleta → pregunta (15 s) → respuesta correcta → siguiente.
4. Puntaje: 100 por correcta + hasta 50 según la velocidad. Empate: gana quien usó menos tiempo total.
5. Podio: el 1.º elige vino desde su celu, después el 2.º, y el 3.º se lleva el que queda.

La pantalla del organizador es la que mueve la partida: tiene que quedar abierta y sin bloquearse.

## Técnica

- Página estática (GitHub Pages). La sincronización usa [ntfy.sh](https://ntfy.sh) como relay público (sin cuentas): cada sala es un topic aleatorio.
- El estado se reconstruye a partir del log de eventos (con resincronización del historial a los 2,5 s): si alguien recarga la página, vuelve a donde estaba.
- **Reiniciar** (solo organizador): crea una sala nueva y los jugadores pasan solos, con el mismo nombre.
- Límites de ntfy.sh por red: 60 pedidos cada 5 min y 250 mensajes por día. Una partida usa unos 40.
- Modo prueba sin red: agregar `?relay=local` y abrir varias pestañas del mismo navegador.

## Editar contenido

Preguntas, categorías, vinos, tiempos y puntos están en el bloque `CONFIGURACIÓN` al inicio del `<script>` en `index.html`.
