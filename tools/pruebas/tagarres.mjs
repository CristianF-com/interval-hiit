// dominadas: agarre para medir (pruebas siempre con el mismo), rotación en las series, dibujos y guía de agarres
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
// configuración: agarre para medir con dibujos, supino sugerido en «Primera dominada»
await p.evaluate(() => openRetoSetup('pullups')); await p.waitForTimeout(400);
ok(await p.locator('#rs-g button svg.grip-svg').count() === 3, 'elegir agarre para medir: prono, supino y neutro, cada uno con su dibujo');
ok(await p.getAttribute('#rs-g [data-g="pro"]', 'aria-pressed') === 'true', 'por defecto mide con prono');
await p.click('#rs-k [data-k="-1"]'); await p.waitForTimeout(300);
ok(await p.getAttribute('#rs-g [data-g="sup"]', 'aria-pressed') === 'true' && /supino es el que antes sale/.test(await p.textContent('#sheet-root')), 'en «Primera dominada» sugiere el supino');
await p.click('#rs-k [data-k="0"]'); await p.waitForTimeout(300);
await p.click('#rs-g [data-g="sup"]'); await p.click('#rs-neu'); await p.waitForTimeout(100);
await p.click('#rs-gi'); await p.waitForTimeout(400);
ok(await p.locator('#sheet-root .grip-card').count() === 4 && await p.isVisible('#sh-back'), '«Ver los agarres» abre la guía (4 agarres) con «‹» para volver');
await p.screenshot({ path: D + '/agarres-guia.png' });
await p.click('#sh-back'); await p.waitForTimeout(400);
ok(await p.getAttribute('#rs-g [data-g="sup"]', 'aria-pressed') === 'true' && await p.getAttribute('#rs-neu', 'aria-checked') === 'true', 'al volver conserva lo elegido');
await p.click('#rs-go'); await p.waitForTimeout(500);
let s = await p.evaluate(() => getRetos().pullups);
ok(s.grip === 'sup' && s.vary === true && s.neu === true, 'se guarda: medir con supino, variar y con agarre neutro');
// rotación: empieza por el de medir y sigue prono → neutro; las pruebas siempre con el de medir
const g = await p.evaluate(() => { const s = getRetos().pullups, days = retoDays('pullups', s.k, s.stage), ser = days.find(d => !d.test), test = days.find(d => d.test);
  return { r: [0, 1, 2, 3].map(a => gripFor(s, ser, a)), test: gripFor(s, test, 1), off: gripFor({ ...s, vary: false }, ser, 1), noNeu: [0, 1, 2].map(a => gripFor({ ...s, neu: false }, ser, a)) }; });
ok(g.r.join() === 'sup,neu,pro,sup', 'en las series rota supino → neutro → prono: ' + g.r.join());
ok(g.noNeu.join() === 'sup,pro,sup', 'sin agarre neutro rota supino ↔ prono');
ok(g.test === 'sup' && g.off === 'sup', 'las pruebas (y con «Variar» apagado) usan siempre el agarre de medir');
ok(/Agarre de hoy/.test(await p.textContent('#rd-grip')) && /Supino/.test(await p.textContent('#rd-grip')) && await p.locator('#rd-grip svg').count() === 1, 'el detalle muestra «Agarre de hoy: Supino» con el dibujo');
ok(/· Neutro/.test(await p.textContent('.rday[data-i="1"]')), 'cada día próximo dice con qué agarre va');
await p.screenshot({ path: D + '/agarres-detalle.png' });
await p.click('#rd-grip .grip-today'); await p.waitForTimeout(400);
ok(await p.evaluate(() => document.querySelector('#grip-sup').classList.contains('on')) && await p.isVisible('#sh-back'), 'tocando el agarre se abre la guía en ese agarre');
await p.click('#sh-back'); await p.waitForTimeout(400);
// hacer el día: el reproductor muestra el agarre y se guarda en el historial; el siguiente rota
await p.evaluate(() => { closeSheet(); startReto('pullups', { mode: 'toque' }); }); await p.waitForTimeout(600);
ok(await p.isVisible('#rp-grip') && /Supino/.test(await p.textContent('#rp-grip')), 'el reproductor muestra el agarre');
await p.screenshot({ path: D + '/agarres-reproductor.png' });
await p.evaluate(() => { RP.phase = 'work'; RP.done = RP.d.sets.slice(); RP.set = RP.d.sets.length - 1; rFinish(false); }); await p.waitForTimeout(400);
const h = await p.evaluate(() => { const x = PS.get('history', [])[0], s = getRetos().pullups; return { w: x.w, log: s.log.slice(-1)[0], next: gripFor(s, retoDays('pullups', s.k, s.stage)[s.day]) }; });
ok(h.w.grip === 'sup' && h.log.grip === 'sup' && /Supino/.test(h.w.title), 'el historial guarda el agarre: ' + h.w.title);
ok(h.next === 'neu', 'el próximo día rota al neutro');
// prueba inicial: crea el reto con el agarre elegido
await p.evaluate(() => { closeSheet(); const a = getRetos(); delete a.pullups; setRetos(a); startReto('pullups', { initial: true, mode: 'toque', grip: 'neu', vary: false, neu: true }); }); await p.waitForTimeout(500);
await p.evaluate(() => { RP.phase = 'work'; RP.count = 14; rFinish(false); }); await p.waitForTimeout(300);
s = await p.evaluate(() => getRetos().pullups);
ok(s && s.grip === 'neu' && s.vary === false && s.neu === true, 'la prueba inicial guarda el agarre elegido');
// técnica de dominadas → tipos de agarre
await p.waitForTimeout(900); await p.evaluate(() => { document.getElementById('award-root').innerHTML = ''; closeSheet(); openTec('pull_ups'); }); await p.waitForTimeout(400);
await p.click('#tec-grips'); await p.waitForTimeout(300);
ok(await p.locator('#sheet-root .grip-card').count() === 4, 'la técnica de dominadas tiene «Tipos de agarre»');
// otros retos sin agarre
await p.evaluate(() => { closeSheet(); openRetoSetup('squats'); }); await p.waitForTimeout(300);
ok(!(await p.$('#rs-g')), 'los otros retos no muestran agarre');
ok(!errs.length, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
