// Turns a KO's Wrapped cards into a real MP4 reel, in the browser.
//
//   const blob = await exportReel({ ...data, cards: pickedCards }, { onProgress: p => ... });
//   // blob is a video/mp4 file: hand it to the share flow (not part of this module)
//
import { Muxer, ArrayBufferTarget } from './vendor/mp4-muxer.js';
import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.esm.js';
import { FORMATS, loadFonts, loadImages, buildTimeline, renderFrame } from './wrapped-renderer.js';

const tick = () => new Promise(r => setTimeout(r, 0));
function abortIf(signal) { if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError'); }

async function prepare(data, fmt) {
  await loadFonts();
  const imgs = await loadImages(data);
  const canvas = document.createElement('canvas');
  canvas.width = fmt.width; canvas.height = fmt.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: fmt === FORMATS.gif }); // only the GIF reads pixels back (slow mode)
  return { canvas, ctx, imgs };
}

/* ======================= MP4 reel (9:16) ======================= */

async function pickAvcConfig(width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined') return null;
  // High → Main → Baseline, level 4.0/4.2/5.1 (1080x1920 needs ≥ 4.0)
  for (const codec of ['avc1.640028', 'avc1.64002A', 'avc1.4D0028', 'avc1.42E028', 'avc1.640033']) {
    const cfg = { codec, width, height, bitrate, framerate: fps, avc: { format: 'avc' } };
    try {
      const { supported } = await VideoEncoder.isConfigSupported(cfg);
      if (supported) return cfg;
    } catch (_) { /* try next */ }
  }
  return null;
}

/**
 * @param data   wrapped data (see wrapped-data.js)
 * @param opts   { scope: 'all' | cardIndex, fps=30, cardSeconds=2.6, bitrate=4.5e6, onProgress(0..1), signal }
 * @returns Blob (video/mp4, or video/webm on browsers without WebCodecs/MP4 recording)
 */
export async function exportReel(data, opts = {}) {
  const fmt = FORMATS.reel, fps = opts.fps ?? 30;
  const tl = buildTimeline(data, { scope: opts.scope ?? 'all', cardSeconds: opts.cardSeconds ?? 2.6 });
  const { canvas, ctx, imgs } = await prepare(data, fmt);
  const ropts = { layout: fmt.layout, kenBurns: true, countUp: true };
  const cfg = await pickAvcConfig(fmt.width, fmt.height, fps, opts.bitrate ?? 4_500_000);
  if (!cfg) return recordRealtime(canvas, ctx, data, tl, imgs, ropts, fps, opts);

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: fmt.width, height: fmt.height, frameRate: fps },
    fastStart: 'in-memory', // moov atom up front: required by Instagram / Facebook uploads
  });
  let encErr = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { encErr = e; },
  });
  encoder.configure(cfg);

  const frames = Math.round(tl.duration * fps), usPerFrame = 1e6 / fps;
  try {
    for (let i = 0; i < frames; i++) {
      abortIf(opts.signal); if (encErr) throw encErr;
      renderFrame(ctx, data, tl, i / fps, imgs, ropts);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * usPerFrame), duration: Math.round(usPerFrame) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      if (encoder.encodeQueueSize > 8 || i % 10 === 0) {
        while (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 4));
        opts.onProgress?.(i / frames * .98);
        await tick();
      }
    }
    await encoder.flush();
    if (encErr) throw encErr;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  muxer.finalize();
  opts.onProgress?.(1);
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

// Fallback: play the animation in real time and record the canvas.
async function recordRealtime(canvas, ctx, data, tl, imgs, ropts, fps, opts) {
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mimeType = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!mimeType) throw new Error('This browser cannot create videos. Please use a current Chrome, Edge or Safari.');
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: opts.bitrate ?? 4_500_000 });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => { rec.onstop = r; });
  renderFrame(ctx, data, tl, 0, imgs, ropts);
  rec.start(250);
  const t0 = performance.now();
  await new Promise((resolve, reject) => {
    const loop = () => {
      if (opts.signal?.aborted) { reject(new DOMException('Export cancelled', 'AbortError')); return; }
      const t = (performance.now() - t0) / 1000;
      if (t >= tl.duration) { resolve(); return; }
      renderFrame(ctx, data, tl, t, imgs, ropts);
      opts.onProgress?.(t / tl.duration);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }).finally(() => { rec.stop(); stream.getTracks().forEach(tr => tr.stop()); });
  await done;
  opts.onProgress?.(1);
  return new Blob(chunks, { type: mimeType.split(';')[0] });
}

/* ======================= GIF (1:1) ======================= */

/**
 * @param opts { scope: 'all' | cardIndex, size=600, fps=10, cardSeconds=1.8, onProgress, signal }
 * Only the animated part of each card is rendered frame-by-frame; the rest is one
 * held frame with a long delay, which keeps the GIF small.
 */
export async function exportGif(data, opts = {}) {
  const size = opts.size ?? FORMATS.gif.width;
  const fmt = { ...FORMATS.gif, width: size, height: size };
  const fps = opts.fps ?? 10, scope = opts.scope ?? 'all';
  const tl = buildTimeline(data, { scope, cardSeconds: opts.cardSeconds ?? 1.8, intro: false, outro: scope === 'all', outroSeconds: 2 });
  const { ctx, imgs } = await prepare(data, fmt);
  const ropts = { layout: 'square', kenBurns: false, countUp: true, staticProgress: true, transition: .35 };

  // frame plan: [time, delayMs]
  const plan = [], animSec = 1.2, step = 1 / fps;
  tl.segs.forEach((sg, k) => {
    // the first frame is the thumbnail in chats and email, so card 1 opens fully drawn
    if (k === 0) { plan.push([sg.start + sg.dur - .01, sg.dur * 1000]); return; }
    const anim = Math.min(sg.dur, animSec);
    for (let t = 0; t < anim - 1e-6; t += step) plan.push([sg.start + t, step * 1000]);
    const hold = sg.dur - anim;
    if (hold > .01) plan.push([sg.start + anim, hold * 1000]);
  });

  // Inter-frame compression: pixels that look the same as what's already on screen
  // become transparent, so each frame only stores what changed.
  const gif = GIFEncoder(), px = size * size, TRANSPARENT = 255;
  const shown = new Uint8Array(px * 3); // what the viewer currently sees (RGB)
  for (let i = 0; i < plan.length; i++) {
    abortIf(opts.signal);
    const [t, delay] = plan[i];
    renderFrame(ctx, data, tl, t, imgs, ropts);
    const rgba = ctx.getImageData(0, 0, size, size).data;
    const first = i === 0;
    // only quantize changed pixels, so the palette is spent on what's new
    let changed = rgba;
    const mask = new Uint8Array(px);
    if (!first) {
      let n = 0;
      for (let p = 0; p < px; p++) {
        const q = p * 4, r = p * 3;
        if (Math.abs(rgba[q] - shown[r]) + Math.abs(rgba[q + 1] - shown[r + 1]) + Math.abs(rgba[q + 2] - shown[r + 2]) > 12) { mask[p] = 1; n++; }
      }
      if (n === 0) { // identical frame: stretch the previous one instead
        gif.writeFrame(new Uint8Array(px).fill(TRANSPARENT), size, size, { palette: [[0, 0, 0]].concat(Array(255).fill([0, 0, 0])), delay: Math.round(delay), transparent: true, transparentIndex: TRANSPARENT, dispose: 1 });
        continue;
      }
      changed = new Uint8ClampedArray(n * 4);
      for (let p = 0, k = 0; p < px; p++) if (mask[p]) { changed.set(rgba.subarray(p * 4, p * 4 + 4), k); k += 4; }
    }
    const palette = quantize(changed, first ? 256 : 255, { format: 'rgb565' });
    const index = applyPalette(rgba, palette, 'rgb565');
    for (let p = 0; p < px; p++) {
      if (!first && !mask[p]) { index[p] = TRANSPARENT; continue; }
      const c = palette[index[p]], r = p * 3;
      shown[r] = c[0]; shown[r + 1] = c[1]; shown[r + 2] = c[2];
    }
    const pal = first ? palette : palette.concat(Array(256 - palette.length).fill([0, 0, 0]));
    gif.writeFrame(index, size, size, first
      ? { palette: pal, delay: Math.round(delay), repeat: 0 }
      : { palette: pal, delay: Math.round(delay), transparent: true, transparentIndex: TRANSPARENT, dispose: 1 });
    opts.onProgress?.((i + 1) / plan.length * .99);
    if (i % 2 === 0) await tick();
  }
  gif.finish();
  opts.onProgress?.(1);
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

/* ======================= single still (Download image) ======================= */
export async function exportStill(data, index, { format = 'reel', type = 'image/png' } = {}) {
  const fmt = FORMATS[format];
  const { canvas, ctx, imgs } = await prepare(data, fmt);
  const tl = buildTimeline(data, { scope: index, intro: false, outro: false, cardSeconds: 3 });
  renderFrame(ctx, data, tl, 2.9, imgs, { layout: fmt.layout, kenBurns: false, countUp: true, staticProgress: true });
  return new Promise(r => canvas.toBlob(r, type, .92));
}

/* ======================= Slideshow (4:5 carousel images) ======================= */

/**
 * One 1080x1350 JPEG per slide: cover → each card → thank-you.
 * @param opts { cover=true, outro=true, quality=.92, onProgress, signal }
 * @returns [{ name, blob }] in order. Instagram/Facebook carousels take up to 20 images.
 */
export async function exportSlideshow(data, opts = {}) {
  const fmt = FORMATS[opts.format || 'slideshow']; // 'slideshow' (4:5) or 'square' (1:1)
  const { canvas, ctx, imgs } = await prepare(data, fmt);
  const tl = buildTimeline(data, { scope: 'all', intro: opts.cover ?? true, outro: opts.outro ?? true, cardSeconds: 3, introSeconds: 3, outroSeconds: 3 });
  const ropts = { layout: fmt.layout, kenBurns: false, countUp: true, staticProgress: true, transition: 0 };
  const slug = (data.business || 'wrapped').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const out = [];
  for (let k = 0; k < tl.segs.length; k++) {
    abortIf(opts.signal);
    const sg = tl.segs[k];
    renderFrame(ctx, data, tl, sg.start + sg.dur - .01, imgs, ropts); // fully-animated end state
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', opts.quality ?? .92));
    const what = sg.kind === 'card' ? 'card-' + String(sg.index + 1).padStart(2, '0') : sg.kind === 'intro' ? 'cover' : 'thank-you';
    out.push({ name: `${slug}-${data.year}-${String(k + 1).padStart(2, '0')}-${what}.jpg`, blob });
    opts.onProgress?.((k + 1) / tl.segs.length);
    await tick();
  }
  return out;
}

/* ======================= ZIP (store-only, for saving a slideshow) ======================= */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

/** files: [{ name, blob }] → one .zip Blob (no compression; JPEGs are already compressed) */
export async function zipFiles(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer()), name = enc.encode(f.name), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
    parts.push(lh, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(ch, name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((a, p) => a + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

/* ======================= saving (testing) ======================= */
// Inside a Claude artifact, downloads go through the platform's `downloads` capability
// (the viewer confirms the save; in the Claude phone app it opens the share sheet).
// Anywhere else, a normal browser download.
// Inside a Claude artifact the page gets window.claude; when this app runs in an iframe of that page
// (the phone sandbox), borrow the parent's (same origin).
function findClaude() {
  if (typeof window === 'undefined') return null;
  if (typeof window.claude?.use === 'function') return window.claude;
  try { if (window.parent !== window && typeof window.parent.claude?.use === 'function') return window.parent.claude; } catch { /* cross-origin parent */ }
  return null;
}
const claudeApi = findClaude();
const inArtifact = !!claudeApi;
const artifactDownloads = inArtifact ? claudeApi.use('downloads').catch(() => null) : Promise.resolve(null);
export const isArtifact = inArtifact;

/** @returns 'saved' · throws { code } ('declined', 'unavailable', …) when the save didn't happen */
export async function downloadBlob(blob, filename) {
  if (inArtifact) {
    const dl = await artifactDownloads;
    if (!dl) throw Object.assign(new Error('Downloads aren’t available in this view'), { code: 'unavailable' });
    await dl.save({ filename, data: blob });
    return 'saved';
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'saved';
}
