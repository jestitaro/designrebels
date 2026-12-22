// ─────────────────────────────────────────────────────────────────────────────
// Descargas de la postal (sin servidor):
//  · HTML autónomo: un solo archivo para mandar por WhatsApp, Slack o mail.
//    Se da vuelta al tocarlo con CSS puro (funciona aunque el visor no corra JS).
//  · PDF: fondo rojo, frente y dorso inclinados tipo Polaroid y saludo de fiestas.
// ─────────────────────────────────────────────────────────────────────────────
import { drawBack, frontImage, loadImage, roundRect } from './exportPng.jsx';
import { getEmbeddedFontCss, loadFonts } from './fonts.js';
import { shortName } from '../config/participants.js';

const CW = 1200; // lado de la postal en px (3:2)
const CH = 800;
export const RED = '#C8102E';
export const GREETING = 'Felices fiestas';
export const GREETING_SUB = 'Y que el 2027 lo escribamos juntos.';

const slug = (s = '') =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const esc = (s = '') => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function frontCanvas(msg) {
  await loadFonts();
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CH;
  const ctx = c.getContext('2d');
  const img = msg.drawing ? await loadImage(msg.drawing) : await frontImage(msg.designId);
  ctx.drawImage(img, 0, 0, CW, CH);
  return c;
}

async function backCanvas(msg) {
  await loadFonts();
  await document.fonts.ready;
  const c = document.createElement('canvas');
  c.width = CW;
  c.height = CH;
  drawBack(c.getContext('2d'), 0, 0, {
    body: msg.body,
    senderName: msg.sender?.name || '',
    recipientName: msg.recipient?.name || '',
    recipientRole: msg.recipient?.role || '',
  });
  return c;
}

function save(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ── PDF ─────────────────────────────────────────────────────────────────────
/** Polaroid: foto con marco blanco, más ancho abajo, y una leyenda. */
function polaroid(ctx, src, cx, cy, w, angle, caption) {
  const pad = w * 0.045;
  const ph = (w * CH) / CW;
  const fw = w + pad * 2;
  const fh = ph + pad * 2 + w * 0.11;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.shadowColor = 'rgba(40, 0, 10, 0.45)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#F3F1FA';
  ctx.fillRect(-fw / 2 + pad - 2, -fh / 2 + pad - 2, w + 4, ph + 4);
  ctx.drawImage(src, -fw / 2 + pad, -fh / 2 + pad, w, ph);
  ctx.fillStyle = '#130D5D';
  ctx.textBaseline = 'middle';
  // los nombres libres pueden ser largos: achicamos la letra hasta que entre
  let size = Math.round(w * 0.04);
  ctx.font = `600 ${size}px Poppins`;
  while (size > w * 0.022 && ctx.measureText(caption).width > w) {
    size -= 1;
    ctx.font = `600 ${size}px Poppins`;
  }
  ctx.fillText(caption, -fw / 2 + pad, fh / 2 - w * 0.065, w);
  ctx.restore();
}

function drawPdfPage(ctx, W, H, front, back, msg) {
  // fondo rojo con un brillo suave
  ctx.fillStyle = RED;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.38, W * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // copos mínimos (determinísticos)
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  let s = 11;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 46; i++) {
    ctx.beginPath();
    ctx.arc(r() * W, r() * H * 0.72, 2 + r() * 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // encabezado
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 ${Math.round(W * 0.018)}px "JetBrains Mono"`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`PARA ${(msg.recipient?.name || '').toUpperCase()}`, W * 0.08, H * 0.06);

  // las dos postales, inclinadas
  const pw = W * 0.54;
  polaroid(ctx, front, W * 0.42, H * 0.285, pw, -5, `Para ${shortName(msg.recipient)}`);
  polaroid(ctx, back, W * 0.58, H * 0.65, pw, 4, `De ${shortName(msg.sender)}`);

  // saludo
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(W * 0.085)}px Poppins`;
  ctx.fillText(GREETING + '.', W * 0.08, H * 0.89);
  ctx.font = `400 ${Math.round(W * 0.03)}px Poppins`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(GREETING_SUB.charAt(0).toUpperCase() + GREETING_SUB.slice(1), W * 0.08, H * 0.925);
  ctx.font = `600 ${Math.round(W * 0.016)}px "JetBrains Mono"`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('QUARTZSALES · HÁGALO USTED MISMO · 2026', W * 0.08, H * 0.965);
}

/** PDF mínimo de una página con una imagen JPEG (sin dependencias). */
function jpegToPdf(jpegBytes, imgW, imgH, pageW = 595.28, pageH = 841.89) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let len = 0;
  const push = (chunk) => {
    const b = typeof chunk === 'string' ? enc.encode(chunk) : chunk;
    parts.push(b);
    len += b.length;
  };
  const obj = (n, body) => {
    offsets[n] = len;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`);
  push(jpegBytes);
  push('\nendstream\nendobj\n');
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`;
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len;
  let x = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i++) x += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len);
  let o = 0;
  parts.forEach((p) => {
    out.set(p, o);
    o += p.length;
  });
  return out;
}

export async function downloadPostcardPdf(msg) {
  const [front, back] = await Promise.all([frontCanvas(msg), backCanvas(msg)]);
  const W = 1654; // A4 a 200 dpi
  const H = 2339;
  const page = document.createElement('canvas');
  page.width = W;
  page.height = H;
  drawPdfPage(page.getContext('2d'), W, H, front, back, msg);
  const blob = await new Promise((res) => page.toBlob(res, 'image/jpeg', 0.9));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  save(new Blob([jpegToPdf(bytes, W, H)], { type: 'application/pdf' }), `postal-para-${slug(shortName(msg.recipient))}.pdf`);
}

// ── HTML autónomo ───────────────────────────────────────────────────────────
export async function buildPostcardHtml(msg) {
  const [front, fonts] = await Promise.all([frontCanvas(msg), getEmbeddedFontCss()]);
  const frontUrl = front.toDataURL('image/jpeg', 0.9);
  const to = msg.recipient?.name || '';
  const from = msg.sender?.name || '';
  const body = esc(msg.body || '').replace(/\n/g, '<br>');
  const len = (msg.body || '').length;
  const size = len > 380 ? 1.9 : len > 220 ? 2.3 : len > 110 ? 2.8 : 3.3;
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Una postal para ${esc(shortName(msg.recipient))} · QuartzSales</title>
<style>
${fonts}
*{box-sizing:border-box}
:root{--u:min(.92vw,7.6px)}
html,body{margin:0;min-height:100%}
body{background:${RED} radial-gradient(90% 60% at 50% 35%,rgba(255,255,255,.16),rgba(0,0,0,.18));color:#fff;font-family:Poppins,'Helvetica Neue',Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px 16px 36px;min-height:100vh;gap:22px}
.top{font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.85;text-align:center}
#flip{position:absolute;opacity:0;pointer-events:none}
.card{display:block;width:calc(100*var(--u));height:calc(66.667*var(--u));perspective:1600px;-webkit-perspective:1600px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.inner{display:block;position:relative;width:100%;height:100%}
/* Giro en dos tiempos, sin backface-visibility ni retrasos de visibilidad (iOS):
   la cara que sale gira hasta quedar de canto y recién ahí entra la otra. */
.front,.back{-webkit-transform-origin:50% 50%;transform-origin:50% 50%}
.front{-webkit-transform:perspective(1600px) rotateY(0deg);transform:perspective(1600px) rotateY(0deg);-webkit-transition:-webkit-transform .32s cubic-bezier(.2,.7,.3,1) .32s;transition:transform .32s cubic-bezier(.2,.7,.3,1) .32s}
.back{-webkit-transform:perspective(1600px) rotateY(-90deg);transform:perspective(1600px) rotateY(-90deg);-webkit-transition:-webkit-transform .32s cubic-bezier(.7,0,.8,.3);transition:transform .32s cubic-bezier(.7,0,.8,.3)}
#flip:checked+.card .front{-webkit-transform:perspective(1600px) rotateY(90deg);transform:perspective(1600px) rotateY(90deg);-webkit-transition:-webkit-transform .32s cubic-bezier(.7,0,.8,.3);transition:transform .32s cubic-bezier(.7,0,.8,.3)}
#flip:checked+.card .back{-webkit-transform:perspective(1600px) rotateY(0deg);transform:perspective(1600px) rotateY(0deg);-webkit-transition:-webkit-transform .32s cubic-bezier(.2,.7,.3,1) .32s;transition:transform .32s cubic-bezier(.2,.7,.3,1) .32s}
.face{display:block;position:absolute;top:0;left:0;right:0;bottom:0;border-radius:calc(2.2*var(--u));overflow:hidden;box-shadow:0 30px 60px -20px rgba(40,0,10,.6);background:#fff;}
.front img{width:100%;height:100%;object-fit:cover;display:block}
.back{color:#130D5D;display:grid;grid-template-columns:1.65fr 1fr;background:#fff repeating-linear-gradient(0deg,transparent 0 calc(calc(7*var(--u)) - 1px),rgba(19,13,93,.035) calc(calc(7*var(--u)) - 1px) calc(7*var(--u)))}
.msg,.addr,.sign{display:flex}.sign{display:block}.msg{padding:calc(6*var(--u)) calc(4.5*var(--u)) calc(5*var(--u)) calc(6*var(--u));border-right:1.5px solid rgba(19,13,93,.1);display:flex;flex-direction:column;overflow:auto}
.msg p{margin:0;font-size:calc(${size}*var(--u));line-height:1.5;overflow-wrap:anywhere}
.sign{margin-top:auto;padding-top:calc(2*var(--u));color:#7025E0;font-weight:600;font-size:calc(2.6*var(--u))}
.addr{position:relative;padding:calc(5*var(--u)) calc(4.5*var(--u));display:flex;flex-direction:column}
.stamp{align-self:flex-end;width:calc(12*var(--u));height:calc(15*var(--u));border-radius:calc(.8*var(--u));background:linear-gradient(135deg,#3C9FF1,#463DE1 50%,#7025E0);color:#fff;display:grid;place-items:center;align-content:center;gap:calc(.8*var(--u));font-weight:700;font-size:calc(2.2*var(--u));outline:calc(.6*var(--u)) dotted #fff;outline-offset:calc(-.9*var(--u))}
.tri{width:0;height:0;border-left:calc(2.6*var(--u)) solid transparent;border-right:calc(2.6*var(--u)) solid transparent;border-bottom:calc(4.4*var(--u)) solid #fff}
.to{margin-top:auto;display:grid;gap:calc(.6*var(--u))}
.to small{font-family:'JetBrains Mono',monospace;font-size:calc(1.5*var(--u));letter-spacing:.12em;color:rgba(19,13,93,.6)}
.to strong{font-size:calc(3.2*var(--u));line-height:1.15;border-bottom:1px solid rgba(19,13,93,.15);padding-bottom:calc(1*var(--u))}
.to span{font-size:calc(2*var(--u));color:rgba(19,13,93,.6)}
.hint{font-size:14px;opacity:.9;display:flex;gap:8px;align-items:center}
.hint b{font-weight:600}
h1{margin:6px 0 0;font-size:clamp(34px,8vw,64px);letter-spacing:-.04em;line-height:1;text-align:center}
.sub{margin:0;opacity:.9;text-align:center;font-size:clamp(15px,3.6vw,20px)}
.foot{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.12em;opacity:.7;text-transform:uppercase}
@media (max-width:560px){.back{grid-template-columns:1fr .62fr}.msg p{font-size:calc(${(size * 1.35).toFixed(2)}*var(--u))}.sign{font-size:calc(3.6*var(--u))}.stamp{width:calc(15*var(--u));height:calc(18.75*var(--u));font-size:calc(2.8*var(--u))}.to strong{font-size:calc(4*var(--u))}.to span,.to small{font-size:calc(2.6*var(--u))}}
@media (prefers-reduced-motion:reduce){.inner,.front,.back{transition:none}}
</style>
</head>
<body>
<p class="top">Una postal de ${esc(from)}</p>
<input type="checkbox" id="flip" aria-label="Dar vuelta la postal">
<label class="card" for="flip">
  <span class="inner">
    <span class="face front"><img src="${frontUrl}" alt="Frente de la postal"></span>
    <span class="face back">
      <span class="msg"><p>${body}</p><span class="sign">— ${esc(from)}</span></span>
      <span class="addr">
        <span class="stamp"><span class="tri"></span><span>2026</span></span>
        <span class="to"><small>PARA</small><strong>${esc(to)}</strong><span>${esc(msg.recipient?.role || '')}</span></span>
      </span>
    </span>
  </span>
</label>
<p class="hint">↻ <span>Tocá la postal para <b>darla vuelta</b></span></p>
<h1>${GREETING}.</h1>
<p class="sub">${GREETING_SUB.charAt(0).toUpperCase() + GREETING_SUB.slice(1)}</p>
<p class="foot">QuartzSales · Hágalo usted mismo · 2026</p>
</body>
</html>`;
}

export async function downloadPostcardHtml(msg) {
  const html = await buildPostcardHtml(msg);
  save(new Blob([html], { type: 'text/html' }), `postal-para-${slug(shortName(msg.recipient))}.html`);
}
