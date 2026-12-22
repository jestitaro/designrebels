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
  const [marks, setMarks] = useState(undefined);
  const isAdmin = me?.id === ADMIN_ID;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await api.getDestinoStatus());
      setMarks(await api.getAssistedMarks().catch(() => undefined));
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

          <h2 className="control-sub">Posibles ayuditas 👀 <span>{marks?.length || 0}</span></h2>
          <p className="control-note">
            Saludos donde el texto apareció de golpe, sin que nadie tipee. Puede ser una IA o una extensión, pero también alguien que dictó: tomalo como sospecha.
          </p>
          {marks === null ? (
            <p className="control-empty">Todavía no está activado: falta correr el script 4 en Supabase.</p>
          ) : marks === undefined ? (
            <p className="control-empty">No pudimos cargar esta parte. Probá con Actualizar.</p>
          ) : marks.length === 0 ? (
            <p className="control-empty">Por ahora, todos escribieron con sus propios dedos.</p>
          ) : (
            <ul className="control-list">
              {marks.map((r, i) => (
                <li key={`${r.giver.id}-${r.at}-${i}`} className="control-row is-spotted">
                  <Pair giver={r.giver} receiver={r.receiver} />
                  <span className="control-badge is-spotted" title={fmt(r.at)}>
                    Posible · {r.slot === 'destino' ? 'destino' : 'libre'} · {fmt(r.at)}
                  </span>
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
