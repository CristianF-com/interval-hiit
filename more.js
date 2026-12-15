'use strict';
/* =========================================================
   Funciones nuevas: meta semanal, compartir la sesión como imagen, peso y medidas,
   fotos de progreso, rutinas propias y desafíos con amigos.
   ========================================================= */

/* ---------- Meta semanal ----------
   S.goal = { k: 'n' (sesiones) | 'm' (minutos), v: número }. Se muestra como anillo en Coach y en Historial → Resumen. */
const GOAL_DEF = { k: 'n', v: 3 };
const goalOf = () => ({ ...GOAL_DEF, ...(S.goal || {}) });
function weekProgress() {
  const wk = weekKey(Date.now()), H = PS.get('history', []).filter(x => weekKey(x.at) === wk && x.w && x.w.kind !== 'test');
  return { n: H.length, m: Math.round(H.reduce((a, x) => a + (x.secs || 0), 0) / 60) };
}
const goalLabel = () => { const g = goalOf(); return g.k === 'm' ? t('Meta: {0} min por semana', g.v) : t(g.v === 1 ? 'Meta: {0} sesión por semana' : 'Meta: {0} sesiones por semana', g.v); };
function ringSVG(p, size = 64, stroke = 8) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, f = Math.min(1, p);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:var(--surface2)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:var(--work)" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
function goalCardHTML() {
  const g = goalOf(), w = weekProgress(), have = g.k === 'm' ? w.m : w.n, p = have / g.v, done = have >= g.v;
  const left = g.v - have, dLeft = 7 - ((new Date().getDay() + 6) % 7);
  const msg = done ? t('¡Meta cumplida! Llevas {0} esta semana.', g.k === 'm' ? t('{0} min', have) : t(have === 1 ? '{0} sesión' : '{0} sesiones', have))
    : g.k === 'm' ? t('Te faltan {0} min · quedan {1} días', left, dLeft) : t(left === 1 ? 'Te falta {0} sesión · quedan {1} días' : 'Te faltan {0} sesiones · quedan {1} días', left, dLeft);
  return `<button class="goal${done ? ' met' : ''}" data-goal aria-label="${esc(goalLabel())}">
    <span class="gr">${ringSVG(p, 48, 6)}<b data-noi18n>${done ? '✓' : have}</b></span>
    <span class="t"><b>${g.k === 'm' ? t('{0} de {1} min esta semana', have, g.v) : t('{0} de {1} sesiones esta semana', have, g.v)}</b><small>${msg}</small></span>
    <svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>`;
}
function renderGoal() {
  ['#hm-goal'].forEach(id => { const el = $(id); if (el && PROFILE) { el.innerHTML = goalCardHTML(); el.querySelector('[data-goal]').onclick = () => openGoal(); } });
  try { renderRecapCard(); const b = $('#recap-btn'); if (b) b.onclick = () => openRecap(); } catch (e) {}
  // Historial de sesiones: dentro de Resumen; vuelve con «‹ Resumen»
  // (como al cambiar de opción: si la página estaba más abajo, la parte nueva empieza justo debajo de la barra)
  const go = k => { setSubtab('hist', k); const bar = $('#hist-tabs'), pane = document.querySelector(`[data-pane="hist:${k}"]`), sc = pageScroller();
    if (bar && pane) { const y = pane.getBoundingClientRect().top + sc.scrollTop - bar.offsetHeight - 6; if (sc.scrollTop > y) sc.scrollTo(0, Math.max(0, y)); } };
  const sb = $('#sess-btn'); if (sb) sb.onclick = () => go('list');
  const eb = $('#eval-btn'); if (eb) eb.onclick = () => openEval();
  const bk = $('#sess-back'); if (bk) bk.onclick = () => go('sum');
}
function openGoal() {
  const g = goalOf(); let k = g.k, v = g.v;
  const opts = () => k === 'm' ? [30, 45, 60, 90, 120, 150, 180, 240] : [1, 2, 3, 4, 5, 6, 7];
  const draw = () => {
    if (!opts().includes(v)) v = k === 'm' ? 90 : 3;
    $('#gl-v').innerHTML = opts().map(x => `<button class="chip" data-v="${x}" aria-pressed="${x === v}">${x}${k === 'm' ? '<small>min</small>' : ''}</button>`).join('');
  };
  sheet(`<h3>Meta semanal</h3>
    <p class="sub">Cuántas sesiones o minutos quieres entrenar por semana (de lunes a domingo). Cuenta todo: planes, coach, mancuernas, retos y rutinas.</p>
    <div class="seg" id="gl-k"><button data-k="n" aria-pressed="${k === 'n'}">Sesiones</button><button data-k="m" aria-pressed="${k === 'm'}">Minutos</button></div>
    <div class="dur" id="gl-v" style="margin-top:12px"></div>
    <div class="gap"></div><button class="btn" id="gl-ok">Guardar</button>`, () => {
    draw();
    bindSeg('gl-k', 'k', x => { k = x; draw(); });
    $('#gl-v').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; v = +b.dataset.v; draw(); };
    $('#gl-ok').onclick = () => { S.goal = { k, v }; save(); renderGoal(); if (SHEET_BACK.length) sheetBack(); else closeSheet(); toast('Meta guardada'); };
  });
}
// al terminar: ¿se acaba de cumplir la meta de la semana? (se avisa una sola vez por semana)
function goalJustHit() {
  const g = goalOf(), w = weekProgress(), have = g.k === 'm' ? w.m : w.n, wk = weekKey(Date.now());
  if (have < g.v || PS.get('goalHit', 0) === wk) return false;
  PS.set('goalHit', wk); return true;
}
function goalDoneHTML() {
  return `<div class="banner goal-hit"><span class="gr">${ringSVG(1, 46, 6)}<b>✓</b></span><div class="t"><b>¡Meta semanal cumplida!</b><small>${esc(goalLabel())}</small></div></div>`;
}

/* ---------- Resumen semanal ----------
   Los lunes (y durante esa semana, hasta cerrarlo) aparece en Coach una tarjeta con la semana anterior: sesiones,
   minutos, días, calorías, meta, máximos nuevos en retos, más peso con mancuerna y el puesto en cada grupo (según la
   última vez que se vio el ranking esa semana, PS 'frWeek'). También se abre desde Historial → Resumen y se puede
   recorrer semana por semana. Se comparte como imagen. PS 'recapSeen' = inicio de la semana ya vista. */
const wkPrev = ws => weekKey(ws - 3 * DAY), wkNext = ws => weekKey(ws + 10 * DAY);
function kcalEntry(x) {
  if (x.hr && x.hr.kcal) return x.hr.kcal;
  const items = typeof stItems === 'function' ? stItems(x) : [];
  return Math.round(items.reduce((a, it) => a + kcalOf(it.id, it.secs), 0)) || x.kcal || 0;
}
function weekRecap(ws) {
  const we = wkNext(ws), H = PS.get('history', []), W = H.filter(x => x.at >= ws && x.at < we && x.w && x.w.kind !== 'test');
  if (!W.length) return null;
  const mins = Math.round(W.reduce((a, x) => a + (x.secs || 0), 0) / 60), days = new Set(W.map(x => dayStart(x.at))).size;
  const kcal = Math.round(W.reduce((a, x) => a + kcalEntry(x), 0));
  const kinds = {}; W.forEach(x => { const k = typeof kindOf === 'function' ? kindOf(x.w) : 'libre'; kinds[k] = (kinds[k] || 0) + 1; });
  // máximos nuevos en retos: la mejor serie de la semana contra la mejor de antes
  const rec = [];
  Object.entries(PS.get('retos', {}) || {}).forEach(([k, st]) => {
    if (!RETOS[k] || !st || !Array.isArray(st.log)) return; let bIn = 0, bB = 0;
    st.log.forEach(l => { const m = Math.max(0, ...((l && l.sets) || []).map(Number).filter(isFinite)); if (l.at < ws) bB = Math.max(bB, m); else if (l.at < we) bIn = Math.max(bIn, m); });
    if (bIn > bB) rec.push({ n: t(RETOS[k].n), v: bIn, up: bB ? bIn - bB : 0 });
  });
  // más peso con mancuerna
  const kg = []; try { const D = progData(); Object.entries(D.kg).forEach(([k, a]) => { let bIn = 0, bB = 0; a.forEach(p => { if (p.at < ws) bB = Math.max(bB, p.v); else if (p.at < we) bIn = Math.max(bIn, p.v); }); if (bB && bIn > bB) kg.push({ n: progName(k), v: bIn, up: Math.round((bIn - bB) * 10) / 10 }); }); } catch (e) {}
  const g = goalOf(), have = g.k === 'm' ? mins : W.length;
  // puesto en cada grupo
  const grp = []; const F = PS.get('frWeek', {}) || {};
  Object.values(F).forEach(o => { const sn = [o && o.cur, o && o.prev].find(x => x && x.wk === ws); if (!sn || !sn.rows || sn.rows.length < 2) return;
    const R = sn.rows.slice().sort((a, b) => b.m - a.m || b.s - a.s), pos = R.findIndex(r => r.me) + 1; if (pos) grp.push({ n: sn.n, pos, of: R.length }); });
  const prevW = H.filter(x => x.at >= wkPrev(ws) && x.at < ws && x.w && x.w.kind !== 'test'), prevM = Math.round(prevW.reduce((a, x) => a + (x.secs || 0), 0) / 60);
  return { ws, we, n: W.length, mins, days, kcal, kinds, rec, kg, goal: g, have, met: have >= g.v, grp, prevM, hasPrev: prevW.length > 0 };
}
const recapRange = ws => { const a = new Date(ws), b = new Date(wkNext(ws) - DAY), o = { day: 'numeric', month: 'long' }; return a.getMonth() === b.getMonth() ? t('Del {0} al {1}', a.getDate(), b.toLocaleDateString(LOC, o)) : t('Del {0} al {1}', a.toLocaleDateString(LOC, o), b.toLocaleDateString(LOC, o)); };
const ord = n => LANG === 'es' ? n + 'º' : n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
function recapLines(r) {
  const L = [];
  r.rec.forEach(x => L.push(['🎯', t('Máximo nuevo en {0}: {1}', x.n, x.v) + (x.up ? ' ' + t('(+{0})', x.up) : '')]));
  r.kg.forEach(x => L.push(['🏋️', t('{0}: {1} kg ({2} kg más)', x.n, nf1(x.v), nf1(x.up))]));
  r.grp.forEach(x => L.push([x.pos === 1 ? '🥇' : x.pos === 2 ? '🥈' : x.pos === 3 ? '🥉' : '👥', t('{0} de {1} en {2}', ord(x.pos), x.of, x.n)]));
  return L;
}
// la tarjeta «Tu semana pasada» ya no va en Coach (el resumen sigue en Historial → Resumen)
function renderRecapCard() {
  const el = $('#recap-card'); if (el) el.innerHTML = ''; return;
}
function renderRecapCardOld() {
  const el = $('#recap-card'); if (!el || !PROFILE) return;
  const ws = wkPrev(weekKey(Date.now())), r = PS.get('recapSeen', 0) === ws ? null : weekRecap(ws);
  if (!r) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="recap-card"><button class="rc-open" id="rc-open"><span class="rc-ic" aria-hidden="true">📊</span><span class="t"><b>Tu semana pasada</b>
    <small>${t(r.n === 1 ? '{0} sesión' : '{0} sesiones', r.n)} · ${t('{0} min', r.mins)}${recapLines(r).length ? ' · ' + t(recapLines(r).length === 1 ? '{0} destacado' : '{0} destacados', recapLines(r).length) : ''}</small></span>
    <svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>
    <button class="icon-btn rc-x" id="rc-x" aria-label="Cerrar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  $('#rc-open').onclick = () => openRecap(ws);
  $('#rc-x').onclick = () => { PS.set('recapSeen', ws); renderRecapCard(); };
}
function openRecap(ws) {
  const now = weekKey(Date.now());
  if (ws == null) { ws = wkPrev(now); }
  const r = weekRecap(ws), lines = r ? recapLines(r) : [];
  const nav = `<div class="rc-nav"><button class="icon-btn" id="rc-prev" aria-label="Semana anterior"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></button>
    <span data-noi18n>${esc(recapRange(ws))}</span><button class="icon-btn" id="rc-next" aria-label="Semana siguiente" ${wkNext(ws) > now ? 'disabled' : ''}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
  const diff = r && r.hasPrev ? r.mins - r.prevM : 0;
  sheet(`<h3>${ws === now ? 'Esta semana' : ws === wkPrev(now) ? 'Tu semana pasada' : 'Resumen de la semana'}</h3>${nav}
    ${r ? `<div class="stats rc-stats"><div class="stat"><b>${r.n}</b><span>${t(r.n === 1 ? 'sesión' : 'sesiones')}</span></div><div class="stat"><b>${r.mins}</b><span>min</span></div>
      <div class="stat"><b>${r.days}</b><span>${t(r.days === 1 ? 'día entrenado' : 'días entrenados')}</span></div>${r.kcal ? `<div class="stat"><b>${r.kcal}</b><span>kcal aprox.</span></div>` : ''}</div>
    <p class="note rc-goal">${r.met ? '✓ ' + t('Meta cumplida') : t('Meta: {0} de {1}', r.have, r.goal.v + (r.goal.k === 'm' ? ' min' : ''))}${r.hasPrev && diff ? ' · ' + (diff > 0 ? t('{0} min más que la semana anterior', diff) : t('{0} min menos que la semana anterior', -diff)) : ''}</p>
    ${lines.length ? `<h2>Lo mejor de la semana</h2><div class="block">${lines.map(([i, l]) => `<div class="hist rc-l"><span class="rc-li" aria-hidden="true">${i}</span><div class="t"><b data-noi18n>${esc(l)}</b></div></div>`).join('')}</div>` : ''}
    ${r.grp.length ? '<p class="note">El puesto en el grupo es el de la última vez que viste el ranking esa semana.</p>' : ''}
    <div class="gap"></div><button class="btn" id="rc-share">Compartir</button><div class="gap"></div><button class="btn ghost small" id="rc-ok">Listo</button>`
    : `<p class="note">${t('No hay sesiones en esta semana.')}</p><div class="gap"></div><button class="btn ghost small" id="rc-ok">Listo</button>`}`, () => {
    $('#rc-prev').onclick = () => openRecap(wkPrev(ws));
    $('#rc-next').onclick = () => { if (wkNext(ws) <= now) openRecap(wkNext(ws)); };
    $('#rc-ok').onclick = () => { if (ws === wkPrev(now)) { PS.set('recapSeen', ws); renderRecapCard(); } closeSheet(); };
    const sh = $('#rc-share'); if (sh) sh.onclick = () => shareRecap(r);
  });
}
async function recapImage(r) {
  const css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v).trim() || '#fff';
  const bg = col('--bg'), sf = col('--surface'), tx = col('--text'), mu = col('--muted'), ac = col('--work');
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = s => `${s}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif`;
  const rr = (x, y, w, h, rad) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, rad) : g.rect(x, y, w, h); g.fill(); };
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W * .85, 120, 40, W * .85, 120, 700); gr.addColorStop(0, ac + '55'); gr.addColorStop(1, ac + '00'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const logo = await shareLogo(ac); if (logo) { const lw = 220, lh = lw * 623 / 644; g.drawImage(logo, (W - lw) / 2, 50, lw, lh); }
  g.textAlign = 'center'; g.fillStyle = ac; g.font = '700 ' + F(40); g.fillText(t('MI SEMANA').toUpperCase(), W / 2, 340);
  g.fillStyle = tx; g.font = '800 ' + F(54); g.fillText(recapRange(r.ws), W / 2, 410);
  const tiles = [[r.n, t(r.n === 1 ? 'sesión' : 'sesiones')], [r.mins, t('minutos')], [r.days, t(r.days === 1 ? 'día entrenado' : 'días entrenados')], [r.kcal || '—', t('kcal aprox.')]];
  const tw = 450, th = 190, gx = 40, x0 = (W - tw * 2 - gx) / 2;
  tiles.forEach(([v, l], i) => { const tx0 = x0 + (i % 2) * (tw + gx), ty = 460 + Math.floor(i / 2) * (th + gx);
    g.fillStyle = sf; rr(tx0, ty, tw, th, 36); g.fillStyle = tx; g.font = '800 ' + F(88); g.fillText(String(v), tx0 + tw / 2, ty + 110); g.fillStyle = mu; g.font = F(32); g.fillText(l, tx0 + tw / 2, ty + 160); });
  const lines = recapLines(r).slice(0, 4); let y = 960;
  g.textAlign = 'left';
  if (r.met) lines.unshift(['✓', t('Meta cumplida')]);
  lines.slice(0, 5).forEach(([i, l]) => { g.fillStyle = sf; rr(x0, y - 52, tw * 2 + gx, 72, 24); g.fillStyle = tx; g.font = '600 ' + F(34);
    const txt = (i + '  ' + l); g.fillText(txt.length > 46 ? txt.slice(0, 45) + '…' : txt, x0 + 28, y - 4); y += 86; });
  g.textAlign = 'center'; g.fillStyle = mu; g.font = '600 ' + F(28); g.fillText('INHIIT', W / 2, H - 30);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
async function shareRecap(r) {
  if (!r) return; toast('Preparando la imagen…');
  let blob; try { blob = await recapImage(r); } catch (e) { toast('No se pudo preparar la imagen'); return; }
  const file = new File([blob], 'inhiit-semana.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'INHIIT' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const u = URL.createObjectURL(blob);
  sheet(`<h3>Tu semana</h3><img src="${u}" alt="" style="width:100%;border-radius:16px;display:block">
    <p class="note">Mantén apretada la imagen para guardarla o compartirla.</p><a class="btn" href="${u}" download="inhiit-semana.png">Descargar imagen</a>`);
}

/* ---------- Compartir la sesión como imagen ---------- */
// logo de la imagen con los colores del tema (los mismos tonos del acento que usa el logo de la cabecera)
let LOGO_SVG = null;
const hexRgb = c => { c = c.trim(); if (c[0] === '#') { if (c.length === 4) c = '#' + [...c.slice(1)].map(x => x + x).join(''); return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); } const m = c.match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [255, 90, 54]; };
const mixHex = (a, b, k) => '#' + a.map((v, i) => Math.round(v * k + b[i] * (1 - k)).toString(16).padStart(2, '0')).join('');
async function shareLogo(accent) {
  try {
    if (!LOGO_SVG) LOGO_SVG = await (await fetch('icons/logo.svg')).text();
    const a = hexRgb(accent), blk = [0, 0, 0];
    const col = { st2: mixHex(a, blk, 1), st4: mixHex(a, blk, .74), st6: mixHex(a, [11, 11, 11], .30), st3: mixHex(a, [7, 7, 7], .15) };
    const svg = LOGO_SVG.replace(/\.(st[2346])\{fill:#[0-9A-Fa-f]{6};/g, (m, k) => `.${k}{fill:${col[k]};`).replace(/\.st5\{fill:#[0-9A-Fa-f]{6};/, `.st5{fill:${col.st4};`);
    return await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  } catch (e) { return null; }
}
function sessionFacts(x) {
  const mins = Math.round((x.secs || 0) / 60), items = typeof stItems === 'function' ? stItems(x) : [];
  const reps = items.reduce((a, it) => a + (it.reps || 0), 0);
  const kcal = x.hr && x.hr.kcal ? x.hr.kcal : (Math.round(items.reduce((a, it) => a + kcalOf(it.id, it.secs), 0)) || x.kcal || 0);
  const days = new Set(PS.get('history', []).map(x2 => dayStart(x2.at))); let streak = 0;
  for (let d = dayStart(Date.now()); days.has(d); d -= DAY) streak++;
  const w = weekProgress(), g = goalOf();
  return { title: title(x.w), mins, reps, kcal, hr: x.hr && x.hr.avg, streak, week: g.k === 'm' ? [w.m, g.v, 'min'] : [w.n, g.v, ''] };
}
async function shareImage(x) {
  const css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v).trim() || '#fff';
  const bg = col('--bg'), sf = col('--surface'), tx = col('--text'), mu = col('--muted'), ac = col('--work');
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = s => `${s}px -apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif`;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W * .85, 120, 40, W * .85, 120, 700); gr.addColorStop(0, ac + '55'); gr.addColorStop(1, ac + '00'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const logo = await shareLogo(ac); if (logo) { const lw = 340, lh = lw * 623 / 644; g.drawImage(logo, (W - lw) / 2, 70, lw, lh); }
  const f = sessionFacts(x);
  g.textAlign = 'center'; g.fillStyle = ac; g.font = '700 ' + F(40);
  g.fillText(t('ENTRENAMIENTO COMPLETADO').toUpperCase(), W / 2, 500);
  g.fillStyle = tx; g.font = '800 ' + F(62); const ttl = f.title.length > 30 ? f.title.slice(0, 29) + '…' : f.title; g.fillText(ttl, W / 2, 580);
  g.fillStyle = mu; g.font = F(36); g.fillText(new Date(x.at).toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 636);
  const tiles = [[f.mins, t('minutos')], [f.kcal, t('kcal aprox.')], f.hr ? [f.hr, t('pulso medio')] : [f.reps || '—', t('repeticiones')], [f.streak, t(f.streak === 1 ? 'día de racha' : 'días de racha')]];
  const tw = 450, th = 210, gx = 40, x0 = (W - tw * 2 - gx) / 2;
  tiles.forEach(([v, l], i) => {
    const tx0 = x0 + (i % 2) * (tw + gx), ty = 700 + Math.floor(i / 2) * (th + gx);
    g.fillStyle = sf; g.beginPath(); g.roundRect ? g.roundRect(tx0, ty, tw, th, 36) : g.rect(tx0, ty, tw, th); g.fill();
    g.fillStyle = tx; g.font = '800 ' + F(96); g.fillText(String(v), tx0 + tw / 2, ty + 120);
    g.fillStyle = mu; g.font = F(34); g.fillText(l, tx0 + tw / 2, ty + 172);
  });
  const [have, goal, u] = f.week, p = Math.min(1, have / goal), by = 1220;
  g.fillStyle = sf; g.beginPath(); g.roundRect ? g.roundRect(x0, by - 34, tw * 2 + gx, 26, 13) : g.rect(x0, by - 34, tw * 2 + gx, 26); g.fill();
  g.fillStyle = ac; g.beginPath(); g.roundRect ? g.roundRect(x0, by - 34, Math.max(26, (tw * 2 + gx) * p), 26, 13) : g.rect(x0, by - 34, (tw * 2 + gx) * p, 26); g.fill();
  g.fillStyle = mu; g.font = F(34); g.fillText(u ? t('Semana: {0} de {1} min', have, goal) : t('Semana: {0} de {1} sesiones', have, goal), W / 2, by + 50);
  g.fillStyle = mu; g.font = '600 ' + F(28); g.fillText('INHIIT', W / 2, H - 30);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function shareSession(x) {
  if (!x) return;
  toast('Preparando la imagen…');
  let blob; try { blob = await shareImage(x); } catch (e) { console.error(e); toast('No se pudo preparar la imagen'); return; }
  const file = new File([blob], 'inhiit-sesion.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'INHIIT' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const u = URL.createObjectURL(blob);
  sheet(`<h3>Tu sesión</h3><img src="${u}" alt="" style="width:100%;border-radius:16px;display:block">
    <p class="note">Mantén apretada la imagen para guardarla o compartirla.</p><a class="btn" href="${u}" download="inhiit-sesion.png">Descargar imagen</a>`);
}

/* ---------- Peso y medidas ----------
   PS 'body' = [{ at, kg, waist, hip, chest, arm, thigh }] (va en la copia en la nube y en el archivo) */
const BODY = [['kg', 'Peso', 'kg'], ['waist', 'Cintura', 'cm'], ['hip', 'Cadera', 'cm'], ['chest', 'Pecho', 'cm'], ['arm', 'Brazo', 'cm'], ['thigh', 'Muslo', 'cm']];
let bodySel = 'kg';
const nfb = v => (Math.round(v * 10) / 10).toLocaleString(LOC);
function bodyHTML() {
  const B = PS.get('body', []);
  const last = k => B.find(e => e[k] != null), first = k => [...B].reverse().find(e => e[k] != null);
  const cards = BODY.map(([k, n, u]) => { const l = last(k); if (!l) return ''; const f = first(k), d = l[k] - f[k];
    return `<button class="kpi bk" data-bm="${k}" aria-pressed="${bodySel === k}"><b>${nfb(l[k])} <small>${u}</small></b><span>${n}${f !== l && Math.abs(d) >= .1 ? ` · <i class="${(k === 'kg' || k === 'waist' || k === 'hip') ? (d < 0 ? 'pg-up' : 'pg-down') : (d > 0 ? 'pg-up' : 'pg-down')}">${d > 0 ? '+' : '−'}${nfb(Math.abs(d))}</i>` : ''}</span></button>`; }).join('');
  const pts = B.filter(e => e[bodySel] != null).map(e => ({ at: e.at, v: e[bodySel] })).reverse().slice(-30);
  const u = (BODY.find(x => x[0] === bodySel) || [])[2];
  return `<h3 class="st-h">Peso y medidas</h3>
    <button class="btn" id="bd-add">+ Registrar peso o medidas</button>
    ${B.length ? `<div class="kpis" style="margin-top:12px">${cards}</div>
      ${pts.length >= 2 ? `<div class="chart pgc">${lineSVG(pts, v => nfb(v) + ' ' + u)}</div>` : '<p class="note">Con dos registros o más aparece el gráfico. Toca una medida para verla.</p>'}
      <button class="btn ghost small" id="bd-hist" style="margin-top:10px">Ver todos los registros</button>`
    : '<p class="note">Registra tu peso (y si quieres, cintura, cadera y otras medidas) cada semana o cada dos para ver cómo cambian. El peso también se usa para calcular las calorías.</p>'}
    <h3 class="st-h">Fotos de progreso</h3><div id="photos"></div>`;
}
function renderBody() {
  const el = $('#body'); if (!el || !PROFILE) return;
  el.innerHTML = bodyHTML();
  $('#bd-add').onclick = () => openBodyForm();
  el.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { bodySel = b.dataset.bm; renderBody(); });
  const h = $('#bd-hist'); if (h) h.onclick = openBodyList;
  renderPhotos();
}
function openBodyForm() {
  const B = PS.get('body', []), last = B[0] || {};
  sheet(`<h3>Peso y medidas</h3>
    <div class="adv bd-f" style="grid-template-columns:1fr 1fr;padding:0">${BODY.map(([k, n, u]) => `<label>${n} (${u})<input type="number" inputmode="decimal" step="0.1" id="bd-${k}" placeholder="${last[k] != null ? nfb(last[k]) : '—'}"></label>`).join('')}</div>
    <p class="note">Completa solo lo que quieras medir hoy. Las medidas se toman siempre en el mismo lugar y a la misma hora (mejor en ayunas).</p>
    <div class="row"><button class="btn ghost small" id="bd-no">Cancelar</button><button class="btn small" id="bd-ok">Guardar</button></div>`, () => {
    $('#bd-no').onclick = () => closeSheet();
    $('#bd-ok').onclick = () => {
      const e = { at: Date.now() }; let any = false;
      BODY.forEach(([k]) => { const v = parseFloat(String($('#bd-' + k).value).replace(',', '.')); if (isFinite(v) && v > 0 && v < 400) { e[k] = Math.round(v * 10) / 10; any = true; } });
      if (!any) { toast('Escribe al menos un valor'); return; }
      const B2 = PS.get('body', []); B2.unshift(e); PS.set('body', B2.slice(0, 500));
      if (e.kg && e.kg >= 25 && e.kg <= 250) { S.weight = e.kg; save(); }   // el peso nuevo se usa para las calorías
      closeSheet(); renderBody(); toast('Registrado');
    };
  }, false, true);
}
function openBodyList() {
  const B = PS.get('body', []);
  sheet(`<h3>Registros</h3><div class="block">${B.map((e, i) => `<div class="hist"><div class="t"><b>${dateStr(e.at)}</b><small>${BODY.filter(([k]) => e[k] != null).map(([k, n, u]) => `${n} ${nfb(e[k])} ${u}`).join(' · ')}</small></div>
    <button class="icon-btn" data-bdel="${i}" aria-label="Borrar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button></div>`).join('')}</div>`, root => {
    root.querySelectorAll('[data-bdel]').forEach(b => b.onclick = async () => {
      if (!(await askApp('Borrar registro', dateStr(B[+b.dataset.bdel].at), 'Borrar', true))) { openBodyList(); return; }
      const B2 = PS.get('body', []); B2.splice(+b.dataset.bdel, 1); PS.set('body', B2); renderBody(); openBodyList();
    });
  });
}

/* ---------- Fotos de progreso ----------
   La foto completa queda en este teléfono (IndexedDB 'inhiit-photos'). Además, una versión reducida (720 px,
   unos 60 KB) va en PS 'photos' = [{ id, at, d: dataURL }], que viaja en la copia y en la nube: así no se pierden
   al cambiar de teléfono. Al restaurar, las que faltan acá se recrean desde esa versión (phSync). */
const PH_DB = 'inhiit-photos';
function phDB() {
  return new Promise((res, rej) => { const r = indexedDB.open(PH_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function phAll() {
  const db = await phDB();
  return new Promise(res => { const out = []; const q = db.transaction('p').objectStore('p').openCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (c.value.pid === PROFILE.id) out.push(c.value); c.continue(); } else res(out.sort((a, b) => b.at - a.at)); }; q.onerror = () => res(out); });
}
async function phPut(o) { const db = await phDB(); return new Promise((res, rej) => { const tx = db.transaction('p', 'readwrite'); tx.objectStore('p').put(o); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
// versión reducida para la copia
async function phSmall(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 720 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.62);
  } finally { URL.revokeObjectURL(url); }
}
const phBlob = d => fetch(d).then(r => r.blob());
// copia ↔ teléfono: sube a la copia las que faltan y recrea en el teléfono las que vinieron en una copia
let phSyncing = false;
// al abrir la app (y al cambiar de perfil o restaurar una copia) se sincroniza solo, sin esperar a abrir las fotos
setTimeout(() => { try { phSync(); } catch (e) {} }, 2500);
async function phSync() {
  if (phSyncing || !PROFILE) return; phSyncing = true;
  try {
    const pid = PROFILE.id, here = await phAll(), bk = PS.get('photos', []) || [];
    const ids = new Set(here.map(p => p.id)), bids = new Set(bk.map(p => p.id));
    let add = 0, back = 0;
    for (const p of here) if (!bids.has(p.id)) { try { bk.push({ id: p.id, at: p.at, d: await phSmall(p.blob) }); add++; } catch (e) {} }
    for (const b of bk) if (!ids.has(b.id) && b.d) { try { await phPut({ id: b.id, pid, at: b.at, blob: await phBlob(b.d), fromBk: 1 }); back++; } catch (e) {} }
    if (PROFILE && PROFILE.id === pid && add) PS.set('photos', bk.sort((a, b) => b.at - a.at));
    if (add || back) diag('fotos', `copia +${add} · teléfono +${back}`);
    return back;
  } catch (e) { diag('fotos:error', String(e && e.message || e)); return 0; }
  finally { phSyncing = false; }
}
async function phDel(id) {
  PS.set('photos', (PS.get('photos', []) || []).filter(p => p.id !== id)); const db = await phDB(); return new Promise(res => { const tx = db.transaction('p', 'readwrite'); tx.objectStore('p').delete(id); tx.oncomplete = res; tx.onerror = res; }); }
let phUrls = [], phSel = [];
async function renderPhotos() {
  const el = $('#photos'); if (!el) return;
  phUrls.forEach(u => URL.revokeObjectURL(u)); phUrls = [];
  const tok = (renderPhotos.tok = (renderPhotos.tok || 0) + 1);
  if (renderPhotos.synced !== PROFILE.id) { renderPhotos.synced = PROFILE.id; if (await phSync()) { renderPhotos(); return; } }
  let P = []; try { P = await phAll(); } catch (e) { if (el.isConnected) el.innerHTML = '<p class="note">Este navegador no permite guardar fotos.</p>'; return; }
  if (tok !== renderPhotos.tok || !el.isConnected) return;   // mientras leía, la sección se volvió a dibujar
  phSel = phSel.filter(id => P.some(p => p.id === id));
  el.innerHTML = `<p class="note">Se guardan en este teléfono y, en tamaño reducido, en tu copia y en la nube. Toca dos para compararlas.</p>
    <div class="ph-grid"><button class="ph-add" id="ph-add"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>${t('Agregar foto')}</span></button>
    ${P.map(p => { const u = URL.createObjectURL(p.blob); phUrls.push(u); return `<button class="ph" data-ph="${p.id}" aria-pressed="${phSel.includes(p.id)}"><img src="${u}" alt=""><span data-noi18n>${dateStr(p.at)}</span></button>`; }).join('')}</div>
    ${phSel.length === 2 ? '<button class="btn" id="ph-cmp" style="margin-top:10px">Comparar las dos fotos</button>' : ''}`;
  el.querySelector('#ph-add').onclick = addProgressPhoto;
  el.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => { const id = b.dataset.ph; phSel = phSel.includes(id) ? phSel.filter(x => x !== id) : [...phSel.slice(-1), id]; renderPhotos(); });
  const cm = el.querySelector('#ph-cmp'); if (cm) cm.onclick = () => comparePhotos(P.filter(p => phSel.includes(p.id)).sort((a, b) => a.at - b.at));
}
function addProgressPhoto() {
  let inp = document.getElementById('pp-input');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'pp-input'; inp.style.cssText = 'position:fixed;left:-200vw;top:0;width:1px;height:1px;opacity:0'; document.body.appendChild(inp); }
  inp.value = '';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    toast('Guardando la foto…');
    try {
      const { img, url } = await loadPhoto(f);                       // achicada a 1600 px
      const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
      const rec = { id: uid(), pid: PROFILE.id, at: Date.now(), blob };
      await phPut(rec);
      try { const bk = PS.get('photos', []) || []; bk.unshift({ id: rec.id, at: rec.at, d: await phSmall(blob) }); PS.set('photos', bk); } catch (e) { diag('fotos:error', 'copia ' + (e && e.message)); }
      renderPhotos(); toast('Foto guardada');
    } catch (e) { toast('No se pudo guardar la foto'); }
  };
  inp.click();
}
function comparePhotos(two) {
  const us = two.map(p => URL.createObjectURL(p.blob)), days = Math.round((two[1].at - two[0].at) / DAY);
  sheet(`<h3>Comparar</h3><p class="sub">${t(days === 1 ? '{0} día entre una y otra' : '{0} días entre una y otra', days)}</p>
    <div class="ph-cmp">${two.map((p, i) => `<figure><img src="${us[i]}" alt=""><figcaption data-noi18n>${dateStr(p.at)}</figcaption></figure>`).join('')}</div>
    <div class="row" style="margin-top:12px">${two.map((p, i) => `<button class="btn ghost small" data-pdel="${p.id}">${t(i ? 'Borrar la segunda' : 'Borrar la primera')}</button>`).join('')}</div>`, root => {
    root.querySelectorAll('[data-pdel]').forEach(b => b.onclick = async () => {
      if (!(await askApp('Borrar foto', 'Se borra de este teléfono, de la copia y de la nube, y no se puede recuperar.', 'Borrar', true))) return;
      await phDel(b.dataset.pdel); phSel = []; renderPhotos();
    });
  });
}

/* ---------- Rutinas propias ----------
   PS 'routines' = [{ id, n, r, R, rr, items: [{ id, m: 't' (segundos) | 'r' (repeticiones), v }], warm, cool }]
   (van en la copia). Cada ejercicio va por tiempo o por repeticiones, con su propia cantidad.
   Las rutinas viejas (ex: [ids] + w: segundos para todos) se convierten solas. Se comparten con un link o QR. */
const RT_DEF = { n: '', r: 20, R: 3, rr: 60, items: [], warm: true, cool: true };
// por defecto: los ejercicios que se sostienen (planchas, isométricos) van por tiempo; el resto por repeticiones
const RT_HOLD = /plank|hold|wall_sit|hollow|superman|bridge_hold|dead_hang|static|isometric|mountain|jack|high_knees|butt_kick|skater|run|climb|skier|quick_feet|shuffle|jog|march|punch|box|rope|sprint|flutter|kick/;
const rtDefItem = (id, prev) => prev ? { id, m: prev.m, v: prev.v } : RT_HOLD.test(id) ? { id, m: 't', v: 40 } : { id, m: 'r', v: 12 };
function rtNorm(rt) {
  rt = { ...RT_DEF, ...rt };
  if (!Array.isArray(rt.items) || !rt.items.length) rt.items = (rt.ex || []).map(id => ({ id, m: 't', v: rt.w || 40 }));
  rt.items = rt.items.filter(it => it && CATALOG[it.id]).map(it => ({ id: it.id, m: it.m === 'r' ? 'r' : 't', v: Math.max(1, Math.min(it.m === 'r' ? 200 : 600, Math.round(+it.v) || (it.m === 'r' ? 12 : 40))) }));
  delete rt.ex; delete rt.w;
  return rt;
}
function rtWorkout(rt0) {
  const rt = rtNorm(rt0), ids = rt.items.map(it => it.id), firstT = rt.items.find(it => it.m === 't');
  return { kind: 'coach', rt: rt.id || 'x', rtName: rt.n, rtItems: rt.items, created: Date.now(), sk: { w: firstT ? firstT.v : 40, r: rt.r, n: ids.length, R: rt.R, rr: rt.rr, dur: 0 },
    level: 2, parts: ['all'], noJump: false, vary: false, rounds: Array.from({ length: rt.R }, () => ids.slice()), db: false,
    warm: rt.warm ? shuffle(WARM).slice(0, 5) : [], cool: rt.cool ? shuffle(COOL).slice(0, 5) : [] };
}
const rtItemSecs = it => it.m === 'r' ? it.v * REP_SEC : it.v;
const rtSecs = rt0 => { const rt = rtNorm(rt0), n = rt.items.length; return n ? rt.R * (rt.items.reduce((a, it) => a + rtItemSecs(it), 0) + (n - 1) * rt.r) + (rt.R - 1) * rt.rr : 0; };
const rtAmt = it => it.m === 'r' ? t('{0} rep', it.v) : t('{0} s', it.v);
function renderRoutines() {
  const el = $('#routines'); if (!el || !PROFILE) return;
  const R = PS.get('routines', []).map(rtNorm);
  el.innerHTML = `<p class="sub pane-intro">Arma tus circuitos con los ejercicios que quieras, cada uno por tiempo o por repeticiones, y compártelos con un link o un código QR.</p>
    <button class="btn" id="rt-new">+ Nueva rutina</button><button class="btn ghost small rt-paste" id="rt-paste">Pegar link de rutina</button>
    ${R.length ? `<h2>Mis rutinas</h2><div class="block">${R.map((rt, i) => `<div class="hist"><div class="t" data-rto="${i}"><b data-noi18n>${esc(rt.n)}</b><small>${t('{0} ejercicios · {1} rondas · {2} min', rt.items.length, rt.R, Math.round(rtSecs(rt) / 60))}</small></div>
      <button class="icon-btn" data-rtp="${i}" aria-label="Empezar"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg></button>
      <button class="icon-btn" data-rte="${i}" aria-label="Editar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button></div>`).join('')}</div>` : ''}`;
  $('#rt-new').onclick = () => openRoutine(null);
  $('#rt-paste').onclick = async () => {
    let tx = ''; try { tx = await navigator.clipboard.readText(); } catch (e) {}
    const m = (tx || '').match(/#rt=([\w-]+)/);
    if (!m) { toast('Copia primero el link de la rutina'); return; }
    LINK_HERE = true; location.hash = 'rt=' + m[1]; checkSharedRoutine();
  };
  el.querySelectorAll('[data-rtp],[data-rto]').forEach(b => b.onclick = () => { const rt = R[+(b.dataset.rtp || b.dataset.rto)]; openPreview(rtWorkout(rt), 'coach'); });
  el.querySelectorAll('[data-rte]').forEach(b => b.onclick = () => openRoutine(+b.dataset.rte));
}
function openRoutine(idx, preset) {
  const R = PS.get('routines', []), rt = rtNorm(preset ? preset : idx != null ? JSON.parse(JSON.stringify(R[idx])) : { ...RT_DEF, items: [] });
  const num = (id, lo, hi) => { const v = parseInt($(id).value, 10); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };
  const read = () => {
    rt.n = $('#rt-n').value.trim().slice(0, 40);
    const b = num('#rt-r', 0, 300), c = num('#rt-R', 1, 20), d = num('#rt-rr', 0, 600); if (b != null) rt.r = b; if (c != null) rt.R = c; if (d != null) rt.rr = d;
    document.querySelectorAll('#rt-ex [data-v]').forEach(inp => { const it = rt.items[+inp.dataset.v], v = parseInt(inp.value, 10); if (it && isFinite(v) && v > 0) it.v = Math.min(it.m === 'r' ? 200 : 600, v); });
  };
  const sum = () => { $('#rt-sum').textContent = rt.items.length ? t('Duración aprox.: {0} min (sin calentamiento ni estiramientos)', Math.round(rtSecs(rt) / 60)) : ''; };
  const list = () => {
    $('#rt-ex').innerHTML = rt.items.length ? rt.items.map((it, i) => `<div class="rt-item">
      <div class="rt-top"><b>${i + 1}. ${esc(ex(it.id).n)}</b>
        <button class="icon-btn" data-up="${i}" aria-label="Subir" ${i ? '' : 'disabled'}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg></button>
        <button class="icon-btn" data-rm="${i}" aria-label="Quitar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="rt-amt"><div class="seg rt-mode"><button data-mode="${i}" data-m="t" aria-pressed="${it.m === 't'}">Tiempo</button><button data-mode="${i}" data-m="r" aria-pressed="${it.m === 'r'}">Repeticiones</button></div>
        <label class="rt-v"><input type="number" inputmode="numeric" min="1" data-v="${i}" value="${it.v}" aria-label="${it.m === 'r' ? t('Repeticiones') : t('Segundos')}"><span>${it.m === 'r' ? t('rep') : t('s')}</span></label></div></div>`).join('')
      : '<p class="note">Todavía no agregaste ejercicios.</p>';
    sum();
  };
  sheet(`<h3>${idx != null ? 'Editar rutina' : 'Nueva rutina'}</h3>
    <div class="field"><input id="rt-n" maxlength="40" placeholder="Nombre de la rutina" value="${esc(rt.n)}"></div>
    <div class="adv" style="grid-template-columns:1fr 1fr 1fr;padding:0;margin-top:10px">
      <label>Descanso (s)<input type="number" inputmode="numeric" id="rt-r" value="${rt.r}"></label>
      <label>Rondas<input type="number" inputmode="numeric" id="rt-R" value="${rt.R}"></label>
      <label>Entre rondas (s)<input type="number" inputmode="numeric" id="rt-rr" value="${rt.rr}"></label></div>
    <p class="note">El descanso es entre un ejercicio y otro. En los ejercicios por repeticiones se toca ✓ al terminar la serie.</p>
    <h2>Ejercicios</h2><div class="block rt-list" id="rt-ex"></div>
    <button class="btn ghost small" id="rt-add">+ Agregar ejercicio</button>
    <p class="note" id="rt-sum"></p>
    <div class="toggles">
      <button class="tg" id="rt-warm" role="switch" aria-checked="${!!rt.warm}"><span>Calentamiento<small>5 movimientos suaves antes</small></span><i class="sw"></i></button>
      <button class="tg" id="rt-cool" role="switch" aria-checked="${!!rt.cool}"><span>Estiramientos al final<small>5 estiramientos de 30 s</small></span><i class="sw"></i></button></div>
    <div class="row" style="margin-top:12px"><button class="btn ghost small" id="rt-cancel">Cancelar</button><button class="btn small" id="rt-save">Guardar</button></div>
    ${idx != null ? `<div class="row" style="margin-top:10px"><button class="btn ghost small" id="rt-share">Compartir</button><button class="btn danger small" id="rt-del">Borrar</button></div>` : ''}`, () => {
    list();
    ['warm', 'cool'].forEach(k => { const b = $('#rt-' + k); b.onclick = () => { rt[k] = !rt[k]; b.setAttribute('aria-checked', rt[k]); }; });
    $('#rt-ex').onclick = e => {
      const u = e.target.closest('[data-up]'), m = e.target.closest('[data-rm]'), md = e.target.closest('[data-mode]');
      if (u || m || md) read();
      if (u) { const i = +u.dataset.up; [rt.items[i - 1], rt.items[i]] = [rt.items[i], rt.items[i - 1]]; list(); }
      if (m) { rt.items.splice(+m.dataset.rm, 1); list(); }
      if (md) { const it = rt.items[+md.dataset.mode], to = md.dataset.m; if (it.m !== to) { it.m = to; it.v = to === 'r' ? 12 : 40; list(); const inp = document.querySelector(`#rt-ex [data-v="${md.dataset.mode}"]`); if (inp) inp.select(); } }
    };
    $('#rt-ex').oninput = e => { if (e.target.matches('[data-v]')) { read(); sum(); } };
    ['#rt-r', '#rt-R', '#rt-rr'].forEach(id => $(id).oninput = () => { read(); sum(); });
    $('#rt-add').onclick = () => { read(); pickExercise(id => { rt.items.push(rtDefItem(id)); openRoutine(idx, rt); }, () => openRoutine(idx, rt)); };
    $('#rt-cancel').onclick = () => closeSheet();
    $('#rt-save').onclick = () => {
      read(); if (!rt.n) { toast('Ponle un nombre'); $('#rt-n').focus(); return; } if (!rt.items.length) { toast('Agrega al menos un ejercicio'); return; }
      const R2 = PS.get('routines', []); if (!rt.id) rt.id = uid();
      const at = R2.findIndex(x => x.id === rt.id); if (at >= 0) R2[at] = rt; else R2.unshift(rt);
      PS.set('routines', R2.slice(0, 60)); closeSheet(); renderRoutines(); toast('Rutina guardada');
    };
    const sh = $('#rt-share'); if (sh) sh.onclick = () => { read(); shareRoutine(rt); };
    const dl = $('#rt-del'); if (dl) dl.onclick = async () => {
      if (!(await askApp('Borrar rutina', rt.n, 'Borrar', true))) return;
      PS.set('routines', PS.get('routines', []).filter(x => x.id !== rt.id)); renderRoutines();
    };
  }, false, true);
}
// buscador de ejercicios para agregar a la rutina
function pickExercise(onPick, onBack) {
  const all = Object.keys(CATALOG).filter(id => !/_(l|r)$/.test(id) && CATALOG[id].t !== 's').map(id => ({ id, n: ex(id).n })).sort((a, b) => a.n.localeCompare(b.n, LOC));
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  sheet(`<h3>Agregar ejercicio</h3><input class="search" id="pk-q" type="search" placeholder="Buscar ejercicio…" autocomplete="off"><div class="block pk-list" id="pk-l"></div>`, () => {
    const draw = () => { const q = norm($('#pk-q').value.trim()); $('#pk-l').innerHTML = all.filter(e => !q || norm(e.n).includes(q)).slice(0, 80).map(e => `<button class="hist pk" data-pk="${e.id}"><div class="t"><b>${esc(e.n)}</b></div></button>`).join('') || '<p class="note">Sin resultados.</p>'; };
    draw(); $('#pk-q').oninput = draw;
    $('#pk-l').onclick = e => { const b = e.target.closest('[data-pk]'); if (b) onPick(b.dataset.pk); };
    const bk = $('#sh-x'); if (bk && onBack) bk.onclick = ev => { ev.stopPropagation(); onBack(); };
  }, false, true);
}
// link: …/#rt=<datos en base64>; se abre en cualquier teléfono con la app y ofrece guardarla
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
const rtLink = rt0 => { const rt = rtNorm(rt0); return location.origin + location.pathname + '#rt=' + b64u(JSON.stringify({ n: rt.n, r: rt.r, R: rt.R, rr: rt.rr, it: rt.items.map(it => [it.id, it.m, it.v]), warm: rt.warm ? 1 : 0, cool: rt.cool ? 1 : 0 })); };
async function shareRoutine(rt) {
  const link = rtLink(rt);
  let qr = ''; try { await loadQR(); const q = qrcode(0, 'M'); q.addData(link); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) {}
  sheet(`<h3>Compartir «<span data-noi18n>${esc(rt.n)}</span>»</h3>
    <p class="sub">Quien abra el link (o escanee el código con la cámara) puede guardar la rutina en su app.</p>
    ${qr ? `<div class="qr">${qr}</div>` : ''}
    <button class="btn" id="rs-share">Compartir link</button><div class="gap"></div><button class="btn ghost small" id="rs-copy">Copiar link</button>`, () => {
    $('#rs-share').onclick = async () => { try { if (navigator.share) { await navigator.share({ title: rt.n, text: t('Rutina «{0}» para INHIIT', rt.n), url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } copyLink(); };
    const copyLink = async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch (e) { toast('No se pudo copiar'); } };
    $('#rs-copy').onclick = copyLink;
  });
}
let QR_P = null;
const loadQR = () => QR_P || (QR_P = new Promise((res, rej) => { if (window.qrcode) return res(); const s = document.createElement('script'); s.src = 'qr.js'; s.onload = () => window.qrcode ? res() : rej(); s.onerror = () => { QR_P = null; rej(); }; document.head.appendChild(s); }));
// al abrir un link de rutina compartida
/* ---------- Links de invitación abiertos en el navegador del teléfono ----------
   En iPhone los links siempre abren Safari, nunca la app instalada, y cada una guarda sus datos aparte:
   quien ya tiene la app vería la página como si fuera nueva. Antes de seguir se le explica cómo usarlo en la app. */
let LINK_HERE = false;
const mobileWeb = () => !isStandalone() && matchMedia('(pointer:coarse)').matches;
function linkInBrowser(kind, val) {
  if (LINK_HERE || !mobileWeb()) return false;
  if ($('#lk-here')) return true;   // el aviso ya está abierto
  const grp = kind === 'grp';
  sheet(`<h3>${grp ? 'Invitación a un grupo' : 'Rutina compartida'}</h3>
    <p class="sub">${grp ? '¿Ya tienes INHIIT en la pantalla de inicio? Ábrela desde su ícono y entra con este código en Historial → Amigos → «Unirme con un código».' : '¿Ya tienes INHIIT en la pantalla de inicio? Copia el link, abre la app desde su ícono y pégalo en Coach → Mis rutinas → «Pegar link de rutina».'}</p>
    ${grp ? `<div class="lk-code" data-noi18n>${esc(val)}</div>` : ''}
    <p class="note">El navegador y la app instalada guardan los datos por separado, por eso acá no aparece tu cuenta.</p>
    <div class="gap"></div><button class="btn" id="lk-copy">${grp ? 'Copiar código' : 'Copiar link'}</button>
    <div class="gap"></div><button class="btn ghost" id="lk-here">Seguir en el navegador</button>`, () => {
    $('#lk-copy').onclick = async () => { try { await navigator.clipboard.writeText(val); toast(grp ? 'Código copiado' : 'Link copiado'); } catch (e) { toast(grp ? 'Código: ' + val : 'No se pudo copiar'); } };
    $('#lk-here').onclick = () => { LINK_HERE = true; closeSheet(); setTimeout(() => { checkSharedRoutine(); checkGroupLink(); }, 250); };
  });
  return true;
}
function checkSharedRoutine() {
  const m0 = location.hash.match(/^#rt=([\w-]+)/); if (m0 && linkInBrowser('rt', location.href)) return;
  const m = location.hash.match(/^#rt=([\w-]+)/); if (!m || !PROFILE) return;
  history.replaceState(null, '', location.pathname + location.search);
  let raw; try { raw = JSON.parse(unb64u(m[1])); } catch (e) { toast('Ese link de rutina no es válido'); return; }
  if (Array.isArray(raw.it)) raw.items = raw.it.map(([id, m2, v]) => ({ id, m: m2, v }));
  const rt = rtNorm({ ...raw, warm: !!raw.warm, cool: !!raw.cool }); delete rt.it; if (!rt.items.length) return;
  sheet(`<h3>Rutina compartida</h3><p class="sub"><b data-noi18n>${esc(rt.n)}</b> · ${t('{0} ejercicios · {1} rondas · {2} min', rt.items.length, rt.R, Math.round(rtSecs(rt) / 60))}</p>
    <div class="block">${rt.items.map((it, i) => `<div class="hist"><div class="t"><b>${i + 1}. ${esc(ex(it.id).n)}</b></div><span class="tgt">${rtAmt(it)}</span></div>`).join('')}</div>
    <div class="gap"></div><button class="btn" id="sr-save">Guardar en Mis rutinas</button><div class="gap"></div><button class="btn ghost" id="sr-try">Probarla ahora</button>`, () => {
    $('#sr-save').onclick = () => { rt.id = uid(); const R = PS.get('routines', []); R.unshift(rt); PS.set('routines', R.slice(0, 60)); closeSheet(); goTo('coach', 'coach', 'mine'); toast('Rutina guardada'); };
    $('#sr-try').onclick = () => { closeSheet(); openPreview(rtWorkout(rt), 'coach'); };
  });
}

/* ---------- Desafíos con amigos ----------
   Firestore: groups/{código} = { n, owner, at } · groups/{código}/members/{uid_perfil} = { n, wk, s, m, at }
   Cada uno publica sus sesiones y minutos de la semana; el ranking se arma con eso. PS 'groups' = [{ c, n }]. */
const GRP_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const grpCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => GRP_ABC[x % GRP_ABC.length]).join('');
let frMode = 'm', frSel = null, frCache = {};
const memberId = u => u.uid + '_' + PROFILE.id;
async function frUser() { if (typeof cloudUser !== 'function') return null; try { return await cloudUser(); } catch (e) { return null; } }
// lo que ven los demás además de sesiones y minutos: racha de semanas, logros, repeticiones de la semana y retos en curso
function frExtra() {
  const H = PS.get('history', []), wk = weekKey(Date.now());
  let rp = 0; H.forEach(x => { if (weekKey(x.at) !== wk) return; const r = repsNow(x); rp += (r.sq || 0) + (r.pu || 0) + (r.ab || 0) + (r.bu || 0) + (r.dm || 0); });
  // retos: en curso (etapa y día) y récord de cada uno. Firestore no acepta listas dentro de listas: van como objetos
  // (antes iban como [k, etapa, …] y la fila del grupo dejaba de actualizarse en cuanto había un reto)
  const all = PS.get('retos', {}) || {}, rt = [];
  Object.keys(all).forEach(k => {
    const st = all[k]; if (!st || !RETOS[k]) return;
    const best = st.best || 0, on = st.stage != null; if (!on && !best) return;
    let D = 0; try { if (on) D = retoDays(k, st.k, st.stage).length; } catch (e) {}
    const n = on && typeof retoN === 'function' ? retoN(k, st.k, st.stage) : RETOS[k].n;
    rt.push({ k, n, st: on ? st.stage : 0, pre: on && st.k < 0 ? 1 : 0, d: on ? (st.day || 0) + 1 : 0, D, b: best, g: st.goalsDone || 0, at: (st.log && st.log.length ? st.log[st.log.length - 1].at : 0) });
  });
  rt.sort((a, b) => b.at - a.at);
  // lo último que hizo (para la pantalla de Inicio de los amigos) y la foto chiquita del perfil
  const act = H.filter(x => x.w && x.w.kind !== 'timer').slice(0, 3).map(x => { let r = 0; try { const q = repsNow(x); r = (q.sq || 0) + (q.pu || 0) + (q.ab || 0) + (q.bu || 0) + (q.dm || 0); } catch (e) {}
    if (x.w.kind === 'reto' && Array.isArray(x.w.sets)) r = x.w.sets.reduce((a, b) => a + (+b || 0), 0);
    let tt = ''; try { tt = title(x.w); } catch (e) { tt = x.w.title || ''; } return { t: String(tt).slice(0, 60), at: x.at, s: x.secs || 0, r }; });
  const th = frThumbNow();
  return { v: APP_V, st: weekStreak(H), aw: Object.keys(PS.get('awards', {}) || {}).length, rp, rt: rt.slice(0, 6).map(({ at, ...r }) => r), act, ...(th ? { ph: th } : {}) };
}
// quien usa una versión más vieja que la más nueva del grupo lleva una marca (los de antes de v156 no mandan versión)
function frOld(x, maxV, me) {
  const v = (x.x && x.x.v) || 0; if (v >= maxV) return '';
  return `<span class="fr-old">⟳ ${me ? t('Hay una versión nueva: cierra la app y vuelve a abrirla') : t('Tiene que actualizar la app')}</span>`;
}
function frInfo(x) {
  const e = x.x || {}, a = [];
  if (e.st) a.push(`🔥 ${t(e.st === 1 ? '{0} semana seguida' : '{0} semanas seguidas', e.st)}`);
  if (e.aw) a.push(`🏅 ${t(e.aw === 1 ? '{0} logro' : '{0} logros', e.aw)}`);
  if (e.rp && x.wk === weekKey(Date.now())) a.push(`💪 ${t('{0} reps esta semana', e.rp)}`);
  const rt = (e.rt || []).map(r => Array.isArray(r) ? { k: r[0], st: r[1], d: r[2], D: r[3], b: r[4], g: r[5] } : r).filter(r => r && RETOS[r.k]).map(r => {
    const bits = [];
    if (r.st) bits.push(r.pre ? t('primera etapa') : t('etapa {0}/3', r.st));
    if (r.st && r.D) bits.push(t('día {0}/{1}', r.d, r.D));
    if (r.b) bits.push(`<b class="fr-max">${t('máximo {0}', r.b)}</b>`);
    if (r.g) bits.push('🥇' + (r.g > 1 ? '×' + r.g : ''));
    return `<span class="fr-rt">🎯 <b data-noi18n>${esc(t(r.n || RETOS[r.k].n))}</b>${bits.length ? ' · ' + bits.join(' · ') : ''}</span>`;
  });
  return a.length || rt.length ? `<small class="fr-fx">${a.join(' · ')}</small>${rt.join('')}` : '';
}
// foto del perfil en miniatura (56 px) para que los amigos la vean; se calcula una vez por foto
function frThumbNow() { const c = PS.get('thumb', null), ph = PROFILE && PROFILE.photo; return ph && c && c.k === ph.length + ':' + ph.slice(-24) ? c.d : null; }
function frThumb() {
  const ph = PROFILE && PROFILE.photo; if (!ph) return Promise.resolve(null);
  if (frThumbNow()) return Promise.resolve(frThumbNow());
  return new Promise(res => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 56; const s = Math.min(im.width, im.height);
    c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 56, 56); const d = c.toDataURL('image/jpeg', 0.72); PS.set('thumb', { k: ph.length + ':' + ph.slice(-24), d }); res(d); } catch (e) { res(null); } };
    im.onerror = () => res(null); im.src = ph; });
}
async function frPublish(only) {
  const G = PS.get('groups', []); if (!G.length || !navigator.onLine) return;
  await frThumb();
  const u = await frUser(); if (!u || !FBA.memberPut) return;
  const w = weekProgress(), d = { n: PROFILE.name, wk: weekKey(Date.now()), s: w.n, m: w.m, at: Date.now(), x: frExtra() };
  for (const g of G) { if (only && g.c !== only) continue; try { await FBA.memberPut(g.c, memberId(u), d); } catch (e) { console.warn('grupo: no se pudo publicar', e && (e.code || e.message)); } }
}
async function renderFriends() {
  const el = $('#friends'); if (!el || !PROFILE) return;
  const G = PS.get('groups', []);
  if (!frSel || !G.some(g => g.c === frSel)) frSel = G[0] && G[0].c;
  el.innerHTML = `<p class="sub pane-intro">Crea un grupo, comparte el código y compitan por quién entrena más cada semana. Se ve el nombre del perfil, las sesiones y minutos de la semana, la racha, los logros y los retos en curso.</p>
    ${G.length ? `<div class="chips fr-g" id="fr-g">${G.map(g => `<button class="chip" data-g="${g.c}" aria-pressed="${g.c === frSel}" data-noi18n>${esc(g.n)}</button>`).join('')}</div>
      <div id="fr-rank"><p class="note">Cargando…</p></div>` : ''}
    <div class="row fr-act"><button class="btn ghost small" id="fr-new">+ Crear grupo</button><button class="btn ghost small" id="fr-join">Unirme con un código</button></div>`;
  $('#fr-new').onclick = () => openGroupNew(); $('#fr-join').onclick = () => openGroupJoin();
  const gg = $('#fr-g'); if (gg) gg.onclick = e => { const b = e.target.closest('[data-g]'); if (b) { frSel = b.dataset.g; renderFriends(); } };
  if (!G.length) return;
  const rk = $('#fr-rank');
  if (!navigator.onLine) { rk.innerHTML = '<p class="note">Sin conexión: el ranking se ve con internet.</p>'; return; }
  const u = await frUser();
  if (!u || !window.FBA || !FBA.membersList) { rk.innerHTML = '<p class="note">No se pudo conectar con la nube. Prueba de nuevo en un rato.</p>'; return; }
  try {
    await frPublish(frSel);
    const L = await FBA.membersList(frSel), wk = weekKey(Date.now()), me = memberId(u);
    frCache[frSel] = L;
    const rows = L.map(x => ({ ...x, s: x.wk === wk ? x.s : 0, m: x.wk === wk ? x.m : 0 })).sort((a, b) => (frMode === 'm' ? b.m - a.m || b.s - a.s : b.s - a.s || b.m - a.m));
    const g = G.find(x => x.c === frSel), maxV = Math.max(APP_V, ...rows.map(x => (x.x && x.x.v) || 0));
    // foto del ranking para el resumen semanal (se guarda la de esta semana y la de la anterior)
    try { const F = PS.get('frWeek', {}) || {}, o = F[frSel] || {}, snap = { wk, at: Date.now(), n: g.n, rows: rows.map(x => ({ me: x.id === me, s: x.s, m: x.m })) };
      F[frSel] = o.cur && o.cur.wk !== wk ? { prev: o.cur, cur: snap } : { prev: o.prev, cur: snap }; PS.set('frWeek', F); } catch (e) {}
    rk.innerHTML = `<div class="chart fr">
      <div class="ch-top"><div><b data-noi18n>${esc(g.n)}</b><small>${t('Código: {0} · esta semana', '<span class="code" data-noi18n>' + frSel + '</span>')}</small></div>
        <div class="seg" id="fr-mode"><button data-m="m" aria-pressed="${frMode === 'm'}">Minutos</button><button data-m="s" aria-pressed="${frMode === 's'}">Sesiones</button></div></div>
      <div class="rank">${rows.map((x, i) => `<div class="rk${x.id === me ? ' me' : ''}"><span class="pos">${i + 1}</span><span class="av" style="background:var(--av${i % 7});color:var(--avt${i % 7})" data-noi18n>${esc((x.n || '?')[0].toUpperCase())}</span>
        <span class="fr-who"><span class="nm" data-noi18n>${esc(x.n || '—')}${x.id === me ? ` <small>(${t('tú')})</small>` : ''}</span>${frInfo(x)}${frOld(x, maxV, x.id === me)}</span><b>${frMode === 'm' ? x.m + ' min' : x.s}</b></div>`).join('')}</div></div>
      <div class="row fr-act"><button class="btn ghost small" id="fr-invite">Invitar</button><button class="btn ghost small" id="fr-leave">Salir del grupo</button></div>`;
    bindSeg('fr-mode', 'm', m => { frMode = m; renderFriends(); });
    $('#fr-invite').onclick = () => inviteGroup(g);
    $('#fr-leave').onclick = async () => {
      if (!(await askApp('Salir del grupo', t('Dejas de aparecer en el ranking de «{0}».', g.n), 'Salir', true))) return;
      try { await FBA.memberDel(frSel, me); } catch (e) {}
      PS.set('groups', PS.get('groups', []).filter(x => x.c !== frSel)); frSel = null; renderFriends();
    };
  } catch (e) { rk.innerHTML = `<p class="note">${esc(typeof saveErr === 'function' ? saveErr(e && e.code || 'x') : 'No se pudo cargar el ranking.')}</p>`; }
}
async function inviteGroup(g) {
  const link = location.origin + location.pathname + '#grp=' + g.c;
  const txt = t('Sumate a mi grupo «{0}» en INHIIT para ver quién entrena más esta semana. Código: {1}', g.n, g.c) + ' ' + t('Si ya tienes la app, ábrela y entra con el código en Historial → Amigos.');
  try { if (navigator.share) { await navigator.share({ title: 'INHIIT', text: txt, url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(txt + ' ' + link); toast('Invitación copiada'); } catch (e) { toast('Código: ' + g.c); }
}
function openGroupNew() {
  sheet(`<h3>Crear grupo</h3><div class="field"><input id="gn-n" maxlength="30" placeholder="Nombre del grupo (p. ej. Los del gym)"></div>
    <p class="note auth-msg" id="auth-msg"></p><div class="gap"></div><button class="btn" id="gn-ok">Crear</button>`, () => {
    $('#gn-ok').onclick = async () => {
      const n = $('#gn-n').value.trim().slice(0, 30); if (!n) { authMsg('Ponle un nombre'); return; }
      const u = await frUser(); if (!u || !window.FBA || !FBA.groupCreate) { authMsg('Sin conexión'); return; }
      const b = $('#gn-ok'); b.disabled = true; b.textContent = t('Creando…');
      try {
        let c = grpCode(); for (let i = 0; i < 4 && await FBA.groupGet(c); i++) c = grpCode();
        await FBA.groupCreate(c, { n, owner: u.uid, at: Date.now() });
        PS.set('groups', [{ c, n }, ...PS.get('groups', [])].slice(0, 10)); frSel = c;
        await frPublish(c); closeSheet(); openGroups(); toast(t('Grupo creado. Código: {0}', c));
      } catch (e) { authMsg(typeof saveErr === 'function' ? saveErr(e && e.code || 'x') : 'No se pudo crear'); b.disabled = false; b.textContent = t('Crear'); }
    };
  }, false, true);
}
function openGroupJoin(code) {
  if (typeof code !== 'string') code = '';   // por si llega el evento del toque en lugar de un código
  sheet(`<h3>Unirme a un grupo</h3><div class="field"><input id="gj-c" maxlength="6" placeholder="Código de 6 letras" autocapitalize="characters" autocomplete="off" value="${esc(code || '')}" style="text-transform:uppercase;letter-spacing:.2em"></div>
    <button class="btn ghost small" id="gj-paste">Pegar código o link</button>
    <p class="note auth-msg" id="auth-msg"></p><div class="gap"></div><button class="btn" id="gj-ok">Unirme</button>`, () => {
    $('#gj-paste').onclick = async () => {
      let tx = ''; try { tx = await navigator.clipboard.readText(); } catch (e) {}
      const m = (tx || '').match(/grp=([A-Z0-9]{6})/i) || (tx || '').toUpperCase().match(/\b([A-HJ-NP-Z2-9]{6})\b/);
      if (m) $('#gj-c').value = m[1].toUpperCase(); else authMsg('No encontré un código en lo que copiaste');
    };
    $('#gj-ok').onclick = async () => {
      const c = $('#gj-c').value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(c)) { authMsg('El código tiene 6 letras o números'); return; }
      if (PS.get('groups', []).some(g => g.c === c)) { closeSheet(); frSel = c; openGroups(); return; }
      const u = await frUser(); if (!u || !window.FBA || !FBA.groupGet) { authMsg('Sin conexión'); return; }
      try {
        const g = await FBA.groupGet(c); if (!g) { authMsg('No existe un grupo con ese código'); return; }
        PS.set('groups', [{ c, n: g.n }, ...PS.get('groups', [])].slice(0, 10)); frSel = c;
        await frPublish(c); closeSheet(); openGroups(); toast(t('Te uniste a «{0}»', g.n));
      } catch (e) { authMsg(typeof saveErr === 'function' ? saveErr(e && e.code || 'x') : 'No se pudo unir'); }
    };
  }, false, true);
}
function checkGroupLink() {
  const m = location.hash.match(/^#grp=([A-Z0-9]{6})/i); if (!m) return;
  if (linkInBrowser('grp', m[1].toUpperCase()) || !PROFILE) return;
  history.replaceState(null, '', location.pathname + location.search);
  openGroupJoin(m[1].toUpperCase());
}

/* ---------- Conexiones: subpestañas, pantalla final y arranque ---------- */
SUBTAB_SHOW['coach:mine'] = () => { renderRoutines(); renderFavs(); };
SUBTAB_SHOW['hist:sum'] = renderGoal;
SUBTAB_SHOW['hist:body'] = renderBody;
// amigos y grupos: una hoja propia (se abre desde Inicio → Tus amigos o desde Perfil)
function openGroups() { sheet('<h3>Amigos y grupos</h3><div id="friends"></div>', () => renderFriends()); }
after('renderResume', () => renderGoal());
// al terminar un entrenamiento: meta cumplida, compartir y ranking
after('finish', () => {
  const x = PS.get('history', [])[0], dg = $('#d-goal');
  if (dg) dg.innerHTML = x && goalJustHit() ? goalDoneHTML() : '';
  const sb = $('#d-share'); if (sb) { sb.classList.toggle('hidden', !x); sb.onclick = () => shareSession(PS.get('history', [])[0]); }
  setTimeout(() => frPublish(), 2500);
});
// al terminar un reto
after('rFinish', () => {
  const ok = $('#rf-ok'); if (!ok) return;
  const hit = goalJustHit();
  ok.insertAdjacentHTML('afterend', `<div class="gap"></div><button class="btn ghost" id="rf-share">Compartir mi sesión</button>`);
  if (hit) ok.insertAdjacentHTML('beforebegin', goalDoneHTML() + '<div class="gap"></div>');
  $('#rf-share').onclick = () => shareSession(PS.get('history', [])[0]);
  setTimeout(() => frPublish(), 2500);
});
after('show', () => renderGoal());
// al abrir la app, Coach e Historial arrancan en su primera opción y se dibuja la parte visible
// (la app ya mostró la pantalla antes de cargar este archivo, cuando todavía no sabía dibujar estas partes)
['coach', 'hist'].forEach(g => LS.set('tab.' + g, SUBTABS[g][0][0]));
if (currentView === 'coach' || currentView === 'hist') try { bindSubtabs(currentView); } catch (e) { console.error(e); }
setTimeout(() => { try { renderGoal(); checkSharedRoutine(); checkGroupLink(); } catch (e) { console.error(e); } }, 600);
window.addEventListener('hashchange', () => { checkSharedRoutine(); checkGroupLink(); });
after('switchProfile', () => setTimeout(() => { try { checkSharedRoutine(); checkGroupLink(); } catch (e) {} }, 500));
