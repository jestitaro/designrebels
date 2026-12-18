import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { navigate } from '../lib/router.js';
import { firstName } from '../config/participants.js';
import { safeStorage } from '../lib/format.js';
import PersonPicker from '../components/PersonPicker.jsx';
import Icon from '../components/Icon.jsx';

/** Nuevo saludo: a alguien del equipo o a quien quieras (un cliente, por ejemplo). */
export default function Choose() {
  const { me, participants } = useStore();
  const draft = useMemo(() => safeStorage(`sinprompt.draft.${me?.id}.nuevo`, {}), [me?.id]);
  const saved = draft.get();
  const [mode, setMode] = useState(saved.freeRecipient ? 'libre' : 'equipo');
  const [sel, setSel] = useState(saved.recipientId || null);
  const [name, setName] = useState(saved.freeRecipient?.name || '');
  const [role, setRole] = useState(saved.freeRecipient?.role || '');
  const selected = participants.find((p) => p.id === sel);
  const ready = mode === 'equipo' ? !!selected : name.trim().length >= 2;
  const label = mode === 'equipo' ? (selected ? firstName(selected.name) : null) : name.trim() || null;

  const go = () => {
    // un borrador nuevo por cada saludo
    draft.set(mode === 'equipo' ? { recipientId: sel } : { freeRecipient: { name: name.trim(), role: role.trim() } });
    navigate('/crear/nuevo');
  };

  return (
    <section className="screen choose wrap" aria-labelledby="choose-h">
      <div className="choose-copy">
        <p className="eyebrow">Nuevo saludo</p>
        <h1 id="choose-h" className="h1">¿Para quién es?</h1>
        <p className="lead">Alguien del equipo o cualquier persona: un cliente, un proveedor, tu vieja. Podés hacer todas las que quieras.</p>
        <div className="seg" role="radiogroup" aria-label="Destinatario">
          <button type="button" role="radio" aria-checked={mode === 'equipo'} onClick={() => setMode('equipo')}>Alguien del equipo</button>
          <button type="button" role="radio" aria-checked={mode === 'libre'} onClick={() => setMode('libre')}>Otra persona</button>
        </div>
        <button type="button" className={`btn btn-primary btn-lg choose-go ${ready ? "is-ready" : ""}`} disabled={!ready} onClick={go}>
          {label ? `Crear saludo para ${label}` : mode === 'equipo' ? 'Elegí a alguien' : 'Escribí el nombre'}
          <Icon name="arrow" />
        </button>
      </div>
      <div className="choose-list">
        {mode === 'equipo' ? (
          <PersonPicker people={participants} exclude={[me.id]} value={sel} onChange={setSel} />
        ) : (
          <form
            className="free-to"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready) go();
            }}
          >
            <label className="field">
              <span>Nombre de quien la recibe</span>
              <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Laura Gómez" autoFocus />
            </label>
            <label className="field">
              <span>Empresa o rol <em className="muted">(opcional)</em></span>
              <input value={role} maxLength={60} onChange={(e) => setRole(e.target.value)} placeholder="Ej.: Gerenta de Trade · Cliente" />
            </label>
            <p className="muted small">Aparece en el dorso de la postal, debajo del nombre.</p>
          </form>
        )}
      </div>
    </section>
  );
}
