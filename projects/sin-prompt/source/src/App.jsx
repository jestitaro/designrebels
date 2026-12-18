import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect } from 'react';
import { useRoute, navigate } from './lib/router.js';
import { useStore } from './lib/store.jsx';
import Nav from './components/Nav.jsx';
import Toasts from './components/Toasts.jsx';
import Intro from './screens/Intro.jsx';
import Journey from './screens/Journey.jsx';
import Reveal from './screens/Reveal.jsx';
import Choose from './screens/Choose.jsx';
import Creator from './screens/Creator.jsx';
import Game from './screens/Game.jsx';
import Gallery from './screens/Gallery.jsx';
import LegoQ from './screens/LegoQ.jsx';

const DARK = [];
// En producción todo requiere sesión; en demo, árbol y galería se pueden mirar sin identificarse.
const NEEDS_ME = ['/recorrido', '/destino', '/elegir', '/crear/destino', '/crear/nuevo', '/juego', '/postales'];

function screenFor(path) {
  switch (path) {
    case '/recorrido': return <Journey />;
    case '/destino': return <Reveal />;
    case '/elegir': return <Choose />;
    case '/crear/destino': return <Creator slot="destino" />;
    case '/crear/nuevo': return <Creator slot="nuevo" />;
    case '/juego': return <Game />;
    case '/postales': return <Gallery />;
    case '/lego-q': return <LegoQ />;
    default: return <Intro />;
  }
}

export default function App() {
  const path = useRoute();
  const { ready, me, signInWithCode, toast } = useStore();
  const reduce = useReducedMotion();

  // Link personal: #/entrar?k=CODIGO → identifica y limpia la URL.
  useEffect(() => {
    if (!ready || path !== '/entrar') return;
    const k = new URLSearchParams(window.location.hash.split('?')[1] || '').get('k');
    (async () => {
      try {
        if (k) {
          const p = await signInWithCode(k);
          toast(`Hola, ${p.name.split(' ')[0]}.`, 'success');
        }
      } catch (e) {
        toast(e.message, 'error');
      }
      navigate('/', { replace: true });
    })();
  }, [ready, path]); // eslint-disable-line react-hooks/exhaustive-deps

  const guarded = !me && NEEDS_ME.includes(path);
  const key = guarded ? '/' : path;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [key]);

  // Título de la pestaña acompaña la pantalla.
  useEffect(() => {
    const titles = {
      '/juego': 'Armá el árbol', '/postales': 'Postales',
      '/destino': 'El destino decide', '/elegir': 'Nuevo saludo', '/recorrido': 'Mis saludos', '/lego-q': 'La Q en ladrillos',
    };
    document.title = (titles[key] ? titles[key] + ' · ' : '') + 'Hágalo usted mismo · QuartzSales';
  }, [key]);

  if (!ready) {
    return (
      <div className="boot" role="status">
        <span className="boot-caret" aria-hidden="true" />
        <span className="sr-only">Cargando</span>
      </div>
    );
  }

  const dark = DARK.includes(key);
  return (
    <div className={`app ${dark ? 'theme-dark' : ''}`}>
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Saltar al contenido
      </a>
      <Nav path={key} dark={dark} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main"
          tabIndex={-1}
          key={key}
          className="main"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {guarded ? <Intro gateMessage="Antes de seguir, decinos quién sos." /> : screenFor(path)}
        </motion.main>
      </AnimatePresence>
      <Toasts />
    </div>
  );
}

export { navigate };
