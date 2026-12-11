# e·Saurio Day · ¿Quién cantó mejor?

Votación anónima del karaoke, desde el celular. Estática (GitHub Pages) + Google Sheets como base de datos.

## Setup (una vez, ~3 min)

1. Crear una Google Sheet vacía → **Extensiones → Apps Script** → pegar `apps-script.gs`.
2. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Acceso: *Cualquier persona*.
3. Copiar la URL `/exec` y pegarla en `config.js` → `scriptUrl`.
4. Abrir la URL `/exec` una vez en el navegador: crea las pestañas **Cantantes** y **Votos**.

## Durante el evento

- Cargá a cada cantante en la pestaña **Cantantes** (A: nombre, B: canción, opcional). La landing lo toma sola cada 15 s.
- Los votos caen en **Votos** (fecha, voto, código aleatorio del celular).
- Para cerrar la votación: en el script poné `VOTACION_ABIERTA = false` y **Implementar → Administrar implementaciones → Editar → Nueva versión**.

## Reglas

- Un voto por celular (se marca en el dispositivo y se valida en la Sheet con un código aleatorio que no identifica a nadie). Modo incógnito o borrar datos permite volver a votar: es una fiesta, no una elección.
- Después de votar, cada uno ve los resultados parciales en vivo.
- Sin `scriptUrl`, la página funciona en modo demo con los nombres de `config.js`.
- Si cambiás el script, hay que publicar una nueva versión de la implementación para que tome los cambios.
