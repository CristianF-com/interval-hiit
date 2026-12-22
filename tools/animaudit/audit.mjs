// Revisión automática de todas las animaciones: pies apoyados que se despegan o deslizan, pies girados al revés
// (de lado) y brazos que pasan por detrás del tronco cuando cruzan por delante (de frente).
// Reglas del motor nuevo (no se aplican a las clásicas):
//  · se-estira: un segmento (muslo, pierna, brazo, antebrazo, tronco) se ve más largo de lo que mide
//  · rodilla-al-reves / codo-al-reves: de lado, la articulación se dobla para el lado imposible
//  · pie-casi-apoya: con la cadera baja, un pie (o rodilla) queda colgando a pocos centímetros del piso
//  · bajo-el-piso: alguna parte atraviesa el piso
//  · lados-distintos: de frente, en un ejercicio que alterna, las piernas se reflejan pero los brazos no
//  · salto-brusco: una parte salta de golpe de un cuadro al siguiente
//  · pie-torcido: de frente, el pie apunta hacia arriba mientras todavía se ve debajo de la rodilla
//  · fuera-del-cuadro: alguna parte se sale del recuadro de la animación y queda cortada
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
  const { get, pose2, MAP, MAP2, keyWorlds } = Anim._dev;
  const ang = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
  const nrm = x => { x = ((x % 360) + 360) % 360; return x > 180 ? x - 360 : x; };
  const seen = new Set(), out = [];
  // todas las animaciones: las del mapa clásico y, en el motor nuevo, también las propias (MAP2)
  const ids = classic ? Object.keys(MAP) : [...new Set([...Object.keys(MAP), ...Object.keys(MAP2 || {})])];
  for (const id of ids) {
    const spec = !classic && MAP2 && MAP2[id] != null ? MAP2[id] : MAP[id];
    if (spec && spec.combo) continue;
    const key = (!classic && MAP2 && MAP2[id] != null ? '2:' : '1:') + JSON.stringify(spec); if (seen.has(key)) continue; seen.add(key);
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
    if (!Anim.isClassic()) {
      const L = Anim._dev.LEN, air = a.keys.some(q => (q.air || 0) > 0.5), mxk = a.keys.some(q => q.mx != null && q.mx !== 1);
      const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      // segmentos más largos que su medida real (de frente o de arriba se pueden ver más cortos, nunca más largos)
      const SEGS = [['muslo', 'hip', 'knee', L.th], ['pierna', 'knee', 'ankle', L.sh], ['brazo', 'sh', 'elbow', L.ua], ['antebrazo', 'elbow', 'hand', L.fa]];
      let st = { v: 0 }; F.forEach((J, fi) => { for (const sd of ['L', 'R']) for (const [nm, p0, p1, len] of SEGS) { const r0 = d(J[p0 + sd], J[p1 + sd]) / len; if (r0 > 1.08 && r0 > st.v) st = { v: r0, w: nm + sd, f: fi }; } });
      const tr = Math.max(...F.map(J => d(J.hip, J.sh) / L.torso)); if (tr > 1.08 && tr > st.v) st = { v: tr, w: 'tronco' };
      if (st.v) r.issues.push({ k: 'se-estira', sd: st.w, v: +(st.v * 100 - 100).toFixed(0) });
      // de lado: rodilla o codo doblados al revés
      if (a.v === 's') {
        const turn = (P, Q, R2) => { const u = [Q[0] - P[0], Q[1] - P[1]], w = [R2[0] - Q[0], R2[1] - Q[1]]; return Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]) * 180 / Math.PI; };
        for (const sd of ['L', 'R']) {
          let kn = 0, el = 0;
          F.forEach((J, fi) => { pose2(a, fi / N); const ch = a._chir || 1;
            { const v = -turn(J['hip' + sd], J['knee' + sd], J['ankle' + sd]) * ch; if (v < 120) kn = Math.max(kn, v); }
            { const v = turn(J['sh' + sd], J['elbow' + sd], J['hand' + sd]) * ch; if (v < 120) el = Math.max(el, v); } });
          if (kn > 12 && kn < 120) r.issues.push({ k: 'rodilla-al-reves', sd, v: +kn.toFixed(0) });
          if (el > 15 && el < 120) r.issues.push({ k: 'codo-al-reves', sd, v: +el.toFixed(0) });
        }
      }
      // con la cadera baja, una pierna que baja hacia el piso pero queda colgando a pocos cm (ni la rodilla ni el pie apoyan)
      if (a.ground && !air) for (const sd of ['L', 'R']) {
        let worst = 0;
        const ot = sd === 'L' ? 'R' : 'L';
        F.forEach((J, fi) => { const P0 = F[(fi + N - 1) % N], P1 = F[(fi + 1) % N]; if (d(P0['ankle' + sd], P1['ankle' + sd]) > 1 || d(P0.hip, P1.hip) > 1) return;   // solo posturas sostenidas
          const low = Math.max(J['knee' + sd][1] + 5.6, J['ankle' + sd][1] + 3.8, J['toe' + sd][1] + 3.4), stacked = d(J['ankle' + sd], J['ankle' + ot]) < 9;
          if (!stacked && J.hip[1] > -58 && J['ankle' + sd][1] > J.hip[1] + 15 && low < -4.5 && low > -15) worst = Math.max(worst, -low); });
        if (worst) r.issues.push({ k: 'pie-casi-apoya', sd, v: +worst.toFixed(1) });
      }
      // de frente: pie que se separa al costado y queda flotando un poco en su postura (debería apoyar)
      if (a.ground && !air && a.v === 'f') for (const sd of ['L', 'R']) { let worst = 0;
        KW.forEach(J => { const ot = sd === 'L' ? 'R' : 'L', s2 = surf(J, sd), out = Math.abs(J['ankle' + sd][0] - J.hip[0]) > 22, standing = J.hip[1] < -55 && d(J['ankle' + sd], J['ankle' + ot]) > 12; if (out && standing && s2 < -4.5 && s2 > -14 && J['ankle' + sd][1] > J['knee' + sd][1]) worst = Math.max(worst, -s2); });
        if (worst) r.issues.push({ k: 'pie-al-costado-flota', sd, v: +worst.toFixed(1) }); }
      // ninguna parte se sale del recuadro (queda cortada)
      { const [vx, vy, vw, vh] = a.vb; let outv = 0, wj = '';
        F.forEach(J => { for (const k2 in J) { const rr = k2 === 'head' ? L.head : 4; const o2 = Math.max(vx - (J[k2][0] - rr), J[k2][0] + rr - (vx + vw), vy - (J[k2][1] - rr), J[k2][1] + rr - (vy + vh)); if (o2 > outv) { outv = o2; wj = k2; } } });
        if (outv > 1) r.issues.push({ k: 'fuera-del-cuadro', sd: wj, v: +outv.toFixed(1) }); }
      // de frente: pie apuntando hacia arriba (talón) mientras todavía se ve debajo de la rodilla: parece torcido
      if (a.v === 'f') for (const sd of ['L', 'R']) { let n2 = 0;
        F.forEach(J => { if (J.hip[1] < -40 && J['toe' + sd][1] < J['ankle' + sd][1] - 2 && J['ankle' + sd][1] > J['knee' + sd][1] + 3) n2++; });
        if (n2) r.issues.push({ k: 'pie-torcido', sd, v: n2 }); }
      // nada por debajo del piso
      let under = 0; F.forEach(J => { for (const [k2, rr] of [['knee', 5.6], ['ankle', 3.8], ['toe', 3.4], ['hand', 3], ['elbow', 3.5]]) for (const sd of ['L', 'R']) under = Math.max(under, J[k2 + sd][1] + rr - 1.5); under = Math.max(under, J.head[1] + L.head - 1.5); });
      if (a.ground && under > 2.5) r.issues.push({ k: 'bajo-el-piso', v: +under.toFixed(1) });
      // de frente: si a la mitad del ciclo las piernas son el espejo de la primera mitad (ejercicio que alterna), los brazos también
      if (a.v === 'f') {
        const mir = (J, sd, j) => { const o = J[j + (sd === 'L' ? 'R' : 'L')]; return [2 * J.hip[0] - o[0], o[1]]; };
        let legE = 0, armE = 0, same = 0;
        for (let i = 0; i < N / 2; i++) { const A = F[i], B = F[i + N / 2];
          for (const sd of ['L', 'R']) { for (const j of ['knee', 'ankle']) { legE += d(A[j + sd], mir(B, sd, j)); same += d(A[j + sd], B[j + sd]); } for (const j of ['elbow', 'hand']) armE += d(A[j + sd], mir(B, sd, j)); } }
        legE /= N * 2; armE /= N * 2; same /= N * 2;
        if (legE < 2.5 && same > 4 && armE > 6) r.issues.push({ k: 'lados-distintos', v: +armE.toFixed(1) });
      }
      // saltos bruscos entre cuadros (salvo giros con espejo)
      // (muestreo fino: un paso mucho más largo que los de al lado es un salto; un movimiento rápido pero continuo, no)
      if (!mxk) { const M = 360, G = []; for (let i = 0; i < M; i++) G.push(pose2(a, i / M));
        const step = i => { const A = G[(i + M) % M], B = G[(i + 1) % M]; let m = 0, mj = ''; for (const k2 of Object.keys(A)) { const v = d(A[k2], B[k2]); if (v > m) { m = v; mj = k2; } } return [m, mj]; };
        let worst = 0, wj = ''; for (let i = 0; i < M; i++) { const [m, mj] = step(i), nb = Math.max(step(i - 1)[0], step(i + 1)[0]); if (m > 5 && m > 3 * Math.max(nb, 0.4) && m > worst) { worst = m; wj = mj; } }
        if (worst) r.issues.push({ k: 'salto-brusco', sd: wj, v: +worst.toFixed(1) });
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
