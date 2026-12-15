// pantalla de Inicio: frase del día, lo de hoy (o descanso), gráfico de progreso y lo que hicieron los amigos
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
ok(await p.evaluate(() => currentView === 'coach' && document.querySelector('#tabs [data-tab="home"]').classList.contains('hidden')), 'sin entrenar todavía: arranca en Coach y no hay pestaña Inicio');
// frases: 366, una por día, 29/2 con la suya y el 1/3 igual en bisiestos y no bisiestos
const fr = await p.evaluate(() => ({ n: FRASES.es.length, en: FRASES.en.length, uniq: new Set(FRASES.es).size, d1: dayOfYear(new Date(2026, 0, 1).getTime()), m1a: dayOfYear(new Date(2026, 2, 1).getTime()), m1b: dayOfYear(new Date(2028, 2, 1).getTime()), f29: dayOfYear(new Date(2028, 1, 29).getTime()), last: dayOfYear(new Date(2026, 11, 31).getTime()) }));
ok(fr.n === 366 && fr.en === 366 && fr.uniq === 366, `366 frases distintas (y en inglés): ${fr.n}/${fr.en}/${fr.uniq}`);
ok(fr.d1 === 0 && fr.m1a === fr.m1b && fr.f29 === 59 && fr.last === 365, 'una por día del año (29 de febrero aparte)');
// historial: reto de sentadillas en 3 semanas, entrenamientos y un reto en curso para hoy
await p.evaluate(() => {
  const now = Date.now(), wk = 7 * 864e5, H = [];
  [3, 2, 1, 0].forEach((w, i) => H.push({ at: now - w * wk - 3600e3 * 30, secs: 300, full: true, w: { kind: 'reto', reto: 'squats', title: 'Sentadillas', sets: [10 + i * 5, 8 + i * 4, 6] }, reps: {} }));
  [2, 1].forEach(w => H.push({ at: now - w * wk - 3600e3 * 50, secs: 1500, full: true, w: { kind: 'coach', title: 'Sesión', rounds: [], sk: { w: 40, R: 1, n: 0 }, parts: ['all'], level: 2 }, reps: {} }));
  H.sort((a, b) => b.at - a.at); saveHistory(H);
  setRetos({ squats: { k: 0, stage: 1, day: 3, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: now - 30 * 864e5, nextAt: 0, log: [], best: 25 } });
  PS.set('groups', [{ c: 'ABC234', n: 'Los del gym' }]);
  window.FBA = { memberPut: async () => {}, membersList: async () => [
    { id: 'me_' + PROFILE.id, n: 'Cris', wk: weekKey(Date.now()), s: 1, m: 5, at: Date.now() },
    { id: 'u2_a', n: 'Ana', wk: weekKey(Date.now()), s: 3, m: 75, at: Date.now() - 3600e3, x: { ph: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', act: [{ t: 'Reto flexiones · día 4', at: Date.now() - 3600e3, s: 300, r: 42 }] } },
    { id: 'u3_b', n: 'Beto', wk: weekKey(Date.now()) - 7 * 864e5, s: 2, m: 40, at: Date.now() - 4 * 864e5, x: { rt: [{ k: 'squats', n: 'Sentadillas', st: 1, d: 5, D: 28 }] } }] };
  window.frUser = async () => ({ uid: 'me' });
});
await p.reload(); await p.waitForTimeout(1000);
ok(await p.evaluate(() => currentView === 'home' && !document.getElementById('v-home').classList.contains('hidden') && document.querySelector('#tabs [aria-current=true]').dataset.tab === 'home'), 'al abrir la app con entrenamientos en curso, arranca en Inicio');
await p.evaluate(() => { window.FBA = { memberPut: async () => {}, membersList: async () => [
  { id: 'me_' + PROFILE.id, n: 'Cris', wk: weekKey(Date.now()), s: 1, m: 5, at: Date.now() },
  { id: 'u2_a', n: 'Ana', wk: weekKey(Date.now()), s: 3, m: 75, at: Date.now() - 3600e3, x: { ph: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', act: [{ t: 'Reto flexiones · día 4', at: Date.now() - 3600e3, s: 300, r: 42 }] } },
  { id: 'u3_b', n: 'Beto', wk: weekKey(Date.now()) - 7 * 864e5, s: 2, m: 40, at: Date.now() - 4 * 864e5, x: { rt: [{ k: 'squats', n: 'Sentadillas', st: 1, d: 5, D: 28 }] } }] };
  window.frUser = async () => ({ uid: 'me' }); show('home'); });
await p.waitForTimeout(600);
const h = await p.evaluate(() => ({ view: currentView, tab: !document.querySelector('#tabs [data-tab="home"]').classList.contains('hidden'),
  quote: document.querySelector('.hm-quote p').textContent, today: document.getElementById('hm-today').textContent.replace(/\s+/g, ' '),
  lines: document.querySelectorAll('.hm-svg path').length, legend: document.querySelector('.hm-legend') && document.querySelector('.hm-legend').textContent.replace(/\s+/g, ' '),
  cards: [...document.querySelectorAll('.hm-fr')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), photo: !!document.querySelector('.hm-fr .av.ph img'), group: /Los del gym/.test(document.getElementById('v-home').textContent) }));
ok(h.view === 'home' && h.tab, 'con historial: pestaña Inicio visible y se puede abrir');
ok(h.quote === await p.evaluate(() => fraseHoy()) && h.quote.length > 10, 'arriba, la frase del día: ' + h.quote);
ok(/Reto sentadillas/i.test(h.today), 'hoy: lo que toca (el reto en curso) ' + h.today.slice(0, 80));
ok(h.lines === 2 && /Sentadillas/.test(h.legend) && /Entrenamientos/.test(h.legend) && /▲/.test(h.legend), 'gráfico: una línea por reto y otra por los entrenamientos, con la tendencia: ' + h.legend);
ok(h.cards.length === 2 && /^Ana/.test(h.cards[0]) && /42 reps/.test(h.cards[0]) && !h.cards.some(x => /^Cris/.test(x)), 'amigos: tarjetas sin mí, la más reciente primero, con lo que hicieron: ' + h.cards.join(' | '));
ok(h.photo && !h.group, 'con la foto si la tienen y sin el nombre del grupo');
ok(/Sentadillas/.test(h.cards[1]), 'versión vieja (sin «lo último»): muestra el reto en curso');
await p.screenshot({ path: D + '/inicio.png', fullPage: false });
// pestañas: Inicio · Entrenar · Calendario; las secciones se eligen arriba
const nav = await p.evaluate(() => { const vis = [...document.querySelectorAll('#tabs button')].filter(b => !b.classList.contains('hidden')).map(b => b.dataset.tab);
  goTab('train'); const a = [...document.querySelectorAll('#grp-sw button')].map(b => b.textContent);
  document.querySelector('#grp-sw [data-sec=retos]').click(); const v1 = currentView;
  goTab('home'); goTab('train'); const v2 = currentView, cur = document.querySelector('#tabs [aria-current=true]').dataset.tab;
  goTab('agenda'); const c = [...document.querySelectorAll('#grp-sw button')].map(b => b.textContent), v3 = currentView;
  const calHid = document.getElementById('grp-sw').classList.contains('hidden');
  goTab('prog'); const v4 = currentView, progCur = document.querySelector('#tabs [aria-current=true]').dataset.tab, progHid = document.getElementById('grp-sw').classList.contains('hidden');
  goTab('home'); const hid = document.getElementById('grp-sw').classList.contains('hidden');
  return { vis, a, v1, v2, cur, c, v3, v4, hid, calHid, progCur, progHid }; });
ok(nav.vis.join() === 'home,train,agenda,prog', 'abajo 4 pestañas: ' + nav.vis.join());
ok(nav.a.join() === 'Coach,Plan,Retos,Rutinas,Timer' && nav.v1 === 'retos' && nav.v2 === 'retos' && nav.cur === 'train', 'Entrenar: Coach, Planes y Retos arriba; recuerda la última');
ok(nav.v3 === 'cal' && nav.calHid && nav.v4 === 'hist' && nav.progCur === 'prog' && nav.progHid && nav.hid, 'Calendario y Progreso: pestañas propias abajo, sin botones arriba');
const gap = await p.evaluate(() => { const out = []; for (const v of ['coach', 'plans', 'retos', 'cal', 'hist']) { goSec(v); const g = document.getElementById('grp-sw').getBoundingClientRect(), cs = getComputedStyle(document.getElementById('grp-sw'));
  out.push(cs.marginTop === cs.marginBottom || parseFloat(cs.marginBottom) >= parseFloat(cs.marginTop)); } return { ok: out.every(Boolean), adj: getComputedStyle(document.documentElement).webkitTextSizeAdjust || getComputedStyle(document.documentElement).textSizeAdjust }; });
ok(gap.ok && /100%/.test(gap.adj), 'botones de sección con el mismo aire abajo que arriba; la letra no se agranda al girar (' + gap.adj + ')');
// al bajar, los botones de sección (Entrenar) y los de Progreso quedan flotando arriba, con aire sobre ellos
const fl = await p.evaluate(async () => { const r = {}; for (const [v, id] of [['plans', 'grp-sw'], ['hist', 'hist-tabs']]) { goSec(v); const sc = pageScroller(); sc.scrollTo(0, 1200); await new Promise(z => setTimeout(z, 150));
  const top = document.getElementById(id).getBoundingClientRect().top, app = sc.getBoundingClientRect().top; r[v] = Math.round(top - app); sc.scrollTo(0, 0); } return r; });
ok(fl.plans >= 6 && fl.plans <= 16 && fl.hist >= 6 && fl.hist <= 16, 'al bajar, los botones de arriba quedan flotando con aire arriba ' + JSON.stringify(fl));
await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300);
const land = await p.evaluate(() => [...document.querySelectorAll('#tabs button')].filter(b => !b.classList.contains('hidden')).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), Math.round(r.width)]; }));
ok(land.length === 4 && land[1][0] >= land[0][0] + land[0][1] - 2 && land.every(r => r[1] >= 50 && r[2] >= 60), 'horizontal: las pestañas van una debajo de otra, grandes para tocar ' + JSON.stringify(land));
await p.evaluate(() => goTab('train')); await p.waitForTimeout(200); await p.screenshot({ path: D + '/horizontal.png' });
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
// Timer arriba, al lado de Retos: se ve solo el timer (sin la meta ni las opciones de Coach); al volver a Coach, todo como antes
const tm = await p.evaluate(() => { goTab('train'); document.querySelector('#grp-sw [data-sec=timer]').click();
  const vis = id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; };
  const a = { ttl: document.getElementById('h-view').textContent.trim(), cur: document.querySelector('#grp-sw [aria-current=true]').dataset.sec, timers: vis('timers'), goal: vis('coach-tabs'), chip: !!document.querySelector('#coach-tabs [data-st=timer]') };
  goTab('home'); goTab('train'); a.back = document.querySelector('#grp-sw [aria-current=true]').dataset.sec;
  document.querySelector('#grp-sw [data-sec=coach]').click(); a.c = { ttl: document.getElementById('h-view').textContent.trim(), cur: document.querySelector('#grp-sw [aria-current=true]').dataset.sec, tabs: vis('smart') && vis('dumb') && vis('abs'), timers: vis('timers') };
  const bs = [...document.querySelectorAll('#grp-sw button')]; a.fit = bs.every(b => b.scrollWidth <= b.clientWidth + 1);
  return a; });
ok(tm.cur === 'timer' && tm.timers && !tm.goal && !tm.chip, 'Timer: cuarta opción arriba, se ve solo el timer y ya no está entre las opciones de Coach');
ok(/^timer$/i.test(tm.ttl) && /coach/i.test(tm.c.ttl), `título de arriba: «${tm.ttl}» en Timer y «${tm.c.ttl}» en Coach`);
ok(tm.back === 'timer' && tm.c.cur === 'coach' && tm.c.tabs && !tm.c.timers && tm.fit, 'recuerda Timer; Coach muestra los tres entrenadores uno debajo del otro; las 5 opciones entran sin cortarse');
// reorganización: meta en Inicio, grupos desde Inicio y Perfil, Progreso sin Amigos, Perfil en 3 pestañas por tema
const ro = await p.evaluate(async () => {
  goTab('home'); const r = { goal: !!document.querySelector('#hm-goal [data-goal]'), inCoach: !!document.querySelector('#v-coach [data-goal]'), inHist: !!document.querySelector('#v-hist [data-goal]') };
  r.histChips = [...document.querySelectorAll('#hist-tabs [data-st]')].map(b => b.textContent.trim()).join(',');
  document.getElementById('hm-groups').click(); await new Promise(z => setTimeout(z, 300)); r.groups = !!document.querySelector('#sheet-root #friends') && /Amigos y grupos/.test(document.getElementById('sheet-root').textContent); closeSheet();
  openProfiles(); await new Promise(z => setTimeout(z, 300)); const root = document.getElementById('sheet-root');
  r.pfTabs = [...root.querySelectorAll('.subtabs[data-group=pf] [data-st]')].map(b => b.textContent.trim()).join(',');
  const inPane = (pane, id) => !!root.querySelector(`[data-pane="pf:${pane}"] #${id}`);
  r.where = { voice: inPane('train', 'pf-voice'), hr: inPane('train', 'pf-hr'), goal: inPane('train', 'pf-goal'), gap: inPane('train', 'pf-gap'), bg: inPane('train', 'pf-bg'),
    theme: inPane('app', 'pf-theme'), lang: inPane('app', 'pf-lang'), install: inPane('app', 'pf-install'), cloud: inPane('app', 'pf-cloud'), animc: inPane('app', 'pf-animc'), diag: inPane('app', 'pf-diag'), groups: inPane('prof', 'pf-groups') };
  closeSheet(); return r; });
ok(ro.goal && !ro.inCoach && !ro.inHist, 'la meta de la semana está en Inicio (ya no arriba de Coach ni de Progreso)');
ok(ro.histChips === 'Resumen,Cuerpo,Logros', 'Progreso: Resumen, Cuerpo y Logros: ' + ro.histChips);
const ss = await p.evaluate(() => { goSec('hist'); const sum = document.querySelector('[data-pane="hist:sum"]'), btns = [...sum.querySelectorAll('.hs-links .ag b')].map(b => b.textContent);
  document.getElementById('sess-btn').click(); const vis = id => !document.querySelector(`[data-pane="${id}"]`).classList.contains('hidden');
  const r = { btns, list: vis('hist:list'), sum: vis('hist:sum'), mark: document.querySelector('#hist-tabs [aria-selected=true]').dataset.st, rows: document.getElementById('hist-list').children.length };
  document.getElementById('sess-back').click(); r.back = vis('hist:sum') && !vis('hist:list'); return r; });
ok(ss.btns.join() === 'Resumen por semana,Historial de sesiones,Evaluación de 4 semanas' && ss.list && !ss.sum && ss.mark === 'sum' && ss.rows > 0 && ss.back, 'Resumen: «Historial de sesiones» debajo de «Resumen por semana», abre la lista y «‹ Resumen» vuelve ' + JSON.stringify(ss));
ok(ro.groups, 'Inicio → Tus amigos → «Grupos» abre amigos y grupos');
ok(ro.pfTabs === 'Perfil,Entrenamiento,App y datos' && Object.values(ro.where).every(Boolean), 'Perfil en 3 pestañas y cada opción en su lugar: ' + ro.pfTabs + ' ' + JSON.stringify(ro.where));
// en todos los temas, el texto de cada tipo de botón se lee (contraste ≥ 3 con su fondo); antes «Cancelar» quedaba negro sobre negro en Alto contraste
const ctr = await p.evaluate(() => { const out = [];
  const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const [r, g, b] = m.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = (c.match(/[\d.]+/g) || []).map(Number); if (a.length && (a.length < 4 || a[3] > 0.5)) return c; } return 'rgb(0,0,0)'; };
  const old = S.theme;
  for (const th of Object.keys(THEMES)) { S.theme = th; applyTheme();
    sheet('<button class="btn" id="cx1">Empezar</button><button class="btn ghost" id="cx2">Volver</button><button class="btn danger" id="cx3">Cancelar</button><button class="btn ghost small" id="cx4">Ajustes</button>', () => {});
    for (const id of ['cx1', 'cx2', 'cx3', 'cx4']) { const e = document.getElementById(id); const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < 3) out.push(th + ':' + id + '=' + r.toFixed(2) + ' ' + getComputedStyle(e).color + ' on ' + bgOf(e)); }
    closeSheet(); }
  S.theme = old; applyTheme(); return out; });
ok(!ctr.length, 'botones legibles en todos los temas ' + ctr.join(' '));
// día sin nada: «Hoy es descanso»
const rest = await p.evaluate(() => { setRetos({}); renderHome(); return document.getElementById('hm-today').textContent; });
ok(/Hoy es descanso/.test(rest), 'sin nada para hoy: «Hoy es descanso»');
// lo que publico para los amigos incluye lo último que hice
const ex = await p.evaluate(() => frExtra());
ok(Array.isArray(ex.act) && ex.act.length === 3 && ex.act[0].t && ex.act[0].at, 'publico lo último que hice para mis amigos');
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
