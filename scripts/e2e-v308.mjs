// [changed in v3.0.9 item 5] lib open() expands home cards by default so ticks, Ignore and Mark Complete stay clickable.
// v3.0.8 browser checks: items 1–8 of the approved command (labels now v3.0.9) (EN and BN) and item 9, the polish sweep:
// views × widths (420–2560) × compact on/off × EN/BN, plus every bundled font and every theme, with automatic checks
// (scripts/layout-checks.mjs) for horizontal overflow, text past/clipped by its card, words broken across lines,
// controls outside their card and low contrast. Screenshots and findings go to SHOTS_DIR.
//   npx vite --port 1436 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1436/ node scripts/e2e-v308.mjs
//   ONLY=1,2,S runs some sections; SWEEP=quick runs a smaller sweep.
import { launch, open as openRaw, sleep, latin, expandHomeCards } from './lib.mjs';
import { layoutChecks, pixelContrastAll } from './layout-checks.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { ...o, data: { theme: 'Pearl Mint', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots308/';
fs.mkdirSync(SHOTS, { recursive: true });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = id => !ONLY.length || ONLY.includes(id);
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => {
  (cond ? pass++ : fail++);
  console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 500) : ''}`);
};
const noErrors = (p, id, tag) => ok(id, `${tag}: no page errors`, p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
const LANGS = ['en', 'bn'];
const DAY = '2026-11-23';                        // Monday
const NEXT = '2026-11-24';
const MID = `${DAY}T14:00:00+06:00`;
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const rec = (p, d = DAY) => p.evaluate(d => (JSON.parse(localStorage.getItem('prayer-times-data') || '{}').history || {})[d] || {}, d);
const holdRecovery = async p => {
  await p.evaluate(() => { document.getElementById('settingsToggle').click(); });
  await sleep(500);
  await p.evaluate(() => document.getElementById('recoveryHold').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await sleep(3300);
  return p.evaluate(() => [...document.querySelectorAll('#recoverySelect option')].map(o => o.value));
};
const pickRecovery = (p, v) => p.evaluate(v => { document.getElementById('recoverySelect').value = v; document.getElementById('recoveryConfirm').checked = true; document.getElementById('recoverySave').click(); }, v);
const SEALED = { [DAY]: { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true } }, [NEXT]: { fard: { fajr: true } } };

/* ---------- 1. compact mode: the clock dial fits its card, nothing crosses the border, words never split ---------- */
if (run('1')) for (const lang of LANGS) for (const compact of [true, false]) for (const [w, h] of [[1000, 700], [1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [820, 900], [420, 860]]) {
  const p = await open(b, { lang, w, h, at: '2026-11-29T22:54:17+06:00', data: { compact } });
  const r = await p.evaluate(() => {
    const card = document.querySelector('.instrument-row > .clock-card'); const c = card.getBoundingClientRect();
    const dial = card.querySelector('.analog-clock').getBoundingClientRect();
    const texts = [...card.querySelectorAll('#liveClock, .clock-date > div, .clock-readout .eyebrow')];
    const past = texts.filter(e => { const r = e.getBoundingClientRect(); return r.right > c.right + 1 || r.left < c.left - 1 || r.bottom > c.bottom + 1; }).map(e => e.id || e.className);
    const split = [];
    for (const e of texts) { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; const re = /\S+/g; let m; while ((m = re.exec(n.nodeValue))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const tops = new Set([...rg.getClientRects()].filter(x => x.width > .5).map(x => Math.round(x.top))); if (tops.size > 1) split.push(m[0]); } } }
    return { compact: document.body.classList.contains('compact-mode'), card: Math.round(c.width), dial: Math.round(dial.width), dialInside: dial.left >= c.left - 1 && dial.right <= c.right + 1, past, split };
  });
  if (w === 1366 || w === 1920) await p.screenshot({ path: path.join(SHOTS, `1-clockcard-${w}-${lang}-${compact ? 'compact' : 'normal'}.png`), clip: await p.evaluate(() => { const r = document.querySelector('.instrument-row').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }) });
  ok('1', `${lang} ${w}×${h} ${compact ? 'compact' : 'normal'}: dial ${r.dial}px fits the ${r.card}px card; time/date inside the border; no word split`, r.compact === compact && r.dialInside && !r.past.length && !r.split.length, JSON.stringify(r));
  await p.close();
}

/* ---------- 2. circles in one row; Ignore + Mark Complete below, right-aligned ---------- */
if (run('2')) for (const lang of LANGS) for (const [w, at] of [[1280, MID], [768, '2026-11-27T13:00:00+06:00'], [420, `${DAY}T22:00:00+06:00`], [1920, `${DAY}T22:00:00+06:00`]]) {
  const p = await open(b, { lang, w, h: 1000, at });
  const geo = sel => p.evaluate((sel, w) => [...document.querySelectorAll(sel)].map(card => {
    const ticks = [...card.querySelectorAll('.prayer-parts .part-tick i')].map(i => i.getBoundingClientRect());
    const ign = card.querySelector('.ignore-event')?.getBoundingClientRect(); const mark = card.querySelector('.mark-event-complete')?.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    return { n: ticks.length, oneRow: ticks.length < 2 || Math.max(...ticks.map(t => t.top + t.height / 2)) - Math.min(...ticks.map(t => t.top + t.height / 2)) < 6,
      below: !ticks.length || !mark || mark.top >= Math.max(...ticks.map(t => t.bottom)) - 1, ignoreLeft: !ign || !mark || ign.right <= mark.left + 1 || (w <= 520 && ign.bottom <= mark.top + 1),
      right: !mark || Math.abs(c.right - mark.right) < 40, inside: ticks.every(t => t.left >= c.left - 1 && t.right <= c.right + 1) };
  }), sel, w);
  const home = await geo('#liveEvents .live-event');
  ok('2', `${lang} ${w}px home: every card has its circles in one row, Ignore + Mark Complete below on the right`, home.length > 0 && home.every(x => x.oneRow && x.below && x.ignoreLeft && x.right && x.inside), JSON.stringify(home));
  await p.screenshot({ path: path.join(SHOTS, `2-home-${w}-${lang}.png`) });
  await p.evaluate(() => document.querySelector('[data-event-countdown]')?.click()); await sleep(1000);
  const cd = await geo('#eventCompletionCard');
  const card = await p.$('#eventCompletionCard'); if (card) await card.screenshot({ path: path.join(SHOTS, `2-completion-${w}-${lang}.png`) });
  ok('2', `${lang} ${w}px countdown page: "Completion & recording" circles in one row, buttons below on the right`, cd.length === 1 && cd.every(x => x.n > 0 && x.oneRow && x.below && x.ignoreLeft && x.inside), JSON.stringify(cd));
  noErrors(p, '2', `${lang} ${w}`);
  await p.close();
}

/* ---------- 3. Prayer record cards: equal heights, status at the bottom, Undo in the corner ---------- */
if (run('3')) for (const lang of LANGS) for (const w of [1280, 1920, 420]) {
  const hist = { [DAY]: { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, sunnah: { fajr_before: true, dhuhr_before: true }, voluntary: { duha: true, witr: true }, rakahs: { duha: 4, witr: 3 }, otherEntries: [{ at: 600, rakahs: 2 }], otherNafl: 2 } };
  const p = await open(b, { lang, w, h: 1000, at: `${NEXT}T14:00:00+06:00`, data: { history: hist } });
  await click(p, `[data-week-date="${DAY}"]`); await sleep(800);
  const r = await p.evaluate(() => [...document.querySelectorAll('#weeklyDayCards > .weekly-record-card')].map(c => {
    const cr = c.getBoundingClientRect(); const st = c.querySelector(':scope > .weekly-status')?.getBoundingClientRect(); const u = c.querySelector(':scope > .undo-corner')?.getBoundingClientRect();
    return { h: Math.round(cr.height), statusBottom: st ? Math.round(cr.bottom - st.bottom) : -1, gapToUndo: st && u ? Math.round(u.top - st.bottom) : 0, undoCorner: !u || (cr.right - u.right < 20 && cr.bottom - u.bottom < 20), undoBelow: !u || !st || u.top >= st.bottom - 2 };
  }));
  const kicker = await p.evaluate(() => document.querySelector('.rakah-total-kicker')?.textContent);
  await p.screenshot({ path: path.join(SHOTS, `3-record-${w}-${lang}.png`), fullPage: true });
  const heights = new Set(r.map(x => x.h));
  ok('3', `${lang} ${w}px: ${r.length} record cards${w > 700 ? ', all the same height' : ''}; status line at the bottom; Undo in the corner`, r.length >= 7 && (w < 700 || heights.size === 1) && r.every(x => x.statusBottom >= 0 && x.gapToUndo < 40 && x.undoCorner && x.undoBelow), JSON.stringify(r));
  ok('3', `${lang}: a past day's total is not labelled today`, kicker === (lang === 'bn' ? 'এই দিনে মোট' : 'THIS DAY'), kicker);
  noErrors(p, '3', `${lang} ${w}`);
  await p.close();
}

/* ---------- 4. astrolabe line and fonts ---------- */
if (run('4')) {
  for (const lang of LANGS) {
    const p = await open(b, { lang, w: 1280, h: 800, at: '2026-11-29T22:54:00+06:00' });
    const r = await p.evaluate(() => { const e = document.getElementById('skyPosition'); const s = getComputedStyle(e); return { t: e.textContent, ls: s.letterSpacing, tt: s.textTransform, ff: s.fontFamily, app: getComputedStyle(document.body).getPropertyValue('--app-font').trim() }; });
    const re = lang === 'en' ? /^Sun −?\d+° · Az \d+° · Moon −?\d+° · \d+% · [A-Z][a-z]+( [a-z]+)? · Noon \d\d:\d\d$/ : /^সূর্য −?[০-৯]+° · দিগন্ত [০-৯]+° · চাঁদ −?[০-৯]+° · [০-৯]+% · .+ · মধ্যাহ্ন [০-৯]{2}:[০-৯]{2}$/;
    ok('4', `${lang}: astrolabe line in sentence case with a true minus: "${r.t}"`, re.test(r.t) && !/-\d/.test(r.t), r.t);
    ok('4', `${lang}: letter spacing normal/0, no text-transform, the app font`, (r.ls === 'normal' || r.ls === '0px') && r.tt === 'none' && r.ff.replace(/[\s"]/g, '') === getFF(r), JSON.stringify(r));
    const el = await p.$('.astro-top'); if (el) await el.screenshot({ path: path.join(SHOTS, `4-astro-text-${lang}.png`) });
    await p.close();
  }
  // every font face loads (dev server or a built copy), and draws its own glyphs in EN and BN
  for (const lang of LANGS) {
    const p = await open(b, { lang, w: 1280, h: 800 });
    const r = await p.evaluate(async () => {
      const fams = [...new Set([...document.fonts].map(f => f.family.replace(/"/g, '')))];
      const out = [];
      for (const fam of fams) {
        const latinOnly = /Inter|Manrope|Outfit|Jakarta|Fraunces|Lato|Nunito|Source Sans|Plex|Lora|Ruqaa/.test(fam);
        const sample = /Ruqaa/.test(fam) ? 'الحمد لله' : latinOnly ? 'Sun 123 Waning' : 'সূর্য ১২৩ নামাজ';
        const loaded = await document.fonts.load(`16px "${fam}"`, sample).catch(() => []);
        const c = document.createElement('canvas').getContext('2d');
        c.font = `32px "${fam}", monospace`; const w1 = c.measureText(sample).width; c.font = '32px monospace'; const w2 = c.measureText(sample).width;
        out.push({ fam, loaded: loaded.length, own: Math.abs(w1 - w2) > 1 });
      }
      return out;
    });
    ok('4', `${lang}: all ${r.length} bundled font families load and draw their own glyphs`, r.length >= 21 && r.every(x => x.loaded > 0 && x.own), JSON.stringify(r.filter(x => !(x.loaded > 0 && x.own))));
    await p.close();
  }
  // the chosen font reaches the text, in both languages
  for (const [lang, font, family] of [['en', 'lora', 'Lora'], ['en', 'inter', 'Inter'], ['bn', 'kalpurush', 'Kalpurush'], ['bn', 'tiro', 'Tiro Bangla'], ['en', 'kalpurush', 'Kalpurush'], ['bn', 'manrope', 'Manrope']]) {
    const p = await open(b, { lang, w: 1280, h: 800, data: { font } });
    const r = await p.evaluate(() => ({ app: getComputedStyle(document.getElementById('liveClock')).fontFamily, pos: getComputedStyle(document.getElementById('skyPosition')).fontFamily }));
    ok('4', `${lang} font=${font}: the clock and the astrolabe line use ${family}`, r.app.replace(/"/g, '').startsWith(`${family},`) && r.pos.replace(/"/g, '').startsWith(`${family},`), JSON.stringify(r));
    await p.close();
  }
}
function getFF(r) { return r.app.replace(/[\s"]/g, ''); }

/* ---------- 5. recovered Sunnah / Nafl / voluntary show in the record at once ---------- */
if (run('5')) for (const lang of LANGS) {
  const bn = lang === 'bn';
  const p = await open(b, { lang, at: `${NEXT}T14:00:00+06:00`, data: { history: SEALED } });
  let opts = await holdRecovery(p);
  await pickRecovery(p, `parts|isha|${DAY}`); await sleep(900);
  const clicked = await p.evaluate(async () => { let n = 0; for (let i = 0; i < 4; i++) { const t = document.querySelector('#liveEvents .recovery-event .part-tick:not(.done):not(.fard)'); if (!t) break; t.click(); n++; await new Promise(r => setTimeout(r, 300)); } return n; });
  let r = await rec(p);
  ok('5', `${lang}: ticking the recovered Isha Sunnah/Nafl saves them to the record at once (no Mark Complete), marked late`, clicked >= 2 && r.sunnah?.isha_after && r.nafl?.isha_nafl && r.late?.['sunnah:isha_after'] && r.late?.['nafl:isha_nafl'], JSON.stringify({ clicked, s: r.sunnah, n: r.nafl, late: r.late }));
  // take back one while the recovery is open
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event .part-tick.nafl.done')?.click()); await sleep(400);
  const r2 = await rec(p);
  ok('5', `${lang}: a tick saved by this recovery can be taken back on the same card`, Object.keys(r2.nafl || {}).length === Object.keys(r.nafl || {}).length - 1, JSON.stringify(r2.nafl));
  // shows in the record page right away (card still open)
  await click(p, `[data-week-date="${DAY}"]`); await sleep(700);
  const page = await p.evaluate(() => document.querySelector('#weeklyDayCards [data-week-prayer="isha"]')?.innerText || '');
  ok('5', `${lang}: the Prayer record page lists the recovered Sunnah with "${bn ? 'সময়ের পরে রেকর্ড' : 'recorded after its time'}"`, /Sunnah|সুন্নাত/.test(page) && page.includes(bn ? 'সময়ের পরে রেকর্ড' : 'recorded after its time'), page.slice(0, 300));
  const week = await p.evaluate(d => document.querySelector(`[data-week-date="${d}"]`)?.getAttribute('aria-label') || '', DAY);
  await click(p, '#weeklyDayBack'); await sleep(600);
  const week2 = await p.evaluate(d => document.querySelector(`[data-week-date="${d}"]`)?.getAttribute('aria-label') || '', DAY);
  ok('5', `${lang}: the week view counts it (${week2})`, /Sunnah [1-9]|সুন্নাত [১-৯]/.test(week2), week2 + ' | ' + week);
  // voluntary: Duha ticks saved at once; restart keeps them even without Mark Complete
  opts = await holdRecovery(p);
  await pickRecovery(p, `voluntary|duha|${DAY}`); await sleep(900);
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event [data-vol-tick]')?.click()); await sleep(400);
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(1200);
  r = await rec(p);
  ok('5', `${lang}: a recovered Duha tick is in the record (2 rak‘ahs, late) and survives a restart without Mark Complete`, r.voluntary?.duha === true && r.rakahs?.duha === 2 && r.late?.['voluntary:duha'] === true, JSON.stringify({ v: r.voluntary, k: r.rakahs, late: r.late }));
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event .mark-event-complete')?.click()); await sleep(700);
  r = await rec(p);
  const stillOpen = await p.evaluate(() => [...document.querySelectorAll('#liveEvents .recovery-event')].filter(e => e.querySelector('[data-vol-tick]')).map(e => e.textContent.trim().slice(0, 60))); // the Isha parts card opened above stays until its own Mark Complete
  ok('5', `${lang}: Mark Complete closes the recovered card and keeps what was saved`, r.closed?.['voluntary:duha'] && r.rakahs?.duha === 2 && !stillOpen.length, JSON.stringify({ closed: r.closed, rakahs: r.rakahs, stillOpen }));
  // Other voluntary prayers: +2 saved at once
  opts = await holdRecovery(p);
  const otherId = opts.find(o => o.startsWith('other|') && o.endsWith(DAY));
  await pickRecovery(p, otherId); await sleep(900);
  await click(p, '#liveEvents [data-other-recovery-add]'); await sleep(300);
  await click(p, '#liveEvents [data-other-recovery-add]'); await sleep(300);
  r = await rec(p);
  ok('5', `${lang}: "+2 rak‘ahs" on a recovered Other voluntary card saves 4 rak‘ahs at once, marked late`, r.otherNafl === 4 && (r.otherEntries || []).length === 1 && r.late?.['voluntary:other_nafl'], JSON.stringify({ o: r.otherNafl, e: r.otherEntries }));
  await click(p, '#liveEvents [data-other-recovery-complete]'); await sleep(600);
  r = await rec(p);
  ok('5', `${lang}: Mark Complete there does not add the rak‘ahs twice`, r.otherNafl === 4 && (r.otherEntries || []).length === 1, JSON.stringify({ o: r.otherNafl, e: r.otherEntries }));
  noErrors(p, '5', lang);
  await p.close();
  // today's Fard closed by Mark Complete without its Sunnah: recovery now offers its parts
  const q = await open(b, { lang, at: `${NEXT}T09:00:00+06:00`, data: { history: { [DAY]: SEALED[DAY], [NEXT]: { fard: { fajr: true }, closed: { 'fard:fajr': true } } } } });
  opts = await holdRecovery(q);
  ok('5', `${lang}: recovery offers the Sunnah of today's Fajr once its card is closed`, opts.includes(`parts|fajr|${NEXT}`), opts.filter(o => o.includes(NEXT)).join(','));
  await pickRecovery(q, `parts|fajr|${NEXT}`); await sleep(900);
  await expandHomeCards(q); // [changed in v3.0.9 item 5]
  await q.evaluate(() => document.querySelector('#liveEvents .recovery-event .part-tick.sunnah')?.click()); await sleep(400);
  r = await rec(q, NEXT);
  ok('5', `${lang}: and the Fajr Sunnah is recorded at once, marked late`, r.sunnah?.fajr_before === true && r.late?.['sunnah:fajr_before'] === true, JSON.stringify(r));
  noErrors(q, '5', `${lang} today`);
  await q.close();
}

/* ---------- 6. the kernel is joined from two parts and checked ---------- */
if (run('6')) {
  const q = await open(b, { lang: 'en', at: '2026-11-29T22:54:00+06:00' });
  // the app's own module instance (the dev server may add ?t=… after an edit), so its ready flag is the app's
  const engineUrl = () => performance.getEntriesByType('resource').map(e => e.name).find(n => /\/src\/moon-engine\.js(\?|$)/.test(n)) || '/src/moon-engine.js';
  await q.waitForFunction(async src => { const E = await import(new Function('return ' + src)()()); return E.ephemerisReady(); }, { timeout: 30000, polling: 500 }, engineUrl.toString()).catch(() => {});
  const r = await q.evaluate(async src => {
    const E = await import(new Function('return ' + src)()());
    const lab = document.getElementById('hijriSourceLabel');
    return { ready: E.ephemerisReady(), label: lab && !lab.hidden ? lab.textContent : '', parts: E.KERNEL_PARTS.map(x => x.path), resources: performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(n => /de442s/.test(n)) };
  }, engineUrl.toString());
  ok('6', 'the app joins part1 + part2, checks length and SHA-256, and uses the precise kernel (crescent label shown)', r.ready && !!r.label && r.resources.includes('/ephemeris/part1/de442s.bsp.001') && r.resources.includes('/ephemeris/part2/de442s.bsp.002') && !r.resources.includes('/ephemeris/de442s.bsp'), JSON.stringify(r));
  const bad = await q.evaluate(async () => {
    const E = await import('/src/moon-engine.js');
    const a = new Uint8Array(E.KERNEL_PARTS[0].bytes), c = new Uint8Array(E.KERNEL_PARTS[1].bytes);
    const joined = E.joinKernelParts([a.buffer, c.buffer]);
    return { len: joined?.byteLength, hashOk: (await E.sha256Hex(joined)) === E.KERNEL_SHA256 };
  });
  ok('6', 'a joined file with the right length but wrong bytes fails the SHA-256 check', bad.len === 32701440 && bad.hashOk === false, JSON.stringify(bad));
  noErrors(q, '6', 'kernel');
  await q.close();
}

/* ---------- 7. version ---------- */
if (run('7')) for (const lang of LANGS) {
  const p = await open(b, { lang });
  const v = await p.evaluate(() => document.getElementById('appVersionLabel')?.textContent.trim());
  ok('7', `${lang}: version label ${lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'}`, v === (lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'), v);
  await p.close();
}

/* ---------- 8. Ignore plays the tick reversed; silent when sounds are off ---------- */
if (run('8')) for (const lang of LANGS) for (const sound of [true, false]) {
  const q = await openRaw(b, { lang, at: MID, data: { theme: 'Pearl Mint', sound, tickSound: true } });
  await q.evaluate(() => {
    window.__played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      const d = this.buffer?.getChannelData(0);
      // only what reaches the speakers (the offline render that builds the reversed tick has its own sources)
      if (d && d.length > 1000 && !(this.context instanceof OfflineAudioContext)) { const n = d.length, k = Math.floor(n / 5); const rms = (s, e) => Math.sqrt(d.slice(s, e).reduce((t, v) => t + v * v, 0) / (e - s)); window.__played.push({ n, head: rms(0, k), tail: rms(n - k, n) }); }
      return start.apply(this, a);
    };
  });
  await q.evaluate(() => document.querySelector('#liveEvents .live-event:not(.late-event) .ignore-event')?.click());
  await sleep(1200);
  const played = await q.evaluate(() => window.__played);
  if (sound) ok('8', `${lang}: pressing Ignore plays one reversed tick (quiet start, loud end: head ${played[0]?.head.toExponential(2)} < tail ${played[0]?.tail.toExponential(2)})`, played.length === 1 && played[0].tail > played[0].head * 3, JSON.stringify(played));
  else ok('8', `${lang}: with sounds off, Ignore is silent`, played.length === 0, JSON.stringify(played));
  ok('8', `${lang}: Ignore still hides the card (sound ${sound ? 'on' : 'off'})`, (await rec(q)).ignored?.['fard:dhuhr'] === true);
  noErrors(q, '8', `${lang} sound ${sound}`);
  await q.close();
}

/* ---------- S. item 9 polish sweep ---------- */
const VIEWS = {
  home: { main: 'homeView', go: async () => {} },
  countdown: { main: 'countdownView', go: async p => { if (!(await click(p, '#liveEvents [data-event-countdown]'))) await click(p, '#nextCountdownOpen'); await sleep(900); }, back: '#countdownBack' },
  clock: { main: 'timeView', go: async p => { await click(p, '#analogClockButton'); await sleep(1300); }, back: '#timeBack' },
  astro: { main: 'astroView', go: async p => { await p.evaluate(() => document.getElementById('astroStage').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(1300); }, back: '#astroBack' },
  settings: { main: 'settingsView', go: async p => { await click(p, '#settingsToggle'); await sleep(700); }, back: '#settingsToggle' },
  record: { main: 'weeklyDayView', go: async p => { await click(p, '[data-week-date="2026-11-26"]'); await sleep(700); }, back: '#weeklyDayBack' },
  prayer: { main: 'prayerView', go: async p => { if (!(await click(p, '[data-live-description]'))) await click(p, '[data-card-info]'); await sleep(700); }, back: '#prayerBack' }
};
const SWEEP_AT = '2026-11-27T13:00:00+06:00'; // Friday, Jumu'ah/Dhuhr open, Duha ended
const SWEEP_HIST = { '2026-11-26': { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, sunnah: { fajr_before: true, dhuhr_before: true, dhuhr_after: true, maghrib_after: true }, nafl: { isha_nafl: true }, voluntary: { duha: true, witr: true, tahajjud: true }, rakahs: { duha: 4, witr: 3, tahajjud: 8 }, late: { 'sunnah:maghrib_after': true }, otherEntries: [{ at: 600, rakahs: 2 }], otherNafl: 2 }, '2026-11-27': { fard: { fajr: true }, sunnah: { fajr_before: true } } };
const findings = [];
async function sweepConfig(cfg, views) {
  const { w, h, lang, compact, theme, font } = cfg;
  const p = await open(b, { lang, w, h, at: SWEEP_AT, data: { compact, theme, font, history: SWEEP_HIST } });
  for (const v of views) {
    const view = VIEWS[v];
    await view.go(p);
    await sleep(250);
    const tag = `${v}-${w}-${lang}-${compact ? 'c' : 'n'}-${theme.replace(/\s/g, '')}-${font}`;
    let shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main);
    if (!shown) { await sleep(700); await view.go(p); await sleep(400); shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main); } // one retry after a view change
    if (!shown) { findings.push({ cfg: tag, type: 'nav', what: `view ${v} did not open` }); continue; }
    const f = await p.evaluate(layoutChecks, view.main);
    const measured = await pixelContrastAll(p, f).catch(e => { console.log('pixelContrast error', e.message); return new Map(); });
    for (const x of f) {
      if (x.type === 'contrast') { // re-measured from real pixels; the style estimate is only a filter
        const px = measured.get(x);
        if (px == null || px >= 3) continue; // 3:1 floor for every text (WCAG large-text level; muted secondary text may sit below 4.5:1)
        x.what = `${px.toFixed(2)}:1 measured${x.big ? ' (large)' : ''}`;
      }
      delete x.box; delete x.cIndex; delete x.big;
      findings.push({ cfg: tag, ...x });
    }
    await p.screenshot({ path: path.join(SHOTS, `S-${tag}.jpg`), type: 'jpeg', quality: 55, fullPage: true });
    if (view.back) { await click(p, view.back); await sleep(500); }
  }
  for (const e of p.errs) findings.push({ cfg: `${w}-${lang}-${theme}-${font}`, type: 'pageerror', what: e });
  await p.close();
}
if (run('S')) {
  const quick = process.env.SWEEP === 'quick';
  const WIDTHS = [[420, 860], [768, 1000], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];
  const DARK = ['Obsidian', 'Midnight', 'Forest', 'Burgundy', 'Graphite', 'Desert Night', 'Indigo Dusk', 'Emerald Night', 'Charcoal Copper', 'Deep Plum'];
  const LIGHT = ['Porcelain', 'Ivory', 'Mist Blue', 'Sage', 'Rose', 'Sandstone', 'Pearl Mint', 'Linen', 'Dawn Peach', 'Sky Lilac'];
  const EN_F = ['system', 'inter', 'manrope', 'outfit', 'jakarta', 'fraunces', 'lato', 'nunito', 'sourcesans', 'plex', 'lora'];
  const BN_F = ['system', 'hind', 'notosans', 'notoserif', 'anek', 'tiro', 'kalpurush', 'siyam', 'solaiman', 'bornomala', 'adorsho'];
  const configs = [];
  // A: every view × every width × compact on/off × EN/BN (dark and light alternate)
  let i = 0;
  for (const [w, h] of (quick ? [WIDTHS[0], WIDTHS[3], WIDTHS[5]] : WIDTHS)) for (const compact of [false, true]) for (const lang of LANGS) {
    configs.push({ cfg: { w, h, lang, compact, theme: i % 2 ? 'Obsidian' : 'Pearl Mint', font: 'system' }, views: Object.keys(VIEWS) }); i++;
  }
  // B: every font, in the language it is for and the other one, on the busiest views at rotating widths
  if (!quick) {
    EN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[k % 7]), lang: 'en', compact: !!(k % 2), theme: k % 2 ? 'Midnight' : 'Ivory', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    BN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[(k + 3) % 7]), lang: 'bn', compact: !!(k % 2), theme: k % 2 ? 'Sage' : 'Forest', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    [['en', 'kalpurush'], ['bn', 'lora'], ['bn', 'inter']].forEach(([lang, font], k) => configs.push({ cfg: { ...obj(WIDTHS[k * 2]), lang, compact: false, theme: 'Graphite', font }, views: ['home', 'clock'] }));
    // C: every theme (contrast), home + clock + astro + settings
    [...DARK, ...LIGHT].forEach((theme, k) => configs.push({ cfg: { ...obj(WIDTHS[[3, 0, 5, 1, 6][k % 5]]), lang: k % 2 ? 'bn' : 'en', compact: !!(k % 3 === 0), theme, font: k % 2 ? BN_F[k % 11] : EN_F[k % 11] }, views: ['home', 'clock', 'astro', 'settings', 'record'] }));
  }
  function obj([w, h]) { return { w, h }; }
  let shots = 0;
  for (const { cfg, views } of configs) { await sweepConfig(cfg, views); shots += views.length; }
  fs.writeFileSync(path.join(SHOTS, 'S-findings.json'), JSON.stringify(findings, null, 1));
  const by = {}; for (const f of findings) by[f.type] = (by[f.type] || 0) + 1;
  // unique findings (same type + element + text) across configurations
  const uniq = new Map(); for (const f of findings) { const k = `${f.type}|${f.sel}|${f.what.replace(/\d+(\.\d+)?/g, '#')}|${f.text || ''}`; if (!uniq.has(k)) uniq.set(k, { ...f, n: 0 }); uniq.get(k).n++; }
  fs.writeFileSync(path.join(SHOTS, 'S-unique.txt'), [...uniq.values()].map(f => `${f.type}\t×${f.n}\t${f.sel}\t${f.what}\t${f.text || ''}\t(e.g. ${f.cfg})`).join('\n'));
  console.log(`SWEEP ${configs.length} configurations, ${shots} views/screenshots; findings ${JSON.stringify(by)}; unique ${uniq.size}`);
  for (const type of ['overflow', 'clip', 'midword', 'outside', 'contrast', 'nav', 'pageerror']) {
    const list = findings.filter(f => f.type === type);
    ok('S', `sweep: no ${type} findings in ${shots} views`, list.length === 0, [...new Set(list.map(f => `${f.sel} ${f.what} "${f.text || ''}" @${f.cfg}`))].slice(0, 6).join(' | '));
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
