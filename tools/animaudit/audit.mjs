// Revisión automática de todas las animaciones: pies apoyados que se despegan o deslizan, pies girados al revés
// (de lado) y brazos que pasan por detrás del tronco cuando cruzan por delante (de frente).
// Uso: node tools/animaudit/audit.mjs [salida.json]   (necesita el servidor en :8776)
import { createRequire } from 'module'; const require = createRequire(new URL('../pruebas/', import.meta.url));
const { chromium } = require('playwright'); const fs = require('fs');
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
await p.addInitScript(() => { window.NO_CLOUD = 1; });
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
const classic = process.argv.includes('clasico');
const rep = await p.evaluate(classic => {
  Anim.setClassic(classic);
  const { get, pose2, MAP, keyWorlds } = Anim._dev;
  const ang = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
  const nrm = x => { x = ((x % 360) + 360) % 360; return x > 180 ? x - 360 : x; };
  const seen = new Set(), out = [];
  for (const [id, spec] of Object.entries(MAP)) {
    if (spec && spec.combo) continue;
    const key = JSON.stringify(spec); if (seen.has(key)) continue; seen.add(key);
    let a; try { a = get(id); } catch (e) { out.push({ id, err: e.message }); continue; }
    const KW = keyWorlds(a), N = 72, F = []; for (let i = 0; i < N; i++) F.push(pose2(a, i / N));
    const r = { id, tpl: typeof spec === 'string' ? spec : JSON.stringify(spec), v: a.v, issues: [] };
    const surf = (J, sd) => Math.max(J['ankle' + sd][1] + 3.8, J['toe' + sd][1] + 3.4);
    for (const sd of ['L', 'R']) {
      const cs0 = KW.map(J => J['ankle' + sd][1] + 3.8 >= J['toe' + sd][1] + 3.4 ? 'ankle' : 'toe'), jn0 = cs0.every(x => x === cs0[0]) ? cs0[0] : 'toe';
      const onAll = KW.every(J => surf(J, sd) > -3), xs = KW.map(J => J[jn0 + sd][0]);
      if (a.ground && onAll && Math.max(...xs) - Math.min(...xs) < 6) {
        // punto de apoyo: talón o punta, el que toca el suelo en la primera postura
        const cs = KW.map(J => J['ankle' + sd][1] + 3.8 >= J['toe' + sd][1] + 3.4 ? 'ankle' : 'toe'), jn = cs.every(x => x === cs[0]) ? cs[0] : 'toe';
        const lift = Math.max(...F.map(J => -surf(J, sd))), x0 = F[0][jn + sd][0], slide = Math.max(...F.map(J => Math.abs(J[jn + sd][0] - x0)));
        if (lift > 2.5) r.issues.push({ k: 'pie-despega', sd, v: +lift.toFixed(1) });
        if (slide > 3) r.issues.push({ k: 'pie-desliza', sd, v: +slide.toFixed(1) });
      }
      // pie plano que queda flotando cerca del suelo sin tocarlo (debería apoyarse)
      if (a.ground && !a.keys.some(q => (q.air || 0) > 0.5)) {
        const fl = F.map(J => ({ s: surf(J, sd), flat: Math.abs(J['ankle' + sd][1] + 3.8 - (J['toe' + sd][1] + 3.4)) < 3.5 }));
        if (fl.every(q => q.flat && q.s < -1.5 && q.s > -12)) r.issues.push({ k: 'pie-flota', sd, v: +Math.max(...fl.map(q => -q.s)).toFixed(1) });
      }
      if (a.v === 's') {
        let worst = 0; F.forEach((J, fi) => { pose2(a, fi / N); const ch = a._chir || 1; const rel = nrm(ang(J['ankle' + sd], J['toe' + sd]) * ch - ang(J['knee' + sd], J['ankle' + sd]) * ch - 90); if (rel > 50) worst = Math.max(worst, rel - 50); if (rel < -115) worst = Math.max(worst, -115 - rel); });
        if (worst > 3) r.issues.push({ k: 'pie-invertido', sd, v: +worst.toFixed(0) });
      }
    }
    if (a.v === 'f') {
      // mano que cruza por delante del tronco (entre los hombros, a la altura del tronco) dibujada detrás
      let cr = 0; F.forEach(J => { const lo = Math.min(J.shL[0], J.shR[0]) + 2, hi = Math.max(J.shL[0], J.shR[0]) - 2, h = J.handL; if (h[0] > lo && h[0] < hi && h[1] > J.sh[1] - 4 && h[1] < J.hip[1] + 6) cr++; });
      if (cr && !a.armsFront && Anim.isClassic()) r.issues.push({ k: 'brazo-detras-del-tronco', v: cr });
    }
    if (r.issues.length) out.push(r);
  }
  return { total: seen.size, out };
}, classic);
const file = process.argv[2]; if (file) fs.writeFileSync(file, JSON.stringify(rep, null, 1));
const by = {}; rep.out.forEach(r => (r.issues || []).forEach(i => (by[i.k] = by[i.k] || []).push(r.id + (i.sd ? ':' + i.sd : '') + '=' + i.v)));
console.log('animaciones revisadas:', rep.total, '· con algo para revisar:', rep.out.length);
for (const [k, l] of Object.entries(by)) console.log(`\n${k} (${l.length}): ${l.join('  ')}`);
await b.close();
