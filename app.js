'use strict';
/* =========================================================
   INHIIT — coach, planes, perfiles y reproductor
   ========================================================= */

/* ---------- Utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return m + ':' + String(x).padStart(2, '0'); };
const mins = s => Math.max(1, Math.round(s / 60)) + ' min';
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), Math.max(3000, 1500 + t.length * 45)); }
// decimales con el separador del idioma (5,2 en español)
const d1 = v => (+v).toLocaleString(LOC, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateStr = t => new Date(t).toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' });

/* ---------- Registro de diagnóstico ----------
   Anota lo que pasa con el audio, la pantalla encendida, los giros y los guardados (lo que no se puede ver
   desde afuera en el iPhone). Se ve y se comparte en Perfil → Ajustes → Diagnóstico. Últimas 600 líneas. */
// versión de la app: tiene que coincidir con VERSION de sw.js (la prueba tver.mjs lo controla)
const APP_V = 207;
const DIAG_KEY = 'inhiit.diag', DIAG_MAX = 600;
let DIAG_BUF = null, DIAG_T = null;
function diag(ev, data) {
  try {
    if (!DIAG_BUF) { try { DIAG_BUF = JSON.parse(localStorage.getItem(DIAG_KEY) || '[]'); } catch (e) { DIAG_BUF = []; } }
    let d = ''; if (data !== undefined) { try { d = typeof data === 'string' ? data : JSON.stringify(data); } catch (e) { d = String(data); } }
    DIAG_BUF.push([Date.now(), ev, d.slice(0, 300)]);
    if (DIAG_BUF.length > DIAG_MAX) DIAG_BUF.splice(0, DIAG_BUF.length - DIAG_MAX);
    clearTimeout(DIAG_T); DIAG_T = setTimeout(diagFlush, 1500);
  } catch (e) {}
}
function diagText() {
  diagFlush();
  const sw = (navigator.serviceWorker && navigator.serviceWorker.controller) ? 'sw' : 'sin sw';
  const head = `INHIIT · registro de diagnóstico · ${new Date().toLocaleString()} · ${sw} · ${screen.width}×${screen.height} @${devicePixelRatio}`;
  return head + '\n' + (DIAG_BUF || []).map(([at, ev, d]) => { const t0 = new Date(at); return `${t0.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })} ${t0.toLocaleTimeString(undefined, { hour12: false })}.${String(at % 1000).padStart(3, '0')} ${ev}${d ? ' ' + d : ''}`; }).join('\n');
}
async function diagShare() {
  const text = diagText();
  try { if (navigator.share) { await navigator.share({ title: 'Registro de INHIIT', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Registro copiado: pégalo en un mensaje'); return; } catch (e) {}
  sheet(`<h3>Registro de diagnóstico</h3><p class="sub">Selecciona todo y cópialo.</p><textarea class="paste" readonly>${esc(text)}</textarea>`);
}
function diagFlush() { try { if (DIAG_BUF) localStorage.setItem(DIAG_KEY, JSON.stringify(DIAG_BUF)); } catch (e) {} }
addEventListener('pagehide', diagFlush);
addEventListener('error', e => diag('error', (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno));
addEventListener('unhandledrejection', e => diag('promesa', String(e.reason && (e.reason.message || e.reason)).slice(0, 200)));

// lo que scrollea es #app (la página en sí queda quieta; ver «la página no scrollea» en index.html)
function pageScroller() { return document.getElementById('app') || document.scrollingElement; }

/* --- ganchos: los otros archivos se suman a lo que hace una función («después de…») sin reemplazarla ---
   after('show', (args, resultado) => …). Si un gancho falla, los demás siguen y queda en Diagnóstico. */
const AFTER = {};
function after(name, fn) { (AFTER[name] = AFTER[name] || []).push(fn); }
function hookUp(names) {
  names.forEach(n => {
    const f = window[n]; if (typeof f !== 'function' || f.__hooked) return;
    const w = function (...a) {
      const r = f.apply(this, a);
      (AFTER[n] || []).forEach(h => { try { h(a, r); } catch (e) { console.error(e); diag('gancho:error', n + ' ' + (e && e.message)); } });
      return r;
    };
    w.__hooked = true; window[n] = w;
  });
}
// finish/rFinish/importBackup se envuelven al final (por fuera de los ajustes propios de mancuernas y abdominales);
// se escucha «app-ready» directo (sin esperar) para que quede antes de cualquier arranque diferido
const HOOK_LATE = ['finish', 'rFinish', 'importBackup'];
addEventListener('app-ready', () => hookUp(HOOK_LATE), { once: true });
addEventListener('load', () => hookUp(HOOK_LATE), { once: true });

/* ---------- Almacenamiento (por perfil) ----------
   Lo chico va en localStorage (unos 5 MB en total). Lo grande (historial y fotos de respaldo) va en la base local
   (IndexedDB, mucho más lugar): se lee completo al arrancar (BIGMEM, ver el cargador en index.html) y se usa en
   memoria igual que antes; cada cambio se escribe enseguida en la base. Si la base no está, todo va a localStorage. */
const NS = 'intervalo.';
const BIG_RE = /^intervalo\.p\.[^.]+\.(history|photos)$/;
const KV = {
  on: !!(window.BIG_OK && window.KVDB), mem: window.BIGMEM || {}, warned: false, pend: 0, waits: [],
  put(key, str) {
    try {
      const tx = KVDB.transaction('kv', 'readwrite'); tx.objectStore('kv').put(str, key);
      KV.pend++;
      const end = () => { KV.pend--; if (!KV.pend) { const w = KV.waits; KV.waits = []; w.forEach(f => f()); } };
      tx.addEventListener('complete', end);
      tx.addEventListener('error', () => { diag('guardar:error', key + ' ' + (tx.error && tx.error.name)); KV.fail(); });
      tx.addEventListener('abort', () => { diag('guardar:cortado', key); end(); });
      return tx;
    } catch (e) { diag('guardar:error', key + ' ' + e.name); KV.fail(); return null; }
  },
  del(key) { try { KVDB.transaction('kv', 'readwrite').objectStore('kv').delete(key); } catch (e) {} },
  // espera a que terminen las escrituras en curso (pruebas y antes de cerrar)
  flush() { return KV.pend ? new Promise(r => KV.waits.push(r)) : Promise.resolve(); },
  fail() { if (!KV.warned) { KV.warned = true; try { toast('No se pudo guardar: el teléfono no tiene lugar libre'); } catch (e) {} } }
};
const LS = {
  get(k, d) {
    const key = NS + k;
    if (KV.on && BIG_RE.test(key)) { const v = KV.mem[key]; if (v == null) return d; try { return JSON.parse(v); } catch (e) { return d; } }
    try { const v = localStorage.getItem(key); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
  },
  set(k, v) {
    const key = NS + k;
    if (KV.on && BIG_RE.test(key)) {
      const s = JSON.stringify(v); KV.mem[key] = s;
      // seguro: las últimas sesiones también en localStorage hasta que la base confirme (si la app se cierra justo
      // al terminar un entrenamiento, la escritura grande podría cortarse)
      const jr = /\.history$/.test(key) && Array.isArray(v) ? key + '.nuevas' : null, seq = (KV.seq = (KV.seq || 0) + 1);
      if (jr) { try { localStorage.setItem(jr, JSON.stringify(v.slice(0, 8))); } catch (e) {} }
      const tx = KV.put(key, s);
      if (tx && jr) tx.addEventListener('complete', () => { if (KV.seq === seq) { try { localStorage.removeItem(jr); } catch (e) {} } });
      return !!tx;
    }
    try { localStorage.setItem(key, JSON.stringify(v)); return true; }
    catch (e) { diag('guardar:lleno', k + ' ' + e.name); toast('No se pudo guardar: el teléfono no tiene lugar libre'); return false; }
  },
  del(k) {
    const key = NS + k;
    if (KV.on && BIG_RE.test(key)) { delete KV.mem[key]; KV.del(key); }
    try { localStorage.removeItem(key); } catch (e) {}
  },
  keys() {
    let a = []; try { a = Object.keys(localStorage).filter(k => k.startsWith(NS)); } catch (e) {}
    if (KV.on) a = a.concat(Object.keys(KV.mem).filter(k => BIG_RE.test(k)));
    return [...new Set(a)].map(k => k.slice(NS.length));
  }
};
// pasar lo grande que había en localStorage a la base (una sola vez; si ya estaba en los dos lados se combinan las sesiones)
(function kvMigrate() {
  if (!KV.on) { diag('base', 'sin base local: se usa localStorage'); return; }
  let keys = []; try { keys = Object.keys(localStorage).filter(k => BIG_RE.test(k)); } catch (e) {}
  // sesiones que quedaron en el seguro porque la app se cerró antes de que la base confirmara
  let jrs = []; try { jrs = Object.keys(localStorage).filter(k => /^intervalo\.p\.[^.]+\.history\.nuevas$/.test(k)); } catch (e) {}
  jrs.forEach(jk => {
    const key = jk.replace(/\.nuevas$/, '');
    try {
      const add = JSON.parse(localStorage.getItem(jk) || '[]'), cur = KV.mem[key] ? JSON.parse(KV.mem[key]) : [], have = new Set(cur.map(x => x.at));
      const miss = add.filter(x => x && !have.has(x.at));
      if (miss.length) { const out = JSON.stringify(miss.concat(cur).sort((a, b) => (b.at || 0) - (a.at || 0))); KV.mem[key] = out; const tx = KV.put(key, out); if (tx) tx.addEventListener('complete', () => { try { localStorage.removeItem(jk); } catch (e) {} }); diag('base', 'recuperadas ' + miss.length + ' sesiones del seguro'); }
      else localStorage.removeItem(jk);
    } catch (e) {}
  });
  keys.forEach(key => {
    let s = null; try { s = localStorage.getItem(key); } catch (e) {} if (s == null) return;
    let out = s;
    if (KV.mem[key] != null) {
      try {
        const a = JSON.parse(KV.mem[key]), b = JSON.parse(s), seen = new Set();
        out = JSON.stringify(a.concat(b).filter(x => { const id = x && (x.id || x.at); if (seen.has(id)) return false; seen.add(id); return true; }).sort((x, y) => (y.at || 0) - (x.at || 0)));
      } catch (e) { out = KV.mem[key]; }
    }
    KV.mem[key] = out;
    const tx = KV.put(key, out);
    if (tx) tx.oncomplete = () => { try { localStorage.removeItem(key); } catch (e) {} diag('base', 'pasado a la base: ' + key.split('.').pop()); };
  });
})();
try { caches.keys().then(k => diag('version', k.filter(x => /^intervalo-v/.test(x)).join(' '))); } catch (e) {}
diag('inicio', { app: matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'instalada' : 'navegador', base: KV.on, ua: navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 140) });
// que el sistema no borre los datos de la app si se queda sin lugar
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(ok => diag('persistente', ok)); } catch (e) {}
/* Historial: hasta 2000 sesiones por perfil (todos los tipos juntos). Si el teléfono se queda sin lugar,
   las sesiones más viejas pierden primero el detalle (tiempos serie por serie y la gráfica de pulso),
   pero conservan fecha, tipo, duración, pulso medio y calorías. */
const HIST_MAX = 2000;
function saveHistory(h) {
  h = h.slice(0, HIST_MAX);
  if (KV.on) return LS.set(`p.${PROFILE.id}.history`, h);   // en la base entra todo
  const key = NS + `p.${PROFILE.id}.history`;
  const put = v => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
  if (put(h)) return true;
  for (const keep of [1000, 600, 400, 200]) {
    h = h.map((x, i) => { if (i < keep || (!x.log && !(x.hr && x.hr.pts))) return x; const y = { ...x }; delete y.log; if (y.hr && y.hr.pts) { y.hr = { ...y.hr }; delete y.hr.pts; } return y; });
    if (put(h)) return true;
  }
  return LS.set(`p.${PROFILE.id}.history`, h.slice(0, 400));
}
const PROFILE_KEYS = ['settings', 'favs', 'history', 'plan', 'plansDone', 'session', 'smart', 'awards', 'retos', 'dumb', 'abs', 'absAi', 'body', 'routines', 'groups', 'timers', 'tsession', 'photos'];
let PROFILE = null;
const PS = {
  get: (k, d) => LS.get(`p.${PROFILE.id}.${k}`, d),
  set: (k, v) => LS.set(`p.${PROFILE.id}.${k}`, v),
  del: k => LS.del(`p.${PROFILE.id}.${k}`)
};
const COLORS = ['#ff5a36', '#35d0bf', '#ffc23d', '#9d8cff', '#7bd88f', '#ff7eb6', '#5fb3ff'];
// el color de cada perfil es un tono de la paleta del tema activo (cambia con el tema)
const avStyle = p => { const i = Math.max(0, COLORS.indexOf(p.color)); return `background:var(--av${i});color:var(--avt${i})`; };
// avatar: la foto del perfil (si tiene) o la inicial. own = el botón de la cabecera, que va siempre con el acento del tema
const avHTML = (p, cls = '', own = false) => p.photo
  ? `<span class="av ph ${cls}"><img src="${p.photo}" alt=""></span>`
  : `<span class="av ${cls}"${own ? '' : ` style="${avStyle(p)}"`}>${esc(p.name[0].toUpperCase())}</span>`;
const profiles = () => LS.get('profiles', []);
const saveProfiles = p => LS.set('profiles', p);
// Pedir al navegador que no borre los datos por falta de espacio
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

const DEFAULTS = { animModel: 'female', theme: 'auto', dur: 1200, parts: ['all'], level: 2, noJump: false, warmup: true, cooldown: true, vary: false, custom: false,
  cw: 40, cr: 20, cn: 5, cR: 3, crr: 60, voice: true, sound: 'voz', planWarm: false, planCool: false, autoNext: true, prepSec: 10, sideGap: 4 };
let S = { ...DEFAULTS };
const save = () => PS.set('settings', S);

/* ---------- Catálogo ---------- */
const UNI = new Set(UNILATERAL);
const PARTS = { all: 'Cuerpo completo', c: 'Core', a: 'Brazos', u: 'Tren superior', g: 'Glúteos', l: 'Piernas' };
const LEVELS = ['Principiante', 'Intermedio', 'Avanzado'];
const PLAN_LEVELS = ['Inicial', 'Básico', 'Intermedio', 'Avanzado'];
const VARIANTS = { f: 'Mujer', m: 'Hombre', x: 'Mixta' };
const REP_SEC = 2.5; // estimación por repetición
const _exCache = new Map();
function ex(id) {
  if (ID_ALIAS[id]) id = ID_ALIAS[id]; // códigos antiguos guardados en historial o favoritos
  if (_exCache.has(id)) return _exCache.get(id);
  let e;
  if (CATALOG[id]) e = { ...CATALOG[id], id, s: UNI.has(id) };
  else {
    const m = id.match(/^(.*)_(l|r)$/);
    if (m && CATALOG[m[1]]) e = { ...CATALOG[m[1]], id, n: CATALOG[m[1]].n + (m[2] === 'l' ? ' · izquierda' : ' · derecha'), side: m[2] };
    else e = { id, n: id, p: '', lv: 1, j: 0, t: 'x', d: '' };
  }
  _exCache.set(id, e); return e;
}
const COACH_POOL = Object.keys(CATALOG).filter(k => CATALOG[k].t === 'x').map(ex);
const WARM = Object.keys(CATALOG).filter(k => CATALOG[k].t === 'w');
const COOL = Object.keys(CATALOG).filter(k => CATALOG[k].t === 's');

/* Plantillas de tiempo del coach */
const SKELETONS = [
  [45,5,4,2,30,420],[55,15,3,2,30,420],
  [40,20,5,2,40,600],[45,15,5,2,30,600],[50,10,5,2,20,600],
  [40,25,7,2,40,900],[40,20,5,3,30,900],
  [45,25,4,4,60,1200],[40,20,6,3,90,1200],[50,25,5,3,75,1200],
  [50,20,5,4,60,1500],[40,10,5,5,75,1500],
  [45,15,7,4,60,1800],
  [40,35,5,5,100,2100],[60,40,7,3,60,2100],
  [45,30,6,5,75,2400],[60,30,5,5,75,2400],
  [50,40,6,5,50,2700],[50,25,7,5,50,2700],
].map(([w, r, n, R, rr, dur]) => ({ w, r, n, R, rr, dur }));
const DURS = [...new Set(SKELETONS.map(s => s.dur))];

/* ---------- Planes: decodificación ---------- */
const FAM = Object.fromEntries(PLAN_FAMILIES.map(f => [f.key, f]));
function decodeDay(str) {
  const c = str.indexOf(':');
  const o = +str.slice(0, c), rounds = [];
  str.slice(c + 1).split('|').forEach(part => {
    let n = 1, r = part; const m = part.match(/^(\d+)\*(.*)$/);
    if (m) { n = +m[1]; r = m[2]; }
    const items = r.split(',').map(it => { const mm = it.match(/^(\d+)([xt])(\d+)$/); return { id: PLAN_IDS[+mm[1]], reps: mm[2] === 'x' ? +mm[3] : 0, secs: mm[2] === 't' ? +mm[3] : 0 }; });
    for (let i = 0; i < n; i++) rounds.push(items);
  });
  return { o, rounds };
}
function planWeek(file, level, week) {
  const w = PLANS[file].find(x => x[0] === level && x[1] === week);
  return w ? w[2].split(';').map(decodeDay) : [];
}
function dayRange(file) {
  const days = planWeek(file, 0, 1);
  return { min: Math.max(1, days.filter(d => d.o === 0).length), max: days.length };
}
// Días activos según días/semana: se quitan primero los de menor orden de eliminación (1, 2, 3…)
function keptDays(days, count) {
  const idx = days.map((d, i) => i);
  let remove = Math.max(0, days.length - count);
  const order = idx.filter(i => days[i].o > 0).sort((a, b) => days[a].o - days[b].o);
  const drop = new Set(order.slice(0, remove));
  return idx.filter(i => !drop.has(i));
}
function dayEstimate(day) {
  let s = 0, n = 0;
  day.rounds.forEach(r => r.forEach(it => { if (it.id === 'pause') s += it.secs; else { n++; s += it.reps ? it.reps * REP_SEC : it.secs; } }));
  return { secs: s, n };
}
function variantFile(fam, v) { return fam.v[v] || fam.v.x || fam.v.f || fam.v.m; }

/* =========================================================
   Perfiles
   ========================================================= */
function legacyData() {
  // datos de la versión anterior (sin perfiles)
  const d = {};
  ['settings', 'favs', 'history'].forEach(k => { const v = LS.get(k, null); if (v != null) d[k] = v; });
  return Object.keys(d).length ? d : null;
}
function createProfile(name, variant, data) {
  const p = { id: uid(), name: name.trim().slice(0, 24) || 'Perfil', variant, color: COLORS[profiles().length % COLORS.length], created: Date.now() };
  const list = profiles(); list.push(p); saveProfiles(list);
  if (data) Object.entries(data).forEach(([k, v]) => { if (PROFILE_KEYS.includes(k)) LS.set(`p.${p.id}.${k}`, v); });
  return p;
}
function switchProfile(id) {
  setTimeout(() => { try { if (typeof phSync === 'function') phSync(); } catch (e) {} }, 1500);
  const p = profiles().find(x => x.id === id); if (!p) return;
  PROFILE = p; LS.set('active', id);
  S = { ...DEFAULTS, ...PS.get('settings', {}) };
  if (!PS.get('settings', {}).sound && S.voice === false) S.sound = 'pitidos';
  W = null; viewWeek = null;
  applyTheme();
  if (typeof Anim !== 'undefined' && Anim.setClassic) Anim.setClassic(!!S.animClassic);
  if (typeof Anim !== 'undefined' && Anim.setModel) Anim.setModel(S.animModel);
  renderWho(); renderSetup(); renderResume();
  if (typeof checkAwards === 'function') checkAwards(false);
  show(currentView === 'preview' ? 'coach' : currentView);
}
function deleteProfile(id) {
  LS.keys().filter(k => k.startsWith(`p.${id}.`)).forEach(k => LS.del(k));
  saveProfiles(profiles().filter(p => p.id !== id));
}
function renderWho() {
  $('#who').innerHTML = `${avHTML(PROFILE, '', true)}<span>${esc(PROFILE.name)}</span>`;
  $('#who').setAttribute('aria-label', t('Perfil: {0}. Cambiar de perfil', PROFILE.name));
}
function variantSeg(id, cur, opts = ['f', 'm']) {
  return `<div class="seg" id="${id}">${opts.map(v => `<button data-v="${v}" aria-pressed="${cur === v}">${VARIANTS[v]}</button>`).join('')}</div>`;
}
function bindSeg(id, attr, cb) {
  const el = document.getElementById(id); if (!el) return;
  el.onclick = e => { const b = e.target.closest(`[data-${attr}]`); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset[attr]); };
}

function showOnboarding() {
  $('#who').setAttribute('aria-label', t('Cambiar de perfil'));
  const legacy = legacyData();
  let v = 'f';
  $('#ob-form').innerHTML = `
    <h2>Nombre</h2>
    <div class="field"><input id="ob-name" maxlength="24" placeholder="Tu nombre" autocomplete="off"></div>
    <h2>Versión de los planes</h2>
    ${variantSeg('ob-var', v)}
    <p class="note">Cambia algunos ejercicios de los planes, las repeticiones de abdominales, el peso sugerido de las mancuernas y el cálculo de calorías con pulsómetro. Puedes cambiarla luego en tu perfil.</p>
    ${legacy ? '<p class="note">Se pasarán a este perfil los entrenamientos que ya tenías guardados.</p>' : ''}
    <div style="height:24px"></div>
    <button class="btn" id="ob-go">Crear perfil</button>
    <div class="gap"></div>
    <button class="btn ghost" id="ob-login">Ya tengo cuenta<small>Recupera lo que guardaste en la nube</small></button>
    <div class="gap"></div>
    <button class="btn ghost" id="ob-restore">Restaurar desde un archivo<small>Desde iCloud Drive, Google Drive o Archivos</small></button>`;
  bindSeg('ob-var', 'v', x => v = x);
  $('#onboard').classList.remove('hidden');
  $('#ob-restore').onclick = () => $('#import-file').click();
  $('#ob-login').onclick = () => openCloudLogin();
  $('#ob-go').onclick = () => {
    const name = $('#ob-name').value.trim();
    if (!name) { $('#ob-name').focus(); toast('Escribe un nombre'); return; }
    const p = createProfile(name, v, legacy);
    if (legacy) ['settings', 'favs', 'history'].forEach(k => LS.del(k));
    $('#onboard').classList.add('hidden');
    switchProfile(p.id);
  };
}

/* ---------- Tema de colores ---------- */
// «Automático» sigue la apariencia del iPhone: Oscuro de noche / con modo oscuro, Naranja (claro) con modo claro
const THEMES = { auto: { n: 'Automático (según el sistema)', meta: '#0e0f12', sw: ['#0e0f12', '#ff5a36', '#d5d8dd', '#ff9500'] }, oscuro: { n: 'INHIIT (oscuro)', meta: '#0e0f12', sw: ['#0e0f12', '#17191e', '#ff5a36', '#35d0bf'] },
  naranja: { n: 'Naranja clásico', meta: '#2b2c31', sw: ['#2b2c31', '#d5d8dd', '#ff9500', '#eceef1'] },
  lima: { n: 'Verde lima', meta: '#0a0c0b', sw: ['#0a0c0b', '#1c201d', '#c6f135', '#5fd4c4'] },
  sol: { n: 'Alto contraste (Sol)', meta: '#000000', sw: ['#000000', '#171717', '#ffd60a', '#4de1ff'] },
  arena: { n: 'Arena', meta: '#3b302a', sw: ['#3b302a', '#efe8dc', '#c8553d', '#5f8a66'] } };
const SYS_LIGHT = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : { matches: false };
function applyTheme() {
  const pick = THEMES[S.theme] ? S.theme : 'auto';
  const t = pick === 'auto' ? (SYS_LIGHT.matches ? 'naranja' : 'oscuro') : pick;
  document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', THEMES[t].meta);
  try { localStorage.setItem('intervalo.theme', pick); } catch (e) {}
}
try { SYS_LIGHT.addEventListener('change', () => { if (!THEMES[S.theme] || S.theme === 'auto') applyTheme(); }); } catch (e) {}

/* ---------- Logo de la cabecera con el color del tema ----------
   Se carga el SVG dentro de la página (no como imagen) para que sus colores sigan el acento del tema (CSS .logo-svg). */
(async function () {
  try {
    const img = document.querySelector('header.top img.logo'); if (!img) return;
    const txt = await (await fetch(img.getAttribute('src'))).text();
    const svg = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
    if (!svg || svg.nodeName !== 'svg') return;
    svg.querySelectorAll('style').forEach(x => x.remove());
    svg.setAttribute('class', 'logo logo-svg'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'INHIIT');
    img.replaceWith(document.importNode(svg, true));
  } catch (e) {}
})();

/* ---------- Teclado del iPhone ----------
   Safari no achica la pantalla al abrir el teclado: lo tapa (y a veces corre la página). Las hojas con campos
   se abren desde arriba; cuando aparece el teclado se les suma abajo un espacio del alto del teclado (--kb) y el
   campo que se está escribiendo se centra en la parte visible, moviendo solo el contenido de la hoja. */
(function () {
  const vv = window.visualViewport; if (!vv) return;
  const root = document.documentElement; let raf = 0;
  const kbOpen = () => innerHeight - vv.height > 120;
  const center = () => {
    const a = document.activeElement;
    if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || !kbOpen()) return;
    const sh = a.closest('.sheet'); if (!sh) return;
    const r = a.getBoundingClientRect(), want = vv.offsetTop + vv.height * 0.42, d = (r.top + r.height / 2) - want;
    if (Math.abs(d) > 16) sh.scrollTop = Math.max(0, sh.scrollTop + d);
  };
  const fit = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      root.style.setProperty('--vv-h', Math.round(vv.height) + 'px');
      root.style.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height)) + 'px');
      requestAnimationFrame(center);
    });
  };
  vv.addEventListener('resize', fit);
  /* iPhone: al pasar a horizontal y volver, la barra de pestañas (fija abajo) a veces queda a mitad de pantalla y se
     mueve con el scroll: Safari conserva el zoom o el alto del modo horizontal. Tras girar se quita el zoom
     (un instante con maximum-scale=1) y se fuerza a recolocar la barra. */
  const vpMeta = document.querySelector('meta[name=viewport]'), vpBase = vpMeta ? vpMeta.content : '';
  const relayout = () => {
    try { const r = document.querySelector('nav.tabs').getBoundingClientRect(); diag('giro', { o: document.documentElement.className.match(/land|port/g), w: innerWidth, h: innerHeight, vvh: Math.round(vv.height), sc: vv.scale, nav: [Math.round(r.top), Math.round(r.bottom)] }); } catch (e) {}
    if (vpMeta && vv.scale && Math.abs(vv.scale - 1) > 0.01) { vpMeta.content = vpBase + ', maximum-scale=1'; setTimeout(() => { vpMeta.content = vpBase; }, 400); }
    const nav = document.querySelector('nav.tabs');
    if (nav) { nav.style.display = 'none'; void nav.offsetHeight; nav.style.display = ''; }
    fit();
  };
  const onRotate = () => [80, 350, 800].forEach(ms => setTimeout(relayout, ms));
  addEventListener('orientationchange', onRotate);
  try { screen.orientation.addEventListener('change', onRotate); } catch (e) {}
  /* Al desbloquear el iPhone en horizontal, Safari a veces deja la vista con alto 0 o negativo. Por eso la página
     en sí no scrollea (scrollea #app): sin scroll del documento la barra fija de abajo no se corre. Solo se anota. */
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { if (vv.height <= 0) diag('vista:sin alto', { h: innerHeight, vvh: Math.round(vv.height), vvt: Math.round(vv.offsetTop) }); }, 300); });
  // el teclado tarda en subir (o ya estaba arriba al pasar de un campo a otro): se centra varias veces
  document.addEventListener('focusin', e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) [60, 320, 650].forEach(ms => setTimeout(fit, ms)); });
  document.addEventListener('focusout', () => setTimeout(fit, 350));
  fit();
})();

/* ---------- Hojas modales ---------- */
// locked: sin X, sin deslizar y sin cerrar tocando fuera (solo se cierra con sus propios botones)
function sheet(html, onMount, locked, top) {
  const root = $('#sheet-root');
  if (locked) {
    root.innerHTML = `<div class="scrim" id="scrim"><div class="sheet locked" role="dialog" aria-modal="true">${html}</div></div>`;
    onMount && onMount(root); return;
  }
  // top: la hoja baja desde arriba (para hojas con campos); la X queda arriba y la barra para cerrar, abajo
  const nav = SHEET_NAV; SHEET_NAV = '';
  root.innerHTML = `<div class="scrim${top ? ' top' : ''}${nav ? ' still' : ''}" id="scrim"><div class="sheet${top ? ' top' : ''}${nav ? ' ' + nav : ''}" role="dialog"><div class="sh-bar" id="sh-bar"><div class="grab"></div>
    ${SHEET_BACK.length ? '<button class="icon-btn sh-back" id="sh-back" aria-label="Volver"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' : ''}
    <button class="icon-btn sh-x" id="sh-x" aria-label="Cerrar"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}${top ? '<div class="sh-foot" id="sh-foot"><div class="grab"></div></div>' : ''}</div></div>`;
  $('#scrim').onclick = e => { if (e.target.id === 'scrim') closeSheet(); };
  // la barra cierra tocándola o deslizándola hacia afuera (abajo en las hojas normales, arriba en las de arriba)
  const bar = top ? $('#sh-foot') : $('#sh-bar'), sh = root.querySelector('.sheet');
  $('#sh-x').onclick = e => { e.stopPropagation(); closeSheet(); };
  const bk = $('#sh-back'); if (bk) bk.onclick = e => { e.stopPropagation(); sheetBack(); };
  bar.onclick = closeSheet;
  let y0 = null, dy = 0;
  bar.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; }, { passive: true });
  bar.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; dy = top ? Math.min(0, dy) : Math.max(0, dy); sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  bar.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; sh.style.transition = 'transform .18s'; if (Math.abs(dy) > 70) closeSheet(); else sh.style.transform = ''; });
  onMount && onMount(root);
}
const closeSheet = () => { $('#sheet-root').innerHTML = ''; SHEET_BACK = []; };
/* Ventanas que se abren desde otra (p. ej. Perfil → Cuenta → Crear cuenta): la nueva muestra «‹» para volver
   a la anterior, en el mismo lugar donde estaba (misma posición de desplazamiento). */
let SHEET_BACK = [], SHEET_NAV = '';   // SHEET_NAV: la hoja siguiente es navegación dentro de la misma hoja (push / pop)
const sheetFrom = (parent, child) => (...a) => {
  const sh = $('#sheet-root .sheet');
  SHEET_BACK.push({ open: parent, y: sh ? sh.scrollTop : 0 });
  SHEET_NAV = 'push'; child(...a);
};
function sheetBack() {
  const prev = SHEET_BACK.pop(); if (!prev) { closeSheet(); return; }
  SHEET_NAV = 'pop'; prev.open();
  const sh = $('#sheet-root .sheet'); if (sh) sh.scrollTop = prev.y;
}
// confirmación con el estilo de la app (en lugar del cuadro del navegador)
function askApp(title, msg, ok, danger) {
  return new Promise(res => sheet(`<h3>${esc(title)}</h3><p class="sub">${esc(msg)}</p><div style="height:18px"></div>
    <button class="btn ${danger ? 'danger' : ''}" id="ask-ok">${esc(ok)}</button><div class="gap"></div><button class="btn ghost" id="ask-no">Volver</button>`, () => {
    $('#ask-ok').onclick = () => { closeSheet(); res(true); };
    $('#ask-no').onclick = () => { closeSheet(); res(false); };
  }));
}

function openProfiles() {
  const list = profiles();
  sheet(`
    <h3>Perfil</h3>
    <div class="subtabs" data-group="pf"></div>
    <div class="pane" data-pane="pf:prof">
    <p class="sub">Cada perfil guarda su plan, progreso e historial por separado.</p>
    <div class="block">${list.map(p => `
      <button class="prof" data-id="${p.id}">${avHTML(p, 'lg')}
        <span class="t"><b data-noi18n>${esc(p.name)}</b><small>Planes: ${VARIANTS[p.variant]}${LS.get(`p.${p.id}.plan`, null) ? ' · ' + esc(FAM[LS.get(`p.${p.id}.plan`).fam]?.n || '') : ''}</small></span>
        ${p.id === PROFILE.id ? '<span class="ck"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span>' : ''}
      </button>`).join('')}</div>
    <div class="row"><button class="btn ghost small" id="pf-add">+ Nuevo perfil</button><button class="btn ghost small" id="pf-edit">Editar actual</button></div>
    <h2>Amigos</h2>
    <button class="btn ghost small" id="pf-groups">Amigos y grupos</button>
    <p class="note">Entrena con amigos: crea un grupo o únete con un código y mira qué hace cada uno.</p>
    </div>
    <div class="pane hidden" data-pane="pf:train">
    <h2>Tu objetivo</h2>
    <button class="btn ghost small" id="pf-obj">${S.obj ? esc(t(OBJ_G[S.obj.g].n)) + ' · ' + t('{0} días · {1} min', S.obj.d, S.obj.m) : 'Elegir objetivo'}</button>
    <div class="toggles" style="margin-top:12px"><button class="tg" id="pf-ready" role="switch" aria-checked="${S.askReady !== false}"><span>Preguntar cómo llego<small>Antes de entrenar (una vez por día): si llegas cansado, la sesión se suaviza</small></span><i class="sw"></i></button>
      <button class="tg" id="pf-remind"><span>Recordatorios<small>${S.remind ? S.remind.mo.map(m => t(MOMENTS[m].n)).join(' · ') : 'Avisos en el calendario del teléfono a la hora de entrenar'}</small></span><span class="chev">›</span></button></div>
    <h2>Voz y pulso</h2>
    <div class="row"><button class="btn ghost small" id="pf-voice">Voz del entrenador</button><button class="btn ghost small" id="pf-hr">Pulsómetro y zonas</button></div>
    <h2>Meta semanal</h2>
    <button class="btn ghost small" id="pf-goal">${typeof goalLabel === 'function' ? goalLabel() : 'Meta semanal'}</button>
    <h2>Pausas</h2>
    <div class="toggles"><div class="tg-row"><span>Pausa para acomodarte<small>Antes de empezar y entre calentamiento o estiramientos</small></span>${accSegHTML('pf-acc')}</div>
    ${gapRowHTML('pf-gap')}</div>
    <p class="note">Valen para todos los entrenamientos. También se cambian en las opciones de cada coach y en el menú de pausa.</p>
    <h2>Pantalla bloqueada</h2>
    <div class="toggles"><button class="tg" id="pf-bg" role="switch" aria-checked="${bgOn()}"><span>Sonido con la pantalla bloqueada<small>En el timer, los entrenamientos y los retos la voz y los avisos siguen con el teléfono bloqueado, y al desbloquear el audio no se pierde. Pausa la música de otras apps mientras entrenas</small></span><i class="sw"></i></button></div>
    ${typeof sensCalHTML === 'function' ? sensCalHTML() : ''}
    ${(S.avoid || []).length ? `<h2>Zonas a cuidar</h2><p class="note">Los entrenamientos evitan los ejercicios que cargan: <b>${S.avoid.map(k => AREAS[k].n.toLowerCase()).join(', ')}</b>.</p><button class="btn ghost small" id="pf-avoid">Dejar de cuidarlas</button>` : ''}
    </div>
    <div class="pane hidden" data-pane="pf:app">
    <h2>Apariencia</h2>
    <div class="theme-pick" id="pf-theme">${Object.entries(THEMES).map(([k, t]) => `<button data-t="${k}" aria-pressed="${(THEMES[S.theme] ? S.theme : 'auto') === k}"><span class="sw4">${t.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span>${t.n}</button>`).join('')}</div>
    <h2>Idioma</h2>
    <div class="seg" id="pf-lang">${Object.entries(LANGS).map(([k, n]) => `<button data-l="${k}" aria-pressed="${LANG === k}" data-noi18n>${n}</button>`).join('')}</div>
    <p class="note">Cambia el idioma de toda la app. Las voces grabadas (Dora, Alex, Paula, Julio, Ona y Kimetz) son solo en español; en inglés se usa la voz del teléfono.</p>
    <div id="pf-install"></div>
    <h2>Copia en la nube</h2>
    <button class="btn ghost small" id="pf-cloud">☁ Cuenta y guardado automático</button>
    <p class="note" id="pf-cloud-note">${typeof cloudNote === 'function' ? cloudNote() : ''}</p>
    <button class="btn ghost small" id="pf-backup">Copia en archivo (iCloud Drive / Google Drive)</button>
    <p class="note">${LS.get('bkLast', 0) ? 'Última copia en archivo: ' + dateStr(LS.get('bkLast', 0)) + '. ' : ''}Un archivo que guardas tú, por si quieres una copia aparte.</p>
    <h2>Personaje de entrenamiento</h2>
    <div class="seg" id="pf-animmodel"><button data-model="female" aria-pressed="${S.animModel !== 'male'}">Femenino</button><button data-model="male" aria-pressed="${S.animModel === 'male'}">Masculino</button></div>
    <p class="note">Se guarda por perfil. Las animaciones clásicas y los archivos de video propios no cambian.</p>
    <h2 class="pf-adv">Avanzado</h2>
    <div class="toggles"><button class="tg" id="pf-animc" role="switch" aria-checked="${!!S.animClassic}"><span>Animaciones clásicas<small>Vuelve a la versión anterior de las animaciones (sin pies fijos al suelo ni vistas de frente). Úsalo solo si alguna se ve peor</small></span><i class="sw"></i></button></div>
    <h2>Diagnóstico</h2>
    <p class="note">Si algo falla en el teléfono (el audio, la pantalla, la barra de abajo), comparte el registro con quien te ayuda: anota qué hizo la app en esos momentos. No incluye tu historial ni datos personales.</p>
    <div class="row"><button class="btn ghost small" id="pf-diag">Compartir el registro</button><button class="btn ghost small" id="pf-diag-x">Borrar</button></div>
    </div>`, root => {
    bindSubtabs('pf', root);
    $('#pf-goal').onclick = sheetFrom(openProfiles, () => openGoal());
    $('#pf-groups').onclick = () => openGroups();
    $('#pf-obj').onclick = () => openObjective();
    $('#pf-remind').onclick = () => openReminders();
    $('#pf-ready').onclick = () => { S.askReady = S.askReady === false; save(); $('#pf-ready').setAttribute('aria-checked', S.askReady !== false); };
    document.querySelectorAll('.prof').forEach(b => b.onclick = () => { closeSheet(); if (b.dataset.id !== PROFILE.id) { switchProfile(b.dataset.id); toast('Perfil: ' + PROFILE.name); } });
    $('#pf-add').onclick = sheetFrom(openProfiles, () => profileForm(null));
    $('#pf-edit').onclick = sheetFrom(openProfiles, () => profileForm(PROFILE));
    $('#pf-hr').onclick = sheetFrom(openProfiles, openHRSettings);
    $('#pf-voice').onclick = sheetFrom(openProfiles, openVoiceSettings);
    bindSeg('pf-theme', 't', t => { S.theme = t; save(); applyTheme(); });
    bindSeg('pf-lang', 'l', l => { if (l !== LANG) setLang(l); });
    bindAcc('pf-acc'); bindGap('pf-gap');
    bindSeg('pf-animmodel', 'model', model => { S.animModel = model; save(); Anim.setModel(model); P.animId = null; });
    $('#pf-animc').onclick = () => { S.animClassic = !S.animClassic; save(); Anim.setClassic(S.animClassic); P.animId = null; $('#pf-animc').setAttribute('aria-checked', S.animClassic); if (typeof diag === 'function') diag('anim:clasicas', S.animClassic ? 'sí' : 'no'); };
    $('#pf-bg').onclick = () => { S.bgAudio = !bgOn(); delete S.tmBg; save(); $('#pf-bg').setAttribute('aria-checked', bgOn()); };
    $('#pf-diag').onclick = () => diagShare();
    if (typeof bindSensCal === 'function') bindSensCal();
    $('#pf-diag-x').onclick = () => { DIAG_BUF = []; diagFlush(); toast('Registro borrado'); };
    const pa = $('#pf-avoid'); if (pa) pa.onclick = () => { S.avoid = []; save(); closeSheet(); toast('Ya no se cuida ninguna zona'); };
    $('#pf-backup').onclick = sheetFrom(openProfiles, openBackup);
    $('#pf-cloud').onclick = sheetFrom(openProfiles, () => openCloud());
    renderInstallBlock();
  });
}
/* ---------- Foto de perfil ----------
   Se elige una imagen, se acomoda dentro del círculo (arrastrar para mover; control o dos dedos para acercar)
   y se guarda como JPEG de 128 × 128 px (≈ 5-10 KB): nítida en el avatar más grande (40 pt en pantallas 3×)
   y tan liviana que viaja dentro de la copia en la nube y del archivo sin costo. */
const AV_PX = 128;
// El selector queda dentro de la página mientras está abierta la fototeca: en el iPhone, si el campo no está
// en la página, a veces se pierde la foto elegida (la primera vez, mientras pide permiso a Fotos) y no pasa nada.
function pickPhoto(done) {
  let inp = document.getElementById('ph-input');
  if (!inp) {
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'ph-input';
    inp.setAttribute('aria-hidden', 'true'); inp.tabIndex = -1;
    inp.style.cssText = 'position:fixed;left:-200vw;top:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
  }
  inp.value = '';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    toast('Abriendo la foto…');
    const ph = await cropPhoto(f); inp.value = '';
    if (ph) done(ph);
  };
  inp.click();
}
// fotos del iPhone (12 a 48 megapíxeles): se achican a 1600 px antes de recortar, para no quedarse sin memoria
function loadPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    img.onload = () => {
      const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, 1600 / Math.max(W, H));
      if (k === 1) { res({ img, url }); return; }
      const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => { if (!b) { rej(new Error('blob')); return; } const u2 = URL.createObjectURL(b), i2 = new Image(); i2.onload = () => res({ img: i2, url: u2 }); i2.onerror = () => rej(new Error('img2')); i2.src = u2; }, 'image/jpeg', 0.9);
    };
    img.src = url;
  });
}
function cropPhoto(file) {
  return new Promise(async res => {
    let img, url;
    try { ({ img, url } = await loadPhoto(file)); } catch (e) { toast('No se pudo abrir esa imagen'); res(null); return; }
    {
      const box = Math.min(280, Math.round(innerWidth * 0.72)), W0 = img.naturalWidth, H0 = img.naturalHeight;
      const ov = document.createElement('div'); ov.className = 'crop-ov';
      ov.innerHTML = `<div class="crop-card" role="dialog" aria-modal="true"><h3>${t('Acomoda tu foto')}</h3>
        <p class="sub">${t('Arrastra para moverla; acércala con el control o con dos dedos.')}</p>
        <div class="crop" style="width:${box}px;height:${box}px"><img alt="" draggable="false"><i class="crop-ring"></i></div>
        <div class="crop-zr"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6"/><path d="M8 11h6"/></svg>
          <input type="range" class="crop-z" min="1" max="4" step="0.01" value="1" aria-label="${t('Acercar')}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6"/><path d="M8 11h6M11 8v6"/></svg></div>
        <div class="row"><button class="btn ghost small" data-x>${t('Cancelar')}</button><button class="btn small" data-ok>${t('Usar foto')}</button></div></div>`;
      document.body.appendChild(ov);
      const el = ov.querySelector('.crop'), im = ov.querySelector('img'), z = ov.querySelector('.crop-z');
      im.src = url;
      const base = box / Math.min(W0, H0); let sc = 1, x = 0, y = 0;   // escala sobre «cubrir el círculo» y corrimiento del centro
      const geo = () => { const w = W0 * base * sc, h = H0 * base * sc, mx = (w - box) / 2, my = (h - box) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); return { w, h, l: (box - w) / 2 + x, t: (box - h) / 2 + y }; };
      const draw = () => { const g = geo(); im.style.width = g.w + 'px'; im.style.height = g.h + 'px'; im.style.transform = `translate(${g.l}px,${g.t}px)`; };
      const zoom = (ns, cx = 0, cy = 0) => { ns = Math.max(1, Math.min(4, ns)); x = cx + (x - cx) * ns / sc; y = cy + (y - cy) * ns / sc; sc = ns; z.value = sc; draw(); };
      draw();
      const pts = new Map(); let pinch = null;
      el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), sc }; } });
      el.addEventListener('pointermove', e => {
        const prev = pts.get(e.pointerId); if (!prev) return; const cur = { x: e.clientX, y: e.clientY }; pts.set(e.pointerId, cur);
        if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()]; zoom(pinch.sc * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); }
        else if (pts.size === 1) { x += cur.x - prev.x; y += cur.y - prev.y; draw(); }
      });
      const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      el.addEventListener('wheel', e => { e.preventDefault(); zoom(sc * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
      z.oninput = () => zoom(+z.value);
      const close = v => { ov.remove(); URL.revokeObjectURL(url); res(v); };
      ov.querySelector('[data-x]').onclick = () => close(null);
      ov.querySelector('[data-ok]').onclick = () => {
        // se recorta en dos pasos (512 → 128) para que la reducción quede suave
        const g = geo(), big = document.createElement('canvas'); big.width = big.height = AV_PX * 4;
        const k = big.width / box, bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high';
        bx.fillStyle = '#000'; bx.fillRect(0, 0, big.width, big.height);
        bx.drawImage(img, g.l * k, g.t * k, g.w * k, g.h * k);
        const mid = document.createElement('canvas'); mid.width = mid.height = AV_PX * 2; const mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(big, 0, 0, mid.width, mid.height);
        const out = document.createElement('canvas'); out.width = out.height = AV_PX; const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(mid, 0, 0, AV_PX, AV_PX);
        close(out.toDataURL('image/jpeg', 0.85));
      };
    }
  });
}
// editar o crear perfil: ventana propia (se abre desde arriba por los campos), con «Cancelar» y flecha para volver a Perfiles
function profileForm(p) { sheet('<div id="pf-form"></div>', () => profileFormFill(p), false, true); }
function profileFormFill(p) {
  let v = p ? p.variant : 'f', photo;            // photo: undefined = sin cambios · null = quitar · texto = foto nueva
  const phPrev = () => { const ph = photo === undefined ? p && p.photo : photo; $('#pf-ph').innerHTML = ph ? `<img src="${ph}" alt="">` : `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4"/></svg>`; $('#pf-ph-del').classList.toggle('hidden', !ph); };
  const ps = p ? (p.id === PROFILE.id ? S : { ...DEFAULTS, ...LS.get(`p.${p.id}.settings`, {}) }) : {};
  $('#pf-form').innerHTML = `
    <h3>${p ? 'Editar perfil' : 'Nuevo perfil'}</h3>
    <div class="field"><input id="pf-name" maxlength="24" placeholder="Nombre" value="${p ? esc(p.name) : ''}"></div>
    <div class="ph-row"><span class="av ph-big" id="pf-ph"></span>
      <button class="btn ghost small" id="pf-ph-add">Elegir foto</button><button class="btn ghost small" id="pf-ph-del">Quitar</button></div>
    <div class="gap"></div>${variantSeg('pf-var', v)}
    <h2>Datos personales</h2>
    <div class="adv" style="grid-template-columns:1fr 1fr 1fr;padding:0">
      <label>Edad<input type="number" inputmode="numeric" min="10" max="99" id="pf-age" value="${ps.age || ''}" placeholder="—"></label>
      <label>Peso (kg)<input type="number" inputmode="decimal" min="25" max="250" step="0.1" id="pf-kg" value="${ps.weight || ''}" placeholder="—"></label>
      <label>Altura (cm)<input type="number" inputmode="numeric" min="100" max="230" id="pf-cm" value="${ps.height || ''}" placeholder="—"></label>
    </div>
    <p class="note">Se usan para calcular las calorías, tus zonas de pulso y los pesos sugeridos con mancuernas.</p>
    <div class="gap"></div>
    <div class="row"><button class="btn ghost small" id="pf-cancel">Cancelar</button><button class="btn small" id="pf-save">${p ? 'Guardar' : 'Crear y cambiar'}</button></div>
    ${p && profiles().length > 1 ? '<div class="gap"></div><button class="btn danger" id="pf-del">Eliminar este perfil y sus datos</button>' : ''}`;
  bindSeg('pf-var', 'v', x => v = x);
  phPrev();
  $('#pf-cancel').onclick = () => { if (SHEET_BACK.length) sheetBack(); else closeSheet(); };
  $('#pf-ph-add').onclick = () => pickPhoto(ph => { photo = ph; phPrev(); });
  $('#pf-ph-del').onclick = () => { photo = null; phPrev(); };
  $('#pf-save').onclick = () => {
    const name = $('#pf-name').value.trim(); if (!name) { toast('Escribe un nombre'); return; }
    const num = (sel, lo, hi) => { const x = parseFloat(String($(sel).value).replace(',', '.')); return isFinite(x) && x >= lo && x <= hi ? Math.round(x * 10) / 10 : null; };
    const pd = { age: num('#pf-age', 10, 99), weight: num('#pf-kg', 25, 250), height: num('#pf-cm', 100, 230) };
    const putPD = id => { if (id === PROFILE.id) { Object.assign(S, pd); save(); } else { const st = LS.get(`p.${id}.settings`, {}); LS.set(`p.${id}.settings`, { ...st, ...pd }); } };
    if (p) {
      putPD(p.id);
      const list = profiles(); const q = list.find(x => x.id === p.id); q.name = name.slice(0, 24); q.variant = v; if (photo) q.photo = photo; else if (photo === null) delete q.photo; saveProfiles(list);
      PROFILE = q; renderWho(); show(currentView); if (SHEET_BACK.length) sheetBack(); else closeSheet(); toast('Perfil actualizado');
      if (photo !== undefined && typeof cloudPush === 'function') setTimeout(() => cloudPush(), 600);   // la foto nueva sube enseguida
    } else { const n = createProfile(name, v); putPD(n.id); if (photo) { const l2 = profiles(); l2.find(x => x.id === n.id).photo = photo; saveProfiles(l2); } closeSheet(); switchProfile(n.id); toast('Perfil creado: ' + n.name); }
  };
  const del = $('#pf-del');
  if (del) del.onclick = async () => {
    if (!(await askApp('Eliminar perfil', `Se borrará el perfil «${p.name}» con todo su progreso, historial y logros. No se puede deshacer.`, 'Eliminar perfil', true))) return;
    deleteProfile(p.id); closeSheet(); switchProfile(profiles()[0].id); toast('Perfil eliminado');
  };
}
function exportProfile() {
  const data = {}; PROFILE_KEYS.forEach(k => { const v = PS.get(k, null); if (v != null) data[k] = v; });
  const blob = new Blob([JSON.stringify({ app: 'intervalo', v: 2, exportedAt: Date.now(), profile: PROFILE, data }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `inhiit-${PROFILE.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$('#import-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== 'intervalo' || !j.profile || !j.data) throw 0;
    const exists = profiles().find(p => p.id === j.profile.id);
    let id;
    if (exists && await askApp('Perfil existente', `Ya existe el perfil «${exists.name}». ¿Reemplazar sus datos con la copia?`, 'Reemplazar')) {
      id = exists.id; PROFILE_KEYS.forEach(k => LS.del(`p.${id}.${k}`));
      Object.entries(j.data).forEach(([k, v]) => { if (PROFILE_KEYS.includes(k)) LS.set(`p.${id}.${k}`, v); });
    } else {
      id = createProfile(j.profile.name + (exists ? ' (copia)' : ''), j.profile.variant || 'f', j.data).id;
    }
    closeSheet(); switchProfile(id); toast('Copia importada');
  } catch (err) { toast('Ese archivo no es una copia válida'); }
};
$('#who').onclick = openProfiles;

/* ---------- Instalación PWA ---------- */
let installEvt = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#install-top').classList.remove('hidden'); });
window.addEventListener('appinstalled', () => { installEvt = null; $('#install-top').classList.add('hidden'); toast('App instalada'); });
async function doInstall() {
  if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $('#install-top').classList.add('hidden'); }
}
$('#install-top').onclick = doInstall;
function renderInstallBlock() {
  const el = $('#pf-install'); if (!el) return;
  if (isStandalone()) { el.innerHTML = ''; return; }
  let h = '<h2>Instalar</h2>';
  if (installEvt) h += '<button class="btn small" id="pf-inst">Instalar INHIIT en este dispositivo</button>';
  else if (isIOS()) h += '<p class="note">En iPhone/iPad: abre en Safari, toca Compartir y luego «Añadir a pantalla de inicio».</p>';
  else if (location.protocol === 'file:') h += '<p class="note">Para instalarla, la app tiene que abrirse desde una dirección web (https o localhost), no como archivo. Mira el LEEME.</p>';
  else h += '<p class="note">Si tu navegador lo permite, usa el menú ⋮ → «Instalar app» o «Añadir a pantalla de inicio».</p>';
  const os = offlineStatus(); h += `<p class="note" style="color:${os.ok ? 'var(--ok, #3fb950)' : 'var(--warn, #e58600)'}">${os.ok ? '✓' : '⚠'} ${os.msg}</p>`;
  el.innerHTML = h;
  const b = $('#pf-inst'); if (b) b.onclick = () => { closeSheet(); doInstall(); };
}
// Service worker «primero la caché»: la app abre desde el teléfono aunque no haya internet
// o el sistema la haya cerrado. Se registra enseguida (no espera a que cargue todo).
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
/* ---------- Pantalla de carga ----------
   Muestra el nombre y la versión. Se va cuando: no hay conexión, la versión del teléfono ya es
   la última del servidor, o (si hay una nueva) cuando se instala y la app se recarga con ella. */
(function splash() {
  const el = document.getElementById('splash'); if (!el) return;
  const t0 = performance.now(); let done = false;
  const vn = v => String(v || '').replace(/^.*-v/, '');
  const st = m => { const x = document.getElementById('sp-st'); if (x) x.textContent = m; };
  const ver = v => { const x = document.getElementById('sp-ver'); if (x && v) x.textContent = t('Versión {0}', vn(v)); };
  const hide = () => {
    if (done) return; done = true;
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, Math.max(0, 450 - (performance.now() - t0)));
  };
  window.hideSplash = hide;
  setTimeout(hide, 12000);   // nunca más de 12 s
  const swOk = 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
  const askVer = () => new Promise(res => {
    const c = swOk && navigator.serviceWorker.controller; if (!c) return res(null);
    const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data && e.data.version);
    try { c.postMessage('version', [ch.port2]); } catch (e) { res(null); }
    setTimeout(() => res(null), 1500);
  });
  const serverVer = async () => {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 6000);
    try { const r = await fetch('sw.js', { cache: 'no-store', signal: ac.signal }); if (!r.ok) throw 0; const m = (await r.text()).match(/VERSION\s*=\s*'([^']+)'/); return m && m[1]; }
    finally { clearTimeout(tm); }
  };
  const offline = () => { st('Sin conexión: se abre la versión guardada'); hide(); };
  window.addEventListener('offline', offline);
  (async () => {
    const cur = await askVer(); ver(cur);
    if (!navigator.onLine) { offline(); return; }
    let srv; try { srv = await serverVer(); } catch (e) { offline(); return; }
    // sin service worker controlando, lo que se ve ya viene del servidor
    if (!cur) { ver(srv); hide(); return; }
    if (!srv || srv === cur) { hide(); return; }
    // hay una versión nueva en el servidor: se instala y la app se recarga con ella (una vez)
    let last = 0; try { last = +sessionStorage.getItem('inhiit.upd') || 0; } catch (e) {}
    if (Date.now() - last < 30000) { hide(); return; }
    st(t('Actualizando a la versión {0}…', vn(srv)));
    const reload = () => { try { sessionStorage.setItem('inhiit.upd', Date.now()); } catch (e) {} location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', reload);
    try { const reg = await navigator.serviceWorker.getRegistration(); if (!reg) { hide(); return; } await reg.update(); } catch (e) { hide(); return; }
    if ((await askVer()) === srv) reload();   // ya se había activado antes de escuchar
  })();
})();
function offlineStatus() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return { ok: false, msg: 'Modo sin conexión NO disponible: la app está abierta por http. El teléfono solo lo permite con https (mira el LEEME: Netlify Drop o GitHub Pages).' };
  if (navigator.serviceWorker.controller) return { ok: true, msg: 'Modo sin conexión activo: la app abre desde el teléfono aunque no haya internet.' };
  return { ok: false, msg: 'Preparando el modo sin conexión… vuelve a abrir la app una vez con internet.' };
}
// Si el sistema cerró la app en pleno entrenamiento, al volver se retoma en pausa
// con el cargador de index.html se espera a «app-ready» (todos los scripts cargados), que hace las veces de «load»
const onAppReady = fn => { if (window.BIGMEM) { if (window.APP_READY) setTimeout(fn); else window.addEventListener('app-ready', () => setTimeout(fn), { once: true }); } else window.addEventListener('load', fn); };
onAppReady(() => {
  if (!PROFILE) return;
  // de hace menos de 30 min: se retoma solo (en pausa). Más viejo (hasta 48 h): se pregunta; si no, queda el aviso en Inicio
  const fresh = x => x && Date.now() - x.savedAt < 30 * 60e3, alive = x => x && Date.now() - x.savedAt < 48 * 3600e3;
  const s = PS.get('session', null), r = PS.get('rsession', null);
  if (r && !alive(r)) PS.del('rsession');
  if (fresh(r) && (!fresh(s) || r.savedAt > s.savedAt) && typeof resumeReto === 'function') { if (resumeReto(r)) { diag('retomar', 'reto solo'); return; } }
  if (fresh(s)) { try { startWorkout(s.w, s); toast('Entrenamiento retomado donde quedó'); diag('retomar', 'sesión sola'); return; } catch (e) { diag('retomar:error', e && e.message); } }
  // más viejo: preguntar por el más reciente
  const last = [alive(s) && { k: 's', x: s }, alive(r) && typeof resumeReto === 'function' && { k: 'r', x: r }].filter(Boolean).sort((a, b) => b.x.savedAt - a.x.savedAt)[0];
  if (!last) return;
  const ago = Math.round((Date.now() - last.x.savedAt) / 60e3), agoS = ago < 90 ? t('hace {0} min', ago) : t('hace {0} h', Math.round(ago / 60));
  const name = last.k === 's' ? title(last.x.w) : (RETOS[last.x.key] ? RETOS[last.x.key].n : t('Reto'));
  setTimeout(async () => {
    if (P.running || (typeof RP !== 'undefined' && RP.phase && RP.phase !== 'idle')) return;
    if (!(await askApp(t('Entrenamiento a medias'), t('{0} quedó a medias {1}. ¿Sigues donde quedaste?', name, agoS), t('Seguir')))) return;
    if (last.k === 's') { try { startWorkout(last.x.w, last.x); diag('retomar', 'sesión preguntada'); } catch (e) { diag('retomar:error', e && e.message); } }
    else if (resumeReto(last.x)) diag('retomar', 'reto preguntado');
  }, 600);
});

/* =========================================================
   Coach
   ========================================================= */
let W = null;          // entrenamiento en vista previa
let currentView = 'home';   // Inicio si ya empezaste a entrenar (si no, show() pasa a Coach)

function renderSetup() {
  const ca = $('#co-amt'); if (ca) { ca.innerHTML = amtRowHTML('co-amt-seg'); bindAmt('co-amt-seg'); }
  $('#durs').innerHTML = DURS.map(d => `<button class="chip" data-d="${d}" aria-pressed="${!S.custom && S.dur === d}">${d / 60}<small>min</small></button>`).join('');
  $('#parts').innerHTML = Object.entries(PARTS).map(([k, v]) => `<button class="chip" data-p="${k}" aria-pressed="${S.parts.includes(k)}">${v}</button>`).join('');
  $('#levels').innerHTML = LEVELS.map((v, i) => `<button data-l="${i + 1}" aria-pressed="${S.level === i + 1}">${v}</button>`).join('');
  document.querySelectorAll('.tg[data-opt]').forEach(b => b.setAttribute('aria-checked', !!S[b.dataset.opt]));
  $('#adv').classList.toggle('hidden', !S.custom);
  $('#durs').style.opacity = S.custom ? .4 : 1;
  $('#c-work').value = S.cw; $('#c-rest').value = S.cr; $('#c-n').value = S.cn; $('#c-r').value = S.cR; $('#c-rr').value = S.crr;
}
$('#durs').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; S.dur = +b.dataset.d; S.custom = false; save(); renderSetup(); };
$('#parts').onclick = e => {
  const b = e.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p;
  if (k === 'all') S.parts = ['all'];
  else { S.parts = S.parts.filter(x => x !== 'all'); S.parts.includes(k) ? S.parts = S.parts.filter(x => x !== k) : S.parts.push(k); if (!S.parts.length) S.parts = ['all']; }
  save(); renderSetup();
};
$('#levels').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; S.level = +b.dataset.l; save(); renderSetup(); };
document.querySelectorAll('.tg[data-opt]').forEach(b => b.onclick = () => {
  S[b.dataset.opt] = !S[b.dataset.opt]; save(); renderSetup();
  if (b.closest('#pv-plan-opts') && W) renderPreview();
});
[['#c-work', 'cw', 10, 180], ['#c-rest', 'cr', 0, 180], ['#c-n', 'cn', 1, 12], ['#c-r', 'cR', 1, 10], ['#c-rr', 'crr', 0, 300]].forEach(([sel, k, mn, mx]) => {
  $(sel).onchange = e => { let v = parseInt(e.target.value, 10); if (isNaN(v)) v = S[k]; S[k] = Math.max(mn, Math.min(mx, v)); e.target.value = S[k]; save(); };
});

const activeParts = parts => (parts || S.parts).includes('all') ? ['c', 'a', 'u', 'g', 'l'] : (parts || S.parts);
const poolFor = o => COACH_POOL.filter(e => e.lv <= o.level && !(o.noJump && e.j) && [...e.p].some(p => o.parts.includes(p)) && !(o.zoneMax && e.p && e.lv > (o.zoneMax[e.p[0]] || 3)));
function weighted(c, level) {
  const w = c.map(e => e.lv === level ? 3 : (level - e.lv === 1 ? 2 : 1));
  let t = w.reduce((a, b) => a + b, 0) * Math.random();
  for (let i = 0; i < c.length; i++) { t -= w[i]; if (t <= 0) return c[i]; }
  return c[c.length - 1];
}
function pickExercises(n, o, avoid = new Set()) {
  const pool = poolFor(o); if (!pool.length) return [];
  const order = shuffle(o.parts), out = [], used = new Set();
  for (let i = 0; i < n; i++) {
    const t = order[i % order.length], prev = out[out.length - 1];
    if (o.db && i % 2 === 0 && typeof DB_POOL !== 'undefined') {
      const dc = DB_POOL.filter(e => e.lv <= o.level && !used.has(e.id) && !avoid.has(e.id));
      const dp = dc.filter(e => e.p.includes(t)), pick = dp.length ? dp : dc.filter(e => [...e.p].some(p => o.parts.includes(p)));
      if (pick.length) { const e = rnd(pick); out.push(e); used.add(e.id); continue; }
    }
    let c = pool.filter(e => e.p.includes(t) && !used.has(e.id) && !avoid.has(e.id));
    if (!c.length) c = pool.filter(e => !used.has(e.id) && !avoid.has(e.id));
    if (!c.length) c = pool.filter(e => !used.has(e.id));
    if (!c.length) c = pool.filter(e => !prev || e.id !== prev.id);
    if (!c.length) c = pool;
    if (prev && prev.j) { const nj = c.filter(e => !e.j); if (nj.length) c = nj; }
    const e = weighted(c, o.level); out.push(e); used.add(e.id);
  }
  return out.map(e => e.id);
}
function chooseSkeleton() {
  if (S.custom) return { w: S.cw, r: S.cr, n: S.cn, R: S.cR, rr: S.crr, dur: 0 };
  const c = SKELETONS.filter(s => s.dur === S.dur).sort((a, b) => (a.r / a.w) - (b.r / b.w));
  if (c.length === 1 || S.level === 3) return c[0];
  if (S.level === 1) return c[c.length - 1];
  return rnd(c);
}
function generate() {
  const o = { parts: activeParts(), level: S.level, noJump: S.noJump, db: !!S.useDb };
  const sk = chooseSkeleton(), rounds = [];
  if (S.vary) { const seen = new Set(); for (let r = 0; r < sk.R; r++) { const ids = pickExercises(sk.n, o, seen); ids.forEach(i => seen.add(i)); rounds.push(ids); } }
  else { const ids = pickExercises(sk.n, o); for (let r = 0; r < sk.R; r++) rounds.push(ids); }
  return { kind: 'coach', created: Date.now(), sk, level: S.level, parts: S.parts.slice(), noJump: S.noJump, vary: S.vary, rounds, db: !!S.useDb, ...amtFor(rounds, sk),
    warm: S.warmup ? shuffle(WARM).slice(0, 5) : [], cool: S.cooldown ? shuffle(COOL).slice(0, 5) : [] };
}
function title(w) {
  if (w.kind === 'plan') return w.title;
  if (w.kind === 'test') return 'Prueba de capacidad';
  if (w.kind === 'reto') return w.title;
  if (w.kind === 'timer') return w.title || 'Timer';
  if (w.kind === 'db') return w.title || 'Mancuernas';
  if (w.kind === 'abs') return w.title || 'Abdominales';
  if (w.m7) return `7 minutos · ${(typeof M7 !== 'undefined' && M7[w.m7.p] || {}).n || ''} · Día ${w.m7.d}`;
  if (w.rt) return w.rtName || 'Mi rutina';
  if (w.smart) return `Sesión ${w.smartN} · ${FOCUS[w.focus].n}${w.db ? ' · mancuernas' : ''}${w.deload ? ' · descarga' : ''}`;
  const pt = Array.isArray(w.parts) && w.parts.length ? w.parts : ['all'];   // sesiones sin zonas guardadas: cuerpo completo
  if (!w.parts && w.title) return w.title;
  return (pt.includes('all') ? 'Cuerpo completo' : pt.map(k => PARTS[k] || k).join(' + ')) + (w.db ? ' · mancuernas' : '');
}

/* =========================================================
   Entrenador inteligente: prueba inicial + ajuste por sensación
   ========================================================= */
// Prueba: 1 minuto de sentadillas, flexiones y abdominales. Cada resultado da una nota de 1 a 4.5
const TESTS = [
  { key: 'sq', ex: 'squats', n: 'Sentadillas', cuts: [20, 35, 50], zones: ['l', 'g'] },
  { key: 'pu', ex: 'push_ups', n: 'Flexiones', cuts: [8, 20, 35], zones: ['u', 'a'] },
  { key: 'ab', ex: 'crunches', n: 'Abdominales', cuts: [15, 30, 45], zones: ['c'] },
];
const FOCUS = [
  { n: 'Cuerpo completo', parts: ['c', 'a', 'u', 'g', 'l'] },
  { n: 'Piernas y core', parts: ['l', 'g', 'c'] },
  { n: 'Tren superior y core', parts: ['u', 'a', 'c'] },
];
const FB = { easy: { n: 'Fácil', d: 0.7 }, ok: { n: 'Bien', d: 0.3 }, hard: { n: 'Difícil', d: -0.6 } };
const getSmart = () => PS.get('smart', null);
const setSmart = v => PS.set('smart', v);
const DAY = 864e5;
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
function testScore(t, v) {
  const [a, b, c] = t.cuts;
  if (v <= 0) return 1;
  if (v < a) return 1 + v / a;
  if (v < b) return 2 + (v - a) / (b - a);
  if (v < c) return 3 + (v - b) / (c - b);
  return Math.min(4.5, 4 + (v - c) / c);
}
function scoresOf(r) {
  const o = {};
  TESTS.forEach(t => { let v = +r[t.key] || 0; if (t.key === 'pu' && r.puKnee) v *= 0.55; o[t.key] = testScore(t, v); });
  return o;
}
const intensityOf = sc => Math.max(1, Math.min(9, 1 + ((sc.sq + sc.pu + sc.ab) / 3 - 1) * 2.6));
const levelOfI = I => I < 3.6 ? 1 : I < 6.6 ? 2 : 3;
function zoneMaxOf(sm) {
  const t = sm.tests && sm.tests[0]; if (!t) return null;
  const sc = scoresOf(t), z = {};
  TESTS.forEach(x => x.zones.forEach(k => { z[k] = sc[x.key] < 2 ? 1 : sc[x.key] < 3 ? 2 : 3; }));
  return z;
}
// Opciones propias del entrenador inteligente (las mismas del «a medida», salvo duración, zonas,
// nivel y tiempos, que calcula solo). Mientras no existe, se guardan como borrador.
const SMART_OPTS = [
  ['warm', 'Calentamiento', '5 movimientos suaves antes'],
  ['cool', 'Estiramientos al final', '5 estiramientos de 30 s'],
  ['noJump', 'Sin saltos', 'Bajo impacto, ideal para pisos con vecinos'],
  ['vary', 'Ejercicios distintos cada ronda', 'Si está apagado, se repite el circuito'],
  ['db', 'Con mancuernas', 'La mitad de los ejercicios con mancuerna (peso liviano, por tiempo)'],
];
function smartOpts(sm) {
  const d = { warm: !!S.warmup, cool: !!S.cooldown, noJump: !!S.noJump, vary: false, db: false };
  return { ...d, ...(PS.get('smartOpts', null) || {}), ...((sm && sm.opts) || {}), ...(sm && sm.db != null && !(sm.opts && 'db' in sm.opts) ? { db: !!sm.db } : {}) };
}
// «Opciones» que se despliegan al tocarlas (cerradas por defecto)
const optFold = (id, inner, title = 'Opciones') => `<button class="opt-tgl" data-fold="${id}" aria-expanded="false" aria-controls="${id}">${title}<i>▾</i></button><div class="opt-body hidden" id="${id}">${inner}</div>`;
function bindFolds(root) {
  (root || document).querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); const x = document.getElementById(b.dataset.fold); if (x) x.classList.toggle('hidden', !open); });
}
const smartOptsHTML = (o, skip = []) => `<div class="toggles">${SMART_OPTS.filter(([k]) => !skip.includes(k)).map(([k, t, d]) => `<button class="tg" data-so="${k}" role="switch" aria-checked="${!!o[k]}"><span>${t}<small>${d}</small></span><i class="sw"></i></button>`).join('')}</div>`;
function bindSmartOpts(root, o, onChange) {
  root.querySelectorAll('[data-so]').forEach(b => b.onclick = () => { const k = b.dataset.so; o[k] = !o[k]; b.setAttribute('aria-checked', o[k]); onChange && onChange(o); });
}
// Arma la próxima sesión según la intensidad (1–10), la zona del día y la nota de cada zona
/* Semana de descarga: 7 días con sesiones más suaves (intensidad −1,5) para recuperarse.
   Empieza sola cada 5 semanas de entrenamiento (con 8 sesiones o más) o tras dos sesiones seguidas «Difícil». */
const DL_DAYS = 7, DL_EVERY = 35 * DAY;
const deloadOn = sm => !!(sm && sm.deload && Date.now() < sm.deload.until);
function deloadCheck(sm, fb) {
  sm.fbs = [...(sm.fbs || []), fb].slice(-4);
  if (deloadOn(sm) || (sm.deloadEnd && Date.now() - sm.deloadEnd < 14 * DAY)) return false;
  if (!sm.cycleStart) sm.cycleStart = (sm.log && sm.log[0] && sm.log[0].at) || Date.now();
  const sinceCycle = (sm.log || []).filter(l => l.at >= sm.cycleStart && FB[l.why]).length;
  const hard2 = sm.fbs.slice(-2).length === 2 && sm.fbs.slice(-2).every(x => x === 'hard');
  const cycle = Date.now() - sm.cycleStart >= DL_EVERY && sinceCycle >= 8;
  if (!hard2 && !cycle) return false;
  const until = dayStart(Date.now()) + (DL_DAYS + 1) * DAY;
  sm.deload = { from: Date.now(), until, why: hard2 ? 'hard' : 'cycle' }; sm.deloadEnd = until; sm.cycleStart = until; sm.fbs = [];
  return true;
}
function genSmart(sm) {
  const op = smartOpts(sm);
  const dl = deloadOn(sm), I = dl ? Math.max(1, sm.I - 1.5) : sm.I, level = levelOfI(I), n = (sm.sessions || 0) + 1, focus = (n - 1) % 3;
  const want = 600 + (I - 1) * 240, cap = sm.maxDur || 1800;
  const durs = DURS.filter(d => d <= cap);
  const dur = durs.reduce((b, d) => Math.abs(d - want) < Math.abs(b - want) ? d : b, durs[0] || DURS[0]);
  // más intensidad dentro del mismo tiempo = menos descanso
  const c = SKELETONS.filter(k => k.dur === dur).sort((a, b) => (b.r / b.w) - (a.r / a.w));
  const band = (I - 1) / 8, sk = c[Math.min(c.length - 1, Math.round(band * (c.length - 1)))];
  const o = { parts: FOCUS[focus].parts, level, noJump: op.noJump, zoneMax: zoneMaxOf(sm), db: op.db };
  const pick = avoid => { let ids = pickExercises(sk.n, o, avoid); if (ids.length < sk.n) ids = pickExercises(sk.n, { ...o, zoneMax: null }, avoid); return ids; };
  const rounds = [];
  if (op.vary) { const seen = new Set(); for (let r = 0; r < sk.R; r++) { const ids = pick(seen); ids.forEach(i => seen.add(i)); rounds.push(ids); } }
  else { const ids = pick(); for (let r = 0; r < sk.R; r++) rounds.push(ids); }
  return { kind: 'coach', smart: true, smartN: n, focus, I: +I.toFixed(1), deload: dl || undefined, created: Date.now(), sk, level, parts: FOCUS[focus].parts.slice(), noJump: op.noJump, vary: op.vary, rounds, db: op.db, ...amtFor(rounds, sk),
    warm: op.warm ? shuffle(WARM).slice(0, 5) : [], cool: op.cool ? shuffle(COOL).slice(0, 5) : [] };
}
function smartRefresh(sm) {
  // si pasan muchos días sin entrenar, baja un poco la intensidad (una vez por semana extra de pausa)
  if (sm.lastAt) {
    const idle = Math.floor((Date.now() - sm.lastAt) / DAY);
    const steps = Math.max(0, Math.floor((idle - 7) / 7) + (idle >= 7 ? 1 : 0)) - (sm.decay || 0);
    if (steps > 0) { sm.I = Math.max(1, sm.I - 0.5 * steps); sm.decay = (sm.decay || 0) + steps; sm.next = genSmart(sm); setSmart(sm); }
  }
  if (!sm.next) { sm.next = genSmart(sm); setSmart(sm); }
  return sm;
}
const whenStr = t => {
  const d = Math.round((dayStart(t) - dayStart(Date.now())) / DAY);
  return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : new Date(t).toLocaleDateString(LOC, LANG === 'es' ? { weekday: 'long', day: 'numeric' } : { weekday: 'long', month: 'short', day: 'numeric' });
};
// inicio del entrenador inteligente: nivel y, con o sin prueba de capacidad (igual que mancuernas y abdominales)
function openSmartSetup() {
  let lv = Math.min(3, S.level || 1);
  sheet(`<h3>AI HIIT</h3>
    <p class="sub">Sesiones de HIIT progresivas, una cada dos días, que se ajustan según cómo te va.</p>
    <p class="note">La prueba de capacidad dura 3 minutos: sentadillas, flexiones y abdominales. Con tus resultados calculo tu nivel real.</p>
    <div style="height:14px"></div><button class="btn" id="sms-test">Medir mi nivel y empezar</button>
    <h2 class="or-h">O sin prueba</h2><p class="note">Elige tu nivel: parto de ahí y lo ajusto con tus respuestas.</p>
    <div class="seg" id="sms-lv">${LEVELS.map((n, i) => `<button data-v="${i + 1}" aria-pressed="${lv === i + 1}">${n}</button>`).join('')}</div>
    <div style="height:12px"></div><button class="btn ghost" id="sms-skip">Empezar sin prueba</button>
    <h2>Opciones</h2>${smartOptsHTML(smartOpts(null))}<div class="toggles">${amtRowHTML('sms-amt')}</div>
    <p class="note">La duración, las zonas, el nivel y los tiempos los calculo yo según tus resultados. El calentamiento, los estiramientos y la pausa se eligen antes de cada sesión.</p>`, () => {
    bindSeg('sms-lv', 'v', v => { lv = +v; });
    bindSmartOpts($('#sheet-root'), smartOpts(null), o => PS.set('smartOpts', o)); bindAmt('sms-amt');
    $('#sms-test').onclick = () => { closeSheet(); openTestSetup(); };
    $('#sms-skip').onclick = () => {
      S.level = lv; save();
      const I = [2, 4.5, 7.5][lv - 1];
      const n = { I, tests: [], sessions: 0, maxDur: 1800, nextAt: Date.now(), log: [{ at: Date.now(), I, why: 'inicio' }], opts: smartOpts(null) };
      n.next = genSmart(n); setSmart(n); closeSheet(); renderSmart(); toast('Listo: tu primera sesión está preparada');
    };
  });
}
function renderSmart() {
  const el = $('#smart'); if (!el || !PROFILE) return;
  let sm = getSmart();
  if (!sm || !sm.I) {
    el.innerHTML = `<div class="now smart">
      <div class="wk">Entrenador inteligente · HIIT</div>
      <b class="name">HIIT a tu medida</b>
      <p class="sub">Sesiones progresivas, una cada dos días. Después de cada una me dices si fue fácil, bien o difícil y ajusto la siguiente. Puedes medir tu nivel con una prueba de 3 minutos o empezar directamente.</p>
      <div class="gap"></div><button class="btn" id="sm-start">¡Empezar!</button></div>`;
    $('#sm-start').onclick = openSmartSetup;
    return;
  }
  sm = smartRefresh(sm);
  const w = sm.next, due = Date.now() >= (sm.nextAt || 0);
  const t = sm.tests && sm.tests[0], old = t && Date.now() - t.at > 28 * DAY;
  const pct = Math.round(sm.I / 10 * 100);
  el.innerHTML = `<div class="now smart">
    <div class="wk">Entrenador inteligente · Sesión ${w.smartN}${deloadOn(sm) ? '<span class="dl-tag"> · Semana de descarga</span>' : ''}</div>
    <b class="name">${due ? 'Hoy toca entrenar' : 'Hoy toca descansar'}</b>
    <p class="sub">${due ? '' : `Próxima sesión: <b>${whenStr(sm.nextAt)}</b>. `}${esc(FOCUS[w.focus].n)} · ~${Math.round(total(buildTimeline(w)) / 60)} min · ${LEVELS[w.level - 1]} · ${w.sk.w}s / ${w.sk.r}s</p>
    <div class="gap"></div>
    <div class="pbar"><i style="width:${pct}%"></i></div>
    <div class="pmeta"><span>Intensidad ${d1(sm.I)} de 10</span><span>${sm.last ? 'Última: ' + FB[sm.last.fb].n.toLowerCase() : ''}</span></div>
    ${deloadOn(sm) ? `<p class="note dl-note">${sm.deload.why === 'hard' ? 'Tus dos últimas sesiones fueron difíciles' : 'Llevas 5 semanas subiendo la intensidad'}: hasta el ${dateStr(sm.deload.until - DAY)} las sesiones son más suaves (intensidad ${d1(Math.max(1, sm.I - 1.5))}) para que el cuerpo se recupere y después rindas más. <button class="linkbtn" id="sm-skipdl">Saltearla</button></p>` : ''}
    <div class="gap"></div>
    <button class="btn ${due ? '' : 'ghost'}" id="sm-go">${due ? 'Empezar' : 'Entrenar igual'}</button>
    ${t ? `<p class="note">Prueba del ${dateStr(t.at)}: ${t.sq} sentadillas · ${t.pu} flexiones${t.puKnee ? ' (rodillas)' : ''} · ${t.ab} abdominales${old ? ' · <b>conviene repetirla</b>' : ''}</p>` : '<p class="note">Sin prueba de capacidad: empiezo por tu nivel y me guío por tus respuestas.</p>'}
    <div class="row" style="margin-top:10px"><button class="btn ghost small" id="sm-retest">${t ? 'Repetir prueba' : 'Hacer la prueba'}</button><button class="btn ghost small" id="sm-set">Ajustes</button></div></div>`;
  // antes de empezar se ve la sesión y se elige calentamiento, estiramientos y pausa de ese día
  $('#sm-go').onclick = () => openPreview(clone(getSmart().next), 'coach');
  $('#sm-retest').onclick = openTestSetup;
  $('#sm-set').onclick = openSmartSettings;
  const sk2 = $('#sm-skipdl'); if (sk2) sk2.onclick = () => { const s3 = getSmart(); s3.deload = null; s3.next = genSmart(s3); setSmart(s3); renderSmart(); toast('Semana de descarga salteada'); };
}
function openSmartSettings() {
  const sm = getSmart(); let cap = sm.maxDur || 1800; const op = smartOpts(sm);
  const caps = DURS.filter(d => d >= 600);
  sheet(`<h3>Entrenador inteligente</h3><p class="sub">Intensidad actual ${d1(sm.I)} de 10 · ${sm.sessions || 0} sesiones hechas.</p>
    <h2>Duración máxima de cada sesión</h2>
    <div class="seg" id="ss-cap" style="grid-auto-flow:row;grid-template-columns:repeat(4,1fr)">${caps.map(d => `<button data-c="${d}" aria-pressed="${cap === d}">${d / 60} min</button>`).join('')}</div>
    <h2>Opciones</h2>${smartOptsHTML(op)}
    <p class="note">${typeof getDumb === 'function' && getDumb() ? 'Si también usas el entrenador con mancuernas, conviene dejar estas sesiones sin mancuernas: la fuerza ya la trabajas ahí. ' : ''}El calentamiento y los estiramientos también se pueden cambiar antes de cada sesión.</p>
    <h2>Ajuste manual</h2>
    <div class="row"><button class="btn ghost small" id="ss-down">− Más suave</button><button class="btn ghost small" id="ss-up">+ Más intenso</button></div>
    <div style="height:20px"></div><button class="btn" id="ss-save">Guardar</button><div class="gap"></div>
    <button class="btn danger" id="ss-reset">Reiniciar el entrenador</button>`, () => {
    bindSeg('ss-cap', 'c', c => cap = +c);
    bindSmartOpts($('#sheet-root'), op);
    const nudge = d => { const s2 = getSmart(); s2.I = Math.max(1, Math.min(10, s2.I + d)); s2.log.push({ at: Date.now(), I: s2.I, why: 'manual' }); s2.next = genSmart(s2); setSmart(s2); toast(`Intensidad ${d1(s2.I)}`); };
    $('#ss-down').onclick = () => nudge(-0.5);
    $('#ss-up').onclick = () => nudge(0.5);
    $('#ss-save').onclick = () => { const s2 = getSmart(); s2.maxDur = cap; s2.opts = op; delete s2.db; s2.next = genSmart(s2); setSmart(s2); closeSheet(); renderSmart(); toast('Guardado'); };
    $('#ss-reset').onclick = async () => { if (!(await askApp('Reiniciar entrenador', 'Se borran la prueba de capacidad y la intensidad. Tu historial se mantiene.', 'Reiniciar', true))) return; PS.del('smart'); closeSheet(); renderSmart(); };
  });
}
function openTestSetup() {
  let knee = false;
  sheet(`<h3>Prueba de capacidad</h3>
    <p class="sub">Tres ejercicios de 1 minuto con 45 s de descanso. Haz todas las repeticiones que puedas con buena técnica y cuéntalas: en cada descanso te pido el número.</p>
    <h2>Flexiones</h2>
    <div class="seg" id="ts-pu"><button data-k="0" aria-pressed="true">Normales</button><button data-k="1" aria-pressed="false">Con rodillas</button></div>
    <p class="note">Si no llegas a 5 flexiones normales, elige con rodillas.</p>
    <div style="height:20px"></div><button class="btn" id="ts-go">Empezar la prueba</button>`, () => {
    bindSeg('ts-pu', 'k', k => knee = k === '1');
    $('#ts-go').onclick = () => {
      closeSheet();
      const tests = TESTS.map(t => ({ key: t.key, ex: t.key === 'pu' && knee ? 'knee_push_ups' : t.ex }));
      startWorkout({ kind: 'test', created: Date.now(), tests, puKnee: knee, results: {}, rounds: [], level: 1, warm: S.warmup ? shuffle(WARM).slice(0, 5) : [], cool: [] });
    };
  });
}
function saveTest(r) {
  let sm = getSmart();
  const sc = scoresOf(r), It = intensityOf(sc);
  const entry = { at: Date.now(), sq: r.sq, pu: r.pu, ab: r.ab, puKnee: !!r.puKnee };
  if (!sm || !sm.I) sm = { I: It, tests: [entry], sessions: 0, maxDur: 1800, log: [], opts: smartOpts(null) };
  else { sm.I = sm.tests && sm.tests.length ? (sm.I + It) / 2 : It; sm.tests = [entry, ...(sm.tests || [])].slice(0, 20); sm.decay = 0; }
  sm.I = +sm.I.toFixed(2); sm.nextAt = Date.now();
  sm.log = [...(sm.log || []), { at: Date.now(), I: sm.I, why: 'prueba' }];
  sm.next = genSmart(sm); setSmart(sm);
  return sm;
}
// Respuesta tras entrenar: ajusta la intensidad y deja preparada la siguiente sesión (día por medio)
function applyFeedback(w, fb) {
  const sm = getSmart(); if (!sm || !sm.I) return null;
  // en la semana de descarga la intensidad casi no sube (las sesiones son suaves a propósito)
  const k = (w.smart ? 1 : 0.5) * (deloadOn(sm) && FB[fb].d > 0 ? 0.2 : 1);
  sm.I = +Math.max(1, Math.min(10, sm.I + FB[fb].d * k)).toFixed(2);
  if (w.smart && deloadCheck(sm, fb)) setTimeout(() => toast(sm.deload.why === 'hard' ? 'Dos sesiones difíciles seguidas: empieza una semana de descarga' : 'Llevas 5 semanas entrenando: toca una semana de descarga'), 1200);
  if (w.smart) { sm.sessions = (sm.sessions || 0) + 1; sm.nextAt = dayStart(Date.now()) + 2 * DAY; }
  sm.lastAt = Date.now(); sm.decay = 0; sm.last = { at: Date.now(), fb };
  sm.log = [...(sm.log || []), { at: Date.now(), I: sm.I, why: fb }].slice(-200);
  sm.next = genSmart(sm); setSmart(sm);
  return sm;
}

/* ---------- Pausa para acomodarse (3, 5 o 10 s) ---------- */
// Son las pausas cortas antes de empezar y entre movimientos de calentamiento y estiramientos (acc: 1).
// Las de descanso propias de cada entrenamiento no cambian.
const ACC_OPTS = [3, 5, 10];
const accSec = () => ACC_OPTS.includes(S.prepSec) ? S.prepSec : 10;
const accSegHTML = id => `<div class="seg" id="${id}">${ACC_OPTS.map(v => `<button data-v="${v}" aria-pressed="${accSec() === v}">${v} s</button>`).join('')}</div>`;
function setAccSec(v) {
  S.prepSec = v; save();
  const now = performance.now();
  // entrenamiento en curso: cambia las pausas que faltan (y acorta la actual si hace falta)
  if (P.running) {
    P.tl.forEach((st, i) => { if (st.acc && i > P.i) st.dur = v; });
    const s = cur();
    if (s && s.acc) {
      s.dur = v;
      if (P.paused) P.remain = Math.min(P.remain, v * 1000); else { P.endAt = Math.min(P.endAt, now + v * 1000); P.remain = P.endAt - now; }
      paint();
    }
  }
  // reto en curso: la preparación inicial
  if (typeof RP !== 'undefined' && RP.phase === 'prep') RP.restEnd = Math.min(RP.restEnd, now + v * 1000);
}
const bindAcc = id => { if ($('#' + id)) bindSeg(id, 'v', v => setAccSec(+v)); };
/* ---------- Pausa para cambiar de lado (0, 2, 4 o 6 s) ---------- */
// En ejercicios por lado (abducción de cadera, plancha lateral…) el reloj se detiene a la mitad
// para darse vuelta sin perder tiempo de trabajo.
const GAP_OPTS = [0, 2, 4, 6];
const sideGap = () => GAP_OPTS.includes(S.sideGap) ? S.sideGap : 4;
const gapSegHTML = id => `<div class="seg" id="${id}">${GAP_OPTS.map(v => `<button data-v="${v}" aria-pressed="${sideGap() === v}">${v ? v + ' s' : t('No')}</button>`).join('')}</div>`;
const gapRowHTML = (id, small) => `<div class="tg-row"><span>Pausa para cambiar de lado<small>${small || 'En ejercicios por lado, el reloj se detiene a la mitad para darte vuelta'}</small></span>${gapSegHTML(id)}</div>`;
const bindGap = id => { if ($('#' + id)) bindSeg(id, 'v', v => { S.sideGap = +v; save(); }); };
// las dos pausas juntas, para las opciones de cada coach
/* ---------- Coach: cómo se cuenta cada ejercicio ----------
   t = por tiempo (el reloj marca). r = por repeticiones (objetivo según el tiempo de trabajo y un ritmo estándar;
   se toca ✓ al terminar). p = repeticiones a tu ritmo: el mismo objetivo, pero el tiempo se calcula con tu ritmo medido
   (Progreso → ritmo por repetición): si vas más rápido, el tiempo se acorta. Las planchas, sostenidos y ejercicios
   continuos (trote, jacks, escaladores…) siguen por tiempo.
   a = automático: cada ejercicio va por tiempo hasta tener AMT_AUTO_N sesiones con su ritmo medido (✓ en series por
   repeticiones o repeticiones anotadas en ejercicios por tiempo); desde ahí va «a tu ritmo», con el ritmo de esas sesiones. */
const AMT_OPTS = [['t', 'Tiempo'], ['r', 'Repeticiones'], ['p', 'A tu ritmo'], ['a', 'Automático']];
const amtMode = () => ['t', 'r', 'p', 'a'].includes(S.amt) ? S.amt : 't';
const AMT_AUTO_N = 3;   // automático: sesiones medidas de un ejercicio para pasarlo de tiempo a «a tu ritmo»
const AMT_HOLD = /(^|_)plank$|side_plank$|_plank_?$|wall_sit$|sl_balance|prone_x|^superman$|reverse_plank|side_star_plank/;
const AMT_CONT = /jog|high_knees|quick_feet|march|climbers|punches|jacks|rockstars|scissor|skier|speed_skaters|lateral_jumps|tuck_jumps|wipers/;
const amtOK = id => { const e = ex(id); return !!(e && e.id === id && !AMT_HOLD.test(id) && !AMT_CONT.test(id) && e.t !== 'w' && e.t !== 's' && e.t !== 'p'); };
function amtFor(rounds, sk) {
  const m = amtMode(); if (m === 't') return {};
  let paces = {}; try { paces = buildPaces(); } catch (e) {}
  let E = {}; if (m === 'a') try { E = progData().ex; } catch (e) {}
  const x = {};
  new Set(rounds.flat()).forEach(id => {
    if (!amtOK(id)) return;
    if (m === 'a') {
      const ses = E[paceKey(id)] || []; if (ses.length < AMT_AUTO_N) return;   // todavía por tiempo
      const base = (typeof REP_SECS !== 'undefined' && REP_SECS[repCat(id)]) || 3, p = median(ses.slice(-AMT_AUTO_N).map(q => q.v));
      x[id] = { cnt: Math.max(4, Math.min(40, Math.round(sk.w * 0.9 / base))), pace: +Math.min(base * 1.6, Math.max(base * 0.6, p)).toFixed(2), auto: 1 };
      return;
    }
    const base = (typeof REP_SECS !== 'undefined' && REP_SECS[repCat(id)]) || 3;
    const n = Math.max(4, Math.min(40, Math.round(sk.w * 0.9 / base)));
    if (m === 'r') x[id] = { reps: n };
    else { const p = paceOf(id, paces) || base; x[id] = { cnt: n, pace: +Math.min(base * 1.6, Math.max(base * 0.6, p)).toFixed(2) }; }
  });
  return { amt: m, amtx: x };
}
const amtSegHTML = id => `<div class="seg" id="${id}">${AMT_OPTS.map(([v, n]) => `<button data-v="${v}" aria-pressed="${amtMode() === v}">${n}</button>`).join('')}</div>`;
const amtRowHTML = id => `<div class="tg-row amt-row"><span>Cómo se cuenta cada ejercicio<small>Tiempo: marca el reloj. Repeticiones: tocas ✓ al terminar. A tu ritmo: repeticiones con el tiempo según tu ritmo medido. Automático: por tiempo hasta tener 3 sesiones tuyas con cada ejercicio; después, a tu ritmo</small></span>${amtSegHTML(id)}</div>`;
const bindAmt = (id, cb) => { if ($('#' + id)) bindSeg(id, 'v', v => { S.amt = v; save(); document.querySelectorAll('.amt-row .seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); if (cb) cb(v); }); };
const pauseRowsHTML = pfx => `<div class="toggles pause-rows"><div class="tg-row"><span>Pausa para acomodarte<small>Antes de empezar y entre calentamiento o estiramientos</small></span>${accSegHTML(pfx + '-acc')}</div>${gapRowHTML(pfx + '-gap')}</div>`;
const bindPauses = pfx => { bindAcc(pfx + '-acc'); bindGap(pfx + '-gap'); };

/* ---------- Línea de tiempo ---------- */
function buildTimeline(w) {
  let t = [];
  const A = accSec();
  t.push({ k: 'prep', dur: A, label: 'Prepárate', acc: 1 });
  if (w.warm && w.warm.length) {
    // 10 s entre un movimiento y otro para acomodarse (avisa cuál sigue)
    w.warm.forEach((id, i) => { if (i) t.push({ k: 'rest', dur: A, label: 'Prepárate', acc: 1 }); t.push({ k: 'work', ex: id, dur: 30, sec: 'Calentamiento', i, N: w.warm.length, soft: 1 }); });
    t.push({ k: 'rest', dur: 15, label: 'Comienza el entrenamiento' });
  }
  if (w.kind === 'test') {
    w.tests.forEach((tt, i) => {
      t.push({ k: 'work', ex: tt.ex, dur: 60, sec: 'Prueba', i, N: w.tests.length, test: tt.key });
      if (i < w.tests.length - 1) t.push({ k: 'rest', dur: 45, label: 'Anota tus repeticiones', ask: tt.key });
    });
  } else if (w.kind === 'db') {
    // mancuernas: series seguidas de cada ejercicio con su descanso
    const N = w.items.length;
    w.items.forEach((it, i) => {
      for (let k = 0; k < it.sets; k++) {
        t.push({ k: 'work', ex: it.id, dur: 0, reps: it.reps, kg: it.kg, sec: 'Ronda', i, N, set: k, S: it.sets, metaTxt: `Ejercicio <b>${i + 1}/${N}</b> · Serie <b>${k + 1}/${it.sets}</b>` });
        if (k < it.sets - 1) t.push({ k: 'rest', dur: it.rest, label: 'Descanso' });
      }
      if (i < N - 1) t.push({ k: 'rest', dur: w.restEx || 90, label: 'Descanso' });
    });
  } else if (w.kind === 'abs') {
    // abdominales: series seguidas de cada ejercicio; con ritmo guiado cada serie dura repeticiones × ritmo
    const N = w.items.length;
    w.items.forEach((it, i) => {
      for (let k = 0; k < it.sets; k++) {
        const amt = w.guided ? { dur: Math.ceil(it.cnt * it.pace), cnt: it.cnt, pace: it.pace } : { dur: 0, reps: it.cnt };
        t.push({ k: 'work', ex: it.id, ...amt, sec: 'Ronda', i, N, set: k, S: it.sets, metaTxt: `Ejercicio <b>${i + 1}/${N}</b> · Serie <b>${k + 1}/${it.sets}</b>${it.extra && k === it.sets - 1 ? ' · extra' : ''}` });
        if (k < it.sets - 1) t.push({ k: 'rest', dur: it.rest, label: 'Descanso' });
      }
      if (i < N - 1) t.push({ k: 'rest', dur: w.restEx || 30, label: 'Descanso' });
    });
  } else if (w.kind === 'plan') {
    const R = w.rounds.length;
    w.rounds.forEach((items, r) => {
      const exs = items.filter(it => it.id !== 'pause'); let n = 0;
      items.forEach((it, i) => {
        if (it.id === 'pause') { if (it.secs > 0) t.push({ k: i === items.length - 1 ? 'roundrest' : 'rest', dur: it.secs, label: i === items.length - 1 ? 'Descanso de ronda' : 'Descanso', r, R }); }
        else t.push({ k: 'work', ex: it.id, dur: it.reps ? 0 : it.secs, reps: it.reps, sec: 'Ronda', r, R, i: n++, N: exs.length });
      });
    });
  } else {
    const sk = w.sk, spec = w.rtItems;   // rutinas propias: cada ejercicio con su tiempo o sus repeticiones
    w.rounds.forEach((ids, r) => ids.forEach((id, i) => {
      const it = spec && spec[i], ax = !it && w.amtx && w.amtx[id];
      const amt = it && it.m === 'r' ? { dur: 0, reps: it.v } : ax ? (ax.reps ? { dur: 0, reps: ax.reps } : { dur: Math.ceil(ax.cnt * ax.pace), cnt: ax.cnt, pace: ax.pace }) : { dur: it ? it.v : sk.w };
      t.push({ k: 'work', ex: id, ...amt, sec: 'Ronda', r, R: w.rounds.length, i, N: ids.length });
      const lastInRound = i === ids.length - 1, lastRound = r === w.rounds.length - 1;
      if (!lastInRound) { if (sk.r > 0) t.push({ k: 'rest', dur: sk.r, label: 'Descanso', r, R: w.rounds.length }); }
      else if (!lastRound && sk.rr > 0) t.push({ k: 'roundrest', dur: sk.rr, label: 'Descanso de ronda', r, R: w.rounds.length });
    }));
  }
  if (w.cool && w.cool.length) {
    t.push({ k: 'rest', dur: A, label: 'Vamos a estirar', acc: 1 });
    w.cool.forEach((id, i) => { if (i) t.push({ k: 'rest', dur: A, label: 'Prepárate', acc: 1 }); t.push({ k: 'work', ex: id, dur: 30, sec: 'Estiramientos', i, N: w.cool.length, soft: 1 }); });
  }
  const link = () => { let next = null; for (let i = t.length - 1; i >= 0; i--) { t[i].next = next; if (t[i].k === 'work') next = t[i].ex; } };
  link();
  // quita descansos sin nada detrás y descansos duplicados seguidos
  t = t.filter((s, i) => s.k === 'work' || s.k === 'prep' || (s.next && !(t[i + 1] && t[i + 1].k !== 'work')));
  link();
  return t;
}
const stepDur = s => s.reps ? s.reps * REP_SEC : s.dur;
const total = tl => tl.reduce((a, s) => a + stepDur(s), 0);

/* ---------- Vista previa ---------- */
const lvBars = l => `<span class="lv">${[1, 2, 3].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span>`;
const partTags = e => [...e.p].map(k => PARTS[k]).slice(0, 3).join(' · ');
const SWAP_ICON = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13l-4-4M20 15H7l4 4"/></svg>';
function exRow(id, i, where, tgt, lvl) {
  const e = ex(id);
  const meta = e.t === 'x' ? `${lvBars(e.lv)}${partTags(e)}${e.j ? ' · salto' : ''}${e.s ? ' · por lado' : ''}` : (e.s ? 'por lado' : (e.t === 's' ? 'estiramiento' : 'movilidad'));
  const swap = where ? `<button class="icon-btn" data-swap="${where}" aria-label="Cambiar por otro ejercicio">${SWAP_ICON}</button>` : '';
  // versión más fácil / más difícil del mismo ejercicio (se aplica en todo el entrenamiento)
  let lv = '';
  if (lvl) {
    const ez = easierOf(id), hd = harderOf(id, W && W.noJump);
    if (ez || hd) lv = `<span class="lvsw"><button data-lvsw="-1" data-id="${esc(id)}" ${ez ? '' : 'disabled'} aria-label="${ez ? 'Más fácil: ' + esc(ex(ez).n) : 'No hay versión más fácil'}">${LV_DOWN}</button><button data-lvsw="1" data-id="${esc(id)}" ${hd ? '' : 'disabled'} aria-label="${hd ? 'Más difícil: ' + esc(ex(hd).n) : 'No hay versión más difícil'}">${LV_UP}</button></span>`;
  }
  return `<div class="ex" data-id="${esc(id)}"><span class="n">${i + 1}</span><div class="t" data-toggle><b>${esc(e.n)}</b><small>${meta}</small><div class="cue">${esc(e.d)}${typeof tecHTML === 'function' ? tecHTML(id) : ''}</div></div>${tgt ? `<span class="tgt">${tgt}</span>` : ''}${lv}${swap}</div>`;
}
const LV_DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
const LV_UP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
// cambia un ejercicio por su versión más fácil o más difícil en todas las rondas.
// En los planes por repeticiones ajusta la cantidad (más fácil: +20 %, más difícil: −20 %).
function previewLevelSwap(id, dir) {
  const to = dir < 0 ? easierOf(id) : harderOf(id, W.noJump); if (!to) return;
  const k = dir < 0 ? 1.2 : 0.8;
  if (W.kind === 'plan') W.rounds = W.rounds.map(r => r.map(it => it.id === id ? { ...it, id: to, ...(it.reps ? { reps: Math.max(1, Math.round(it.reps * k)) } : {}) } : it));
  else W.rounds = W.rounds.map(ids => ids.map(x => x === id ? to : x));
  W.edited = true;
  renderPreview();
  toast(`${dir < 0 ? 'Más fácil' : 'Más difícil'}: ${ex(to).n}`);
}
// dificultad media de los ejercicios (1 a 3) para mostrar en el resumen
function avgLevel(w) {
  const ids = w.kind === 'plan' ? w.rounds.flat().filter(it => it.id !== 'pause').map(it => it.id) : w.rounds.flat();
  const lv = ids.map(id => ex(id).lv || 1); return lv.length ? lv.reduce((a, b) => a + b, 0) / lv.length : 1;
}
const tgtOf = it => it.reps ? `×${it.reps}` : `${it.secs}s`;
function renderPreview() {
  const w = W, tl = buildTimeline(w), isPlan = w.kind === 'plan';
  $('#pv-title').textContent = title(w);
  $('#pv-plan-opts').classList.add('hidden');
  const ps = $('#pv-sess'); ps.innerHTML = w.kind === 'test' ? '' : (w.smartN && getSmart() ? smartPvHTML() : '') + sessHTML(w); bindSess(ps, w, renderPreview);
  if (w.smartN && getSmart()) bindSmartPv(ps);
  $('#pv-coach-btns').classList.toggle('hidden', isPlan || !!w.rt || !!w.m7);   // las rutinas propias no se regeneran ni se guardan aparte
  let h = '';
  if (w.warm && w.warm.length) h += `<div class="block"><div class="block-h"><b>Calentamiento</b><span>${w.warm.length} × 30s</span></div>${w.warm.map((id, i) => exRow(id, i, '')).join('')}</div>`;
  if (isPlan) {
    $('#pv-sub').textContent = w.sub + ` · dificultad media ${d1(avgLevel(w))} de 3${w.edited ? ' (ajustada)' : ''}`;
    const nEx = w.rounds.reduce((a, r) => a + r.filter(x => x.id !== 'pause').length, 0);
    $('#pv-stats').innerHTML = `<div class="stat"><b>~${Math.round(total(tl) / 60)}</b><span>minutos</span></div><div class="stat"><b>${w.rounds.length}</b><span>rondas</span></div><div class="stat"><b>${nEx}</b><span>series</span></div>`;
    // agrupa rondas idénticas consecutivas
    const groups = [];
    w.rounds.forEach((r, i) => { const key = JSON.stringify(r); const g = groups[groups.length - 1]; if (g && g.key === key) g.to = i; else groups.push({ key, from: i, to: i, r }); });
    groups.forEach(g => {
      const n = g.to - g.from + 1; let k = 0;
      h += `<div class="block"><div class="block-h"><b>${n > 1 ? `Rondas ${g.from + 1}–${g.to + 1}` : `Ronda ${g.from + 1}`}</b><span>${n > 1 ? `repetir × ${n}` : ''}</span></div>` +
        g.r.map(it => it.id === 'pause' ? `<div class="ex pause">Descanso ${it.secs} s</div>` : exRow(it.id, k++, '', tgtOf(it), true)).join('') + '</div>';
    });
  } else {
    const sk = w.sk;
    const rtg = i => w.rtItems && w.rtItems[i] ? (w.rtItems[i].m === 'r' ? `×${w.rtItems[i].v}` : `${w.rtItems[i].v}s`) : '';
    if (w.rtItems) $('#pv-sub').textContent = t('Mi rutina · {0}s de descanso entre ejercicios · {1}s entre rondas', sk.r, sk.rr); else
    $('#pv-sub').textContent = `${w.smart ? 'Entrenador inteligente · intensidad ' + d1(w.I) + ' · ' : ''}${LEVELS[w.level - 1]} · ${sk.w}s trabajo / ${sk.r}s descanso${w.noJump ? ' · sin saltos' : ''} · dificultad media ${d1(avgLevel(w))} de 3${w.edited ? ' (ajustada)' : ''}`;
    $('#pv-stats').innerHTML = `<div class="stat"><b>${fmt(total(tl))}</b><span>minutos</span></div><div class="stat"><b>${w.rounds.length}</b><span>rondas</span></div><div class="stat"><b>${w.rounds.flat().length}</b><span>intervalos</span></div>`;
    if (!w.vary) h += `<div class="block"><div class="block-h"><b>Circuito × ${w.rounds.length}</b><span>${w.rtItems ? t('{0}s de descanso · {1}s entre rondas', sk.r, sk.rr) : `${sk.w}s / ${sk.r}s · ${sk.rr}s entre rondas`}</span></div>${w.rounds[0].map((id, i) => exRow(id, i, 'all-' + i, rtg(i), true)).join('')}</div>`;
    else w.rounds.forEach((ids, r) => { h += `<div class="block"><div class="block-h"><b>Ronda ${r + 1}</b><span>${sk.w}s / ${sk.r}s</span></div>${ids.map((id, i) => exRow(id, i, r + '-' + i, '', true)).join('')}</div>`; });
  }
  if (w.cool && w.cool.length) h += `<div class="block"><div class="block-h"><b>Estiramientos</b><span>${w.cool.length} × 30s</span></div>${w.cool.map((id, i) => exRow(id, i, '')).join('')}</div>`;
  $('#pv-list').innerHTML = h;
}
$('#pv-list').onclick = e => {
  const lvb = e.target.closest('[data-lvsw]');
  if (lvb) { if (!lvb.disabled) previewLevelSwap(lvb.dataset.id, +lvb.dataset.lvsw); return; }
  const sw = e.target.closest('[data-swap]');
  if (sw) {
    const [r, i] = sw.dataset.swap.split('-'); const idx = +i;
    const o = { parts: activeParts(W.parts), level: W.level, noJump: W.noJump };
    const cur = ex(r === 'all' ? W.rounds[0][idx] : W.rounds[+r][idx]);
    const inUse = new Set(r === 'all' ? W.rounds[0] : W.rounds[+r]);
    let c = poolFor(o).filter(x => !inUse.has(x.id) && [...x.p].some(p => cur.p.includes(p)));
    if (!c.length) c = poolFor(o).filter(x => !inUse.has(x.id));
    if (!c.length) { toast('No hay más ejercicios con estos filtros'); return; }
    const n = rnd(c).id;
    if (r === 'all') W.rounds = W.rounds.map(ids => { const a = [...ids]; a[idx] = n; return a; });
    else { W.rounds[+r] = [...W.rounds[+r]]; W.rounds[+r][idx] = n; }
    renderPreview(); return;
  }
  const t = e.target.closest('[data-toggle]');
  if (t) {
    const row = t.parentElement; row.classList.toggle('open');
    const cue = row.querySelector('.cue');
    if (row.classList.contains('open') && !cue.querySelector('.mini')) { const d = document.createElement('div'); d.className = 'mini'; cue.appendChild(d); Anim.mount(d, row.dataset.id); }
  }
};

/* ---------- Navegación ---------- */
let previewFrom = 'coach';
// en horizontal el título de la pestaña se muestra en el encabezado (al lado de INHIIT)
function syncViewTitle() {
  const h = $('#h-view'); if (!h) return;
  const v = document.querySelector(`#v-${currentView} .vh`);
  const t = currentView === 'preview' ? '' : v ? v.innerHTML : '';
  if (h.innerHTML !== t) h.innerHTML = t;
}
let _svt = 0;
new MutationObserver(() => { if (!_svt) _svt = requestAnimationFrame(() => { _svt = 0; syncViewTitle(); }); }).observe($('#app'), { childList: true, subtree: true });
// vuelve a dibujar la pestaña visible (por ejemplo el calendario después de terminar un entrenamiento)
function refreshView() {
  try {
    const v = currentView;
    if (v === 'cal') renderCal(); else if (v === 'retos' && typeof renderRetos === 'function') renderRetos();
    else if (v === 'plans') renderPlans(); else if (v === 'hist') renderHist(); else if (v === 'coach') renderSmart();
    else if (v === 'home' && typeof renderHome === 'function') renderHome();
  } catch (e) { console.error(e); }
}
/* ---------- Subpestañas (Coach, Historial, Perfil) ----------
   Dividen cada sección en partes cortas para no hacer tanto scroll. Se recuerda la última elegida. */
const IC = {
  brain: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 7a3 3 0 0 1 5-2M17 7a3 3 0 0 0-5-2M5 12a3 3 0 0 1 2-5M19 12a3 3 0 0 0-2-5M5 12a3 3 0 0 0 2 5M19 12a3 3 0 0 1-2 5M7 17a3 3 0 0 0 5 2M17 17a3 3 0 0 1-5 2"/></svg>',
  db: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/></svg>',
  abs: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="4"/><path d="M12 3v18M7 9h10M7 15h10"/></svg>',
  sliders: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
  star: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  chart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20V11M12 20V5M19 20v-7"/></svg>',
  trend: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8M15 7h6v6"/></svg>',
  list: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/></svg>',
  medal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="15" r="5"/><path d="M8.5 11 6 3h4l2 5 2-5h4l-2.5 8"/></svg>',
  body: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4.5" r="2"/><path d="M5 9h14M12 9v5M9 22l3-8 3 8"/></svg>',
  people: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c.8-3.3 3.2-5 6-5s5.2 1.7 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.4.2 4 1.8 4.5 4.8"/></svg>',
  user: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.5 4-5.3 7-5.3s5.8 1.8 7 5.3"/></svg>',
  gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/></svg>',
  timer: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5M12 2v3"/></svg>',
  cloud: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/></svg>'
};
const SUBTABS = {
  coach: [['smart', 'HIIT', IC.brain], ['db', 'Mancuernas', IC.db], ['abs', 'Abdominales', IC.abs], ['timer', 'Timer', IC.timer], ['custom', 'Rutinas', IC.star]],
  hist: [['sum', 'Resumen', IC.chart], ['body', 'Cuerpo', IC.body], ['aw', 'Logros', IC.medal], ['list', 'Historial de sesiones', IC.list]],
  pf: [['prof', 'Perfil', IC.user], ['train', 'Entrenamiento', IC.timer], ['app', 'App y datos', IC.gear]]
};
// partes que se muestran juntas (menos subpestañas en iPhone): Rutinas = mis rutinas + armar una a medida; Resumen = resumen + progreso
const SUBTAB_JOIN = { 'coach:custom': ['coach:mine'], 'hist:sum': ['hist:prog'] };
const SUBTAB_ALIAS = { coach: { mine: 'custom' }, hist: { prog: 'sum' }, pf: { set: 'train', data: 'app' } };
const subtabCur = g => { let v = LS.get('tab.' + g, null); if (SUBTAB_ALIAS[g] && SUBTAB_ALIAS[g][v]) v = SUBTAB_ALIAS[g][v]; return SUBTABS[g].some(x => x[0] === v) ? v : SUBTABS[g][0][0]; };
// partes que no van como opción en la barra (Timer está arriba, junto a Coach · Plan · Retos)
// «Historial de sesiones» se abre desde un botón en Resumen (debajo de «Resumen por semana»)
const SUBTAB_HIDE = { 'coach:timer': 1, 'hist:list': 1 };
const SUBTAB_PARENT = { 'hist:list': 'sum' };   // qué opción queda marcada en la barra
const subtabsHTML = g => SUBTABS[g].filter(([k]) => !SUBTAB_HIDE[g + ':' + k]).map(([k, n, ic]) => `<button role="tab" data-st="${k}" aria-selected="${k === subtabCur(g)}">${ic}<span>${n}</span></button>`).join('');
const SUBTAB_SHOW = {};                 // qué dibujar al mostrar cada parte
function setSubtab(g, k, root = document) {
  const alias = SUBTAB_ALIAS[g] && SUBTAB_ALIAS[g][k]; if (alias) k = alias;
  LS.set('tab.' + g, k);
  const bar = root.querySelector(`.subtabs[data-group="${g}"]`);
  const mk = SUBTAB_PARENT[g + ':' + k] || k;
  if (bar) bar.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-selected', b.dataset.st === mk));
  const on = [g + ':' + k, ...(SUBTAB_JOIN[g + ':' + k] || [])];
  root.querySelectorAll(`[data-pane^="${g}:"]`).forEach(p => p.classList.toggle('hidden', !on.includes(p.dataset.pane)));
  on.forEach(id => { const f = SUBTAB_SHOW[id]; if (f) try { f(); } catch (e) { console.error(e); } });
  if (bar) revealChip(bar);
  if (g === 'coach' && root === document) coachSecSync(k);
}
// deja a la vista la opción elegida moviendo solo la barra de opciones (sin mover la página)
function revealChip(bar) {
  const b = bar.querySelector('[aria-selected="true"]'); if (!b) return;
  const l = b.offsetLeft - 16, r = b.offsetLeft + b.offsetWidth + 16;
  if (l < bar.scrollLeft) bar.scrollLeft = Math.max(0, l); else if (r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r - bar.clientWidth;
}
function bindSubtabs(g, root = document) {
  const bar = root.querySelector(`.subtabs[data-group="${g}"]`); if (!bar) return;
  bar.setAttribute('role', 'tablist'); bar.innerHTML = subtabsHTML(g);
  bar.onclick = e => {
    const b = e.target.closest('[data-st]'); if (!b) return;
    setSubtab(g, b.dataset.st, root);
    // si la página estaba más abajo, la parte nueva empieza arriba (justo debajo de la barra)
    if (root === document) { const pane = document.querySelector(`[data-pane="${g}:${b.dataset.st}"]`); if (pane) { const sc = pageScroller(), y = pane.getBoundingClientRect().top + sc.scrollTop - bar.offsetHeight - 6; if (sc.scrollTop > y) sc.scrollTo(0, Math.max(0, y)); } }
  };
  bar.scrollLeft = 0;
  // pista de que hay más opciones a la derecha: el borde se desvanece mientras queden fuera de pantalla
  const more = () => bar.classList.toggle('more', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 4);
  bar.onscroll = more; requestAnimationFrame(more); addEventListener('resize', more);
  setSubtab(g, subtabCur(g), root);
}
// ir directo a una parte (p. ej. desde el anillo de la meta o un aviso)
function goTo(view, g, k) { if (g) LS.set('tab.' + g, k); show(view); if (g) setSubtab(g, k); }
/* pestañas de abajo: Inicio · Entrenar (Coach, Planes, Retos) · Calendario (Calendario, Historial).
   Las secciones de cada pestaña se eligen arriba, con los botones de #grp-sw */
const GROUPS = { train: [['coach', 'Coach'], ['plans', 'Plan'], ['retos', 'Retos'], ['rutinas', 'Rutinas'], ['timer', 'Timer']] };   // Calendario y Progreso son pestañas solas (sin botones arriba)
const TAB_OF = { coach: 'train', plans: 'train', retos: 'train', rutinas: 'train', timer: 'train', cal: 'agenda', hist: 'prog', home: 'home' };
/* La sección Coach muestra los tres entrenadores uno debajo del otro (HIIT, Mancuernas, Abdominales).
   «Rutinas» (coach:custom) y «Timer» (coach:timer) son partes de la misma sección, mostradas solas y elegidas arriba */
const SEC_OF_SUB = { timer: 'timer', custom: 'rutinas', mine: 'rutinas' };
const coachSec = () => SEC_OF_SUB[subtabCur('coach')] || 'coach';
const SEC_TITLE = { coach: 'Tu <em>coach</em>', rutinas: 'Rutinas', timer: 'Timer' };
function coachSecSync(k) {
  const sec = SEC_OF_SUB[k] || 'coach', v = $('#v-coach');
  v.classList.toggle('sec-timer', sec === 'timer'); v.classList.toggle('sec-rut', sec === 'rutinas'); v.classList.toggle('sec-stack', sec === 'coach');
  // el título de arriba según la parte
  const vh = $('#v-coach .vh'), want = SEC_TITLE[sec]; if (vh && vh.innerHTML !== want) { vh.innerHTML = want; syncViewTitle(); }
  const co = $('#coach-obj'); if (co) { co.innerHTML = sec === 'coach' && !S.obj && typeof objCardHTML === 'function' ? objCardHTML() : ''; const b = co.querySelector('#hm-obj'); if (b) b.onclick = () => openObjective(); }
  if (sec === 'coach') { try { renderSmart(); } catch (e) {} try { if (typeof renderDumb === 'function') renderDumb(); } catch (e) {} try { if (typeof renderAbAi === 'function') renderAbAi(); } catch (e) {} }
  if (currentView === 'coach') { LS.set('last.train', sec); grpSwitch('train', sec, 'coach'); }
}
function grpSwitch(grp, sec, view) {
  const el = $('#grp-sw'); if (!el) return;
  const G = GROUPS[grp], on = !!G && view !== 'preview' && view !== 'lib';
  el.classList.toggle('hidden', !on); if (!on) return;
  el.innerHTML = G.map(([k, n]) => `<button data-sec="${k}" aria-current="${k === sec}">${n}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('[data-sec]'); if (b && b.dataset.sec !== sec) goSec(b.dataset.sec); };
}
function show(view) {
  if (view === 'home' && !(typeof homeOn === 'function' && homeOn())) view = 'coach';
  if (typeof homeTab === 'function') homeTab();
  currentView = view;
  if (view === 'favs') { LS.set('tab.coach', 'mine'); view = 'coach'; }   // los guardados están en Coach → Mis rutinas
  currentView = view;
  document.documentElement.dataset.view = view;
  ['home', 'coach', 'preview', 'plans', 'retos', 'cal', 'hist', 'lib'].forEach(v => { const s = $('#v-' + v); if (s) s.classList.toggle('hidden', v !== view); });
  let sec = view === 'preview' ? previewFrom : view === 'lib' ? 'coach' : view;
  if (sec === 'coach') sec = coachSec();
  const grp = TAB_OF[sec] || 'home';
  if (GROUPS[grp]) LS.set('last.' + grp, sec);
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === grp));
  grpSwitch(grp, sec, view);
  if (view === 'coach') { renderSmart(); bindSubtabs('coach'); }
  if (view === 'home' && typeof renderHome === 'function') renderHome();
  if (view === 'plans') renderPlans();
  if (view === 'retos' && typeof renderRetos === 'function') renderRetos();
  if (view === 'hist') { renderHist(); bindSubtabs('hist'); }
  if (view === 'lib') renderLib();
  if (view === 'cal') renderCal();
  pageScroller().scrollTo(0, 0); syncViewTitle();
}
function openPreview(w, from) {
  // planes: el calendario y la lista traen el día sin calentamiento; se agrega según la última elección
  if (w.kind === 'plan' && !w.sessSet) { w.warm = S.planWarm ? shuffle(WARM).slice(0, 5) : []; w.cool = S.planCool ? shuffle(COOL).slice(0, 5) : []; }
  W = applyAvoid(w); previewFrom = from; renderPreview(); show('preview');
}
/* Entrenador HIIT: sus opciones se ven al tocar «Empezar», arriba de la sesión (antes estaban plegadas en la tarjeta).
   Al cambiarlas se vuelve a armar la sesión, manteniendo lo elegido para calentamiento y estiramientos */
// (calentamiento y estiramientos van abajo, en «Para esta sesión»)
const smartPvHTML = () => `<h2>Opciones del entrenador</h2>${smartOptsHTML(smartOpts(getSmart()), ['warm', 'cool'])}<div class="toggles">${amtRowHTML('pv-amt')}</div>`;
function bindSmartPv(root) {
  const redo = () => { const s2 = getSmart(); s2.next = genSmart(s2); setSmart(s2); const keep = { warm: W.warm, cool: W.cool, sessSet: W.sessSet };
    W = applyAvoid(Object.assign(clone(s2.next), keep)); renderPreview(); try { renderSmart(); } catch (e) {} };
  bindSmartOpts(root, smartOpts(getSmart()), o => { const s2 = getSmart(); s2.opts = { ...o }; delete s2.db; setSmart(s2); redo(); });
  bindAmt('pv-amt', redo);
}
/* ---------- Opciones de esta sesión (antes de empezar) ---------- */
// Calentamiento, estiramientos y pausa para acomodarse se eligen para cada sesión.
// En los planes, lo elegido queda como valor de los próximos días.
function sessHTML(w) {
  const tg = (k, on, t, d) => `<button class="tg" data-sess="${k}" role="switch" aria-checked="${on}"><span>${t}<small>${d}</small></span><i class="sw"></i></button>`;
  return `<h2>Para esta sesión</h2><div class="toggles">
    ${tg('warm', !!(w.warm && w.warm.length), 'Calentamiento', '5 movimientos suaves de 30 s antes')}
    ${tg('cool', !!(w.cool && w.cool.length), 'Estiramientos', '5 estiramientos de 30 s al final')}
    ${w.kind === 'plan' ? tg('auto', S.autoNext !== false, 'Pasar solo al siguiente', 'En ejercicios por repeticiones, cuando ya sé tu ritmo (3 series o más)') : ''}
    <div class="tg-row"><span>Pausa para acomodarte<small>Antes de empezar y entre calentamiento o estiramientos</small></span>${accSegHTML('pv-acc')}</div>
    ${gapRowHTML('pv-gap')}</div>
    ${(S.avoid || []).length ? `<p class="note">Cuidando: <b>${S.avoid.map(k => AREAS[k].n.toLowerCase()).join(', ')}</b>. Los ejercicios que cargan esas zonas ya están cambiados. <button class="linkbtn" id="pv-avoid">Dejar de cuidarlas</button></p>` : ''}`;
}
function bindSess(root, w, after) {
  root.querySelectorAll('[data-sess]').forEach(b => b.onclick = () => {
    const k = b.dataset.sess, on = b.getAttribute('aria-checked') !== 'true';
    if (k === 'warm') { w.warm = on ? shuffle(WARM).slice(0, 5) : []; if (w.kind === 'plan') { S.planWarm = on; save(); } }
    if (k === 'cool') { w.cool = on ? shuffle(COOL).slice(0, 5) : []; if (w.kind === 'plan') { S.planCool = on; save(); } }
    if (k === 'auto') { S.autoNext = on; save(); }
    w.sessSet = true; b.setAttribute('aria-checked', on); after && after();
  });
  bindSeg('pv-acc', 'v', v => { setAccSec(+v); after && after(); });
  bindGap('pv-gap');
  const av = root.querySelector('#pv-avoid'); if (av) av.onclick = () => { S.avoid = []; save(); toast('Ya no se cuida ninguna zona'); after && after(); };
}
// al tocar una pestaña de abajo, Coach e Historial vuelven siempre a su primera opción
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; goTab(b.dataset.tab); };
// tocar una pestaña: Inicio, o la última sección que se usó de «Entrenar» o de «Calendario»
function goTab(tab) {
  if (tab === 'home') return show('home');
  if (tab === 'agenda') return goSec('cal');
  if (tab === 'prog') return goSec('hist');
  const G = GROUPS[tab]; if (!G) return goSec(tab);
  const last = LS.get('last.' + tab, null); goSec(G.some(x => x[0] === last) ? last : G[0][0]);
}
// ir a una sección (Coach, Planes, Retos, Calendario, Historial): Coach e Historial empiezan en su primera subpestaña
function goSec(v) {
  if (v === 'timer') { LS.set('tab.coach', 'timer'); return show('coach'); }
  if (v === 'rutinas') { LS.set('tab.coach', 'custom'); return show('coach'); }
  const g = { coach: 'coach', hist: 'hist' }[v]; if (g) LS.set('tab.' + g, SUBTABS[g][0][0]); show(v);
}
$('#gen').onclick = () => {
  if (!poolFor({ parts: activeParts(), level: S.level, noJump: S.noJump }).length) { toast('No hay ejercicios con esa combinación'); return; }
  openPreview(generate(), 'coach');
};
$('#regen').onclick = () => {
  if (W && W.smart) { const sm = getSmart(); sm.next = genSmart(sm); setSmart(sm); W = clone(sm.next); } else W = generate();
  renderPreview(); toast('Nuevo entrenamiento');
};
$('#back').onclick = () => { W = null; show(previewFrom); };
$('#fav').onclick = () => saveFav(W);
$('#start').onclick = () => {
  const w = clone(W);
  if (w.smart) { const sm = getSmart(); if (sm) { sm.next = clone(w); setSmart(sm); } } // conserva los cambios de ejercicio
  startWorkout(w);
};

/* =========================================================
   Planes
   ========================================================= */
let viewWeek = null;
const getPlan = () => PS.get('plan', null);
const setPlan = p => p ? PS.set('plan', p) : PS.del('plan');

function planWeekInfo(plan, week) {
  const days = planWeek(plan.file, plan.level, week);
  const kept = keptDays(days, plan.days);
  return { days, kept };
}
function weekDone(plan, week) {
  const { kept } = planWeekInfo(plan, week);
  return kept.length > 0 && kept.every(i => plan.done[`${week}-${i}`]);
}
function planProgress(plan) {
  const fam = FAM[plan.fam];
  const totalDays = fam.weeks * plan.days;
  let done = 0;
  for (let w = 1; w <= fam.weeks; w++) { const { kept } = planWeekInfo(plan, w); done += kept.filter(i => plan.done[`${w}-${i}`]).length; }
  return { done, total: totalDays };
}

function renderPlans() {
  const plan = getPlan();
  const el = $('#v-plans');
  let h = '';
  if (plan) {
    const fam = FAM[plan.fam];
    if (viewWeek == null || viewWeek > fam.weeks) viewWeek = plan.week;
    const pr = planProgress(plan);
    const { days, kept } = planWeekInfo(plan, viewWeek);
    const nextIdx = viewWeek === plan.week ? kept.find(i => !plan.done[`${viewWeek}-${i}`]) : undefined;
    h += `<div class="cols"><div class="col"><p class="hero vh">Tu <em>plan</em></p>
      <div class="now">
        <div class="wk">Semana ${plan.week} de ${fam.weeks} · Nivel ${PLAN_LEVELS[plan.level]}</div>
        <b class="name">${esc(fam.n)}</b>
        <div class="pbar"><i style="width:${Math.round(pr.done / pr.total * 100)}%"></i></div>
        <div class="pmeta"><span>${pr.done} de ${pr.total} entrenamientos</span><span>${plan.days} días/semana · ${VARIANTS[plan.variant]}</span></div>
      </div>`;
    if (weekDone(plan, plan.week) && viewWeek === plan.week) {
      h += `<div class="block review"><div class="block-h"><b>Semana ${plan.week} completada</b><span>🎉</span></div>
        <p>¿Cómo te fue? Ajusto el nivel de la próxima semana según tu respuesta.</p>
        <div class="opts"><button class="btn ghost small" data-rev="-1">Difícil</button><button class="btn small" data-rev="0">Bien</button><button class="btn ghost small" data-rev="1">Fácil</button></div></div>`;
    }
    h += `<h2>Semanas</h2><div class="weeks" id="weeks">${Array.from({ length: fam.weeks }, (_, i) => i + 1).map(w =>
      `<button data-w="${w}" class="${weekDone(plan, w) ? 'is-done' : ''} ${w === plan.week ? 'cur' : ''}" aria-pressed="${w === viewWeek}">${w}</button>`).join('')}</div>
      </div><div class="col"><h2>Semana ${viewWeek}${viewWeek === plan.week ? ' · actual' : ''}</h2>
      <div class="block">${days.map((d, i) => {
        const on = kept.includes(i), dn = plan.done[`${viewWeek}-${i}`], est = dayEstimate(d);
        const cls = dn ? 'is-done' : (i === nextIdx ? 'next' : (on ? '' : 'off'));
        const label = dn ? `Hecho · ${dateStr(dn.at)}` : (on ? `~${Math.round(est.secs / 60)} min · ${d.rounds.length} rondas · ${est.n} series` : `Opcional · fuera de tus ${plan.days} días (puedes hacerlo igual)`);
        return `<button class="day ${cls}" data-day="${i}"><span class="dn">${dn ? '✓' : kept.indexOf(i) + 1 || '–'}</span><span class="t"><b>${i === nextIdx ? 'Siguiente: ' : ''}${on ? 'Entrenamiento ' + (kept.indexOf(i) + 1) : 'Entrenamiento extra'}</b><small>${label}</small></span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg></button>`;
      }).join('')}</div>
      <div class="row"><button class="btn ghost small" id="pl-settings">Ajustes del plan</button><button class="btn ghost small" id="pl-other">Ver otros planes</button></div></div></div>`;
  } else {
    h += `<p class="hero vh">Planes</p><p class="sub">Programas de 3 a 12 semanas. El progreso se guarda en tu perfil automáticamente.</p><div style="height:16px"></div>`;
  }
  if (!plan || showCatalog) h += `<h2 id="cat">${plan ? 'Otros planes' : 'Elige un plan'}</h2><div class="plans-cat">` + catalogHTML(plan) + '</div>';
  const doneList = PS.get('plansDone', []);
  if (doneList.length) h += `<h2>Planes completados</h2><div class="block">${doneList.map(d => `<div class="hist"><div class="t"><b>${esc(FAM[d.fam]?.n || d.fam)}</b><small>${dateStr(d.startedAt)} → ${dateStr(d.finishedAt)} · ${d.sessions} entrenamientos</small></div></div>`).join('')}</div>`;
  el.innerHTML = h;

  el.querySelectorAll('[data-fam]').forEach(b => b.onclick = () => openPlanSetup(b.dataset.fam));
  if (!plan) return;
  bindSeg('weeks', 'w', w => { viewWeek = +w; renderPlans(); });
  el.querySelectorAll('[data-day]').forEach(b => b.onclick = () => openPlanDay(viewWeek, +b.dataset.day));
  el.querySelectorAll('[data-rev]').forEach(b => b.onclick = () => reviewWeek(+b.dataset.rev));
  $('#pl-settings').onclick = openPlanSettings;
  $('#pl-other').onclick = () => { showCatalog = !showCatalog; renderPlans(); if (showCatalog) $('#cat').scrollIntoView({ behavior: 'smooth' }); };
  const cur = el.querySelector('.weeks [aria-pressed=true]'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
}
let showCatalog = false;
function catalogHTML(plan) {
  return PLAN_FAMILIES.filter(f => !plan || f.key !== plan.fam).map(f => {
    const r = dayRange(variantFile(f, PROFILE.variant));
    return `<button class="plan-card" data-fam="${f.key}"><span class="wk">${f.weeks} semanas</span><b>${esc(f.n)}</b><p>${esc(f.d)}</p>
      <div class="tags"><span class="tag">${r.min === r.max ? r.max : r.min + '–' + r.max} días/semana</span><span class="tag">${f.reps ? 'Repeticiones y tiempo' : 'Todo por tiempo'}</span>${f.burpees ? '' : '<span class="tag">Sin burpees</span>'}${f.v.x && !f.v.f ? '<span class="tag">Mixto</span>' : ''}</div></button>`;
  }).join('');
}

function openPlanSetup(key) {
  const f = FAM[key];
  const vs = Object.keys(f.v);
  let variant = f.v[PROFILE.variant] ? PROFILE.variant : vs[0];
  let level = 1;
  const range = () => dayRange(variantFile(f, variant));
  let days = range().max;
  const render = () => {
    const r = range(); days = Math.min(Math.max(days, r.min), r.max);
    sheet(`
      <h3>${esc(f.n)}</h3><p class="sub">${esc(f.d)}</p>
      <div class="tags"><span class="tag">${f.weeks} semanas</span><span class="tag">${f.reps ? 'Repeticiones y tiempo' : 'Todo por tiempo'}</span></div>
      ${vs.length > 1 ? `<h2>Versión</h2>${variantSeg('ps-var', variant, vs)}` : ''}
      <h2>¿Cuántas flexiones seguidas puedes hacer?</h2>
      <div class="seg" id="ps-q">${['0–4', '5–14', '15–29', '30+'].map((t, i) => `<button data-q="${i}" aria-pressed="${level === i}">${t}</button>`).join('')}</div>
      <h2>Nivel de inicio</h2>
      <div class="seg" id="ps-lv">${PLAN_LEVELS.map((t, i) => `<button data-l="${i}" aria-pressed="${level === i}">${t}</button>`).join('')}</div>
      <p class="note">El nivel se ajusta al final de cada semana según cómo te haya ido.</p>
      ${r.max > r.min ? `<h2>Días por semana</h2><div class="seg" id="ps-days">${Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i).map(d => `<button data-d="${d}" aria-pressed="${days === d}">${d}</button>`).join('')}</div>` : `<p class="note">${r.max} días por semana.</p>`}
      <div style="height:20px"></div>
      <button class="btn" id="ps-go">Empezar plan</button>`, () => {
      bindSeg('ps-var', 'v', v => { variant = v; render(); });
      bindSeg('ps-q', 'q', q => { level = +q; render(); });
      bindSeg('ps-lv', 'l', l => { level = +l; render(); });
      bindSeg('ps-days', 'd', d => { days = +d; });
      $('#ps-go').onclick = async () => {
        const cur = getPlan();
        if (cur && !(await askApp('Cambiar de plan', `Ya sigues «${FAM[cur.fam].n}». Si cambias, se perderá su progreso.`, 'Cambiar de plan', true))) return;
        setPlan({ fam: key, file: variantFile(f, variant), variant, level, days, week: 1, startedAt: Date.now(), done: {}, log: [{ at: Date.now(), week: 1, level }] });
        viewWeek = 1; showCatalog = false; closeSheet(); show('plans'); toast('Plan iniciado. ¡A por la semana 1!');
      };
    });
  };
  render();
}

function openPlanSettings() {
  const plan = getPlan(), fam = FAM[plan.fam], r = dayRange(plan.file);
  let level = plan.level, days = plan.days;
  sheet(`
    <h3>Ajustes del plan</h3><p class="sub">${esc(fam.n)} · semana ${plan.week} de ${fam.weeks}</p>
    <h2>Nivel</h2><div class="seg" id="st-lv">${PLAN_LEVELS.map((t, i) => `<button data-l="${i}" aria-pressed="${level === i}">${t}</button>`).join('')}</div>
    ${r.max > r.min ? `<h2>Días por semana</h2><div class="seg" id="st-days">${Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i).map(d => `<button data-d="${d}" aria-pressed="${days === d}">${d}</button>`).join('')}</div>` : ''}
    <h2>Semana actual</h2>
    <div class="row"><button class="btn ghost small" id="st-prev">← Anterior</button><button class="btn ghost small" id="st-next">Siguiente →</button></div>
    <div style="height:20px"></div>
    <button class="btn" id="st-save">Guardar</button><div class="gap"></div>
    <button class="btn danger" id="st-quit">Abandonar el plan</button>`, () => {
    bindSeg('st-lv', 'l', l => level = +l);
    bindSeg('st-days', 'd', d => days = +d);
    const move = d => { const p = getPlan(); p.week = Math.min(fam.weeks, Math.max(1, p.week + d)); setPlan(p); viewWeek = p.week; closeSheet(); renderPlans(); toast('Semana ' + p.week); };
    $('#st-prev').onclick = () => move(-1);
    $('#st-next').onclick = () => move(1);
    $('#st-save').onclick = () => {
      const p = getPlan();
      if (p.level !== level) p.log.push({ at: Date.now(), week: p.week, level });
      if (p.weekdays && p.weekdays.length !== days) delete p.weekdays; // vuelve al reparto por defecto
      p.level = level; p.days = days; setPlan(p); closeSheet(); renderPlans(); toast('Plan actualizado');
    };
    $('#st-quit').onclick = async () => {
      if (!(await askApp('Abandonar el plan', 'Se borrará el progreso del plan. Tu historial de entrenamientos se mantiene.', 'Abandonar', true))) return;
      setPlan(null); viewWeek = null; closeSheet(); renderPlans();
    };
  });
}

function reviewWeek(delta) {
  const p = getPlan(), fam = FAM[p.fam];
  const newLevel = Math.max(0, Math.min(3, p.level + delta));
  if (p.week >= fam.weeks) {
    const pd = PS.get('plansDone', []);
    pd.unshift({ fam: p.fam, file: p.file, startedAt: p.startedAt, finishedAt: Date.now(), sessions: Object.keys(p.done).length, level: p.level });
    PS.set('plansDone', pd); setPlan(null); viewWeek = null; renderPlans(); checkAwards(true);
    toast('¡Plan completado! Enhorabuena 🎉'); return;
  }
  if (newLevel !== p.level) p.log.push({ at: Date.now(), week: p.week + 1, level: newLevel });
  p.level = newLevel; p.week++; setPlan(p); viewWeek = p.week; renderPlans(); checkAwards(true);
  toast(delta > 0 ? `Subimos a nivel ${PLAN_LEVELS[newLevel]}` : delta < 0 ? `Bajamos a nivel ${PLAN_LEVELS[newLevel]}` : `Semana ${p.week}: mismo nivel`);
  pageScroller().scrollTo(0, 0);
}

function planDayWorkout(week, dayIdx) {
  const plan = getPlan(), fam = FAM[plan.fam];
  const { days, kept } = planWeekInfo(plan, week);
  const d = days[dayIdx]; if (!d) return null;
  const nth = kept.indexOf(dayIdx);
  return {
    kind: 'plan', fam: plan.fam, file: plan.file, level: plan.level, week, day: dayIdx,
    title: `Semana ${week} · ${nth >= 0 ? 'Día ' + (nth + 1) : 'Extra'}`,
    sub: `${fam.n} · Nivel ${PLAN_LEVELS[plan.level]}${plan.done[`${week}-${dayIdx}`] ? ' · ya hecho' : ''}`,
    rounds: d.rounds, warm: [], cool: []
  };
}
function openPlanDay(week, dayIdx) {
  const w = planDayWorkout(week, dayIdx); if (!w) return;
  openPreview(w, 'plans');
  renderSetup();
}
function markPlanDay(w, secs, skipped) {
  const p = getPlan();
  if (!p || p.file !== w.file) return false;
  p.done[`${w.week}-${w.day}`] = { at: Date.now(), secs, level: w.level, ...(skipped ? { skipped: true } : {}) };
  setPlan(p); return true;
}

/* ---------- Biblioteca de ejercicios ---------- */
const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let libObs = null;
function renderLib() {
  const q = norm($('#lib-q').value.trim());
  const ids = Object.keys(CATALOG).filter(id => id !== 'pause').sort((a, b) => CATALOG[a].n.localeCompare(CATALOG[b].n, 'es'));
  const list = q ? ids.filter(id => norm(CATALOG[id].n + ' ' + id).includes(q)) : ids;
  $('#lib-sub').innerHTML = `${ids.length} ejercicios.`;
  $('#lib-list').innerHTML = list.map(id => {
    const e = ex(id), names = Anim.fileNames(id, e.n);
    return `<button class="lib-card" data-id="${esc(id)}"><div class="mini"></div><b>${esc(e.n)}</b>
      <small>${e.t === 'x' ? partTags(e) : e.t === 's' ? 'Estiramiento' : 'Movilidad'}${UNI.has(id) ? ' · por lado' : ''}</small>
      <small class="fn"><code>${esc(names[0])}</code></small></button>`;
  }).join('') || '<div class="empty" style="grid-column:1/-1">Ningún ejercicio coincide.</div>';
  if (libObs) libObs.disconnect();
  libObs = 'IntersectionObserver' in window ? new IntersectionObserver(ents => ents.forEach(en => {
    if (!en.isIntersecting) return;
    const card = en.target; libObs.unobserve(card); mountLibCard(card);
  }), { rootMargin: '200px' }) : null;
  document.querySelectorAll('#lib-list .lib-card').forEach(c => libObs ? libObs.observe(c) : mountLibCard(c));
}
function mountLibCard(card) {
  const id = card.dataset.id, mini = card.querySelector('.mini');
  Anim.mount(mini, id);
  Anim.findMedia(id, ex(id).n).then(url => { if (url) card.querySelector('.fn').innerHTML = `<span class="own">✓ Usando tu archivo</span> ${esc(url)}`; });
}
$('#lib-q').oninput = () => renderLib();
$('#lib-list').onclick = e => { const c = e.target.closest('.lib-card'); if (c) { if (typeof openTec === 'function') openTec(c.dataset.id); else toast(ex(c.dataset.id).d); } };
$('#open-lib').onclick = () => show('lib');
$('#lib-back').onclick = () => show('coach');

/* ---------- Favoritos & historial ---------- */
function saveFav(w) { const f = PS.get('favs', []); f.unshift({ ...clone(w), savedAt: Date.now() }); PS.set('favs', f.slice(0, 50)); toast('Guardado'); }
const summaryLine = w => `${fmt(total(buildTimeline(w)))} min · ${LEVELS[w.level - 1]} · ${w.rounds.length} rondas`;
let favsOpen = false;
function renderFavs() {
  const f = PS.get('favs', []), el = $('#hist-favs'); if (!el) return;
  if (!f.length) { el.innerHTML = `<h2>Guardados</h2><p class="note">Aún no guardaste ninguno. Genera uno en el coach y toca ☆ Guardar.</p>`; return; }
  const list = favsOpen ? f : f.slice(0, 3);
  el.innerHTML = `<h2>Guardados</h2><div class="block">${list.map((w, i) => `<div class="hist"><div class="t"><b>${esc(title(w))}</b><small>${summaryLine(w)}</small></div>
    <button class="icon-btn" data-open="${i}" aria-label="Abrir"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5v14l12-7z"/></svg></button>
    <button class="icon-btn" data-del="${i}" aria-label="Borrar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button></div>`).join('')}</div>
    ${f.length > 3 ? `<button class="btn ghost small" id="fav-more">${favsOpen ? 'Ver menos' : 'Ver los ' + f.length}</button>` : ''}`;
}
$('#hist-favs').onclick = async e => {
  if (e.target.closest('#fav-more')) { favsOpen = !favsOpen; renderFavs(); return; }
  const f = PS.get('favs', []); const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
  if (o) openPreview(clone(f[+o.dataset.open]), 'hist');
  if (d) { if (!(await askApp('Borrar guardado', title(f[+d.dataset.del]), 'Borrar', true))) return; f.splice(+d.dataset.del, 1); PS.set('favs', f); renderFavs(); }
};
function renderHist() {
  const h = PS.get('history', []), wk = Date.now() - 7 * 864e5, thisWeek = h.filter(x => x.at > wk);
  $('#hist-sub').textContent = h.length ? `${h.length} ${h.length === 1 ? 'sesión' : 'sesiones'} de ${PROFILE.name}` : 'Tus sesiones aparecerán aquí.';
  $('#hist-stats').innerHTML = h.length ? `<div class="stat"><b>${thisWeek.length}</b><span>esta semana</span></div><div class="stat"><b>${Math.round(thisWeek.reduce((a, x) => a + x.secs, 0) / 60)}</b><span>min semana</span></div><div class="stat"><b>${Math.round(h.reduce((a, x) => a + x.secs, 0) / 60)}</b><span>min totales</span></div>` : '';
  $('#hist-awards').innerHTML = awardsHTML();
  renderFavs();
  $('#hist-list').innerHTML = h.length ? `<h2>Historial de sesiones</h2><div class="block">${h.map((x, i) => `<div class="hist"><div class="t" data-det="${i}"><b>${esc(title(x.w))}</b><small>${x.w.kind === 'plan' ? esc(FAM[x.w.fam]?.n || '') + ' · ' : ''}${dateStr(x.at)} · ${fmt(x.secs)} min${x.full ? '' : ' · incompleto'}${x.fb ? ' · ' + FB[x.fb].n.toLowerCase() : ''}${x.w.kind === 'test' && x.w.results && x.w.results.sq != null ? ` · ${x.w.results.sq}/${x.w.results.pu}/${x.w.results.ab}` : ''}${x.hr ? ` · <span class="hrs">♥ ${x.hr.avg}</span>` : ''}</small></div>
    <button class="icon-btn" data-rep="${i}" aria-label="Repetir"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"/></svg></button></div>`).join('')}</div>`
    : `<div class="empty">Completa tu primer entrenamiento.</div>`;
}
$('#hist-awards').onclick = e => { if (e.target.closest('#aw-all')) { awardsAll = !awardsAll; $('#hist-awards').innerHTML = awardsHTML(); return; } const a = e.target.closest('[data-aw]'); if (a) openAward(a.dataset.aw); };
$('#hist-list').onclick = e => {
  const dt = e.target.closest('[data-det]'); if (dt) { openHistDetail(+dt.dataset.det); return; }
  const r = e.target.closest('[data-rep]'); if (!r) return;
  const w = clone(PS.get('history', [])[+r.dataset.rep].w);
  if (w.kind === 'test') { openTestSetup(); return; }
  if (w.kind === 'reto') { openReto(w.reto); return; }
  if (w.kind === 'timer') { tmOpen(null, w.tm); return; }
  if (w.kind === 'db') { openDbStart(); return; }
  if (w.kind === 'abs') { if (w.ai) openAbAiStart(); else openAbStart(); return; }
  if (w.kind === 'plan') { w.warm = []; w.cool = []; }
  openPreview(w, 'hist');
};

/* ---------- Sesión a medias ---------- */
function renderResume() {
  const s = PS.get('session', null);
  const el = $('#resume');
  if (!s || Date.now() - s.savedAt > 48 * 3600e3) {
    if (s) PS.del('session'); el.innerHTML = '';
    // reto a medias (si no hay entrenamiento a medias)
    const r = PS.get('rsession', null);
    if (r && Date.now() - r.savedAt < 48 * 3600e3 && RETOS[r.key] && typeof resumeReto === 'function') {
      el.innerHTML = `<div class="banner"><div class="t"><b>${t('Reto a medias')}</b><small>${esc(RETOS[r.key].n)} · ${t('serie {0}', (r.set || 0) + 1)}</small></div>
        <button class="icon-btn" id="rs-x" aria-label="Descartar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <button class="btn" id="rs-go">Reanudar</button></div>`;
      $('#rs-go').onclick = () => { if (!resumeReto(r)) { toast(t('No se pudo retomar')); PS.del('rsession'); renderResume(); } };
      $('#rs-x').onclick = async () => { if (await askApp('Descartar reto', t('Se descartará el reto a medias.'), 'Descartar', true)) { PS.del('rsession'); renderResume(); } };
    }
    return;
  }
  const tl = buildTimeline(s.w);
  el.innerHTML = `<div class="banner"><div class="t"><b>Entrenamiento a medias</b><small>${esc(title(s.w))} · paso ${s.i + 1} de ${tl.length} · ${fmt(s.activeMs / 1000)} hechos</small></div>
    <button class="icon-btn" id="rs-x" aria-label="Descartar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <button class="btn" id="rs-go">Reanudar</button></div>`;
  $('#rs-go').onclick = () => startWorkout(s.w, s);
  $('#rs-x').onclick = async () => { if (await askApp('Descartar entrenamiento', 'Se descartará el entrenamiento a medias.', 'Descartar', true)) { PS.del('session'); renderResume(); } };
}

/* =========================================================
   Audio, voz y pantalla
   ========================================================= */
let AC = null, LAST_TAP = -1e9;
document.addEventListener('pointerdown', () => { LAST_TAP = performance.now(); }, true);
function beep(f = 880, ms = 140, vol = .25) {
  if (S.sound === 'silencio') return;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    // con el audio frenado (pantalla bloqueada, llamada) no se programa nada: si no, al volver sonaría todo junto
    // (justo después de un toque sí: el audio arranca en unos milisegundos y el pitido suena enseguida)
    if (AC.state !== 'running') { AC.resume().catch(() => {}); if (performance.now() - LAST_TAP > 1500) return; }
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + ms / 1000);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + ms / 1000 + .02);
  } catch (e) {}
}
let VOICE = null;
function pickVoice() { try { const v = speechSynthesis.getVoices(); VOICE = v.find(x => /^es[-_]ES/i.test(x.lang)) || v.find(x => /^es/i.test(x.lang)) || null; } catch (e) {} }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(t) {
  if (S.sound !== 'voz' || !('speechSynthesis' in window)) return;
  t = t.replace(/ · /g, ', ');
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = VOICE ? VOICE.lang : (LANG === 'es' ? 'es-ES' : 'en-US'); if (VOICE) u.voice = VOICE; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) {}
}
// Frases del entrenador
const NUM_WORDS = ['cero', 'uno', 'dos', 'tres'];
function nextWorkStep(i) { for (let j = i + 1; j < P.tl.length; j++) if (P.tl[j].k === 'work') return P.tl[j]; return null; }
function exPhrase(st) {
  if (!st) return '';
  const e = ex(st.ex);
  const what = st.reps || st.cnt ? `${st.reps || st.cnt} repeticiones` : `${st.dur} segundos${e.s ? ', por lado' : ''}`;
  return `${e.n}, ${what}`;
}
function announce(i, reason) {
  const s = P.tl[i], prev = P.tl[i - 1];
  // al acabar un tramo por tiempo o al tocar ✓: "¡Terminaste!" tras un ejercicio, "¡Comienza!" tras un descanso
  let pre = '';
  if (reason === 'auto' || reason === 'done') pre = prev && prev.k === 'work' ? '¡Terminaste! ' : '¡Comienza! ';
  if (s.k === 'work') {
    const e = ex(s.ex);
    const round = s.sec === 'Ronda' && s.i === 0 && s.R > 1 ? `Ronda ${s.r + 1} de ${s.R}. ` : '';
    const sec = s.sec !== 'Ronda' && s.i === 0 ? s.sec + '. ' : '';
    if (s.test) { say(pre + `Prueba: ${e.n}. Haz todas las que puedas en un minuto y cuéntalas.`); return; }
    say(pre + (pre && prev && prev.k === 'work' ? 'Ahora: ' : '') + sec + round + exPhrase(s) + (e.s && !s.reps ? '. Empieza por el lado derecho' : ''));
  } else if (s.k === 'prep') {
    say('Prepárate. Primero: ' + exPhrase(nextWorkStep(i)));
  } else {
    const nx = nextWorkStep(i);
    if (s.ask) { say(pre + '¿Cuántas hiciste? Anótalo. Siguiente: ' + ex(nx.ex).n); return; }
    const what = (s.k === 'roundrest' ? 'Ronda completada. ' : '') + (s.label === 'Descanso' || s.k === 'roundrest' ? `Descanso de ${s.dur} segundos.` : s.label + '.');
    say(pre + what + (nx && s.dur >= 10 ? ' Siguiente: ' + exPhrase(nx) : ''));
  }
}

/* ---------- Pantalla siempre encendida durante entrenamientos y retos ----------
   1) Wake Lock del navegador (se vuelve a pedir si el sistema lo suelta, p. ej. al volver de otra app).
   2) En iPhone, además, un video negro mudo de 2 KB en bucle (NOSLEEP_MP4): hasta iOS 18.4 el Wake Lock no funciona en las apps
      instaladas en la pantalla de inicio, y un video en reproducción evita que la pantalla se apague. */
let lock = null, nsv = null, WAKE_WANT = false;
// video negro de 16×16 px y 3 s (H.264, sin audio), embebido para no pasar por el service worker
const NOSLEEP_MP4 = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAObbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAC7gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAsV0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAC7gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAu4AAAAAAABAAAAAAI9bWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAeABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAAB6G1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAahzdGJsAAAAuHN0c2QAAAAAAAAAAQAAAKhhdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFUxhdmM2MC4zMS4xMDIgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAALmF2Y0MBQsAe/+EAFmdCwB7ZHsBEAAADAAQAAAMAUDxYuSABAAVoy4PEyAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAAAnIAAAJyAAAABhzdHRzAAAAAAAAAAEAAAAeAAAEAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAAeAAAAAQAAAIxzdHN6AAAAAAAAAAAAAAAeAAAChwAAAAsAAAALAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAACgAAAAoAAAAKAAAAFHN0Y28AAAAAAAAAAQAAA8sAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMAAAAAhmcmVlAAADs21kYXQAAAJzBgX//2/cRem95tlIt5Ys2CDZI+7veDI2NCAtIGNvcmUgMTY0IHIzMTA4IDMxZTE5ZjkgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxlZnQgMjAwMy0yMDIzIC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MCByZWY9MyBkZWJsb2NrPTE6LTM6LTMgYW5hbHlzZT0weDE6MHgxMTEgbWU9aGV4IHN1Ym1lPTcgcHN5PTEgcHN5X3JkPTIuMDA6MC43MCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0xNiBjaHJvbWFfbWU9MSB0cmVsbGlzPTEgOHg4ZGN0PTAgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTQgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MCB3ZWlnaHRwPTAga2V5aW50PTI1MCBrZXlpbnRfbWluPTEwIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NDAgcmM9Y3JmIG1idHJlZT0xIGNyZj0yMy4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4yMACAAAAADGWIhASznJigADijgAAAAAdBmjgJZzqAAAAAB0GaVAJZzqAAAAAGQZpgEs51AAAABkGagBLOdQAAAAZBmqASznUAAAAGQZrAEs51AAAABkGa4BLOdQAAAAZBmwASznUAAAAGQZsgEs51AAAABkGbQBLOdQAAAAZBm2ASznUAAAAGQZuAEs51AAAABkGboBLOdQAAAAZBm8ASznUAAAAGQZvgEs51AAAABkGaABLOdQAAAAZBmiASznUAAAAGQZpAEs51AAAABkGaYBLOdQAAAAZBmoASznUAAAAGQZqgEs51AAAABkGawBLOdQAAAAZBmuASznUAAAAGQZsAEs51AAAABkGbIBLOdQAAAAZBm0ASznUAAAAGQZtgEs51AAAABkGbgBHOdQAAAAZBm6AQznU=';
const NOSLEEP_WEBM = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAR+EU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEeTbuMU6uEHFO7a1OsggRo7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNjAuMTYuMTAwV0GNTGF2ZjYwLjE2LjEwMESJiECncAAAAAAAFlSua8GuAQAAAAAAADjXgQFzxYg+s603uGgm9pyBACK1nIN1bmSIgQCGhVZfVlA4g4EBI+ODhAX14QDgibCBELqBEJqBAhJUw2f8c3OgY8CAZ8iaRaOHRU5DT0RFUkSHjUxhdmY2MC4xNi4xMDBzc9ZjwItjxYg+s603uGgm9mfIoUWjh0VOQ09ERVJEh5RMYXZjNjAuMzEuMTAyIGxpYnZweGfIoUWjiERVUkFUSU9ORIeTMDA6MDA6MDMuMDAwMDAwMDAwAB9DtnVCw+eBAKOjgQAAgBACAJ0BKhAAEAAARwiFhYiFhIgCAgAMDWAA/v+rUICjlYEAZACxAQABEBAAGAAYWC/0AAgAAKOVgQDIALEBAAEQEAAYABhYL/QACAAAo5WBASwAsQEAARAQABgAGFgv9AAIAACjlYEBkACxAQABEBAAGAAYWC/0AAgAAKOVgQH0ALEBAAEQEAAYABhYL/QACAAAo5WBAlgAsQEAARAQABgAGFgv9AAIAACjlYECvACxAQABEBAUYABhYL/QACAAAKOVgQMgALEBAAEQEAAYABhYL/QACAAAo5WBA4QAsQEAARAQABgAGFgv9AAIAACjlYED6ACxAQABEBAAGAAYWC/0AAgAAKOVgQRMALEBAAEQEAAYABhYL/QACAAAo5WBBLAAsQEAARAQABgAGFgv9AAIAACjlYEFFACxAQABEBAAGAAYWC/0AAgAAKOVgQV4ALEBAAEQEAAYABhYL/QACAAAo5WBBdwAsQEAARAQABgAGFgv9AAIAACjlYEGQACxAQABEBAAGAAYWC/0AAgAAKOVgQakALEBAAEQEAAYABhYL/QACAAAo5WBBwgAsQEAARAQFGAAYWC/0AAgAACjlYEHbACxAQABEBAAGAAYWC/0AAgAAKOVgQfQALEBAAEQEAAYABhYL/QACAAAo5WBCDQAsQEAARAQABgAGFgv9AAIAACjlYEImACxAQABEBAAGAAYWC/0AAgAAKOVgQj8ALEBAAEQEAAYABhYL/QACAAAo5WBCWAAsQEAARAQABgAGFgv9AAIAACjlYEJxACxAQABEBAAGAAYWC/0AAgAAKOVgQooALEBAAEQEAAYABhYL/QACAAAo5WBCowAsQEAARAQABgAGFgv9AAIAACjlYEK8ACxAQABEBAAGAAYWC/0AAgAAKOVgQtUALEBAAEQEBRgAGFgv9AAIAAAHFO7a5G7j7OBALeK94EB8YIBn/CBAw==';
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function noSleepVideo(on) {
  if (on) {
    if (!nsv) {
      nsv = document.createElement('video');
      nsv.setAttribute('playsinline', ''); nsv.setAttribute('muted', ''); nsv.setAttribute('aria-hidden', 'true');
      nsv.muted = true; nsv.loop = true; nsv.src = nsv.canPlayType('video/mp4; codecs="avc1.42E01E"') ? NOSLEEP_MP4 : NOSLEEP_WEBM;
      nsv.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
      document.body.appendChild(nsv);
    }
    const p = nsv.play(); if (p && p.then) p.then(() => diag('pantalla:video', 'ok'), e => diag('pantalla:video', 'falló ' + (e && e.name)));
  } else if (nsv) nsv.pause();
}
/* Audio activo con la pantalla bloqueada (S.bgAudio, activado por defecto): lo mismo que usa el timer, ahora en
   entrenamientos y retos. Mantiene la app y su audio vivos con el teléfono bloqueado, así al desbloquear no queda
   muda; la pantalla de bloqueo muestra el ejercicio con pausa y siguiente. Pausa la música de otras apps. */
const bgOn = () => S.bgAudio !== false && S.tmBg !== false;
function bgHandlers() {
  if (typeof TP !== 'undefined' && TP.running) return { play: () => tmPause(false), pause: () => tmPause(true), next: tmSkip, prev: tmPrev };
  if (typeof RP !== 'undefined' && $('#rplayer') && !$('#rplayer').classList.contains('hidden')) return { play: () => { if (RP.paused) { closeSheet(); rResume(); } }, pause: () => { if (!RP.paused) rPause(); }, next: null, prev: null };
  if (P.running) return { play: () => { if (P.paused) togglePause(); }, pause: () => { if (!P.paused) togglePause(); }, next: () => skipNow(), prev: () => { if (P.i > 0) step(P.i - 1); } };
  return null;
}
async function wake(on) {
  WAKE_WANT = !!on;
  try { if (on && bgOn()) { const h = bgHandlers(); if (h && !BG_KEEP) bgAudio(true, h); } else if (!on && BG_KEEP) bgAudio(false); } catch (e) {}
  try {
    if (on && 'wakeLock' in navigator) {
      if (!lock || lock.released) {
        lock = await navigator.wakeLock.request('screen'); diag('pantalla:lock', 'ok');
        lock.addEventListener('release', () => { diag('pantalla:lock', 'soltado' + (WAKE_WANT ? ' (se quería)' : '')); if (WAKE_WANT && document.visibilityState === 'visible') setTimeout(() => wake(true), 400); });
      }
    } else if (!on && lock) { const l = lock; lock = null; await l.release(); }
  } catch (e) { diag('pantalla:lock', 'falló ' + (e && e.name)); }
  diag('pantalla', on ? 'encender' : 'apagar');
  if (IOS || !('wakeLock' in navigator)) noSleepVideo(on);
}
// si algo lo cortó (otra app, una llamada), el siguiente toque en la pantalla lo vuelve a activar
document.addEventListener('touchend', () => { if (WAKE_WANT && ((nsv && nsv.paused && IOS) || (lock && lock.released))) wake(true); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && WAKE_WANT) wake(true); });

/* =========================================================
   Reproductor
   ========================================================= */
const P = { tl: [], i: 0, endAt: 0, remain: 0, stepMs: 0, paused: false, running: false, timer: null, lastSec: null, half: false, startedAt: 0, activeMs: 0, last: 0, lastSave: 0, w: null };
const ICON_PAUSE = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const ICON_PLAY = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const ICON_DONE = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const SOUND_MODES = { voz: 'Voz y pitidos', pitidos: 'Solo pitidos', silencio: 'Silencio' };
// botón de sonido del reproductor y del reto: voz y pitidos → solo pitidos → silencio
function voiceIcon() {
  const spk = '<path d="M4 9v6h4l5 4V5L8 9z"/>';
  const svg = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + spk +
    (S.sound === 'voz' ? '<path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>' : S.sound === 'pitidos' ? '<path d="M16 10.5a2 2 0 0 1 0 3"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>') + '</svg>';
  ['#p-voice', '#rp-voice', '#tp-voice'].forEach(id => { const b = $(id); if (!b) return; b.innerHTML = svg; b.setAttribute('aria-label', 'Sonido: ' + SOUND_MODES[S.sound]); });
}
function cycleSound() {
  S.sound = S.sound === 'voz' ? 'pitidos' : S.sound === 'pitidos' ? 'silencio' : 'voz'; S.voice = S.sound === 'voz'; save(); voiceIcon();
  if (S.sound !== 'voz') { try { speechSynthesis.cancel(); } catch (e) {} try { if (typeof vStop === 'function') vStop(); } catch (e) {} }
  toast(SOUND_MODES[S.sound]); if (S.sound === 'voz') say('Voz activada'); else if (S.sound === 'pitidos') beep(880, 120, .2);
}
const cur = () => P.tl[P.i];

function startWorkout(w, resume) {
  diag('entrenar:empezar', (w && (w.kind || '') + ' ' + (w.title || '')) + (resume ? ' (retomado)' : ''));
  if (!resume) w = applyAvoid(w);
  P.fromView = currentView === 'preview' ? previewFrom : currentView;
  P.w = clone(w); P.tl = buildTimeline(P.w); P.running = true; P.animId = null;
  P.startedAt = resume ? resume.startedAt : Date.now();
  P.activeMs = resume ? resume.activeMs : 0;
  P.hr = resume && resume.hr ? resume.hr : []; P.pauses = resume ? resume.pauses || 0 : 0;
  P.log = resume && resume.log ? resume.log : []; P.logOpen = null; P.skips = resume && resume.skips ? resume.skips : [];
  P.tc = resume && resume.tc ? resume.tc : {}; P.tcEdit = null;   // repeticiones contadas en ejercicios por tiempo (opcional)
  try { P.pace = buildPaces(); (P.log || []).forEach(r => { if (r[1] && !r[2] && !r[5]) paceAdd(P.pace, r[0], r[1], r[3] / 1000); }); } catch (e) { P.pace = {}; }
  if (typeof hrUI === 'function') hrUI();
  P.last = performance.now(); P.lastSave = 0;
  beep(660, 60, .12); // desbloquea el audio en iOS
  $('#player').classList.remove('hidden'); document.body.style.overflow = 'hidden';
  voiceIcon(); wake(true);
  if (resume) {
    P.paused = true; step(Math.min(resume.i, P.tl.length - 1), true);
    const s = cur();
    if (s.reps) P.stepMs = resume.stepMs || 0; else P.remain = Math.max(1000, resume.remain || stepDur(s) * 1000);
    render(); toast('Toca ▶ para continuar');
  } else { P.paused = false; step(0, false, 'start'); }
  clearInterval(P.timer); P.timer = setInterval(tick, 100);
  saveSession();
}
// registro de cada ejercicio hecho: [id, repeticiones, segundos previstos, ms reales]
$('#p-easy').onclick = e => { e.stopPropagation(); makeEasier(); };
$('#p-side').addEventListener('click', e => {
  if (e.target.closest('#p-more')) { e.stopPropagation(); moreTime(); }
  else if (e.target.closest('#p-go-next')) { e.stopPropagation(); autoNext(); }
  else if (e.target.closest('#p-skiprest')) { e.stopPropagation(); restTo3(); }
  else if (e.target.closest('#p-rest10')) { e.stopPropagation(); restMore(); }
  else if (e.target.closest('#p-cnt-open')) { e.stopPropagation(); P.tcEdit = tcPrev(); paint(); const i = $('#p-cnt'); if (i) i.focus(); }
  else if (e.target.closest('#p-cnt-ok')) { e.stopPropagation(); P.tcEdit = null; paint(); }
  else if (e.target.closest('[data-ca]')) { e.stopPropagation(); const j = tcPrev(), i = $('#p-cnt'); if (j < 0 || !i) return; tcSet(j, (+i.value || 0) + +e.target.closest('[data-ca]').dataset.ca); i.value = P.tc[j].n; }
  else if (e.target.closest('.cntbox')) e.stopPropagation();
});
$('#p-side').addEventListener('input', e => { if (e.target.id !== 'p-cnt') return; const j = tcPrev(); if (j >= 0) tcSet(j, e.target.value === '' ? '' : +e.target.value); });
$('#p-swap').onclick = e => { e.stopPropagation(); const s = cur(); if (!s) return; const id = s.k === 'work' ? s.ex : s.next, to = swapOf(id); if (to) swapEx(id, to); };
function logClose() {
  const o = P.logOpen; P.logOpen = null; if (!o) return;
  const s = P.tl[o.i]; if (!s) return;
  const ms = Math.round(P.activeMs - o.at); if (ms < 1500) return;
  const gr = s.cnt ? Math.min(s.cnt, Math.floor(ms / 1000 / s.pace + 0.25)) : 0;
  const row = s.kg != null ? [s.ex, s.reps || 0, s.dur || 0, ms, s.kg] : s.cnt ? [s.ex, gr, 0, ms] : [s.ex, s.reps || 0, s.dur || 0, ms];
  if (o.auto) { row[4] = s.kg != null ? s.kg : null; row[5] = 1; }   // pasó solo o con «pasar al siguiente»: no cuenta para el ritmo
  (P.log = P.log || []).push(row);
  if (!o.auto && s.reps && P.pace) paceAdd(P.pace, s.ex, s.reps, ms / 1000);
}

/* ---------- Ritmo por ejercicio y paso automático ---------- */
// Con cada serie por repeticiones se guarda cuánto tardaste. Con 3 o más series de un ejercicio se calcula
// tu ritmo (segundos por repetición, mediana de las últimas 8). Cuando pasa el tiempo esperado,
// avisa «Siguiente ejercicio en 10 segundos» y pasa solo; «+10 s» da más tiempo y «Pasar» avanza ya.
const PACE_MIN = 3;
const paceKey = id => (id || '').replace(/_(l|r)$/, '');
function paceAdd(m, id, reps, secs) {
  if (!reps || !secs) return; const v = secs / reps; if (v < 0.6 || v > 12) return;   // descarta toques olvidados o dobles
  const k = paceKey(id); (m[k] = m[k] || []).push(v);
}
function buildPaces() {
  const m = {}, H = PS.get('history', []).slice(0, 300).reverse();   // de la más vieja a la más nueva
  H.forEach(x => {
    if (x.log) x.log.forEach(r => { if (r[1] && !r[2] && !r[5]) paceAdd(m, r[0], r[1], r[3] / 1000); });
    else if (x.w && x.w.kind === 'reto' && x.w.times && !x.w.pre && typeof RETOS !== 'undefined' && RETOS[x.w.reto]) (x.w.sets || []).forEach((n, i) => { const t = x.w.times[i]; if (t) paceAdd(m, RETOS[x.w.reto].ex, n, t); });
  });
  return m;
}
const median = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; };
function paceOf(id, m) { const a = (m || {})[paceKey(id)]; return a && a.length >= PACE_MIN ? median(a.slice(-8)) : 0; }
// segundos esperados para la serie actual (0 si todavía no hay datos suficientes)
function expectedSecs(s) {
  if (S.autoNext === false || !s || s.k !== 'work' || !s.reps || s.soft || s.test || s.ask || !P.pace) return 0;
  const p = paceOf(s.ex, P.pace); return p ? Math.max(8, Math.round(s.reps * p)) : 0;
}
function autoTick(s) {
  const exp = expectedSecs(s); if (!exp) return;
  if (!P.autoAt) {
    if (P.stepMs >= exp * 1000) { P.autoAt = P.stepMs + 10000; P.autoLast = null; beep(660, 160, .18); say('Siguiente ejercicio en 10 segundos.'); setSide(''); }
    return;
  }
  const left = Math.ceil((P.autoAt - P.stepMs) / 1000);
  if (left !== P.autoLast) { P.autoLast = left; if (left <= 3 && left >= 1) { beep(left === 1 ? 880 : 740, 110, S.sound === 'voz' ? .1 : .22); say(NUM_WORDS[left]); } }
  if (P.stepMs >= P.autoAt) autoNext();
}
function autoNext() { if (P.logOpen) P.logOpen.auto = true; step(P.i + 1, false, 'auto'); }
// «Saltar pausa» / «Empezar ya»: no salta, deja 3 s y sigue la cuenta normal (3, 2, 1) para acomodarse;
// si ya quedan 3 s o menos, pasa directo
function restTo3() {
  const s = cur(); if (!s || s.k === 'work' || s.reps) return;
  const rem = P.paused ? P.remain : P.endAt - performance.now();
  if (rem <= 3000) { step(P.i + 1, false, 'auto'); return; }
  P.paused = false; P.remain = 3000; P.endAt = performance.now() + 3000; P.lastSec = null;
  render(); saveSession();
}
// +10 s a la pausa actual (el paso se alarga para que el anillo y la barra sigan bien)
function restMore() {
  const s = cur(); if (!s || s.k === 'work' || s.reps) return;
  s.dur += 10;
  if (P.paused) P.remain += 10000; else { P.endAt += 10000; P.remain = P.endAt - performance.now(); }
  P.lastSec = null; beep(523, 90, .15); paint(); saveSession();
}
// nombre del ejercicio: si ocupa más de una línea se achica (hasta que entre en dos, sin cortar palabras si se puede)
function fitName(el) {
  if (!el) return; el.style.fontSize = '';
  if (!el.offsetParent || !el.textContent) return;
  const lines = () => { const cs = getComputedStyle(el); return Math.round(el.clientHeight / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * .95)); };
  const broken = () => { return [...el.textContent.split(/\s+/)].some(w => { const s = document.createElement('span'); s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:inherit;text-transform:inherit;letter-spacing:inherit'; s.textContent = w; el.appendChild(s); const wide = s.offsetWidth > el.clientWidth + 1; s.remove(); return wide; }); };
  if (lines() < 2) return;
  let fs = parseFloat(getComputedStyle(el).fontSize) * .72; const min = 18;
  el.style.fontSize = fs + 'px';
  while (fs > min && (lines() > 2 || broken())) { fs = Math.max(min, fs * .9); el.style.fontSize = fs + 'px'; }
}
addEventListener('resize', () => { if (P.running) fitName($('#p-name')); });
function moreTime() { if (!P.autoAt) return; P.autoAt += 10000; P.autoLast = null; beep(523, 90, .15); toast('+10 segundos'); setSide(''); }
// el panel bajo el número se reescribe solo si cambia (si no, los botones no se pueden tocar)
/* ---------- Repeticiones en ejercicios por tiempo (opcional) ----------
   En el descanso que sigue a un ejercicio por tiempo aparece «¿Cuántas hiciste?»: si se anota, queda en P.tc
   ({ índice del paso: { ex, n } }); si no, todo sigue igual. Al terminar se puede completar o ver en una tabla. */
const timedStep = s => !!(s && s.k === 'work' && !s.reps && !s.cnt && !s.soft && !s.test && s.dur > 0);
function tcPrev() { const s = cur(); if (!s || s.k === 'work' || s.k === 'prep') return -1; const j = P.i - 1; return timedStep(P.tl[j]) ? j : -1; }
function tcSet(j, n) {
  if (n === '' || n == null || isNaN(n)) delete P.tc[j];
  else P.tc[j] = { ex: P.tl[j].ex, n: Math.max(0, Math.min(999, n | 0)), dur: P.tl[j].dur };
  saveSession();
}
function setSide(h) { const el = $('#p-side'); if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } }
function step(i, silent, reason) {
  logClose();
  P.i = i;
  try { const s0 = P.tl[i]; if (s0) bgMeta(s0.k === 'work' ? ex(s0.ex).n : s0.k === 'prep' ? t('Prepárate') : t('Descanso'), title(P.w), s0.dur); } catch (e) {}
  if (P.tl[i] && P.tl[i].k === 'work' && !P.tl[i].soft) P.logOpen = { i, at: P.activeMs };
  if (i >= P.tl.length) { finish(true, reason); return; }
  const s = cur();
  P.tcEdit = null;
  P.stepMs = 0; P.remain = s.reps ? 0 : s.dur * 1000; P.endAt = performance.now() + P.remain; P.lastSec = null; P.repDone = null; P.half = false; P.sw = 0; P.autoAt = 0; P.autoLast = null;
  render(); saveSession();
  if (silent) return;
  if (s.k === 'work') beep(1046, 320, S.sound === 'voz' ? .16 : .3);
  else if (s.k !== 'prep') beep(523, 320, S.sound === 'voz' ? .14 : .25);
  announce(i, reason);
}
function tick() {
  const now = performance.now(), dt = now - P.last; P.last = now;
  if (!P.running || P.paused) return;
  P.activeMs += dt;
  const s = cur();
  if (s.reps) { P.stepMs += dt; autoTick(s); if (P.i < P.tl.length && cur() === s) paint(); }
  else {
    // cambio de lado: el reloj del ejercicio queda quieto mientras dura la pausa
    if (P.sw > 0) { P.sw -= dt; P.endAt += dt; if (P.sw <= 0) { P.sw = 0; beep(1046, 260, S.sound === 'voz' ? .16 : .3); } }
    const rem = P.endAt - now;
    if (rem <= 0) { step(P.i + 1, false, 'auto'); return; }
    P.remain = rem;
    const sec = Math.ceil(rem / 1000);
    if (sec !== P.lastSec) {
      P.lastSec = sec;
      if (sec <= 3 && sec >= 1 && s.dur >= 5 && !s.cnt) { beep(sec === 1 ? 880 : 740, 110, S.sound === 'voz' ? .1 : .22); say(sec === 1 && s.k === 'work' ? 'Último.' : NUM_WORDS[sec]); }
      // en descansos largos, aviso a 10 s del final para ponerse en posición
      else if (sec === 10 && (s.k === 'rest' || s.k === 'roundrest') && s.dur >= 20) { const v = S.sound === 'voz' ? .1 : .2; beep(660, 160, v); setTimeout(() => beep(660, 160, v), 220); say('10 segundos. Prepárate.'); }
      if (s.k === 'work' && !s.soft && !s.cnt && s.dur >= 30 && sec === Math.round(s.dur / 2) && !ex(s.ex).s) say('¡Mitad!');
    }
    if (s.cnt) {
      const done = Math.min(s.cnt, Math.floor((s.dur * 1000 - rem) / 1000 / s.pace));
      if (done !== P.repDone) { if (P.repDone != null && done > P.repDone && S.abTick !== false && done < s.cnt) beep(1320, 40, .07); P.repDone = done;
        const left = s.cnt - done; if (left === 10 && s.cnt >= 16) say('Faltan diez.'); }
    }
    if (s.k === 'work' && ex(s.ex).s && !P.half && rem <= s.dur * 500) { P.half = true; beep(988, 200, .25); say('Cambia de lado'); if (sideGap()) P.sw = sideGap() * 1000; mountPlayerAnim(s); }
    paint();
  }
  if (now - P.lastSave > 3000) saveSession();
}
function saveSession() {
  if (!P.running) return;
  P.lastSave = performance.now();
  PS.set('session', { w: P.w, i: P.i, remain: P.remain, stepMs: P.stepMs, activeMs: P.activeMs, startedAt: P.startedAt, savedAt: Date.now(), hr: P.hr, pauses: P.pauses, log: P.log, skips: P.skips, tc: P.tc });
}
// versión más fácil de cada ejercicio (se puede cambiar en pleno entrenamiento)
const EASIER = {
  push_ups: 'knee_push_ups', wide_push_ups: 'wide_knee_push_ups', narrow_push_ups: 'narrow_knee_push_ups', stagger_push_ups: 'knee_stagger_push_ups',
  side_to_side_push_ups: 'knee_side_to_side_push_ups', push_up_shoulder_taps: 'knee_push_up_shoulder_taps', push_up_side_planks: 'knee_push_up_side_planks',
  up_down_push_ups: 'knee_up_down_push_ups', up_downs: 'knee_up_downs', commander_push_ups: 'up_downs', narrow_to_wide_push_ups: 'knee_plyo_push_ups',
  knee_plyo_push_ups: 'knee_push_ups', limb_raise_push_ups: 'push_ups', alligator_push_ups: 'push_ups', push_up_jacks: 'push_ups', pike_push_ups: 'plank_to_down_dog',
  knee_push_ups: 'inclined_wall_push_ups', wide_knee_push_ups: 'inclined_wall_push_ups', narrow_knee_push_ups: 'inclined_wall_push_ups',
  high_side_plank: 'mod_high_side_plank', low_side_plank: 'mod_low_side_plank', low_side_plank_leg_lifts: 'mod_low_side_plank_lifts', side_star_plank: 'high_side_plank',
  jump_squats: 'squats', '180_jump_squats': 'jump_squats', forward_jump_squats: 'jump_squats', butt_kicker_jump_squats: 'jump_squats', plie_jump_squats: 'plie_squats',
  squat_jacks: 'squats', squat_stars: 'jump_squats', squat_to_high_knee_jumps: 'squat_to_high_knee', frog_squats: 'squats',
  jump_lunges: 'backward_lunges', lunge_high_knee_jumps: 'lunge_to_high_knee', scissor_switch: 'backward_lunges', pendulum_lunges: 'backward_lunges', walking_lunges: 'backward_lunges',
  '6_count_burpees': '4_count_burpees', flat_out_burpees: '4_count_burpees', flat_out_burpee_tuck_jumps: 'flat_out_burpees', ultimate_burpees: '6_count_burpees', '4_count_burpees': 'beginner_burpees',
  jumping_jacks: 'mod_jumping_jacks', star_jacks: 'jumping_jacks', clap_jacks: 'jumping_jacks', tuck_jumps: 'jump_squats', high_knees: 'walking_high_knees', wide_high_knees: 'walking_high_knees',
  rockstars: 'jump_squats', inchworm_tuck_jumps: 'inchworms', high_plank_jumping_jacks: 'high_plank_jacks', high_plank_jacks: 'high_plank',
  v_ups: 'single_leg_v_up', single_leg_v_up: 'crunches', wide_legged_v_ups: 'v_ups', sit_ups: 'crunches', straight_leg_bicycle_crunches: 'bicycle_crunches',
  russian_twist_hard: 'russian_twist_easy', knee_tuck_crunches: 'reverse_crunches', leg_raises: 'reverse_crunches', sl_crab_bridge: 'crab_bridge', single_leg_bridge: 'bridge', marching_wall_sit: 'wall_sit'
};
const fmtKg = k => (Math.round(k * 10) / 10).toLocaleString(LOC);
// versión más difícil: la inversa de EASIER (si hay varias, la de menor nivel; sin saltos si así se pidió)
function harderOf(id, noJump) {
  const b = (id || '').replace(/_(l|r)$/, '');
  let c = Object.keys(EASIER).filter(k => EASIER[k] === b && CATALOG[k]);
  if (noJump) { const nj = c.filter(k => !CATALOG[k].j); if (nj.length) c = nj; }
  c.sort((x, y) => (CATALOG[x].lv || 1) - (CATALOG[y].lv || 1));
  return c[0] || null;
}
const easierOf = id => { const b = (id || '').replace(/_(l|r)$/, ''); const e = EASIER[b]; return e && CATALOG[e] ? e : null; };
// cambia el ejercicio por su versión más fácil en lo que queda del entrenamiento (y en la sesión guardada)
function makeEasier() {
  const s = cur(); if (!s) return;
  const id = s.k === 'work' ? s.ex : s.next, easy = easierOf(id); if (!easy) return;
  swapEx(id, easy);
}
function swapEx(id, to) {
  const swap = o => JSON.parse(JSON.stringify(o).split(`"${id}"`).join(`"${to}"`));
  P.tl = P.tl.map((st, i) => i < P.i ? st : swap(st));
  P.w = swap(P.w);
  // sin mancuerna no hay peso
  if (!isDbEx(to)) { P.tl.forEach((st, i) => { if (i >= P.i && st.ex === to) st.kg = 0; }); (P.w.items || []).forEach(it => { if (it.id === to) it.kg = 0; }); }
  P.animId = null; render(); saveSession();
  toast('Cambiado a ' + ex(to).n); say(ex(to).n);
}
// mismo movimiento con o sin mancuerna
const DB_SWAP = {
  db_goblet_squat: 'squats', db_floor_press: 'push_ups', db_row: 'superman_pull', db_rdl: 'single_leg_deadlift', db_lunge: 'backward_lunges',
  db_shoulder_press: 'pike_push_ups', db_curl: 'superman_pull', db_hammer_curl: 'superman_pull', db_lateral_raise: 'arm_circles_forward',
  db_triceps_ext: 'triceps_dip', db_thruster: 'overhead_squats', db_calf_raise: 'calf_raises'
};
const BW_SWAP = {
  squats: 'db_goblet_squat', plie_squats: 'db_goblet_squat', narrow_squats: 'db_goblet_squat', pulsing_squats: 'db_goblet_squat',
  push_ups: 'db_floor_press', knee_push_ups: 'db_floor_press', wide_push_ups: 'db_floor_press', wide_knee_push_ups: 'db_floor_press', inclined_wall_push_ups: 'db_floor_press',
  superman_pull: 'db_row', single_leg_deadlift: 'db_rdl', bridge: 'db_rdl', backward_lunges: 'db_lunge', forward_lunges: 'db_lunge', walking_lunges: 'db_lunge',
  pike_push_ups: 'db_shoulder_press', triceps_dip: 'db_triceps_ext', narrow_push_ups: 'db_triceps_ext', narrow_knee_push_ups: 'db_triceps_ext',
  calf_raises: 'db_calf_raise', overhead_squats: 'db_thruster', arm_circles_forward: 'db_lateral_raise', arm_circles_backward: 'db_lateral_raise'
};
const isDbEx = id => /^db_/.test(id || '');
const hasDumbbells = () => !!S.useDb || (typeof getDumb === 'function' && !!getDumb()) || (P.w && (P.w.db || P.w.kind === 'db'));
const swapOf = id => { const b = (id || '').replace(/_(l|r)$/, ''); const t = isDbEx(b) ? DB_SWAP[b] : hasDumbbells() ? BW_SWAP[b] : null; return t && CATALOG[t] ? t : null; };
// tocar la descripción del ejercicio la lee en voz alta (cómo se hace, técnica y error a evitar)
$('#p-cue').onclick = e => { const id = e.currentTarget.dataset.ex; if (id && typeof sayInfo === 'function') sayInfo(id, false); };
function render() {
  const s = cur(); if (!s) return;
  $('#player').className = 'player ' + s.k;
  let phase, name, cue = '', meta;
  if (s.k === 'work') { const e = ex(s.ex); phase = s.kg ? `${fmtKg(s.kg)} kg · serie ${s.set + 1} de ${s.S}` : s.sec === 'Ronda' ? '¡Dale!' : s.sec; name = e.n; cue = e.d; }
  else { phase = (s.k === 'prep' ? 'Prepárate' : s.label) + (s.next ? ' · siguiente' : ''); name = s.next ? ex(s.next).n : ''; cue = s.next ? ex(s.next).d : ''; }
  // técnica: en el trabajo, la clave principal; en el descanso, las claves y el error a evitar del que viene
  try { const T = typeof tecOf === 'function' && tecOf(s.k === 'work' ? s.ex : s.next); if (T && cue) cue += s.k === 'work' ? '\n✓ ' + t(T.k[0]) : '\n' + T.k.slice(0, 2).map(k => '✓ ' + t(k)).join('\n') + '\n✗ ' + t('Evita:') + ' ' + t(T.e); } catch (e) {}
  $('#p-phase').textContent = phase; $('#p-name').textContent = name; $('#p-cue').textContent = cue; fitName($('#p-name'));
  $('#p-cue').dataset.ex = (s.k === 'work' ? s.ex : s.next) || '';
  const eid = s.k === 'work' ? s.ex : s.next, easy = !s.ask && easierOf(eid);
  $('#p-easy').classList.toggle('hidden', !easy);
  const tgtStep = s.k === 'work' ? s : P.tl.slice(P.i + 1).find(x => x.k === 'work');
  const sw = !s.ask && P.w.kind !== 'test' && !(tgtStep && tgtStep.soft) && swapOf(eid);
  $('#p-swap').classList.toggle('hidden', !sw);
  if (sw) $('#p-swap').innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg> ${isDbEx(sw) ? 'Con mancuerna' : 'Sin mancuerna'}: ${esc(ex(sw).n)}`;
  if (easy) $('#p-easy').innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg> Más fácil: ${esc(ex(easy).n)}`;
  meta = s.r != null ? `Ronda <b>${s.r + 1}/${s.R}</b>${s.k === 'work' ? ` · Ejercicio <b>${s.i + 1}/${s.N}</b>` : ''}` : (s.sec ? `${s.sec} <b>${s.i + 1}/${s.N}</b>` : '&nbsp;');
  if (s.metaTxt) meta = s.metaTxt;
  else if (s.k !== 'work' && s.next && P.w.kind === 'db') { const nx = P.tl.slice(P.i + 1).find(x => x.k === 'work'); if (nx) meta = nx.metaTxt; }
  $('#p-meta').innerHTML = meta;
  // recuadro inferior: el próximo ejercicio; en el último solo «Último»; si después vienen los estiramientos, «Siguiente: Estiramiento»
  let nx = `<span>Restante aprox.</span><b id="p-left"></b>`;
  if (s.k === 'work') {
    const nw = P.tl.slice(P.i + 1).find(x => x.k === 'work');
    if (!nw) nx = '<b class="solo">Último</b>';
    else if (nw.sec === 'Estiramientos' && s.sec !== 'Estiramientos') nx = '<span>Siguiente</span><b>Estiramiento</b>';
    else nx = `<span>Siguiente</span><b>${esc(ex(nw.ex).n)}</b>`;
  }
  $('#p-next').innerHTML = nx;
  $('#p-ring').classList.toggle('reps', !!s.reps);
  if (s.ask) {
    const tt = TESTS.find(x => x.key === s.ask), v = P.w.results[s.ask] ?? '';
    $('#p-side').dataset.h = 'ask'; $('#p-side').innerHTML = `<div class="ask"><span>${tt.n}:</span><button data-a="-1" aria-label="Menos">−</button><input id="p-ask" type="number" inputmode="numeric" min="0" max="300" value="${v}" placeholder="0"><button data-a="1" aria-label="Más">+</button></div>`;
    const inp = $('#p-ask');
    const setV = v2 => { P.w.results[s.ask] = Math.max(0, Math.min(300, v2 | 0)); inp.value = P.w.results[s.ask]; saveSession(); };
    inp.oninput = () => { if (inp.value !== '') setV(+inp.value); };
    $('#p-side').querySelectorAll('[data-a]').forEach(b => b.onclick = () => setV((+inp.value || 0) + +b.dataset.a));
  }
  const animId = s.k === 'work' ? s.ex : s.next;
  mountPlayerAnim(s);
  Anim.setPaused($('#p-anim'), P.paused && !s.reps);
  $('#p-play').innerHTML = s.reps ? ICON_DONE : (P.paused ? ICON_PLAY : ICON_PAUSE);
  $('#p-play').setAttribute('aria-label', s.reps ? 'Hecho' : (P.paused ? 'Continuar' : 'Pausa'));
  paint();
}
// animación del reproductor; en ejercicios por lado, la versión de cada lado si existe (cambia a la mitad)
function mountPlayerAnim(s) {
  const animId = s.k === 'work' ? s.ex : s.next; if (!animId) return;
  const side = s.k === 'work' && !s.reps && ex(s.ex).s ? (P.half ? 'L' : 'R') : '', key = animId + side;
  if (P.animId !== key) { P.animId = key; Anim.mount($('#p-anim'), animId, { label: true, side }); }
}
function paint() {
  const s = cur(); if (!s) return;
  const tot = total(P.tl), before = P.tl.slice(0, P.i).reduce((a, x) => a + stepDur(x), 0);
  let el;
  if (s.reps) {
    $('#p-num').innerHTML = `${s.reps}<small>${fmt(P.stepMs / 1000)}${P.paused ? ' · pausa' : ''}</small>`;
    el = before + Math.min(stepDur(s), P.stepMs / 1000);
  } else {
    const rem = Math.max(0, P.remain), sec = Math.ceil(rem / 1000);
    // en el último segundo de un ejercicio dice «Último»
    const last = s.k === 'work' && sec === 1 && s.dur >= 5 && !s.cnt;
    if (s.cnt) { const left = Math.max(0, s.cnt - Math.floor((s.dur * 1000 - rem) / 1000 / s.pace)); $('#p-num').innerHTML = `${left}<small>${t(left === 1 ? 'rep. queda' : 'reps quedan')}</small>`; $('#p-num').classList.remove('word'); }
    else if (P.sw > 0 && s.k === 'work') { $('#p-num').innerHTML = `${Math.ceil(P.sw / 1000)}<small>s</small>`; $('#p-num').classList.remove('word'); }
    else { $('#p-num').textContent = last ? 'Último' : sec; $('#p-num').classList.toggle('word', last); }
    $('#p-arc').style.strokeDashoffset = 289.03 * (1 - rem / (s.dur * 1000));
    el = before + (s.dur - rem / 1000);
  }
  $('#p-bar').style.width = (el / tot * 100) + '%';
  const l = $('#p-left'); if (l) l.textContent = fmt(tot - el);
  const e = s.k === 'work' && ex(s.ex);
  if (s.ask) { /* el campo del número se dibuja una vez en render() */ }
  else if (s.test) setSide('<span class="side">Cuenta tus repeticiones</span>');
  else if (s.reps && P.autoAt) {
    const left = Math.max(0, Math.ceil((P.autoAt - P.stepMs) / 1000));
    const el = $('#p-auto-n'); if (el && $('#p-side').dataset.h) el.textContent = left;
    if (!el) setSide(`<div class="autonx"><span class="side">Siguiente ejercicio en <b id="p-auto-n">${left}</b> s</span><div class="autonx-b"><button class="btn ghost small" id="p-more">+10 s · más tiempo</button><button class="btn small" id="p-go-next">Pasar al siguiente</button></div></div>`);
  }
  else if (s.reps) { const exp = expectedSecs(s); setSide(`<span class="side">Toca ✓ al terminar${exp ? ` · tu ritmo: ~${fmt(exp)}` : ''}</span>`); }
  // en cualquier pausa (inicio, descansos, entre calentamiento y estiramientos) se puede pasar directo al siguiente
  else if (s.k !== 'work') {
    const j = tcPrev(), rb = `<div class="restb"><button class="btn ghost small skiprest" id="p-rest10" aria-label="Sumar 10 segundos">+10 s</button><button class="btn ghost small skiprest" id="p-skiprest">${s.k === 'prep' ? 'Empezar ya' : 'Saltar pausa'} <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button></div>`;
    let cb = '';
    if (j >= 0 && P.tcEdit === j) cb = `<div class="ask cntbox"><span>${esc(ex(P.tl[j].ex).n)}:</span><button data-ca="-1" aria-label="Menos">−</button><input id="p-cnt" type="number" inputmode="numeric" min="0" max="999" placeholder="0"><button data-ca="1" aria-label="Más">+</button><button class="btn small" id="p-cnt-ok">Listo</button></div>`;
    else if (j >= 0) cb = `<button class="btn ghost small cntask" id="p-cnt-open">${P.tc[j] ? `✓ ${P.tc[j].n} ${t('repeticiones')} · ${t('cambiar')}` : t('¿Cuántas hiciste?')}</button>`;
    setSide(cb + rb);
    const inp = $('#p-cnt'); if (inp && document.activeElement !== inp && inp.value === '' && P.tc[j]) inp.value = P.tc[j].n;
  }
  else setSide(e && e.s ? `<span class="side">${P.sw > 0 ? 'Cambia de lado' : P.half ? 'Lado izquierdo' : 'Lado derecho'}</span>` : '');
}
function togglePause() {
  if (!P.running) return;
  const s = cur();
  if (P.paused) { P.paused = false; if (!s.reps) P.endAt = performance.now() + P.remain; say('Seguimos'); }
  else { P.paused = true; P.pauses = (P.pauses || 0) + 1; if (!s.reps) P.remain = P.endAt - performance.now(); say('Pausa'); }
  render(); saveSession();
}
$('#p-play').onclick = () => {
  const s = cur();
  if (s && s.reps) { if (P.paused) { P.paused = false; } step(P.i + 1, false, 'done'); return; }
  togglePause();
};
function skipNow() {
  if (P.i < P.tl.length - 1) { step(P.i + 1); if (P.paused && !cur().reps) { P.remain = cur().dur * 1000; render(); } }
  else finish(true);
}
// pasar al siguiente durante un ejercicio: pregunta el motivo para ajustar lo que queda
$('#p-skip').onclick = () => { const s = cur(); if (s && s.k === 'work' && P.w.kind !== 'test') openSkipReason(); else skipNow(); };

/* ---------- Motivo al saltar un ejercicio y zonas a cuidar ---------- */
// Partes del cuerpo más comunes en molestias y lesiones, con los ejercicios que las cargan
const AREAS = {
  knees: { n: 'Rodillas', re: /squat|lunge|burpee|knee|skater|wall_sit|frog|high_knees|tuck|rockstar|plie|curtsy|scissor_switch|jog|quick_feet|thruster|goblet|quadruped|donkey|fire_hydrant|cat_cow|childs_pose|up_downs|hip_flexor|sl_balance|sl_reach/ },
  wrists: { n: 'Muñecas y manos', re: /push_up|high_plank|high_side_plank|burpee|mountain|climber|crab|inchworm|down_dog|up_down|triceps_dip|quadruped|cat_cow|donkey|fire_hydrant|skier_abs|alligator|commander|reverse_plank|floor_press|mod_high_side/ },
  ankles: { n: 'Tobillos y gemelos', re: /jump|jacks|calf|high_knees|jog|skater|quick_feet|burpee|tuck|rockstar|squat_stars|skier|scissor_switch|sl_balance|sl_reach/ },
  shoulders: { n: 'Hombros', re: /push_up|plank|pike|arm_circles|overhead_squat|triceps_dip|burpee|mountain|climber|punches|shoulder|lateral_raise|thruster|inchworm|down_dog|crab|wall_lateral|superman_pull|up_down|commander|alligator|plie_squat_arm|squat_arm_swing|march_arm/ },
  elbows: { n: 'Codos y bíceps', re: /push_up|triceps|db_curl|hammer|up_down|commander|alligator|db_row|floor_press|punches|crab|reverse_plank/ },
  back: { n: 'Espalda baja', re: /sit_ups|v_up|leg_raises|superman|deadlift|db_rdl|russian|windshield|scissor_kicks|burpee|star_toe|prone_x|db_row|knee_tuck|reverse_crunch/ },
  neck: { n: 'Cuello', re: /crunch|sit_ups|v_up|russian|star_toe|beetle|table_top/ },
  hips: { n: 'Cadera', re: /lunge|plie|hip_|frog|curtsy|skater|kick|fire_hydrant|figure_4|cobblers|side_lunge|sumo|squat_side_kick/ },
};
const exBase = id => (id || '').replace(/_(l|r)$/, '');
const exAreas = id => { const b = exBase(id), e = ex(id); return Object.keys(AREAS).filter(k => AREAS[k].re.test(b) || ((k === 'knees' || k === 'ankles') && e.j)); };
const hurts = (id, areas) => areas.length && exAreas(id).some(k => areas.includes(k));
// reemplazo para un ejercicio que carga una zona a cuidar: misma zona del cuerpo y nivel parecido
function safeAlt(id, areas, used) {
  const e = ex(id), soft = e.t !== 'x';
  let pool = soft ? [...WARM, ...COOL].map(ex) : COACH_POOL.concat(typeof DB_POOL !== 'undefined' && (P.w.db || P.w.kind === 'db') ? DB_POOL : []);
  pool = pool.filter(x => x.id !== exBase(id) && !hurts(x.id, areas) && x.t === e.t);
  const same = pool.filter(x => [...(x.p || '')].some(p => (e.p || '').includes(p)));
  const c = (same.length ? same : pool).filter(x => !(P.w.noJump && x.j));
  if (!c.length) return null;
  const lv = e.lv || 1;
  const score = x => ((x.p || '')[0] === (e.p || '')[0] ? 0 : 2) + Math.abs((x.lv || 1) - lv) + (used.has(x.id) ? 1 : 0) + (!!x.j !== !!e.j ? 0.5 : 0) + Math.random() * 0.4;
  c.sort((a, b) => score(a) - score(b));
  return c[0].id;
}
// cambia los ejercicios que quedan (desde el siguiente paso) por reemplazos que no carguen esas zonas
function avoidRemaining(areas) {
  const from = P.i + 1, map = {}, used = new Set();
  P.tl.slice(from).forEach(st => { if (st.k === 'work' && st.ex && !(st.ex in map) && hurts(st.ex, areas)) { const alt = safeAlt(st.ex, areas, used); map[st.ex] = alt; if (alt) used.add(alt); } });
  const pairs = Object.entries(map).filter(([, v]) => v);
  const swapAll = o => { let j = JSON.stringify(o); pairs.forEach(([a, b]) => { j = j.split(`"${a}"`).join(`"${b}"`); }); return JSON.parse(j); };
  P.tl = P.tl.map((st, i) => i < P.i ? st : swapAll(st));
  P.w = swapAll(P.w);
  if (pairs.length && !isDbEx(pairs[0][1])) P.tl.forEach((st, i) => { if (i >= P.i && pairs.some(([, b]) => b === st.ex) && !isDbEx(st.ex)) st.kg = 0; });
  return { changed: pairs.length, left: Object.values(map).filter(v => !v).length };
}
// en las próximas sesiones: los entrenamientos nuevos se ajustan al empezar
function applyAvoid(w) {
  const areas = S.avoid || []; if (!areas.length || !w || w.kind === 'test') return w;
  const used = new Set(), map = {};
  const fix = id => { if (!hurts(id, areas)) return id; if (!(id in map)) { const save = P.w; P.w = w; map[id] = safeAlt(id, areas, used) || id; P.w = save; used.add(map[id]); } return map[id]; };
  if (w.kind === 'plan') w.rounds = w.rounds.map(r => r.map(it => it.id === 'pause' ? it : { ...it, id: fix(it.id) }));
  else if (w.kind === 'db') w.items = w.items.map(it => { const id = fix(it.id); return id === it.id ? it : { ...it, id, kg: isDbEx(id) ? it.kg : 0 }; });
  else if (w.rounds) w.rounds = w.rounds.map(r => r.map(fix));
  if (w.warm) w.warm = w.warm.map(fix); if (w.cool) w.cool = w.cool.map(fix);
  w.avoided = areas.slice();
  return w;
}
function openSkipReason() {
  const s = cur(); if (!s) return;
  const wasPaused = P.paused; if (!wasPaused) togglePause();
  const back = () => { closeSheet(); if (!wasPaused && P.paused) togglePause(); };
  const name = ex(s.ex).n;
  sheet(`<h3>¿Por qué lo pasas?</h3><p class="sub">${esc(name)}</p>
    <div class="opts-col">
      <button class="btn ghost" data-r="hard">Muy difícil<small>Lo cambio por una versión más fácil en lo que queda</small></button>
      <button class="btn ghost" data-r="easy">Muy fácil<small>Lo cambio por una versión más difícil en lo que queda</small></button>
      <button class="btn ghost" data-r="pain">Dolor o molestia<small>Elijo la zona y ajusto los ejercicios que quedan</small></button>
      <button class="btn ghost" data-r="other">Otro motivo<small>Solo pasar al siguiente</small></button>
    </div><div class="gap"></div><button class="btn" id="sk-back">▶ Seguir con este ejercicio</button>`, () => {
    $('#sk-back').onclick = back;
    $('#sheet-root').querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      const r = b.dataset.r;
      if (r === 'pain') { openPainAreas(s, wasPaused); return; }
      (P.skips = P.skips || []).push({ ex: s.ex, r, at: P.i });
      closeSheet();
      let msg = '';
      if (r === 'hard' || r === 'easy') {
        const to = r === 'hard' ? easierOf(s.ex) : harderOf(s.ex, P.w.noJump);
        const later = P.tl.slice(P.i + 1).some(x => x.ex === s.ex);
        if (to && later) { swapEx(s.ex, to); msg = (r === 'hard' ? 'Más fácil: ' : 'Más difícil: ') + ex(to).n; }
      }
      if (!wasPaused && P.paused) togglePause();
      skipNow(); if (msg) toast(msg);
    });
  }, true);
}
function openPainAreas(s, wasPaused) {
  let sel = new Set(), keep = false; const load = exAreas(s.ex);
  const draw = () => `<h3>¿Dónde te molesta?</h3>
    <p class="sub">Cambio los ejercicios que quedan por otros que no carguen esa zona. Si el dolor es fuerte o no se va, para y consulta a un profesional.</p>
    <div class="chips" id="pa-areas">${Object.entries(AREAS).map(([k, a]) => `<button class="chip" data-a="${k}" aria-pressed="${sel.has(k)}">${a.n}</button>`).join('')}</div>
    ${load.length ? `<p class="note">${esc(ex(s.ex).n)} carga: ${load.map(k => AREAS[k].n.toLowerCase()).join(', ')}.</p>` : ''}
    <div class="toggles" style="margin-top:14px"><button class="tg" id="pa-keep" role="switch" aria-checked="${keep}"><span>Cuidarla también en las próximas sesiones<small>Se puede quitar en Perfil → Zonas a cuidar</small></span><i class="sw"></i></button></div>
    <div class="gap"></div><button class="btn" id="pa-go">Ajustar y pasar al siguiente</button><div class="gap"></div>
    <button class="btn ghost small" id="pa-skip">Solo pasar al siguiente</button>`;
  sheet(draw(), () => {
    const bind = () => {
      $('#pa-areas').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const k = b.dataset.a; sel.has(k) ? sel.delete(k) : sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); };
      $('#pa-keep').onclick = () => { keep = !keep; $('#pa-keep').setAttribute('aria-checked', keep); };
      const done = () => { closeSheet(); if (!wasPaused && P.paused) togglePause(); };
      $('#pa-skip').onclick = () => { (P.skips = P.skips || []).push({ ex: s.ex, r: 'pain', at: P.i }); done(); skipNow(); };
      $('#pa-go').onclick = () => {
        if (!sel.size) { toast('Elige al menos una zona'); return; }
        const areas = [...sel];
        (P.skips = P.skips || []).push({ ex: s.ex, r: 'pain', areas, at: P.i });
        if (keep) { S.avoid = [...new Set([...(S.avoid || []), ...areas])]; save(); }
        const res = avoidRemaining(areas);
        done(); skipNow();
        toast(res.changed ? `${res.changed === 1 ? 'Cambié 1 ejercicio' : 'Cambié ' + res.changed + ' ejercicios'} para cuidar: ${areas.map(k => AREAS[k].n.toLowerCase()).join(', ')}` : 'Ningún ejercicio de los que quedan carga esa zona');
      };
    };
    bind();
  }, true);
}
$('#p-prev').onclick = () => {
  const s = cur(); const elapsed = s.reps ? P.stepMs / 1000 : s.dur - P.remain / 1000;
  const j = elapsed < 3 && P.i > 0 ? P.i - 1 : P.i;
  step(j); if (P.paused && !cur().reps) { P.remain = cur().dur * 1000; render(); }
};
$('#p-hr').onclick = () => { if (HR.on) openHRSettings(); else hrConnect(); };
$('#p-voice').onclick = cycleSound;
$('#rp-voice').onclick = e => { e.stopPropagation(); cycleSound(); };
const isProgrammed = w => w.kind === 'plan' || !!w.smart;
function closeMenu() { $('#p-menu').classList.add('hidden'); }
// partes de la sesión: dónde empieza lo principal (después del calentamiento) y dónde empiezan los estiramientos
function tlParts(tl) {
  const main = tl.findIndex(s => s.k === 'work' && s.sec !== 'Calentamiento');
  const cool = tl.findIndex(s => s.k === 'work' && s.sec === 'Estiramientos');
  const hasWarm = tl.some(s => s.sec === 'Calentamiento');
  // se entra a cada parte por su cuenta atrás (el descanso de antes), si lo hay
  const entry = i => i > 0 && tl[i - 1].k !== 'work' ? i - 1 : i;
  return { hasWarm, mainAt: main < 0 ? -1 : entry(main), coolAt: cool < 0 ? -1 : entry(cool) };
}
function openMenu() {
  if (!P.running) return;
  const wasPaused = P.paused; if (!wasPaused) togglePause();
  P.menuResume = !wasPaused;
  const w = P.w, prog = isProgrammed(w), canChange = w.kind !== 'test' && w.kind !== 'db' && !w.m7;
  const tot = total(P.tl), before = P.tl.slice(0, P.i).reduce((a, x) => a + stepDur(x), 0);
  const pt = tlParts(P.tl);
  const lvl = w.kind === 'plan' ? 'Nivel ' + PLAN_LEVELS[w.level] : w.smart ? 'Intensidad ' + (getSmart() ? d1(getSmart().I) : d1(w.I)) : w.kind === 'test' ? 'Prueba de capacidad' : LEVELS[w.level - 1];
  $('#p-menu').innerHTML = `<div class="pm-card">
    <div class="pm-k">Pausa</div>
    <b class="pm-t">${esc(title(w))}</b>
    <p class="pm-s">${esc(lvl)} · ${fmt(P.activeMs / 1000)} hechos · ${Math.round(before / tot * 100)}% completado</p>
    <div class="pbar"><i style="width:${Math.round(before / tot * 100)}%"></i></div>
    <div style="height:18px"></div>
    <button class="btn" data-m="go">▶ Continuar</button>
    ${pt.hasWarm && pt.mainAt > P.i ? `<button class="btn ghost" data-m="skipwarm">Saltar el calentamiento<small>Pasa directo a la primera ronda</small></button>` : ''}
    ${pt.coolAt >= 0 && P.i >= pt.mainAt && P.i < pt.coolAt ? `<button class="btn ghost" data-m="skipcool">Saltar el estiramiento al final<small>Cuando termine la última ronda, termina la sesión</small></button>` : ''}
    <button class="btn ghost" data-m="done">Terminar: lo completé<small>${pt.coolAt >= 0 && P.i >= pt.coolAt ? 'Sin estirar, cuenta como entrenamiento completo' : 'Cuenta como entrenamiento completo'}</small></button>
    ${prog ? `<button class="btn ghost" data-m="skip">Terminar y pasar al siguiente<small>${w.kind === 'plan' ? 'No cuenta como completo, pasa al siguiente día del plan' : 'No cuenta como completo, pasa a la siguiente sesión'}</small></button>` : ''}
    <button class="btn ghost" data-m="end">${prog ? 'Terminar y repetirlo otro día' : 'Terminar'}<small>${prog ? 'Guarda lo que hiciste y queda pendiente' : 'Se guarda en el historial'}</small></button>
    ${P.tl.slice(P.i).some(x => x.k === 'work' && x.ex && ex(x.ex).s && !x.reps) ? `<div class="acc-row pm-acc"><span>Pausa para cambiar de lado<small>En los ejercicios por lado que quedan</small></span>${gapSegHTML('pm-gap')}</div>` : ''}
    ${P.tl.slice(P.i).some(x => x.acc) ? `<div class="acc-row pm-acc"><span>Pausa para acomodarte<small>Las que quedan en esta sesión</small></span>${accSegHTML('pm-acc')}</div>` : ''}
    ${canChange ? `<button class="btn ghost" data-m="chg">Cambiar entrenamiento<small>Elige otro más fácil, igual o más difícil</small></button>
    <div class="pm-chg hidden" id="pm-chg"><button class="btn small ghost" data-d="-1">Más fácil</button><button class="btn small ghost" data-d="0">Otro igual</button><button class="btn small ghost" data-d="1">Más difícil</button></div>` : ''}
  </div>`;
  $('#p-menu').classList.remove('hidden');
  bindAcc('pm-acc'); bindGap('pm-gap');
}
$('#p-menu').onclick = e => {
  if (e.target.id === 'p-menu') { menuContinue(); return; }
  const b = e.target.closest('[data-m],[data-d]'); if (!b) return;
  const m = b.dataset.m;
  if (m === 'go') menuContinue();
  else if (m === 'end') { closeMenu(); P.endMode = isProgrammed(P.w) ? 'pending' : 'end'; finish(false); }
  else if (m === 'skip') { closeMenu(); P.endMode = 'skip'; finish(false); }
  // terminar contando como completo (por ejemplo, sin hacer los estiramientos)
  else if (m === 'done') { closeMenu(); P.endMode = 'done'; diag('coach:terminar', { como: 'completo', paso: P.i, de: P.tl.length }); finish(true, 'done'); }
  else if (m === 'skipwarm') { const pt = tlParts(P.tl); closeMenu(); step(pt.mainAt, false, 'auto'); if (P.paused) togglePause(); }
  else if (m === 'skipcool') { const pt = tlParts(P.tl); P.w = { ...P.w, cool: [] }; P.tl = P.tl.slice(0, pt.coolAt); closeMenu(); if (P.menuResume && P.paused) togglePause(); toast(t('Sin estiramiento al final')); saveSession(); }
  else if (m === 'chg') $('#pm-chg').classList.toggle('hidden');
  else if (b.dataset.d != null) changeWorkout(+b.dataset.d);
};
function menuContinue() { closeMenu(); if (P.menuResume && P.paused) togglePause(); }
// cambia a otro entrenamiento del mismo tipo con más, igual o menos dificultad (el actual no se guarda)
function changeWorkout(d) {
  const w = P.w; let nw = null, msg = '';
  if (w.kind === 'plan') {
    const p = getPlan(); if (!p || p.file !== w.file) { toast('Este plan ya no está activo'); return; }
    const nl = Math.max(0, Math.min(3, p.level + d));
    if (d && nl === p.level) { toast(d > 0 ? 'Ya estás en el nivel más alto' : 'Ya estás en el nivel más bajo'); return; }
    if (nl !== p.level) { p.log.push({ at: Date.now(), week: p.week, level: nl }); p.level = nl; setPlan(p); }
    nw = planDayWorkout(w.week, w.day); nw.warm = w.warm; nw.cool = w.cool; msg = 'Nivel ' + PLAN_LEVELS[nl];
  } else if (w.smart) {
    const sm = getSmart(); if (!sm) return;
    sm.I = +Math.max(1, Math.min(10, sm.I + d)).toFixed(2); sm.log = [...(sm.log || []), { at: Date.now(), I: sm.I, why: 'cambio' }];
    sm.next = genSmart(sm); sm.next.smartN = w.smartN; setSmart(sm); nw = clone(sm.next); msg = 'Intensidad ' + d1(sm.I);
  } else {
    const keep = { level: S.level, parts: S.parts, noJump: S.noJump };
    const nl = Math.max(1, Math.min(3, w.level + d));
    if (d && nl === w.level) { toast(d > 0 ? 'Ya es el nivel más alto' : 'Ya es el nivel más bajo'); return; }
    S.level = nl; S.parts = w.parts || S.parts; S.noJump = !!w.noJump;
    nw = generate(); Object.assign(S, keep); msg = LEVELS[nl - 1];
  }
  closeMenu();
  clearInterval(P.timer); P.running = false; PS.del('session');
  startWorkout(nw); toast('Nuevo entrenamiento · ' + msg);
}
$('#p-close').onclick = openMenu;
document.addEventListener('keydown', e => {
  if (!P.running) return;
  if (e.code === 'Space') { e.preventDefault(); $('#p-play').click(); }
  if (e.code === 'ArrowRight') $('#p-skip').click();
  if (e.code === 'ArrowLeft') $('#p-prev').click();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveSession();
  else if (P.running) wake(true);
});
window.addEventListener('pagehide', saveSession);

let lastDone = null;
function finish(full, reason) {
  clearInterval(P.timer); P.running = false; wake(false); $('#p-anim').innerHTML = ''; P.animId = null;
  if (!full) try { speechSynthesis.cancel(); } catch (e) {}
  PS.del('session');
  const secs = Math.round(P.activeMs / 1000);
  $('#player').classList.add('hidden');
  renderResume();
  if (secs < 20 && !full) { document.body.style.overflow = ''; return; }
  logClose();
  const entry = { at: Date.now(), start: P.startedAt, secs, full, w: P.w, pauses: P.pauses || 0 };
  if (P.log && P.log.length) entry.log = P.log;
  if (P.skips && P.skips.length) entry.skips = P.skips;
  if (P.tc && Object.keys(P.tc).length) entry.tc = P.tc;
  if (P.w.kind !== 'test') { entry.reps = repsOf(entry, full && reason !== 'done' ? undefined : P.i); entry.rv = 2; }
  const hrs = P.hr && P.hr.length ? hrSummary(P.hr) : null; if (hrs) { hrs.src = 'banda'; entry.hr = hrs; }
  const h = PS.get('history', []); h.unshift(entry); saveHistory(h);
  let planMsg = '';
  const isPlan = P.w.kind === 'plan';
  const mode = P.endMode; P.endMode = null;
  if (mode === 'skip') {
    if (isPlan) markPlanDay(P.w, secs, true);
    else if (P.w.smart) { const sm = getSmart(); if (sm) { sm.sessions = (sm.sessions || 0) + 1; sm.nextAt = dayStart(Date.now()) + 2 * DAY; sm.lastAt = Date.now(); sm.next = genSmart(sm); setSmart(sm); } }
  }
  if (isPlan && full && markPlanDay(P.w, secs)) {
    const p = getPlan(), pr = planProgress(p);
    planMsg = `<div class="now"><div class="wk">${esc(FAM[p.fam].n)}</div><div class="gap"></div><div class="pbar"><i style="width:${Math.round(pr.done / pr.total * 100)}%"></i></div><div class="pmeta"><span>${pr.done} de ${pr.total} entrenamientos</span><span>${weekDone(p, p.week) ? '¡Semana completada!' : 'Semana ' + p.week}</span></div></div>`;
  }
  if (full) { beep(784, 150, .25); setTimeout(() => beep(1046, 350, .3), 170); say((reason === 'auto' || reason === 'done' ? '¡Terminaste! ' : '') + '¡Entrenamiento completado! Buen trabajo.'); }
  lastDone = { w: P.w, secs, at: Date.now(), tl: P.tl, upto: full && reason !== 'done' ? P.tl.length : P.i };
  $('#d-title').textContent = full ? '¡Hecho!' : mode === 'skip' ? 'Saltado' : 'Sesión guardada';
  $('#d-sub').textContent = title(P.w) + ' · ' + (isPlan ? FAM[P.w.fam].n : LEVELS[P.w.level - 1]);
  const work = P.tl.filter(s => s.k === 'work' && !s.soft).length;
  $('#d-stats').innerHTML = `<div class="stat"><b>${fmt(secs)}</b><span>tiempo activo</span></div><div class="stat"><b>${P.w.rounds.length}</b><span>rondas</span></div><div class="stat"><b>${work}</b><span>series</span></div>`;
  $('#d-plan').innerHTML = planMsg;
  renderDoneExtras(full, secs);
  $('#d-hr').innerHTML = hrs ? hrBlockHTML(hrs) : '';
  setTimeout(() => checkAwards(true), 600);
  $('#d-fav').classList.toggle('hidden', isPlan || P.w.kind === 'test' || !!P.w.smart);
  $('#d-mark').classList.toggle('hidden', !(isPlan && !full && mode !== 'skip' && getPlan() && getPlan().file === P.w.file));
  $('#done').classList.remove('hidden');
}
function renderDoneExtras(full, secs) {
  const w = P.w; lastDone.fb = null; lastDone.testSaved = false;
  $('#d-test').innerHTML = ''; $('#d-fb').innerHTML = '';
  if (w.kind === 'test') {
    $('#d-title').textContent = full ? '¡Prueba hecha!' : 'Prueba interrumpida';
    $('#d-sub').textContent = 'Revisa o escribe tus repeticiones';
    $('#d-stats').innerHTML = '';
    $('#d-test').innerHTML = `<div class="block">${w.tests.map(tt => { const T0 = TESTS.find(x => x.key === tt.key);
      return `<div class="hist"><div class="t"><b>${T0.n}${tt.key === 'pu' && w.puKnee ? ' (rodillas)' : ''}</b><small>en 1 minuto</small></div><div class="ask"><button data-a="-1" data-k="${tt.key}">−</button><input type="number" inputmode="numeric" min="0" max="300" id="dt-${tt.key}" value="${w.results[tt.key] ?? ''}" placeholder="0"><button data-a="1" data-k="${tt.key}">+</button></div></div>`; }).join('')}</div>
      <button class="btn" id="dt-save">Guardar resultados</button><div class="gap"></div>`;
    $('#d-test').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const i = $('#dt-' + b.dataset.k); i.value = Math.max(0, (+i.value || 0) + +b.dataset.a); });
    $('#dt-save').onclick = saveTestFromDone;
    return;
  }
  if (!full && (secs < 120 || isProgrammed(w))) return;
  $('#d-fb').innerHTML = `<div class="block review"><div class="block-h"><b>¿Cómo te fue?</b><span>${getSmart() && getSmart().I ? 'ajusto la próxima sesión' : ''}</span></div>
    <div class="opts" id="fb-opts">${Object.entries(FB).map(([k, v]) => `<button class="btn ghost small" data-fb="${k}">${v.n}</button>`).join('')}</div><p id="fb-msg" class="hidden"></p>
    ${tcSteps().length ? `<button class="btn ghost small" id="d-tc">${tcBtnLbl()}</button>` : ''}</div>`;
  const tb = $('#d-tc'); if (tb) tb.onclick = () => openTcTable();
  $('#fb-opts').onclick = e => {
    const b = e.target.closest('[data-fb]'); if (!b) return;
    $('#fb-opts').querySelectorAll('button').forEach(x => x.className = 'btn small ' + (x === b ? '' : 'ghost'));
    setFeedback(b.dataset.fb);
  };
}
// ejercicios por tiempo hechos en la sesión que acaba de terminar
// pasos por tiempo de una sesión: la recién terminada (su línea de tiempo exacta) o una del historial (se rearma)
function tcStepsOf(x) {
  if (!x || !x.w || ['reto', 'test', 'timer'].includes(x.w.kind)) return [];
  let tl, upto;
  if (lastDone && lastDone.tl && Math.abs(x.at - lastDone.at) < 1500) { tl = lastDone.tl; upto = lastDone.upto; }
  else {
    try { tl = buildTimeline(x.w); } catch (e) { return []; }
    upto = tl.length;
    // sesión incompleta con registro: hasta el último ejercicio que quedó anotado
    if (!x.full && x.log && x.log.length) { let n = 0; for (let i = 0; i < tl.length; i++) if (tl[i].k === 'work' && !tl[i].soft && ++n >= x.log.length) { upto = i + 1; break; } }
  }
  return tl.map((s, i) => ({ s, i })).filter(({ s, i }) => i < upto && timedStep(s) && ex(s.ex).id === s.ex);
}
const tcSteps = () => tcStepsOf(PS.get('history', [])[0]);
const tcLbl = x => { const n = x && x.tc ? Object.keys(x.tc).length : 0, all = tcStepsOf(x).length; return n ? `${t('Repeticiones')} · ${n}/${all} ✓` : t('Anotar repeticiones por ejercicio'); };
function tcBtnLbl() { return tcLbl(PS.get('history', [])[0]); }
// tabla para completar o ver las repeticiones de cada ejercicio por tiempo; se guarda en la sesión y cuenta en las estadísticas.
// Sirve para la sesión recién terminada (sin argumento) y para cualquier sesión del historial (por su fecha, «at»).
function openTcTable(at, after) {
  const h = PS.get('history', []), e = at == null ? h[0] : h.find(x => x.at === at);
  if (!e || (at == null && (!lastDone || e.at < lastDone.at - 1000))) return;
  const tc = e.tc || {}, rows = tcStepsOf(e); if (!rows.length) return;
  sheet(`<h3>${t('Repeticiones por ejercicio')}</h3><p class="sub">${t('Lo que hiciste en cada ejercicio por tiempo. Lo que dejes vacío no cuenta.')}</p>
    <div class="block">${rows.map(({ s, i }) => `<div class="hist"><div class="t"><b>${esc(ex(s.ex).n)}</b><small>${s.r ? t('Ronda') + ' ' + s.r : s.set != null ? t('Serie') + ' ' + (s.set + 1) : ''}${s.r || s.set != null ? ' · ' : ''}${s.dur} s</small></div>
      <div class="ask"><button data-a="-1" data-i="${i}">−</button><input type="number" inputmode="numeric" min="0" max="999" id="tc-${i}" value="${tc[i] ? tc[i].n : ''}" placeholder="–"><button data-a="1" data-i="${i}">+</button></div></div>`).join('')}</div>
    <button class="btn" id="tc-save">${t('Guardar')}</button>`, () => {
    document.querySelectorAll('#sheet-root [data-a]').forEach(b => b.onclick = () => { const i = $('#tc-' + b.dataset.i); i.value = Math.max(0, (+i.value || 0) + +b.dataset.a); });
    $('#tc-save').onclick = () => {
      const H = PS.get('history', []), x = H.find(y => y.at === e.at); if (!x) { closeSheet(); return; }
      const out = {};
      rows.forEach(({ s, i }) => { const v = $('#tc-' + i).value; if (v !== '') out[i] = { ex: s.ex, n: Math.max(0, Math.min(999, +v | 0)), dur: s.dur }; });
      if (Object.keys(out).length) x.tc = out; else delete x.tc;
      x.reps = repsOf(x, at != null || !lastDone ? (x.full ? undefined : null) : lastDone.upto);
      saveHistory(H); closeSheet(); toast(t('Repeticiones guardadas'));
      const tb = $('#d-tc'); if (tb && at == null) tb.textContent = tcBtnLbl();
      checkAwards(true);
      if (after) after();
    };
  });
}
function setFeedback(fb) {
  const first = lastDone.fb == null;
  lastDone.fb = fb;
  const h = PS.get('history', []); if (h[0] && h[0].at >= lastDone.at - 1000) { h[0].fb = fb; PS.set('history', h); }
  // cambiar de respuesta no suma dos veces: se recalcula desde el estado anterior
  if (first) lastDone.smartBefore = getSmart();
  else if (lastDone.smartBefore) setSmart(lastDone.smartBefore);
  const sm = applyFeedback(lastDone.w, fb);
  checkAwards(true);
  const msg = $('#fb-msg');
  if (sm) {
    const n = sm.next, dir = FB[fb].d > 0.5 ? 'algo más intensa' : FB[fb].d > 0 ? 'un poco más exigente' : 'más suave';
    msg.innerHTML = `Próxima sesión ${lastDone.w.smart ? '<b>' + whenStr(sm.nextAt) + '</b>' : ''}, ${dir}: ${esc(FOCUS[n.focus].n).toLowerCase()} · ~${Math.round(total(buildTimeline(n)) / 60)} min. Intensidad ${d1(sm.I)}/10.`;
  } else msg.innerHTML = 'Anotado. Haz la prueba de capacidad en el coach para que ajuste tus sesiones.';
  msg.classList.remove('hidden');
}
function saveTestFromDone() {
  const r = { puKnee: lastDone.w.puKnee };
  for (const t of TESTS) { const v = $('#dt-' + t.key).value; if (v === '') { toast('Falta el número de ' + t.n.toLowerCase()); $('#dt-' + t.key).focus(); return; } r[t.key] = Math.max(0, Math.min(300, +v | 0)); }
  const sm = saveTest(r);
  const h = PS.get('history', []); if (h[0] && h[0].w.kind === 'test') { h[0].w.results = r; PS.set('history', h); }
  lastDone.testSaved = true;
  checkAwards(true);
  $('#d-test').innerHTML = `<div class="now"><div class="wk">Resultado</div><b class="name">Intensidad ${d1(sm.I)} de 10</b>
    <p class="sub">Nivel ${LEVELS[levelOfI(sm.I) - 1].toLowerCase()}. Tu próxima sesión está lista: ${esc(FOCUS[sm.next.focus].n).toLowerCase()}, ~${Math.round(total(buildTimeline(sm.next)) / 60)} min. Puedes hacerla hoy o mañana.</p></div>`;
}
$('#d-ok').onclick = () => {
  // sin respuesta en una sesión del entrenador: cuenta como «bien»
  if (lastDone && lastDone.w.smart && lastDone.fb == null && $('#fb-opts')) applyFeedback(lastDone.w, 'ok');
  $('#done').classList.add('hidden'); document.body.style.overflow = '';
  // si se empezó desde el calendario, vuelve al calendario (ya actualizado)
  W = null; show(P.fromView === 'cal' ? 'cal' : P.fromView === 'home' ? 'home' : lastDone && lastDone.w.kind === 'plan' ? 'plans' : lastDone && (lastDone.w.smart || lastDone.w.kind === 'test') ? 'coach' : 'hist');
};
$('#d-fav').onclick = () => saveFav(lastDone.w);
$('#d-mark').onclick = () => { if (markPlanDay(lastDone.w, lastDone.secs)) { toast('Día marcado como hecho'); $('#d-mark').classList.add('hidden'); } };

/* =========================================================
   Arranque
   ========================================================= */
(function init() {
  const list = profiles();
  if (!list.length) { showOnboarding(); return; }
  const id = LS.get('active', list[0].id);
  switchProfile(list.find(p => p.id === id) ? id : list[0].id);
})();

/* ---------- Teclado: se cierra con «Listo/Buscar» o tocando fuera del campo ---------- */
const isField = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
document.addEventListener('focusin', e => {
  const el = e.target;
  if (el.tagName === 'INPUT' && !el.hasAttribute('enterkeyhint')) el.setAttribute('enterkeyhint', el.type === 'search' ? 'search' : 'done');
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); }
});
// solo al tocar una zona «vacía»: si se toca un botón no se cierra antes, para que el toque llegue al botón
// (al cerrarse el teclado la pantalla se reacomoda y el botón se movería bajo el dedo)
document.addEventListener('pointerdown', e => {
  const a = document.activeElement;
  if (!isField(a) || isField(e.target)) return;
  if (e.target.closest('button,a,label,select,[role=button],[onclick],.prof,.ag,.cd,.ex,.row')) return;
  a.blur();
}, true);
// al pulsar un botón, el teclado se cierra después del toque
document.addEventListener('click', e => {
  const a = document.activeElement;
  if (isField(a) && e.target.closest('button,[role=button]')) setTimeout(() => { if (document.activeElement === a) a.blur(); }, 0);
}, true);
// las pantallas que otros archivos completan (ver «ganchos» arriba)
hookUp(['show', 'renderResume', 'switchProfile', 'renderHist', 'renderSmart', 'renderPlans']);
