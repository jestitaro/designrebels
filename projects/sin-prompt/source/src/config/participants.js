// ─────────────────────────────────────────────────────────────────────────────
// EQUIPO DE QUARTZSALES (modo demo)
//
// Nombres tomados del organigrama que usan otros proyectos de Design Rebels
// (ESC). Por pedido de Jésica, nadie muestra puesto: `role` y `roleKey` van
// vacíos (las postales se sugieren sin orden por área). En producción la lista vive en la tabla `participants` de
// Supabase (ver supabase/schema.sql) y NO se lee de acá.
//
// Para editarla: sumá, sacá o cambiá personas. `roleKey` define qué postales
// se sugieren primero cuando alguien le escribe a esa persona.
// Claves: direction · sales · product · design · dev · data · infra ·
// support · projects · people · qa · field
// ─────────────────────────────────────────────────────────────────────────────

export const PARTICIPANTS = [
  { id: 'qs-pablo-gimenez', name: 'Pablo Hernán Giménez', role: '', roleKey: '' },
  { id: 'qs-nicolas-rivero', name: 'Nicolás Rivero Segura', role: '', roleKey: '' },
  { id: 'qs-agustin-goni', name: 'Agustín Goñi Piuma', role: '', roleKey: '' },
  { id: 'qs-julieta-piccioni', name: 'Julieta Piccioni', role: '', roleKey: '' },
  { id: 'qs-sebastian-carnota', name: 'Sebastián Carnota', role: '', roleKey: '' },
  { id: 'qs-jesica-titaro', name: 'Jésica Títaro', role: '', roleKey: '' },
  { id: 'qs-matias-herrera', name: 'Matías Herrera', role: '', roleKey: '' },
  { id: 'qs-jonathan-torres', name: 'Jonathan Torres', role: '', roleKey: '' },
  { id: 'qs-francisco-tapia', name: 'Francisco Tapia', role: '', roleKey: '' },
  { id: 'qs-david-troila', name: 'David Troila', role: '', roleKey: '' },
  { id: 'qs-sergio-maturano', name: 'Sergio Maturano', role: '', roleKey: '' },
  { id: 'qs-javier-de-vergilio', name: 'Javier Ignacio De Vergilio', role: '', roleKey: '' },
  { id: 'qs-loreana-lucero', name: 'Loreana Lucero', role: '', roleKey: '' },
  { id: 'qs-valeria-ventura', name: 'Valeria Ventura', role: '', roleKey: '' },
  { id: 'qs-adolfo-wetzel', name: 'Adolfo Wetzel', role: '', roleKey: '' },
  { id: 'qs-mayra-milanesio', name: 'Mayra Milanesio', role: '', roleKey: '' },
  { id: 'qs-eugenio-balbastro', name: 'Eugenio Balbastro Fages', role: '', roleKey: '' },
  { id: 'qs-lucrecia-moralejo', name: 'Lucrecia Moralejo', role: '', roleKey: '' },
  { id: 'qs-mariana-azua', name: 'Mariana Azúa', role: '', roleKey: '' },
  // Sumados después del sorteo (late): cada uno entra a la rueda después de
  // `after`, que pasa a escribirle a él. Julieta → Guillermo → Mayra → Ciro → Sebastián.
  { id: 'qs-guillermo-de-mitri', name: 'Guillermo De Mitri', role: '', roleKey: '', late: true, after: 'qs-julieta-piccioni' },
  { id: 'qs-ciro-cerruti', name: 'Ciro Cerruti', role: '', roleKey: '', late: true, after: 'qs-mayra-milanesio' },
];

// Quien ve el seguimiento del destino (quién recibió y quién no).
export const ADMIN_ID = 'qs-jesica-titaro';

// Semilla del sorteo en demo. Cambiarla cambia todas las asignaciones.
export const DEMO_ASSIGNMENT_SEED = 'quartzsales-fin-de-ano-2026';

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export const firstName = (name = '') => name.split(/\s+/)[0] || name;

// Nombre para mostrar en corto: a la gente del equipo la llamamos por el nombre
// de pila; a quien se cargó a mano ("Otra persona") con lo que se escribió,
// completo, porque puede ser un apodo de varias palabras ("La Esaurioneta").
export const shortName = (person) => {
  const name = (person?.name || '').trim();
  return person?.id ? firstName(name) : name;
};
