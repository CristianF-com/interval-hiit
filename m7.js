/* ---------- 7 minutos: microplanes diarios de 7 días ----------
   Basados en el circuito de alta intensidad de Klika y Jordan (ACSM's Health & Fitness Journal, 2013):
   12 ejercicios de 30 s con 10 s de descanso, alternando tren inferior, superior y core.
   Cada microplan tiene 7 días: los días 1–3 con la versión base y los días 4–7 con la progresión
   (ejercicios un poco más difíciles o menos descanso). Avanza un día por cada día distinto en que
   completás la sesión, sin importar si son días seguidos, y no programa nada en el calendario:
   las sesiones hechas aparecen ahí como cualquier entrenamiento.
   Estado (PS 'm7'): { p: microplan activo, since: desde cuándo cuenta esta vuelta } */

const M7 = {
  clasico: {
    n: 'Clásico', ic: '⏱️', d: 'Los 12 ejercicios del circuito original: cuerpo completo con una silla y una pared.',
    a: { w: 30, r: 10, ids: ['jumping_jacks', 'wall_sit', 'push_ups', 'crunches', 'squat_to_high_knee', 'squats', 'triceps_dip', 'low_plank', 'high_knees', 'backward_lunges', 'push_up_side_planks', 'low_side_plank'] },
    b: { w: 30, r: 10, ids: ['jumping_jacks', 'wall_sit', 'push_ups', 'crunches', 'squat_to_high_knee', 'squats', 'triceps_dip', 'low_plank', 'high_knees', 'backward_lunges', 'push_up_side_planks', 'low_side_plank'] },
    pb: 'Igual todos los días, como en el estudio original',
  },
  suave: {
    n: 'Sin saltos', ic: '🌿', d: 'Bajo impacto: para empezar, cuidar las rodillas o entrenar sin molestar a los vecinos.',
    a: { w: 25, r: 15, ids: ['mod_jumping_jacks', 'wall_sit', 'knee_push_ups', 'crunches', 'squat_to_high_knee', 'squats', 'triceps_dip', 'mod_low_side_plank', 'walking_high_knees', 'backward_lunges', 'knee_push_up_side_planks', 'low_plank'] },
    b: { w: 30, r: 10, ids: ['mod_jumping_jacks', 'wall_sit', 'push_ups', 'crunches', 'squat_to_high_knee', 'plie_squats', 'triceps_dip', 'low_side_plank', 'walking_high_knees', 'backward_lunges', 'push_up_side_planks', 'low_plank'] },
    pb: 'Del día 4: 30 s de trabajo y flexiones completas',
  },
  intenso: {
    n: 'Intenso', ic: '🔥', d: 'Más saltos y burpees para subir el pulso. Para cuando ya tenés base.',
    a: { w: 30, r: 10, ids: ['star_jacks', 'jump_squats', 'push_ups', 'bicycle_crunches', 'speed_skaters', 'jump_lunges', 'push_up_shoulder_taps', 'mountain_climbers', 'high_knees', 'squat_jacks', '4_count_burpees', 'high_side_plank'] },
    b: { w: 30, r: 5, ids: ['star_jacks', 'squat_stars', 'push_ups', 'bicycle_crunches', 'speed_skaters', 'jump_lunges', 'push_up_shoulder_taps', 'mountain_climbers', 'high_knees', 'squat_jacks', '6_count_burpees', 'high_side_plank'] },
    pb: 'Del día 4: 5 s de descanso y burpees de 6 tiempos',
  },
  core: {
    n: 'Core y postura', ic: '🧘', d: 'Planchas, puentes y espalda: zona media firme y mejor postura, sin saltos.',
    a: { w: 30, r: 10, ids: ['low_plank', 'bridge', 'beetle', 'superman', 'bicycle_crunches', 'mod_low_side_plank', 'reverse_crunches', 'quadruped_limb_raises', 'prone_x', 'russian_twist_easy', 'single_leg_bridge', 'high_plank'] },
    b: { w: 30, r: 5, ids: ['low_plank_arm_reaches', 'single_leg_bridge', 'beetle', 'superman_pull', 'bicycle_crunches', 'low_side_plank', 'reverse_crunches', 'high_plank_limb_raises', 'prone_x', 'russian_twist_hard', 'bridge', 'high_plank_knee_crosses'] },
    pb: 'Del día 4: ejercicios más exigentes y 5 s de descanso',
  },
};
const M7_DAYS = 7;
const m7State = () => PS.get('m7', null) || {};
const m7Set = s => PS.set('m7', s);
const m7Full = () => (PS.get('history', []) || []).filter(x => x.full && x.w && x.w.m7);
// días distintos en que completaste el microplan activo (desde que lo empezaste)
function m7Days(st = m7State()) {
  if (!st.p) return [];
  const days = new Set();
  m7Full().forEach(x => { if (x.w.m7.p === st.p && x.at >= (st.since || 0)) days.add(dayStart(x.at)); });
  return [...days].sort((a, b) => a - b);
}
const m7DoneToday = (st = m7State()) => m7Days(st).includes(dayStart(Date.now()));
// el día que toca hoy (1–7); si hoy ya lo hiciste, se repite el de hoy
function m7Day(st = m7State()) {
  const d = m7Days(st), n = d.length;
  return Math.min(M7_DAYS, d.includes(dayStart(Date.now())) ? n : n + 1);
}
const m7Finished = (st = m7State()) => !!st.p && m7Days(st).length >= M7_DAYS;
function m7Workout(p, day) {
  const P7 = M7[p], b = day >= 4 ? P7.b : P7.a;
  return { kind: 'coach', m7: { p, d: day }, created: Date.now(), sk: { w: b.w, r: b.r, n: b.ids.length, R: 1, rr: 0, dur: 0 },
    level: 2, parts: ['all'], noJump: p === 'suave' || p === 'core', vary: false, rounds: [b.ids.slice()], warm: [], cool: [] };
}
const m7Title = w => `${t('7 minutos')} · ${t(M7[w.m7.p] ? M7[w.m7.p].n : '')} · ${t('Día {0}', w.m7.d)}`;
const m7Secs = b => b.ids.length * b.w + (b.ids.length - 1) * b.r;

/* tarjeta de Inicio */
function m7CardHTML() {
  const st = m7State(), P7 = st.p && M7[st.p];
  let sub;
  if (!P7) sub = t('Elegí un microplan de 7 días');
  else if (m7Finished(st)) sub = t('¡Microplan terminado! Elegí el siguiente');
  else if (m7DoneToday(st)) sub = `${t(P7.n)} · ✓ ${t('Hoy ya lo hiciste')} · ${t('Día {0} de {1}', m7Days(st).length, M7_DAYS)}`;
  else sub = `${t(P7.n)} · ${t('Día {0} de {1}', m7Day(st), M7_DAYS)}`;
  const n = P7 ? m7Days(st).length : 0;
  return `<div class="hm-7${P7 && m7DoneToday(st) ? ' done' : ''}"><button class="hm-7-go" id="hm-7"><span class="hm-7-n">7<small>min</small></span>
    <span class="hm-7-t"><b>${t('7 minutos')}</b><small>${esc(sub)}</small>${P7 ? `<span class="hm-7-dots">${Array.from({ length: M7_DAYS }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>` : ''}</span></button>
    ${P7 ? `<button class="hm-7-ch" id="hm-7-ch">${t('Cambiar')}</button>` : ''}</div>`;
}
function bindM7(root) {
  const go = root.querySelector('#hm-7'), ch = root.querySelector('#hm-7-ch');
  if (go) go.onclick = () => { const st = m7State(); if (!st.p || !M7[st.p] || m7Finished(st)) openM7Pick(); else openPreview(m7Workout(st.p, m7Day(st)), 'home'); };
  if (ch) ch.onclick = () => openM7Pick();
}
// cuántas veces terminaste cada microplan (7 días distintos dentro de una misma vuelta)
function m7Completed() {
  const out = {}, H = m7Full().slice().sort((a, b) => a.at - b.at), runs = {};
  H.forEach(x => {
    const p = x.w.m7.p, r = runs[p] = runs[p] || new Set(), d = dayStart(x.at);
    // el día 1 de una sesión marca el comienzo de una vuelta nueva
    if (x.w.m7.d === 1 && !r.has(d)) r.clear();
    r.add(d); if (r.size >= M7_DAYS) { out[p] = (out[p] || 0) + 1; r.clear(); }
  });
  return out;
}
function openM7Pick() {
  const st = m7State(), fin = m7Finished(st), C = m7Completed();
  const card = ([k, P7]) => {
    const on = st.p === k && !fin;
    return `<button class="m7-pl${on ? ' on' : ''}" data-m7="${k}"><span class="m7-ic">${P7.ic}</span><span class="m7-tx"><b>${t(P7.n)}</b><small>${t(P7.d)}</small>
      <small class="m7-meta">${t('{0} ejercicios', P7.a.ids.length)} · ${P7.a.w}/${P7.a.r} s · ${t(P7.pb)}</small>
      ${C[k] ? `<small class="m7-got">✓ ${C[k] === 1 ? t('Terminado 1 vez') : t('Terminado {0} veces', C[k])}</small>` : ''}${on ? `<small class="m7-got">${t('En curso')} · ${t('Día {0} de {1}', m7Day(st), M7_DAYS)}</small>` : ''}</span></button>`;
  };
  sheet(`<h3>${fin ? t('¡Terminaste el microplan {0}!', t(M7[st.p].n)) : t('7 minutos')}</h3>
    <p class="sub">${fin ? t('Repetilo o elegí otro para los próximos 7 días.') : t('Un circuito de 12 ejercicios por día durante 7 días. Avanza un día cada vez que lo completás, cuando puedas: no se programa en el calendario.')}</p>
    <div class="m7-list">${Object.entries(M7).map(card).join('')}</div>
    <p class="note">${t('Basado en el circuito de alta intensidad del ACSM (Klika y Jordan, 2013). Hacelo a un esfuerzo de 8 sobre 10; si querés más, encadená 2 o 3 vueltas.')}</p>`,
  () => document.querySelectorAll('#sheet-root [data-m7]').forEach(b => b.onclick = () => {
    const k = b.dataset.m7, cur = m7State();
    // elegir el mismo microplan en curso lo continúa; otro (o uno terminado) empieza una vuelta nueva desde el día 1
    if (!(cur.p === k && !m7Finished(cur))) m7Set({ p: k, since: Date.now() });
    closeSheet(); if (currentView === 'home') renderHome();
    const st = m7State(); openPreview(m7Workout(st.p, m7Day(st)), 'home');
  }));
}

/* ---------- Logros ----------
   (el último 1: la voz dice solo «Logro conseguido», porque el nombre no está grabado en las voces) */
function m7Ctx(H) {
  const F = H.filter(x => x.full && x.w && x.w.m7), days = [...new Set(F.map(x => dayStart(x.at)))].sort((a, b) => a - b);
  let row = 0, best = 0, prev = null;
  days.forEach(d => { row = prev != null && Math.round((d - prev) / 864e5) === 1 ? row + 1 : 1; best = Math.max(best, row); prev = d; });
  const per = {}; F.forEach(x => { const d = dayStart(x.at); per[d] = (per[d] || 0) + 1; });
  const C = m7Completed();
  return { n: F.length, row: best, dbl: Math.max(0, ...Object.values(per)), plans: Object.values(C).reduce((a, b) => a + b, 0), kinds: Object.keys(C).filter(k => M7[k]).length };
}
if (typeof AWARDS !== 'undefined') AWARDS.push(
  ['m7a', '⚡', 'Primeros 7 minutos', 'Completaste tu primera sesión de 7 minutos.', 1, c => m7Ctx(c.H).n >= 1, null, 1],
  ['m7x2', '✌️', 'Doble ración', 'Hiciste dos sesiones de 7 minutos el mismo día.', 1, c => m7Ctx(c.H).dbl >= 2, null, 1],
  ['m7p', '📅', 'Microplan completo', 'Terminaste los 7 días de un microplan de 7 minutos.', 2, c => m7Ctx(c.H).plans >= 1, null, 1],
  ['m7n21', '🔁', '21 veces 7 minutos', 'Completaste 21 sesiones de 7 minutos.', 2, c => m7Ctx(c.H).n >= 21, c => [m7Ctx(c.H).n, 21], 1],
  ['m7row', '🔥', '7 días seguidos', 'Hiciste los 7 minutos 7 días seguidos.', 3, c => m7Ctx(c.H).row >= 7, c => [m7Ctx(c.H).row, 7], 1],
  ['m7all', '🧩', 'Los cuatro microplanes', 'Terminaste los cuatro microplanes de 7 minutos.', 3, c => m7Ctx(c.H).kinds >= 4, c => [m7Ctx(c.H).kinds, 4], 1],
);
