v3.0.8 evidence
- e2e-v308-results.txt: scripts/e2e-v308.mjs sections 1-8 (123/123).
- e2e-v308-S-sweep-results.txt / S-findings-final.json: final item 9 sweep, 71 configurations, 382 views (7 widths x compact on/off x EN/BN on every view; every bundled font; every theme). One finding (p.ref-guide 2.98:1 on Ivory with IBM Plex Sans at 768px), fixed afterwards and re-measured.
- S-unique-quick-sweep-1.txt, -2.txt, S-unique-first-full-sweep.txt: earlier sweep findings that led to the fixes listed in CHECKLIST-v3.0.8.md. Quick sweep 1 used a style-based contrast estimate (many false positives); from sweep 2 on, contrast is measured from pixels.
- e2e-v307 ... v302-results.txt: older browser suites on the final code, run one at a time.
- sweep-samples/: 10 screenshots from the final sweep, reduced to 720 px wide and the top 1100 px (JPEG) so the release zip stays in two parts.
Screenshots are headless Chrome on Linux; the "System" font is the Linux fallback, not Segoe UI.
