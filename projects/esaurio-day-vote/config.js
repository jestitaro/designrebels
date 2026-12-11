// ─────────────────────────────────────────────────────────────
//  e·Saurio Day · Votación del Karaoke — configuración
// ─────────────────────────────────────────────────────────────
window.VOTO_CONFIG = {
  // URL del Apps Script publicado como aplicación web (termina en /exec).
  // Vacío = modo demo: usa la lista de abajo y guarda los votos solo en este navegador.
  scriptUrl: 'https://script.google.com/macros/s/AKfycbzE8Gk3dkf2cbWqEo4R_LpaW_ZtiQWAS7tqSEhLp5amGwhpCykQTsqt8vefN7IdtH1PZg/exec',

  pregunta: '¿Quién cantó mejor?',
  bajada: 'Un voto por celular. Es anónimo: podés ser honesto sin arruinar ninguna amistad.',

  // Los cantantes se cargan en la Sheet (pestaña "Cantantes").
  // Esta lista solo se usa en modo demo.
  demo: [
    { nombre: 'Cantante 1', detalle: 'Bohemian Rhapsody' },
    { nombre: 'Cantante 2', detalle: 'Ciudad mágica' },
    { nombre: 'Cantante 3', detalle: 'Lamento boliviano' },
    { nombre: 'Cantante 4', detalle: 'I Will Survive' },
    { nombre: 'Cantante 5', detalle: 'Mil horas' },
  ],

  // Cada cuántos segundos se actualizan lista y resultados.
  refrescoSegundos: 15,
};
