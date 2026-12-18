import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { ADMIN_ID } from '../config/participants.js';
import Icon from '../components/Icon.jsx';

const you = (p) => (p.id === ADMIN_ID ? ' (vos)' : '');

/** Quién escribe → a quién: siempre en ese orden, con etiqueta. */
function Pair({ giver, receiver }) {
  return (
    <span className="control-pair">
      <span className="control-person">
        <small>Escribe</small>
        <strong>{giver.name}{you(giver)}</strong>
      </span>
      <Icon name="arrow" size={18} className="control-arrow" />
      <span className="control-person">
        <small>Recibe</small>
        <strong>{receiver.name}{you(receiver)}</strong>
      </span>
    </span>
  );
}

const fmt = (iso) =>
  new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Seguimiento del destino: quién ya recibió su saludo y quién no (solo Jésica). */
export default function Control() {
  const { me, api } = useStore();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isAdmin = me?.id === ADMIN_ID;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.getDestinoStatus());
    } catch (e) {
      setError(e.message || 'No pudimos cargar el seguimiento.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <section className="screen wrap control" aria-labelledby="control-h">
        <p className="eyebrow">Seguimiento</p>
        <h1 id="control-h" className="h1">Esto lo ve solo Jésica.</h1>
      </section>
    );
  }

  const pending = (rows || []).filter((r) => !r.done).sort((a, b) => a.giver.name.localeCompare(b.giver.name));
  const done = (rows || []).filter((r) => r.done).sort((a, b) => b.at.localeCompare(a.at));
  const total = rows?.length || 0;

  return (
    <section className="screen wrap control" aria-labelledby="control-h">
      <header className="control-head">
        <p className="eyebrow">Seguimiento del destino</p>
        <h1 id="control-h" className="h1">
          {!rows ? 'Cargando…' : pending.length === 0 ? 'Todos recibieron su saludo.' : `${done.length} de ${total} ya recibieron su saludo.`}
        </h1>
        <p className="lead">
          Cuenta cuando la persona a la que le tocaba hizo su postal del destino. Si todavía no la hizo, quien la espera se queda sin saludo: ahí entrás vos.
        </p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
          <Icon name="rotateR" size={16} /> {loading ? 'Actualizando…' : 'Actualizar'}
        </button>
      </header>

      {error && <p className="field-error" role="alert">{error}</p>}

      {rows && (
        <>
          <h2 className="control-sub">Todavía sin saludo <span>{pending.length}</span></h2>
          {pending.length === 0 ? (
            <p className="control-empty">Nadie quedó afuera.</p>
          ) : (
            <ul className="control-list">
              {pending.map((r) => (
                <li key={r.giver.id} className="control-row is-pending">
                  <Pair giver={r.giver} receiver={r.receiver} />
                  <span className="control-badge">Pendiente</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="control-sub">Ya tienen saludo <span>{done.length}</span></h2>
          {done.length === 0 ? (
            <p className="control-empty">Todavía nadie hizo el suyo.</p>
          ) : (
            <ul className="control-list">
              {done.map((r) => (
                <li key={r.giver.id} className="control-row">
                  <Pair giver={r.giver} receiver={r.receiver} />
                  <span className="control-badge is-done" title={fmt(r.at)}><Icon name="check" size={14} /> {fmt(r.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
