# Wrapped → Reel · GIF · Slideshow

Turns a KO's Wrapped cards into a file, in the web browser. Sharing (deeplinks) is handled by the share team; this module only makes the files.

**Flow:** KO's cards (from the API, photos included) → KO picks the cards → picks a format → **Create** → result previewed in the page → handed to the share flow.

## Formats
| Format | Output | Size / length | Function |
|---|---|---|---|
| **Reel** | MP4 (H.264), 1080×1920 (9:16), 30 fps, Reels-ready | 2.2 s intro + 2.6 s per card + 2.6 s outro; ~0.5 MB per second | `exportReel()` → Blob |
| **GIF** | 600×600 (1:1), loops forever | 1.8 s per card + outro; ~0.5 MB per card | `exportGif()` → Blob |
| **Slideshow** | JPEG images, 1080×1350 (4:5): cover + one per card + thank-you; at 19 cards the thank-you is left out, at 20+ both, so the cards fit a 20-photo carousel (pass `{ cover, outro }`) | ~0.15 MB per image; Instagram/Facebook carousels take up to 20 | `exportSlideshow()` → `[{ name, blob }]` · `zipFiles()` for one download |
| **Square photos** | JPEG images, 1080×1080 (1:1), same slides as Slideshow. Used for Instagram, which crops carousel photos to a square by default | ~0.15 MB per image | `exportSlideshow(data, { format: 'square' })` |

## Files
```
index.html           the test page: card picker, format choice, live preview, Download + Share with… (desktop; phone layout under 700 px)
mobile.html          an iPhone frame with phone.html inside it, to see the phone UI on a computer (a real phone opens phone.html directly)
phone.html           same page locked to the phone layout (generated from index.html: edit index.html, then regenerate)
wrapped-data.js      SAMPLE_WRAPPED (The Bark Knoxville) + normalizeWrapped() for a KO's API data
wrapped-renderer.js  draws any frame (intro → cards → outro) on a canvas
wrapped-export.js    exportReel · exportGif · exportSlideshow · zipFiles · downloadBlob (testing)
vendor/              mp4-muxer 5.2.2 (MIT, for MP4) · gifenc 1.0.3 (MIT, for GIF). Slideshow and ZIP need no library
assets/              sample photos + DM Sans / Fredoka fonts
examples/            paws-and-play.json: a second KO with 6 cards
```

## Run it
```
python -m http.server 8765      (in this folder)
http://localhost:8765                                         → sample KO, 20 cards
http://localhost:8765/?data=examples/paws-and-play.json       → another KO, 6 cards
http://localhost:8765/#paws-and-play                          → same, short form
http://localhost:8765/mobile.html                             → phone sandbox
```

## A KO's data (one JSON per KO)
```json
{
  "business": "Paws & Play Austin", "period": "1 Jan – 20 Dec 2026", "year": 2026,
  "handle": "pawsandplayatx", "shareUrl": "https://…",
  "cards": [
    { "eyebrow": "Pets in your care", "value": 412, "sub": "pets visited at least once",
      "note": "optional", "photo": "https://…/photo.jpg",
      "theme": "teal | pink | cream | night (optional, auto if missing)",
      "bars": [["Labrador", 31], ["Poodle", 22]],   "meter": 0.98 }
  ]
}
```
- **Cards with no data:** leave them out of `cards`. Numbering ("03 / 06") and length adjust automatically.
- **Photos** come with each card. If they're hosted on another domain, that host must send CORS headers (`Access-Control-Allow-Origin`), or the browser blocks reading them into the video.
- 1–30 cards. Numbers like `1118` are shown as `1,118` and count up in the reel.

## Using it in the app
```js
import { normalizeWrapped } from './wrapped-data.js';
import { exportReel, exportGif, exportSlideshow } from './wrapped-export.js';

const data = normalizeWrapped(apiJson);                             // validates, throws a readable error
const picked = { ...data, cards: data.cards.filter((_, i) => selected.has(i)) };
const ac = new AbortController();                                    // ac.abort() = cancel
const mp4    = await exportReel(picked, { onProgress, signal: ac.signal });      // Blob video/mp4
const gif    = await exportGif(picked, { onProgress, signal: ac.signal });       // Blob image/gif
const slides = await exportSlideshow(picked, { onProgress, signal: ac.signal }); // [{ name, blob }] JPEGs
// hand the Blob(s) to the share team's flow
```

## Browser support
Chrome / Edge / Safari 17+ / Firefox 130+ encode faster than real time (WebCodecs). Older browsers fall back to recording the animation in real time (MediaRecorder, which takes as long as the reel plays).
