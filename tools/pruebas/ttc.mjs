// ejercicios por tiempo: «¿Cuántas hiciste?» en el descanso (opcional) y tabla al terminar que cuenta en estadísticas
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
// sesión con ejercicios por tiempo (se busca una generada que tenga uno que cuente repeticiones)
const j = await p.evaluate(() => {
  for (let t = 0; t < 300; t++) {
    const w = generate(); let tl; try { tl = buildTimeline(w); } catch (e) { continue; }
    const i = tl.findIndex((s, k) => timedStep(s) && ['sq', 'pu', 'ab', 'bu'].includes(repCat(s.ex)) && tl[k + 1] && tl[k + 1].k === 'rest');
    // al menos dos descansos después de ejercicios por tiempo (la prueba usa el segundo)
    const pairs = tl.filter((s, k) => k > i + 1 && timedStep(s) && tl[k + 1] && tl[k + 1].k === 'rest').length;
    if (i >= 0 && pairs >= 1 && tl.filter(timedStep).length >= 2) { startWorkout(w); step(i + 1, true); window.__cat = repCat(tl[i].ex); return i; }
  }
  return -1;
});
ok(typeof j === 'number' && j >= 0, 'hay un descanso después de un ejercicio por tiempo (' + j + ')');
await p.waitForTimeout(300);
ok(await p.isVisible('#p-cnt-open'), 'en el descanso aparece «¿Cuántas hiciste?»');
ok(await p.isVisible('#p-skiprest') && await p.isVisible('#p-rest10'), 'siguen los botones de la pausa');
await p.click('#p-cnt-open'); await p.waitForTimeout(200);
ok(await p.isVisible('#p-cnt'), 'se abre el campo del número');
await p.fill('#p-cnt', '14'); await p.waitForTimeout(150);
await p.click('.cntbox [data-ca="1"]'); await p.waitForTimeout(150);
ok(await p.evaluate(j => P.tc[j] && P.tc[j].n === 15, j), 'queda anotado 15 (14 + 1)');
ok(await p.evaluate(() => !P.paused), 'tocar el campo no pausa');
await p.screenshot({ path: D + '/tc-descanso.png' });
await p.click('#p-cnt-ok'); await p.waitForTimeout(200);
ok(/15/.test(await p.textContent('#p-cnt-open')), 'el botón muestra «✓ 15 repeticiones»');
// el siguiente descanso sin anotar: no pasa nada
await p.evaluate(() => { const k = P.tl.findIndex((s, i) => i > P.i + 1 && timedStep(s) && P.tl[i + 1] && P.tl[i + 1].k === 'rest'); step(k + 1, true); });
await p.waitForTimeout(200);
ok(/¿Cuántas hiciste\?/.test(await p.textContent('#p-cnt-open')), 'en otro descanso vuelve a preguntar');
await p.evaluate(() => { P.activeMs = 600000; finish(true); }); await p.waitForTimeout(1500);
const noAward = () => p.evaluate(() => { const a = document.getElementById('award-root'); if (a) a.innerHTML = ''; });
await noAward();
const e = await p.evaluate(() => PS.get('history', [])[0]);
const cat = await p.evaluate(() => window.__cat), base = await p.evaluate(() => { const x = PS.get('history', [])[0]; const y = { ...x, tc: undefined }; return repsOf(y); });
ok(e.tc && Object.keys(e.tc).length === 1 && e.reps[cat] === base[cat] + 15, 'la sesión suma las 15 anotadas (' + cat + ': ' + e.reps[cat] + ')');
ok(await p.isVisible('#d-tc'), 'en «¿Cómo te fue?» está el botón de repeticiones: ' + await p.textContent('#d-tc'));
await p.click('#d-tc'); await p.waitForTimeout(400);
const n = await p.evaluate(() => document.querySelectorAll('#sheet-root input[id^="tc-"]').length), nt = await p.evaluate(() => tcSteps().length);
ok(n === nt && n >= 2, 'la tabla tiene todos los ejercicios por tiempo (' + n + ')');
ok(await p.evaluate(j => document.getElementById('tc-' + j).value === '15', j), 'muestra lo anotado durante la sesión');
const other = await p.evaluate(j => { const ins = [...document.querySelectorAll('#sheet-root input[id^="tc-"]')].filter(i => i.id !== 'tc-' + j); ins[0].value = '10'; return ins[0].id.slice(3); }, j);
await p.screenshot({ path: D + '/tc-tabla.png' });
await p.click('#tc-save'); await p.waitForTimeout(1200); await noAward();
const e2 = await p.evaluate(() => PS.get('history', [])[0]);
const want = await p.evaluate(([b, o]) => { const r = { ...b }; const k = repCat(tcSteps().find(x => x.i === +o).s.ex); if (k && k !== 'pl') r[k] += 10; return r; }, [{ ...base, [cat]: base[cat] + 15 }, other]);
ok(['sq', 'pu', 'ab', 'bu'].every(k => e2.reps[k] === want[k]), 'estadística con lo de la tabla: ' + JSON.stringify(e2.reps) + ' ' + JSON.stringify(want));
ok(/2\/\d+ ✓/.test(await p.textContent('#d-tc')), 'el botón muestra los anotados: ' + await p.textContent('#d-tc'));
const pace = await p.evaluate(() => { const d = progData(); return Object.keys(d.ex); });
ok(pace.length > 0, 'cuenta para el ritmo por ejercicio: ' + pace.join(','));
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
