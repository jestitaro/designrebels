# Backend compartido (Supabase)

Guarda las postales que su autor publicó en Postales, los mejores tiempos del rompecabezas y las postales privadas (`private_postcards`), que solo puede leer su autor a través de `my_private_postcards` para verlas desde cualquier dispositivo.

## Puesta en marcha

1. En el proyecto de Supabase: **SQL Editor → New query**, pegar `schema.sql` y Run. **Borra y recrea las tablas**: correrlo de nuevo vacía postales, ranking y contraseñas.
2. En **Project Settings → API**, copiar la *Project URL* y la clave *anon public* a `source/src/config/backend.js` (o a las variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) y hacer `npm run build`.

Nunca usar la clave `service_role` en el front.

## Seguridad

- Las tablas tienen RLS activado, sin políticas y sin permisos para `anon`: no se pueden leer ni escribir directo.
- Acceso con nombre + contraseña (`login`, bcrypt). Devuelve un token de sesión; en la base solo se guarda su hash. 8 intentos fallidos bloquean 15 min.
- Publicar y jugar exige una sesión válida.
- Resetear una contraseña: borrar la fila en `credentials` (cierra sus sesiones).
- El tiempo del juego lo mide el servidor (inicio y fin en la base). Menos de 8 s se rechaza.
- Límite de 5 postales por minuto por persona; texto de 12 a 600 caracteres; dibujo hasta ~3 MB.

## Moderación

Table Editor → `postcards` → tildar `hidden` en la fila. Desaparece de Postales al recargar.

## Si cambia el equipo

Editar `source/src/config/participants.js` y la lista `insert into public.participants` al final de `schema.sql` (para agregar sin borrar nada, correr solo ese insert).
