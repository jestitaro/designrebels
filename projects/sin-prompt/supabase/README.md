# Backend compartido (Supabase)

Guarda solo lo compartido: las postales que su autor publicó en Postales y los mejores tiempos del rompecabezas. Las postales privadas no salen del navegador de quien las hizo.

## Puesta en marcha

1. En el proyecto de Supabase: **SQL Editor → New query**, pegar `schema.sql` y Run. Después `codes.sql` y Run.
2. En **Project Settings → API**, copiar la *Project URL* y la clave *anon public* a `source/src/config/backend.js` (o a las variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) y hacer `npm run build`.

Nunca usar la clave `service_role` en el front.

## Seguridad

- Las tablas tienen RLS activado, sin políticas y sin permisos para `anon`: no se pueden leer ni escribir directo.
- Publicar y jugar exige el código personal; el servidor compara `sha256('sinprompt:' + código)` con `access_codes`.
- El tiempo del juego lo mide el servidor (inicio y fin en la base). Menos de 8 s se rechaza.
- Límite de 5 postales por minuto por persona; texto de 12 a 600 caracteres; dibujo hasta ~3 MB.

## Moderación

Table Editor → `postcards` → tildar `hidden` en la fila. Desaparece de Postales al recargar.

## Si se regeneran los códigos

`node source/scripts/gen-codes.mjs <archivo-privado>` reescribe `source/src/config/accessCodes.js` y `supabase/codes.sql`. Correr el nuevo `codes.sql` en Supabase y volver a compilar.
