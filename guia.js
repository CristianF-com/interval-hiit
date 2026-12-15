/* ---------- Guía del entrenador ----------
   1) Objetivo y disponibilidad (S.obj = { g, d, m }): qué buscas, cuántos días y cuántos minutos.
      Con eso se recomienda un camino (qué entrenadores, retos o planes activar) y se usa en Inicio para avisar la carga.
   2) «¿Cómo llegas hoy?» antes de entrenar (energía, sueño, dolor muscular): si llegas cansado, la sesión se suaviza.
      Se pregunta una vez por día (S.askReady !== false); la respuesta se guarda en la sesión (w.ready).
   3) Recordatorios: eventos en el calendario del teléfono (archivo .ics) a la hora de cada momento del día.
      (Las notificaciones push de verdad necesitan un servidor; el calendario avisa aunque la app esté cerrada.) */

const OBJ_G = {
  grasa: { n: 'Bajar grasa', d: 'Quemar calorías y mejorar la composición corporal' },
  fuerza: { n: 'Ganar fuerza', d: 'Más fuerza y músculo' },
  resist: { n: 'Resistencia', d: 'Aguantar más y cansarte menos' },
  salud: { n: 'Salud y energía', d: 'Moverte seguido, sin exigirte de más' },
};
const OBJ_DAYS = [2, 3, 4, 5, 6], OBJ_MINS = [10, 20, 30, 45, 60];
// camino recomendado según el objetivo (y los días que tienes)
function objPath(o) {
  const L = [];
  const add = (k, n, why, on, go) => L.push({ k, n, why, on, go });
  const sm = !!getSmart(), db = !!(typeof getDumb === 'function' && getDumb()), ab = !!(typeof getAbAi === 'function' && getAbAi());
  const rt = Object.values((typeof getRetos === 'function' && getRetos()) || {}).some(s => s && s.stage != null);
  if (o.g === 'grasa') {
    add('smart', 'Entrenador HIIT', t('{0} sesiones por semana: es lo que más quema en poco tiempo', Math.min(o.d, 4)), sm, () => goSec('coach'));
    if (o.d >= 4) add('db', 'Mancuernas', t('1 o 2 por semana: el músculo ayuda a gastar más en reposo'), db, () => goSec('coach'));
    add('abs', 'Abdominales', t('cortas, los días que no hay HIIT'), ab, () => goSec('coach'));
  } else if (o.g === 'fuerza') {
    add('db', 'Mancuernas', t('{0} sesiones por semana, con los pesos que van subiendo', Math.min(o.d, 3)), db, () => goSec('coach'));
    add('retos', 'Retos de flexiones y dominadas', t('progresión diaria corta con tu propio peso'), rt, () => goSec('retos'));
    if (o.d >= 4) add('smart', 'Entrenador HIIT', t('1 por semana, para el corazón'), sm, () => goSec('coach'));
  } else if (o.g === 'resist') {
    add('smart', 'Entrenador HIIT', t('{0} sesiones por semana, sube la intensidad sola', Math.min(o.d, 4)), sm, () => goSec('coach'));
    add('retos', 'Un reto (sentadillas o abdominales)', t('para sumar volumen los días libres'), rt, () => goSec('retos'));
  } else {
    add('smart', 'Entrenador HIIT', t('{0} sesiones suaves por semana (empieza en nivel bajo)', Math.min(o.d, 3)), sm, () => goSec('coach'));
    add('abs', 'Abdominales', t('cortas, para la espalda y la postura'), ab, () => goSec('coach'));
  }
  return L;
}
function objHTML(o) {
  const P = objPath(o);
  return `<h2>${t('Tu camino recomendado')}</h2><div class="block">${P.map((p, i) => `<button class="ag" data-ob="${i}"><span class="t"><b>${esc(t(p.n))}</b><small>${esc(p.why)}</small></span>${p.on ? `<span class="ob-on">${t('Activo')}</span>` : `<span class="ob-go">${t('Activar')}</span>`}</button>`).join('')}</div>
    <p class="note">${t('Caminar o moverte suave los días sin entrenamiento también suma: la idea es llegar a unos 150 minutos de actividad por semana.')}</p>`;
}
function openObjective(fromStart) {
  const o = { g: 'grasa', d: 3, m: 20, ...(S.obj || {}) };
  sheet(`<h3>${t('Tu objetivo')}</h3><p class="sub">${t('Con esto te recomiendo qué hacer y te aviso si una semana se carga de más. Lo puedes cambiar cuando quieras en Perfil → Entrenamiento.')}</p>
    <h2>${t('¿Qué buscas?')}</h2><div class="block" id="ob-g">${Object.entries(OBJ_G).map(([k, v]) => `<button class="ag" data-v="${k}" aria-pressed="${o.g === k}"><span class="t"><b>${t(v.n)}</b><small>${t(v.d)}</small></span><b class="ok-mark">${o.g === k ? '✓' : ''}</b></button>`).join('')}</div>
    <h2>${t('¿Cuántos días por semana?')}</h2><div class="seg" id="ob-d">${OBJ_DAYS.map(d => `<button data-v="${d}" aria-pressed="${o.d === d}">${d}</button>`).join('')}</div>
    <h2>${t('¿Cuántos minutos por día?')}</h2><div class="seg" id="ob-m">${OBJ_MINS.map(m => `<button data-v="${m}" aria-pressed="${o.m === m}">${m}</button>`).join('')}</div>
    <div id="ob-path"></div>
    <div class="gap"></div><button class="btn" id="ob-ok">${t('Guardar')}</button>`, () => {
    const draw = () => { $('#ob-path').innerHTML = objHTML(o); $('#ob-path').querySelectorAll('[data-ob]').forEach(b => b.onclick = () => { saveObj(); const p = objPath(o)[+b.dataset.ob]; closeSheet(); p.go(); }); };
    const saveObj = () => { S.obj = { ...o }; S.goal = { k: 'n', v: o.d }; save(); };
    $('#ob-g').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { o.g = b.dataset.v; $('#ob-g').querySelectorAll('[data-v]').forEach(x => { x.setAttribute('aria-pressed', x === b); x.querySelector('.ok-mark').textContent = x === b ? '✓' : ''; }); draw(); });
    bindSeg('ob-d', 'v', v => { o.d = +v; draw(); }); bindSeg('ob-m', 'v', v => { o.m = +v; draw(); });
    $('#ob-ok').onclick = () => { saveObj(); closeSheet(); toast(t('Objetivo guardado')); if (typeof renderHome === 'function' && currentView === 'home') renderHome(); if (typeof renderGoal === 'function') renderGoal(); if (currentView === 'coach') show('coach'); };
    draw();
  });
}
// tarjeta en Inicio: pedir el objetivo (si no está) o mostrarlo, con acceso a cambiarlo
function objCardHTML() {
  if (!S.obj) return `<button class="hm-obj ask" id="hm-obj"><b>${t('¿Cuál es tu objetivo?')}</b><small>${t('3 preguntas y te recomiendo qué hacer')}</small></button>`;
  const o = S.obj; return `<button class="hm-obj" id="hm-obj"><small>${t('Objetivo')}</small><b>${t(OBJ_G[o.g].n)}</b><small>${t('{0} días · {1} min', o.d, o.m)} ›</small></button>`;
}

/* ---------- ¿Cómo llegas hoy? ---------- */
const READY_Q = [['e', 'Energía', ['Sin pilas', 'Baja', 'Normal', 'Buena', 'A tope']], ['s', 'Cómo dormiste', ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien']], ['d', 'Dolor muscular', ['Nada', 'Poco', 'Algo', 'Bastante', 'Mucho']]];
// puntaje 1..5 (dolor se invierte) → nivel: 'soft' (≤2,4), 'mid' (≤3,2) o 'ok'
const readyScore = r => (r.e + r.s + (6 - r.d)) / 3;
const readyLvl = r => { const s = readyScore(r); return s <= 2.4 ? 'soft' : s <= 3.2 ? 'mid' : 'ok'; };
const READY_TXT = { soft: 'Sesión suavizada: menos trabajo y más descanso', mid: 'Sesión un poco más liviana', ok: 'Sesión normal' };
// ajusta un entrenamiento según cómo llegas (sin tocar el original guardado del entrenador)
function readyAdjust(w, lvl) {
  if (lvl === 'ok') return w;
  const f = lvl === 'soft' ? 0.8 : 0.9, g = lvl === 'soft' ? 1.25 : 1.1, cutRound = lvl === 'soft';
  w = clone(w);
  if (w.sk) { w.sk = { ...w.sk, w: Math.max(10, Math.round(w.sk.w * f / 5) * 5), r: Math.round(w.sk.r * g / 5) * 5, rr: w.sk.rr ? Math.round(w.sk.rr * g / 5) * 5 : w.sk.rr };
    if (cutRound && w.rounds && w.rounds.length > 2) w.rounds = w.rounds.slice(0, -1); }
  else if (w.kind === 'plan' && Array.isArray(w.rounds)) {
    w.rounds = w.rounds.map(r => r.map(it => it.id === 'pause' ? { ...it, secs: Math.round((it.secs || 0) * g) } : { ...it, ...(it.secs ? { secs: Math.max(10, Math.round(it.secs * f)) } : {}), ...(it.reps ? { reps: Math.max(1, Math.round(it.reps * f)) } : {}) }));
    if (cutRound && w.rounds.length > 2) w.rounds = w.rounds.slice(0, -1);
  } else if (Array.isArray(w.items)) {
    w.items = w.items.map(it => ({ ...it, sets: cutRound && it.sets > 1 ? it.sets - 1 : it.sets, rest: it.rest ? Math.round(it.rest * g) : it.rest }));
    if (w.restEx) w.restEx = Math.round(w.restEx * g);
  }
  return w;
}
const readyToday = () => { const r = PS.get('ready', null); return r && r.k === dkey(Date.now()) ? r : null; };
function askReady(w, go) {
  const r = { e: 3, s: 3, d: 2 };
  sheet(`<h3>${t('¿Cómo llegas hoy?')}</h3><p class="sub">${t('Si llegas cansado, la sesión se suaviza. Se pregunta una vez por día.')}</p>
    ${READY_Q.map(([k, n, L]) => `<h2>${t(n)}</h2><div class="seg rd-seg" id="rd-${k}">${L.map((x, i) => `<button data-v="${i + 1}" aria-pressed="${r[k] === i + 1}">${t(x)}</button>`).join('')}</div>`).join('')}
    <p class="note" id="rd-res"></p>
    <button class="btn" id="rd-go">${t('Empezar')}</button><div class="gap"></div><button class="btn ghost small" id="rd-skip">${t('Saltar y entrenar normal')}</button>`, () => {
    const upd = () => { $('#rd-res').textContent = t(READY_TXT[readyLvl(r)]); };
    READY_Q.forEach(([k]) => bindSeg('rd-' + k, 'v', v => { r[k] = +v; upd(); })); upd();
    $('#rd-go').onclick = () => { const lv = readyLvl(r); PS.set('ready', { k: dkey(Date.now()), ...r, lvl: lv }); closeSheet(); diag('listo:hoy', JSON.stringify(r) + ' → ' + lv); go(lv); };
    $('#rd-skip').onclick = () => { PS.set('ready', { k: dkey(Date.now()), skip: 1, lvl: 'ok' }); closeSheet(); go('ok'); };
  });
}
// se engancha al empezar cualquier entrenamiento con tiempos (HIIT, planes, rutinas, mancuernas, abdominales)
(function () {
  const orig = startWorkout;
  const needs = w => w && !w.ready && !['test', 'timer', 'reto'].includes(w.kind) && S.askReady !== false && !window.NO_READY;   // NO_READY: solo en las pruebas automáticas
  startWorkout = function (w, resume) {
    if (resume || !needs(w)) return orig(w, resume);
    const run = lv => { const w2 = readyAdjust(w, lv); w2.ready = lv; if (lv !== 'ok') toast(t(READY_TXT[lv])); return orig(w2); };
    const r = readyToday(); if (r) return run(r.lvl || 'ok');
    askReady(w, run);
  };
})();

/* ---------- Recordatorios (calendario del teléfono) ---------- */
const WDK = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
function icsText(R) {
  const T = moTimes(), p2 = n => String(n).padStart(2, '0'), now = new Date(), st = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = R.mo.map(m => { const [h, mi] = T[m].split(':').map(Number), d = `${st.getFullYear()}${p2(st.getMonth() + 1)}${p2(st.getDate())}T${p2(h)}${p2(mi)}00`;
    return ['BEGIN:VEVENT', `UID:inhiit-${m}-${PROFILE ? PROFILE.id : 'x'}@inhiit`, `DTSTAMP:${stamp}`, `DTSTART:${d}`, 'DURATION:PT15M',
      `RRULE:FREQ=WEEKLY;BYDAY=${R.days.map(i => WDK[i]).join(',')}`, `SUMMARY:INHIIT · ${t('Entrenar')} (${t(MOMENTS[m].n).toLowerCase()})`,
      `DESCRIPTION:${t('Abre INHIIT: en Inicio está lo que te toca.')}`, `URL:${location.origin + location.pathname}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t('Hora de entrenar')}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//INHIIT//ES', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}
async function shareIcs(R) {
  const txt = icsText(R), name = 'inhiit-recordatorios.ics';
  try {
    const file = new File([txt], name, { type: 'text/calendar' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'INHIIT' }); return 'share'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  // sin compartir: se abre el archivo (Safari ofrece «Agregar al calendario»)
  const url = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(txt);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  return 'file';
}
function openReminders() {
  const R = { mo: ['m'], days: [0, 1, 2, 3, 4], ...(S.remind || {}) }, T = { ...moTimes() };
  sheet(`<h3>${t('Recordatorios')}</h3><p class="sub">${t('Se agregan como eventos repetidos en el calendario de tu teléfono, con aviso a la hora elegida: te llegan aunque la app esté cerrada. A esa hora, Inicio te muestra lo de ese momento.')}</p>
    <h2>${t('¿Cuándo?')}</h2><div class="toggles">${MO_ORDER.map(m => `<div class="tg-row"><button class="tg" data-rm="${m}" role="switch" aria-checked="${R.mo.includes(m)}" style="flex:1"><span>${MOMENTS[m].ic} ${t(MOMENTS[m].n)}</span><i class="sw"></i></button><input type="time" class="rm-time" data-rt="${m}" value="${T[m]}"></div>`).join('')}</div>
    <h2>${t('Días')}</h2><div class="seg" id="rm-days">${WD_SHORT().map((n, i) => `<button data-v="${i}" aria-pressed="${R.days.includes(i)}">${n}</button>`).join('')}</div>
    <div class="gap"></div><button class="btn" id="rm-go">${t('Agregar al calendario')}</button>
    <p class="note">${t('Si cambias las horas, vuelve a agregarlos y borra los anteriores del calendario.')}</p>`, () => {
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const m = b.dataset.rm, on = R.mo.includes(m); R.mo = on ? R.mo.filter(x => x !== m) : [...R.mo, m]; b.setAttribute('aria-checked', !on); });
    document.querySelectorAll('[data-rt]').forEach(i => i.onchange = () => { T[i.dataset.rt] = i.value; });
    $('#rm-days').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const d = +b.dataset.v, on = R.days.includes(d); R.days = on ? R.days.filter(x => x !== d) : [...R.days, d].sort(); b.setAttribute('aria-pressed', !on); });
    $('#rm-go').onclick = async () => {
      if (!R.mo.length || !R.days.length) { toast(t('Elige al menos un momento y un día')); return; }
      S.moT = { ...T }; S.remind = { mo: R.mo.slice().sort((a, b) => MO_ORDER.indexOf(a) - MO_ORDER.indexOf(b)), days: R.days }; save();
      const how = await shareIcs(S.remind); diag('recordatorios', how + ' ' + JSON.stringify(S.remind));
      if (how !== 'cancel') { closeSheet(); toast(t('Abre el archivo y toca «Agregar todo»')); }
    };
  });
}
const WD_SHORT = () => (LANG === 'en' ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']);

/* ---------- Evaluación de 4 semanas ----------
   Compara las últimas 4 semanas con las 4 anteriores (sesiones, minutos, días, repeticiones), cómo cambió el nivel de
   cada entrenador, los pesos de mancuernas, los máximos de los retos y el cuerpo; y sugiere qué ajustar el mes siguiente.
   Se abre desde Progreso → Resumen y, cada 4 semanas, Inicio avisa que hay una nueva (PS 'evalSeen'). */
const EVAL_D = 28 * DAY;
const sumReps = x => { try { const q = repsNow(x); return Object.values(q).reduce((a, b) => a + (+b || 0), 0); } catch (e) { return 0; } };
// valor de un registro de nivel ({ at, I }) en una fecha: el último anterior a esa fecha
const lvAt = (log, at) => { const L = (log || []).filter(l => l && l.at <= at && l.I != null).sort((a, b) => b.at - a.at); return L.length ? L[0].I : null; };
function evalData(end = Date.now()) {
  const H = (PS.get('history', []) || []).filter(x => x.w && !['test', 'timer'].includes(x.w.kind));
  const A0 = end - EVAL_D, B0 = end - 2 * EVAL_D;
  const per = (a, b) => { const L = H.filter(x => x.at >= a && x.at < b); return { n: L.length, min: Math.round(L.reduce((s, x) => s + (x.secs || 0), 0) / 60), days: new Set(L.map(x => dayStart(x.at))).size, reps: L.reduce((s, x) => s + sumReps(x), 0) }; };
  const A = per(A0, end), B = per(B0, A0), first = H.length ? Math.min(...H.map(x => x.at)) : end;
  const lv = [];
  const sm = getSmart(); if (sm && sm.log) { const now = sm.I, was = lvAt(sm.log, A0); if (now != null) lv.push({ n: 'Entrenador HIIT', now, was }); }
  const ab = typeof getAbAi === 'function' && getAbAi(); if (ab && ab.log) { const now = ab.I, was = lvAt(ab.log, A0); if (now != null) lv.push({ n: 'Abdominales', now, was }); }
  const kg = []; try { const D = progData(); Object.entries(D.kg).forEach(([k, a]) => { let now = 0, was = 0; a.forEach(p => { if (p.at < A0) was = Math.max(was, p.v); else if (p.at < end) now = Math.max(now, p.v); }); if (now) kg.push({ n: ex(k.replace(/^kg:/, '')).n, now, was }); }); } catch (e) {}
  const rt = []; Object.entries(PS.get('retos', {}) || {}).forEach(([k, st]) => { if (!RETOS[k] || !st || !Array.isArray(st.log)) return; let now = 0, was = 0;
    st.log.forEach(l => { const m = Math.max(0, ...((l && l.sets) || []).map(Number).filter(isFinite)); if (l.at < A0) was = Math.max(was, m); else if (l.at < end) now = Math.max(now, m); });
    if (now || was) rt.push({ n: RETOS[k].n, now, was, stage: st.stage }); });
  const Bd = PS.get('body', []) || [], bAt = (k, at) => { const L = Bd.filter(e => e[k] != null && e.at <= at); return L.length ? L[0][k] : null; };
  const body = ['kg', 'waist'].map(k => ({ k, now: bAt(k, end), was: bAt(k, A0) })).filter(x => x.now != null);
  const g = goalOf(), weeksMet = [0, 1, 2, 3].filter(i => { const a = end - (i + 1) * 7 * DAY, b = end - i * 7 * DAY, L = H.filter(x => x.at >= a && x.at < b); return (g.k === 'm' ? L.reduce((s, x) => s + (x.secs || 0), 0) / 60 : L.length) >= g.v; }).length;
  return { end, A, B, first, lv, kg, rt, body, goal: g, weeksMet, weeks: Math.min(4, Math.max(1, Math.floor((end - first) / (7 * DAY)))) };
}
// qué ajustar las próximas 4 semanas (consejos simples, según los datos y el objetivo)
function evalTips(E) {
  const T = [], o = S.obj, g = E.goal;
  if (E.weeksMet <= 1 && E.A.n > 0) T.push(t('Te costó la constancia: mejor poco y seguido. Prueba sesiones más cortas o un día menos por semana.'));
  else if (E.weeksMet >= 4) T.push(t('Cumpliste la meta las 4 semanas: si te sientes bien, suma un día o sube un nivel.'));
  if (E.B.n && E.A.n < E.B.n * 0.7) T.push(t('Entrenaste menos que el mes anterior. Usa los momentos del día y los recordatorios para retomar el ritmo.'));
  const stuck = E.lv.filter(l => l.was != null && Math.abs(l.now - l.was) < 0.3);
  if (stuck.length && E.A.n >= 6) T.push(t('{0} casi no cambió de nivel: responde con sinceridad «¿Cómo te fue?» al terminar, así se ajusta mejor.', t(stuck[0].n)));
  if (o && o.g === 'fuerza' && E.kg.length && !E.kg.some(k => k.now > k.was)) T.push(t('Para ganar fuerza, sube el peso cuando la última serie te resulte fácil.'));
  if (o && o.g === 'grasa') { const w = E.body.find(b => b.k === 'kg'); if (w && w.was != null && Math.abs(w.now - w.was) < 0.3 && E.weeksMet >= 2) T.push(t('El peso no cambió: además de entrenar, lo que comes pesa mucho. Prioriza verduras, proteína y agua.')); }
  if (!E.body.length) T.push(t('Anota tu peso y tu cintura en Progreso → Cuerpo: el mes que viene vas a ver el cambio.'));
  if (!T.length) T.push(t('Vas muy bien: sigue igual y vuelve a mirar esto en 4 semanas.'));
  return T.slice(0, 4);
}
function evalHTML(E) {
  // inv: bajar es bueno (peso, cintura) → verde al bajar
  const d = (a, b, u = '', inv) => { a = parseFloat(String(a).replace(',', '.')); b = b == null ? null : parseFloat(String(b).replace(',', '.')); if (b == null || !isFinite(b)) return ''; const x = Math.round((a - b) * 10) / 10; return x === 0 ? '<small class="ev-eq">=</small>' : `<small class="${(x > 0) !== !!inv ? 'up' : 'dn'}">${x > 0 ? '▲' : '▼'} ${nf1(Math.abs(x))}${u}</small>`; };
  const row = (n, a, b, u, inv) => `<div class="ev-r"><span>${n}</span><b>${a}</b><span class="ev-was">${b != null ? b : '—'}</span>${d(a, b, u, inv)}</div>`;
  const hasB = E.B.n > 0;
  return `<div class="ev-h"><span></span><small>${t('Últimas 4 sem.')}</small><small>${t('Anteriores')}</small><span></span></div>
    <div class="block ev">${row(t('Sesiones'), E.A.n, hasB ? E.B.n : null)}${row(t('Minutos'), E.A.min, hasB ? E.B.min : null)}${row(t('Días activos'), E.A.days, hasB ? E.B.days : null)}${E.A.reps || E.B.reps ? row(t('Repeticiones'), E.A.reps, hasB ? E.B.reps : null) : ''}</div>
    <p class="note">${t('Semanas con la meta cumplida: {0} de 4', E.weeksMet)}</p>
    ${E.lv.length || E.kg.length || E.rt.length ? `<h2>${t('Nivel y fuerza')}</h2><div class="block ev">${E.lv.map(l => row(esc(t(l.n)) + ' · ' + t('nivel'), d1(l.now), l.was != null ? d1(l.was) : null)).join('')}
      ${E.kg.slice(0, 6).map(k => row(esc(t(k.n)), nf1(k.now) + ' kg', k.was ? nf1(k.was) + ' kg' : null, ' kg')).join('')}
      ${E.rt.map(r => row(t('Reto {0}', t(r.n).toLowerCase()) + ' · ' + t('mejor serie'), r.now, r.was || null)).join('')}</div>` : ''}
    ${E.body.length ? `<h2>${t('Cuerpo')}</h2><div class="block ev">${E.body.map(b => row(b.k === 'kg' ? t('Peso') : t('Cintura'), nf1(b.now) + (b.k === 'kg' ? ' kg' : ' cm'), b.was != null ? nf1(b.was) + (b.k === 'kg' ? ' kg' : ' cm') : null, b.k === 'kg' ? ' kg' : ' cm', true)).join('')}</div>` : ''}
    <h2>${t('Para las próximas 4 semanas')}</h2><div class="ev-tips">${evalTips(E).map(x => `<p>→ ${esc(x)}</p>`).join('')}</div>`;
}
function openEval() {
  PS.set('evalSeen', Date.now());
  const E = evalData(), a = new Date(E.end - EVAL_D), b = new Date(E.end), o = { day: 'numeric', month: 'short' };
  sheet(`<h3>${t('Evaluación de 4 semanas')}</h3><p class="sub">${a.toLocaleDateString(LOC, o)} – ${b.toLocaleDateString(LOC, o)}${S.obj ? ' · ' + t('Objetivo') + ': ' + t(OBJ_G[S.obj.g].n) : ''}</p>${evalHTML(E)}`, () => {});
  if (typeof renderHome === 'function' && currentView === 'home') setTimeout(() => { try { renderHome(); } catch (e) {} }, 400);
}
// ¿hay una evaluación nueva? (con al menos 4 semanas entrenando y 4 semanas desde la última vista)
function evalDue() {
  const H = (PS.get('history', []) || []).filter(x => x.w && !['test', 'timer'].includes(x.w.kind)); if (H.length < 4) return false;
  const first = Math.min(...H.map(x => x.at)); if (Date.now() - first < EVAL_D) return false;
  return Date.now() - (PS.get('evalSeen', 0) || 0) >= EVAL_D;
}
