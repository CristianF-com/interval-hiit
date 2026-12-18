// 7 minutos: tarjeta en Inicio, microplanes de 7 días, registro en el calendario sin programar días y logros
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
await p.evaluate(() => { saveHistory([{ at: Date.now() - 3 * 864e5, secs: 900, full: true, w: { kind: 'coach', title: 'Sesión', rounds: [], sk: { w: 40, R: 1, n: 0 }, parts: ['all'], level: 2 }, reps: {} }]); checkAwards(false); show('home'); });
await p.waitForTimeout(400);
// datos de los microplanes: ejercicios que existen y ~7 minutos
const d = await p.evaluate(() => Object.entries(M7).map(([k, P7]) => ({ k, ok: [P7.a, P7.b].every(x => x.ids.length === 12 && x.ids.every(id => CATALOG[id] && CATALOG[id].t === 'x')), s: [m7Secs(P7.a), m7Secs(P7.b)] })));
ok(d.length === 4 && d.every(x => x.ok), 'cuatro microplanes de 12 ejercicios que existen en el catálogo');
ok(d.every(x => x.s.every(s => s >= 400 && s <= 480)), 'cada sesión dura alrededor de 7 minutos: ' + d.map(x => x.s.join('/')).join(' '));
ok(await p.evaluate(() => { const w = m7Workout('suave', 1), tl = buildTimeline(w); return tl.filter(s => s.k === 'work').length === 12 && !tl.some(s => s.k === 'work' && ex(s.ex).j); }), '«Sin saltos» arma 12 ejercicios sin ninguno con salto');
ok(await p.isVisible('#hm-7') && /Elegí un microplan/.test(await p.textContent('.hm-7')), 'Inicio tiene el botón «7 minutos» (sin microplan elegido)');
await p.click('#hm-7'); await p.waitForTimeout(400);
ok(await p.locator('#sheet-root .m7-pl').count() === 4, 'al tocarlo se elige entre los 4 microplanes');
await p.screenshot({ path: D + '/m7-elegir.png' });
await p.click('#sheet-root [data-m7="clasico"]'); await p.waitForTimeout(500);
ok(await p.evaluate(() => currentView === 'preview' && /7 minutos · Clásico · Día 1/.test(document.getElementById('pv-title').textContent) && document.getElementById('pv-coach-btns').classList.contains('hidden')), 'elegirlo activa el microplan y abre el día 1');
// hacerlo hoy
await p.evaluate(() => { startWorkout(W); finish(true, 'done'); }); await p.waitForTimeout(900);
await p.evaluate(() => { document.getElementById('award-root').innerHTML = ''; document.getElementById('d-ok').click(); }); await p.waitForTimeout(500);
ok(await p.evaluate(() => currentView === 'home'), 'al terminar, «Listo» vuelve a Inicio');
const r1 = await p.evaluate(() => {
  const H = PS.get('history', []), ag = agendaCore(), today = ag[dkey(Date.now())] || [], tom = ag[dkey(Date.now() + 864e5)] || [];
  return { m7: H[0].w.m7, card: document.querySelector('.hm-7').textContent.replace(/\s+/g, ' '), today: today.filter(x => x.type === 'done' && x.x.w.m7).length, tom: tom.length, aw: !!(PS.get('awards', {}) || {}).m7a };
});
ok(r1.m7 && r1.m7.p === 'clasico' && r1.m7.d === 1, 'la sesión se guarda en el historial como 7 minutos, día 1');
ok(r1.today === 1 && r1.tom === 0, 'aparece hecha hoy en el calendario y no programa los días siguientes');
ok(/Hoy ya lo hiciste/.test(r1.card) && /Día 1 de 7/.test(r1.card), 'la tarjeta muestra que hoy ya lo hiciste: ' + r1.card);
ok(r1.aw, 'logro «Primeros 7 minutos»');
ok(await p.evaluate(() => m7Day() === 1), 'si lo repetís hoy, sigue siendo el día 1 (avanza por días distintos)');
// 7 días seguidos completos, más una segunda sesión hoy
await p.evaluate(() => {
  const now = Date.now(), H = PS.get('history', []).filter(x => !x.w.m7);
  m7Set({ p: 'clasico', since: now - 10 * 864e5 });
  for (let i = 6; i >= 0; i--) H.unshift({ at: now - i * 864e5, secs: 470, full: true, w: m7Workout('clasico', 7 - i), reps: {} });
  H.unshift({ at: now + 1000, secs: 470, full: true, w: m7Workout('clasico', 7), reps: {} });
  saveHistory(H); checkAwards(false); show('home');
});
await p.waitForTimeout(400);
const r2 = await p.evaluate(() => ({ fin: m7Finished(), card: document.querySelector('.hm-7').textContent.replace(/\s+/g, ' '), aw: PS.get('awards', {}) || {}, done: m7Completed() }));
ok(r2.fin && /Microplan terminado/.test(r2.card), 'a los 7 días el microplan queda terminado: ' + r2.card);
ok(r2.done.clasico === 1, 'cuenta 1 microplan clásico terminado');
ok(r2.aw.m7p && r2.aw.m7row && r2.aw.m7x2, 'logros «Microplan completo», «7 días seguidos» y «Doble ración»');
await p.click('#hm-7'); await p.waitForTimeout(400);
ok(/Terminaste el microplan Clásico/.test(await p.textContent('#sheet-root')), 'al tocarlo de nuevo ofrece repetirlo o elegir otro');
await p.click('#sheet-root [data-m7="core"]'); await p.waitForTimeout(400);
ok(await p.evaluate(() => m7State().p === 'core' && /Core y postura · Día 1/.test(document.getElementById('pv-title').textContent)), 'elegir otro empieza su día 1');
await p.evaluate(() => show('home')); await p.waitForTimeout(300);
await p.screenshot({ path: D + '/m7-inicio.png' });
ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
