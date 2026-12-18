// Backend compartido (Supabase). Ambos valores son públicos por diseño:
// la clave `anon` solo puede llamar a las funciones de supabase/schema.sql,
// que validan el código personal. NUNCA poner acá la clave `service_role`.
// Vacíos = todo queda en el navegador (Postales y ranking no se comparten).
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
