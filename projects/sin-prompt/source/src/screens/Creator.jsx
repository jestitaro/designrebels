import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { firstName } from '../config/participants.js';
import { orderForRole, getPostcard } from '../config/postcards.js';
import { safeStorage } from '../lib/format.js';
import PostcardArt from '../components/PostcardArt.jsx';
import Postcard from '../components/Postcard.jsx';
import Dialog from '../components/Dialog.jsx';
import { downloadPostcardHtml, downloadPostcardPdf } from '../lib/postcardExport.jsx';
import Icon from '../components/Icon.jsx';
import DrawEditor from './DrawEditor.jsx';

const MIN = 12;
const MAX = 600;
// Si de un saque aparecen más caracteres que esto, no lo tipeó nadie (o lo dictó).
const BURST = 30;
const STEPS = [
  ['mode', 'Formato'],
  ['art', 'Postal'],
  ['write', 'Mensaje'],
  ['preview', 'Descarga'],
];

function Stepper({ step }) {
  const idx = step === 'pick' || step === 'draw' ? 1 : STEPS.findIndex((s) => s[0] === step);
  return (
    <ol className="stepper" aria-label="Pasos">
      {STEPS.map(([id, label], i) => (
        <li key={id} className={i < idx ? 'is-done' : i === idx ? 'is-current' : ''} aria-current={i === idx ? 'step' : undefined}>
          <span className="mono-label">0{i + 1}</span> <span className="step-label">{label}</span>
        </li>
      ))}
    </ol>
  );
}

// ── A/B: cómo crear ─────────────────────────────────────────────────────────
function ModePick({ onPick, recipient }) {
  const cards = orderForRole(recipient.roleKey).slice(0, 3);
  return (
    <div className="mode-pick">
      <button type="button" className="mode-tile tile-a" onClick={() => onPick('pick')}>
        <span className="mode-fan" aria-hidden="true">
          {cards.map((c, i) => (
            <span key={c.id} style={{ '--i': i }}>
              <PostcardArt designId={c.id} />
            </span>
          ))}
        </span>
        <span className="mode-txt">
          <span className="mono-label">A</span>
          <strong>Elegir una postal</strong>
          <span>Catorce diseños pensados para cada rol. Algunos, con chiste interno.</span>
        </span>
        <Icon name="arrow" className="mode-arrow" />
      </button>
      <button type="button" className="mode-tile tile-b" onClick={() => onPick('draw')}>
        <span className="mode-doodle" aria-hidden="true">
          <svg viewBox="0 0 300 200">
            <path d="M40 150 C 70 60, 110 60, 130 120 S 190 170, 210 90 S 250 40, 265 70" />
            <path d="M150 40 l20 34 h-40z" className="d2" />
          </svg>
        </span>
        <span className="mode-txt">
          <span className="mono-label">B</span>
          <strong>Dibujar la tuya</strong>
          <span>Como cuando rayás la pantalla en una llamada. Sin talento requerido.</span>
        </span>
        <Icon name="arrow" className="mode-arrow" />
      </button>
    </div>
  );
}

// ── Galería de postales en carrusel ─────────────────────────────────────────
function CardPick({ recipient, value, onChange, onDone, onBack }) {
  const list = useMemo(() => orderForRole(recipient.roleKey), [recipient.roleKey]);
  const [sel, setSel] = useState(value || list[0].id);
  const track = useRef(null);
  const reduce = useReducedMotion();
  const card = getPostcard(sel);
  const suggested = (c) => c.roles.includes(recipient.roleKey);

  const scrollBy = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' });

  return (
    <div className="card-pick">
      <div className="card-stage">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={sel}
            className="card-stage-inner"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 60, rotate: 4, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, rotate: -1.5, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -40, rotate: -6, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 160, damping: 20 }}
          >
            <Postcard designId={sel} title={card.line} />
          </motion.div>
        </AnimatePresence>
        <div className="card-stage-meta">
          <span className="mono-label">{suggested(card) ? `Sugerida para ${recipient.role}` : card.roles.length ? 'Otra área' : 'Para cualquiera'}</span>
          <strong>{card.line}</strong>
        </div>
      </div>

      <div className="carousel">
        <button type="button" className="icon-btn car-prev" onClick={() => scrollBy(-1)} aria-label="Postales anteriores"><Icon name="back" /></button>
        <div className="car-track" ref={track} role="radiogroup" aria-label="Postales">
          {list.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={sel === c.id}
              aria-label={`${c.title}: ${c.line}`}
              className={`car-item ${sel === c.id ? 'is-selected' : ''}`}
              onClick={() => {
                setSel(c.id);
                onChange(c.id);
              }}
            >
              <PostcardArt designId={c.id} />
              <span className="car-cap">
                {suggested(c) && <em>Sugerida · </em>}
                {c.title}
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn car-next" onClick={() => scrollBy(1)} aria-label="Más postales"><Icon name="arrow" /></button>
      </div>

      <div className="step-actions">
        <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="back" /> Volver</button>
        <button type="button" className="btn btn-primary" onClick={() => onDone(sel)}>Usar esta postal <Icon name="arrow" /></button>
      </div>
    </div>
  );
}

// ── Escribir ────────────────────────────────────────────────────────────────
function Write({ draft, recipient, me, onChange, onDone, onBack }) {
  const [touched, setTouched] = useState(false);
  const [caught, setCaught] = useState(0);
  const [spotted, setSpotted] = useState(0);
  const len = draft.body.trim().length;
  // Texto que aparece de golpe o lo escribe un script (extensiones, autocompletar):
  // no se frena, pero queda la marca y Jésica lo ve en Seguimiento.
  const handleChange = (e) => {
    const value = e.target.value;
    const ev = e.nativeEvent || {};
    const added = value.length - draft.body.length;
    const burst = ev.isTrusted === false || added >= BURST;
    if (!value.trim()) onChange(value, { assisted: false });
    else if (burst && added > 0) {
      onChange(value, { assisted: true });
      setSpotted((n) => n + 1);
    } else onChange(value);
  };
  // Sin pegar: se escribe a mano. Si intenta pegar o arrastrar texto, lo frenamos.
  const block = (e) => {
    e.preventDefault();
    setCaught((n) => n + 1);
  };
  useEffect(() => {
    if (!caught) return undefined;
    const t = setTimeout(() => setCaught(0), 4500);
    return () => clearTimeout(t);
  }, [caught]);
  useEffect(() => {
    if (!spotted) return undefined;
    const t = setTimeout(() => setSpotted(0), 7000);
    return () => clearTimeout(t);
  }, [spotted]);
  const tooShort = len < MIN;
  return (
    <div className="write">
      <div className="write-card" aria-hidden="true">
        <PostcardArt designId={draft.designId} drawing={draft.kind === 'drawing' ? draft.drawing : null} />
      </div>
      <div className="write-form">
        <label htmlFor="msg" className="write-label">
          Tu mensaje para <strong>{firstName(recipient.name)}</strong>
        </label>
        <textarea
          id="msg"
          className="write-area"
          value={draft.body}
          maxLength={MAX}
          rows={7}
          autoComplete="off"
          autoCorrect="on"
          spellCheck
          placeholder={`Hola ${firstName(recipient.name)}, este año…`}
          onChange={handleChange}
          onPaste={block}
          onDrop={block}
          onBeforeInput={(e) => {
            const t = e.nativeEvent?.inputType || '';
            if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'insertReplacementText') block(e);
          }}
          onBlur={() => setTouched(true)}
          aria-describedby="msg-help msg-count"
          aria-invalid={touched && tooShort}
        />
        <div className="write-meta">
          <p
            id="msg-help"
            className={caught ? 'chanta' : spotted ? 'spotted' : touched && tooShort ? 'field-error' : 'muted small'}
            key={`${caught}-${spotted}`}
            aria-live="assertive"
          >
            {caught
              ? 'No seas chanta, escribilo, dale!'
              : spotted
                ? 'Mmm, esto no lo escribiste vos 👀 Seguí nomás, pero Jésica se va a enterar.'
                : touched && tooShort
                  ? `Un poquito más: mínimo ${MIN} caracteres.`
                  : ''}
          </p>
          <span id="msg-count" className={`count ${len > MAX - 40 ? 'is-near' : ''}`} aria-live="polite">
            {len}/{MAX}
          </span>
        </div>
        <p className="write-sign">— {me.name}</p>
        <div className="step-actions">
          <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="back" /> Cambiar postal</button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setTouched(true);
              if (!tooShort) onDone();
            }}
            aria-disabled={tooShort}
          >
            Previsualizar <Icon name="arrow" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Previsualizar + privacidad ──────────────────────────────────────────────
function Preview({ draft, recipient, me, onBack, onDownload }) {
  const [flipped, setFlipped] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setFlipped(true), 900);
    return () => clearTimeout(t);
  }, [reduce]);
  return (
    <div className="preview">
      <div className="preview-card">
        <Postcard
          designId={draft.designId}
          drawing={draft.kind === 'drawing' ? draft.drawing : null}
          body={draft.body}
          senderName={me.name}
          recipientName={recipient.name}
          recipientRole={recipient.role}
          flipped={flipped}
          onFlip={() => setFlipped((f) => !f)}
        />
        <button type="button" className="link flip-hint" onClick={() => setFlipped((f) => !f)}>
          <Icon name="flip" size={18} /> {flipped ? 'Ver el frente' : 'Ver el dorso'}
        </button>
      </div>
      <div className="preview-side">
        <div className="mail-note">
          <Icon name="mail" />
          <p>
            <strong>Se la mandás vos.</strong>
            <span>La descargás y se la pasás a {firstName(recipient.name)} por WhatsApp, Slack o como quieras.</span>
          </p>
        </div>
        <div className="step-actions column">
          <button type="button" className="btn btn-primary btn-lg" onClick={onDownload}>
            Descargar postal <Icon name="download" />
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBack}><Icon name="back" /> Editar mensaje</button>
        </div>
      </div>
    </div>
  );
}

/** Botones de descarga en los dos formatos. */
export function DownloadOptions({ msg, compact = false }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState({});
  const run = async (kind) => {
    setBusy(kind);
    try {
      if (kind === 'html') await downloadPostcardHtml(msg);
      else await downloadPostcardPdf(msg);
      setDone((d) => ({ ...d, [kind]: true }));
    } catch (e) {
      console.error(e);
      toast('No pudimos generar el archivo. Probá de nuevo.', 'error');
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className={`dl-options ${compact ? 'is-compact' : ''}`}>
      <button type="button" className="dl-opt" onClick={() => run('html')} disabled={!!busy}>
        <span className="dl-ico" aria-hidden="true"><Icon name="flip" /></span>
        <span className="dl-txt">
          <strong>{busy === 'html' ? 'Preparando…' : 'Postal interactiva'}</strong>
          <span>Para WhatsApp o Slack. Al tocarla se da vuelta, sin internet.</span>
        </span>
        <span className="dl-state">{done.html ? <Icon name="check" size={18} /> : <Icon name="download" size={18} />}</span>
      </button>
      <button type="button" className="dl-opt" onClick={() => run('pdf')} disabled={!!busy}>
        <span className="dl-ico" aria-hidden="true"><Icon name="grid" /></span>
        <span className="dl-txt">
          <strong>{busy === 'pdf' ? 'Preparando…' : 'PDF'}</strong>
          <span>Frente y dorso en una hoja, con saludo de fiestas.</span>
        </span>
        <span className="dl-state">{done.pdf ? <Icon name="check" size={18} /> : <Icon name="download" size={18} />}</span>
      </button>
    </div>
  );
}

/** Antes de descargar: ¿la ve todo el equipo? */
function ShareDialog({ open, recipient, onAnswer, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="share-h">
      <p className="eyebrow">Antes de descargarla</p>
      <h2 id="share-h" className="dialog-title">¿Querés que todos la vean?</h2>
      <p className="dialog-body">
        Si decís que sí, también va a aparecer en <strong>Postales</strong>, donde el equipo ve las que se compartieron. Si no, queda entre vos y {firstName(recipient.name)}: solo vos la ves en Mis saludos, desde cualquier dispositivo.
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={() => onAnswer(false)} data-autofocus>No, es solo para {firstName(recipient.name)}</button>
        <button type="button" className="btn btn-primary" onClick={() => onAnswer(true)}>Sí, compartirla</button>
      </div>
    </Dialog>
  );
}

function Ready({ slot, recipient, msg, shared }) {
  return (
    <motion.div className="sent" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
      <p className="eyebrow">{slot === 'destino' ? 'El destino decide' : 'Nuevo saludo'} · Lista</p>
      <h1 className="h1">Lista para mandar.</h1>
      <p className="lead">
        Descargala y mandásela a {firstName(recipient.name)}.{' '}
        {shared ? 'Además la vas a encontrar en Postales, con las que compartió el equipo.' : 'Queda entre ustedes dos, y la tenés en Mis saludos desde cualquier dispositivo.'}
      </p>
      <DownloadOptions msg={msg} />
      <div className="row sent-next">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/elegir')}>Escribir otro saludo <Icon name="arrow" /></button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/recorrido')}>Ver mis saludos</button>
      </div>
    </motion.div>
  );
}

// ── Orquestador ─────────────────────────────────────────────────────────────
export default function Creator({ slot }) {
  const { me, assignment, participants, progress, sendPostcard, toast } = useStore();
  const store = useMemo(() => safeStorage(`sinprompt.draft.${me.id}.${slot}`, {}), [me.id, slot]);
  const [draft, setDraft] = useState(() => {
    const saved = store.get();
    if (saved.step === 'sending' || saved.step === 'sent') saved.step = 'preview';
    return { step: 'mode', kind: 'design', designId: null, drawing: null, drawState: null, body: '', ...saved };
  });
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [readyMsg, setReadyMsg] = useState(null);

  const recipient =
    slot === 'destino'
      ? assignment
      : participants.find((p) => p.id === draft.recipientId && p.id !== me.id) ||
        (draft.freeRecipient?.name ? { id: null, name: draft.freeRecipient.name, role: draft.freeRecipient.role || '' } : null);

  useEffect(() => {
    if (!readyMsg) store.set(draft);
  }, [draft, store, readyMsg]);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const already = slot === 'destino' ? progress.destino : null;

  // Al cambiar de paso, volver arriba: si no, el paso nuevo arranca debajo de la barra.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [draft.step]);

  if (readyMsg) {
    return (
      <section className="screen creator wrap">
        <Ready slot={slot} recipient={recipient} msg={readyMsg} shared={readyMsg.visibility === 'public'} />
      </section>
    );
  }

  if (already) {
    return (
      <section className="screen center wrap">
        <p className="eyebrow">El destino decide</p>
        <h1 className="h1">Este saludo ya está listo.</h1>
        <p className="lead">Le escribiste a {already.recipient?.name}. Podés volver a descargarla cuando quieras.</p>
        <DownloadOptions msg={already} />
        <div className="row sent-next">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/recorrido')}>Ver mis saludos <Icon name="arrow" /></button>
        </div>
      </section>
    );
  }

  if (!recipient) {
    if (slot === 'nuevo') navigate('/elegir', { replace: true });
    return null;
  }

  // Se guarda al responder si se comparte; después se descarga en el formato que elija.
  const save = async (shared) => {
    setAsking(false);
    setSaving(true);
    try {
      const msg = await sendPostcard({
        slot: slot === 'destino' ? 'destino' : 'libre',
        recipientId: recipient.id,
        recipientName: recipient.id ? null : recipient.name,
        recipientRole: recipient.id ? null : recipient.role,
        kind: draft.kind,
        designId: draft.kind === 'design' ? draft.designId : null,
        drawing: draft.kind === 'drawing' ? draft.drawing : null,
        body: draft.body,
        visibility: shared ? 'public' : 'private',
        assisted: !!draft.assisted,
      });
      store.clear();
      setReadyMsg({ ...msg, sender: msg.sender || me, recipient: msg.recipient || recipient });
      if (shared) toast('Listo: después la vas a encontrar en Postales.', 'success');
    } catch (e) {
      toast(e.message || 'No se pudo guardar. Tu borrador sigue acá.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const step = draft.step;
  return (
    <section className="screen creator wrap" aria-label={`Crear postal para ${recipient.name}`}>
      <header className="creator-head">
        <div>
          <p className="eyebrow">{slot === 'destino' ? 'El destino decide' : 'Nuevo saludo'}</p>
          <h1 className="h2">
            Para <span className="accent">{recipient.name}</span>
          </h1>
          {recipient.role && <p className="muted">{recipient.role}</p>}
        </div>
      </header>
      <div className="creator-body">
      <aside className="creator-steps">
        <Stepper step={step} />
      </aside>
      <div className="creator-content">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          {step === 'mode' && (
            <>
              <h2 className="step-q">¿Cómo querés armar tu postal?</h2>
              <ModePick recipient={recipient} onPick={(s) => set({ step: s, kind: s === 'draw' ? 'drawing' : 'design' })} />
            </>
          )}
          {step === 'pick' && (
            <CardPick
              recipient={recipient}
              value={draft.designId}
              onChange={(id) => set({ designId: id })}
              onBack={() => set({ step: 'mode' })}
              onDone={(id) => set({ designId: id, kind: 'design', step: 'write' })}
            />
          )}
          {step === 'draw' && (
            <DrawEditor
              recipientName={recipient.name}
              initial={draft.drawState}
              onBack={() => set({ step: 'mode' })}
              onDone={({ drawing, ops, bg }) => set({ drawing, drawState: { ops, bg }, kind: 'drawing', step: 'write' })}
            />
          )}
          {step === 'write' && (
            <Write
              draft={draft}
              me={me}
              recipient={recipient}
              onChange={(body, flags) => set({ body, ...flags })}
              onBack={() => set({ step: draft.kind === 'drawing' ? 'draw' : 'pick' })}
              onDone={() => set({ step: 'preview' })}
            />
          )}
          {step === 'preview' && (
            <Preview draft={draft} me={me} recipient={recipient} onBack={() => set({ step: 'write' })} onDownload={() => !saving && setAsking(true)} />
          )}
        </motion.div>
      </AnimatePresence>
      </div>
      </div>
      <ShareDialog open={asking} recipient={recipient} onAnswer={save} onClose={() => setAsking(false)} />
    </section>
  );
}
