/* ---------- Inicio ----------
   Pantalla de entrada una vez que ya empezaste a entrenar (hay historial, un plan o un reto en curso):
   1) la frase del día (frases.js, una para cada día del año)
   2) lo que toca hoy (o «Hoy es descanso»), con lo ya hecho hoy
   3) un gráfico de líneas chico con el progreso de cada reto y de los entrenamientos (últimas 8 semanas)
   4) lo que hicieron los amigos de tus grupos: tarjetas con foto (si tienen), nombre y lo último que hicieron */

// ¿ya empezó a entrenar? (si no, la app arranca en Coach como siempre)
function homeOn() {
  if (!PROFILE) return false;
  if ((PS.get('history', []) || []).some(x => x.w && x.w.kind !== 'timer')) return true;
  if (typeof getPlan === 'function' && getPlan()) return true;
  const R = typeof getRetos === 'function' ? getRetos() : {};
  return Object.values(R || {}).some(s => s && s.stage != null);
}
// pestaña «Inicio»: solo aparece cuando ya empezaste
function homeTab() {
  const b = document.querySelector('#tabs [data-tab="home"]'); if (!b) return;
  b.classList.toggle('hidden', !homeOn());
}

/* frase del día: día del año (1 de enero = 0; 29 de febrero tiene la suya) */
function dayOfYear(t) {
  const d = new Date(t), y = d.getFullYear(), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  let n = Math.round((dayStart(t) - new Date(y, 0, 1).getTime()) / 864e5);
  if (!leap && n >= 59) n++;   // en años no bisiestos se saltea la frase del 29 de febrero
  return n;
}
function fraseHoy(t = Date.now()) {
  const L = (typeof FRASES !== 'undefined' && (FRASES[LANG] || FRASES.es)) || [];
  return L.length ? L[dayOfYear(t) % L.length] : '';
}

/* gráfico: una línea por reto (repeticiones de la mejor sesión de cada semana) y una por los entrenamientos (minutos por semana) */
const HOME_WEEKS = 8;
function homeSeries() {
  const H = PS.get('history', []) || [], wk0 = weekKey(Date.now()), weeks = [];
  for (let i = HOME_WEEKS - 1; i >= 0; i--) { const d = new Date(wk0); d.setDate(d.getDate() - 7 * i); weeks.push(d.getTime()); }
  const idx = t => weeks.indexOf(weekKey(t)), S = {};
  H.forEach(x => {
    const w = x.w || {}, i = idx(x.at); if (i < 0 || w.kind === 'timer') return;
    if (w.kind === 'reto' && w.reto && RETOS[w.reto]) {
      const k = 'r:' + w.reto + (w.pre ? ':' + w.pre : ''), tot = Array.isArray(w.sets) ? w.sets.reduce((a, b) => a + (+b || 0), 0) : 0;
      const s = S[k] = S[k] || { n: w.title || RETOS[w.reto].n, u: 'reps', v: Array(HOME_WEEKS).fill(null) };
      if (tot > 0) s.v[i] = Math.max(s.v[i] || 0, tot);
    } else {
      const s = S.w = S.w || { n: 'Entrenamientos', u: 'min', v: Array(HOME_WEEKS).fill(null) };
      s.v[i] = (s.v[i] || 0) + Math.round((x.secs || 0) / 60);
    }
  });
  return { weeks, list: Object.entries(S).map(([k, s]) => ({ k, ...s })).filter(s => s.v.some(v => v != null)).sort((a, b) => (a.k === 'w' ? -1 : b.k === 'w' ? 1 : 0)) };
}
function homeChartHTML() {
  const { weeks, list } = homeSeries();
  if (!list.length) return '';
  const W = 320, Hh = 120, px = 10, py = 12, x = i => px + (W - 2 * px) * i / (HOME_WEEKS - 1);
  const lines = list.slice(0, 6).map((s, si) => {
    const mx = Math.max(...s.v.filter(v => v != null)), mn = 0, y = v => Hh - py - (Hh - 2 * py) * ((v - mn) / ((mx - mn) || 1));
    const pts = s.v.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean);
    const col = `var(--av${si % 7})`;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return { s, col, svg: `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` + pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${col}"/>`).join('') };
  });
  const fmtW = t => { const d = new Date(t); return d.getDate() + '/' + (d.getMonth() + 1); };
  const legend = lines.map(({ s, col }) => {
    const vals = s.v.filter(v => v != null), last = vals[vals.length - 1], first = vals[0];
    const tr = vals.length > 1 && first > 0 ? Math.round((last - first) / first * 100) : null;
    return `<span class="hm-lg"><i style="background:${col}"></i><span class="hm-lg-n"${s.k === 'w' ? '' : ' data-noi18n'}>${esc(s.k === 'w' ? s.n : t(s.n))}</span><b>${last} ${s.u}</b>${tr != null && tr !== 0 ? `<small class="${tr > 0 ? 'up' : 'dn'}">${tr > 0 ? '▲' : '▼'} ${Math.abs(tr)}%</small>` : ''}</span>`;
  }).join('');
  return `<div class="chart hm-ch"><div class="ch-top"><div><b>Tu progreso</b><small>Últimas ${HOME_WEEKS} semanas · cada línea, en su escala</small></div></div>
    <svg viewBox="0 0 ${W} ${Hh}" class="hm-svg" role="img" aria-label="Progreso">
      ${[0.25, 0.5, 0.75].map(f => `<line x1="${px}" x2="${W - px}" y1="${(py + (Hh - 2 * py) * f).toFixed(1)}" y2="${(py + (Hh - 2 * py) * f).toFixed(1)}" class="hm-grid"/>`).join('')}
      ${lines.map(l => l.svg).join('')}
    </svg>
    <div class="hm-ax"><span>${fmtW(weeks[0])}</span><span>${t('Esta semana')}</span></div>
    <div class="hm-legend">${legend}</div></div>`;
}

/* hoy: lo programado (agenda del calendario) y lo ya hecho */
function homeTodayHTML() {
  const ag = typeof buildAgenda === 'function' ? buildAgenda() : {}, k = dkey(Date.now()), its = ag[k] || [];
  const row = x => { try { return agendaRow(x, null); } catch (e) { return ''; } };   // una sesión rara no rompe la pantalla
  const todo = its.filter(x => x.type !== 'done'), done = its.filter(x => x.type === 'done' && x.x && x.x.w && x.x.w.kind !== 'timer');
  let body = '';
  if (todo.length) body = `<div class="block">${todo.map(row).join('')}</div>`;
  else if (done.length) body = `<div class="hm-rest ok"><b>¡Listo por hoy!</b><small>Ya cumpliste con lo de hoy. A descansar.</small></div>`;
  else body = `<div class="hm-rest"><b>Hoy es descanso</b><small>No tienes nada programado. Descansar también es parte del plan.</small></div>`;
  if (done.length) body += `<h3 class="hm-sub">Hecho hoy</h3><div class="block">${done.map(row).join('')}</div>`;
  return `<h2>Hoy</h2>${body}`;
}

/* amigos: lo que hizo cada uno (de todos tus grupos, sin repetir y sin ti) */
const relDay = at => { const d = Math.round((dayStart(Date.now()) - dayStart(at)) / 864e5); return d <= 0 ? t('hoy') : d === 1 ? t('ayer') : t('hace {0} días', d); };
function frCardHTML(x) {
  const e = x.x || {}, wk = weekKey(Date.now());
  const av = e.ph ? `<span class="av ph"><img src="${esc(e.ph)}" alt=""></span>` : `<span class="av" style="background:var(--av${(x.n || '?').charCodeAt(0) % 7});color:var(--avt${(x.n || '?').charCodeAt(0) % 7})" data-noi18n>${esc((x.n || '?')[0].toUpperCase())}</span>`;
  const acts = (e.act || []).slice(0, 2).map(a => `<span class="hm-act"><b data-noi18n>${esc(t(a.t || ''))}</b>${a.r ? ` · ${t('{0} reps', a.r)}` : a.s ? ` · ${Math.max(1, Math.round(a.s / 60))} min` : ''} · <small>${relDay(a.at)}</small></span>`).join('');
  const week = x.wk === wk && (x.s || x.m) ? `<small class="hm-wk">${t(x.s === 1 ? '{0} sesión' : '{0} sesiones', x.s)} · ${x.m} min ${t('esta semana')}</small>` : `<small class="hm-wk">${t('Nada esta semana todavía')}</small>`;
  // versiones viejas de la app no mandan «act»: se muestra el reto en curso
  const rt = !acts && (e.rt || [])[0] && RETOS[(e.rt || [])[0].k] ? `<span class="hm-act"><b data-noi18n>${esc(t(e.rt[0].n || RETOS[e.rt[0].k].n))}</b>${e.rt[0].st ? ' · ' + t('día {0}/{1}', e.rt[0].d, e.rt[0].D) : ''}</span>` : '';
  return `<div class="hm-fr">${av}<span class="hm-fr-t"><span class="nm" data-noi18n>${esc(x.n || '—')}</span>${acts || rt}${week}</span></div>`;
}
const frLastAt = x => Math.max(x.at || 0, ...((x.x && x.x.act) || []).map(a => a.at || 0));
async function homeFriends() {
  const el = $('#hm-fr'); if (!el) return;
  const G = PS.get('groups', []) || [];
  const head = `<div class="hm-frh"><h2>Tus amigos</h2><button class="btn ghost small" id="hm-groups">Grupos</button></div>`;
  const bind = () => { const b = $('#hm-groups'); if (b) b.onclick = () => openGroups(); const c = $('#hm-fr-new'); if (c) c.onclick = () => openGroups(); };
  if (!G.length) { el.innerHTML = `<h2>Tus amigos</h2><button class="hm-fr hm-fr-new" id="hm-fr-new"><span class="av">+</span><span class="hm-fr-t"><span class="nm">Entrena con amigos</span><small class="hm-wk">Crea un grupo o únete con un código y mira qué hace cada uno</small></span></button>`; bind(); return; }
  const paint = L => { el.innerHTML = head + (L.length ? `<div class="hm-frs">${L.map(frCardHTML).join('')}</div>` : '<p class="note">Todavía nadie más en tus grupos. Invita a alguien con el código.</p>'); bind(); };
  const cached = PS.get('homeFr', null); if (cached && cached.L) paint(cached.L);
  else { el.innerHTML = head + '<p class="note">Cargando…</p>'; bind(); }
  if (!navigator.onLine || !window.FBA || !FBA.membersList) { if (!cached) el.innerHTML = ''; return; }
  try {
    const u = await frUser(); if (!u) return;
    const me = memberId(u), by = {};
    for (const g of G) {
      try { (await FBA.membersList(g.c)).forEach(x => { if (x.id === me || x.id.startsWith(u.uid + '_')) return; if (!by[x.id] || frLastAt(x) > frLastAt(by[x.id])) by[x.id] = x; }); } catch (e) {}
    }
    const L = Object.values(by).sort((a, b) => frLastAt(b) - frLastAt(a)).slice(0, 30);
    PS.set('homeFr', { at: Date.now(), L });
    if (currentView === 'home') paint(L);
  } catch (e) {}
}

function renderHome() {
  const el = $('#v-home'); if (!el || !PROFILE) return;
  const f = fraseHoy();
  el.innerHTML = `<p class="hero vh">Inicio</p>
    <div class="hm-quote"><span class="hm-q-k">${t('Frase del día')}</span><p data-noi18n>${esc(f)}</p></div>
    <div id="hm-goal"></div>
    <div id="hm-today">${homeTodayHTML()}</div>
    <div id="hm-chart">${homeChartHTML()}</div>
    <div id="hm-fr"></div>`;
  el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const o = JSON.parse(b.dataset.open); o.t = Date.now(); openAgendaItem(o); });
  if (typeof renderGoal === 'function') renderGoal();   // la meta de la semana (antes arriba de Coach y de Historial)
  homeFriends();
  // publica lo tuyo para los amigos como mucho cada 10 minutos
  if (typeof frPublish === 'function' && Date.now() - (LS.get('hmPub', 0) || 0) > 6e5) { LS.set('hmPub', Date.now()); frPublish().catch(() => {}); }
}

onAppReady(() => {
  homeTab();
  // al abrir la app, el perfil se carga antes que este archivo y show('home') todavía pasaba a Coach:
  // ahora que ya está todo, si empezaste a entrenar se abre Inicio (salvo que se haya retomado un entrenamiento)
  const busy = (typeof P !== 'undefined' && P.running) || (typeof RP !== 'undefined' && RP && RP.key) || location.search || location.hash;
  if (!busy && currentView === 'coach' && homeOn()) show('home');
  else if (currentView === 'home' && homeOn()) renderHome();
});
