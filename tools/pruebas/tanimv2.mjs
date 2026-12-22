// motor de animaciones v2: pies apoyados fijos, sin pies invertidos, vistas de frente; y el interruptor para volver a las clásicas
import { chromium } from 'playwright'; import { execFileSync } from 'child_process'; import fs from 'fs';
const ok = (v, m) => console.log((v ? 'OK  ' : 'FALLA ') + m); const D = process.argv[2] || '/tmp/inhiit';
const audit = cl => { const f = `/tmp/animaudit-${cl ? 'c' : 'v2'}.json`; execFileSync('node', [new URL('../animaudit/audit.mjs', import.meta.url).pathname, f, ...(cl ? ['clasico'] : [])], { env: process.env }); return JSON.parse(fs.readFileSync(f, 'utf8')); };
const v2 = audit(false), cl = audit(true), iss = (r, k) => r.out.flatMap(x => (x.issues || []).filter(i => !k || i.k === k).map(i => x.id + ':' + (i.sd || '') + '=' + i.v));
ok(v2.total > 150 && !v2.out.some(x => x.err), `todas las animaciones se arman (${v2.total})`);
ok(!iss(v2, 'pie-invertido').length, 'ningún pie girado al revés ' + iss(v2, 'pie-invertido').join(' '));
ok(!iss(v2, 'brazo-detras-del-tronco').length, 'brazos que cruzan por delante no pasan por detrás del tronco');
ok(!iss(v2, 'pie-flota').length, 'ningún pie plano flotando cerca del suelo (puente, gato-vaca…) ' + iss(v2, 'pie-flota').join(' '));
const lift = iss(v2, 'pie-despega'), slide = iss(v2, 'pie-desliza');
ok(lift.length + slide.length <= 4, `pies apoyados casi sin despegarse ni deslizarse (${lift.length + slide.length}): ${[...lift, ...slide].join(' ')}`);
// reglas del motor nuevo (ver tools/animaudit/audit.mjs). Revisados a ojo y correctos (con su motivo):
const REVISADOS = {
  'codo-al-reves': { 'flat_out_burpees:L': 'el brazo pasa de debajo del cuerpo a estirarse al frente con el codo muy doblado', 'flat_out_burpees:R': '', 'flat_out_burpee_tuck_jumps:L': '', 'flat_out_burpee_tuck_jumps:R': '',
    'superman_pull:L': 'tirón en W: codos muy doblados hacia atrás', 'superman_pull:R': '' },
  'pie-casi-apoya': { 'high_side_plank:L': 'pierna de arriba de la plancha lateral', 'mod_high_side_plank:L': '', 'low_side_plank_twists:L': '', 'side_star_plank:L': '', 'fire_hydrant:R': 'pierna levantada a propósito' },
  'salto-brusco': { 'inchworms:kneeL': 'tirón leve de la rodilla casi recta al pararse (conocido)', 'inchworm_tuck_jumps:kneeL': '' },
};
for (const k of ['se-estira', 'rodilla-al-reves', 'codo-al-reves', 'pie-casi-apoya', 'bajo-el-piso', 'lados-distintos', 'salto-brusco', 'pie-al-costado-flota', 'fuera-del-cuadro', 'pie-torcido']) {
  const nuevos = v2.out.flatMap(x => (x.issues || []).filter(i => i.k === k).map(i => x.id + (i.sd ? ':' + i.sd : '') + '=' + i.v)).filter(s => !((REVISADOS[k] || {})[s.split('=')[0]] != null));
  ok(!nuevos.length, `auditoría «${k}»: sin casos nuevos ${nuevos.join(' ')}`);
}
ok(iss(cl).length > 20, `la versión clásica sigue disponible tal cual (${iss(cl).length} avisos, como antes)`);
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'es-AR' });
await c.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
await p.fill('#ob-name', 'Cris'); await p.click('#ob-go'); await p.waitForTimeout(400);
const views = () => p.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d); Anim.mount(d, 'squats'); const n = d.querySelectorAll('svg').length; d.remove(); return n; });
ok(!(await p.evaluate(() => Anim.isClassic())) && (await views()) >= 2, 'por defecto: motor nuevo, sentadillas de lado y de frente');
// de frente, la remera tapa el arranque de las dos piernas (la derecha antes quedaba encima aunque estuviera atrás)
const hem = await p.evaluate(() => ['backward_lunges__b', 'squats__b', 'jumping_jacks'].map(id => [0.25, 0.75].map(ph => {
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:600px;height:600px;z-index:99999;background:#000'; document.body.appendChild(box);
  const s = Anim.still(id, ph); s.style.cssText = 'width:100%;height:100%'; box.appendChild(s);
  const fig = s.querySelector('svg.fig') || s, J = Anim._dev.pose2(Anim._dev.get(id), ph), at = (x, y) => { const pt = fig.createSVGPoint(); pt.x = x; pt.y = y; const q = pt.matrixTransform(fig.getScreenCTM()); const el = document.elementFromPoint(q.x, q.y); return el && el.getAttribute('fill'); };
  const shirt = at((J.hip[0] + J.sh[0]) / 2, (J.hip[1] + J.sh[1]) / 2), u = [J.sh[0] - J.hip[0], J.sh[1] - J.hip[1]], L = Math.hypot(u[0], u[1]);
  const r = ['L', 'R'].map(sd => [5, 9].every(k2 => at(J['hip' + sd][0] + u[0] / L * k2, J['hip' + sd][1] + u[1] / L * k2) === shirt));
  box.remove(); return id + '@' + ph + ':' + r.join('/'); })).flat());
ok(hem.every(x => !/false/.test(x)), 'de frente, la remera tapa el arranque de las dos piernas ' + hem.filter(x => /false/.test(x)).join(' '));
// estocada de frente: abajo, la rodilla de atrás casi toca el piso (arrodillada) y su pie no queda colgando hacia adelante
const lu = await p.evaluate(() => [0.25, 0.75].map(ph => { const J = Anim._dev.pose2(Anim._dev.get('backward_lunges__b'), ph), back = ph < 0.5 ? 'R' : 'L', front = back === 'R' ? 'L' : 'R';
  const floor = Math.max(J['ankle' + front][1], J['toe' + front][1]); return { knee: floor - J['knee' + back][1], heelUp: J['toe' + back][1] < J['ankle' + back][1] }; }));
ok(lu.every(x => x.knee < 6 && x.heelUp), 'estocada de frente: la rodilla de atrás llega al piso y del pie solo asoma el talón ' + JSON.stringify(lu));
// salto del burpee: poco tiempo en el aire y la bajada más rápida que la subida (antes quedaba flotando)
const jmp = await p.evaluate(() => { const r = {}; for (const cl of [true, false]) { Anim.setClassic(cl); const { get, pose2 } = Anim._dev; const a = get('6_count_burpees'), N = 400; let air = 0, up = 0, dn = 0, top = -1, ti = 0;
  const hs = []; for (let i = 0; i < N; i++) { const J = pose2(a, i / N); const f = -Math.max(J.ankleL[1] + 3.8, J.toeL[1] + 3.4, J.ankleR[1] + 3.8, J.toeR[1] + 3.4); hs.push(f); if (f > 3) air++; if (f > top) { top = f; ti = i; } }
  let i0 = ti, i1 = ti; while (hs[(i0 - 1 + N) % N] > 3) i0--; while (hs[(i1 + 1) % N] > 3) i1++;
  r[cl ? 'c' : 'n'] = { ms: Math.round((i1 - i0) / N * a.ms), up: Math.round((ti - i0) / N * a.ms), dn: Math.round((i1 - ti) / N * a.ms) }; } Anim.setClassic(false); return r; });
ok(jmp.n.ms < jmp.c.ms && jmp.n.ms < 650 && jmp.n.dn < jmp.n.up, `burpee: en el aire ${jmp.n.ms} ms (antes ${jmp.c.ms}), sube ${jmp.n.up} ms y cae ${jmp.n.dn} ms`);
const jt = await p.evaluate(() => { const { get, pose2 } = Anim._dev; const a = get('flat_out_burpee_tuck_jumps'), N = 600; const hs = [];
  for (let i = 0; i < N; i++) { const J = pose2(a, i / N); hs.push({ f: -Math.max(J.ankleL[1] + 3.8, J.toeL[1] + 3.4, J.ankleR[1] + 3.8, J.toeR[1] + 3.4), hip: -J.hip[1] }); }
  let ti = 0; hs.forEach((q, i) => { if (q.f > hs[ti].f) ti = i; }); let i0 = ti, i1 = ti; while (hs[(i0 - 1 + N) % N].f > 3) i0--; while (hs[(i1 + 1) % N].f > 3) i1++;
  const hipTop = Math.max(...hs.slice(Math.max(0, i0), i1 + 1).map(q => q.hip)), hipSt = hs[0].hip;
  return { ms: Math.round((i1 - i0) / N * a.ms), hipUp: +(hipTop - hipSt).toFixed(1) }; });
ok(jt.ms < 720 && jt.hipUp < 30, `burpee con salto recogido: ${jt.ms} ms en el aire, la cadera sube ${jt.hipUp} (al recoger suben los pies, no todo el cuerpo)`);
// manos despegadas en el suelo: el antebrazo no da la vuelta por la espalda
const rel = await p.evaluate(() => { const { get, pose2 } = Anim._dev; const a = get('flat_out_burpees'); let worst = 0, prev = null;
  for (let i = 0; i <= 600; i++) { const J = pose2(a, i / 600); const ang = Math.atan2(J.handR[0] - J.elbowR[0], J.handR[1] - J.elbowR[1]); if (prev != null) { let d = ang - prev; d = Math.atan2(Math.sin(d), Math.cos(d)); worst = Math.max(worst, Math.abs(d)); } prev = ang; }
  let up = 0; for (let i = 0; i <= 600; i++) { const J = pose2(a, i / 600); if (J.hip[1] > -14) up = Math.max(up, -(J.handR[1] - J.sh[1])); }
  return { worst: +(worst * 180 / Math.PI).toFixed(1), up: +up.toFixed(1) }; });
ok(rel.up < 30, `burpee tumbado: la mano no pasa por arriba de la espalda (sube ${rel.up} sobre el hombro)`);
// ningún ejercicio repite la animación de otro; izquierda y derecha no se ven iguales
const dup = await p.evaluate(() => { const { MAP, MAP2, get } = Anim._dev; const by = {};
  Object.keys(CATALOG).filter(k => k !== 'pause' && !/_l$/.test(k)).forEach(id => { const b = id.replace(/_r$/, ''); const sp = MAP2[id] || MAP[id] || MAP2[b] || MAP[b]; const k = JSON.stringify(sp === undefined ? '∅' + id : sp); (by[k] = by[k] || []).push(id); });
  // el entrenador de abdominales usa otro nombre para el mismo ejercicio: ahí la animación igual es correcta
  const SAME = ['low_side_plank+ab_side_bridge_r', 'low_side_plank_leg_lifts+ab_side_plank_lift_r', 'low_side_plank_twists+ab_thread_needle_r', 'quadruped_knee_to_elbow+ab_double_knee_r'];
  const d = Object.values(by).filter(L => L.length > 1).map(L => L.join('+')).filter(x => !SAME.includes(x));
  const lr = Object.keys(CATALOG).filter(k => /_l$/.test(k)).filter(l => { const r = l.replace(/_l$/, '_r'); if (!CATALOG[r]) return false; const a = Anim._dev.pose2(get(l), 0.3), b2 = Anim._dev.pose2(get(r), 0.3); return Math.abs(a.head[0] - b2.head[0]) < 1 && Math.abs(a.handR[0] - b2.handR[0]) < 1; });
  return { d, lr }; });
ok(!dup.d.length && !dup.lr.length, 'cada ejercicio con su animación (sin repetidas) y lado izquierdo distinto del derecho ' + JSON.stringify(dup));
await p.evaluate(() => openProfiles()); await p.waitForTimeout(300);
await p.evaluate(() => document.querySelector('[data-pane="pf:app"]').classList.remove('hidden'));
ok(await p.$('#pf-animc[aria-checked="false"]'), 'en Ajustes: «Animaciones clásicas» apagado');
await p.click('#pf-animc'); await p.waitForTimeout(200);
ok(await p.evaluate(() => Anim.isClassic() && S.animClassic === true && PS.get('settings', {}).animClassic === true), 'al prenderlo vuelve a las animaciones anteriores y queda guardado');
ok((await views()) === 1, 'clásicas: sentadillas solo de lado, como antes');
await p.reload(); await p.waitForTimeout(900);
ok(await p.evaluate(() => Anim.isClassic()), 'al volver a abrir la app sigue en clásicas');
await p.evaluate(() => { S.animClassic = false; save(); Anim.setClassic(false); });
ok(!errs.length, 'sin errores ' + errs.join(' | ')); await b.close();
