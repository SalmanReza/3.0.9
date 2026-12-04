/* Today's Progress status line (v3.0.9): short, factual lines in English and Bangla.
   Never guilt, never praise, never a word about what was missed, no scripture, no mention
   of God or the Prophet, no mixed-in English in Bangla. Generated offline by a small NLG
   pipeline:
     1. content determination: ctx -> one situation                (determine)
        react     right after a tick
        plain     afterwards: what is in, and the next prayer and its time
        soon      a heads-up for the next prayer, only inside its window
        open      a prayer's window is open
        all       all five are in
        ignored   a prayer was marked ignored
        recovered a prayer was recorded after its time
        past      a day already over
     2. sentence plan: an ordered list of slots per situation        (planFor)
     3. surface realization: "[a|b|c]" alternatives, bilingual names (expand, realize)
   Choice is deterministic: one seeded, recency-weighted pick per slot, with a hard ban
   on repeating a line within the same day. `forEachLine` enumerates every line. */

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bnNum = v => String(v).replace(/[0-9]/g, d => BN_DIGITS[d]);

/* ---------- lexicon ---------- */
export const NAMES = {
  en: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', jumuah: 'Jumu‘ah' },
  bn: {
    fajr: { nom: 'ফজর', gen: 'ফজরের' }, dhuhr: { nom: 'যোহর', gen: 'যোহরের' }, asr: { nom: 'আসর', gen: 'আসরের' },
    maghrib: { nom: 'মাগরিব', gen: 'মাগরিবের' }, isha: { nom: 'ইশা', gen: 'ইশার' }, jumuah: { nom: 'জুমা', gen: 'জুমার' }
  }
};
export const VOL_NAMES = {
  en: { qiyam: 'Qiyam', witr: 'Witr', duha: 'Duha', awwabin: 'Awwabin', tahajjud: 'Tahajjud', tarawih: 'Tarawih', eid_prayer: 'Eid prayer' },
  bn: {
    qiyam: { nom: 'কিয়ামুল লাইল', gen: 'কিয়ামুল লাইলের' }, witr: { nom: 'বিতর', gen: 'বিতরের' },
    duha: { nom: 'দুহা', gen: 'দুহার' }, awwabin: { nom: 'আওয়াবিন', gen: 'আওয়াবিনের' },
    tahajjud: { nom: 'তাহাজ্জুদ', gen: 'তাহাজ্জুদের' }, tarawih: { nom: 'তারাবীহ', gen: 'তারাবীহের' },
    eid_prayer: { nom: 'ঈদের নামাজ', gen: 'ঈদের নামাজের' }
  }
};
export const VOL_KEYS = Object.keys(VOL_NAMES.en);
const KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const SLOT_KEYS = [...KEYS, 'jumuah'];
const RAKAH = { fajr: 2, dhuhr: 4, asr: 4, maghrib: 3, isha: 4, jumuah: 2 };

/* A reaction lasts this long after a tick, unless a new prayer window opens first. */
export const REACT_MINUTES = 15;
/* The heads-up for the next prayer: a default window of 20-45 minutes before it, shortened
   for people who usually tick late (learned from their own history, see habits.js). */
export const HEADS_UP_RANGE = [20, 45];
export const VOLUNTARY_HEADS_UP_MINUTES = 10;

/* Templates: "[a|b|c]" are interchangeable alternatives (an empty one makes a phrase optional);
   {P} next prayer, {O} open prayer, {D} prayer just done, {T} start time, {E} end time,
   {n} rak‘ah of the prayer, {sum} ticked parts such as "2 + 2", {V} a voluntary prayer. */
const EN = {
  title: 'Today',
  doneLead: [
    '{D} is in.',
    '{D} is recorded.',
    '{D} is on the record.',
    'That’s {D} in.',
    '{D} has been recorded.',
    '{D} is in, {n} rak‘ahs.',
    '{D}, {n} rak‘ahs, is in.'
  ],
  warm: {
    fajr: ['It is the first prayer of the day.', 'This is the prayer before sunrise.'],
    dhuhr: ['It is the midday prayer.', 'This is the prayer in the middle of the day.'],
    asr: ['It is the afternoon prayer.', 'This is the prayer of the afternoon.'],
    maghrib: ['It is the prayer at sunset.', 'This is the prayer just after sunset.'],
    isha: ['It is the night prayer.', 'This is the last obligatory prayer of the day.'],
    jumuah: ['It is the Friday prayer.', 'This is the Friday congregation.'],
    any: ['It is on today’s record.', 'The entry is saved.'],
    qiyam: ['It is a night voluntary prayer.'],
    witr: ['It is the odd-numbered night prayer.'],
    duha: ['It is the mid-morning voluntary prayer.'],
    awwabin: ['It is the voluntary prayer after Maghrib.'],
    tahajjud: ['It is a late-night voluntary prayer.'],
    tarawih: ['It is the Ramadan night prayer.'],
    eid_prayer: ['It is the Eid prayer.']
  },
  closer: [
    'The entry is saved.',
    'It is on the record.'
  ],
  plain: {
    full: [
      '{D} is in, {sum}, every part.',
      '{D} is recorded, {sum}, every part.',
      '{D}: {sum}, every part is in.'
    ],
    multi: [
      '{D} is in, {sum}.',
      '{D} is recorded, {sum}.',
      '{D}: {sum}.'
    ],
    single: [
      '{D} is in, {n} rak‘ahs.',
      '{D} is recorded, {n} rak‘ahs.',
      '{D}: {n} rak‘ahs.'
    ],
    bare: [
      '{D} is in.',
      '{D} is recorded.',
      '{D} is on the record.'
    ]
  },
  listLead: [
    '{list} {be} in.',
    '{list} {be} recorded.',
    'On the record: {list}.'
  ],
  volDoneLead: [
    '{D} is in, {n} rak‘ahs.',
    '{D} is recorded, {n} rak‘ahs.',
    '{D}: {n} rak‘ahs are in.'
  ],
  volPlain: [
    '{D} is in, {n} rak‘ahs.',
    '{D}: {n} rak‘ahs.',
    '{D} is recorded, {n} rak‘ahs.'
  ],
  plainTail: [
    '{P} is next, at {T}.',
    '{P} begins at {T}.',
    'Next is {P}, at {T}.'
  ],
  partial: [
    'Sunnah and Nafl are partly in.',
    'Some Sunnah or Nafl is still open.',
    '{D} is partly in for Sunnah or Nafl.'
  ],
  soonLead: [
    '{P} is next, at {T}.',
    '{P} begins at {T}.',
    'Next is {P}, at {T}.',
    '{P} is at {T}.'
  ],
  soonTail: {
    fajr: ['It is the first prayer of the day.'],
    dhuhr: ['It is the midday prayer.'],
    asr: ['It is the afternoon prayer.'],
    maghrib: ['It is the prayer at sunset.'],
    isha: ['It is the night prayer.'],
    jumuah: ['It is the Friday prayer.']
  },
  openLead: [
    '{O} is open until {E}.',
    '{O} is in its time, until {E}.',
    '{O} remains open until {E}.'
  ],
  openTail: {
    fajr: ['It is the first prayer of the day.'],
    dhuhr: ['It is the midday prayer.'],
    asr: ['It is the afternoon prayer.'],
    maghrib: ['It is the prayer at sunset.'],
    isha: ['It is the night prayer.'],
    jumuah: ['It is the Friday prayer.']
  },
  openMore: [
    'On the record: {list}.',
    '{list} {be} already in.'
  ],
  allLead: [
    'All five are in.',
    'The five obligatory prayers are in.',
    '{list} are in.',
    'All five are recorded.'
  ],
  allTail: [
    'The day’s obligatory prayers are on the record.',
    'Every obligatory prayer is recorded.'
  ],
  allMore: [],
  ignoredLead: [
    '{D} is marked ignored.',
    '{D} is set as ignored.',
    '{D} is listed as ignored.'
  ],
  recoveredLead: [
    '{D} is recorded after its time.',
    '{D} is in, recorded later.',
    '{D} is on the record, after its time.'
  ],
  pastLead: [
    'On that day, {list} {been} in.',
    'That day’s record: {list}.',
    'On that day, {list} {been} recorded.'
  ],
  ignoredNote: [
    '{I} is marked ignored.'
  ],
  milestone: { first: '', streak: '', trend: '', sunnah: '' },
  sugg: ['{V} is open.'],
  suggSoon: ['{V} begins soon.']
};

const BN = {
  title: 'আজ',
  doneLead: [
    '{D} আদায় হয়েছে।',
    '{D} রেকর্ড হয়েছে।',
    '{D} রেকর্ডে আছে।',
    '{D} আদায় হয়েছে, {n} রাকাত।',
    '{D}, {n} রাকাত, আদায় হয়েছে।'
  ],
  warm: {
    fajr: ['এটা দিনের প্রথম নামাজ।', 'সূর্যোদয়ের আগের নামাজ।'],
    dhuhr: ['এটা দুপুরের নামাজ।', 'দিনের মাঝামাঝি নামাজ।'],
    asr: ['এটা বিকেলের নামাজ।', 'বিকেলের ওয়াক্তের নামাজ।'],
    maghrib: ['এটা সূর্যাস্তের নামাজ।', 'সূর্যাস্তের পরের নামাজ।'],
    isha: ['এটা রাতের নামাজ।', 'দিনের শেষ ফরজ নামাজ।'],
    jumuah: ['এটা শুক্রবারের নামাজ।', 'শুক্রবারের জামাত।'],
    any: ['আজকের রেকর্ডে আছে।', 'এন্ট্রি সংরক্ষিত।'],
    qiyam: ['এটা রাতের নফল নামাজ।'],
    witr: ['এটা বেজোড় রাকাতের রাতের নামাজ।'],
    duha: ['এটা সকালের নফল নামাজ।'],
    awwabin: ['এটা মাগরিবের পরের নফল নামাজ।'],
    tahajjud: ['এটা গভীর রাতের নফল নামাজ।'],
    tarawih: ['এটা রমজানের রাতের নামাজ।'],
    eid_prayer: ['এটা ঈদের নামাজ।']
  },
  closer: [
    'এন্ট্রি সংরক্ষিত।',
    'রেকর্ডে আছে।'
  ],
  plain: {
    full: [
      '{D} আদায় হয়েছে, {sum}, সব অংশ।',
      '{D} রেকর্ড হয়েছে, {sum}, সব অংশ।',
      '{D}: {sum}, সব অংশ আদায় হয়েছে।'
    ],
    multi: [
      '{D} আদায় হয়েছে, {sum}।',
      '{D} রেকর্ড হয়েছে, {sum}।',
      '{D}: {sum}।'
    ],
    single: [
      '{D} আদায় হয়েছে, {n} রাকাত।',
      '{D} রেকর্ড হয়েছে, {n} রাকাত।',
      '{D}: {n} রাকাত।'
    ],
    bare: [
      '{D} আদায় হয়েছে।',
      '{D} রেকর্ড হয়েছে।',
      '{D} রেকর্ডে আছে।'
    ]
  },
  listLead: [
    '{list} আদায় হয়েছে।',
    '{list} রেকর্ড হয়েছে।',
    'রেকর্ডে আছে {list}।'
  ],
  volDoneLead: [
    '{D} আদায় হয়েছে, {n} রাকাত।',
    '{D} রেকর্ড হয়েছে, {n} রাকাত।',
    '{D}: {n} রাকাত আদায় হয়েছে।'
  ],
  volPlain: [
    '{D} আদায় হয়েছে, {n} রাকাত।',
    '{D}: {n} রাকাত।',
    '{D} রেকর্ড হয়েছে, {n} রাকাত।'
  ],
  plainTail: [
    '{P:gen} পরে, {T}-এ।',
    'এরপর {P}, {T}-এ।',
    '{P} শুরু হবে {T}-এ।'
  ],
  partial: [
    'সুন্নাত বা নফল আংশিক আদায় হয়েছে।',
    'কিছু সুন্নাত বা নফল এখনও খোলা।',
    '{D:gen} সুন্নাত বা নফল আংশিক আদায় হয়েছে।'
  ],
  soonLead: [
    '{P:gen} পরে, {T}-এ।',
    'এরপর {P}, {T}-এ।',
    '{P} শুরু হবে {T}-এ।',
    '{P} {T}-এ।'
  ],
  soonTail: {
    fajr: ['এটা দিনের প্রথম নামাজ।'],
    dhuhr: ['এটা দুপুরের নামাজ।'],
    asr: ['এটা বিকেলের নামাজ।'],
    maghrib: ['এটা সূর্যাস্তের নামাজ।'],
    isha: ['এটা রাতের নামাজ।'],
    jumuah: ['এটা শুক্রবারের নামাজ।']
  },
  openLead: [
    '{O} চলছে, {E} পর্যন্ত।',
    '{O:gen} ওয়াক্ত চলছে, {E} পর্যন্ত।',
    '{O} খোলা থাকবে {E} পর্যন্ত।'
  ],
  openTail: {
    fajr: ['এটা দিনের প্রথম নামাজ।'],
    dhuhr: ['এটা দুপুরের নামাজ।'],
    asr: ['এটা বিকেলের নামাজ।'],
    maghrib: ['এটা সূর্যাস্তের নামাজ।'],
    isha: ['এটা রাতের নামাজ।'],
    jumuah: ['এটা শুক্রবারের নামাজ।']
  },
  openMore: [
    'রেকর্ডে আছে {list}।',
    '{list} আগেই আদায় হয়েছে।'
  ],
  allLead: [
    'পাঁচ ওয়াক্তই আদায় হয়েছে।',
    'পাঁচ ওয়াক্ত ফরজই আদায় হয়েছে।',
    '{list} আদায় হয়েছে।',
    'পাঁচ ওয়াক্তই রেকর্ড হয়েছে।'
  ],
  allTail: [
    'দিনের ফরজ নামাজ রেকর্ডে আছে।',
    'প্রতিটি ফরজ নামাজ রেকর্ড হয়েছে।'
  ],
  allMore: [],
  ignoredLead: [
    '{D} উপেক্ষা করা হয়েছে।',
    '{D}-কে উপেক্ষা করা হয়েছে।',
    '{D} উপেক্ষিত হিসেবে আছে।'
  ],
  recoveredLead: [
    '{D} সময়ের পরে রেকর্ড হয়েছে।',
    '{D} পরে রেকর্ড হয়েছে।',
    '{D} সময় পেরিয়ে রেকর্ড হয়েছে।'
  ],
  pastLead: [
    'সেদিন {list} আদায় হয়েছিল।',
    'সেদিনের রেকর্ডে আছে {list}।',
    'সেদিন {list} রেকর্ড হয়েছিল।'
  ],
  ignoredNote: [
    '{I} উপেক্ষা করা হয়েছে।'
  ],
  milestone: { first: '', streak: '', trend: '', sunnah: '' },
  sugg: ['{V} এখন খোলা।'],
  suggSoon: ['{V} শিগগির শুরু হবে।']
};

const LEX = { en: EN, bn: BN };

/* ---------- template expansion: "[a|b|c]" alternatives, expanded once and cached ---------- */
const expandCache = new Map();
export function expand(template) {
  if (expandCache.has(template)) return expandCache.get(template);
  const m = /\[([^[\]]*)\]/.exec(template);
  let out;
  if (!m) out = [template];
  else {
    const seen = new Set(); out = [];
    for (const alt of m[1].split('|')) {
      for (const r of expand(template.slice(0, m.index) + alt + template.slice(m.index + m[0].length))) if (!seen.has(r)) { seen.add(r); out.push(r); }
    }
  }
  expandCache.set(template, out);
  return out;
}
const expandAll = list => { const seen = new Set(); const out = []; for (const t of list) for (const e of expand(t)) if (!seen.has(e)) { seen.add(e); out.push(e); } return out; };

/* ---------- surface realization ---------- */
function nameForm(lang, key, form) {
  const entry = (NAMES[lang] && NAMES[lang][key]) || (VOL_NAMES[lang] && VOL_NAMES[lang][key]);
  if (!entry) return key || '';
  if (lang === 'en') return form === 'gen' ? `${entry}’s` : entry;
  return entry[form] || entry.nom;
}
export function realize(template, feats, lang) {
  const surface = template.replace(/\{(\w+)(?::(\w+))?\}/g, (m, slot, form) => {
    const value = feats[slot];
    if (value === undefined || value === null) return '';
    if (slot === 'P' || slot === 'D' || slot === 'I' || slot === 'O') return nameForm(lang, value, form);
    return String(value);
  });
  let text = surface.replace(/[\t\r\n ]+/g, ' ').replace(/\s+([,.:;?!।])/g, '$1').replace(/([,;:])\s+/g, '$1 ').trim();
  text = text.replace(/([.!?।]){2,}/g, '$1').replace(/\s+([.!?।])/g, '$1');
  if (lang === 'bn') text = text.replace(/\.$/, '।');
  return text;
}
const needs = (template, slot) => template.includes(`{${slot}`);

/* ---------- repetition checks (no word twice inside a line) ---------- */
const STOP_EN = new Set(['the', 'and', 'for', 'you', 'are', 'was', 'has', 'had', 'can', 'its', 'but', 'not', 'out', 'too', 'got', 'get', 'did', 'then', 'that', 'with', 'this', 'than', 'have', 'been', 'your', 'from', 'you’ve', 'it’s']);
const STOP_BN = new Set(['এখন', 'আর', 'এখনও', 'তারপর', 'এরপর', 'জন্য', 'থেকে', 'একটু', 'আজ', 'সঙ্গে', 'পরে', 'আগে']);
export function words(text, lang) {
  const list = text.toLowerCase().split(/[\s,.:;?!।\-–—()“”"‘’]+/).filter(Boolean);
  return list.filter(w => (lang === 'bn' ? Array.from(w).length >= 3 && !STOP_BN.has(w) : w.length >= 3 && !STOP_EN.has(w)))
    .map(w => (lang === 'en' ? w.replace(/[’']s$/, '') : w));
}
export function repeatsWord(text, lang) {
  const seen = new Set();
  for (const w of words(text, lang)) { if (seen.has(w)) return true; seen.add(w); }
  return false;
}
const MAX_LEN = { en: 100, bn: 118 };

/* ---------- deterministic weighted choice ---------- */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Pick the candidate with the best seeded score; recently shown ids are strongly down-weighted. */
/** Ids shown within `days` (default 90). A bare string is treated as still inside the window. */
export function recentIdsWithin(recent, now = Date.now(), days = 90) {
  const cutoff = now - days * 86400000;
  const ids = [];
  for (const item of recent || []) {
    if (typeof item === 'string') { if (item) ids.push(item); continue; }
    if (item && item.id && (item.at == null || item.at >= cutoff)) ids.push(item.id);
  }
  return ids;
}

export function choose(candidates, seed, recent = []) {
  const recentIdx = new Map(recent.map((id, i) => [id, i]));
  let best = null, bestScore = -1;
  for (const c of candidates) {
    let weight = 1;
    if (recentIdx.has(c.id)) weight = 0.02 + 0.2 * (1 - (recentIdx.get(c.id) + 1) / (recent.length + 1)) * 0.1;
    const score = hash(`${seed}|${c.id}`) * weight;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}

/* ---------- learned heads-up window ---------- */
/** Minutes before a prayer in which its heads-up may appear: 20-45 by default (varies by day and
 *  prayer so it never feels mechanical), shortened by half the person's usual tick delay. */
export function headsUpLead(key, dateKey, habits = {}) {
  const [lo, hi] = HEADS_UP_RANGE;
  let lead = lo + Math.floor(hash(`${dateKey}|${key}|lead`) * (hi - lo + 1));
  const usual = habits.usualOffset?.[key];
  if (Number.isFinite(usual) && usual > 5) lead = Math.max(12, lead - Math.round(usual / 2));
  return lead;
}

/* ---------- content determination ---------- */
/**
 * ctx: { lang, dateKey, now (ms), friday, fmt(ms)->string,
 *        fard:[{key,start,end,done,tickedAt?,parts?:[rak‘ah of each ticked part],full?}] (the prayer day, in order),
 *        habits: {strength:{key}, usualOffset:{key}, batch, historyDays, streak, firstAll, trendUp, sunnahMore},
 *        suggestion: {name:{en,bn}, phase:'open'|'soon'}|null, memory:{recent,current} }
 */
export function determine(ctx) {
  const { now, fard = [], voluntary = [], habits = {} } = ctx;
  const done = fard.filter(p => p.done);
  const ended = fard.filter(p => p.end <= now);
  const open = fard.find(p => p.start <= now && now < p.end) || null;
  const next = fard.find(p => p.start > now) || null;
  const slotKey = p => {
    if (p && p.key === 'dhuhr' && ctx.friday) return p.fridayChoice === 'dhuhr' ? 'dhuhr' : 'jumuah';
    return p?.key;
  };
  const lastDone = [...done].sort((a, b) => b.start - a.start)[0] || null;
  const lastVol = (voluntary || []).filter(v => v && v.done && Number.isFinite(v.tickedAt))
    .sort((a, b) => b.tickedAt - a.tickedAt)[0] || null;
  const quiet = !!next && (habits.batch || (habits.historyDays >= 7 && habits.strength?.[next.key] === 'rare'));
  const lead = next ? headsUpLead(next.key, ctx.dateKey, habits) : 0;
  const inWindow = !!next && !quiet && next.start - now <= lead * 60000;
  const reacting = !!lastDone && Number.isFinite(lastDone.tickedAt) && now >= lastDone.tickedAt && now - lastDone.tickedAt < REACT_MINUTES * 60000
    && !fard.some(p => p.start > lastDone.tickedAt && p.start <= now);
  const volReacting = !!lastVol && now >= lastVol.tickedAt && now - lastVol.tickedAt < REACT_MINUTES * 60000;
  const volRecent = volReacting && (!reacting || lastVol.tickedAt >= (Number.isFinite(lastDone?.tickedAt) ? lastDone.tickedAt : 0));
  const ignored = (ctx.ignored || []).filter(x => x && x.key);
  const lastIgnored = ignored.filter(x => Number.isFinite(x.at)).sort((a, b) => b.at - a.at)[0] || null;
  const ignoring = !!lastIgnored && now >= lastIgnored.at && now - lastIgnored.at < REACT_MINUTES * 60000
    && (!lastDone || !Number.isFinite(lastDone.tickedAt) || lastIgnored.at >= lastDone.tickedAt)
    && (!lastVol || lastIgnored.at >= lastVol.tickedAt);
  const recoveredFlag = !!(lastDone && lastDone.recovered);
  const base = { next, open, lastDone, nextKey: slotKey(next), openKey: slotKey(open), doneKey: slotKey(lastDone), doneCount: done.length, leadMin: lead, ignored, ignoredKey: lastIgnored ? lastIgnored.key : (ignored[0] && ignored[0].key) };
  if (ctx.past && done.length) return { ...base, state: 'past' };
  if (ignoring) return { ...base, state: 'ignored', doneKey: lastIgnored.key };
  if (volRecent) return { ...base, state: 'react', lastDone: lastVol, doneKey: lastVol.key, voluntary: true };
  if (done.length >= KEYS.length) return { ...base, state: 'all' };
  if (reacting && recoveredFlag) return { ...base, state: 'recovered' };
  if (!done.length && ended.length && !lastVol && !ignored.length) return { ...base, state: 'none' };
  if (!done.length && ignored.length) return { ...base, state: 'ignored', doneKey: ignored[0].key };
  if (reacting) return { ...base, state: 'react' };
  if (open && !open.done) return { ...base, state: 'open' };
  if (inWindow) return { ...base, state: 'soon' };
  if (lastVol && (!lastDone || (Number.isFinite(lastVol.tickedAt) && lastVol.tickedAt >= (Number.isFinite(lastDone.tickedAt) ? lastDone.tickedAt : lastDone.start || 0)))) {
    return { ...base, state: 'plain', lastDone: lastVol, doneKey: lastVol.key, voluntary: true };
  }
  if (recoveredFlag && lastDone) return { ...base, state: 'recovered' };
  if (done.length) return { ...base, state: 'plain' };
  return { ...base, state: 'none' };
}

/* ---------- sentence plans: ordered slots per situation ---------- */
function plainKind(c) {
  const parts = c.lastDone?.parts;
  if ((c.doneKey === 'jumuah' && c.lastDone?.fridayChoice !== 'jumuah') || !Array.isArray(parts) || !parts.length) return 'bare';
  if (parts.length === 1) return 'single';
  return c.lastDone.full ? 'full' : 'multi';
}
/** A plan: { prefix, slots:[{ opts:[{i,text}], optional }] } with every option already realized. */
function planFor(L, lang, c, feats) {
  const slot = (templates, { optional = false, drop = null } = {}) => {
    const opts = [];
    expandAll(templates).forEach((t, i) => {
      if (drop && drop(t)) return;
      const text = realize(t, feats, lang);
      if (text) opts.push({ i, text });
    });
    return { opts, optional };
  };
  const noN = t => needs(t, 'n') && feats.n === undefined;
  const noList = t => needs(t, 'list') && !feats.list;
  const noNext = t => (needs(t, 'P') || needs(t, 'T')) && (feats.P === undefined || feats.T === undefined);
  const noPartial = t => c.partial === false;
  const warm = [...(L.warm[c.doneKey] || []), ...(L.warm.any || [])];
  switch (c.state) {
    case 'react': return c.voluntary
      ? { prefix: `react.vol.${c.doneKey}`, slots: [slot(L.volDoneLead || L.doneLead, { drop: noN }), slot(warm, { optional: true }), slot(L.closer, { optional: true })] }
      : { prefix: `react.${c.doneKey}`, slots: [slot(L.doneLead, { drop: noN }), slot(warm, { optional: true }), slot(L.plainTail, { optional: true, drop: noNext })] };
    case 'plain': {
      if (c.voluntary) return { prefix: `plain.vol.${c.doneKey}`, slots: [slot(L.volPlain || L.plain.single, { drop: noN }), slot(L.plainTail, { optional: true, drop: noNext })] };
      const kind = plainKind(c);
      const lead = kind === 'bare' && feats.list ? (L.listLead || L.plain.bare) : L.plain[kind];
      return { prefix: `plain.${kind}.${c.doneKey}`, slots: [slot(lead, { drop: noN }), slot(L.partial || [], { optional: true, drop: t => noPartial(t) || (needs(t, 'D') && !feats.D) }), slot(L.plainTail, { optional: true, drop: noNext })] };
    }
    case 'soon': return { prefix: `soon.${c.nextKey}`, slots: [slot(L.soonLead), slot(L.listLead || [], { optional: true, drop: noList }), slot(L.soonTail[c.nextKey] || [], { optional: true })] };
    case 'open': return { prefix: `open.${c.openKey}`, slots: [slot(L.openLead), slot(L.openTail[c.openKey] || [], { optional: true }), slot(L.openMore, { optional: true, drop: noList })] };
    case 'all': return { prefix: 'all', slots: [slot(L.allLead, { drop: noList }), slot(L.allTail, { optional: true }), slot(L.allMore, { optional: true })] };
    case 'ignored': return { prefix: `ignored.${c.doneKey || c.ignoredKey}`, slots: [slot(L.ignoredLead), slot(L.plainTail, { optional: true, drop: noNext })] };
    case 'recovered': return { prefix: `recovered.${c.doneKey}`, slots: [slot(L.recoveredLead, { drop: noN }), slot(L.plainTail, { optional: true, drop: noNext })] };
    case 'past': return { prefix: 'past', slots: [slot(L.pastLead, { drop: noList })] };
    default: return null;
  }
}
const joinText = parts => parts.filter(Boolean).join(' ');
const lineOk = (text, lang) => {
  if (!text || repeatsWord(text, lang) || text.length > MAX_LEN[lang]) return false;
  if (/\{\w+(?::\w+)?\}|\s{2,}|\s+[,.!?।]|[,.!?।]{2,}/.test(text)) return false;
  return lang === 'bn' ? !/[.?!]$/.test(text) : !/।$/.test(text);
};
const idOf = (plan, picks) => `${plan.prefix}.${picks.map(p => (p ? p.i : '-')).join('.')}`;

function listNames(ctx, lang) {
  const names = [];
  for (const p of ctx.fard || []) {
    if (!p.done) continue;
    const key = (p.key === 'dhuhr' && ctx.friday && p.fridayChoice !== 'dhuhr') ? 'jumuah' : p.key;
    names.push(nameForm(lang, key, 'nom'));
  }
  if (!names.length) return { list: '', count: 0 };
  if (names.length === 1) return { list: names[0], count: 1 };
  const last = names.pop();
  return { list: lang === 'bn' ? `${names.join(', ')} ও ${last}` : `${names.join(', ')} and ${last}`, count: names.length + 1 };
}

function featuresFor(ctx, c) {
  const fmt = ctx.fmt || (ms => String(ms));
  const bn = ctx.lang === 'bn';
  const lang = bn ? 'bn' : 'en';
  const f = { P: c.nextKey, O: c.openKey, D: c.doneKey };
  if (c.next) f.T = fmt(c.next.start);
  if (c.open) f.E = fmt(c.open.end);
  if (c.lastDone && !(c.doneKey === 'jumuah' && c.lastDone.fridayChoice !== 'jumuah')) {
    const parts = c.lastDone.parts;
    const rak = c.voluntary
      ? (Number(c.lastDone.rakahs) || (Array.isArray(parts) ? parts.reduce((s, n) => s + Number(n || 0), 0) : 0))
      : (c.doneKey === 'jumuah' ? 2 : RAKAH[c.lastDone.key]);
    if (rak) f.n = bn ? bnNum(rak) : rak;
    if (Array.isArray(parts) && parts.length) f.sum = (bn ? bnNum : String)(parts.join(' + '));
  }
  if (c.state === 'plain' && !c.voluntary && c.lastDone && plainKind(c) === 'single') f.n = bn ? bnNum(c.lastDone.parts[0]) : c.lastDone.parts[0];
  const listed = listNames(ctx, lang);
  if (listed.list) {
    f.list = listed.list;
    f.be = listed.count === 1 ? (lang === 'bn' ? '' : 'is') : (lang === 'bn' ? '' : 'are');
    f.been = listed.count === 1 ? 'was' : 'were';
  }
  const ignKey = c.ignoredKey || c.doneKey;
  if (ignKey) f.I = ignKey;
  return f;
}
const withPlanFeatures = (c, f) => (c.state === 'open' ? { ...f, P: f.O } : f);

/** Pick one option per slot (seeded, recency-weighted); retry until the whole line passes the checks. */
function pickLine(plan, seed, recentIds, lang, banned = null) {
  const slotRecent = plan.slots.map((_, k) => recentIds.filter(id => id.startsWith(`${plan.prefix}.`)).map(id => {
    const idx = id.slice(plan.prefix.length + 1).split('.')[k];
    return idx === undefined || idx === '-' ? null : `${k}:${idx}`;
  }).filter(Boolean));
  let fallback = null;
  for (let attempt = 0; attempt < 48; attempt++) {
    const picks = plan.slots.map((s, k) => {
      if (!s.opts.length) return null;
      if (s.optional && hash(`${seed}|${attempt}|inc${k}`) >= 0.4) return null;
      return choose(s.opts.map(o => ({ id: `${k}:${o.i}`, o })), `${seed}|${attempt}|${k}`, slotRecent[k]).o;
    });
    const text = joinText(picks.map(p => p && p.text));
    if (!text) continue;
    if (lineOk(text, lang)) {
      const id = idOf(plan, picks);
      if (banned && banned.has(id)) continue;
      return { id, text };
    }
    if (!fallback) fallback = { id: idOf(plan, picks), text };
  }
  return fallback;
}
/** Rebuild a remembered line from its id (the line stays the same between events). */
function rebuild(plan, id, lang) {
  if (!id.startsWith(`${plan.prefix}.`)) return null;
  const idx = id.slice(plan.prefix.length + 1).split('.');
  if (idx.length !== plan.slots.length) return null;
  const picks = idx.map((v, k) => (v === '-' ? null : plan.slots[k].opts.find(o => String(o.i) === v) || undefined));
  if (picks.some(p => p === undefined)) return null;
  const text = joinText(picks.map(p => p && p.text));
  return text && lineOk(text, lang) ? { id, text } : null;
}

/** The status line for the card, or null when nothing should be said. */
export function progressLine(ctx) {
  const lang = ctx.lang === 'bn' ? 'bn' : 'en';
  const L = LEX[lang];
  const c = determine(ctx);
  if (c.state === 'none') return null;
  c.partial = !c.voluntary && !!(c.lastDone && Array.isArray(c.lastDone.parts) && c.lastDone.parts.length && !c.lastDone.full);
  const feats = withPlanFeatures(c, featuresFor({ ...ctx, lang }, c));
  const plan = planFor(L, lang, c, feats);
  if (!plan || plan.slots.some(s => !s.opts.length && !s.optional)) return null;
  const seed = `${ctx.dateKey}|${c.state}|${c.nextKey || ''}|${c.openKey || ''}|${c.doneKey || ''}|${c.doneCount}|${(ctx.fard || []).map(p => (p.done ? 1 : 0)).join('')}|${(ctx.voluntary || []).map(p => `${p.key}:${p.rakahs || 0}`).join(',')}|${plan.prefix}`;
  const memory = ctx.memory || {};
  const lock = memory.current && memory.current.sig === seed ? memory.current.id : null;
  const recent = (memory.recent || ctx.recent || []).map(item => (typeof item === 'string' ? item : item && item.id)).filter(id => typeof id === 'string' && id);
  const banned = new Set(ctx.banIds || []);
  if (lock) banned.delete(lock);
  let pick = null;
  const refresh = Number(ctx.refresh) || 0;
  if (refresh > 0) {
    // The window was shown again (v1.3.3): choose a NEW line for the same situation. Never the line on screen
    // (memory.current.id) and, where the grammar has room, none of the recent lines either; the same seed and
    // refresh number always give the same line, so tests are reproducible.
    const shown = memory.current && memory.current.id;
    const recentSet = new Set(recent);
    let fallback = null;
    for (let k = 0; k < 24 && !pick; k++) {
      const cand = pickLine(plan, `${seed}|reopen${refresh}|${k}`, recent, lang, banned);
      if (!cand || cand.id === shown || banned.has(cand.id)) continue;
      if (!recentSet.has(cand.id)) pick = cand; else fallback = fallback || cand;
    }
    pick = pick || fallback;
  }
  pick = pick || (lock && rebuild(plan, lock, lang)) || pickLine(plan, seed, recent, lang, banned);
  if (!pick) return null;
  const extras = [];
  const habits = ctx.habits || {};
  // v3.0.9: praise milestones removed. A rare, factual Sunnah/Nafl notice may still follow.
  const sg = ctx.suggestion;
  const phase = sg?.phase === 'soon' ? 'soon' : 'open';
  let addedSugg = false;
  const sgStates = phase === 'soon' ? ['plain', 'all'] : ['plain', 'open', 'all'];
  if (sg && sgStates.includes(c.state) && !(phase === 'soon' && habits.batch)) {
    const list = phase === 'soon' ? L.suggSoon : L.sugg;
    const first = Math.floor(hash(`${seed}|sg`) * list.length);
    for (let k = 0; k < list.length; k++) {
      const text = realize(list[(first + k) % list.length], { V: sg.name[lang] }, lang);
      if (!repeatsWord(`${pick.text} ${text}`, lang)) { extras.push(text); addedSugg = true; break; }
    }
  }
  return { id: pick.id, sig: seed, state: c.state, text: [pick.text, ...extras].join(' '), base: pick.text, suggested: addedSugg, title: L.title };
}

/* ---------- enumeration: every line the grammar can produce ---------- */
const REP_FEATS = {
  en: { T: '11:48 AM', E: '3:18 PM', n: 4, sum: '4 + 4 + 2 + 2' },
  bn: { T: 'সকাল ১১:৪৮', E: 'বিকাল ৩:১৮', n: '৪', sum: '৪ + ৪ + ২ + ২' }
};
/** Normal form used to count *distinct* lines: case, punctuation, spacing and digits (times, counts) are ignored. */
export function normalizeLine(text) {
  return text.toLowerCase().replace(/[0-9০-৯]+/g, '#').replace(/[\s,.:;?!।\-–—()“”"‘’]+/g, ' ').trim();
}
/**
 * Calls fn({state, text}) for every distinct line the grammar can produce in `lang` (distinct under
 * normalizeLine, passing the same checks as live lines). Returns the number of distinct lines.
 */
export function forEachLine(lang, fn) {
  const L = LEX[lang];
  const seen = new Set();
  let count = 0;
  const feats = { ...REP_FEATS[lang], list: lang === 'bn' ? 'ফজর, যোহর ও আসর' : 'Fajr, Dhuhr and Asr', be: 'are', been: 'were', I: 'asr' };
  const run = (state, c) => {
    const f = withPlanFeatures({ state }, { ...feats, P: c.nextKey, O: c.openKey, D: c.doneKey, I: c.doneKey || feats.I });
    if (c.doneKey === 'jumuah' && c.lastDone?.fridayChoice !== 'jumuah') { delete f.n; delete f.sum; }
    const plan = planFor(L, lang, { state, ...c, lastDone: c.lastDone, partial: state === 'plain' }, f);
    const [s0, s1, s2] = plan.slots;
    const lists = plan.slots.map(s => (s.optional ? [null, ...s.opts] : s.opts));
    const walk = (k, acc) => {
      if (k === lists.length) {
        const text = joinText(acc);
        if (!text || !lineOk(text, lang)) return;
        const key = normalizeLine(text);
        if (seen.has(key)) return;
        seen.add(key); count++;
        if (fn) fn({ state, text });
        return;
      }
      for (const o of lists[k]) walk(k + 1, o ? [...acc, o.text] : acc);
    };
    void s0; void s1; void s2;
    walk(0, []);
  };
  for (const k of SLOT_KEYS) {
    run('react', { doneKey: k, lastDone: { key: k === 'jumuah' ? 'dhuhr' : k } });
    for (const kind of ['full', 'multi', 'single', 'bare']) {
      const parts = kind === 'single' ? [4] : [4, 4, 2, 2];
      run('plain', { doneKey: k, lastDone: { key: k === 'jumuah' ? 'dhuhr' : k, parts: kind === 'bare' ? [] : parts, full: kind === 'full' } });
    }
    run('soon', { nextKey: k, next: {} });
    run('open', { openKey: k, open: {} });
  }
  for (const k of VOL_KEYS) {
    const lastDone = { key: k, rakahs: k === 'witr' ? 3 : 6, parts: [k === 'witr' ? 3 : 6] };
    run('react', { doneKey: k, lastDone, voluntary: true });
    run('plain', { doneKey: k, lastDone, voluntary: true });
  }
  run('all', {});
  for (const k of SLOT_KEYS) {
    run('ignored', { doneKey: k, ignoredKey: k });
    run('recovered', { doneKey: k, lastDone: { key: k === 'jumuah' ? 'dhuhr' : k } });
  }
  run('past', {});
  return count;
}
let counts = {};
/** Number of distinct lines the generator can produce for a language (memoized). */
export function variantCount(lang = 'en') {
  if (!(lang in counts)) counts[lang] = forEachLine(lang);
  return counts[lang];
}
export const LINE_LEXICON = LEX;
