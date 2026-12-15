// detector de dominadas: cuenta con el móvil en el bolsillo aunque gire (piernas dobladas) y con gravedad en cualquier signo
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m);
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
const run = (o) => p.evaluate(o => {
  const G = 9.80665, fs = 60, dt = 1 / fs; let T = 0; const realNow = performance.now.bind(performance);
  performance.now = () => T * 1000;
  let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // ruido repetible
  try {
    const det = makeDetector('pullups', 'original', 3);
    const per = o.up + 0.3 + o.up + 1.2, h = t => { const tt = t - 2; if (tt < 0 || tt > o.reps * per) return 0; const q = tt % per;
      if (q < o.up) return o.rise * (1 - Math.cos(Math.PI * q / o.up)) / 2; if (q < o.up + 0.3) return o.rise;
      if (q < 2 * o.up + 0.3) return o.rise * (1 + Math.cos(Math.PI * (q - o.up - 0.3) / o.up)) / 2; return 0; };
    let n = 0; const total = 2 + o.reps * per + 2;
    for (let i = 1; i < total * fs; i++) {
      T = i * dt; const acc = (h(T + dt) - 2 * h(T) + h(T - dt)) / dt / dt;
      const th = (o.rot * Math.PI / 180) * (o.rise ? h(T) / o.rise : 0);            // el muslo gira al subir
      const f = o.sign * (G + acc);                                                // iPhone/Android: signo distinto
      const noise = () => (rnd() - 0.5) * o.noise;
      const e = { accelerationIncludingGravity: { x: f * Math.sin(th) + noise(), y: f * Math.cos(th) * 0.8 + noise(), z: f * Math.cos(th) * 0.6 + noise() } };
      if (det.feed(e)) n++;
    }
    return n;
  } finally { performance.now = realNow; }
}, o);
const base = { rise: 0.4, up: 1.0, reps: 4, rot: 0, sign: 1, noise: 0.3 };
ok(await run(base) === 4, '4 dominadas con el móvil quieto en el bolsillo');
ok(await run({ ...base, rot: 60 }) === 4, '4 dominadas aunque el móvil gire 60° (piernas dobladas)');
ok(await run({ ...base, sign: -1, rot: 45 }) === 4, '4 dominadas con la gravedad al revés (iPhone)');
{ const r = await run({ ...base, rise: 0.3, up: 1.4 }); ok(r === 4, '4 dominadas lentas y cortas (' + r + ')'); }
{ const r = await run({ ...base, rise: 0.25, up: 1.6 }); ok(r === 4, '4 dominadas muy lentas (' + r + ')'); }
ok(await run({ ...base, rise: 0, reps: 4 }) === 0, 'colgado sin subir: ninguna');
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
