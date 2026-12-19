// Draws Wrapped frames onto a canvas. Used for both the MP4 reel and the GIF.
import { THEMES } from './wrapped-data.js';

const FONT_BODY = "'DM Sans', system-ui, sans-serif";
const FONT_DISPLAY = "'Fredoka', 'DM Sans', system-ui, sans-serif";
const PAW = new Path2D('M0 6c-14 0-24 10-24 20s8 14 14 14c4 0 6-2 10-2s6 2 10 2c6 0 14-4 14-14S14 6 0 6ZM-26-8a7 9 0 1 0 .1 0ZM-10-20a7 10 0 1 0 .1 0ZM10-20a7 10 0 1 0 .1 0ZM26-8a7 9 0 1 0 .1 0Z');
const BOLT = new Path2D('M13 2L4 14h7l-1 8 9-12h-7z');

/* ---------- presets ---------- */
export const FORMATS = {
  // Instagram / Facebook Reels: 9:16, 1080x1920
  reel: { width: 1080, height: 1920, layout: 'tall' },
  // GIF: square keeps the file small and works everywhere
  gif:  { width: 600,  height: 600,  layout: 'square' },
  // Slideshow: Instagram / Facebook carousel images, 4:5
  slideshow: { width: 1080, height: 1350, layout: 'portrait' },
  // Square photos: Instagram crops carousel photos to 1:1 by default, so these need no cropping
  square: { width: 1080, height: 1080, layout: 'square' },
};

/* ---------- assets ---------- */
let fontsReady = null;
export function loadFonts() {
  if (!fontsReady) {
    const base = new URL('./assets/fonts/', import.meta.url).href;
    const faces = [
      new FontFace('DM Sans', `url(${base}DMSans-latin.woff2)`, { weight: '100 1000' }),
      new FontFace('Fredoka', `url(${base}Fredoka-latin.woff2)`, { weight: '300 700' }),
    ];
    fontsReady = Promise.all(faces.map(f => f.load().then(ff => document.fonts.add(ff)))).catch(e => {
      console.warn('[wrapped] font load failed, using fallbacks', e);
    });
  }
  return fontsReady;
}

// Shared cache: calling again after the data changes only loads the new photos.
const imageCache = new Map(); // url -> Promise<HTMLImageElement>
export async function loadImages(data) {
  const out = new Map();
  await Promise.all(data.cards.map(async c => {
    if (!c.photo) return;
    if (!imageCache.has(c.photo)) {
      imageCache.set(c.photo, new Promise((res) => {
        const img = new Image();
        if (!/^(data|blob):/.test(c.photo)) img.crossOrigin = 'anonymous'; // remote photos need CORS
        img.decoding = 'async';
        img.onload = () => res(img);
        img.onerror = () => { console.warn('[wrapped] photo failed', c.photo); imageCache.delete(c.photo); res(null); };
        img.src = c.photo;
      }));
    }
    const img = await imageCache.get(c.photo);
    if (img) out.set(c.photo, img);
  }));
  return out;
}

/* ---------- timeline ---------- */
// scope: 'all' or a 0-based card index
export function buildTimeline(data, { scope = 'all', cardSeconds = 2.6, intro = true, outro = true, introSeconds = 2.2, outroSeconds = 2.6 } = {}) {
  const list = scope === 'all' ? data.cards.map((c, i) => i) : [scope];
  const segs = [];
  let t = 0;
  const all = scope === 'all';
  if (intro && all) { segs.push({ kind: 'intro', start: t, dur: introSeconds }); t += introSeconds; }
  list.forEach((i, k) => { segs.push({ kind: 'card', index: i, slot: k, slots: list.length, start: t, dur: cardSeconds }); t += cardSeconds; });
  if (outro) { segs.push({ kind: 'outro', start: t, dur: outroSeconds, slots: list.length }); t += outroSeconds; }
  return { segs, duration: t, total: data.cards.length };
}

/* ---------- helpers ---------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const stagger = (t, delay, len = .55) => easeOut((t - delay) / len);

function setSpacing(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}

function drawCover(ctx, img, x, y, w, h, r, focus = [.5, .5], zoom = 1) {
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = '#EADFCB';
  ctx.fillRect(x, y, w, h);
  if (img && img.naturalWidth) {
    const ir = img.naturalWidth / img.naturalHeight, dr = w / h;
    let sw, sh;
    if (ir > dr) { sh = img.naturalHeight; sw = sh * dr; } else { sw = img.naturalWidth; sh = sw / dr; }
    sw /= zoom; sh /= zoom;
    const sx = (img.naturalWidth - sw) * focus[0], sy = (img.naturalHeight - sh) * focus[1];
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

// Fit text into maxW over up to maxLines, shrinking from maxSize to minSize.
function fitText(ctx, text, font, weight, maxW, maxSize, minSize, maxLines = 2) {
  const oneLineMin = Math.max(minSize, Math.round(maxSize * .72));
  for (let size = maxSize; size >= oneLineMin; size -= 2) {
    ctx.font = `${weight} ${size}px ${font}`;
    if (ctx.measureText(text).width <= maxW) return { size, lines: [text] };
  }
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${font}`;
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW)) return { size, lines };
  }
  ctx.font = `${weight} ${minSize}px ${font}`;
  return { size: minSize, lines: wrap(ctx, text, maxW).slice(0, maxLines) };
}
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width <= maxW || !cur) cur = test; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

function countUp(value, p) {
  if (!/^[\d,]+$/.test(value)) return value;
  const n = Number(value.replace(/,/g, ''));
  return Math.round(n * p).toLocaleString('en-US');
}

function drawPaw(ctx, cx, cy, size, color, alpha, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(size / 60, size / 60);
  ctx.globalAlpha *= alpha; ctx.fillStyle = color; ctx.fill(PAW);
  ctx.restore();
}

function drawBadge(ctx, x, y, s, alpha = 1, align = 'left', ink = null) {
  // "Powered by RunLoyal" pill — x,y = bottom-left. With ink: no pill, just the bolt and text in that colour
  ctx.save();
  ctx.globalAlpha *= alpha;
  const fs = Math.round(26 * s), padX = ink ? 0 : 22 * s, h = 54 * s, icon = 26 * s;
  ctx.font = `700 ${fs}px ${FONT_BODY}`; setSpacing(ctx, 0);
  const label = 'Powered by RunLoyal', tw = ctx.measureText(label).width;
  const w = padX * 2 + icon + 10 * s + tw;
  if (align === 'right') x -= w; else if (align === 'center') x -= w / 2;
  if (!ink) { rr(ctx, x, y - h, w, h, h / 2); ctx.fillStyle = 'rgba(255,253,248,.94)'; ctx.fill(); }
  ctx.save(); ctx.translate(x + padX, y - h / 2 - icon / 2); ctx.scale(icon / 24, icon / 24);
  ctx.strokeStyle = ink || '#1B7980'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(BOLT); ctx.restore();
  ctx.fillStyle = ink || '#1C2B1F'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX + icon + 10 * s, y - h / 2 + 1);
  ctx.restore();
  return w;
}

function drawSegments(ctx, x, y, w, n, cur, phase, color, s) {
  if (n <= 1 && cur < 0) return;
  const gap = (n > 12 ? 6 : 10) * s, h = 7 * s, sw = (w - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const sx = x + i * (sw + gap);
    rr(ctx, sx, y, sw, h, h / 2); ctx.fillStyle = 'rgba(127,127,127,.35)'; ctx.fill();
    const f = i < cur ? 1 : i === cur ? phase : 0;
    if (f > 0) { rr(ctx, sx, y, Math.max(h, sw * f), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
  }
}

/* ---------- slide painters ---------- */
// spacing for the 1080-wide layouts (px at 1080 wide)
const L = {
  tall:     { segs: true,  headY: 170, photoY: 210, photoH: [760, 680, 560], afterPhoto: 110, eye: 40, valNum: 250, valTxt: 150, valMin: 80, sub: 52, barFs: 36, barRow: 66, barGap: 40, noteFs: 34, noteGap: 70, radius: 48 },
  portrait: { segs: false, headY: 100, photoY: 135, photoH: [520, 450, 360], afterPhoto: 90,  eye: 34, valNum: 200, valTxt: 120, valMin: 64, sub: 44, barFs: 32, barRow: 54, barGap: 30, noteFs: 30, noteGap: 50, radius: 40 },
};
// where the "Powered by RunLoyal" badge sits (bottom-left corner of the pill) and its scale
function badgeSpot(layout, W, H, s, pad) {
  if (layout === 'portrait') return { x: pad, y: H - 60 * s, scale: s * .85 };
  return { x: pad, y: H - 300 * s, scale: s }; // tall: clear of the Reels UI at the bottom
}

function paintCard(ctx, W, H, data, seg, t, imgs, opts) {
  const c = data.cards[seg.index], th = THEMES[c.theme] || THEMES.teal;
  const square = opts.layout === 'square', lay = L[opts.layout] || L.tall;
  const s = square ? W / 600 : W / 1080;
  const pad = (square ? 34 : opts.layout === 'portrait' ? 64 : 72) * s;
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, W, H);

  // background paws
  drawPaw(ctx, W - pad * 1.6, H * (square ? .86 : .80), (square ? 120 : 260) * s, th.ink, .07, .4);
  if (!square) drawPaw(ctx, pad * 1.4, H * .95, 160 * s, th.ink, .05, -.3);

  const phase = clamp(t / seg.dur);
  // story-style progress
  const segPhase = opts.staticProgress ? 1 : phase;
  if (!square && lay.segs) drawSegments(ctx, pad, 96 * s, W - pad * 2, seg.slots, seg.slot, segPhase, th.ink, s);

  // header
  ctx.fillStyle = th.ink; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 ${Math.round((square ? 17 : 30) * s)}px ${FONT_BODY}`; setSpacing(ctx, (square ? 1.6 : 3) * s);
  ctx.globalAlpha = .85;
  const headY = (square ? 0 : lay.headY) * s;
  if (!square) ctx.fillText(`${data.business} · ${data.year} Wrapped`.toUpperCase(), pad, headY);
  ctx.globalAlpha = 1;

  // photo
  const photoY = square ? pad : lay.photoY * s, photoH = square ? 250 * s : (c.bars ? lay.photoH[2] : c.meter != null ? lay.photoH[1] : lay.photoH[0]) * s, photoW = W - pad * 2;
  const pIn = stagger(t, 0, .7);
  const kb = opts.kenBurns ? 1.12 - .1 * phase : 1.04;
  ctx.save();
  ctx.globalAlpha = pIn;
  const sc = .94 + .06 * pIn;
  ctx.translate(W / 2, photoY + photoH / 2); ctx.scale(sc, sc); ctx.translate(-W / 2, -(photoY + photoH / 2));
  drawCover(ctx, imgs.get(c.photo), pad, photoY, photoW, photoH, (square ? 24 : lay.radius) * s, c.focus, kb);
  if (!imgs.get(c.photo)) drawPaw(ctx, W / 2, photoY + photoH / 2 - 10 * s, photoH * .45, '#C9B99C', 1);
  ctx.restore();

  // square: badge right under the photo, on the right, no pill
  if (square) drawBadge(ctx, W - pad, photoY + photoH + 40 * s, s * .6, pIn, 'right', th.ink);

  // text block
  let y = photoY + photoH + (square ? 68 : lay.afterPhoto) * s;
  const lift = (square ? 18 : 40) * s;
  const item = (delay, fn) => {
    const e = stagger(t, delay);
    if (e <= 0) return;
    ctx.save(); ctx.globalAlpha = e; ctx.translate(0, (1 - e) * lift); fn(); ctx.restore();
  };

  // eyebrow + counter
  const eyeSize = Math.round((square ? 20 : lay.eye) * s);
  item(.12, () => {
    ctx.fillStyle = th.ink; ctx.font = `700 ${eyeSize}px ${FONT_BODY}`; setSpacing(ctx, (square ? 1.6 : 3.2) * s);
    ctx.globalAlpha *= .9; ctx.fillText(c.eyebrow.toUpperCase(), pad, y);
    if (!square) {
      ctx.font = `700 ${Math.round(lay.eye * .85 * s)}px ${FONT_BODY}`; setSpacing(ctx, 0); ctx.textAlign = 'right'; ctx.globalAlpha = .7;
      ctx.fillText(`${String(seg.index + 1).padStart(2, '0')} / ${String(data.cards.length).padStart(2, '0')}`, W - pad, y);
      ctx.textAlign = 'left';
    }
  });

  // big value
  const isNum = /^[\d,]+$/.test(c.value);
  setSpacing(ctx, 0);
  const fit = fitText(ctx, c.value, FONT_DISPLAY, 700, W - pad * 2,
    Math.round((square ? (isNum ? 120 : 76) : (isNum ? lay.valNum : lay.valTxt)) * s), Math.round((square ? 40 : lay.valMin) * s), 2);
  const lineH = fit.size * 1.0;
  y += (square ? 10 : 24) * s + lineH * .86;
  const valY = y;
  item(.22, () => {
    ctx.fillStyle = th.accent; ctx.font = `700 ${fit.size}px ${FONT_DISPLAY}`; setSpacing(ctx, 0);
    const shown = opts.countUp ? countUp(c.value, easeOut((t - .2) / 1.0)) : c.value;
    if (fit.lines.length === 1) ctx.fillText(shown, pad, valY);
    else fit.lines.forEach((l, i) => ctx.fillText(l, pad, valY + i * lineH));
  });
  y += (fit.lines.length - 1) * lineH;

  // sub line
  const subSize = Math.round((square ? 25 : lay.sub) * s);
  y += subSize * (square ? 1.55 : 1.7) + (fit.lines.length > 1 ? fit.size * .12 : 0);
  const subY = y;
  item(.38, () => {
    ctx.fillStyle = th.ink; ctx.font = `500 ${subSize}px ${FONT_BODY}`; setSpacing(ctx, 0);
    const lines = wrap(ctx, c.sub, W - pad * 2);
    lines.forEach((l, i) => ctx.fillText(l, pad, subY + i * subSize * 1.25));
  });
  ctx.font = `500 ${subSize}px ${FONT_BODY}`;
  y += (wrap(ctx, c.sub, W - pad * 2).length - 1) * subSize * 1.25;

  // occupancy meter / bars (tall layout only, there's no room in the square)
  if (!square && c.meter != null) {
    const my = y + 44 * s, mh = 26 * s, mw = W - pad * 2, grow = easeOut((t - .5) / .8);
    item(.45, () => {
      rr(ctx, pad, my, mw, mh, mh / 2); ctx.fillStyle = th.track; ctx.fill();
      rr(ctx, pad, my, Math.max(mh, mw * c.meter * grow), mh, mh / 2); ctx.fillStyle = '#E879A0'; ctx.fill();
    });
    y = my + mh;
  }
  if (!square && c.bars) {
    const max = Math.max(...c.bars.map(b => b[1]));
    const fs = Math.round(lay.barFs * s), rowH = lay.barRow * s, labelW = 330 * s, numW = 90 * s;
    let by = y + lay.barGap * s;
    c.bars.forEach(([label, n], i) => {
      const rowY = by + i * rowH, grow = easeOut((t - .5 - i * .12) / .8);
      item(.45 + i * .08, () => {
        ctx.fillStyle = th.ink; ctx.font = `500 ${fs}px ${FONT_BODY}`; ctx.textBaseline = 'middle';
        ctx.fillText(label, pad, rowY + rowH / 2);
        const bx = pad + labelW, bw = W - pad * 2 - labelW - numW, bh = 18 * s, bty = rowY + rowH / 2 - bh / 2;
        rr(ctx, bx, bty, bw, bh, bh / 2); ctx.fillStyle = th.track; ctx.fill();
        rr(ctx, bx, bty, Math.max(bh, bw * (n / max) * grow), bh, bh / 2); ctx.fillStyle = th.bar; ctx.fill();
        ctx.font = `700 ${fs}px ${FONT_BODY}`; ctx.textAlign = 'right';
        ctx.fillText(String(Math.round(n * grow)), W - pad, rowY + rowH / 2);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      });
    });
    y = by + c.bars.length * rowH;
  }

  // note
  if (!square && c.note) {
    const ns = Math.round(lay.noteFs * s), ny = y + lay.noteGap * s;
    ctx.font = `400 ${ns}px ${FONT_BODY}`;
    const noteBottom = ny + (Math.min(2, wrap(ctx, c.note, W - pad * 2).length) - 1) * ns * 1.35 + ns * .3;
    const bsp = badgeSpot(opts.layout, W, H, s, pad);
    if (noteBottom < bsp.y - 54 * bsp.scale - 30 * s) item(.55, () => {
      ctx.fillStyle = th.ink; ctx.globalAlpha *= .75; ctx.font = `400 ${ns}px ${FONT_BODY}`; setSpacing(ctx, 0);
      wrap(ctx, c.note, W - pad * 2).slice(0, 2).forEach((l, i) => ctx.fillText(l, pad, ny + i * ns * 1.35));
    });
  }

  // footer badge — kept above the bottom ~20% that Reels covers with its own UI
  if (square) {
    const label = `${data.business} · ${data.year} Wrapped`.toUpperCase(), room = W - pad * 2;
    let fs = 15 * s;
    ctx.font = `700 ${fs}px ${FONT_BODY}`; setSpacing(ctx, 1.2 * s);
    while (ctx.measureText(label).width > room && fs > 9 * s) { fs -= .5 * s; ctx.font = `700 ${fs}px ${FONT_BODY}`; }
    ctx.fillStyle = th.ink; ctx.globalAlpha = .75; ctx.textBaseline = 'middle';
    ctx.fillText(label, pad, H - pad + 14 * s - 54 * s * .6 / 2);
    ctx.globalAlpha = 1; setSpacing(ctx, 0);
  } else {
    const b = badgeSpot(opts.layout, W, H, s, pad);
    drawBadge(ctx, b.x, b.y, b.scale);
  }
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; setSpacing(ctx, 0); ctx.globalAlpha = 1;
}

function paintIntro(ctx, W, H, data, seg, t, imgs, opts) {
  const square = opts.layout === 'square', por = opts.layout === 'portrait';
  const s = square ? W / 600 : W / 1080, pad = (square ? 34 : por ? 64 : 72) * s;
  ctx.fillStyle = '#FBF3E4'; ctx.fillRect(0, 0, W, H);
  // floating paws
  for (let i = 0; i < 9; i++) {
    const px = ((i * 397) % 1000) / 1000 * W, py = ((i * 613) % 1000) / 1000 * H + Math.sin(t * 1.6 + i) * 14 * s;
    drawPaw(ctx, px, py, (90 + (i % 3) * 50) * s, '#E6D7BC', .9, i);
  }
  // photo strip
  const strip = data.cards.filter(c => c.photo).slice(0, 5), nS = Math.max(1, strip.length), sw = (W - pad * 2 - (nS - 1) * 18 * s) / nS, sh = (square ? 120 : por ? 260 : 300) * s, sy = (square ? 70 : por ? 150 : 380) * s;
  strip.forEach((c, i) => {
    const e = stagger(t, .1 + i * .08, .6);
    ctx.save(); ctx.globalAlpha = e; ctx.translate(0, (1 - e) * 50 * s);
    drawCover(ctx, imgs.get(c.photo), pad + i * (sw + 18 * s), sy + (i % 2) * 40 * s, sw, sh, 24 * s, c.focus, 1.05);
    ctx.restore();
  });
  const e1 = stagger(t, .3, .6), e2 = stagger(t, .5, .6), e3 = stagger(t, .7, .6);
  let y = sy + sh + (square ? 110 : por ? 190 : 260) * s;
  ctx.fillStyle = '#1B7980'; ctx.font = `700 ${Math.round((square ? 18 : 34) * s)}px ${FONT_BODY}`; setSpacing(ctx, 3 * s);
  ctx.globalAlpha = e1; ctx.fillText(`${data.business} · ${data.period}`.toUpperCase(), pad, y - (1 - e1) * 30 * s);
  setSpacing(ctx, 0);
  const tf = fitText(ctx, `Our ${data.year}, wrapped`, FONT_DISPLAY, 700, W - pad * 2, Math.round((square ? 74 : por ? 150 : 170) * s), 40, 2);
  ctx.font = `700 ${tf.size}px ${FONT_DISPLAY}`; ctx.fillStyle = '#1C2B1F'; ctx.globalAlpha = e2;
  tf.lines.forEach((l, i) => ctx.fillText(l, pad, y + tf.size * (1 + i) + (1 - e2) * 40 * s));
  y += tf.size * (tf.lines.length + .2);
  ctx.globalAlpha = e3; ctx.font = `500 ${Math.round((square ? 24 : 50) * s)}px ${FONT_BODY}`; ctx.fillStyle = '#1C2B1F';
  ctx.fillText(`${data.cards.length} moments from our year`, pad, y + (square ? 50 : por ? 90 : 110) * s);
  ctx.globalAlpha = 1;
  if (square) drawBadge(ctx, pad, H - pad - 20 * s, s * .6, 1, 'left', '#1C2B1F'); else { const b = badgeSpot(opts.layout, W, H, s, pad); drawBadge(ctx, b.x, b.y, b.scale); }
}

function paintOutro(ctx, W, H, data, seg, t, imgs, opts) {
  const square = opts.layout === 'square', por = opts.layout === 'portrait';
  const s = square ? W / 600 : W / 1080, pad = (square ? 34 : por ? 64 : 72) * s;
  ctx.fillStyle = '#1B7980'; ctx.fillRect(0, 0, W, H);
  const pulse = 1 + Math.sin(t * 3) * .04;
  drawPaw(ctx, W / 2, H * (por ? .26 : .3), (square ? 150 : por ? 280 : 340) * s * pulse * easeOut(t / .6), '#FBF3E4', .95);
  const e1 = stagger(t, .25), e2 = stagger(t, .45), e3 = stagger(t, .65);
  ctx.textAlign = 'center'; ctx.fillStyle = '#FBF3E4';
  const tf = fitText(ctx, `Thank you for a wonderful ${data.year}`, FONT_DISPLAY, 700, W - pad * 2, Math.round((square ? 54 : 120) * s), 30, 3);
  let y = H * (square ? .58 : por ? .56 : .5);
  ctx.globalAlpha = e1; ctx.font = `700 ${tf.size}px ${FONT_DISPLAY}`;
  tf.lines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * tf.size * 1.05 + (1 - e1) * 40 * s));
  y += tf.lines.length * tf.size * 1.05 + (square ? 20 : 60) * s;
  ctx.globalAlpha = e2; ctx.font = `700 ${Math.round((square ? 28 : 60) * s)}px ${FONT_BODY}`;
  if (data.handle) ctx.fillText(data.handle, W / 2, y);
  ctx.globalAlpha = e3 * .85; ctx.font = `500 ${Math.round((square ? 18 : 36) * s)}px ${FONT_BODY}`;
  if (data.shareUrl) ctx.fillText(data.shareUrl.replace(/^https?:\/\//, ''), W / 2, y + (square ? 38 : 80) * s);
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  { const b = square ? { y: H - pad + 14 * s, scale: s * .6 } : badgeSpot(opts.layout, W, H, s, pad); drawBadge(ctx, W / 2, b.y, b.scale, 1, 'center', square ? '#FBF3E4' : null); }
}

const PAINTERS = { card: paintCard, intro: paintIntro, outro: paintOutro };

function paintSeg(ctx, W, H, data, seg, t, imgs, opts) {
  ctx.save();
  PAINTERS[seg.kind](ctx, W, H, data, seg, t, imgs, opts);
  ctx.restore();
}

/* ---------- public: draw the frame at time `time` (seconds) ---------- */
export function renderFrame(ctx, data, timeline, time, imgs, opts) {
  const { width: W, height: H } = ctx.canvas;
  const segs = timeline.segs;
  let k = segs.findIndex(sg => time < sg.start + sg.dur);
  if (k < 0) k = segs.length - 1;
  const seg = segs[k], t = time - seg.start;
  const wipe = opts.transition ?? .45;

  if (k > 0 && t < wipe) {
    // circle wipe from the previous slide's final state into this one
    const prev = segs[k - 1];
    paintSeg(ctx, W, H, data, prev, prev.dur, imgs, opts);
    const r = easeInOut(t / wipe) * Math.hypot(W, H);
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, H * .62, Math.max(1, r), 0, Math.PI * 2); ctx.clip();
    paintSeg(ctx, W, H, data, seg, t, imgs, opts);
    ctx.restore();
  } else {
    paintSeg(ctx, W, H, data, seg, t, imgs, opts);
  }
}
