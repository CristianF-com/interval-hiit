// motor de figura (INHIIT v40): nada atraviesa el piso, nada flota sin salto, y los arreglos puntuales se mantienen
import { chromium } from 'playwright'; import { execFileSync } from 'child_process'; import fs from 'fs';
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m);
const f = '/tmp/anim40.json';
execFileSync('node', [new URL('../animaudit/audit40.mjs', import.meta.url).pathname, f], { env: process.env, stdio: 'ignore' });
// el personaje masculino comparte movimiento: la misma revisión del dibujo, con su contorno
execFileSync('node', [new URL('../animaudit/audit40.mjs', import.meta.url).pathname, '/tmp/anim40m.json'], { env: { ...process.env, AUDIT_MODEL: 'male' }, stdio: 'ignore' });
// selector de personaje, alias, espejo, combos en pausa y límite de repintado (sin navegador)
let avatarOk = true; try { execFileSync('node', [new URL('./avatar.cjs', import.meta.url).pathname], { stdio: 'ignore' }); } catch (e) { avatarOk = false; }
ok(avatarOk, 'personajes: avatar.cjs pasa (selector, alias, espejo, pausa, repintado)');
const repM = JSON.parse(fs.readFileSync('/tmp/anim40m.json', 'utf8'));
for (const k of ['bajo-el-piso', 'flota', 'pie-colgando', 'rodilla-no-apoya']) { const v = repM.flatMap(x => x.issues.filter(i => i.k === k).map(i => x.id + ':' + i.d)); ok(!v.length, `personaje masculino: ninguna con «${k}» ${v.join(' ')}`); }
const rep = JSON.parse(fs.readFileSync(f, 'utf8')), REV = JSON.parse(fs.readFileSync(new URL('../animaudit/revisados40.json', import.meta.url), 'utf8'));
const list = k => rep.flatMap(x => x.issues.filter(i => i.k === k).map(i => { const part = typeof i.d === 'string' ? i.d.split('@')[0].split(' ')[0] : ''; return { key: x.id + (part ? ':' + part : ''), txt: x.id + ':' + i.d }; }));
ok(rep.length > 200 && !rep.some(x => x.err), `todas las animaciones se dibujan (${rep.length})`);
for (const k of ['bajo-el-piso', 'flota', 'pie-colgando', 'rodilla-no-apoya']) { const v = list(k); ok(!v.length, `ninguna con «${k}» ${v.map(x => x.txt).join(' ')}`); }
for (const k of ['salto-brusco', 'se-estira', 'poco-recorrido']) { const v = list(k).filter(x => !(REV[k] || []).includes(x.key)); ok(!v.length, `«${k}»: sin casos nuevos ${v.map(x => x.txt).join(' ')}`); }
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
const r = await p.evaluate(() => {
  const G = 733, P = INHIIT40.pose, ang = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };
  const pu = P('push_ups', .5);
  const l0 = P('backward_lunges__b', 0), lb = P('backward_lunges__b', .24), back = lb.legs.reduce((x, y) => x.k[1] > y.k[1] ? x : y);
  const side = ['low_side_plank', 'high_side_plank', 'mod_low_side_plank', 'mod_high_side_plank'].map(id => { const q = P(id, 0); return Math.hypot(q.legs[0].w[0] - q.legs[1].w[0], q.legs[0].w[1] - q.legs[1].w[1]); });
  const pull = Array.from({ length: 12 }, (_, i) => P('pull_ups', i / 12)), feet = pull.map(q => Math.max(...q.legs.map(l => l.w[1] + 23))), cross = pull.some(q => q.legs[0].w[0] >= q.legs[1].w[0]);
  const knee = id => Math.min(...Array.from({ length: 24 }, (_, i) => Math.min(...P(id, i / 24).legs.map(l => G - l.k[1] - 16))));
  const d = document.createElement('div'); document.body.appendChild(d); Anim.mount(d, 'push_ups'); const drawn = d.innerHTML.includes('#f9a36d'); d.remove();
  return { elbow: ang(pu.s, pu.e, pu.w), drop: lb.h[1] - l0.h[1], backKnee: G - back.k[1] - 16, side, pullFeet: Math.max(...feet), cross, kneeDrops: knee('high_plank_knee_drops'), kneeUp: knee('knee_up_downs'), drawn };
});
ok(r.drawn, 'la app dibuja los ejercicios con la figura nueva');
ok(r.elbow > 70, `flexiones: en el punto más bajo el codo se dobla de verdad (${r.elbow.toFixed(0)}°)`);
ok(r.drop > 110 && r.backKnee < 60, `estocada de frente: la cadera baja (${r.drop.toFixed(0)}) y la rodilla de atrás queda cerca del piso (${r.backKnee.toFixed(0)})`);
ok(r.side.every(s => s < 45), `planchas laterales: el pie de arriba descansa sobre el de abajo (${r.side.map(s => s.toFixed(0)).join(' ')})`);
ok(r.pullFeet < 733 && !r.cross, `dominadas: los pies no tocan el piso colgando (${r.pullFeet.toFixed(0)}) y las piernas no se cruzan`);
ok(r.kneeDrops < 6 && r.kneeUp < 6, `rodillas al piso: apoyan de verdad (${r.kneeDrops.toFixed(0)}, ${r.kneeUp.toFixed(0)})`);
// la ropa toma los colores del tema (remera y calzas), en los dos personajes
const th = await p.evaluate(() => { const out = {}; for (const theme of ['lima', 'arena']) { document.documentElement.dataset.theme = theme; for (const model of ['female', 'male']) {
  const d = document.createElement('div'); d.innerHTML = INHIIT40.render('squats__a', .5, { model }); document.body.appendChild(d);
  const fills = [...d.querySelectorAll('path')].map(e => getComputedStyle(e).fill); d.remove();
  const css = getComputedStyle(document.documentElement), hex = v => { const c = document.createElement('i'); c.style.color = css.getPropertyValue(v).trim(); document.body.appendChild(c); const r = getComputedStyle(c).color; c.remove(); return r; };
  out[theme + ' ' + model] = fills.includes(hex('--fig-top')) && fills.includes(hex('--fig-pants')); } } return out; });
ok(Object.values(th).every(Boolean), 'la ropa de la figura usa los colores del tema ' + JSON.stringify(th));
ok(!errs.length, 'sin errores ' + errs.join(' '));
await b.close();
