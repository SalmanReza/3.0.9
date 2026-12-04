# Prayer Times v3.0.8 — checklist against the approved command

Built on v3.0.7. English and Bangla throughout. Unit checks: `tests/v308.test.js`. Browser checks: `scripts/e2e-v308.mjs`
(EN and BN, faked clock; section S is the item 9 screenshot sweep with `scripts/layout-checks.mjs`). Older assertions changed
on purpose are marked `[changed in v3.0.8 …]`.

| Item | Done | Evidence |
|---|---|---|
| 1. Compact mode: the home clock dial is sized to its own card (container width), normal and compact, at every width; time and date stay inside the border; words never split ("Novembe r") | yes | e2e [1] (420, 820, 1000, 1280, 1366, 1920, 2560 × compact on/off × EN/BN = 28 checks), unit 1 |
| 2. Circles in one row; Ignore + Mark Complete below on the right (Ignore left of Mark Complete), on home Prayer events cards and the countdown page's "Completion & recording"; ≤520px keeps the stacked full-width buttons | yes | e2e [2] (1280, 768, 420, 1920 × EN/BN), unit 2 |
| 3. Prayer record cards: equal heights per row on wide windows, status lines at the bottom, Undo in its corner | yes | e2e [3] (1280, 1920, 420 × EN/BN), unit 3 |
| 4. Astrolabe line in sentence case with U+2212 minus ("Sun −78° · Az 279° · Moon 8° · 67% · Waning gibbous · Noon 11:47"), letter-spacing 0, no uppercase transform, the app font; every bundled font loads | yes | e2e [4]: the line in EN/BN, computed style, all 21 bundled families load and draw their own glyphs (EN and BN), the chosen font reaches the clock and the line (6 font/language pairs); unit 4 |
| 5. Recovered Sunnah / Nafl / voluntary (and Other voluntary rak‘ahs) saved straight into the record, marked late; shows in the record page, week view and ring at once; survives a restart without Mark Complete | yes | e2e [5] (12 checks per language incl. restart, take-back, Other +2 not doubled, today's closed Fajr parts), unit 5 |
| 6. de442s.bsp split into public/ephemeris/part1/de442s.bsp.001 and part2/de442s.bsp.002 (16,350,720 B each); joined, length and SHA-256 checked before parsing; test: every file < 25 MB, every folder < 99 files | yes | e2e [6] (app loads both parts, not the old file; wrong bytes fail the hash), unit 6 (pure-JS SHA-256 of the joined file = 54d97562…159323c), zip check in TEST-RESULTS |
| 7. Version 3.0.8 everywhere; CHANGELOG, README, this checklist, TEST-RESULTS | yes | unit 7, e2e [7] |
| 8. Ignore plays the tick reversed (rendered offline, played backwards), only when sounds are on | yes | e2e [8] (reversed buffer: quiet start, loud end; silent with sounds off; card still hidden), unit 8 |
| 9. Polish pass: every view × 7 widths × compact on/off × EN/BN, every bundled font, every theme, with automatic checks (overflow, text past/clipped by its card, words split, controls outside cards, contrast measured from pixels) | yes | e2e [S] (71 configurations, 382 views: 0 overflow, clip, split-word, outside-card, navigation and page-error findings; 1 contrast finding (prayer guidance line 2.98:1 on Ivory + IBM Plex Sans at 768px), fixed and re-measured), list below, unit 9 (5 tests) |

## Item 9: findings and fixes
Found by the sweep or while building, all fixed in v3.0.8:
1. Home below 760px: Today's progress squeezed into a ~50px column beside Next event, words split letter by letter (a more specific `.home-board .hero-row` rule beat the v2 stacking rule). Now stacks.
2. Countdown page at ~768px and phones: five circles wider than the card; first/last cut by the border. Circles now shrink to their share of the row.
3. Settings below 600px: time-adjustment names ("Faj r", "Magh rib") and backup buttons ("Repl ace", "প্রতি স্থাপন") split. Names no longer wrap, 2 columns, buttons wrap to a second row.
4. Clock page, preferred window passed: range shown at countdown size, two huge lines, Bangla split a time ("১৩:০ / ৭"). Now one size down, never split.
5. Clock page, preferred countdown in compact layout at 1440px: "00:07:3 / 7". Never wraps now and is capped by its box.
6. Clock page ≤700px: the astrolabe strip had a fixed 7rem height; the Bangla heading rose above it. It grows with its text.
7. Light themes, gold "preferred" text (#c6a15b) 2.3:1 on white (countdown page title, "Preferred window is open"): uses the theme's deeper gold (≥3.5:1).
8. Light themes: active Preferred-time tab 2.6:1 (Linen, Sky Lilac) → white text; "Reset local data" 2.9–3.0:1 → deeper red; small gold live time on the astrolabe page 2.4–2.7:1 → deeper gold.
9. Week strip at 420px: "Dhuhr/Jumu’a h" → breaks only after the slash.
10. Astrolabe page fact lists at 2560 compact: "Phas / e" → labels keep their word.
11. Circle labels keep a count with its word ("2 Jumu’ah", "৪ রাকাত").
12. Prayer record: past days' total said "TODAY" → "THIS DAY" / "এই দিনে মোট"; Bangla situational counts used English digits and "occasion(s)"; "rak'ahs performed" used a straight apostrophe.
13. Light themes: the prayer guidance line under the references was 2.98:1 on Ivory (IBM Plex Sans, 768px) → darker text (final sweep finding; re-measured, every countdown-page text ≥3.28:1).
Checked and left as is (no ink outside the card): big Bangla countdown digits whose font ascent box exceeds a tight line-height by a few px (1920 Noto Serif Bengali, 2560 Anek); the check now allows 0.35em vertically for that.

## Interpretations
- **3.** Undo stays below the status lines in the bottom-right corner (its square button keeps its v3.0.x size); the status block sits directly above it at the bottom of every card.
- **5.** Mark Complete on a recovery card now only closes it; cancelling a recovery keeps what was already recorded ("Recovery closed; the rak‘ahs you added stay recorded"). A recorded Fard of today that was closed without its Sunnah can get it through recovery.
- **6.** Parts are fetched from the app's own origin only; if either part is missing, the wrong length or the hash fails, the app keeps its approximate fallback (as before when the kernel was missing).
- **8.** The reversed tick is the Sunnah tick of the current tick style, reversed; it follows the sound setting and the tick-sound setting.
- **9.** Linux test machine: the "System" font uses the Linux fallback (no Segoe UI), so system-font screenshots are close to, not identical with, Windows.

## Test results (details in TEST-RESULTS.md)
- `npm test`: 509 tests, 504 passed, 0 failed, 5 skipped (v3.0.7: 494/489/0/5; the same 5 skips). New: tests/v308.test.js (15 tests). `npm run check` and `npm run web:build`: passed.
- `scripts/e2e-v308.mjs` sections 1–8: 123/123 passed (EN and BN). Section S (item 9 sweep): see the table above.
- Older browser suites on the final code, one at a time: e2e-v307 118/118, e2e-v306 151/151, e2e-v305 112/112, e2e-v304 167/167, e2e-v303 73/73, e2e-v302 86/86 (same counts as v3.0.7).
- Side by side with v3.0.7 (7 views × 1280/420 × EN/BN, 28 pairs): 0 page errors; every text difference comes from item 4 (astrolabe line case and minus sign), item 9 (count kept with its word, curly apostrophe) or item 7 (version).
- Release zip: unzipped fresh into an empty folder, `npm ci`, `npm test`, `check` and `web:build` re-run there (TEST-RESULTS.md).

## Old assertions changed on purpose
All marked `[changed in v3.0.8 …]`: version strings (item 7); the v3.0.6 kernel tests read the two parts (item 6); v3.0.7 recovery test now finds the Other-voluntary write in writeRecoveredOther (item 5); no other old assertion was changed (e2e-v302…v307 pass unchanged apart from these markers).

