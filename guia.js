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
