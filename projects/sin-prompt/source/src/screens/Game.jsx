import { motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store.jsx';
import { seededShuffle, mulberry32, hashString } from '../lib/assign.js';
import { formatTime } from '../lib/format.js';
import { initials, firstName } from '../config/participants.js';
import Icon from '../components/Icon.jsx';
import Dialog from '../components/Dialog.jsx';

// ── Rompecabezas del arbolito (mismo corte para todos) ──────────────────────
const N = 4; // 4 × 4 = 16 piezas
const CELL = 2; // unidades por celda
const BOARD = N * CELL;
const TAB = 0.26; // alto de la "orejita" en fracción de celda
const SEED = 'rompecabezas-arbolito-2026';

// Ilustración (SVG) en la que se corta el rompecabezas.
function illustration() {
  const tri = [];
  const rows = 7;
  const cols = ['#3C9FF1', '#3F75EA', '#463DE1', '#5932E0', '#7025E0', '#8B4BF0', '#A172FF'];
  for (let r = 0; r < rows; r++) {
    const y = 70 + r * 36;
    const n = r + 1;
    const w = 40;
    const x0 = 200 - (n * w) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * w;
      const c = (r + i) % 5 === 3 ? '#FFFFFF' : cols[(r + i) % cols.length];
      tri.push(`<path d="M${x + 2} ${y + 34} L${x + w / 2} ${y + 2} L${x + w - 2} ${y + 34}Z" fill="${c}"/>`);
      if (i < n - 1) tri.push(`<path d="M${x + w / 2 + 2} ${y + 2} L${x + w - 2 + w / 2} ${y + 2} L${x + w} ${y + 32}Z" fill="${cols[(r + i + 3) % cols.length]}" opacity=".85"/>`);
    }
  }
  const dots = [];
  let s = 5;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 40; i++) dots.push(`<circle cx="${(rnd() * 400).toFixed(1)}" cy="${(rnd() * 330).toFixed(1)}" r="${(1 + rnd() * 2.4).toFixed(1)}" fill="#fff" opacity="${(0.25 + rnd() * 0.5).toFixed(2)}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B1170"/><stop offset="1" stop-color="#130D5D"/></linearGradient>
<radialGradient id="gl" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#7025E0" stop-opacity=".55"/><stop offset="1" stop-color="#7025E0" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="400" fill="url(#bg)"/><rect width="400" height="400" fill="url(#gl)"/>
${dots.join('')}
<rect x="0" y="348" width="400" height="52" fill="#C8102E"/>
<rect x="0" y="348" width="400" height="6" fill="#FFFFFF" opacity=".25"/>
${tri.join('')}
<rect x="184" y="322" width="32" height="28" fill="#0B0838"/>
<rect x="56" y="300" width="58" height="50" rx="4" fill="#3C9FF1"/><rect x="80" y="300" width="10" height="50" fill="#FFFFFF"/><rect x="56" y="318" width="58" height="10" fill="#FFFFFF"/>
<rect x="290" y="312" width="64" height="38" rx="4" fill="#A172FF"/><rect x="316" y="312" width="10" height="38" fill="#C8102E"/>
<path d="M200 22 l9 20 l22 2 l-17 14 l6 22 l-20 -12 l-20 12 l6 -22 l-17 -14 l22 -2z" fill="#FFFFFF"/>
<text x="20" y="384" font-family="Poppins,Arial,sans-serif" font-weight="700" font-size="22" fill="#FFFFFF">Felices fiestas</text>
<text x="380" y="384" text-anchor="end" font-family="monospace" font-size="13" fill="#FFFFFF" opacity=".8">QS · 2026</text>
</svg>`;
}
const IMG = `url("data:image/svg+xml;utf8,${encodeURIComponent(illustration())}")`;

// Orejitas fijas: +1 sale, -1 entra.
const rand0 = mulberry32(hashString(SEED));
const H_EDGES = Array.from({ length: N - 1 }, () => Array.from({ length: N }, () => (rand0() > 0.5 ? 1 : -1)));
const V_EDGES = Array.from({ length: N }, () => Array.from({ length: N - 1 }, () => (rand0() > 0.5 ? 1 : -1)));
const PIECES = [];
for (let r = 0; r < N; r++)
  for (let c = 0; c < N; c++)
    PIECES.push({
      id: `p${r}${c}`,
      r,
      c,
      top: r === 0 ? 0 : -H_EDGES[r - 1][c],
      bottom: r === N - 1 ? 0 : H_EDGES[r][c],
      left: c === 0 ? 0 : -V_EDGES[r][c - 1],
      right: c === N - 1 ? 0 : V_EDGES[r][c],
    });

/** Contorno de una pieza en px (caja con margen m para las orejitas). */
function piecePath(p, s) {
  const m = s * TAB;
  const h = s * TAB * 0.95;
  const pts = [];
  const edge = (ax, ay, bx, by, nx, ny, sign) => {
    if (!sign) return pts.push(`L${bx} ${by}`);
    const P = (t, n) => `${(ax + (bx - ax) * t + nx * n * sign).toFixed(1)} ${(ay + (by - ay) * t + ny * n * sign).toFixed(1)}`;
    pts.push(`L${P(0.36, 0)}`);
    pts.push(`C${P(0.4, h * 0.35)} ${P(0.3, h)} ${P(0.5, h)}`);
    pts.push(`C${P(0.7, h)} ${P(0.6, h * 0.35)} ${P(0.64, 0)}`);
    pts.push(`L${bx} ${by}`);
  };
  const x0 = m, y0 = m, x1 = m + s, y1 = m + s;
  pts.push(`M${x0} ${y0}`);
  edge(x0, y0, x1, y0, 0, -1, p.top);
  edge(x1, y0, x1, y1, 1, 0, p.right);
  edge(x1, y1, x0, y1, 0, 1, p.bottom);
  edge(x0, y1, x0, y0, -1, 0, p.left);
  pts.push('Z');
  return pts.join(' ');
}

/** Bandeja: piezas desordenadas, misma disposición para todos. */
function trayLayout(vertical) {
  const order = seededShuffle(PIECES, SEED);
  const rot = mulberry32(hashString(SEED + 'r'));
  const cols = 4;
  const step = vertical ? 2.2 : 2.45;
  const x0 = vertical ? 0.35 : BOARD + 1.4;
  const y0 = vertical ? BOARD + 1.2 : 0.55;
  const pos = {};
  order.forEach((p, i) => {
    pos[p.id] = { x: x0 + (i % cols) * step, y: y0 + Math.floor(i / cols) * step, r: (rot() - 0.5) * 12 };
  });
  return {
    pos,
    stageW: vertical ? BOARD + 0.7 : BOARD + 1.4 + cols * 2.45 + 0.3,
    stageH: vertical ? BOARD + 1.2 + 4 * 2.2 + 0.3 : Math.max(BOARD + 1, 0.55 + 4 * 2.45 + 0.3),
  };
}

export default function Game() {
  const { api, me, toast } = useStore();
  const reduce = useReducedMotion();
  const wrapRef = useRef(null);
  const rankRef = useRef(null);
  const [scale, setScale] = useState(40);
  const [vertical, setVertical] = useState(false);
  const layout = useMemo(() => trayLayout(vertical), [vertical]);

  const [state, setState] = useState('idle');
  const [pos, setPos] = useState({});
  const [placed, setPlaced] = useState({});
  const [drag, setDrag] = useState(null);
  const [snapped, setSnapped] = useState(null);
  const [top, setTop] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [board, setBoard] = useState([]);
  const [announce, setAnnounce] = useState('');
  const [flashMe, setFlashMe] = useState(false);
  const run = useRef(null);
  const t0 = useRef(0);
  const raf = useRef(0);
  const z = useRef(10);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      const v = w < 620;
      setVertical(v);
      setScale(w / trayLayout(v).stageW);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const loadBoard = useCallback(() => api.getLeaderboard().then(setBoard), [api]);
  useEffect(() => {
    loadBoard();
  }, [loadBoard]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const tick = () => {
    setElapsed(performance.now() - t0.current);
    raf.current = requestAnimationFrame(tick);
  };

  const start = async () => {
    try {
      const { runId } = await api.startGame();
      run.current = runId;
      setPlaced({});
      setPos({});
      setResult(null);
      setShowResult(false);
      setState('playing');
      setAnnounce('¡Empezó! Arrastrá cada pieza a su lugar.');
      t0.current = performance.now();
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(tick);
      wrapRef.current?.closest('.game-board')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const finish = async () => {
    cancelAnimationFrame(raf.current);
    setState('done');
    try {
      const r = await api.finishGame(run.current);
      setResult(r);
      setElapsed(r.ms);
      loadBoard();
    } catch (e) {
      setResult({ error: e.message });
    }
    setShowResult(true);
  };

  const goToRanking = () => {
    setShowResult(false);
    setTimeout(() => {
      rankRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      setFlashMe(true);
      setTimeout(() => setFlashMe(false), 2200);
    }, 250);
  };

  const home = (p) => pos[p.id] || layout.pos[p.id];
  const target = (p) => ({ x: 0.5 + p.c * CELL, y: 0.5 + p.r * CELL });

  const place = (p) => {
    const next = { ...placed, [p.id]: true };
    setPlaced(next);
    setPos((s) => ({ ...s, [p.id]: target(p) }));
    setSnapped(p.id);
    setTimeout(() => setSnapped((x) => (x === p.id ? null : x)), 500);
    navigator.vibrate?.(12);
    const left = PIECES.length - Object.keys(next).length;
    setAnnounce(left ? `Encastró. Faltan ${left}.` : '¡Rompecabezas completo!');
    if (left === 0) setTimeout(finish, 500);
  };

  const toUnits = (e) => {
    const r = wrapRef.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  const onDown = (e, p) => {
    if (state !== 'playing' || placed[p.id]) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const u = toUnits(e);
    const h = home(p);
    z.current += 1;
    setTop((t) => ({ ...t, [p.id]: z.current }));
    setDrag({ id: p.id, x: h.x, y: h.y, dx: u.x - h.x, dy: u.y - h.y, moved: false });
  };
  const onMove = (e) => {
    if (!drag) return;
    const u = toUnits(e);
    setDrag((d) => ({ ...d, x: u.x - d.dx, y: u.y - d.dy, moved: true }));
  };
  const onUp = () => {
    if (!drag) return;
    const p = PIECES.find((x) => x.id === drag.id);
    const d = drag;
    setDrag(null);
    if (!d.moved) return;
    const t = target(p);
    if (Math.hypot(d.x - t.x, d.y - t.y) < 0.55) return place(p);
    // queda donde la soltaste (como un rompecabezas de verdad), dentro del área
    setPos((s) => ({
      ...s,
      [p.id]: {
        x: Math.min(Math.max(d.x, -0.3), layout.stageW - CELL + 0.3),
        y: Math.min(Math.max(d.y, -0.3), layout.stageH - CELL + 0.3),
        r: 0,
      },
    }));
  };
  const onKey = (e, p) => {
    if (state !== 'playing' || placed[p.id]) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      place(p);
    }
  };

  const count = Object.keys(placed).length;
  const myIdx = board.findIndex((r) => r.participant.id === me.id && !r.isSample);
  const myBest = myIdx >= 0 ? board[myIdx].ms : null;
  const cellPx = CELL * scale;
  const m = cellPx * TAB;

  return (
    <section className="screen game wrap" aria-labelledby="game-h">
      <header className="game-head">
        <p className="eyebrow">Minijuego</p>
        <h1 id="game-h" className="h1">Armá el arbolito.</h1>
        <p className="lead">Un rompecabezas de dieciséis piezas, el mismo para todo el equipo. Cada pieza encastra cuando la acercás a su lugar. Gana el que lo arma más rápido.</p>
      </header>

      <div className="game-grid">
        <div className="game-board">
          <div className={`game-bar is-${state}`}>
            <div className="hud">
              <span className="mono-label">Tiempo</span>
              <span className="hud-n">{formatTime(elapsed)}</span>
            </div>
            <div className="hud">
              <span className="mono-label">Piezas</span>
              <span className="hud-n">
                {count}
                <span className="muted">/{PIECES.length}</span>
              </span>
            </div>
            {state !== 'playing' && (
              <button type="button" className="btn btn-primary game-play" onClick={start}>
                <Icon name="play" size={18} /> {state === 'done' ? 'Jugar de nuevo' : 'Jugar'}
              </button>
            )}
          </div>
          {state === 'idle' && (
            <p className="game-hint muted small">
              {myBest != null ? `Tu mejor tiempo: ${formatTime(myBest)}. ` : ''}Con teclado: Tab hasta una pieza y Enter.
            </p>
          )}

          <div
            ref={wrapRef}
            className={`stage puzzle ${state} ${vertical ? 'is-vertical' : ''}`}
            style={{ height: layout.stageH * scale }}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <div
              className="puzzle-board"
              style={{ left: 0.5 * scale, top: 0.5 * scale, width: BOARD * scale, height: BOARD * scale, backgroundImage: IMG }}
              aria-hidden="true"
            />
            {PIECES.map((p) => {
              const isDrag = drag?.id === p.id;
              const at = isDrag ? { x: drag.x, y: drag.y, r: 0 } : home(p);
              const bx = -(p.c * cellPx) + m;
              const by = -(p.r * cellPx) + m;
              return (
                <motion.button
                  key={p.id}
                  type="button"
                  className={`jpiece ${placed[p.id] ? 'is-placed' : ''} ${isDrag ? 'is-drag' : ''} ${snapped === p.id ? 'is-snap' : ''}`}
                  style={{
                    width: cellPx + m * 2,
                    height: cellPx + m * 2,
                    zIndex: isDrag ? 999 : placed[p.id] ? 1 : top[p.id] || 10,
                    clipPath: `path('${piecePath(p, cellPx)}')`,
                    backgroundImage: IMG,
                    backgroundSize: `${BOARD * scale}px ${BOARD * scale}px`,
                    backgroundPosition: `${bx}px ${by}px`,
                  }}
                  initial={false}
                  animate={{ x: at.x * scale - m, y: at.y * scale - m, rotate: at.r || 0, scale: isDrag ? 1.05 : 1 }}
                  transition={isDrag ? { duration: 0 } : reduce ? { duration: 0.01 } : { type: 'spring', stiffness: 380, damping: 30 }}
                  onPointerDown={(e) => onDown(e, p)}
                  onKeyDown={(e) => onKey(e, p)}
                  disabled={state !== 'playing' || !!placed[p.id]}
                  aria-label={`Pieza fila ${p.r + 1}, columna ${p.c + 1}${placed[p.id] ? ', colocada' : ''}`}
                />
              );
            })}
          </div>
          <p className="sr-only" aria-live="assertive">{announce}</p>
        </div>

        <aside className="ranking" aria-labelledby="rank-h" ref={rankRef}>
          <h2 id="rank-h" className="h3">Ranking</h2>
          <p className="muted small">Mejor tiempo por persona.</p>
          {board.length === 0 ? (
            <p className="empty-inline">Nadie jugó todavía. El primer puesto está libre.</p>
          ) : (
            <ol className="rank-list">
              {board.map((r, i) => {
                const mine = r.participant.id === me.id && !r.isSample;
                return (
                  <li key={r.participant.id} className={`${mine ? 'is-me' : ''} ${mine && flashMe ? 'is-flash' : ''}`}>
                    <span className="rank-pos">{String(i + 1).padStart(2, '0')}</span>
                    <span className="avatar sm" aria-hidden="true">{initials(r.participant.name)}</span>
                    <span className="rank-name">
                      {mine ? 'Vos' : firstName(r.participant.name) + ' ' + (r.participant.name.split(' ')[1]?.[0] || '') + '.'}
                      {r.isSample && <span className="tag">Ejemplo</span>}
                    </span>
                    <span className="rank-time">{formatTime(r.ms)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>

      <Dialog open={showResult} onClose={() => setShowResult(false)} labelledBy="res-h" className="result">
        {result?.error ? (
          <>
            <h2 id="res-h" className="dialog-title">Esa no contó.</h2>
            <p className="dialog-body">{result.error}</p>
          </>
        ) : (
          result && (
            <>
              <p className="eyebrow">{result.improved ? 'Nuevo récord personal' : 'Rompecabezas completo'}</p>
              <h2 id="res-h" className="result-time">{formatTime(result.ms)}</h2>
              <p className="dialog-body">
                Quedaste <strong>{result.rank}° de {result.total}</strong>.{' '}
                {result.improved ? 'Ese es tu mejor tiempo.' : `Tu mejor tiempo sigue siendo ${formatTime(result.best)}.`}
              </p>
            </>
          )
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={goToRanking}>Ver ranking</button>
          <button type="button" className="btn btn-primary" data-autofocus onClick={start}>Volver a jugar</button>
        </div>
      </Dialog>
    </section>
  );
}
