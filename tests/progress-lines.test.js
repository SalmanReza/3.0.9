import test from 'node:test';
import assert from 'node:assert/strict';
import { progressLine, determine, repeatsWord, variantCount, forEachLine, normalizeLine, expand, headsUpLead, LINE_LEXICON, realize, REACT_MINUTES, HEADS_UP_RANGE } from '../src/progress-lines.js';

const enumerated = {};
const eachLine = (lang, fn) => {
  if (!enumerated[lang]) { enumerated[lang] = []; forEachLine(lang, l => enumerated[lang].push(l)); }
  enumerated[lang].forEach(fn);
  return enumerated[lang].length;
};

const MIN = 60000;
const DAY0 = Date.UTC(2026, 10, 13, 0, 0, 0);
const at = (h, m = 0) => DAY0 + (h * 60 + m) * MIN;
const WINDOWS = [['fajr', 4.87, 6.17], ['dhuhr', 11.8, 15.3], ['asr', 15.3, 17.1], ['maghrib', 17.3, 18.5], ['isha', 18.5, 28.9]];
const RAK = { fajr: 2, dhuhr: 4, asr: 4, maghrib: 3, isha: 4 };
const fard = (done, ticks = {}, extra = {}) => WINDOWS.map(([key, s, e], i) => {
  const start = at(0) + s * 60 * MIN;
  return { key, start, end: at(0) + e * 60 * MIN, done: !!done[i], tickedAt: done[i] ? start + (ticks[key] ?? 10) * MIN : null, parts: done[i] ? (extra.parts?.[key] || [RAK[key]]) : [], full: !!extra.full?.[key], recovered: !!extra.recovered?.[key] };
});
const fmtEn = ms => { const d = new Date(ms); return `${d.getUTCHours() % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${d.getUTCHours() < 12 ? 'AM' : 'PM'}`; };
const fmtBn = ms => fmtEn(ms).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]).replace(' AM', ' সকাল').replace(' PM', ' বিকাল');
const ctx = (over = {}) => ({ lang: 'en', dateKey: '2026-11-13', now: at(10), friday: false, fard: fard([0, 0, 0, 0, 0]), habits: {}, fmt: over.lang === 'bn' ? fmtBn : fmtEn, ...over });
const line = over => progressLine(ctx(over));
const dateKeyN = d => `2027-${String(1 + (d % 12)).padStart(2, '0')}-${String(1 + (d % 28)).padStart(2, '0')}`;

const SCENES = {
  soonFirst: { now: at(4, 40), fard: fard([0, 0, 0, 0, 0]) },
  open: { now: at(12, 30), fard: fard([1, 0, 0, 0, 0]) },
  react: { now: at(5, 10), fard: fard([1, 0, 0, 0, 0]) },
  plain: { now: at(8), fard: fard([1, 0, 0, 0, 0]) },
  soon: { now: at(11, 40), fard: fard([1, 0, 0, 0, 0]) },
  all: { now: at(20), fard: fard([1, 1, 1, 1, 1]) }
};
const EXPECT = { soonFirst: 'soon', open: 'open', react: 'react', plain: 'plain', soon: 'soon', all: 'all' };

test('situations: reaction, plain facts, heads-up, open window, all done, nothing', () => {
  for (const [name, scene] of Object.entries(SCENES)) assert.equal(line(scene)?.state, EXPECT[name], name);
  assert.equal(line({ now: at(3), fard: fard([0, 0, 0, 0, 0]) }), null, 'far before the first prayer: no line');
  assert.equal(line({ now: at(5), fard: fard([0, 0, 0, 0, 0]) }).state, 'open');
  assert.equal(line({ now: at(13), fard: fard([0, 0, 0, 0, 0]) }), null, 'nothing ticked and a window already closed: no line');
  assert.equal(line({ now: at(20), fard: fard([0, 0, 0, 0, 0]) }), null);
  assert.equal(line({ now: at(16), fard: fard([1, 0, 0, 0, 0]) }).state, 'open');
  assert.equal(line({ now: at(10), fard: fard([1, 0, 0, 0, 0]) }).state, 'plain');
});

test('ignored, recovered and past-day situations', () => {
  const ign = line({ now: at(14), fard: fard([1, 0, 0, 0, 0]), ignored: [{ key: 'dhuhr', at: at(13, 50) }] });
  assert.equal(ign.state, 'ignored');
  assert.match(ign.text, /Dhuhr/);
  assert.match(ign.text, /ignored/i);

  const rec = line({ now: at(9), fard: fard([1, 0, 0, 0, 0], { fajr: 10 }, { recovered: { fajr: true } }) });
  // at(9) is well after the react window, so recovered stays as a factual state
  assert.equal(determine(ctx({ now: at(9), fard: fard([1, 0, 0, 0, 0], { fajr: 10 }, { recovered: { fajr: true } }) })).state, 'recovered');
  assert.match(rec.text, /Fajr/);
  assert.match(rec.text, /after its time|recorded later/i);

  const past = line({ now: at(20), fard: fard([1, 1, 1, 0, 0]), past: true });
  assert.equal(past.state, 'past');
  assert.match(past.text, /On that day|That day’s record/);
  assert.doesNotMatch(past.text, /next|Today|today/);
});

test('a line can name what is in, the next prayer and its time, and a partial Sunnah or Nafl', () => {
  const partial = fard([1, 0, 0, 0, 0], {}, { parts: { fajr: [2, 2] }, full: { fajr: false } });
  const text = line({ now: at(8), fard: partial }).text;
  assert.match(text, /Fajr/);
  const open = line({ now: at(12, 30), fard: fard([1, 0, 0, 0, 0]) });
  assert.equal(open.state, 'open');
  assert.match(open.text, /Dhuhr|Jumu/);
  const listed = line({ now: at(10), fard: fard([1, 0, 0, 0, 0]) });
  assert.match(listed.text, /Fajr/);
});

test('rule 1: no generated line mentions missed prayers, gaps, guilt or catch-up', () => {
  const bad = /missed|you missed|no worries|it happens|catch up|don’t worry|dont worry|gap\b|left undone|you forgot/i;
  for (const lang of ['en', 'bn']) {
    eachLine(lang, ({ text }) => assert.doesNotMatch(text, bad, text));
  }
  const lex = JSON.stringify(LINE_LEXICON);
  assert.doesNotMatch(lex, /missed|catch up|no worries/i);
});

test('no praise, no guilt, no casual slang in any line or template', () => {
  const praise = /well done|good job|great job|no rush|lovely|nice one|ticked off|checked off|\bsorted\b|keep going|good work|bravo|congratulations|take a breath/i;
  const slangBn = /টিক পড়েছে|রিসেট|লাঞ্চ/;
  for (const lang of ['en', 'bn']) {
    eachLine(lang, ({ text }) => {
      assert.doesNotMatch(text, praise, text);
      if (lang === 'bn') assert.doesNotMatch(text, slangBn, text);
    });
  }
  const lex = JSON.stringify(LINE_LEXICON);
  assert.doesNotMatch(lex, praise);
  assert.doesNotMatch(lex, slangBn);
});

test('the heads-up window is still 20–45 minutes by default', () => {
  assert.deepEqual(HEADS_UP_RANGE, [20, 45]);
  assert.equal(REACT_MINUTES, 15);
  const lead = headsUpLead('asr', '2026-11-13', {});
  assert.ok(lead >= 20 && lead <= 45, lead);
});

test('every enumerated line is short, with no repeated content word', () => {
  for (const lang of ['en', 'bn']) {
    const n = eachLine(lang, ({ text }) => {
      assert.ok(!repeatsWord(text, lang), text);
      assert.ok(text.length <= (lang === 'bn' ? 118 : 100), `${text.length} ${text}`);
    });
    assert.ok(n > 40, `${lang} has only ${n} lines`);
    assert.equal(n, variantCount(lang));
  }
});

test('the enumerated grammar has no near-duplicates', () => {
  for (const lang of ['en', 'bn']) {
    const seen = new Set();
    eachLine(lang, ({ text }) => {
      const key = normalizeLine(text);
      assert.ok(!seen.has(key), key);
      seen.add(key);
    });
  }
});

test('English is Latin; Bangla is Bengali with Bengali digits and no Latin letters or digits', () => {
  eachLine('en', ({ text }) => {
    assert.match(text, /[A-Za-z]/);
    assert.doesNotMatch(text, /[অ-হ]/);
  });
  eachLine('bn', ({ text }) => {
    assert.match(text, /[অ-হ]/);
    assert.doesNotMatch(text, /[A-Za-z0-9]/, text);
  });
});

test('no citations, scripture, God or Prophet, no “ring”, in any template', () => {
  const bad = /qur.?an|allah|god|prophet|rasul|hadith|verse|ayah|ring|সালাত/i;
  const lex = JSON.stringify(LINE_LEXICON);
  assert.doesNotMatch(lex, bad);
  for (const lang of ['en', 'bn']) eachLine(lang, ({ text }) => assert.doesNotMatch(text, bad, text));
});

test('Friday: Dhuhr reads as Jumu‘ah', () => {
  const done = line({ now: at(13, 10), friday: true, fard: fard([1, 1, 0, 0, 0]).map(p => p.key === 'dhuhr' ? { ...p, fridayChoice: 'jumuah' } : p) });
  assert.match(done.text, /Jumu‘ah|Jumu/);
  assert.doesNotMatch(done.text, /Dhuhr/);
});

test('rak‘ah counts follow the Fard and only what was done is counted', () => {
  const texts = new Set();
  for (let d = 0; d < 40; d++) {
    texts.add(line({ dateKey: dateKeyN(d), now: at(18), fard: fard([1, 1, 1, 1, 0]) }).text);
  }
  const joined = [...texts].join(' | ');
  assert.ok(/Maghrib/.test(joined));
  assert.ok(!/Maghrib, [^3] rak/.test(joined));
});

test('live lines are deterministic; different dates rotate; the same day does not repeat a line', () => {
  const base = { now: at(10), fard: fard([1, 0, 0, 0, 0]) };
  const a = line({ ...base, dateKey: '2026-11-13' });
  const b = line({ ...base, dateKey: '2026-11-13' });
  assert.equal(a.text, b.text);
  const seen = new Set();
  for (let d = 0; d < 60; d++) seen.add(line({ ...base, dateKey: dateKeyN(d) }).text);
  assert.ok(seen.size >= 3, `only ${seen.size} variants`);

  // same-day hard ban
  const first = progressLine(ctx({ ...base, dateKey: '2026-12-01' }));
  const second = progressLine(ctx({
    ...base, dateKey: '2026-12-01',
    memory: { recent: [{ id: first.id, at: at(10) }], current: null },
    banIds: [first.id]
  }));
  if (second) assert.notEqual(second.id, first.id, `${first.text} vs ${second.text}`);
});

test('every line the grammar can produce is visited in both languages', () => {
  const en = eachLine('en', () => {});
  const bn = eachLine('bn', () => {});
  const states = new Set();
  eachLine('en', ({ state }) => states.add(state));
  for (const s of ['react', 'plain', 'soon', 'open', 'all', 'ignored', 'recovered', 'past']) {
    assert.ok(states.has(s), `missing state ${s}`);
  }
  assert.ok(en > 40 && bn > 40);
});

test('Bangla templates have no mixed-in English source words', () => {
  const walk = (node, acc = []) => {
    if (typeof node === 'string') acc.push(node);
    else if (Array.isArray(node)) node.forEach(v => walk(v, acc));
    else if (node && typeof node === 'object') Object.values(node).forEach(v => walk(v, acc));
    return acc;
  };
  for (const s of walk(LINE_LEXICON.bn)) assert.doesNotMatch(s.replace(/\{\w+(?::\w+)?\}/g, ''), /[A-Za-z]/, s);
});

test('template realization still joins alternatives and names', () => {
  assert.deepEqual(expand('a [b|c] d').sort(), ['a b d', 'a c d']);
  assert.equal(realize('{D} is in.', { D: 'fajr' }, 'en'), 'Fajr is in.');
  assert.equal(realize('{D} আদায় হয়েছে।', { D: 'fajr' }, 'bn'), 'ফজর আদায় হয়েছে।');
});
