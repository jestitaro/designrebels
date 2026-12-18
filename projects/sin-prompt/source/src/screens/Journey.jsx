import { motion } from 'framer-motion';
import { useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { firstName } from '../config/participants.js';
import Icon from '../components/Icon.jsx';
import PostcardArt from '../components/PostcardArt.jsx';
import Postcard from '../components/Postcard.jsx';
import Dialog from '../components/Dialog.jsx';
import { DownloadOptions } from './Creator.jsx';

/** Mis saludos: todas las postales que hice y una para empezar otra. */
export default function Journey() {
  const { me, assignment, progress, messages, setVisibility, deletePostcard, toast } = useStore();
  const [view, setView] = useState(null);
  const [flip, setFlip] = useState(false);
  const [busy, setBusy] = useState(null);
  const [askDelete, setAskDelete] = useState(false);
  const open = (m) => { setFlip(false); setAskDelete(false); setView(m); };
  const close = () => { if (!busy) setView(null); };

  const toggleShare = async () => {
    const toPublic = view.visibility !== 'public';
    setBusy('share');
    try {
      const m = await setVisibility(view.id, toPublic);
      setView(m);
      toast(toPublic ? 'Listo, ahora se ve en Postales.' : 'Listo, ya no se ve en Postales.', 'success');
    } catch (e) {
      toast(e.message || 'No pudimos cambiarla. Probá de nuevo.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await deletePostcard(view.id);
      setView(null);
      toast('Postal eliminada.', 'success');
    } catch (e) {
      toast(e.message || 'No pudimos eliminarla. Probá de nuevo.', 'error');
    } finally {
      setBusy(null);
      setAskDelete(false);
    }
  };
  const sent = [...messages.sent].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <section className="screen journey wrap" aria-labelledby="journey-h">
      <header className="journey-head">
        <p className="eyebrow">Mis saludos</p>
        <h1 id="journey-h" className="h1">
          {sent.length === 0 ? `Todavía no hiciste ninguna, ${firstName(me.name)}.` : sent.length === 1 ? 'Tu primera postal.' : `${sent.length} postales hechas a mano.`}
        </h1>
        <p className="lead">Hacé todas las que quieras. Cada una se descarga para mandarla por WhatsApp, Slack o mail.</p>
      </header>

      {!progress.destino && assignment && (
        <a href="#/destino" className="destiny-card" onClick={(e) => { e.preventDefault(); navigate('/destino'); }}>
          <span className="mono-label">El destino decide</span>
          <strong>Te tocó escribirle a alguien del equipo.</strong>
          <span className="destiny-cta">Descubrir a quién <Icon name="arrow" size={18} /></span>
        </a>
      )}

      <ul className="cards-grid">
        <li>
          <button type="button" className="new-card" onClick={() => navigate('/elegir')}>
            <span className="new-plus" aria-hidden="true">+</span>
            <strong>Nuevo saludo</strong>
            <span>A alguien del equipo o a quien quieras.</span>
          </button>
        </li>
        {sent.map((m, i) => (
          <motion.li key={m.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
            <button type="button" className="sent-card" onClick={() => open(m)}>
              <PostcardArt designId={m.designId} drawing={m.drawing} />
              <span className="sent-meta">
                <strong>Para {m.recipient?.name}</strong>
                <span>
                  {m.slot === 'destino' ? 'El destino · ' : ''}
                  {m.visibility === 'public' ? 'Compartida en Postales' : 'Solo para ustedes'}
                </span>
              </span>
            </button>
          </motion.li>
        ))}
      </ul>

      <Dialog open={!!view} onClose={close} labelledBy="sent-view" wide className="viewer viewer-mine">
        {view && (
          <>
            <h2 id="sent-view" className="sr-only">Postal para {view.recipient?.name}</h2>
            <Postcard designId={view.designId} drawing={view.drawing} body={view.body} senderName={me.name} recipientName={view.recipient?.name} recipientRole={view.recipient?.role} flipped={flip} onFlip={() => setFlip((f) => !f)} />
            <DownloadOptions msg={{ ...view, sender: view.sender || me }} compact />
            <div className="manage" aria-live="polite">
              {askDelete ? (
                <div className="manage-confirm" role="group" aria-label="Confirmar eliminación">
                  <p><strong>¿Eliminar esta postal?</strong> {view.visibility === 'public' ? 'También desaparece de Postales. ' : ''}No se puede deshacer.</p>
                  <div className="manage-row">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAskDelete(false)} disabled={!!busy} autoFocus>Cancelar</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={remove} disabled={!!busy}>{busy === 'delete' ? 'Eliminando…' : 'Sí, eliminar'}</button>
                  </div>
                </div>
              ) : (
                <>
                  <span className="manage-status">
                    <Icon name={view.visibility === 'public' ? 'globe' : 'lock'} size={16} />
                    {view.visibility === 'public' ? 'Compartida en Postales' : 'Solo para ustedes'}
                  </span>
                  <div className="manage-row">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={toggleShare} disabled={!!busy}>
                      {busy === 'share' ? 'Guardando…' : view.visibility === 'public' ? 'Dejar de compartir' : 'Compartir en Postales'}
                    </button>
                    <button type="button" className="btn btn-text-danger btn-sm" onClick={() => setAskDelete(true)} disabled={!!busy}>
                      <Icon name="trash" size={16} /> Eliminar
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setFlip((f) => !f)}><Icon name="flip" /> Dar vuelta</button>
              <button type="button" className="btn btn-primary" onClick={close} data-autofocus>Cerrar</button>
            </div>
          </>
        )}
      </Dialog>
    </section>
  );
}
