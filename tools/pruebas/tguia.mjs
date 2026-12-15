// Inicio: «Siguiente» + lista + momentos del día, carga, objetivo, «¿cómo llegas hoy?» y recordatorios
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
// primera vez: en Coach se pide el objetivo
await p.evaluate(() => goSec('coach')); await p.waitForTimeout(200);
ok(await p.isVisible('#coach-obj #hm-obj'), 'Coach (primera vez): pide el objetivo');
await p.click('#coach-obj #hm-obj'); await p.waitForTimeout(300);
await p.click('#ob-g [data-v=fuerza]'); await p.click('#ob-d [data-v="3"]'); await p.click('#ob-m [data-v="20"]'); await p.waitForTimeout(100);
const path = await p.evaluate(() => [...document.querySelectorAll('#ob-path [data-ob] b')].map(x => x.textContent));
ok(/Mancuernas/.test(path[0]) && path.length >= 2, 'objetivo fuerza → camino recomendado: ' + path.join(' | '));
await p.click('#ob-ok'); await p.waitForTimeout(200);
ok(await p.evaluate(() => S.obj && S.obj.g === 'fuerza' && S.obj.d === 3 && S.obj.m === 20 && S.goal.v === 3 && !document.querySelector('#coach-obj #hm-obj')), 'se guarda el objetivo (y la meta semanal = días elegidos)');
// 4 retos hoy + HIIT de tren superior: carga y repartir
await p.evaluate(() => { const now = Date.now(), R = {};
  ['squats', 'pushups', 'pullups', 'situps'].forEach(k => R[k] = { k: 0, stage: 1, day: 2, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: now - 9 * 864e5, nextAt: 0, log: [], best: 20 });
  setRetos(R); saveHistory([{ at: now - 864e5, secs: 600, full: true, w: { kind: 'reto', reto: 'squats', title: 'Sentadillas', sets: [10] }, reps: {} }]);
  const I = 4; const n = { I, tests: [], sessions: 2, maxDur: 1800, nextAt: now - 1000, log: [], opts: smartOpts(null) }; n.next = genSmart(n); n.next.focus = 2; setSmart(n);
  PS.set('moments', {}); goTab('home'); });
await p.waitForTimeout(500);
const h1 = await p.evaluate(() => ({ next: document.querySelector('.hm-next b') && document.querySelector('.hm-next b').textContent, k: document.querySelector('.hm-next-k').textContent, rows: document.querySelectorAll('#hm-today .hm-row').length, mo: document.querySelectorAll('#hm-today .hm-mo').length, warn: document.querySelector('.hm-warn') && document.querySelector('.hm-warn').textContent.replace(/\s+/g, ' '), split: !!document.getElementById('hm-split') }));
ok(h1.next && /1 de 5/.test(h1.k) && h1.rows === 5 && h1.mo === 5, 'Inicio: «Siguiente» arriba y la lista del día con su momento ' + JSON.stringify({ next: h1.next, k: h1.k, rows: h1.rows }));
ok(h1.warn && /pecho y brazos/.test(h1.warn) && h1.split, 'carga: avisa que flexiones y tren superior trabajan lo mismo, y ofrece repartir: ' + (h1.warn || '').slice(0, 140));
await p.screenshot({ path: D + '/guia-inicio.png' });
// (la prueba hace de cuenta que es de mañana: de noche ya no queda día para repartir)
await p.evaluate(() => { window.momentNow = () => 'm'; renderHome(); }); await p.waitForTimeout(200);
await p.click('#hm-split'); await p.waitForTimeout(400);
const h2 = await p.evaluate(() => { const M = PS.get('moments', {}); const ag = buildAgenda()[dkey(Date.now())].filter(x => x.type !== 'done');
  const byMo = {}; ag.forEach(x => { const m = M[moKey(x)]; (byMo[m] = byMo[m] || []).push(groupsOf(x)); });
  const clash = Object.values(byMo).some(L => { const seen = new Set(); return L.some(gs => gs.some(g => g !== 'c' && (seen.has(g) || !seen.add(g)) )); });
  return { n: Object.keys(M).length, mos: Object.keys(byMo), clash, heads: [...document.querySelectorAll('#hm-today .hm-sub')].map(x => x.textContent) }; });
ok(h2.n === 5 && h2.mos.length >= 2 && !h2.clash, 'repartir: cada cosa a un momento, sin juntar los mismos músculos ' + JSON.stringify(h2));
// cambiar el momento de una a mano: el «Siguiente» respeta el momento actual
await p.evaluate(() => { PS.set('moments', { 'reto:pullups': momentNow() }); renderHome(); }); await p.waitForTimeout(200);
ok(await p.evaluate(() => /Dominadas/i.test(document.querySelector('.hm-next b').textContent)), 'lo del momento en que estás va primero en «Siguiente»');
await p.click('#hm-today .hm-row [data-mk]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.querySelectorAll('.hm-mo-opt').length === 4), 'tocar el momento abre Mañana / Tarde / Noche / Cuando quieras');
await p.evaluate(() => document.querySelector('.hm-mo-opt[data-v="n"]').click()); await p.waitForTimeout(300);
// se sigue pudiendo empezar desde el entrenador y el calendario
await p.evaluate(() => goSec('coach')); await p.waitForTimeout(200);
ok(await p.isVisible('#sm-go'), 'se sigue pudiendo empezar desde el entrenador');
await p.evaluate(() => goSec('cal')); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.querySelectorAll('#cal-day [data-open]').length >= 5), 'y desde el calendario');
// ¿cómo llegas hoy?: pregunta una vez por día y suaviza
await p.evaluate(() => goSec('coach')); await p.waitForTimeout(200);
const base = await p.evaluate(() => ({ w: getSmart().next.sk.w, r: getSmart().next.sk.r, R: getSmart().next.rounds.length }));
await p.click('#sm-go'); await p.waitForTimeout(300); await p.click('#start'); await p.waitForTimeout(300);
ok(await p.isVisible('#rd-e') && await p.isVisible('#rd-s') && await p.isVisible('#rd-d'), '«¿Cómo llegas hoy?» antes de empezar');
await p.click('#rd-e [data-v="1"]'); await p.click('#rd-s [data-v="2"]'); await p.click('#rd-d [data-v="5"]');
ok(/suavizada/i.test(await p.textContent('#rd-res')), 'cansado → avisa que la sesión se suaviza');
await p.click('#rd-go'); await p.waitForTimeout(600);
const adj = await p.evaluate(() => ({ run: P.running, w: P.w.sk.w, r: P.w.sk.r, R: P.w.rounds.length, ready: P.w.ready, orig: getSmart().next.sk.w }));
ok(adj.run && adj.ready === 'soft' && adj.w < base.w && adj.r > base.r && adj.orig === base.w, `sesión suavizada: ${base.w}/${base.r} s → ${adj.w}/${adj.r} s, rondas ${base.R} → ${adj.R} (el entrenador no cambia)`);
await p.evaluate(() => { P.running = false; closePlayer && closePlayer(); }).catch(() => {});
await p.evaluate(() => { try { document.getElementById('player').classList.add('hidden'); P.running = false; } catch (e) {} });
const again = await p.evaluate(() => { let asked = false; const o = sheet; window.sheet = (...a) => { asked = true; return o(...a); }; const w = clone(getSmart().next); startWorkout(w); const r = { asked, ready: P.w.ready }; window.sheet = o; P.running = false; document.getElementById('player').classList.add('hidden'); return r; });
ok(!again.asked && again.ready === 'soft', 'la segunda vez en el día no vuelve a preguntar (usa la respuesta de hoy)');
const off = await p.evaluate(() => { PS.set('ready', null); S.askReady = false; let asked = false; const o = sheet; window.sheet = (...a) => { asked = true; return o(...a); }; startWorkout(clone(getSmart().next)); const r = !asked && !P.w.ready; window.sheet = o; P.running = false; document.getElementById('player').classList.add('hidden'); S.askReady = true; return r; });
ok(off, 'se puede desactivar en Perfil → Entrenamiento');
// mancuernas: menos series y más descanso
const dbx = await p.evaluate(() => { const w = { kind: 'db', items: [{ id: 'x', sets: 3, rest: 60, reps: 10 }], restEx: 90 }; const a = readyAdjust(w, 'soft'); return [a.items[0].sets, a.items[0].rest, a.restEx, w.items[0].sets]; });
ok(dbx.join() === '2,75,113,3', 'mancuernas cansado: una serie menos y más descanso ' + dbx.join());
// recordatorios: archivo de calendario con aviso
const ics = await p.evaluate(() => { S.moT = { m: '07:30', t: '14:00', n: '21:15' }; return icsText({ mo: ['m', 'n'], days: [0, 2, 4] }); });
ok(/BEGIN:VCALENDAR/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 2 && /T073000/.test(ics) && /T211500/.test(ics) && /BYDAY=MO,WE,FR/.test(ics) && /BEGIN:VALARM/.test(ics), 'recordatorios: eventos semanales con aviso a la hora de cada momento');
await p.evaluate(() => { closeSheet(); openProfiles(); setSubtab('pf', 'train', document.getElementById('sheet-root')); }); await p.waitForTimeout(300);
ok(await p.isVisible('#pf-obj') && await p.isVisible('#pf-ready') && await p.isVisible('#pf-remind'), 'Perfil → Entrenamiento: objetivo, cómo llego y recordatorios');
await p.click('#pf-remind'); await p.waitForTimeout(300);
ok(await p.isVisible('[data-rm=m]') && await p.isVisible('[data-rt=t]') && await p.isVisible('#rm-go'), 'recordatorios: momentos, horas, días y «Agregar al calendario»');
await p.screenshot({ path: D + '/guia-record.png' });
// técnica: todos los ejercicios tienen claves y un error común; se ve en la lista, la Biblioteca y el reproductor
const tc = await p.evaluate(() => { const ids = Object.keys(CATALOG).filter(k => k !== 'pause'); const sin = ids.filter(k => { const T = tecOf(k); return !T || T.k.length < 2 || !T.e; }); return { n: ids.length, sin, l: tecOf('squats_l') && tecOf('squats_l').k[0], db: tecOf('db_row') && tecOf('db_row').e }; });
ok(tc.n > 180 && !tc.sin.length && tc.l && tc.db, `técnica en los ${tc.n} ejercicios (también por lado y con mancuernas) ${tc.sin.join(' ')}`);
await p.evaluate(() => { closeSheet(); goSec('coach'); }); await p.waitForTimeout(200); await p.click('#sm-go'); await p.waitForTimeout(300);
await p.click('#pv-list .ex [data-toggle]'); await p.waitForTimeout(200);
ok(await p.evaluate(() => { const t2 = document.querySelector('#pv-list .ex.open .tec, #pv-list .ex .tec'); return !!t2 && t2.getClientRects().length > 0 && /Evita/.test(t2.textContent); }), 'en la sesión, al tocar un ejercicio: técnica con claves y error a evitar');
await p.evaluate(() => { goSec('coach'); openLib && openLib(); }).catch(() => {});
await p.evaluate(() => openTec('push_ups')); await p.waitForTimeout(400);
ok(await p.evaluate(() => !!document.querySelector('#sheet-root #tec-anim svg') && /Codos/.test(document.querySelector('#sheet-root .tec').textContent)), 'Biblioteca: hoja con la animación y la técnica');
await p.evaluate(() => closeSheet());
const cue = await p.evaluate(() => { const w = clone(getSmart().next); w.ready = 'ok'; startWorkout(w); const c1 = document.getElementById('p-cue').textContent; const r = { prep: c1 }; P.running = false; document.getElementById('player').classList.add('hidden'); return r; });
ok(/✓/.test(cue.prep) && /✗/.test(cue.prep), 'reproductor: en la preparación, las claves y el error del ejercicio que viene');
// evaluación de 4 semanas
const ev = await p.evaluate(() => { const now = Date.now(), D = 864e5, H = [];
  for (let i = 0; i < 12; i++) H.push({ at: now - i * 2.3 * D, secs: 1500, full: true, w: { kind: 'coach', title: 'x', parts: ['all'], rounds: [], sk: { w: 40, r: 20 } }, reps: {} });
  for (let i = 0; i < 5; i++) H.push({ at: now - 30 * D - i * 4 * D, secs: 1200, full: true, w: { kind: 'coach', title: 'x', parts: ['all'], rounds: [], sk: { w: 40, r: 20 } }, reps: {} });
  H.sort((a, b) => b.at - a.at); saveHistory(H);
  const sm = getSmart(); sm.log = [{ at: now - 50 * D, I: 3 }, { at: now - 2 * D, I: 4.5 }]; sm.I = 4.5; setSmart(sm);
  PS.set('body', [{ at: now - D, kg: 78.4, waist: 88 }, { at: now - 35 * D, kg: 80.1, waist: 91 }]); PS.set('evalSeen', 0);
  const E = evalData(); return { a: E.A.n, b: E.B.n, lv: E.lv[0] && [E.lv[0].was, E.lv[0].now], body: E.body.map(x => [x.k, x.was, x.now]), due: evalDue(), tips: evalTips(E) }; });
ok(ev.a >= 11 && ev.a <= 12 && ev.b === 5 && ev.lv && ev.lv[0] === 3 && ev.lv[1] === 4.5 && ev.body.length === 2 && ev.due && ev.tips.length, 'evaluación: compara 4 semanas con las anteriores (sesiones, nivel, cuerpo) y da consejos ' + JSON.stringify(ev));
await p.evaluate(() => { closeSheet(); goTab('home'); }); await p.waitForTimeout(400);
ok(await p.isVisible('#hm-eval'), 'Inicio avisa que hay una evaluación nueva');
await p.click('#hm-eval'); await p.waitForTimeout(400);
const evs = await p.evaluate(() => ({ rows: document.querySelectorAll('#sheet-root .ev-r').length, up: document.querySelectorAll('#sheet-root .ev-r small.up').length, tips: document.querySelectorAll('#sheet-root .ev-tips p').length, seen: PS.get('evalSeen', 0) > 0 }));
ok(evs.rows >= 6 && evs.up >= 3 && evs.tips >= 1 && evs.seen, 'la evaluación muestra la comparación, las mejoras en verde y qué ajustar ' + JSON.stringify(evs));
await p.screenshot({ path: D + '/evaluacion.png' });
await p.evaluate(() => { closeSheet(); renderHome(); }); await p.waitForTimeout(300);
ok(!(await p.isVisible('#hm-eval')), 'vista la evaluación, el aviso desaparece hasta dentro de 4 semanas');
await p.evaluate(() => goSec('hist')); await p.waitForTimeout(300);
ok(await p.isVisible('#eval-btn'), 'Progreso → Resumen: «Evaluación de 4 semanas» siempre a mano');
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
