// coach por repeticiones / a tu ritmo, saltar calentamiento y estiramiento, marcar como hecho,
// retomar sesiones viejas, tabla de repeticiones en el historial y calibración de sensores (opcional)
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
const noAward = () => p.evaluate(() => { const a = document.getElementById('award-root'); if (a) a.innerHTML = ''; });
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);

// --- coach: cómo se cuenta cada ejercicio
const amt = await p.evaluate(() => {
  const out = {};
  for (const m of ['t', 'r', 'p']) {
    S.amt = m; let w, tl; for (let i = 0; i < 50; i++) { w = generate(); tl = buildTimeline(w); if (tl.some(s => s.k === 'work' && !s.soft && amtOK(s.ex))) break; }
    const main = tl.filter(s => s.k === 'work' && !s.soft);
    out[m] = { reps: main.filter(s => s.reps).length, cnt: main.filter(s => s.cnt).length, timed: main.filter(s => !s.reps && !s.cnt).length,
      holdsTimed: main.filter(s => !amtOK(s.ex)).every(s => !s.reps && !s.cnt), cntOk: main.filter(s => s.cnt).every(s => s.dur === Math.ceil(s.cnt * s.pace)) };
  }
  S.amt = 't'; return out;
});
ok(amt.t.reps === 0 && amt.t.cnt === 0, 'por tiempo: todo con reloj');
ok(amt.r.reps > 0 && amt.r.holdsTimed, 'por repeticiones: esperan ✓ (planchas y continuos siguen por tiempo) ' + JSON.stringify(amt.r));
ok(amt.p.cnt > 0 && amt.p.cntOk && amt.p.holdsTimed, 'a tu ritmo: repeticiones con el tiempo calculado ' + JSON.stringify(amt.p));
await p.evaluate(() => show('coach')); await p.waitForTimeout(300);
ok(await p.evaluate(() => !!document.querySelector('#co-amt .seg') || !!document.querySelector('.amt-row .seg')), 'el selector está en las opciones del coach');
// el ritmo medido acorta el tiempo
const pr = await p.evaluate(() => { S.amt = 'p'; const sk = { w: 40 }; const slow = amtFor([['squats']], sk).amtx.squats; const real = buildPaces; buildPaces = () => ({ [paceKey('squats')]: [1.6, 1.6, 1.6, 1.6, 1.6, 1.6] }); const fast = amtFor([['squats']], sk).amtx.squats; buildPaces = real; S.amt = 't'; return { slow, fast }; });
ok(pr.fast.cnt === pr.slow.cnt && pr.fast.pace < pr.slow.pace, 'a tu ritmo: mismo objetivo, menos tiempo si vas más rápido ' + JSON.stringify(pr));

// automático: por tiempo hasta 3 sesiones medidas de ese ejercicio; después a tu ritmo
const au = await p.evaluate(() => {
  S.amt = 'a'; const sk = { w: 40 };
  const before = amtFor([['squats', 'push_ups']], sk).amtx;
  const real = progData; progData = () => ({ ex: { [paceKey('squats')]: [{ at: 1, v: 2.2 }, { at: 2, v: 2.0 }, { at: 3, v: 1.8 }] }, kg: {}, sess: [], rp: {} });
  const after = amtFor([['squats', 'push_ups']], sk).amtx; progData = real; S.amt = 't';
  return { before, after };
});
ok(!Object.keys(au.before).length, 'automático sin datos: todo por tiempo');
ok(au.after.squats && au.after.squats.cnt > 0 && au.after.squats.pace === 2 && !au.after.push_ups, 'automático con 3 sesiones de sentadillas: esas a tu ritmo (2 s), las flexiones siguen por tiempo ' + JSON.stringify(au.after));
// --- menú de pausa: saltar calentamiento, saltar estiramiento, terminar sin estirar / marcar como hecho
await p.evaluate(() => { S.warmup = true; S.cooldown = true; S.amt = 't'; const w = generate(); startWorkout(w); step(1, true); });
await p.waitForTimeout(300);
await p.evaluate(() => openMenu()); await p.waitForTimeout(200);
ok(await p.isVisible('[data-m="skipwarm"]'), 'en el calentamiento: «Saltar el calentamiento»');
await p.click('[data-m="skipwarm"]'); await p.waitForTimeout(300);
const st = await p.evaluate(() => { const pt = tlParts(P.tl); return { i: P.i, main: pt.mainAt, paused: P.paused }; });
ok(st.i === st.main && !st.paused, 'salta a la primera ronda (' + st.i + ')');
await p.evaluate(() => openMenu()); await p.waitForTimeout(200);
ok(await p.isVisible('[data-m="skipcool"]') && await p.isVisible('[data-m="done"]'), 'en las rondas: «Saltar el estiramiento al final» y «Terminar: lo completé»');
await p.click('[data-m="skipcool"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => !P.tl.some(s => s.sec === 'Estiramientos') && (!P.w.cool || !P.w.cool.length)), 'sin estiramientos al final (y queda así si se retoma)');
await p.evaluate(() => { P.activeMs = 300000; openMenu(); }); await p.waitForTimeout(200);
await p.click('[data-m="done"]'); await p.waitForTimeout(1200); await noAward();
const h0 = await p.evaluate(() => PS.get('history', [])[0]);
ok(h0 && h0.full === true, '«Terminar: lo completé» lo guarda como completo');
// en los estiramientos: terminar sin estirar
await p.evaluate(() => { const d = document.getElementById('done'); if (d) d.classList.add('hidden'); const w = generate(); startWorkout(w); const pt = tlParts(P.tl); step(pt.coolAt + 1, true); P.activeMs = 300000; openMenu(); });
await p.waitForTimeout(300);
ok(await p.isVisible('[data-m="done"]') && /Sin estirar/.test(await p.textContent('[data-m="done"]')), 'en los estiramientos: «Terminar: lo completé» (sin estirar)');
await p.click('[data-m="done"]'); await p.waitForTimeout(1200); await noAward();
ok(await p.evaluate(() => PS.get('history', [])[0].full === true), 'terminar sin estirar cuenta como completo');
await p.evaluate(() => { const d = document.getElementById('done'); if (d) d.classList.add('hidden'); document.body.style.overflow = ''; });

// --- tabla de repeticiones en una sesión del historial
const hx = await p.evaluate(() => { const H = PS.get('history', []); const k = H.findIndex(x => tcStepsOf(x).length); return k; });
ok(hx >= 0, 'hay una sesión del historial con ejercicios por tiempo');
if (hx >= 0) {
  await p.evaluate(k => { lastDone = null; openHistDetail(k); }, hx); await p.waitForTimeout(300);
  ok(await p.isVisible('#hd-tc'), 'en el detalle de la sesión: botón de repeticiones');
  await p.click('#hd-tc'); await p.waitForTimeout(300);
  await p.evaluate(() => { const i = document.querySelector('#sheet-root input[id^="tc-"]'); i.value = '12'; });
  await p.click('#tc-save'); await p.waitForTimeout(900); await noAward();
  const tc = await p.evaluate(k => PS.get('history', [])[k].tc, hx);
  ok(tc && Object.values(tc)[0].n === 12, 'se guarda en esa sesión');
  ok(await p.evaluate(() => Object.keys(progData().rp).length > 0), 'cuenta para «Repeticiones en un tiempo fijo»');
}
// gráfico con dos sesiones
await p.evaluate(() => { const H = PS.get('history', []); const base = H.find(x => x.tc); const a = JSON.parse(JSON.stringify(base)); a.at -= 864e5 * 3; const k = Object.keys(a.tc)[0]; a.tc[k].n = 9; H.push(a); saveHistory(H); show('hist'); });
await p.waitForTimeout(400);
const pg = await p.evaluate(() => { const s = document.getElementById('pg-sel'); return s ? [...s.querySelectorAll('optgroup')].map(g => g.label) : []; });
ok(pg.includes('Repeticiones en un tiempo fijo'), 'Progreso: grupo «Repeticiones en un tiempo fijo» ' + JSON.stringify(pg));

// --- retomar: entrenamiento de hace 2 h → pregunta; reto a medias → aviso en Inicio
await p.evaluate(() => { const w = generate(); PS.set('session', { w, i: 5, remain: 20000, stepMs: 0, activeMs: 120000, startedAt: Date.now() - 2.2 * 3600e3, savedAt: Date.now() - 2 * 3600e3, log: [], skips: [] }); });
await p.reload(); await p.waitForTimeout(1800);
const ask = await p.evaluate(() => document.body.innerText.includes('quedó a medias'));
ok(ask, 'de hace 2 h: pregunta si sigues donde quedaste');
await p.click('#ask-ok'); await p.waitForTimeout(600);
ok(await p.evaluate(() => P.running && P.i === 5), 'al aceptar, sigue en el mismo paso');
await p.evaluate(() => { P.running = false; clearInterval(P.timer); PS.del('session'); document.getElementById('player').classList.add('hidden'); document.body.style.overflow = ''; });
await p.evaluate(() => { setRetos({ squats: { k: 0, stage: 1, day: 1, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: Date.now() - 5e8, nextAt: 0, log: [], best: 10 } }); PS.set('rsession', { key: 'squats', d: retoDays('squats', 0, 1)[1], set: 2, count: 3, done: [5, 4], phase: 'rest', restLen: 60, restLeft: 30000, initial: false, mode: 'toque', sens: 3, tempo: 3, savedAt: Date.now() - 3 * 3600e3 }); show('coach'); renderResume(); });
await p.waitForTimeout(300);
ok(/Reto a medias/.test(await p.textContent('#resume')), 'reto a medias viejo: aviso en Inicio');
await p.click('#rs-go'); await p.waitForTimeout(600);
ok(await p.evaluate(() => RP.key === 'squats' && RP.set === 2 && RP.phase !== 'idle'), 'Reanudar sigue el reto en la serie 3');
await p.evaluate(() => { try { document.querySelector('#rplayer').classList.add('hidden'); RP.phase = 'idle'; clearInterval(RP.timer); PS.del('rsession'); } catch (e) {} document.body.style.overflow = ''; });

// --- calibración de sensores (opcional)
ok(await p.evaluate(() => JSON.stringify([sensPick({ 1: 1, 2: 3, 3: 3, 4: 3, 5: 6 }), sensPick({ 1: 0, 2: 1, 3: 2, 4: 5, 5: 9 })])) === JSON.stringify([{ sens: 3, exact: true }, { sens: 3, exact: false }]), 'elige la sensibilidad del medio entre las que contaron 3');
await p.evaluate(() => openProfiles()); await p.waitForTimeout(300);
await p.evaluate(() => setSubtab('pf', 'train', document.getElementById('sheet-root'))); await p.waitForTimeout(200);
ok(await p.evaluate(() => !!document.querySelector('[data-cal="squats:original"]')), 'Ajustes: sección de sensores con «Calibrar»');
ok(!(await p.$('#pf-cal-x')), 'sin calibraciones no aparece «Volver a lo estándar»');
await p.evaluate(() => { const c = { 'squats:original': 4 }; PS.set('sensCal', c); const a = getRetos(); a.squats.mode = 'original'; a.squats.sens = 4; setRetos(a); closeSheet(); openProfiles(); setSubtab('pf', 'train', document.getElementById('sheet-root')); });
await p.waitForTimeout(300);
ok(/calibrado \(4\)/.test(await p.textContent('[data-cal="squats:original"]').then(() => p.evaluate(() => document.querySelector('[data-cal="squats:original"]').closest('.tg-row').textContent))), 'muestra «calibrado (4)»');
ok(await p.evaluate(() => sensCalFor('squats', 'original')) === 4, 'la calibración se usa para ese reto');
await p.click('#pf-cal-x'); await p.waitForTimeout(300);
await p.click('#ask-ok'); await p.waitForTimeout(500);
ok(await p.evaluate(() => !PS.get('sensCal', null) && getRetos().squats.sens === 3), '«Volver a lo estándar» borra la calibración y deja 3');
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
