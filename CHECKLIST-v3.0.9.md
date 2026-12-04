# Prayer Times v3.0.9 checklist

Built from v3.0.8. Blessed Reminder kept (user GO).

| # | Item | Done |
|---|------|------|
| 1 | Side-by-side cards size to their own content; only the empty gap is removed; normal padding and a sensible min-height | yes |
| 2 | Astrolabe and clock: equal widths and the same dial size at every window width, including wide compact mode | yes |
| 3 | Progress text and phrase lists rebuilt in EN and BN; own small card; every line tested | yes |
| 4 | Reward texts and their function removed; Blessed Reminder kept | yes |
| 5 | Home cards collapsed by default; expand on click / Enter / Space; Other voluntary under all cards, compact; countdown page stays open | yes |
| 6 | Awwabin: no “more than 12 rak‘ahs” box; circles 2, 4 and 6 only | yes |
| 7 | Version 3.0.9 / v৩.০.৯ | yes |
| 8 | Polish sweep of sizes, languages, fonts and themes | yes |

## Notes
- Cards were not shrunk to fill a gap. Weekly record equal-height behaviour from v3.0.8 is unchanged.
- The tick-row height inflation from `container-type: inline-size` + `flex: 1 1 0` on the countdown completion card is fixed: completion ticks stay in one row, `flex: 1 1 0; min-width: 3rem; container-type: inline-size; height: auto`, so they shrink instead of overflowing at 768px and no longer stretch the card.
- Progress text sits in `#progressTextCard` beside the ring; Blessed Reminder stays full width below.
- recognition.js and voluntary-rewards.js remain in the tree (`npm run check` still lists them) but are unused in the UI.

## Test results
- `npm test`: 502 tests, 497 passed, 0 failed, 5 skipped (v3.0.8: 509/504/0/5; the same 5 skips). The progress-lines tests were rewritten for the new grammar; tests/v309.test.js was added (items 1–7 and the 25 MB / 99-file limits).
- `npm run check` and `npm run web:build`: run on the final source; see the release log.
- `scripts/e2e-v309.mjs` items 1–7: 100/100.
- Item 8 sweep: 71 configurations, 382 views (every view × 7 widths × compact on/off × EN/BN, every bundled font, every theme). First run: 0 overflow, clip, mid-word, outside-card, navigation and page-error findings; 7 contrast findings, all on astro-1920-bn-n-Linen-kalpurush (`.eyebrow` and `.muted` at 2.02–2.77:1). The v3.0.8 sweep suite on this build also found `span.dg` “০” at 2.95:1 on astro-1440-bn-n-Obsidian-system. Fixes: light-theme `.eyebrow` and `.muted` mixed with `--text`; Bangla `.eyebrow` letter-spacing tightened to 0.02em; Bangla `.dg` font-weight 700. Remeasure of 10 configs (the two original failures plus Ivory, Sandstone, Dawn Peach, other fonts and widths): all contrast ≥ 3:1.
- Older browser suites, one at a time on the same code: e2e-v308 items 1–8 123/123 (first run 117/6, then ONLY=2,5,7 retried 50/0 after tick-row CSS, expandHomeCards on recovery, and the version bump), e2e-v307 118/118, e2e-v306 151/151, e2e-v305 112/112, e2e-v304 167/167, e2e-v303 73/73, e2e-v302 86/86.
- File and folder limits: every file under 25 MB, every folder under 99 files (node_modules, dist, target excluded), checked by unit tests and again on the release zip.

## Changes versus v3.0.8
- Side-by-side countdown cards (`#bestBlock`, `#eventPrayerCard`) use `align-items: start` and a sensible min-height, instead of stretching to the taller neighbour. General `.page-cards` stretch (weekly record) is unchanged.
- Instrument row is `1fr 1fr` with a shared `--inst-dial`, so the astrolabe and clock have equal width, height and dial size, including wide compact mode.
- `src/progress-lines.js` rebuilt in English and Bangla: factual, no guilt, no praise, no mixed-in English, Bangla digits, no repeat within a day; new states for partial Sunnah/Nafl, ignored, recovered and past days. The line sits in `#progressTextCard`.
- Reward texts and their function removed (dhikr popup, Qur’an 23:1 card, voluntary quotes, timers, Settings option, praise titles and toasts). A leftover factual toast, “Prayer marked complete”, stays. Blessed Reminder stays.
- Home Fard and voluntary cards are collapsed by default (name, time window, remaining time). Click, Enter or Space expands the rest. Inner buttons do not collapse an open card. Cards start closed each time the app opens. Other voluntary prayers stays under all the event cards, compact, with +2 rak‘ahs and Mark Complete. The countdown page stays fully open.
- Awwabin no longer shows the “more than 12 rak‘ahs” box; circles 2, 4 and 6 only.
- Version 3.0.9 / v৩.০.৯.
- Old e2e suites: `open()` expands home cards by default so ticks stay clickable; recovery tests expand a new card before ticking; version labels updated; the v303 reward-box assertion and the v302 post-reload tick click are marked `[changed in v3.0.9 item 4]` and `item 5`.
