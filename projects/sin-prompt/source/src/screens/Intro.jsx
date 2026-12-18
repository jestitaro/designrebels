import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { firstName } from '../config/participants.js';
import LegoHero from '../components/LegoHero.jsx';
import Icon from '../components/Icon.jsx';
import PersonPicker from '../components/PersonPicker.jsx';

const PROMPT = 'Escribí un saludo de fin de año para mi equipo. Emotivo pero no cursi. Que suene a mí.';
const SEEN = 'sinprompt.introSeen';

/** Título que se ensambla: cada letra llega primero como bloque. */
function AssembledTitle({ lines, play, accent }) {
  const reduce = useReducedMotion();
  let n = 0;
  return (
    <h1 className="hero-title" aria-label={lines.join(' ')}>
      {lines.map((line, li) => {
        const a = accent ? line.indexOf(accent) : -1;
        return (
        <span className="hero-line" key={li} aria-hidden="true">
          {[...line].map((ch, ci) => {
            const i = n++;
            if (ch === ' ') return <span key={ci} className="char-space"> </span>;
            const d = 0.035 * i;
            const isDot = ch === '.' && ci === line.length - 1;
            const isAccent = a >= 0 && ci >= a && ci < a + accent.length;
            return (
              <span key={ci} className={`char ${isDot ? 'is-dot' : ''} ${isAccent ? 'is-accent' : ''}`}>
                {!reduce && play && (
                  <motion.span
                    className="char-block"
                    initial={{ scaleY: 0, opacity: 1 }}
                    animate={{ scaleY: [0, 1, 1, 0], opacity: [1, 1, 1, 0] }}
                    transition={{ duration: 0.9, delay: d, times: [0, 0.3, 0.55, 1], ease: 'easeInOut' }}
                  />
                )}
                <motion.span
                  className="char-glyph"
                  initial={reduce || !play ? false : { opacity: 0, y: '0.35em', rotateX: -70 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 20, delay: d + 0.38 }}
                >
                  {ch}
                </motion.span>
              </span>
            );
          })}
        </span>
        );
      })}
    </h1>
  );
}

/** El prompt que se escribe y se borra antes del título. */
function PromptPrelude({ onDone }) {
  const [text, setText] = useState('');
  const [phase, setPhase] = useState('type'); // type → select → erase → gone
  useEffect(() => {
    let i = 0;
    let t;
    const type = () => {
      i++;
      setText(PROMPT.slice(0, i));
      if (i < PROMPT.length) t = setTimeout(type, 22 + Math.random() * 30);
      else t = setTimeout(() => setPhase('select'), 700);
    };
    t = setTimeout(type, 500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (phase === 'select') {
      const t = setTimeout(() => setPhase('erase'), 750);
      return () => clearTimeout(t);
    }
    if (phase === 'erase') {
      setText('');
      const t = setTimeout(() => setPhase('gone'), 650);
      return () => clearTimeout(t);
    }
    if (phase === 'gone') onDone();
  }, [phase, onDone]);

  return (
    <motion.div className="prelude" exit={{ opacity: 0, scale: 0.94, filter: 'blur(6px)' }} transition={{ duration: 0.45 }}>
      <div className={`prompt-box ${phase === 'select' ? 'is-selected' : ''}`}>
        <span className="prompt-text">
          <span>{text}</span>
          <span className="caret" aria-hidden="true" />
        </span>
        <span className="prompt-send" aria-hidden="true">
          <Icon name="arrow" size={18} />
        </span>
      </div>
      <AnimatePresence>
        {phase === 'erase' && (
          <motion.p className="prelude-note" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            Mejor no.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Identify({ onDone }) {
  const { api, participants, signIn, toast } = useStore();
  const [pid, setPid] = useState(null);
  const [step, setStep] = useState('who'); // who | pass
  const [hasPass, setHasPass] = useState(false);
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const person = participants.find((p) => p.id === pid);

  const toPass = async () => {
    if (!pid) return setErr('Elegí tu nombre de la lista.');
    setErr('');
    setBusy(true);
    try {
      setHasPass(await api.hasPassword(pid));
      setPass('');
      setPass2('');
      setStep('pass');
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  const enter = async () => {
    setErr('');
    if (pass.length < 4) return setErr('La contraseña tiene que tener al menos 4 caracteres.');
    if (!hasPass && pass !== pass2) return setErr('Las dos contraseñas no coinciden.');
    setBusy(true);
    try {
      const p = await signIn(pid, pass);
      toast(`Hola, ${firstName(p.name)}.`, 'success');
      onDone(p);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="identify"
      onSubmit={(e) => {
        e.preventDefault();
        step === 'who' ? toPass() : enter();
      }}
    >
      {step === 'who' ? (
        <>
          <p className="eyebrow">Antes de empezar</p>
          <h2 className="h2">¿Quién sos?</h2>
          <PersonPicker people={participants} value={pid} onChange={(id) => { setPid(id); setErr(''); }} autoFocus />
        </>
      ) : (
        <>
          <p className="eyebrow">{hasPass ? 'Tu contraseña' : 'Primera vez'}</p>
          <h2 className="h2">Hola, {firstName(person?.name || '')}.</h2>
          <p className="lead">
            {hasPass
              ? 'Poné la contraseña que creaste la primera vez.'
              : 'Inventá una contraseña simple que no uses en ningún otro lado: es solo para esta landing, para que nadie entre con tu nombre.'}
          </p>
          <label className="field">
            <span>Contraseña</span>
            <span className="pass-wrap">
            <input
              type={show ? 'text' : 'password'}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete={hasPass ? 'current-password' : 'new-password'}
              autoFocus
              aria-invalid={!!err}
              aria-describedby={err ? 'pass-err' : undefined}
            />
            <button type="button" className="pass-eye" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              <Icon name={show ? 'eyeOff' : 'eye'} size={20} />
            </button>
            </span>
          </label>
          {!hasPass && (
            <label className="field">
              <span>Repetila</span>
              <input type={show ? 'text' : 'password'} value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" />
            </label>
          )}
          {hasPass && <p className="muted small">¿No te la acordás? Pedile a Jésica que te la resetee.</p>}
        </>
      )}
      {err && <p id="pass-err" className="field-error" role="alert">{err}</p>}
      <div className={`identify-actions ${step === 'pass' ? 'is-flow' : ''}`}>
        {step === 'pass' && (
          <button type="button" className="btn btn-ghost" onClick={() => { setStep('who'); setErr(''); }}>
            No soy {firstName(person?.name || '')}
          </button>
        )}
        <button className="btn btn-primary btn-lg" disabled={busy || (step === 'who' && !pid)}>
          {busy ? 'Un segundo…' : step === 'who' ? 'Continuar' : hasPass ? 'Entrar' : 'Crear y entrar'} <Icon name="arrow" />
        </button>
      </div>
    </form>
  );
}

export default function Intro({ gateMessage, openIdentify }) {
  const { me, progress } = useStore();
  const reduce = useReducedMotion();
  const seen = useMemo(() => {
    try {
      return sessionStorage.getItem(SEEN) === '1';
    } catch {
      return false;
    }
  }, []);
  const [stage, setStage] = useState(reduce || seen || gateMessage || openIdentify ? 'ready' : 'prompt');
  const [identify, setIdentify] = useState(!!gateMessage || !!openIdentify);
  const panelRef = useRef(null);

  const finishIntro = () => {
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* nada */
    }
    setStage('ready');
  };

  useEffect(() => {
    if (openIdentify) setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' }), 350);
  }, [openIdentify]);

  const nextStep = () => (!progress.destino ? '/destino' : '/recorrido');

  const start = () => {
    if (me) navigate(nextStep());
    else {
      setIdentify(true);
      setTimeout(() => panelRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 50);
    }
  };


  return (
    <section className="hero" aria-labelledby="hero-h">
      <AnimatePresence mode="wait">
        {stage === 'prompt' && <PromptPrelude key="p" onDone={finishIntro} />}
      </AnimatePresence>
      {stage === 'prompt' && (
        <button type="button" className="skip-intro" onClick={finishIntro}>
          Saltar intro
        </button>
      )}

      {stage === 'ready' && (
        <div className="hero-grid wrap">
          <div className="hero-copy" id="hero-h">
            <motion.p className="eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
              Hágalo usted mismo
            </motion.p>
            <AssembledTitle lines={['Hoy, LA postal', 'de fin de año.']} accent="LA" play={!seen} />
            <motion.div className="hero-sub" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: seen ? 0.1 : 1.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
              <p className="lead">Vamos a necesitar:</p>
              <ul className="recipe">
                <li><strong>10 minutos</strong> para escribirle a alguien del equipo.</li>
                <li><strong>2 kg de paciencia</strong> por si no anda la landing.</li>
                <li><strong>Una pizca</strong> de creatividad.</li>
                <li><strong>Cero asistencia</strong> de ChatGPT / Claude / Gemini.</li>
                <li><strong>Ganas</strong> de hacer reír a alguien. O no.</li>
              </ul>
              <p className="recipe-go">Manos a la obra.</p>
              {gateMessage && <p className="gate-note" role="status">{gateMessage}</p>}
              <div className="hero-cta">
                <button type="button" className="btn btn-primary btn-lg" onClick={start}>
                  {me ? `Seguir, ${firstName(me.name)}` : 'Empezar'}
                  <Icon name="arrow" />
                </button>
              </div>
            </motion.div>
          </div>

          <motion.div className="hero-visual" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: seen ? 0 : 0.4, duration: 0.8 }}>
            <LegoHero dropIn={!seen} />
          </motion.div>

        </div>
      )}

      <AnimatePresence>
        {identify && !me && stage === 'ready' && (
          <motion.div ref={panelRef} className="identify-wrap wrap" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
            <Identify
              onDone={() => {
                // Si venía de una sección protegida, la guarda se levanta sola.
                if (!gateMessage) navigate(nextStep());
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
