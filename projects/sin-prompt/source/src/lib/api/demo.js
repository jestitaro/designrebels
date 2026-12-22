// ─────────────────────────────────────────────────────────────────────────────
// ADAPTADOR
// Lo personal (sesión, borradores) vive en el navegador. Las postales privadas
// también se guardan en el servidor (solo las ve su autor) para verlas desde
// cualquier dispositivo.
// Lo compartido (Postales públicas y ranking) va a Supabase si está
// configurado (config/backend.js); el servidor valida el código personal y
// mide el tiempo del juego (ver supabase/schema.sql).
import { PARTICIPANTS, DEMO_ASSIGNMENT_SEED, ADMIN_ID } from '../../config/participants.js';
import { buildAssignments } from '../assign.js';
import { POSTCARDS } from '../../config/postcards.js';
import { HAS_REMOTE, rpc } from './remote.js';

const KEY = 'sinprompt.local.v4';
const MIN_BODY = 12;
const MAX_BODY = 600;

const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* almacenamiento bloqueado: seguimos en memoria */
  }
  return { meId: null, token: null, messages: [], runs: {}, scores: {}, read: {} };
}
let db = load();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* sin persistencia, pero la sesión sigue funcionando */
  }
}

// El sorteo original queda fijo. Los que se suman tarde entran a la rueda en
// el eslabón de un dador: dador → nuevo → a quien le tocaba al dador. Así solo
// cambia el destino de ese dador y nadie queda sin saludo.
const assignments = buildAssignments(PARTICIPANTS.filter((p) => !p.late).map((p) => p.id), DEMO_ASSIGNMENT_SEED);
for (const p of PARTICIPANTS.filter((x) => x.late)) {
  assignments[p.id] = assignments[p.after];
  assignments[p.after] = p.id;
}
const byId = (id) => PARTICIPANTS.find((p) => p.id === id);

// ── Helpers de forma ────────────────────────────────────────────────────────
const publicShape = (m) => ({
  ...m,
  sender: byId(m.senderId),
  // destinatario del equipo, o uno libre (p. ej. un cliente)
  recipient: byId(m.recipientId) || { id: null, name: m.recipientName, role: m.recipientRole || '' },
});

const remoteShape = (r) => ({
  id: r.id,
  slot: r.slot,
  senderId: r.sender_id,
  recipientId: r.recipient_id,
  sender: byId(r.sender_id),
  recipient: byId(r.recipient_id) || { id: null, name: r.recipient_name, role: r.recipient_role || '' },
  kind: r.kind,
  designId: r.design_id,
  drawing: r.drawing,
  body: r.body,
  visibility: 'public',
  createdAt: r.created_at,
});

/** Llama al servidor con el código de la sesión; traduce errores a ApiError. */
async function remote(fn, args = {}, withCode = true) {
  if (withCode && !db.token) throw new ApiError('Tu sesión venció. Volvé a entrar.', 'auth');
  try {
    return await rpc(fn, withCode ? { p_token: db.token, ...args } : args);
  } catch (e) {
    if (/sesión venció/.test(e.message)) {
      db.meId = null;
      db.token = null;
      save();
    }
    throw new ApiError(e.message, e.code === 'PGRST202' ? 'missing' : 'error');
  }
}

/** Avisa al servidor si ya hizo (o borró) su saludo del destino: solo eso, sin contenido. */
async function syncDestino() {
  if (!HAS_REMOTE || !db.meId || !db.token) return;
  const done = db.messages.some((m) => m.senderId === db.meId && m.slot === 'destino');
  if (db.destinoSynced?.[db.meId] === done) return;
  try {
    await remote('set_destino_done', { p_done: done });
    db.destinoSynced = { ...db.destinoSynced, [db.meId]: done };
    save();
  } catch {
    /* es solo para el seguimiento: no frena a nadie */
  }
}

const privateArgs = (m) => ({
  p_slot: m.slot,
  p_recipient_id: m.recipientId || null,
  p_recipient_name: m.recipientId ? null : m.recipientName,
  p_recipient_role: m.recipientId ? null : m.recipientRole || '',
  p_kind: m.kind,
  p_design_id: m.kind === 'design' ? m.designId : null,
  p_drawing: m.kind === 'drawing' ? m.drawing : null,
  p_body: m.body,
});

const fromRow = (r, visibility) => ({
  id: r.id,
  remoteId: r.id,
  slot: r.slot,
  senderId: db.meId,
  recipientId: r.recipient_id || null,
  recipientName: r.recipient_id ? null : r.recipient_name,
  recipientRole: r.recipient_id ? null : r.recipient_role || '',
  kind: r.kind,
  designId: r.design_id,
  drawing: r.drawing,
  body: r.body,
  visibility,
  createdAt: r.created_at,
});

/**
 * Sincroniza Mis saludos con el servidor: trae las compartidas (Postales) y las
 * privadas de quien entró, sube las privadas que solo estaban en este
 * navegador y saca las privadas que se borraron desde otro dispositivo.
 */
async function pullMine() {
  if (!HAS_REMOTE || !db.meId || !db.token) return;
  const me = db.meId;
  let changed = false;
  const hasDestino = () => db.messages.some((m) => m.senderId === me && m.slot === 'destino');
  const known = () => new Set(db.messages.flatMap((m) => [m.id, m.remoteId]).filter(Boolean));

  try {
    const rows = await remote('gallery', { p_limit: 300 }, false);
    const k = known();
    rows
      .filter((r) => r.sender_id === me && !k.has(r.id))
      .forEach((r) => {
        if (r.slot === 'destino' && hasDestino()) return; // uno solo por persona
        db.messages.push(fromRow(r, 'public'));
        changed = true;
      });
  } catch {
    /* sin red: se queda con lo local */
  }

  try {
    // Privadas hechas en este navegador antes de que se guardaran en el servidor.
    for (const m of db.messages.filter((x) => x.senderId === me && x.visibility !== 'public' && !x.remoteId)) {
      m.remoteId = await remote('save_private_postcard', { ...privateArgs(m), p_created_at: m.createdAt });
      changed = true;
    }
    const rows = await remote('my_private_postcards');
    const ids = new Set(rows.map((r) => r.id));
    // Borradas desde otro dispositivo.
    const before = db.messages.length;
    db.messages = db.messages.filter((m) => !(m.senderId === me && m.visibility !== 'public' && m.remoteId && !ids.has(m.remoteId)));
    if (db.messages.length !== before) changed = true;
    const k = known();
    rows
      .filter((r) => !k.has(r.id))
      .forEach((r) => {
        if (r.slot === 'destino' && hasDestino()) return;
        db.messages.push(fromRow(r, 'private'));
        changed = true;
      });
  } catch {
    /* servidor sin las privadas todavía o sin red: quedan locales */
  }

  if (changed) save();
}

function requireMe() {
  if (!db.meId) throw new ApiError('Primero decinos quién sos.', 'auth');
  return db.meId;
}

export class ApiError extends Error {
  constructor(message, code = 'error') {
    super(message);
    this.code = code;
  }
}

// ── API ─────────────────────────────────────────────────────────────────────
export const demoApi = {
  mode: 'demo',

  async listParticipants() {
    await delay(80);
    return PARTICIPANTS;
  },

  async getSession() {
    syncDestino();
    return db.meId ? { participant: byId(db.meId) } : null;
  },

  /** ¿Esta persona ya creó su contraseña? (para mostrar "creá" o "ingresá"). */
  async hasPassword(pid) {
    if (!HAS_REMOTE) return false;
    return !!(await remote('has_password', { p_pid: pid }, false));
  },

  /** Nombre + contraseña. La primera vez la crea; después la verifica (en el servidor). */
  async signIn(pid, password) {
    if (!byId(pid)) throw new ApiError('Elegí tu nombre de la lista.');
    if (HAS_REMOTE) {
      const [r] = await remote('login', { p_pid: pid, p_pass: password }, false);
      if (!r?.token) throw new ApiError(r?.error || 'No pudimos entrar. Probá de nuevo.');
      db.token = r.token;
    }
    db.meId = pid;
    save();
    syncDestino();
    return { participant: byId(pid) };
  },

  async signOut() {
    db.meId = null;
    db.token = null;
    save();
  },

  async getMyAssignment() {
    const me = requireMe();
    await delay(300);
    return byId(assignments[me]);
  },

  async getMyMessages() {
    const me = requireMe();
    await pullMine();
    return {
      sent: db.messages.filter((m) => m.senderId === me).map(publicShape),
      received: db.messages
        .filter((m) => m.recipientId === me)
        .map((m) => ({ ...publicShape(m), read: !!db.read[m.id] })),
    };
  },

  async markRead(messageId) {
    db.read[messageId] = true;
    save();
  },

  async sendPostcard({ slot, recipientId, recipientName, recipientRole, kind, designId, drawing, body, visibility, assisted = false }) {
    const me = requireMe();
    await delay(400);
    const text = (body || '').trim();
    if (!['destino', 'libre'].includes(slot)) throw new ApiError('Tipo de saludo inválido.');
    if (recipientId) {
      if (recipientId === me) throw new ApiError('No podés mandarte una postal a vos.');
      if (!byId(recipientId)) throw new ApiError('Esa persona no está en el listado.');
    } else {
      if (slot === 'destino') throw new ApiError('El saludo del destino va para alguien del equipo.');
      const n = (recipientName || '').trim();
      if (n.length < 2 || n.length > 60) throw new ApiError('Escribí el nombre de a quién va la postal.');
    }
    if (slot === 'destino' && assignments[me] !== recipientId)
      throw new ApiError('El destino ya eligió por vos. Este saludo va para otra persona.');
    if (slot === 'destino' && db.messages.some((m) => m.senderId === me && m.slot === 'destino'))
      throw new ApiError('El saludo del destino ya está listo.', 'duplicate');
    if (text.length < MIN_BODY) throw new ApiError(`Escribí al menos ${MIN_BODY} caracteres.`);
    if (text.length > MAX_BODY) throw new ApiError(`Máximo ${MAX_BODY} caracteres.`);
    if (kind === 'drawing' && !drawing) throw new ApiError('Falta el dibujo.');
    if (kind === 'design' && !POSTCARDS.some((c) => c.id === designId)) throw new ApiError('Elegí una postal.');
    const isPublic = visibility === 'public';
    let remoteId = null;
    if (isPublic && HAS_REMOTE) {
      remoteId = await remote('publish_postcard', {
        p_slot: slot,
        p_recipient_id: recipientId || null,
        p_recipient_name: recipientId ? null : recipientName.trim(),
        p_recipient_role: recipientId ? null : (recipientRole || '').trim(),
        p_kind: kind,
        p_design_id: kind === 'design' ? designId : null,
        p_drawing: kind === 'drawing' ? drawing : null,
        p_body: text,
      });
    }
    if (!isPublic && HAS_REMOTE) {
      try {
        remoteId = await remote('save_private_postcard', privateArgs({ slot, recipientId, recipientName, recipientRole, kind, designId, drawing, body: text }));
      } catch {
        /* queda local; se sube la próxima vez que abra Mis saludos */
      }
    }
    const msg = {
      id: remoteId || uid(),
      remoteId,
      slot,
      senderId: me,
      recipientId: recipientId || null,
      recipientName: recipientId ? null : recipientName.trim(),
      recipientRole: recipientId ? null : (recipientRole || '').trim(),
      kind,
      designId: kind === 'design' ? designId : null,
      drawing: kind === 'drawing' ? drawing : null,
      body: text,
      visibility: isPublic ? 'public' : 'private',
      createdAt: new Date().toISOString(),
    };
    db.messages.push(msg);
    if (assisted) {
      const mark = { slot, recipientId: msg.recipientId, recipientName: msg.recipientName, at: msg.createdAt };
      if (HAS_REMOTE) {
        await remote('mark_assisted', { p_slot: slot, p_recipient_id: mark.recipientId, p_recipient_name: mark.recipientName }).catch(() => {
          /* es solo un guiño: si falla, la postal igual se guarda */
        });
      } else {
        db.assisted = [...(db.assisted || []), { senderId: me, ...mark }];
      }
    }
    save();
    if (slot === 'destino') await syncDestino();
    return publicShape(msg);
  },

  /** Compartir en Postales o volver a dejarla privada. Solo las propias. */
  async setVisibility(id, isPublic) {
    const me = requireMe();
    const m = db.messages.find((x) => x.id === id && x.senderId === me);
    if (!m) throw new ApiError('Esa postal no es tuya.');
    const was = m.visibility === 'public';
    if (was === isPublic) return publicShape(m);
    if (HAS_REMOTE) {
      const prevId = m.remoteId;
      if (isPublic) {
        m.remoteId = await remote('publish_postcard', privateArgs(m));
        if (prevId) await remote('delete_private_postcard', { p_id: prevId }).catch(() => {});
      } else {
        await remote('unpublish_postcard', { p_id: prevId || m.id });
        m.remoteId = await remote('save_private_postcard', { ...privateArgs(m), p_created_at: m.createdAt }).catch(() => null);
      }
    }
    m.visibility = isPublic ? 'public' : 'private';
    save();
    return publicShape(m);
  },

  /** Borra una postal propia (y la saca de Postales si estaba compartida). */
  async deletePostcard(id) {
    const me = requireMe();
    const m = db.messages.find((x) => x.id === id && x.senderId === me);
    if (!m) throw new ApiError('Esa postal no es tuya.');
    if (HAS_REMOTE && m.visibility === 'public') await remote('unpublish_postcard', { p_id: m.remoteId || m.id });
    else if (HAS_REMOTE && m.remoteId) await remote('delete_private_postcard', { p_id: m.remoteId });
    db.messages = db.messages.filter((x) => x !== m);
    delete db.read[id];
    save();
    if (m.slot === 'destino') await syncDestino();
  },

  /** Solo Jésica: a quién le toca cada uno y quién ya hizo su saludo del destino. */
  async getDestinoStatus() {
    const me = requireMe();
    if (me !== ADMIN_ID) throw new ApiError('Esto lo ve solo Jésica.');
    let done = new Map();
    if (HAS_REMOTE) {
      const rows = await remote('destino_status');
      done = new Map(rows.map((r) => [r.participant_id, r.done_at]));
    } else {
      db.messages.filter((m) => m.slot === 'destino').forEach((m) => done.set(m.senderId, m.createdAt));
    }
    return PARTICIPANTS.map((p) => ({
      giver: p,
      receiver: byId(assignments[p.id]),
      done: done.has(p.id),
      at: done.get(p.id) || null,
    }));
  },

  /**
   * Solo Jésica: saludos cuyo texto apareció de golpe (extensión, script o dictado).
   * Es una sospecha, no una prueba. Devuelve null si falta correr el script 4.
   */
  async getAssistedMarks() {
    const me = requireMe();
    if (me !== ADMIN_ID) throw new ApiError('Esto lo ve solo Jésica.');
    let rows;
    if (HAS_REMOTE) {
      try {
        rows = (await remote('assisted_marks')).map((r) => ({
          senderId: r.participant_id,
          recipientId: r.recipient_id,
          recipientName: r.recipient_name,
          slot: r.slot,
          at: r.marked_at,
        }));
      } catch (e) {
        if (e.code === 'missing') return null;
        throw e;
      }
    } else rows = db.assisted || [];
    return rows
      .map((r) => ({
        giver: byId(r.senderId) || { id: r.senderId, name: r.senderId },
        receiver: byId(r.recipientId) || { id: null, name: r.recipientName || 'Alguien de afuera' },
        slot: r.slot,
        at: r.at,
      }))
      .sort((a, b) => b.at.localeCompare(a.at));
  },

  async getTree() {
    await delay(150);
    const total = PARTICIPANTS.length * 2;
    const pieces = [...db.messages]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((m, i) => ({
        id: m.id,
        order: i,
        visibility: m.visibility,
        // Las privadas no revelan quién le escribió a quién.
        from: m.visibility === 'public' ? byId(m.senderId)?.name : null,
        to: m.visibility === 'public' ? byId(m.recipientId)?.name : null,
        mine: m.senderId === db.meId,
      }));
    return { total, placed: pieces.length, pieces };
  },

  async getGallery() {
    if (HAS_REMOTE) return (await remote('gallery', { p_limit: 300 }, false)).map(remoteShape);
    await delay(150);
    return db.messages
      .filter((m) => m.visibility === 'public')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(publicShape);
  },

  async startGame() {
    const me = requireMe();
    if (HAS_REMOTE) return { runId: await remote('start_game') };
    const runId = uid();
    db.runs = { [runId]: { pid: me, startedAt: Date.now() } };
    save();
    return { runId };
  },

  async finishGame(runId) {
    const me = requireMe();
    let ms, best, improved;
    if (HAS_REMOTE) {
      const [r] = await remote('finish_game', { p_run: runId });
      ({ ms, best, improved } = r);
    } else {
      const run = db.runs?.[runId];
      if (!run || run.pid !== me) throw new ApiError('Esta partida no es válida. Probá de nuevo.');
      ms = Date.now() - run.startedAt;
      delete db.runs[runId];
      if (ms < 8000) throw new ApiError('Eso fue demasiado rápido para ser humano.');
      const prev = db.scores[me];
      improved = !prev || ms < prev.ms;
      if (improved) db.scores[me] = { ms, at: new Date().toISOString() };
      best = db.scores[me].ms;
      save();
    }
    const board = await this.getLeaderboard();
    const rank = board.findIndex((r) => r.participant.id === me) + 1;
    return { ms, best, improved, rank, total: board.length };
  },

  async getLeaderboard() {
    if (HAS_REMOTE) {
      const rows = await remote('leaderboard', {}, false);
      return rows.map((r) => ({ participant: byId(r.participant_id), ms: r.best_ms })).filter((r) => r.participant);
    }
    await delay(100);
    return Object.entries(db.scores)
      .map(([pid, s]) => ({ participant: byId(pid), ms: s.ms }))
      .filter((r) => r.participant)
      .sort((a, b) => a.ms - b.ms);
  },

  /** Solo demo: borra todo lo guardado en este navegador. */
  async resetDemo() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nada */
    }
    db = load();
  },
};
