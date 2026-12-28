import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.jsx';
import { ADMIN_ID, firstName, initials } from '../config/participants.js';
import Icon from './Icon.jsx';
import iso from '../assets/iso-qs.svg';

const LINKS = [
  { to: '/recorrido', label: 'Mis saludos', n: '01' },
  { to: '/postales', label: 'Postales', n: '02' },
  { to: '/juego', label: 'Juego', n: '03' },
];

export default function Nav({ path, dark }) {
  const { me } = useStore();
  const links = me?.id === ADMIN_ID ? [...LINKS, { to: '/seguimiento', label: 'Seguimiento', n: '04' }] : LINKS;
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setMenu(false), [path]);

  const go = (to) => (e) => {
    e.preventDefault();
    navigate(to);
  };
  const active = (to) => path === to || (to === '/recorrido' && /^\/(destino|elegir|crear)/.test(path));

  return (
    <>
      <header className={`nav ${scrolled ? 'is-scrolled' : ''} ${dark ? 'is-dark' : ''}`}>
        <a className="nav-brand" href="#/" onClick={go('/')} aria-label="Hágalo usted mismo. Ir al inicio">
          <img src={iso} alt="" width="26" height="26" />
          <span>
            Hágalo usted mismo<em>.</em>
          </span>
        </a>

        <nav className="nav-links" aria-label="Secciones">
          {links.map((l) => (
            <a key={l.to} href={`#${l.to}`} onClick={go(l.to)} aria-current={active(l.to) ? 'page' : undefined}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav-right">
          {me ? (
            <span className="nav-me" title={me.name}>
              <span className="avatar sm">{initials(me.name)}</span>
              <span className="nav-me-name">{firstName(me.name)}</span>
            </span>
          ) : (
            <a href="#/ingresar" onClick={go('/ingresar')} className="btn btn-sm btn-ghost">Ingresar</a>
          )}
          <button type="button" className="nav-menu-btn" aria-expanded={menu} aria-controls="mobile-menu" onClick={() => setMenu((m) => !m)}>
            <Icon name={menu ? 'close' : 'menu'} size={22} />
            <span className="sr-only">Menú</span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menu && (
          <motion.div
            id="mobile-menu"
            className="mobile-menu"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
          >
            <nav aria-label="Secciones">
              {links.map((l, i) => (
                <motion.a
                  key={l.to}
                  href={`#${l.to}`}
                  onClick={go(l.to)}
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                  aria-current={active(l.to) ? 'page' : undefined}
                >
                  <span className="mono-label">{l.n}</span>
                  {l.label}
                </motion.a>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

    </>
  );
}
