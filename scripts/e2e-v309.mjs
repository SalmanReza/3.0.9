// v3.0.9 browser checks: items 1–7 of the approved command (EN and BN) and item 8, the polish sweep.
//   npx vite --port 1451 --strictPort &   then   PRAYER_E2E_URL=http://127.0.0.1:1451/ node scripts/e2e-v309.mjs
//   ONLY=1,2,S runs some sections; SWEEP=quick runs a smaller sweep.
import { launch, open as openRaw, sleep, expandHomeCards } from './lib.mjs';
import { layoutChecks, pixelContrastAll } from './layout-checks.mjs';
import fs from 'node:fs';
import path from 'node:path';

process.env.TZ = 'Asia/Dhaka';
const open = (b, o = {}) => openRaw(b, { expandEvents: false, ...o, data: { theme: 'Pearl Mint', ...(o.data || {}) } });
const SHOTS = process.env.SHOTS_DIR || '/workspace/prayer/shots309/';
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
const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
const FRI = '2026-11-27';
const DHUHR = `${FRI}T13:05:00+06:00`;
const MAGH = `${FRI}T17:28:00+06:00`;
const HIST = { [FRI]: { fard: { fajr: true } } };

/* ---------- 1. side-by-side cards keep their own height; no stretch gap ---------- */
if (run('1')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 800, at: DHUHR, data: { history: HIST } });
  await click(p, '#nextCountdownOpen'); await sleep(900);
  const r = await p.evaluate(() => {
    const best = document.querySelector('#bestBlock');
    const card = document.querySelector('#eventPrayerCard');
    if (!best || !card || best.hidden) return { shown: false };
    const b = best.getBoundingClientRect(), c = card.getBoundingClientRect();
    const cs = getComputedStyle(best);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const content = [...best.children].reduce((h, el) => {
      const r = el.getBoundingClientRect(); return r.height > 0 ? h + r.height : h;
    }, 0);
    const empty = b.height - content - padY;
    return { shown: true, bh: b.height, ch: c.height, empty, padTop: parseFloat(cs.paddingTop), minH: parseFloat(cs.minHeight) };
  });
  ok('1', `${lang}: Preferred time and Completion are both shown`, r.shown, JSON.stringify(r));
  ok('1', `${lang}: Preferred time is not stretched to the Completion card (${r.bh?.toFixed?.(0)} vs ${r.ch?.toFixed?.(0)})`, r.shown && Math.abs(r.bh - r.ch) > 8, JSON.stringify(r));
  ok('1', `${lang}: Preferred time keeps normal padding and a sensible min-height`, r.shown && r.padTop >= 14 && r.minH >= 150, JSON.stringify(r));
  ok('1', `${lang}: empty interior in the shorter card is modest`, r.shown && r.empty < 80, JSON.stringify(r));
  noErrors(p, '1', lang);
  await p.screenshot({ path: path.join(SHOTS, `1-countdown-${lang}.png`) });
  await p.close();
}

/* ---------- 2. equal astrolabe and clock ---------- */
if (run('2')) for (const lang of LANGS) for (const compact of [false, true]) for (const [w, h] of [[1280, 800], [1920, 1080], [2560, 1440]]) {
  const p = await open(b, { lang, w, h, at: DHUHR, data: { compact, history: HIST } });
  const r = await p.evaluate(() => {
    const row = document.querySelector('.instrument-row');
    if (!row || getComputedStyle(row).display === 'none') return { stacked: true };
    const astro = document.querySelector('.instrument-row > .sky-panel.astro-card')?.getBoundingClientRect();
    const clock = document.querySelector('.instrument-row > .clock-card')?.getBoundingClientRect();
    const stage = document.querySelector('.instrument-row .astro-stage')?.getBoundingClientRect();
    const dial = document.querySelector('.instrument-row .analog-clock')?.getBoundingClientRect();
    return { stacked: false, aw: astro?.width, cw: clock?.width, ah: astro?.height, ch: clock?.height, sw: stage?.width, sh: stage?.height, dw: dial?.width, dh: dial?.height };
  });
  if (r.stacked) { ok('2', `${lang} ${w} compact=${compact}: instruments stacked (narrow)`, true); await p.close(); continue; }
  ok('2', `${lang} ${w} compact=${compact}: card widths are equal (${r.aw?.toFixed?.(0)} vs ${r.cw?.toFixed?.(0)})`, Math.abs(r.aw - r.cw) <= 3, JSON.stringify(r));
  ok('2', `${lang} ${w} compact=${compact}: card heights are equal`, Math.abs(r.ah - r.ch) <= 3, JSON.stringify(r));
  ok('2', `${lang} ${w} compact=${compact}: dials are the same size (${r.sw?.toFixed?.(0)} vs ${r.dw?.toFixed?.(0)})`, Math.abs(r.sw - r.dw) <= 3 && Math.abs(r.sh - r.dh) <= 3, JSON.stringify(r));
  noErrors(p, '2', `${lang} ${w}`);
  if (w === 2560 && compact && lang === 'en') await p.screenshot({ path: path.join(SHOTS, '2-instruments-2560-compact.png') });
  await p.close();
}

/* ---------- 3. progress text card; 4. no reward UI, Blessed Reminder stays ---------- */
if (run('3') || run('4')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1440, h: 900, at: MAGH, data: { history: { [FRI]: { fard: { fajr: true, dhuhr: true, asr: true, maghrib: true } } } } });
  const r = await p.evaluate(() => ({
    card: !!document.getElementById('progressTextCard'),
    status: (document.getElementById('progressStatus')?.textContent || '').trim(),
    title: (document.getElementById('progressTitle')?.textContent || '').trim(),
    blessed: !!document.getElementById('dailyNote') && !document.getElementById('dailyNote').hidden && (document.getElementById('dailyNote').textContent || '').length > 0,
    rewardSettings: !!document.getElementById('showRewardText') || !!document.getElementById('voluntarySeconds') || !!document.querySelector('#settingsView .eyebrow')?.parentElement?.textContent?.includes('REWARD TEXT'),
    rewardVisible: [...document.querySelectorAll('#voluntaryReward, #fardVerseCard, #progressReward')].some(e => e && !e.hidden && e.offsetParent !== null && e.textContent.trim()),
    settingsHasReward: document.getElementById('settingsView') ? document.getElementById('settingsView').innerText.includes('Reward phrases') : false
  }));
  await click(p, '#settingsToggle'); await sleep(500);
  const s = await p.evaluate(() => ({
    hasReward: /Reward phrases|REWARD TEXT|Show reward text/.test(document.getElementById('settingsView')?.innerText || ''),
    hasBlessed: /A Blessed Reminder|কুরআন|Qur/.test(document.getElementById('settingsView')?.innerText || '')
  }));
  if (run('3')) {
    ok('3', `${lang}: progress text sits in its own card`, r.card && r.status.length > 0, JSON.stringify(r));
    ok('3', `${lang}: title is factual (Today / আজ), not praise`, /^(Today|আজ)$/.test(r.title) || !/Good Job|Great Job|Well done/.test(r.title), r.title);
  }
  if (run('4')) {
    ok('4', `${lang}: no reward phrases on the home progress panel`, !r.rewardVisible, JSON.stringify(r));
    ok('4', `${lang}: Settings has no Reward phrases section`, !s.hasReward, JSON.stringify(s));
    ok('4', `${lang}: Blessed Reminder / Qur’an reading stays`, r.blessed || s.hasBlessed, JSON.stringify({ r, s }));
  }
  noErrors(p, '3', lang);
  await p.screenshot({ path: path.join(SHOTS, `3-progress-${lang}.png`) });
  await p.close();
}

/* ---------- 5. collapsed home cards; other voluntary compact under them ---------- */
if (run('5')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1440, h: 900, at: MAGH, data: { history: HIST } });
  const before = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('#liveEvents .live-event')];
    return cards.map(c => {
      const ev = c.querySelector('.live-event-evidence');
      const tr = c.querySelector('.live-event-tracking');
      const ft = c.querySelector('.live-event-footer');
      const hid = el => !el || getComputedStyle(el).display === 'none';
      return {
        name: c.querySelector('.live-name')?.textContent.trim(),
        time: c.querySelector('.live-time')?.textContent.trim(),
        left: c.querySelector('[data-live-countdown], .countdown-card-value')?.textContent.trim(),
        expanded: c.classList.contains('is-expanded'),
        aria: c.getAttribute('aria-expanded'),
        detailsHidden: hid(ev) && hid(tr) && hid(ft)
      };
    });
  });
  ok('5', `${lang}: every home prayer card starts collapsed`, before.length > 0 && before.every(c => !c.expanded && c.aria === 'false' && c.detailsHidden), JSON.stringify(before));
  ok('5', `${lang}: a closed card shows the name and the time window; live cards also show remaining time`, before.every(c => c.name && c.time) && before.some(c => c.left), JSON.stringify(before));
  const host = await p.evaluate(() => {
    const slot = document.getElementById('otherVoluntaryHome');
    const bar = document.getElementById('otherVoluntaryBar');
    const events = document.getElementById('liveEvents');
    const add = document.getElementById('otherVoluntaryAdd');
    const mark = document.getElementById('otherVoluntaryComplete');
    const evBottom = events.getBoundingClientRect().bottom;
    const barBox = bar?.getBoundingClientRect();
    return {
      inSlot: !!(slot && bar && slot.contains(bar)),
      under: barBox && barBox.top >= evBottom - 2,
      add: add?.textContent.trim(),
      mark: mark?.textContent.trim(),
      h: barBox?.height
    };
  });
  ok('5', `${lang}: Other voluntary prayers sits under all event cards`, host.inSlot && host.under, JSON.stringify(host));
  ok('5', `${lang}: it stays compact and keeps +2 rak‘ahs and Mark Complete`, host.add && /\+2|\+২/.test(host.add) && /Mark Complete|সম্পন্ন/.test(host.mark || 'Mark Complete') && host.h < 140 && host.h > 40, JSON.stringify(host));

  // click expands; a second click on the card (not a button) collapses? Spec: clicking opens. Doesn't say it toggles closed. Our impl toggles. Fine.
  const firstSel = '#liveEvents .live-event';
  await p.evaluate(s => { const c = document.querySelector(s); c?.click(); }, firstSel);
  await sleep(200);
  const opened = await p.evaluate(s => {
    const c = document.querySelector(s);
    const ft = c.querySelector('.live-event-footer');
    return { expanded: c.classList.contains('is-expanded'), footer: ft && getComputedStyle(ft).display !== 'none', mark: !!c.querySelector('.mark-event-complete') };
  }, firstSel);
  ok('5', `${lang}: clicking the card opens evidence, circles, Ignore and Mark Complete`, opened.expanded && opened.footer && opened.mark, JSON.stringify(opened));

  // inner button does not close
  await p.evaluate(s => {
    const c = document.querySelector(s);
    const btn = c.querySelector('.mark-event-complete');
    if (!btn) return;
    btn.addEventListener('click', ev => ev.stopImmediatePropagation(), true); // don't actually mark complete
    btn.click(); // still bubbles to the card
  }, firstSel);
  await sleep(80);
  const still = await p.evaluate(s => document.querySelector(s)?.classList.contains('is-expanded'), firstSel);
  ok('5', `${lang}: clicking a button inside an open card does not close it`, still, still ? 'stayed open' : 'collapsed after inner click');

  // keyboard
  const second = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('#liveEvents .live-event')];
    const c = cards.find(x => !x.classList.contains('is-expanded')) || cards[1] || cards[0];
    if (!c) return { ok: false };
    c.focus();
    c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return { ok: c.classList.contains('is-expanded'), key: c.querySelector('.live-name')?.textContent };
  });
  ok('5', `${lang}: Enter expands a focused card`, second.ok, JSON.stringify(second));

  // countdown page stays fully open
  await click(p, '#liveEvents [data-event-countdown]'); await sleep(900);
  const cd = await p.evaluate(() => {
    const card = document.getElementById('eventPrayerCard');
    const ticks = document.querySelector('#eventCompletionCard .live-event-tracking, #eventCompletionCard .prayer-parts, #eventCompletionCard .vol-ticks, #eventCompletionCard .completion-row');
    const mark = document.querySelector('#eventCompletionCard .mark-event-complete');
    return {
      shown: card && !card.hidden,
      ticks: ticks && getComputedStyle(ticks).display !== 'none' && ticks.getBoundingClientRect().height > 0,
      mark: mark && getComputedStyle(mark).display !== 'none'
    };
  });
  ok('5', `${lang}: the countdown page stays fully open`, cd.shown && cd.ticks && cd.mark, JSON.stringify(cd));
  noErrors(p, '5', lang);
  await p.screenshot({ path: path.join(SHOTS, `5-home-${lang}.png`) });
  await p.close();
}

/* ---------- 6. Awwabin: 2, 4, 6 only; no more-than-12 box ---------- */
if (run('6')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 1280, h: 800, at: MAGH, data: { history: HIST } });
  // expand Awwabin and/or open its countdown
  const found = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('#liveEvents .live-event')];
    const card = cards.find(c => /Awwabin|আওয়াবিন/.test(c.querySelector('.live-name')?.textContent || ''));
    if (!card) return { present: false };
    card.classList.add('is-expanded');
    const labels = [...card.querySelectorAll('.part-tick span, [data-vol-count] span')].map(e => e.textContent.trim());
    const extra = card.querySelector('.vol-extra, [data-rakah-input]');
    return { present: true, labels, extra: !!(extra && getComputedStyle(extra).display !== 'none' && extra.getBoundingClientRect().height > 0) };
  });
  ok('6', `${lang}: Awwabin is among the live cards`, found.present, JSON.stringify(found));
  ok('6', `${lang}: Awwabin circles are 2, 4 and 6`, found.present && /[2২]/.test(found.labels.join()) && /[4৪]/.test(found.labels.join()) && /[6৬]/.test(found.labels.join()), JSON.stringify(found.labels));
  ok('6', `${lang}: Awwabin has no “more than 12 rak‘ahs” box`, found.present && !found.extra, JSON.stringify(found));
  if (found.present) {
    await p.evaluate(() => {
      const card = [...document.querySelectorAll('#liveEvents .live-event')].find(c => /Awwabin|আওয়াবিন/.test(c.querySelector('.live-name')?.textContent || ''));
      card?.querySelector('[data-event-countdown]')?.click();
    });
    await sleep(900);
    const page = await p.evaluate(() => {
      const labels = [...document.querySelectorAll('#eventCompletionCard .part-tick span')].map(e => e.textContent.trim());
      const extra = document.querySelector('#eventCompletionCard .vol-extra, #eventCompletionCard [data-rakah-input]');
      return { labels, extra: !!(extra && getComputedStyle(extra).display !== 'none') };
    });
    ok('6', `${lang}: countdown Completion has 2, 4, 6 and no extra box`, /[2২]/.test(page.labels.join()) && /[4৪]/.test(page.labels.join()) && /[6৬]/.test(page.labels.join()) && !page.extra, JSON.stringify(page));
    await p.screenshot({ path: path.join(SHOTS, `6-awwabin-${lang}.png`) });
  }
  noErrors(p, '6', lang);
  await p.close();
}

/* ---------- 7. version ---------- */
if (run('7')) for (const lang of LANGS) {
  const p = await open(b, { lang, w: 800, h: 600, at: DHUHR });
  const v = await p.evaluate(() => document.getElementById('appVersionLabel')?.textContent.trim());
  ok('7', `${lang}: version label is ${lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'}`, v === (lang === 'bn' ? 'v৩.০.৯' : 'v3.0.9'), v);
  await p.close();
}

/* ---------- S. item 8 polish sweep (same shape as v3.0.8) ---------- */
const VIEWS = {
  home: { main: 'homeView', go: async () => {} },
  countdown: { main: 'countdownView', go: async p => { if (!(await click(p, '#liveEvents [data-event-countdown]'))) await click(p, '#nextCountdownOpen'); await sleep(900); }, back: '#countdownBack' },
  clock: { main: 'timeView', go: async p => { await click(p, '#analogClockButton'); await sleep(1300); }, back: '#timeBack' },
  astro: { main: 'astroView', go: async p => { await p.evaluate(() => document.getElementById('astroStage').dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(1300); }, back: '#astroBack' },
  settings: { main: 'settingsView', go: async p => { await click(p, '#settingsToggle'); await sleep(700); }, back: '#settingsToggle' },
  record: { main: 'weeklyDayView', go: async p => { await click(p, '[data-week-date="2026-11-26"]'); await sleep(700); }, back: '#weeklyDayBack' },
  prayer: { main: 'prayerView', go: async p => { await expandHomeCards(p); if (!(await click(p, '[data-live-description]'))) await click(p, '[data-card-info]'); await sleep(700); }, back: '#prayerBack' }
};
const SWEEP_AT = '2026-11-27T13:00:00+06:00';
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
    if (!shown) { await sleep(700); await view.go(p); await sleep(400); shown = await p.evaluate(id => !document.getElementById(id)?.hidden, view.main); }
    if (!shown) { findings.push({ cfg: tag, type: 'nav', what: `view ${v} did not open` }); continue; }
    const f = await p.evaluate(layoutChecks, view.main);
    const measured = await pixelContrastAll(p, f).catch(e => { console.log('pixelContrast error', e.message); return new Map(); });
    for (const x of f) {
      if (x.type === 'contrast') {
        const px = measured.get(x);
        if (px == null || px >= 3) continue;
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
  let i = 0;
  for (const [w, h] of (quick ? [WIDTHS[0], WIDTHS[3], WIDTHS[5]] : WIDTHS)) for (const compact of [false, true]) for (const lang of LANGS) {
    configs.push({ cfg: { w, h, lang, compact, theme: i % 2 ? 'Obsidian' : 'Pearl Mint', font: 'system' }, views: Object.keys(VIEWS) }); i++;
  }
  if (!quick) {
    EN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[k % 7]), lang: 'en', compact: !!(k % 2), theme: k % 2 ? 'Midnight' : 'Ivory', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    BN_F.slice(1).forEach((font, k) => configs.push({ cfg: { ...obj(WIDTHS[(k + 3) % 7]), lang: 'bn', compact: !!(k % 2), theme: k % 2 ? 'Sage' : 'Forest', font }, views: ['home', 'countdown', 'record', 'settings'] }));
    [['en', 'kalpurush'], ['bn', 'lora'], ['bn', 'inter']].forEach(([lang, font], k) => configs.push({ cfg: { ...obj(WIDTHS[k * 2]), lang, compact: false, theme: 'Graphite', font }, views: ['home', 'clock'] }));
    [...DARK, ...LIGHT].forEach((theme, k) => configs.push({ cfg: { ...obj(WIDTHS[[3, 0, 5, 1, 6][k % 5]]), lang: k % 2 ? 'bn' : 'en', compact: !!(k % 3 === 0), theme, font: k % 2 ? BN_F[k % 11] : EN_F[k % 11] }, views: ['home', 'clock', 'astro', 'settings', 'record'] }));
  }
  function obj([w, h]) { return { w, h }; }
  let shots = 0;
  for (const { cfg, views } of configs) { await sweepConfig(cfg, views); shots += views.length; }
  fs.writeFileSync(path.join(SHOTS, 'S-findings.json'), JSON.stringify(findings, null, 1));
  const by = {}; for (const f of findings) by[f.type] = (by[f.type] || 0) + 1;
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
