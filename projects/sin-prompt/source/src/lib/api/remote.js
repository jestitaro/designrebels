// Cliente mínimo de las funciones RPC de Supabase (sin dependencias).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../config/backend.js';

export const HAS_REMOTE = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

export class RemoteError extends Error {
  constructor(message, known, code) {
    super(message);
    this.known = known; // true: mensaje pensado para mostrar tal cual
    this.code = code; // PGRST202 = la función todavía no existe en Supabase
  }
}

export async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
  } catch {
    throw new RemoteError('Sin conexión con el servidor. Probá de nuevo en un rato.', true);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // P0001 = errores escritos por nosotros en schema.sql
    const known = data?.code === 'P0001';
    throw new RemoteError(known ? data.message : 'El servidor no pudo guardar esto. Probá de nuevo.', known, data?.code);
  }
  return data;
}
