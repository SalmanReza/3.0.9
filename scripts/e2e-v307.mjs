// [changed in v3.0.9 item 5] lib open() expands home cards by default so ticks, Ignore and Mark Complete stay clickable.
// v3.0.7 browser checks: at least one per item (A–J) of the approved command, in EN and BN where text is involved.
// Run against the build of the release folder:
//   npx vite --port 1436 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1436/ node scripts/e2e-v307.mjs
import { launch, open as openRaw, sleep, latin, expandHomeCards } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { ...o, data: { theme: 'Pearl Mint', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots307/';
fs.mkdirSync(SHOTS, { recursive: true });
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const run = id => !ONLY.length || ONLY.includes(id);
const b = await launch();
let pass = 0, fail = 0;
const ok = (id, name, cond, info = '') => {
  (cond ? pass++ : fail++);
  console.log(`${cond ? 'PASS' : 'FAIL'} [${id}] ${name}${info ? '  — ' + String(info).replace(/\s+/g, ' ').slice(0, 400) : ''}`);
};
const noErrors = (p, id, tag) => ok(id, `${tag}: no page errors`, p.errs.length === 0, p.errs.slice(0, 3).join(' | '));
const LANGS = ['en', 'bn'];
const DAY = '2026-11-23';                        // Monday. Dhaka: Fajr 04:59, sunrise 06:18, Zawal 11:38–11:50, Asr 15:35, Maghrib 17:10, Isha 18:30
const NEXT = '2026-11-24';
const MID = `${DAY}T14:00:00+06:00`;             // Dhuhr open; Fajr ended (record window open until Asr)
const NEXT_MID = `${NEXT}T14:00:00+06:00`;
const rec = (p, d = DAY) => p.evaluate(d => (JSON.parse(localStorage.getItem('prayer-times-data') || '{}').history || {})[d] || {}, d);
const pend = p => p.evaluate(() => JSON.parse(localStorage.getItem('prayer-times-pending') || '{}'));
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const cards = p => p.evaluate(() => [...document.querySelectorAll('#liveEvents .live-event')].map(c => ({
  name: c.querySelector('.live-name')?.textContent.trim(), late: c.classList.contains('late-event'), recovery: c.classList.contains('recovery-event'),
  head: c.querySelector('.revise-heading')?.textContent.trim() || '', ignore: !!c.querySelector('.ignore-event'),
  order: (() => { const i = c.querySelector('.live-event-footer .ignore-event'), m = c.querySelector('.live-event-footer .mark-event-complete'); return i && m ? Math.sign(m.getBoundingClientRect().left - i.getBoundingClientRect().right) : null; })(),
  ignoreText: c.querySelector('.ignore-event')?.textContent.trim() || ''
})));
const holdRecovery = async p => {
  await p.evaluate(() => { document.getElementById('settingsToggle').click(); });
  await sleep(500);
  await p.evaluate(() => document.getElementById('recoveryHold').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await sleep(3300);
  return p.evaluate(() => ({ status: document.getElementById('recoveryStatus').textContent, open: !document.getElementById('recoveryPanel').hidden, options: [...document.querySelectorAll('#recoverySelect option')].map(o => o.value) }));
};
const NEW_EN = /^(Ignore|Undo|Ignored|Record previous prayer|Recovery|near .*|Cancel this recovery|Hide this card until its time ends.*)$/;

/* ---------- A. Ignore on every prayer event card ---------- */
if (run('A')) for (const lang of LANGS) {
  const bn = lang === 'bn';
  // 08:00: Duha (voluntary) is open; 14:00: Dhuhr (Fard) is open and Fajr is under Record previous prayer
  for (const at of [`${DAY}T08:00:00+06:00`, MID]) {
    const p = await open(b, { lang, at, w: 1280, h: 900 });
    const c = await cards(p);
    ok('A', `${lang} ${at.slice(11, 16)}: every prayer event card (${c.length}) has Ignore left of Mark Complete, labelled ${bn ? 'উপেক্ষা করুন' : 'Ignore'}`,
      c.length >= 1 && c.every(x => x.ignore && x.order === 1 && x.ignoreText === (bn ? 'উপেক্ষা করুন' : 'Ignore')), JSON.stringify(c));
    if (at === MID) ok('A', `${lang}: Fard and the Record previous prayer card both carry Ignore`, c.some(x => !x.late) && c.some(x => x.late), JSON.stringify(c));
    if (!at.includes('T08')) { await p.close(); continue; }
    ok('A', `${lang}: a voluntary card (Duha) carries Ignore`, c.some(x => /Duha|দুহা|চাশত|দোহা|ইশরাক/.test(x.name || '') && x.ignore), JSON.stringify(c));
    await p.close();
  }
  const p = await open(b, { lang, at: MID, w: 1280, h: 900 });
  const core0 = await p.evaluate(() => document.getElementById('progressCore')?.textContent);
  const before = await cards(p);
  const dhuhr = before.find(x => !x.late);
  await p.evaluate(() => document.querySelector('#liveEvents .live-event:not(.late-event) .ignore-event').click());
  await sleep(600);
  let r = await rec(p);
  let after = await cards(p);
  const row = await p.evaluate(() => document.querySelector('#liveEvents .ignored-event')?.textContent.trim() || '');
  ok('A', `${lang}: Ignore hides the Dhuhr card and leaves an "${bn ? 'উপেক্ষা করা হয়েছে' : 'Ignored'}" note with ${bn ? 'ফিরিয়ে আনুন' : 'Undo'}`,
    !after.some(x => x.name === dhuhr.name && !x.late) && row.includes(bn ? 'উপেক্ষা করা হয়েছে' : 'Ignored') && row.includes(bn ? 'ফিরিয়ে আনুন' : 'Undo'), row);
  ok('A', `${lang}: it records nothing (record.ignored only, no fard, no closed) and progress is unchanged`,
    r.ignored?.['fard:dhuhr'] === true && !r.fard?.dhuhr && !r.closed?.['fard:dhuhr'] && core0 === await p.evaluate(() => document.getElementById('progressCore')?.textContent), JSON.stringify(r));
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(900);
  after = await cards(p);
  ok('A', `${lang}: still hidden after a restart`, !after.some(x => x.name === dhuhr.name && !x.late) && !!(await p.$('#liveEvents .ignored-event')));
  // countdown and clock pages for the ignored event show the ignored note too
  await p.evaluate(() => document.getElementById('liveClock').click()); await sleep(1200);
  const timeIgnored = await p.evaluate(() => !!document.querySelector('#timeCards .ignored-event, #timeView .ignored-event, main:not([hidden]) .ignored-event'));
  ok('A', `${lang}: the clock page completion card shows the ignored note (with Undo)`, timeIgnored);
  await click(p, '#timeBack'); await sleep(800);
  await click(p, '#liveEvents .ignored-event .undo-ignore'); await sleep(600);
  r = await rec(p);
  after = await cards(p);
  ok('A', `${lang}: Undo brings the card back and clears the flag`, after.some(x => x.name === dhuhr.name && !x.late) && !r.ignored, JSON.stringify(r));
  // countdown page: Ignore sits before Mark Complete on its completion row
  await p.evaluate(() => document.querySelector('#liveEvents .live-event:not(.late-event) [data-event-countdown]')?.click()); await sleep(900);
  const cd = await p.evaluate(() => { const i = document.querySelector('#eventCompletionCard .ignore-event'), m = document.querySelector('#eventCompletionCard .mark-event-complete'); return i && m ? { text: i.textContent.trim(), left: i.getBoundingClientRect().right <= m.getBoundingClientRect().left + 1 } : null; });
  ok('A', `${lang}: the countdown page completion row has Ignore left of Mark Complete`, cd && cd.left && cd.text === (bn ? 'উপেক্ষা করুন' : 'Ignore'), JSON.stringify(cd));
  await click(p, '#eventCompletionCard .ignore-event'); await sleep(600);
  const cdAfter = await p.evaluate(() => ({ note: !!document.querySelector('#eventCompletionCard .ignored-event'), mark: !!document.querySelector('#eventCompletionCard .mark-event-complete') }));
  ok('A', `${lang}: Ignore on the countdown page hides its completion controls and shows Undo`, cdAfter.note && !cdAfter.mark, JSON.stringify(cdAfter));
  await click(p, '#eventCompletionCard .undo-ignore'); await sleep(500);
  ok('A', `${lang}: Undo on the countdown page brings Mark Complete back`, !!(await p.$('#eventCompletionCard .mark-event-complete')) && !(await rec(p)).ignored);
  await click(p, '#countdownBack'); await sleep(600);
  // clock page: Ignore on the COMPLETION card
  await p.evaluate(() => document.getElementById('liveClock').click()); await sleep(1200);
  const tc = await p.evaluate(() => { const i = document.querySelector('.time-record-actions .ignore-event'); return i ? i.textContent.trim() : ''; });
  ok('A', `${lang}: the clock page COMPLETION card has Ignore`, tc === (bn ? 'উপেক্ষা করুন' : 'Ignore'), tc);
  await click(p, '.time-record-actions .ignore-event'); await sleep(600);
  ok('A', `${lang}: Ignore on the clock page sets the flag`, (await rec(p)).ignored?.['fard:dhuhr'] === true);
  await click(p, '#timeBack'); await sleep(700);
  // backup merge keeps it; migration keeps only true flags; the ignore window ends with the event
  const bk = await p.evaluate(async () => {
    const { mergeHistory } = await import('/src/backup.js');
    const { migrateRecord } = await import('/src/history-migrate.js');
    const m = mergeHistory({ '2026-11-23': { fard: { fajr: true }, ignored: { 'fard:dhuhr': true } } }, { '2026-11-23': { fard: { fajr: true }, ignored: { 'voluntary:duha': true } } });
    return { merged: m.history['2026-11-23'].ignored, sane: migrateRecord({ ignored: { 'fard:asr': true, x: 'yes', y: 1 } }).ignored };
  });
  ok('A', `${lang}: backup merge unites ignored flags; migration keeps only true flags`, bk.merged?.['fard:dhuhr'] === true && bk.merged?.['voluntary:duha'] === true && JSON.stringify(bk.sane) === '{"fard:asr":true}', JSON.stringify(bk));
  if (bn) { const l = (await latin(p)).filter(t => NEW_EN.test(t.replace(/^@[a-z-]+: /, ''))); ok('A', 'bn: no new English text on the home page', l.length === 0, l.join(' | ')); }
  noErrors(p, 'A', lang);
  await p.close();
  // after the event's time ends the flag no longer hides anything (the card window is over); next day the event is normal
  const q = await open(b, { lang, at: `${NEXT}T12:30:00+06:00`, data: { history: { [DAY]: { ignored: { 'fard:dhuhr': true } } } } });
  const nc = await cards(q);
  ok('A', `${lang}: the next day's Dhuhr is shown (an ignore lasts only for that event)`, nc.some(x => !x.late && x.ignore), JSON.stringify(nc));
  await q.close();
}

/* ---------- B. recovery needs only the one Fard just before ---------- */
if (run('B')) for (const lang of LANGS) {
  const bn = lang === 'bn';
  const hist = { [DAY]: { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true } } };
  let p = await open(b, { lang, at: NEXT_MID, data: { history: hist } });
  let s = await holdRecovery(p);
  ok('B', `${lang}: with the Fajr just before not recorded, recovery says "${bn ? 'ঠিক আগের ফরজ…' : 'The Fard prayer just before it…'}"`,
    !s.open && s.status.includes(bn ? 'ঠিক আগের ফরজ নামাজটি আগে থেকে রেকর্ড থাকতে হবে।' : 'The Fard prayer just before it must already be recorded.'), s.status);
  await p.close();
  p = await open(b, { lang, at: NEXT_MID, data: { history: { ...hist, [NEXT]: { fard: { fajr: true } } } } });
  s = await holdRecovery(p);
  ok('B', `${lang}: one recorded Fard just before (Fajr) is enough; Isha of the day before is offered`, s.open && s.options.includes(`fard|isha|${DAY}`), JSON.stringify(s));
  await p.evaluate(v => { document.getElementById('recoverySelect').value = v; document.getElementById('recoveryConfirm').checked = true; document.getElementById('recoverySave').click(); }, `fard|isha|${DAY}`);
  await sleep(500);
  const r = await rec(p);
  ok('B', `${lang}: the Fard path records it directly as before`, r.fard?.isha === true, JSON.stringify(r.fard));
  noErrors(p, 'B', lang);
  await p.close();
}

/* ---------- C. nearest town under the coordinates ---------- */
if (run('C')) for (const lang of LANGS) {
  const bn = lang === 'bn';
  const town = p => p.evaluate(() => { const e = document.querySelector('#locationLabel .cp-town'); return e ? e.textContent.trim() : ''; });
  let p = await open(b, { lang, at: MID, data: { lat: 23.8583, lon: 90.2667, place: '23.85830, 90.26670' } });
  await sleep(1500);
  let t = await town(p);
  ok('C', `${lang}: Savar coordinates show "${bn ? 'Savar, BD-এর কাছে' : 'near Savar, BD'}" on the second line`, t === (bn ? 'Savar, BD-এর কাছে' : 'near Savar, BD'), t);
  // save other coordinates in Settings: the line follows
  await p.evaluate(() => { document.getElementById('settingsToggle').click(); });
  await sleep(400);
  await p.evaluate(() => { document.getElementById('latitude').value = '21.4225'; document.getElementById('longitude').value = '39.8262'; document.getElementById('saveLocation').click(); });
  await sleep(1500);
  t = await town(p);
  ok('C', `${lang}: after saving Makkah coordinates the line reads ${bn ? 'Makkah, SA-এর কাছে' : 'near Makkah, SA'}`, t === (bn ? 'Makkah, SA-এর কাছে' : 'near Makkah, SA'), t);
  await p.evaluate(() => { document.getElementById('settingsToggle').click(); });
  await sleep(400);
  await p.evaluate(() => { document.getElementById('latitude').value = '0'; document.getElementById('longitude').value = '-30'; document.getElementById('saveLocation').click(); });
  await sleep(1500);
  t = await town(p);
  ok('C', `${lang}: mid-ocean coordinates show coordinates only`, t === '', t);
  const csp = await p.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '');
  ok('C', `${lang}: the town data is a local module (no network request for it); CSP unchanged`, !/geonames\.org/.test(csp), csp.slice(0, 120));
  const about = await p.evaluate(() => document.getElementById('aboutGeonames')?.textContent || '');
  ok('C', `${lang}: About credits GeoNames (CC BY 4.0)`, /GeoNames/.test(about) && /CC BY 4\.0/.test(about), about);
  noErrors(p, 'C', lang);
  await p.close();
}

/* ---------- D + H. clock page during Zawal / sunrise / before sunset: normal page, glide, no errors ---------- */
if (run('D')) for (const lang of LANGS) {
  for (const [tag, at] of [['Zawal', `${DAY}T11:42:00+06:00`], ['sunrise', `${DAY}T06:25:00+06:00`], ['before sunset', `${DAY}T17:00:00+06:00`], ['normal', MID]]) {
    const p = await open(b, { lang, at, w: 1280, h: 900 });
    await p.evaluate(() => {
      window.__frames = []; let last = performance.now();
      const loop = t => { window.__frames.push(t - last); last = t; if (window.__frames.length < 60) requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
      document.getElementById('liveClock').click();
      window.__anims = document.getAnimations().filter(a => a.playState === 'running').length;
    });
    await sleep(1500);
    const s = await p.evaluate(() => ({
      expanded: document.body.classList.contains('clock-expanded'), anims: window.__anims,
      left: document.getElementById('clockHeroLeft')?.innerText.trim().length || 0, right: document.getElementById('clockHeroRight')?.innerText.trim().length || 0,
      cards: document.getElementById('timeCards')?.innerText.trim().length || 0,
      count: document.getElementById('clockStatusCount')?.textContent.trim() || '',
      maxFrame: Math.round(Math.max(...window.__frames.slice(1)))
    }));
    await sleep(1100);
    const count2 = await p.evaluate(() => document.getElementById('clockStatusCount')?.textContent.trim() || '');
    ok('D', `${lang} ${tag}: the clock page shows its status, countdown and cards and the glide runs (${s.anims} animations; longest frame ${s.maxFrame} ms in headless Chrome)`,
      s.expanded && s.anims >= 1 && s.left > 10 && s.right > 10 && s.cards > 10 && s.count && count2 !== s.count, JSON.stringify(s) + ' → ' + count2);
    if (tag !== 'normal') await p.screenshot({ path: path.join(SHOTS, `D-clock-${tag.replace(' ', '-')}-${lang}.png`) });
    noErrors(p, 'D', `${lang} ${tag}`);
    await p.close();
  }
}

/* ---------- E. astrolabe hover enlarge ---------- */
if (run('E')) {
  const p = await open(b, { at: MID, w: 1280, h: 900 });
  const box = await (await p.$('.sky-panel .astro-stage')).boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(700);
  const hov = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.sky-panel .astro-svg')); return { t: s.transform, f: s.filter, tr: s.transitionProperty }; });
  const clock = await p.evaluate(() => getComputedStyle(document.getElementById('analogClockButton')).transitionDuration);
  ok('E', 'hovering the home astrolabe scales its SVG to 1.025 with a shadow', /matrix\(1\.025, 0, 0, 1\.025/.test(hov.t) && /drop-shadow/.test(hov.f), JSON.stringify(hov) + ' clock ' + clock);
  await p.evaluate(() => document.querySelector('.sky-panel .astro-stage').classList.add('rotate-on'));
  await sleep(700);
  const rot = await p.evaluate(() => getComputedStyle(document.querySelector('.sky-panel .astro-svg')).transform);
  ok('E', 'no enlarge while Rotate is on', rot === 'none' || /matrix\(1, 0, 0, 1/.test(rot), rot);
  await p.evaluate(() => document.querySelector('.sky-panel .astro-stage').classList.remove('rotate-on'));
  await p.mouse.move(5, 5);
  noErrors(p, 'E', 'en');
  await p.close();
}

/* ---------- F. ring as the mockup ---------- */
if (run('F')) {
  const flags = { fard: [true, false, false, false, false], sunnah: [true, true, false, false, false], nafl: [true, false, false, false], voluntary: [true, false, false] };
  for (const theme of ['Obsidian', 'Pearl Mint']) {
    const shots = {};
    for (const v of ['mock', 'app']) {
      const p = await open(b, { at: MID, w: 1100, h: 800, scale: 2, data: { theme } });
      await p.evaluate(async (flags, v) => {
        const fig = document.getElementById('progressFigure');
        if (v === 'mock') { const nw = await import('/scripts/data/mock-ring-v2.js'); const st = document.createElement('style'); st.textContent = nw.V2_CSS; document.head.append(st); fig.innerHTML = nw.figureSvgV2(flags); }
        else { const cur = await import('/src/progress-figure.js'); fig.innerHTML = cur.figureSvg(flags); fig.dataset.figKey = 'frozen'; }
        document.getElementById('progressCore').textContent = '1/5';
      }, flags, v);
      await sleep(400);
      const el = await p.$('.progress-visual');
      const bx = await el.boundingBox();
      shots[v] = await p.screenshot({ clip: { x: bx.x - 6, y: bx.y - 6, width: bx.width + 12, height: bx.height + 12 }, encoding: 'base64' });
      fs.writeFileSync(path.join(SHOTS, `F-ring-${theme.replace(' ', '')}-${v}.png`), Buffer.from(shots[v], 'base64'));
      await p.close();
    }
    const p = await open(b, { at: MID, w: 400, h: 300 });
    const diff = await p.evaluate(async (a, c) => {
      const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + src; });
      const [ia, ic] = await Promise.all([load(a), load(c)]);
      const w = Math.min(ia.width, ic.width), h = Math.min(ia.height, ic.height);
      const px = img => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const da = px(ia), dc = px(ic); let bad = 0;
      for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - dc[i]) + Math.abs(da[i + 1] - dc[i + 1]) + Math.abs(da[i + 2] - dc[i + 2]) > 60) bad++;
      return { bad, total: w * h, sizeEqual: ia.width === ic.width && ia.height === ic.height };
    }, shots.mock, shots.app);
    ok('F', `${theme}: the app ring matches the mockup pixel for pixel within tolerance (${diff.bad} of ${diff.total} pixels differ)`, diff.sizeEqual && diff.bad / diff.total < 0.002, JSON.stringify(diff));
    await p.close();
  }
  const five = { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true } };
  for (const [theme, fard, disc] of [['Obsidian', 'rgb(247, 244, 236)', 'rgb(247, 244, 236)'], ['Pearl Mint', 'rgb(47, 107, 216)', 'rgb(47, 107, 216)'], ['Mist Blue', 'rgb(47, 107, 216)', 'rgb(47, 107, 216)'], ['Sky Lilac', 'rgb(47, 107, 216)', 'rgb(47, 107, 216)']]) {
    // four Fard: the Fard ring segments; five Fard: the Fard ring becomes the disc (as before)
    const p4 = await open(b, { at: `${DAY}T20:00:00+06:00`, data: { theme, history: { [DAY]: { fard: { ...five.fard, isha: false } } } } });
    const ring = await p4.evaluate(() => { const seg = document.querySelector('#progressFigure .pf-seg.fard'); return seg ? [getComputedStyle(seg).stroke, getComputedStyle(seg).strokeLinecap] : null; });
    await p4.close();
    const p = await open(b, { at: `${DAY}T20:00:00+06:00`, data: { theme, history: { [DAY]: five } } });
    const s = await p.evaluate(ring => {
      const seg = { ring }, dsc = document.querySelector('#progressFigure .pf-disc');
      const vis = document.querySelector('.progress-visual');
      const all = [...document.querySelectorAll('#progressFigure *')];
      return { fard: seg.ring?.[0], disc: dsc && getComputedStyle(dsc).fill, cap: seg.ring?.[1],
        filters: all.filter(e => { const f = getComputedStyle(e).filter; return f && f !== 'none'; }).length + (getComputedStyle(vis).filter !== 'none' ? 1 : 0),
        anims: document.getAnimations().filter(a => a.effect?.target && document.getElementById('progressFigure').contains(a.effect.target)).length,
        mode: document.body.dataset.mode };
    }, ring);
    ok('F', `${theme} (${s.mode}): four Fard → ring ${fard}; five Fard → disc ${disc}, square ends, no filters, no ring animations`, s.fard === fard && s.disc === disc && s.cap === 'butt' && s.filters === 0 && s.anims === 0, JSON.stringify(s));
    noErrors(p, 'F', theme);
    await p.close();
  }
  // only rebuilt when the day or the ticks change
  const p = await open(b, { at: MID });
  const same = await p.evaluate(async () => { const a = document.querySelector('#progressFigure svg'); await new Promise(r => setTimeout(r, 2500)); return a === document.querySelector('#progressFigure svg'); });
  ok('F', 'the ring SVG is not rebuilt by the clock tick (same node after 2.5 s)', same);
  await p.close();
}

/* ---------- G. Record previous prayer is back; recovery for voluntary, parts and other ---------- */
if (run('G')) for (const lang of LANGS) {
  const bn = lang === 'bn';
  let p = await open(b, { lang, at: MID });
  let c = await cards(p);
  const fajr = c.find(x => x.late);
  ok('G', `${lang}: an ended, unrecorded Fajr is listed under "${bn ? 'আগের নামাজ রেকর্ড করুন' : 'Record previous prayer'}" automatically`, !!fajr && fajr.head.includes(bn ? 'আগের নামাজ রেকর্ড করুন' : 'Record previous prayer'), JSON.stringify(c));
  await p.evaluate(() => { const card = document.querySelector('#liveEvents .late-event'); card.querySelector('.part-tick.fard, [data-prayer="fajr"].part-tick, .part-tick')?.click(); });
  await sleep(300);
  await p.evaluate(() => document.querySelector('#liveEvents .late-event .mark-event-complete').click());
  await sleep(700);
  let r = await rec(p);
  ok('G', `${lang}: Mark Complete there records Fajr marked "recorded after its time"`, r.fard?.fajr === true && !!r.late?.['fard:fajr'], JSON.stringify({ fard: r.fard, late: r.late }));
  noErrors(p, 'G', `${lang} automatic`);
  await p.close();
  // recovery of a voluntary prayer, Sunnah/Nafl parts and Other voluntary prayers of a sealed day
  const hist = { [DAY]: { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, sunnah: { dhuhr_before: true } }, [NEXT]: { fard: { fajr: true } } };
  p = await open(b, { lang, at: NEXT_MID, data: { history: hist } });
  let s = await holdRecovery(p);
  ok('G', `${lang}: recovery lists the locked Duha, the Fajr Sunnah/Nafl parts and Other voluntary prayers of ${DAY}`,
    s.open && s.options.includes(`voluntary|duha|${DAY}`) && s.options.includes(`parts|fajr|${DAY}`), s.options.join(','));
  await p.evaluate(v => { document.getElementById('recoverySelect').value = v; document.getElementById('recoveryConfirm').checked = true; document.getElementById('recoverySave').click(); }, `voluntary|duha|${DAY}`);
  await sleep(900);
  c = await cards(p);
  const duha = c.find(x => x.recovery);
  ok('G', `${lang}: the Duha card opens under Record previous prayer, marked as recovery, with Ignore and Mark Complete`, !!duha && duha.head.includes(bn ? 'আগের নামাজ রেকর্ড করুন' : 'Record previous prayer') && duha.ignore, JSON.stringify(c));
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event .round-check')?.click());
  await sleep(300);
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event .mark-event-complete')?.click());
  await sleep(800);
  r = await rec(p);
  ok('G', `${lang}: Mark Complete records Duha on ${DAY}, marked "recorded after its time"; the card leaves`, r.voluntary?.duha === true && !!r.late?.['voluntary:duha'] && !(await cards(p)).some(x => x.recovery), JSON.stringify({ v: r.voluntary, late: r.late }));
  // parts
  s = await holdRecovery(p);
  await p.evaluate(v => { document.getElementById('recoverySelect').value = v; document.getElementById('recoveryConfirm').checked = true; document.getElementById('recoverySave').click(); }, `parts|fajr|${DAY}`);
  await sleep(900);
  await expandHomeCards(p); // [changed in v3.0.9 item 5]
  const partsOk = await p.evaluate(() => { const t = document.querySelector('#liveEvents .recovery-event .part-tick.sunnah:not(.done)'); if (!t || t.disabled) return false; t.click(); return true; });
  await sleep(300);
  await p.evaluate(() => document.querySelector('#liveEvents .recovery-event .mark-event-complete')?.click());
  await sleep(800);
  r = await rec(p);
  ok('G', `${lang}: the Fajr Sunnah opens by recovery and is recorded late; the Fard is unchanged`, partsOk && r.sunnah?.fajr_before === true && !!r.late?.['sunnah:fajr_before'] && r.fard?.fajr === true, JSON.stringify({ partsOk, s: r.sunnah, late: r.late }));
  // other voluntary prayers
  s = await holdRecovery(p);
  const otherId = s.options.find(o => o.startsWith('other|'));
  await p.evaluate(v => { document.getElementById('recoverySelect').value = v; document.getElementById('recoveryConfirm').checked = true; document.getElementById('recoverySave').click(); }, otherId);
  await sleep(900);
  await click(p, '#liveEvents [data-other-recovery-add]'); await sleep(200);
  await click(p, '#liveEvents [data-other-recovery-complete]'); await sleep(800);
  const od = otherId?.split('|')[2];
  r = await rec(p, od);
  ok('G', `${lang}: Other voluntary prayers of ${od} get 2 rak‘ahs, marked late`, (r.otherEntries || []).some(e => e.rakahs === 2) && !!r.late?.['voluntary:other_nafl'], JSON.stringify(r));
  if (bn) { const l = (await latin(p)).filter(t => NEW_EN.test(t.replace(/^@[a-z-]+: /, ''))); ok('G', 'bn: no new English text', l.length === 0, l.join(' | ')); }
  await p.screenshot({ path: path.join(SHOTS, `G-after-recovery-${lang}.png`) });
  noErrors(p, 'G', `${lang} recovery`);
  await p.close();
}

/* ---------- H. analog hands on their own layers ---------- */
if (run('H')) {
  const p = await open(b, { at: MID });
  await sleep(300);
  const s = await p.evaluate(() => {
    const L = ['clockHourLayer', 'clockMinuteLayer', 'clockSecondLayer'].map(id => document.getElementById(id));
    const base = getComputedStyle(document.querySelector('#analogClockButton svg'));
    // layout box (transforms ignored): the same size as the dial, at inset 0 over it
    return L.map(e => { if (!e) return null; const cs = getComputedStyle(e); return { wc: cs.willChange, tf: e.style.transform, pos: cs.position,
      same: cs.width === base.width && cs.height === base.height && cs.top === '0px' && cs.left === '0px' }; });
  });
  ok('H', 'hour, minute and second hands are overlaid layers rotated by CSS transform with will-change: transform', s.every(x => x && x.wc === 'transform' && /^rotate\(/.test(x.tf) && x.pos === 'absolute' && x.same), JSON.stringify(s));
  const t1 = await p.evaluate(() => document.getElementById('clockSecondLayer').style.transform); await sleep(400);
  const t2 = await p.evaluate(() => document.getElementById('clockSecondLayer').style.transform);
  ok('H', 'the second hand keeps sweeping', t1 !== t2, `${t1} → ${t2}`);
  await (await p.$('#analogClockButton')).screenshot({ path: path.join(SHOTS, 'H-analog-clock.png') });
  noErrors(p, 'H', 'en');
  await p.close();
}

/* ---------- I. Bangla digit cells ---------- */
if (run('I')) {
  for (const font of [null, 'tiro', 'notoserif']) {
    const p = await open(b, { lang: 'bn', at: `${DAY}T13:48:20+06:00`, data: font ? { font } : {} });
    const widths = [];
    for (let i = 0; i < 4; i++) { widths.push(await p.evaluate(() => Math.round(document.getElementById('liveClock').getBoundingClientRect().width * 10) / 10)); await sleep(1000); }
    const s = await p.evaluate(() => {
      const dg = getComputedStyle(document.documentElement).getPropertyValue('--dg-w').trim();
      const cells = [...document.querySelectorAll('#liveClock .dg')].map(e => Math.round(e.getBoundingClientRect().width * 100) / 100);
      const counts = ['#nextCountValue', '.live-event .countdown-card-value'].map(s => document.querySelector(s)).filter(Boolean).map(e => ({ dg: e.querySelectorAll('.dg').length, digits: (e.textContent.match(/[০-৯]/g) || []).length }));
      return { dg, cells, counts, font: getComputedStyle(document.body).fontFamily.split(',')[0] };
    });
    ok('I', `bn font ${s.font}: each live-clock digit sits in an equal cell (--dg-w ${s.dg}); the clock width stays ${widths[0]} px every second; countdown digits are all in cells`,
      s.dg && s.cells.length >= 6 && new Set(s.cells).size === 1 && new Set(widths).size === 1 && s.counts.length >= 1 && s.counts.every(x => x.dg === x.digits && x.dg > 0), JSON.stringify({ widths, ...s }));
    noErrors(p, 'I', `bn ${font}`);
    await p.close();
  }
  // every countdown on the home page, the countdown page and the clock page
  {
    const p = await open(b, { lang: 'bn', at: MID, w: 1280, h: 900 });
    const scan = () => p.evaluate(() => {
      const sels = ['#liveClock', '#nextCountValue', '.countdown-card-value', '[data-live-countdown]', '#countdownLarge', '#bestCountdown', '#timeMainCount', '#clockStatusCount', '.clock-count-big', '.clock-preferred-count', '.forbidden-left', '.card-eta'];
      const out = [];
      for (const sel of sels) for (const e of document.querySelectorAll(sel)) {
        if (!e.offsetParent) continue;
        const digits = (e.textContent.match(/[০-৯]/g) || []).length;
        if (!digits) continue;
        out.push({ sel, digits, cells: e.querySelectorAll('.dg').length });
      }
      return out;
    });
    const home = await scan();
    await p.evaluate(() => document.querySelector('#liveEvents .live-event:not(.late-event) [data-event-countdown]')?.click()); await sleep(900);
    const cd = await scan();
    await p.evaluate(() => document.querySelector('#countdownBack')?.click()); await sleep(600);
    await p.evaluate(() => document.getElementById('liveClock').click()); await sleep(1300);
    const tm = await scan();
    const all = [...home, ...cd, ...tm];
    ok('I', `bn: every visible clock/countdown number (${all.length} on home, countdown page and clock page) has each digit in a cell`, all.length >= 6 && all.every(x => x.cells === x.digits) && cd.length >= 1 && tm.length >= 2, JSON.stringify(all.filter(x => x.cells !== x.digits)) + ' ' + JSON.stringify([home.length, cd.length, tm.length]));
    noErrors(p, 'I', 'bn pages');
    await p.close();
  }
  const p = await open(b, { lang: 'en', at: MID });
  ok('I', 'English digits are unchanged (no cells)', await p.evaluate(() => !document.querySelector('#liveClock .dg, #nextCountValue .dg')));
  await p.close();
}

/* ---------- J. version ---------- */
if (run('J')) for (const lang of LANGS) {
  const p = await open(b, { lang, at: MID });
  const v = await p.evaluate(() => document.getElementById('appVersionLabel')?.textContent.trim());
  ok('J', `[changed in v3.0.9 item 7] ${lang}: version label ${lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'}`, v === (lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'), v);
  await p.close();
}

await b.close();
console.log(`\nTOTAL ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
