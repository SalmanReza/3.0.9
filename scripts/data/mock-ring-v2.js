/* MOCKUP ONLY (v3.0.7 proposal): calmer progress figure. Same rings and meaning as progress-figure.js.
   Segments are exact SVG arc paths (no pathLength/dasharray), flat colours, no filters. */
import { figureLayout, CENTER, VIEWBOX } from '/src/progress-figure.js';
export const V2 = { strokes: { fard: 11, sunnah: 11, nafl: 11, voluntary: 13, seasonal: 11 }, gapDeg: 9 };
const P = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [CENTER + r * Math.cos(a), CENTER + r * Math.sin(a)]; };
const f = n => Number(n.toFixed(3));
function arc(r, a0, a1) {
  const [x0, y0] = P(r, a0), [x1, y1] = P(r, a1);
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}
export function figureSvgV2(flagsByLayer = {}) {
  const flags = k => (Array.isArray(flagsByLayer[k]) ? flagsByLayer[k] : []);
  const layout = figureLayout(flags('seasonal').length > 0);
  const parts = [];
  for (const layer of layout.layers) {
    const r = layout.rings[layer].r;
    const w = V2.strokes[layer] * layout.scale;
    const list = flags(layer);
    if (!list.length) { parts.push(`<circle class="pf2-track ${layer}" cx="${CENTER}" cy="${CENTER}" r="${f(r)}" stroke-width="${f(w)}"/>`); continue; }
    if (list.every(Boolean)) { parts.push(`<circle class="pf2-seg ${layer}" cx="${CENTER}" cy="${CENTER}" r="${f(r)}" stroke-width="${f(w)}"/>`); continue; }
    const step = 360 / list.length;
    // butt caps: the visible gap is exactly gapDeg at every radius-independent angle
    list.forEach((done, i) => {
      const a0 = i * step + V2.gapDeg / 2, a1 = (i + 1) * step - V2.gapDeg / 2;
      if (done && layer === 'nafl') parts.push(`<path class="pf2-line nafl" d="${arc(r, a0, a1)}" stroke-width="${f(w + 2 * layout.scale)}"/>`);
      parts.push(`<path class="pf2-${done ? 'seg' : 'track'} ${layer}" d="${arc(r, a0, a1)}" stroke-width="${f(w)}"/>`);
    });
  }
  return `<svg class="pf pf2" viewBox="0 0 ${VIEWBOX} ${VIEWBOX}" aria-hidden="true" focusable="false" shape-rendering="geometricPrecision"><defs><pattern id="hillahWide" patternUnits="userSpaceOnUse" width="18" height="18" patternTransform="rotate(45)"><rect width="18" height="18" fill="var(--l2-red)"/><rect width="7" height="18" fill="var(--l2-dark)"/></pattern></defs>${parts.join('')}</svg>`;
}
export const V2_CSS = `
body { --l2-fard:#F7F4EC; --l2-fard-track:rgba(247,244,236,.16); --l2-sunnah:#1E8E5A; --l2-sunnah-track:rgba(30,142,90,.20);
  --l2-nafl:#141414; --l2-nafl-track:rgba(255,255,255,.09); --l2-nafl-line:rgba(255,255,255,.38);
  --l2-red:#B3122E; --l2-dark:#141414; --l2-vol-track:rgba(179,18,46,.18); --l2-seasonal:#E8A33D; --l2-seasonal-track:rgba(232,163,61,.20); }
body[data-mode="light"] { --l2-fard:#2F6BD8; --l2-fard-track:rgba(47,107,216,.16);
  --l2-nafl-track:rgba(20,20,20,.10); --l2-nafl-line:transparent; --l2-vol-track:rgba(179,18,46,.14);
  --l2-seasonal:#D98B1C; --l2-seasonal-track:rgba(217,139,28,.20); }
.progress-visual { filter:none !important; }
.pf2 path, .pf2 circle { fill:none; stroke-linecap:butt; }
.pf2-seg.fard { stroke:var(--l2-fard); } .pf2-track.fard { stroke:var(--l2-fard-track); }
.pf2-line.nafl { stroke:var(--l2-nafl-line); }
.pf2-seg.sunnah { stroke:var(--l2-sunnah); } .pf2-track.sunnah { stroke:var(--l2-sunnah-track); }
.pf2-seg.nafl { stroke:var(--l2-nafl); paint-order:stroke; } .pf2-track.nafl { stroke:var(--l2-nafl-track); }
body:not([data-mode="light"]) .pf2-seg.nafl { stroke:var(--l2-nafl); outline:none; }
.pf2-seg.voluntary { stroke:url(#hillahWide); } .pf2-track.voluntary { stroke:var(--l2-vol-track); }
.pf2-seg.seasonal { stroke:var(--l2-seasonal); } .pf2-track.seasonal { stroke:var(--l2-seasonal-track); }
`;
