// v3.0.8 item 9: automatic layout checks run inside the page (puppeteer page.evaluate(layoutChecks, viewId)).
// Returns findings: overflow (page wider than the window), clip (text past its card or clipped by its own box),
// midword (a word broken across two lines), outside (a control outside its card), contrast (text below 3:1 on its background).
export function layoutChecks(viewId) {
  const out = [];
  const view = document.getElementById(viewId) || document.body;
  const W = window.innerWidth;
  const de = document.documentElement;
  if (de.scrollWidth > W + 1) out.push({ type: 'overflow', what: `page ${de.scrollWidth}px > ${W}px`, sel: widest() });
  function widest() {
    let worst = null;
    for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1 && (!worst || r.right > worst.r)) worst = { r: r.right, sel: desc(el) }; }
    return worst?.sel || '';
  }
  function desc(el) { return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`; }
  const visible = el => { if (!el.getClientRects().length) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const CARD = '.page-card, .live-event, .clock-card, .sky-panel, .settings-card, .weekly-record-card, .ref-card, .countdown-card, .next-card, .progress-panel, .prayer-card, .voluntary-item, .other-voluntary-card, .rakah-total-card, .countdown-focus, .clock-hero, .coord-card, .week-day, .forbidden-card, .astro-page-card, .clock-page-card, .ignored-event, .sky-zone-chip, .square-button, .secondary-button, .back-button';
  const roots = viewId === 'homeView' ? [view, document.querySelector('.topbar'), document.querySelector('.instrument-row')] : [view, document.querySelector('.topbar')];
  const seen = new Set();
  let cIndex = 0;
  document.querySelectorAll('[data-lc-contrast]').forEach(e => delete e.dataset.lcContrast);
  for (const rootEl of roots.filter(Boolean)) {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode; const el = node.parentElement;
      if (!el || seen.has(node) || !node.nodeValue.trim() || ['SCRIPT', 'STYLE', 'OPTION', 'TEXTAREA'].includes(el.tagName) || el.closest('svg, select, [hidden], .sr-only, .visually-hidden')) continue;
      seen.add(node);
      if (!visible(el)) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(r => r.width > 0.5);
      if (!rects.length) continue;
      const box = rects.reduce((a, r) => ({ l: Math.min(a.l, r.left), r: Math.max(a.r, r.right), t: Math.min(a.t, r.top), b: Math.max(a.b, r.bottom) }), { l: 1e9, r: -1e9, t: 1e9, b: -1e9 });
      const card = el.closest(CARD);
      const text = node.nodeValue.trim().slice(0, 50);
      if (card) {
        const c = card.getBoundingClientRect();
        // vertical: a text box includes the font's ascent/descent area, which may exceed a tight line-height without any ink
        // leaving the card, so up to 0.35em above/below is allowed; horizontal is strict
        const vt = 1.5 + 0.35 * parseFloat(getComputedStyle(el).fontSize || '16');
        if (box.l < c.left - 1.5 || box.r > c.right + 1.5 || box.t < c.top - vt || box.b > c.bottom + vt) out.push({ type: 'clip', what: `text past ${desc(card)} by ${Math.round(Math.max(c.left - box.l, box.r - c.right, c.top - box.t, box.b - c.bottom))}px`, text, sel: desc(el) });
      }
      // clipped inside its own box (overflow hidden/clip with content larger)
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (/(hidden|clip)/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1 && s.textOverflow !== 'ellipsis') { out.push({ type: 'clip', what: `clipped by ${desc(a)} (${a.scrollWidth}>${a.clientWidth})`, text, sel: desc(el) }); break; }
        if (a.matches(CARD)) break;
      }
      if (box.r > W + 1) out.push({ type: 'clip', what: 'text past the window', text, sel: desc(el) });
      // a word split across two lines
      const value = node.nodeValue; const re = /[\p{L}\p{M}\p{N}’'‘]{2,}/gu; let m;
      while ((m = re.exec(value))) {
        const wr = document.createRange(); wr.setStart(node, m.index); wr.setEnd(node, m.index + m[0].length);
        const tops = [...new Set([...wr.getClientRects()].filter(r => r.width > 0.5).map(r => Math.round(r.top)))];
        if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4) { out.push({ type: 'midword', what: `"${m[0]}" breaks across lines`, text, sel: desc(el) }); break; }
      }
      // contrast
      const s = getComputedStyle(el);
      const fg = rgba(s.color); const bg = background(el);
      if (fg && bg && fg[3] > 0.05) {
        const mixed = [0, 1, 2].map(i => fg[i] * fg[3] * Number(s.opacity || 1) + bg[i] * (1 - fg[3] * Number(s.opacity || 1)));
        const ratio = contrast(mixed, bg);
        const big = parseFloat(s.fontSize) >= 18.5 || (parseFloat(s.fontSize) >= 14 && Number(s.fontWeight) >= 700);
        if (ratio < 3 && !el.closest('button:disabled, [aria-disabled="true"], .is-locked, .future, .week-day.future, .app-version-label')) { el.dataset.lcContrast = String(cIndex); out.push({ type: 'contrast', what: `${ratio.toFixed(2)}:1${big ? ' (large)' : ''}`, text, sel: desc(el), cIndex: cIndex++, big, box: { x: box.l, y: box.t + window.scrollY, w: box.r - box.l, h: box.b - box.t } }); }
      }
    }
  }
  // controls outside their card
  for (const el of view.querySelectorAll('button, input, select, .part-tick i')) {
    if (!visible(el)) continue;
    const card = el.parentElement?.closest('.page-card, .live-event, .settings-card, .weekly-record-card, .clock-card, .sky-panel, .next-card, .countdown-focus');
    if (!card) continue;
    const r = el.getBoundingClientRect(); const c = card.getBoundingClientRect();
    if (r.width && (r.left < c.left - 1.5 || r.right > c.right + 1.5 || r.top < c.top - 1.5 || r.bottom > c.bottom + 1.5)) out.push({ type: 'outside', what: `${desc(el)} outside ${desc(card)}`, text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40), sel: desc(el) });
  }
  return out;
  function rgba(v) { const m = /rgba?\(([^)]+)\)/.exec(v || ''); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  function background(el) {
    let color = null;
    for (let a = el; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.backgroundImage && s.backgroundImage !== 'none' && !/url\(/.test(s.backgroundImage)) {
        const stops = [...s.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(x => rgba(x[0])).filter(c => c && c[3] > 0.5);
        if (stops.length) { const avg = [0, 1, 2].map(i => stops.reduce((t, c) => t + c[i], 0) / stops.length); return color ? blend(color, avg) : avg; }
        return null; // unknown gradient: skip
      }
      const c = rgba(s.backgroundColor);
      if (c && c[3] > 0) { color = color ? blendUnder(color, c) : c; if (color[3] >= 0.98) return color.slice(0, 3); }
    }
    return color ? blend(color, [255, 255, 255]) : [255, 255, 255];
  }
  function blendUnder(top, under) { const a = top[3] + under[3] * (1 - top[3]); return [0, 1, 2].map(i => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / (a || 1)).concat(a); }
  function blend(c, base) { const a = c.length > 3 ? c[3] : 1; return [0, 1, 2].map(i => c[i] * a + base[i] * (1 - a)); }
  function lum(c) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
}

// The style-based contrast estimate cannot see layered gradients, glass and images, so every candidate is re-measured
// from real pixels: the page is captured once with its text and once with the candidate texts made transparent; each
// candidate's contrast is the 95th percentile of per-pixel contrast between the two captures inside its text box
// (the solid glyph cores against what is really behind them).
export async function pixelContrastAll(page, findings) {
  const list = findings.filter(f => f.type === 'contrast' && f.box && f.box.w >= 2 && f.box.h >= 2);
  if (!list.length) return new Map();
  const shoot = () => page.screenshot({ encoding: 'base64', type: 'png', fullPage: true });
  await page.evaluate(() => { const st = document.createElement('style'); st.id = 'lcNoAnim'; st.textContent = '*,*::before,*::after{transition:none!important;animation-play-state:paused!important;caret-color:transparent!important}'; document.head.append(st); });
  const a = await shoot();
  await page.evaluate(() => { const st = document.createElement('style'); st.id = 'lcHide'; st.textContent = '[data-lc-contrast]{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}'; document.head.append(st); });
  const b = await shoot();
  await page.evaluate(() => { document.getElementById('lcHide')?.remove(); document.getElementById('lcNoAnim')?.remove(); });
  const boxes = list.map(f => [f.box.x, f.box.y, f.box.w, f.box.h]);
  const res = await page.evaluate(async (a, b, boxes) => {
    const load = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'data:image/png;base64,' + src; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const ctx = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x; };
    const ca = ctx(ia), cb = ctx(ib);
    const lum = (r, g, bl) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl); };
    return boxes.map(([x, y, w, h]) => {
      x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(ia.width - x, Math.ceil(w)); h = Math.min(ia.height - y, Math.ceil(h));
      if (w < 2 || h < 2) return null;
      const da = ca.getImageData(x, y, w, h).data, db = cb.getImageData(x, y, w, h).data;
      const ratios = [];
      for (let i = 0; i < da.length; i += 4) {
        const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (d < 12) continue;
        const p = lum(da[i], da[i + 1], da[i + 2]), q = lum(db[i], db[i + 1], db[i + 2]);
        ratios.push((Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05));
      }
      if (ratios.length < 4) return null;
      ratios.sort((m, n) => m - n);
      return ratios[Math.floor(ratios.length * 0.95)];
    });
  }, a, b, boxes);
  return new Map(list.map((f, k) => [f, res[k]]));
}
