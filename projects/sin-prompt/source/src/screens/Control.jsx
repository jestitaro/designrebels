import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { ADMIN_ID, firstName } from '../config/participants.js';
import Icon from '../components/Icon.jsx';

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

  const pending = (rows || []).filter((r) => !r.done).sort((a, b) => a.receiver.name.localeCompare(b.receiver.name));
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
                  <span className="control-who">
                    <strong>{r.receiver.name}</strong>
                    <span>Le escribe {r.giver.name}{r.giver.id === ADMIN_ID ? ' (vos)' : ''}</span>
                  </span>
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
                  <span className="control-who">
                    <strong>{r.receiver.name}</strong>
                    <span>De {firstName(r.giver.name)} · {fmt(r.at)}</span>
                  </span>
                  <span className="control-badge is-done"><Icon name="check" size={14} /> Hecho</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
