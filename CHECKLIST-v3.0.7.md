# Prayer Times v3.0.7 — checklist against the approved command

Built on v3.0.6. English and Bangla throughout. Unit checks: `tests/v307.test.js`. Browser checks: `scripts/e2e-v307.mjs`
(EN and BN, faked clock). Older assertions changed on purpose are marked `[changed in v3.0.7 …]`.

| Item | Done | Evidence |
|---|---|---|
| A. Ignore on every prayer event card (Fard and voluntary; home, Record previous prayer, recovery cards, countdown page, clock page), left of Mark Complete, "Ignore" / "উপেক্ষা করুন". Hides until the event's time ends, records and counts nothing, survives a restart, kept by backup replace and merge (`record.ignored`, never `closed`); Undo / "ফিরিয়ে আনুন" | yes | e2e [A] (35 checks), unit A |
| B. Recovery needs only the one Fard just before; texts EN/BN | yes | e2e [B], unit B |
| C. GeoNames cities15000 (CC BY 4.0) bundled and trimmed (34,253 places, 1,165,849 bytes); most populous within 10 km, else nearest; "near Savar, BD" / "Savar, BD-এর কাছে"; none → coordinates only; offline; CSP unchanged; English names in Bangla; attribution in About and LICENSES | yes | e2e [C], unit C |
| D. `paused.end.getTime` fixed; clock page normal during Zawal / sunrise / before sunset, no page errors, glide runs | yes | e2e [D] (faked clock 06:25, 11:42, 17:00), unit D |
| E. Astrolabe hover enlarge (scale 1.025 + shadow, same transition), on the SVG, not while rotating/turning; big page unchanged | yes | e2e [E], unit E |
| F. Ring as mock-ring.png / progress-figure-v2.js: widths 11/11/11/13/11, exact arcs, square ends, 9° gaps, full ring = one circle, no shadows/glows/sweep/close, rebuilt only on day/tick change, stripes 18 / 45° / 7 on #B3122E, dark and light colours, disc blue on light and white on dark | yes | e2e [F]: app ring vs mockup screenshots, 0 of 78,400 pixels differ (Obsidian and Pearl Mint); colours on Obsidian, Pearl Mint, Mist Blue, Sky Lilac; unit F |
| G. Automatic "Record previous prayer" back; recovery (Settings) extended to voluntary prayers, Sunnah/Nafl parts and Other voluntary prayers via the normal card and Mark Complete, marked "recorded after its time"; Fard path unchanged | yes | e2e [G], unit G |
| H. Clock page glide smooth incl. forbidden time; hands on their own overlaid layers (CSS transform, will-change); look unchanged | yes | e2e [D] glide + [H], unit H |
| I. Bangla: each digit of the live clock and every countdown in a fixed-width cell measured per font (`--dg-w`); English unchanged | yes | e2e [I] (3 fonts; every countdown on home, countdown page, clock page), unit I |
| J. Version 3.0.7 everywhere; CHANGELOG, README, this checklist, TEST-RESULTS | yes | unit J, e2e [J] |

## Interpretations (where the command left a choice)
- **A.** An ignored event also stays out of "Record previous prayer" after its time ends (otherwise ignoring would be undone the moment the window ends). The ignored card leaves a one-line "Ignored: … · Undo" note so Undo is always reachable. Ignoring a recovery "Other voluntary prayers" card cancels that recovery.
- **C.** "Else the nearest" is capped at 50 km; farther than that only the coordinates are shown (e.g. at sea). The town is looked up in memory at start-up, on save and after a backup restore; it is not stored in the data or the backup. Bangla wording: "Savar, BD-এর কাছে". Dhaka's default coordinates (23.8103, 90.4125) give "near Pallabi, BD": Dhaka's own GeoNames point is 11 km away, so the 10 km rule picks Pallabi.
- **G.** The automatic section uses the v3.0.3 rule (an ended event with something unrecorded, until its existing record-window lock). Rule B (one Fard just before recorded) gates recovery: Settings opens the picked voluntary / Sunnah-Nafl / Other item as a card under "Record previous prayer · Recovery" for the current prayer day; Mark Complete re-checks rule B. Parts are offered only for a recorded Fard; Other voluntary prayers only for sealed days of the last 8 days.
- **F.** The legend dot for Fard follows the ring colour; prayer-card tick circles keep their old colours (not part of the ring). The "5/5" label on the disc is dark on dark themes and white on light themes for contrast.
- **H.** The glide was broken by D's crash; with D fixed and the hands on their own layers it runs. The per-hand shadow stays inside each hand layer.

## Test results (details in TEST-RESULTS.md)
- `npm test` 494 / 489 passed / 0 failed / 5 skipped (v3.0.6: 481/476/0/5). `npm run check` and `npm run web:build` passed.
- e2e-v307 118/118; e2e-v306 151/151, e2e-v305 112/112, e2e-v304 167/167, e2e-v303 73/73, e2e-v302 86/86.
- Side by side with v3.0.6: 28 pairs, 0 page errors, every text difference traced to A, B, C, G or J.

## Old assertions changed on purpose
All marked `[changed in v3.0.7 …]`: version strings (J); ring sweep/close animation (F); live clock and preferred countdown written through digit cells (I); card footer starts with Ignore (A); late Mark Complete allowed for recovery cards, pending pruning keeps recovery days, recovery parts skip tick order, automatic Record previous prayer back (G, unit and e2e-v302 B4 / e2e-v304 E/F).
