/* Ink and marking. Everything is measured in a 1024 square, y down. A written stroke is a list of [x, y, width]. */
const Ink = (() => {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const length = p => p.reduce((s, q, i) => i ? s + dist(q, p[i - 1]) : 0, 0);
  function resample(p, n = 28) {
    const total = length(p); if (!total) return Array(n).fill(p[0]);
    const step = total / (n - 1), out = [p[0]]; let need = step, i = 1, prev = p[0];
    while (out.length < n - 1 && i < p.length) { const d = dist(prev, p[i]); if (d >= need) { const k = need / d; prev = [prev[0] + (p[i][0] - prev[0]) * k, prev[1] + (p[i][1] - prev[1]) * k]; out.push(prev); need = step; } else { need -= d; prev = p[i++]; } }
    while (out.length < n) out.push(p.at(-1)); return out;
  }
  const mean = (a, b) => a.reduce((s, q, i) => s + dist(q, b[i]), 0) / a.length;
  /* Compare one written stroke with the model. later: centre lines of the strokes still to come. */
  function mark(stroke, model, later = []) {
    const a = resample(stroke), b = resample(model), gap = mean(a, b), back = mean([...a].reverse(), b), ratio = length(a) / length(b);
    const score = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, gap - 7) * .72)));
    const dx = a.reduce((s, q, i) => s + q[0] - b[i][0], 0) / a.length, dy = a.reduce((s, q, i) => s + q[1] - b[i][1], 0) / a.length;
    const short = length(b) < 260, limit = short ? 72 : 80;
    if (back < gap * .6 && back < 130) return { ok: false, score, why: 'fRev' };
    if (gap > 70 && later.some(m => mean(a, resample(m)) < gap * .5)) return { ok: false, score, why: 'fOrder' };
    if (ratio < .6) return { ok: false, score, why: 'fShort' };
    if (ratio > 1.65) return { ok: false, score, why: 'fLong' };
    if (gap <= limit) return { ok: true, score, why: score >= 82 ? 'fGood' : 'fOk' };
    const why = Math.max(Math.abs(dx), Math.abs(dy)) < gap * .6 ? 'fOff' : Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'fHigh' : 'fLow') : (dx < 0 ? 'fLeft' : 'fRight');
    return { ok: false, score, why };
  }
  /* A brush: slower is wider, and a stylus follows pressure. */
  function brush(points) {
    let w = 0; const out = [], sm = points.map((p, i) => { let x = 0, y = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(points.length - 1, i + 3); k++) { const g = 4 - Math.abs(k - i); if (Math.min(i, points.length - 1 - i) < Math.abs(k - i)) continue; x += points[k][0] * g; y += points[k][1] * g; n += g; } return [x / n, y / n]; }); // steadies shaky input, keeps both ends where they were
    points.forEach((p, i) => { const q = out.at(-1); const speed = i ? dist(p, points[i - 1]) / Math.max(4, p[2] - points[i - 1][2]) : 0; const want = p[3] != null ? 26 + p[3] * 92 : 92 - Math.min(48, speed * 13); w = i ? w + (want - w) * .16 : 70; if (!q || dist(sm[i], q) > 5) out.push([Math.round(sm[i][0]), Math.round(sm[i][1]), Math.round(w)]); });
    return out;
  }
  /* Outline of a stroke as a path: soft at the start, a little finer at the end */
  function path(s) {
    if (!s?.length) return '';
    if (s.length === 1) { const [x, y, w] = s[0], r = w / 2; return `M${x - r} ${y}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 ${-w} 0Z`; }
    const L = [], R = [], n = s.length;
    s.forEach((p, i) => { const a = s[Math.max(0, i - 2)], b = s[Math.min(n - 1, i + 2)], l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, left = n - 1 - i, r = p[2] / 2 * (left < 4 ? .62 + left * .095 : 1); L.push([p[0] + nx * r, p[1] + ny * r]); R.push([p[0] - nx * r, p[1] - ny * r]); });
    const f = v => v.toFixed(0), curve = q => q.slice(1).map((p, i) => `Q${f(q[i][0])} ${f(q[i][1])} ${f((q[i][0] + p[0]) / 2)} ${f((q[i][1] + p[1]) / 2)}`).join('') + `L${f(q.at(-1)[0])} ${f(q.at(-1)[1])}`;
    const r0 = f(s[0][2] / 2), r1 = f(s.at(-1)[2] / 2 * .62), back = [...R].reverse();
    return `M${f(L[0][0])} ${f(L[0][1])}${curve(L)}A${r1} ${r1} 0 0 0 ${f(back[0][0])} ${f(back[0][1])}${curve(back)}A${r0} ${r0} 0 0 0 ${f(L[0][0])} ${f(L[0][1])}Z`;
  }
  /* Simulated handwriting for the sample class: the model, with a wobble */
  function simulate(ch, hand, seed) {
    let s = seed * 7919 + ch.charCodeAt(0); const rnd = () => { s = (s + 0x6D2B79F5) | 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296 - .5; };
    const mess = (1 - hand) * 130 + 12;
    return STROKES[ch].m.map(m => { const dx = rnd() * mess, dy = rnd() * mess, bend = rnd() * mess, p = resample(m, 26), w0 = 66 + rnd() * 30; return p.map(([x, y], i) => { const k = i / 25, c = Math.sin(k * Math.PI) * bend; return [Math.round(x + dx + c * .4 + rnd() * mess * .06), Math.round(y + dy + c), Math.round(w0 + Math.cos(k * 6) * 10)]; }); });
  }
  return { mark, brush, path, simulate, length };
})();
