v3.0.9 evidence
- e2e-v309-items-results.txt: scripts/e2e-v309.mjs items 1–7 (100/100).
- e2e-v309-S-sweep-results.txt / S-findings-first.json / S-unique-first-full-sweep.txt: first item 8 sweep, 71 configurations, 382 views. 7 contrast findings, all on astro-1920-bn-n-Linen-kalpurush (eyebrow and muted labels 2.02–2.77:1). Fixed afterwards (light-theme eyebrow/muted darkened; Bangla eyebrow letter-spacing tightened) and re-measured: see remeasure-contrast.txt (10/10 configs, including the original failure, all ≥3:1).
- e2e-v308-S-sweep-results.txt / S-unique-v308-suite-sweep.txt: the v3.0.8 sweep suite run on this build (71 configurations, 382 views). One unique contrast finding: span.dg “০” at 2.95:1 on astro-1440-bn-n-Obsidian-system. A slightly heavier Bangla digit weight was added; remeasure-contrast.txt includes this config, now ≥3:1.
- e2e-v308-items-first.txt and e2e-v308-items-retry-257.txt: sections 1–8. First run 117 passed, 6 failed (768px tick overflow, collapsed recovery card, version label). After the tick-row CSS, expandHomeCards on recovery, and the v3.0.9 version bump, ONLY=2,5,7 retried 50/0. Combined 123/123.
- e2e-v307 … v304-results.txt: older suites on this code, run one at a time, all passed (118, 151, 112, 167).
- e2e-v303-results.txt and e2e-v302-results.txt: written after the intended-change assertion updates (item 4 reward box; item 5 expand after reload).
- sweep-samples/: 5 screenshots from the first full sweep, reduced (about 440–480 px wide, JPEG) so the release zip stays in two parts. Full-size originals stay in the build work folder. The Linen+Kalpurush astrolabe shot is from before the contrast CSS.
Screenshots are headless Chrome on Linux; the “System” font is the Linux fallback, not Segoe UI.
