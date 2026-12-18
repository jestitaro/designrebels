import { demoApi } from './demo.js';

/** Un solo adaptador: lo personal en el navegador, lo compartido en Supabase (si está configurado). */
export function getApi() {
  return Promise.resolve(demoApi);
}

export { HAS_REMOTE } from './remote.js';
export { ApiError } from './demo.js';
