// Genera un código de acceso por persona. En el repo solo queda el hash
// (src/config/accessCodes.js); los links con el código van a un archivo
// privado que NO se sube (pasalo como argumento: ruta de salida).
// Uso: node scripts/gen-codes.mjs /ruta/privada/links.md [url_base]
import { writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { PARTICIPANTS } from '../src/config/participants.js';

const out = process.argv[2];
const base = process.argv[3] || 'https://jestitaro.github.io/designrebels/projects/sin-prompt/';
if (!out) throw new Error('Falta la ruta del archivo privado de links');
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'; // sin caracteres que se confunden
const code = () => {
  const b = randomBytes(16);
  let s = '';
  for (let i = 0; i < 16; i++) s += ALPHA[b[i] % ALPHA.length];
  return s.match(/.{4}/g).join('-');
};
const rows = [];
const hashes = {};
for (const p of PARTICIPANTS) {
  const c = code();
  hashes[p.id] = createHash('sha256').update('sinprompt:' + c).digest('hex');
  rows.push({ p, c });
}
writeFileSync(
  new URL('../src/config/accessCodes.js', import.meta.url),
  `// Hash SHA-256 del código de acceso de cada persona (generado por scripts/gen-codes.mjs).\n// Los códigos en sí NO están en el repo.\nexport const ACCESS_HASHES = ${JSON.stringify(hashes, null, 2)};\n`,
);
writeFileSync(
  new URL('../../supabase/codes.sql', import.meta.url),
  [
    '-- Generado por source/scripts/gen-codes.mjs. Solo hashes: los códigos no están acá.',
    '-- Correr después de schema.sql. Reemplaza los códigos anteriores.',
    'insert into public.access_codes (participant_id, code_hash) values',
    Object.entries(hashes).map(([id, h]) => `  ('${id}', '${h}')`).join(',\n'),
    'on conflict (participant_id) do update set code_hash = excluded.code_hash;',
    '',
  ].join('\n'),
);
writeFileSync(
  out,
  ['# Links personales · Hágalo usted mismo', '', 'PRIVADO: no subir ni compartir en canales públicos. Cada link identifica a una persona.', '', '| Persona | Link | Código |', '|---|---|---|', ...rows.map(({ p, c }) => `| ${p.name} | ${base}#/entrar?k=${c} | \`${c}\` |`), ''].join('\n'),
);
console.log(`${rows.length} códigos generados`);
