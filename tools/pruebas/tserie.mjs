// retos: «Serie hecha» marca las repeticiones de la serie aunque no se haya tocado la pantalla en cada una
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m);
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
await p.evaluate(() => { setRetos({ squats: { k: 0, stage: 1, day: 2, mode: 'toque', sens: 3, tempo: 3, v: 2, startedAt: Date.now() - 5e8, nextAt: 0, log: [], best: 10 } }); startReto('squats'); });
await p.waitForTimeout(500);
const sets = await p.evaluate(() => { RP.phase = 'work'; RP.setT0 = RP.active; return RP.d.sets.slice(); });
await p.click('#rp-done'); await p.waitForTimeout(300);
ok(await p.evaluate(() => RP.done[0]) === sets[0], 'serie 1 sin tocar la pantalla: quedan ' + sets[0] + ' hechas');
// serie con algunas tocadas: se completa hasta lo que tocaba
await p.evaluate(() => { RP.phase = 'work'; RP.count = 2; }); await p.click('#rp-done'); await p.waitForTimeout(300);
ok(await p.evaluate(() => RP.done[1]) === sets[1], 'serie 2 con 2 tocadas: quedan ' + sets[1]);
// si se contaron más, quedan las contadas
await p.evaluate(s => { RP.phase = 'work'; RP.count = s + 3; }, sets[2]); await p.click('#rp-done'); await p.waitForTimeout(300);
ok(await p.evaluate(() => RP.done[2]) === sets[2] + 3, 'si se contaron más, quedan las contadas');
// última: «Terminar» guarda la serie completa
await p.evaluate(() => { RP.phase = 'work'; RP.count = 0; RP.set = RP.d.sets.length - 1; }); await p.click('#rp-done'); await p.waitForTimeout(600);
const last = await p.evaluate(() => getRetos().squats.log.slice(-1)[0]);
ok(last && last.sets[last.sets.length - 1] === sets[sets.length - 1] && !last.partial, 'la última con «Terminar» también: ' + JSON.stringify(last && last.sets));
ok(await p.evaluate(() => getRetos().squats.day) === 3, 'el reto avanza al día siguiente');
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
