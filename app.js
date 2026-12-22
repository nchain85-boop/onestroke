{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('onestroke.' + k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem('onestroke.' + k, JSON.stringify(v)); } catch {} };
let lang = load('lang', /^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en');
let work = load('work', {}), student = load('student', null), rings = load('rings', {}), seal = load('seal', '');
let form = { name: '', email: '', pay: 'ok' }, chosen = 'you', toastTimer, shown = null;
const t = (k, v = {}) => TEXT[k][lang].replace(/\{(\w)\}/g, (_, x) => v[x]);
const L = o => o[lang], money = () => lang === 'zh' ? '¥' + PRICE.cny : '£' + PRICE.gbp;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const done = i => !!work[LESSONS[i].ch];
const state = i => done(i) ? 'done' : i === 0 ? 'open' : !student ? 'locked' : done(i - 1) ? 'ready' : 'wait';
const canOpen = i => ['done', 'open', 'ready'].includes(state(i));
const nextUp = () => LESSONS.findIndex((_, i) => !done(i));

/* ---------- drawing characters ---------- */
const RULES = `<g class="rules"><rect class="frame" x="3" y="3" width="1018" height="1018"/><path class="dash" d="M512 0V1024M0 512H1024M0 0L1024 1024M1024 0L0 1024"/></g>`;
const FLIP = 'translate(0 900) scale(1 -1)';
const model = (ch, cls = 'trace') => `<g class="${cls}" transform="${FLIP}">${STROKES[ch].s.map(d => `<path d="${d}"/>`).join('')}</g>`;
const RING = '<path class="ring" d="M806 178C640 26 268 48 132 300S120 878 420 956 958 800 940 452 742 118 604 92"/>';
const hand = (strokes, cls = 'ink') => `<g class="${cls}">${strokes.map(s => `<path d="${Ink.path(s)}"/>`).join('')}</g>`;
const mine = ch => work[ch] ? (work[ch].paper ? model(ch, 'ink') : hand(work[ch].strokes)) : model(ch);
const svg = (inner, label = '') => `<svg viewBox="0 0 1024 1024" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${inner}</svg>`;
const cell = (inner, label) => `<div class="cell">${svg(RULES + inner, label)}</div>`;
const pad = ch => `<div class="cell pad" data-pad="${ch}" role="group" aria-label="${esc(t('padLabel', { c: ch }))}">${svg(RULES + '<g class="under"></g><g class="over"></g>')}</div>`;

/* ---------- the practice pad ---------- */
function practise(el, { onStroke, onDone }) {
  const ch = el.dataset.pad, data = STROKES[ch], under = $('.under', el), over = $('.over', el); let at = 0, misses = 0, tries = 0, written = [], scores = [], raw = null, live = null, busy = false, stop = 0;
  const base = () => { under.innerHTML = `<g class="trace" transform="${FLIP}">${data.s.map((d, i) => i < at ? '' : `<path class="${i === at ? 'on' : ''}" d="${d}"/>`).join('')}</g>`; if (at < data.m.length) { const [x, y] = data.m[at][0]; under.innerHTML += `<circle class="start" cx="${x}" cy="${y}" r="17"/>`; } };
  const add = (d, cls) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); over.append(p); return p; };
  const spot = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1024, (e.clientY - r.top) / r.height * 1024, e.timeStamp, e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : null]; };
  const again = () => { stop++; busy = false; at = misses = 0; written = []; scores = []; over.innerHTML = ''; base(); };
  async function watch(from = 0, to = data.s.length) {
    const run = ++stop; busy = true; over.innerHTML = ''; written.slice(0, from).forEach(s => add(Ink.path(s), 'ink'));
    for (let i = from; i < to && run === stop; i++) {
      const id = 'c' + Math.random().toString(36).slice(2), d = data.m[i], line = 'M' + d.map(p => p.join(' ')).join('L'), len = Ink.length(d) + 170;
      over.insertAdjacentHTML('beforeend', `<clipPath id="${id}"><path transform="${FLIP}" d="${data.s[i]}"/></clipPath><path class="show" clip-path="url(#${id})" d="${line}" stroke-dasharray="${len}" stroke-dashoffset="${len}"/>`);
      const p = over.lastElementChild, ms = calm() ? 1 : 320 + len * .75; p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: ms, fill: 'forwards', easing: 'ease-in-out' }); await new Promise(r => setTimeout(r, ms + (calm() ? 350 : 170)));
    }
    if (run !== stop) return; await new Promise(r => setTimeout(r, 500)); if (run !== stop) return; over.innerHTML = ''; written.forEach(s => add(Ink.path(s), 'ink')); busy = false; base();
  }
  el.addEventListener('pointerdown', e => { if (busy || at >= data.s.length || e.button || raw) return; e.preventDefault(); el.setPointerCapture(e.pointerId); raw = [spot(e)]; raw.id = e.pointerId; live = add(Ink.path(Ink.brush(raw)), 'ink'); });
  el.addEventListener('pointermove', e => { if (!raw || e.pointerId !== raw.id) return; for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) raw.push(spot(m)); live.setAttribute('d', Ink.path(Ink.brush(raw))); });
  const end = e => {
    if (!raw || e.pointerId !== raw.id) return; const s = Ink.brush(raw); raw = null;
    if (e.type === 'pointercancel' || Ink.length(s) < 40) { live.remove(); return; }
    const m = Ink.mark(s, data.m[at], data.m.slice(at + 1));
    if (!m.ok) { misses++; live.setAttribute('class', 'miss'); const gone = live; setTimeout(() => gone.remove(), 700); onStroke({ ...m, at, help: misses >= 3 }); if (misses >= 3) { misses = 0; tries++; setTimeout(() => watch(at, at + 1), 750); } return; }
    written.push(s); scores.push(m.score); misses = 0; at++; base(); onStroke({ ...m, at });
    if (at === data.s.length) { const score = Math.round(scores.reduce((a, b) => a + b) / scores.length); onDone({ score, strokes: written, tries: tries + 1 }); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  base(); return { again, watch: () => { if (at >= data.s.length) again(); return watch(at); }, stop: () => { stop++; } };
}
function record(ch, r) { const old = work[ch]; if (!old || old.paper || r.score >= old.score) work[ch] = { ...r, tries: (old?.tries || 0) + r.tries }; else old.tries += r.tries; keep('work', work); }

/* ---------- pages ---------- */
const seals = name => { const c = [...(name || (lang === 'zh' ? '一横' : 'OS')).trim()].slice(0, 4), n = c.length, latin = c.some(x => /[\u0000-\u024f]/.test(x)); const pos = n === 1 ? [[50, 53, 74]] : n === 2 ? (latin ? [[29, 53, 46], [71, 53, 46]] : [[50, 29, 44], [50, 73, 44]]) : latin ? [[28, 29, 42], [72, 29, 42], [28, 73, 42], [72, 73, 42]] : [[72, 29, 42], [72, 73, 42], [28, n === 3 ? 51 : 29, 42], [28, 73, 42]]; return `<svg viewBox="0 0 100 100" aria-hidden="true">${c.map((x, i) => `<text x="${pos[i][0]}" y="${pos[i][1]}" font-size="${pos[i][2]}" text-anchor="middle" dominant-baseline="central" fill="#fff">${esc(x)}</text>`).join('')}</svg>`; };
const scroll = () => `<div class="scroll" role="img" aria-label="${esc(t('pT'))}">${PIECE.map(c => svg(mine(c))).join('')}<div class="stamp">${seals(seal || student?.name)}</div></div>`;
const caption = i => ({ done: work[LESSONS[i].ch]?.paper ? t('onPaper') : work[LESSONS[i].ch] ? `${t('match')} ${work[LESSONS[i].ch].score}%` : '' })[state(i)] || t(state(i));

function home() {
  const n = nextUp(), first = work['一'];
  return `<section class="hero wrap"><div class="say"><h1>${t('hero')}</h1><p id="hint">${t(first ? 'heroDone' : 'heroP')}</p></div>${pad('一')}<div class="after"><div class="told" id="told" role="status"></div><div id="hero-go">${first ? heroGo(n) : ''}</div></div></section>
<section class="sheet wrap"><h2>${t('sheet')}</h2><p>${t('sheetP')}</p><ol>${LESSONS.map((l, i) => `<li><a href="#lesson-${i + 1}">${cell(mine(l.ch) + (rings['you' + l.ch] ? RING : ''))}<div class="cap"><b>${lang === 'zh' ? l.ch + ' ' + l.py : l.ch + ' ' + l.en}</b>${caption(i)}</div></a></li>`).join('')}</ol></section>
<section class="band"><div class="wrap"><div><h2>${t('pieceT')}</h2><p>${t('pieceP')}</p><a class="btn" href="#piece">${t('pieceGo')}</a></div>${scroll()}</div></section>
<section class="pricing"><div class="wrap"><div><h2>${t('priceT')}</h2><p>${t('priceP')}</p></div><span class="fee">${money()}</span>${student ? `<b>${t('enrolled')}</b>` : `<a class="btn" href="#enrol">${t('enrol')}</a>`}</div></section>
<section class="notes wrap">${['need', 'mark', 'can'].map(k => `<div><h3>${t(k + 'T')}</h3><p>${t(k + 'P')}</p></div>`).join('')}</section>`;
}
const heroGo = n => n < 0 ? `<a class="btn" href="#piece">${t('pieceGo')}</a>` : `<a class="btn" href="#lesson-${n + 1}">${n === 1 ? t('go') : t('cont', { c: LESSONS[n].ch })}</a>`;

function lesson(i) {
  const l = LESSONS[i], w = work[l.ch], st = state(i);
  const head = `<div class="lead"><h1 lang="zh-Hans">${l.ch}</h1><span>${l.py}${lang === 'en' ? ', ' + l.en : ''}</span></div>`;
  if (!canOpen(i)) return `<section class="stop wrap">${head}<p>${st === 'locked' ? t('needEnrol') : t('needPrev', { c: LESSONS[i - 1].ch })}</p>${st === 'locked' ? `<a class="btn" href="#enrol">${t('enrol')} ${money()}</a>` : `<a class="btn" href="#lesson-${nextUp() + 1}">${t('cont', { c: LESSONS[nextUp()].ch })}</a>`}</section>`;
  return `<section class="lesson wrap"><nav class="track" aria-label="${t('sheet')}">${LESSONS.map((x, k) => `<a href="#lesson-${k + 1}"${k === i ? ' aria-current="page"' : ''} aria-label="${t('lesson', { n: k + 1 })} ${x.ch}, ${caption(k)}"><div class="cell">${svg(mine(x.ch))}</div></a>`).join('')}</nav>
<div>${pad(l.ch)}<div class="told" id="told" role="status">${t('now', { n: 1, s: strokeName(l, 0) })}</div><div class="acts"><button type="button" class="btn line" data-watch>${t('watch')}</button><button type="button" class="btn line" data-again>${t('again')}</button><span id="next">${w ? nextBtn(i) : ''}</span></div></div>
<div class="side">${head}<div><h3>${t('tip')}</h3><p>${L(l.tip)}</p></div><div><h3>${t('order')}</h3><ol class="order">${l.strokes.map((s, k) => `<li data-k="${k}"${k ? '' : ' class="is"'}>${k + 1}. ${strokeName(l, k)}</li>`).join('')}</ol></div><div id="best">${best(i)}</div>${w ? '' : `<button type="button" class="plain" data-paper>${t('paper')}</button>`}</div></section>`;
}
const strokeName = (l, k) => lang === 'zh' ? l.strokes[k][0] : l.strokes[k][0] + ' ' + l.strokes[k][1];
const nextBtn = i => i === LESSONS.length - 1 ? `<a class="btn" href="#piece">${t('pieceGo')}</a>` : canOpen(i + 1) || !student ? `<a class="btn" href="#lesson-${i + 2}">${t('next')}</a>` : '';
const best = i => { const c = LESSONS[i].ch, w = work[c]; return w ? `<div class="mine">${cell(mine(c) + (rings['you' + c] ? RING : ''), c)}<div>${w.paper ? `<b>${t('onPaper')}</b>` : `<span>${t('best')}</span><div class="score">${w.score}%</div>`}${rings['you' + c] ? `<b style="color:var(--red)">${t('circled')}</b>` : ''}</div></div>` : ''; };

function enrol() {
  if (student) return `<section class="stop wrap"><h1>${t('enrolled')}</h1><a class="btn" href="#${nextUp() < 0 ? 'piece' : 'lesson-' + (nextUp() + 1)}">${nextUp() < 0 ? t('pieceGo') : t('cont', { c: LESSONS[nextUp()].ch })}</a></section>`;
  const f = (k, type, help) => `<div class="field"><label for="f-${k}">${t(k)}${help ? `<small>${help}</small>` : ''}</label><input id="f-${k}" name="${k}" type="${type}" autocomplete="${k}" value="${esc(form[k])}" aria-describedby="e-${k}"><p class="err" id="e-${k}"></p></div>`;
  return `<section class="enrol wrap"><h1 style="font-size:clamp(38px,6vw,64px)">${t('eT')}</h1><form novalidate id="form"><p class="alert" id="alert" role="alert" tabindex="-1" hidden></p>${f('name', 'text', t('nameP'))}${f('email', 'email')}<fieldset><legend><b>${t('pay')}</b></legend><p>${t('payP')}</p><div class="opts">${[['ok', 'payOk'], ['no', 'payNo']].map(([v, k]) => `<label><input type="radio" name="pay" value="${v}"${form.pay === v ? ' checked' : ''}>${t(k)}</label>`).join('')}</div></fieldset><button class="btn" id="submit">${t('submit')} ${money()}</button></form></section>`;
}
function piece() {
  const left = PIECE.filter(c => !work[c]);
  return `<section class="piece wrap"><h1 style="font-size:clamp(38px,6vw,72px)">${t('pT')}</h1><p>${left.length ? t('pLeft', { c: left.join(lang === 'zh' ? '、' : ', ') }) : t('pDone')}</p>${scroll()}<div class="field"><label for="f-seal">${t('seal')}</label><input id="f-seal" name="seal" maxlength="8" autocomplete="off" value="${esc(seal || student?.name || '')}"></div><div class="acts" style="margin-top:20px">${left.length ? `<a class="btn" href="#lesson-${nextUp() + 1}">${t('cont', { c: LESSONS[nextUp()].ch })}</a>` : `<button type="button" class="btn" data-save>${t('save')}</button>`}</div></section>`;
}
function teacher() {
  const people = [{ id: 'you', name: student?.name ? `${student.name} (${t('you')})` : t('you'), at: LESSONS.filter(l => work[l.ch]).length, you: true }, ...CLASS.map((c, i) => ({ id: 's' + i, name: L(c), at: c.at, hand: c.hand, seed: i + 3 }))];
  const has = (p, k) => p.you ? !!work[LESSONS[k].ch] : k < p.at, art = (p, k) => { const c = LESSONS[k].ch; return !has(p, k) ? model(c) : p.you ? mine(c) : hand(Ink.simulate(c, p.hand, p.seed)); };
  const who = people.find(p => p.id === chosen), top = TRIES.indexOf(Math.max(...TRIES));
  return `<section class="class wrap"><h1 style="font-size:clamp(40px,6vw,72px)">${t('tT')}</h1><p>${t('tP')} ${t('tSample')}</p><dl class="stats">${[['students', people.length], ['finishedN', people.filter(p => p.at === 8).length], ['writtenN', people.reduce((a, p) => a + p.at, 0)]].map(([k, n]) => `<div><dt>${t(k)}</dt><dd>${n}</dd></div>`).join('')}</dl>
<div class="pairs"><ul class="roll">${people.map(p => `<li><button type="button" data-who="${p.id}" aria-pressed="${p.id === chosen}"><b>${esc(p.name)}</b><span class="eight" aria-label="${p.at}/8">${LESSONS.map((_, k) => svg(art(p, k))).join('')}</span></button></li>`).join('')}</ul>
<div class="look"><h2 tabindex="-1" id="who">${esc(who.name)}</h2><p>${who.at ? t('circleP') : t('none')}</p><div class="book">${LESSONS.map((l, k) => { const on = rings[who.id + l.ch]; return has(who, k) ? `<button type="button" data-ring="${who.id + l.ch}" aria-pressed="${!!on}" aria-label="${t(on ? 'uncircle' : 'circle', { c: l.ch })}">${cell(art(who, k) + (on ? RING : ''))}</button>` : `<span>${cell(art(who, k))}</span>`; }).join('')}</div></div></div>
<div class="hard"><h2>${t('stuck')}</h2><p>${t('stuckP', { c: LESSONS[top].ch })}</p><ol>${LESSONS.map((l, k) => `<li${k === top ? ' class="top1"' : ''}><b lang="zh-Hans">${l.ch}</b><div style="width:${TRIES[k] / TRIES[top] * 100}%">${t('tries', { n: TRIES[k] })}</div></li>`).join('')}</ol></div></section>`;
}

/* ---------- drawing pages ---------- */
const route = () => { const h = location.hash.slice(1), m = h.match(/^lesson-([1-8])$/); return m ? h : ['enrol', 'piece', 'teacher'].includes(h) ? h : 'home'; };
let pen = null;
function draw() {
  const r = route(), i = r.startsWith('lesson-') ? +r.slice(7) - 1 : -1; pen?.stop(); pen = null;
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en-GB'; document.title = (i >= 0 ? LESSONS[i].ch + ' · ' : '') + t('title');
  $('#main').innerHTML = i >= 0 ? lesson(i) : ({ home, enrol, piece, teacher })[r]();
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t)); $('.skip').textContent = t('skip'); $('#reset').textContent = t('reset'); $('#lang').textContent = t('lang'); $('#lang').lang = lang === 'zh' ? 'en' : 'zh-Hans';
  $('#to-teacher').textContent = t(r === 'teacher' ? 'home' : 'teacher'); $('#to-teacher').href = r === 'teacher' ? '#home' : '#teacher';
  const el = $('.pad'); if (el) pen = practise(el, i >= 0 ? inLesson(i) : inHero);
  if (shown !== null && shown !== r) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } shown = r;
}
const tell = h => { const e = $('#told'); if (e) e.innerHTML = h; };
const say = r => `${t(r.why)}${r.ok ? ` <b>${r.score}%</b>` : r.help ? ' ' + t('fHelp') : ''}`;
const inHero = { onStroke: r => tell(say(r)), onDone: r => { record('一', r); $('#hint').textContent = t('heroDone'); $('#hero-go').innerHTML = heroGo(nextUp()); refreshSheet(); } };
function refreshSheet() { const c = $('.sheet li .cell'); if (c) { c.outerHTML = cell(mine('一')); $('.sheet .cap').innerHTML = `<b>${lang === 'zh' ? '一 yī' : '一 one'}</b>${caption(0)}`; } if (student) return; }
const inLesson = i => ({
  onStroke: r => { const l = LESSONS[i]; $$('.order li').forEach((e, k) => e.className = k === r.at ? 'is' : k < r.at ? 'was' : ''); tell(say(r) + (r.ok && r.at < l.strokes.length ? ' ' + t('now', { n: r.at + 1, s: strokeName(l, r.at) }) : '')); },
  onDone: r => { record(LESSONS[i].ch, r); after(i, t('finished', { n: r.score })); }
});
function after(i, msg) { tell(`<b>${msg}</b>`); $('#best').innerHTML = best(i); $('#next').innerHTML = nextBtn(i); $('[data-paper]')?.remove(); $$('.track a').forEach((a, k) => { $('.cell', a).innerHTML = svg(mine(LESSONS[k].ch)); a.setAttribute('aria-label', `${t('lesson', { n: k + 1 })} ${LESSONS[k].ch}, ${caption(k)}`); }); }
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3000); }

/* ---------- saving the finished piece ---------- */
async function save() {
  await document.fonts.load('700 60px WenKai', '一').catch(() => {});
  const c = document.createElement('canvas'), W = 2400, H = 780, S = 520; c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#171412';
  PIECE.forEach((ch, i) => { x.save(); x.translate(80 + i * 505, 130); x.scale(S / 1024, S / 1024); if (work[ch].paper) { x.translate(0, 900); x.scale(1, -1); STROKES[ch].s.forEach(d => x.fill(new Path2D(d))); } else work[ch].strokes.forEach(s => x.fill(new Path2D(Ink.path(s)))); x.restore(); });
  const q = 176, X = W - q - 64, Y = H - q - 90; x.fillStyle = '#c9281a'; x.fillRect(X, Y, q, q); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const box = document.createElement('div'); box.innerHTML = seals(seal || student?.name); $$('text', box).forEach(n => { x.font = `700 ${n.getAttribute('font-size') * q / 100}px WenKai, "Kaiti SC", KaiTi, STKaiti, serif`; x.fillText(n.textContent, X + n.getAttribute('x') * q / 100, Y + n.getAttribute('y') * q / 100); });
  const b = await new Promise(r => c.toBlob(r, 'image/png')), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'one-stroke.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t('saved'));
}

const RULE = { name: v => v.trim() ? '' : 'eName', email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'eEmail' };
const check = i => { const k = RULE[i.name](i.value); k ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); $('#e-' + i.name).textContent = k ? t(k) : ''; return !k; };
document.addEventListener('submit', e => {
  e.preventDefault(); const bad = $$('.field input', e.target).filter(i => !check(i)); if (bad.length) return bad[0].focus();
  const b = $('#submit'), old = b.textContent; b.disabled = true; b.textContent = t('busy'); $('#alert').hidden = true;
  setTimeout(() => { if (form.pay === 'no') { b.disabled = false; b.textContent = old; const a = $('#alert'); a.textContent = t('declined'); a.hidden = false; a.focus(); return; } student = { name: form.name.trim() }; keep('student', student); form = { name: '', email: '', pay: 'ok' }; toast(t('welcome')); const n = nextUp(); location.hash = n < 0 ? 'piece' : 'lesson-' + (n + 1); }, 800);
});
document.addEventListener('input', e => { const i = e.target; if (i.name === 'seal') { seal = [...i.value].slice(0, 4).join(''); keep('seal', seal); $('.stamp').innerHTML = seals(seal || student?.name); } else if (i.name in form) { form[i.name] = i.value; if (i.getAttribute('aria-invalid')) check(i); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset, r = route(), i = r.startsWith('lesson-') ? +r.slice(7) - 1 : -1;
  if ('watch' in s) pen.watch();
  if ('again' in s) { pen.again(); tell(t('now', { n: 1, s: strokeName(LESSONS[i], 0) })); $$('.order li').forEach((x, k) => x.className = k ? '' : 'is'); }
  if ('paper' in s) { const c = LESSONS[i].ch; work[c] = { paper: true, score: 0, tries: 1 }; keep('work', work); after(i, t('onPaper')); $('#next a')?.focus(); }
  if ('save' in s) save();
  if (s.who) { chosen = s.who; draw(); $(`[data-who="${s.who}"]`).focus({ preventScroll: true }); if (innerWidth < 860) $('.look').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); }
  if (s.ring) { rings[s.ring] ? delete rings[s.ring] : rings[s.ring] = 1; keep('rings', rings); draw(); $(`[data-ring="${s.ring}"]`).focus({ preventScroll: true }); }
  if (b.id === 'lang') { lang = lang === 'zh' ? 'en' : 'zh'; keep('lang', lang); draw(); }
  if (b.id === 'reset') { work = {}; student = null; rings = {}; seal = ''; chosen = 'you'; for (const [k, v] of [['work', {}], ['student', null], ['rings', {}], ['seal', '']]) keep(k, v); if (route() === 'home') draw(); else location.hash = 'home'; toast(t('resetDone')); }
});
addEventListener('hashchange', () => { if (location.hash === '#main') return $('#main').focus(); draw(); });
window.claude?.hot?.snapshot?.(() => ({ form }));
const start = d => { if (d?.form) form = d.form; draw(); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
