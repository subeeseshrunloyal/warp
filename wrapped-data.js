// The 20 Wrapped datapoints, taken from the card carousel HTML.
// In production, build this object from your API response for the business
// (same shape), then pass it to exportReel / exportGif.

export const THEMES = {
  teal:  { bg: '#1B7980', ink: '#FBF3E4', accent: '#FBF3E4', track: 'rgba(251,243,228,.25)', bar: '#FBF3E4' },
  pink:  { bg: '#F6D3D9', ink: '#1C2B1F', accent: '#8E4A60', track: '#EDBFC9',               bar: '#8E4A60' },
  cream: { bg: '#FFFDF8', ink: '#1C2B1F', accent: '#1B7980', track: '#EADFCB',               bar: '#1B9AAA' },
  night: { bg: '#1C2B1F', ink: '#FBF3E4', accent: '#E879A0', track: 'rgba(251,243,228,.2)',  bar: '#E879A0' },
};

const P = (n) => new URL(`./assets/photos/card-${String(n).padStart(2, '0')}.jpg`, import.meta.url).href;

export const SAMPLE_WRAPPED = {
  business: 'The Bark Knoxville',
  period: '1 Jan – 20 Dec 2026',
  year: 2026,
  handle: '@thebarkknoxville',
  shareUrl: 'https://runloyal.com/wrapped/the-bark-knoxville-2026',
  caption: 'What a year! 1,118 pets, 26,080 sleepovers and one very good star guest. Thank you for trusting The Bark Knoxville. #2026Wrapped #TheBarkKnoxville',
  // focus = object-position of the photo (0..1), same as the HTML cards
  cards: [
    { eyebrow: 'Pets in your care',         value: '1,118',             sub: 'pets visited at least once',           note: 'Distinct pets that visited this year.',                                   theme: 'teal',  photo: P(1),  focus: [.5, .45] },
    { eyebrow: 'Families trusted you',      value: '949',               sub: 'pet parents booked with you',          note: 'Distinct pet parents who booked at least once this year.',                theme: 'pink',  photo: P(2),  focus: [.5, .40] },
    { eyebrow: 'New families joined',       value: '1,884',             sub: 'families booked for the first time',   note: 'Pet parents who booked for the first time this year.',                    theme: 'pink',  photo: P(3),  focus: [.5, .50] },
    { eyebrow: 'New pets welcomed',         value: '580',               sub: 'new faces joined the pack',            note: 'Pets added to the system this year.',                                     theme: 'cream', photo: P(4),  focus: [.5, .35] },
    { eyebrow: 'Members',                   value: '301',               sub: 'active memberships',                   note: 'Active membership subscriptions.',                                        theme: 'night', photo: P(5),  focus: [.5, .35] },
    { eyebrow: 'Most-loved service',        value: 'Daycare Full Day',  sub: 'booked 9,953 times',                   note: 'The single service booked most often this year.',                         theme: 'teal',  photo: P(6),  focus: [.5, .40] },
    { eyebrow: 'Busiest day',               value: 'Fri 23 Oct',        sub: '66 pets on site',                      note: 'The calendar day with the most pets on site.',                            theme: 'pink',  photo: P(7),  focus: [.5, .50] },
    { eyebrow: 'Busiest night',             value: 'Sat 14 Feb',        sub: '111 of 113 rooms full',                note: 'The night with the highest lodging occupancy.',                           theme: 'cream', photo: P(8),  focus: [.5, .50], meter: 111 / 113 },
    { eyebrow: 'Sleepovers hosted',         value: '26,080',            sub: 'nights in lodging',                    note: 'Total nights pets stayed in lodging.',                                    theme: 'teal',  photo: P(9),  focus: [.4, .50] },
    { eyebrow: 'Most popular plan',         value: 'Dog Park One Month',sub: 'chosen by 35 families',                note: 'The recurring plan bought by the most families.',                         theme: 'teal',  photo: P(10), focus: [.5, .40] },
    { eyebrow: 'Packages bought',           value: '441',               sub: 'top pick: Daycare 1 Visit (164)',      note: 'Packages purchased this year, with the most popular named.',              theme: 'cream', photo: P(11), focus: [.5, .35] },
    { eyebrow: 'Top retail products',       value: 'Chicken foot',      sub: '83 sold, the top treat',               note: 'Retail items sold most often on closed invoices.',                        theme: 'pink',  photo: P(12), focus: [.4, .50],
      bars: [['Chicken foot', 83], ['Pig Ear', 44], ['Jerky Strips', 24]] },
    { eyebrow: 'Star guest',                value: 'Roy Kent',          sub: '231 visits this year',                 note: 'The pet with the most appointments this year.',                           theme: 'teal',  photo: P(13), focus: [.5, .30] },
    { eyebrow: 'First check-in of the year',value: 'Scout',             sub: '1 Jan at 08:57',                       note: 'The first guest through the door.',                                       theme: 'pink',  photo: P(14), focus: [.4, .50] },
    { eyebrow: 'Top breeds',                value: 'Golden Retriever',  sub: '66 pets',                              note: 'The most common breeds among pets that visited.',                         theme: 'cream', photo: P(15), focus: [.5, .25],
      bars: [['Golden Retriever', 66], ['Goldendoodle', 52], ['Labrador', 41]] },
    { eyebrow: 'Most popular name',         value: 'Winnie',            sub: 'shared by 15 pets',                    note: 'The pet name shared by the most pets.',                                   theme: 'night', photo: P(16), focus: [.5, .35] },
    { eyebrow: 'Oldest & youngest guest',   value: 'Milli & Roxie',     sub: 'Milli, 16 years · Roxie, 4 months',    note: 'Age at year end for the oldest and youngest pets that visited.',          theme: 'cream', photo: P(17), focus: [.5, .40] },
    { eyebrow: 'Pet birthdays celebrated',  value: '45',                sub: 'birthday visits · 46 pets celebrated', note: 'Visits that fell on the pet’s own birthday.',                             theme: 'night', photo: P(18), focus: [.45, .40] },
    { eyebrow: 'Top team member',           value: 'Tara Robbins',      sub: '940 grooming services',                note: 'The staff member who delivered the most services in their category.',     theme: 'night', photo: P(19), focus: [.5, .35] },
    { eyebrow: 'The nice list',             value: '445',               sub: 'families visited 11+ times',           note: 'Thank you for a wonderful 2026. See you in 2027.',                        theme: 'night', photo: P(20), focus: [.45, .45] },
  ],
};

/* ======================= dynamic input ======================= */
export const LIMITS = { minCards: 1, maxCards: 30, maxBars: 5 };
const THEME_CYCLE = ['teal', 'pink', 'cream', 'night'];

/**
 * Turn any reasonably-shaped input (API response, form, pasted JSON) into clean
 * Wrapped data. Accepts numbers or strings, missing optional fields, and these aliases:
 *   card: title|label → eyebrow · stat|number → value · subtitle|caption → sub ·
 *         description → note · image|imageUrl|photoUrl → photo ·
 *         chart: [{label, value}] or [[label, value]] → bars · percent (0-100) → meter
 * Throws an Error listing every problem it finds.
 */
export function normalizeWrapped(input) {
  if (typeof input === 'string') input = JSON.parse(input);
  if (!input || typeof input !== 'object') throw new Error('Wrapped data must be an object');
  const errors = [];
  const str = (v) => (v == null ? '' : String(v)).trim();
  const year = Number(input.year) || new Date().getFullYear();
  const rawCards = Array.isArray(input.cards) ? input.cards : Array.isArray(input) ? input : [];
  if (rawCards.length < LIMITS.minCards) errors.push('Add at least one card.');
  if (rawCards.length > LIMITS.maxCards) errors.push(`At most ${LIMITS.maxCards} cards (got ${rawCards.length}).`);

  const cards = rawCards.slice(0, LIMITS.maxCards).map((rc, i) => {
    const n = i + 1;
    const eyebrow = str(rc.eyebrow ?? rc.title ?? rc.label);
    let value = rc.value ?? rc.stat ?? rc.number;
    if (typeof value === 'number') value = value.toLocaleString('en-US');
    value = str(value);
    if (/^\d{4,}$/.test(value)) value = Number(value).toLocaleString('en-US');
    if (!eyebrow) errors.push(`Card ${n}: title is empty.`);
    if (!value) errors.push(`Card ${n}: value is empty.`);
    if (value.length > 40) errors.push(`Card ${n}: value is too long (max 40 characters).`);

    let bars = rc.bars ?? rc.chart;
    if (Array.isArray(bars)) {
      bars = bars.map(b => Array.isArray(b) ? [str(b[0]), Number(b[1])] : [str(b.label ?? b.name), Number(b.value ?? b.count)])
        .filter(b => b[0] && isFinite(b[1]) && b[1] >= 0).slice(0, LIMITS.maxBars);
      if (!bars.length) bars = undefined;
    } else bars = undefined;

    let meter = rc.meter ?? (rc.percent != null ? Number(rc.percent) / 100 : undefined);
    meter = meter == null || meter === '' || !isFinite(meter) ? undefined : Math.max(0, Math.min(1, Number(meter)));

    const theme = THEMES[rc.theme] ? rc.theme : THEME_CYCLE[i % THEME_CYCLE.length];
    const f = Array.isArray(rc.focus) && rc.focus.length === 2 ? rc.focus.map(Number) : [.5, .45];
    return {
      eyebrow, value, sub: str(rc.sub ?? rc.subtitle ?? rc.caption), note: str(rc.note ?? rc.description),
      theme, photo: str(rc.photo ?? rc.image ?? rc.imageUrl ?? rc.photoUrl) || null,
      focus: f.map(x => isFinite(x) ? Math.max(0, Math.min(1, x)) : .5),
      ...(bars ? { bars } : {}), ...(meter != null ? { meter } : {}),
    };
  });
  if (errors.length) { const e = new Error(errors.join('\n')); e.problems = errors; throw e; }

  return {
    business: str(input.business ?? input.businessName) || 'Your business',
    period: str(input.period) || `1 Jan – 31 Dec ${year}`,
    year,
    handle: str(input.handle) ? '@' + str(input.handle).replace(/^@/, '') : '',
    shareUrl: str(input.shareUrl ?? input.url),
    caption: str(input.caption),
    cards,
  };
}
