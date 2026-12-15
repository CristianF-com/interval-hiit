// retos: tocando un día de la lista se hace otro (adelante o atrás) sin perder el día que toca
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
await p.evaluate(() => { setRetos({ squats: { k: 0, stage: 1, day: 2, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: Date.now() - 5e8, nextAt: 0, log: [], best: 10 } }); openRetoDetail('squats'); });
await p.waitForTimeout(400);
ok(/^Empezar/.test(await p.textContent('#rd-go')) && await p.isHidden('#rd-off'), 'por defecto, el día que toca (3)');
ok(!(await p.$('#rd-prev')), 'sin flechas');
await p.click('.rday[data-i="5"] .dn'); await p.waitForTimeout(200);
ok(/^Hacer el día 6/.test(await p.textContent('#rd-go')), 'tocando el número se elige el día 6: ' + await p.textContent('#rd-go'));
ok(/días 3 a 5 quedan como saltados/.test(await p.textContent('#rd-off')), 'avisa que los días 3 a 5 quedan saltados');
ok(await p.evaluate(() => document.querySelector('.rday[data-i="5"]').classList.contains('sel')), 'el día 6 queda marcado');
await p.screenshot({ path: D + '/reto-dia-aparte.png' });
await p.click('#rd-back'); await p.waitForTimeout(200);
ok(/^Empezar/.test(await p.textContent('#rd-go')), '«Volver al día 3» vuelve al que toca');
await p.click('.rday[data-i="0"] .dn'); await p.waitForTimeout(200);
ok(/^Hacer el día 1/.test(await p.textContent('#rd-go')) && /sigues en el día 3/.test(await p.textContent('#rd-off')), 'hacia atrás (día 1): se repite y sigues en el 3');
const fin = (partial) => p.evaluate(pa => { RP.phase = 'work'; RP.done = RP.d.sets.slice(); RP.set = RP.d.sets.length - 1; rFinish(pa); }, partial);
const st = () => p.evaluate(() => { const x = getRetos().squats; return { day: x.day, skip: x.skip || [], last: x.log.slice(-1)[0], title: PS.get('history', [])[0].w.title }; });
// día anterior: dos veces → ×2 sin moverse
for (let i = 0; i < 2; i++) { await p.evaluate(() => startReto('squats', { day: 0 })); await p.waitForTimeout(500); await fin(false); await p.waitForTimeout(300); }
let s = await st();
ok(s.day === 2 && s.last.day === 0, 'repetir el día 1 no mueve el programa (sigue en el 3)');
await p.evaluate(() => openRetoDetail('squats')); await p.waitForTimeout(300);
ok((await p.textContent('.rday[data-i="0"]')).includes('×2'), 'el día 1 muestra ×2');
await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
// día más adelante sin terminar: no avanza
await p.evaluate(() => startReto('squats', { day: 5 })); await p.waitForTimeout(500); await fin(true); await p.waitForTimeout(300);
s = await st(); ok(s.day === 2, 'día 6 sin terminar: no avanza');
// día más adelante terminado: avanza y marca saltados
await p.evaluate(() => startReto('squats', { day: 5 })); await p.waitForTimeout(500);
ok(await p.evaluate(() => JSON.stringify(RP.d) === JSON.stringify(retoDays('squats', 0, 1)[5])), 'arranca con las series del día 6');
await fin(false); await p.waitForTimeout(300);
s = await st();
ok(s.day === 6, 'día 6 terminado: el programa pasa al día 7 (' + s.day + ')');
ok(['0:1:2', '0:1:3', '0:1:4'].every(k => s.skip.includes(k)), 'días 3, 4 y 5 marcados como saltados');
ok(/día 6/.test(s.title), 'en el historial dice «día 6»: ' + s.title);
await p.evaluate(() => openRetoDetail('squats')); await p.waitForTimeout(300);
const rows = await p.evaluate(() => [2, 3, 4, 5].map(i => document.querySelector(`.rday[data-i="${i}"]`).textContent.replace(/\s+/g, ' ')));
ok(rows.slice(0, 3).every(t => /↷/.test(t) && /saltado/.test(t)) && /✓/.test(rows[3]), 'en la lista: 3–5 saltados (↷), 6 hecho (✓)');
await p.screenshot({ path: D + '/reto-saltados.png' });
await p.evaluate(() => closeSheet()); await p.waitForTimeout(300);
// el día que toca sigue avanzando normal
await p.evaluate(() => startReto('squats')); await p.waitForTimeout(600); await fin(false); await p.waitForTimeout(300);
ok(await p.evaluate(() => getRetos().squats.day) === 7, 'el día que toca avanza al terminarlo');
// calendario: total de repeticiones de los retos (los que tocan y los hechos)
const cal = await p.evaluate(() => { const ag = buildAgenda(); const its = Object.values(ag).flat(); const plan = its.find(x => x.type === 'reto'), done = its.find(x => x.type === 'done' && x.x.w.kind === 'reto');
  const want = plan ? (() => { const s = getRetos()[plan.key], d = retoDays(plan.key, s.k, s.stage)[plan.i]; return d.test ? null : dayTotal(d); })() : null;
  return { plan: plan ? itemSub(plan) : '', want, done: done ? itemSub(done) : '', doneWant: done ? done.x.w.sets.reduce((a, b) => a + b, 0) : null }; });
ok(cal.want == null || cal.plan.includes('Total <strong>' + cal.want + '</strong> sentadillas'), 'calendario, reto que toca: ' + cal.plan);
ok(cal.done.includes('Total <strong>' + cal.doneWant + '</strong> sentadillas'), 'calendario, reto hecho: ' + cal.done);
await p.evaluate(() => { const a = document.getElementById('award-root'); if (a) a.innerHTML = ''; closeSheet && closeSheet(); show('cal'); const ag = buildAgenda(); const k = Object.keys(ag).find(d => ag[d].some(x => x.type === 'reto')); calSel = k; renderCal(); });
await p.waitForTimeout(400);
const lines = await p.evaluate(() => { const el = document.querySelector('.ag .ag-total'); if (!el) return -1; const lh = parseFloat(getComputedStyle(el).lineHeight) || 18; return Math.round(el.getBoundingClientRect().height / lh); });
ok(lines === 1, '«Total» en su propia línea, sin cortarse (' + lines + ')');
await p.screenshot({ path: D + '/cal-reto-total.png' });
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
