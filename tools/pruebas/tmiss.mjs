// calendario: días que tocaba entrenar y no se hizo nada → en rojo («No hecho»)
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
// un reto que toca hoy: queda anotado como programado
const rec = await p.evaluate(() => { setRetos({ squats: { k: 0, stage: 1, day: 2, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: Date.now() - 5e8, nextAt: 0, log: [], best: 10 } }); buildAgenda(); return PS.get('agRec', {})[dkey(Date.now())]; });
ok(rec && rec.some(t => /sentadillas/i.test(t.t) && t.m === 'reto:squats'), 'lo programado para hoy queda anotado: ' + JSON.stringify(rec));
// dos días pasados con algo programado: uno sin entrenar y otro entrenado
const r = await p.evaluate(() => {
  const k1 = dkey(addDays(Date.now(), -3)), k2 = dkey(addDays(Date.now(), -2)), k3 = dkey(addDays(Date.now(), -1));
  const a = PS.get('agRec', {}); a[k1] = ['Plan · día 3']; a[k2] = ['Reto sentadillas · día 2']; PS.set('agRec', a);
  const H = PS.get('history', []); H.unshift({ at: addDays(Date.now(), -2) + 3600e3 * 10, secs: 900, full: true, w: { kind: 'reto', reto: 'squats', title: 'Sentadillas', sets: [10] }, reps: {} }); saveHistory(H);
  calMonth = null; calSel = k1; show('cal'); renderCal();
  const cell = k => document.querySelector(`.cd[data-k="${k}"]`);
  return { k1, miss1: cell(k1) && cell(k1).classList.contains('miss'), miss2: cell(k2) && cell(k2).classList.contains('miss'), miss3: cell(k3) && cell(k3).classList.contains('miss'),
    dot: !!(cell(k1) && cell(k1).querySelector('.dt.miss')), detail: document.getElementById('cal-day').textContent.replace(/\s+/g, ' ') };
});
ok(r.miss1 && r.dot, 'día con plan y sin entrenar: en rojo con punto rojo');
ok(!r.miss2, 'día programado pero entrenado: no se marca');
ok(!r.miss3, 'día sin nada programado: no se marca');
ok(/Plan · día 3/.test(r.detail) && /No hecho/.test(r.detail), 'al tocarlo dice qué tocaba y «No hecho»: ' + r.detail.slice(0, 80));
ok(await p.evaluate(() => [...document.querySelectorAll('#v-cal .legend')].some(l => /No hecho/.test(l.textContent) && l.querySelector('.dt.miss'))), 'en la leyenda: «No hecho»');
await p.evaluate(() => document.querySelector('.cal').scrollIntoView());
await p.screenshot({ path: D + '/cal-no-hecho.png' });
// lo de hoy no se da por perdido
ok(await p.evaluate(() => !document.querySelector(`.cd[data-k="${dkey(Date.now())}"]`).classList.contains('miss')), 'hoy nunca se marca como no hecho');
// cuatro retos un mismo día y se hizo uno: los otros tres quedan como no hechos
const r4 = await p.evaluate(() => {
  const k = dkey(addDays(Date.now(), -5)), a = PS.get('agRec', {});
  a[k] = ['squats', 'pushups', 'pullups', 'situps'].filter(q => RETOS[q]).map((q, i) => ({ t: 'Reto ' + RETOS[q].n.toLowerCase() + ' · día ' + (i + 1), m: 'reto:' + q }));
  PS.set('agRec', a);
  const H = PS.get('history', []); H.unshift({ at: addDays(Date.now(), -5) + 3600e3 * 9, secs: 600, full: true, w: { kind: 'reto', reto: a[k][0].m.slice(5), title: 'x', sets: [10] }, reps: {} }); saveHistory(H);
  calMonth = null; calSel = k; renderCal(); const cell = document.querySelector(`.cd[data-k="${k}"]`);
  return { n: a[k].length, miss: missedOn(k, buildAgenda()[k]), red: cell ? cell.querySelectorAll('.dt.miss').length : -1, cls: cell && cell.classList.contains('miss') };
});
ok(r4.n >= 3 && r4.miss && r4.miss.length === r4.n - 1 && r4.red === r4.n - 1 && r4.cls, `de ${r4.n} retos programados se hizo 1: ${r4.miss && r4.miss.length} no hechos, ${r4.red} puntos rojos`);
// registro viejo (solo títulos): el reto que se hizo no tapa a los demás
const rl = await p.evaluate(() => { const k = dkey(addDays(Date.now(), -6)), a = PS.get('agRec', {}), qs = Object.keys(RETOS).slice(0, 2);
  a[k] = qs.map(q => 'Reto ' + RETOS[q].n.toLowerCase() + ' · día 1'); PS.set('agRec', a);
  const H = PS.get('history', []); H.unshift({ at: addDays(Date.now(), -6) + 3600e3 * 9, secs: 600, full: true, w: { kind: 'reto', reto: qs[0], title: 'x', sets: [10] }, reps: {} }); saveHistory(H);
  return missedOn(k, buildAgenda()[k]); });
ok(rl && rl.length === 1, 'registros viejos también: queda el reto no hecho ' + JSON.stringify(rl));
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
