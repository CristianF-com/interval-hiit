// Revisión automática del motor de figura (INHIIT v40). Mide el dibujo real (no el esqueleto):
//  · bajo-el-piso: el cuerpo atraviesa la línea del piso
//  · flota: el cuerpo queda separado del piso en un ejercicio sin salto (o todo el ciclo en uno con salto)
//  · pie-colgando: con la cadera baja (apoyado en manos, rodillas o sentado), un pie queda a pocos cm del piso
//  · rodilla-no-apoya: ejercicios de rodillas al piso en los que la rodilla nunca llega al suelo
//  · poco-recorrido: el movimiento principal del ejercicio es demasiado chico para leerse
//  · salto-brusco: alguna articulación salta de golpe de un cuadro al siguiente
//  · se-estira: muslo, pierna, brazo o antebrazo cambian de largo (vista lateral)
// Uso: node tools/animaudit/audit40.mjs [salida.json] [ids...]   (necesita el servidor en :8776)
// AUDIT_MODEL=male revisa el personaje masculino (por defecto, el femenino).
import { createRequire } from 'module'; const require = createRequire(new URL('../pruebas/', import.meta.url));
const { chromium } = require('playwright'); const fs = require('fs');
const args = process.argv.slice(2), outFile = args.find(a => a.endsWith('.json')), only = args.filter(a => !a.endsWith('.json'));
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const p = await (await b.newContext({ serviceWorkers: 'block' })).newPage();
await p.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
const MODEL = process.env.AUDIT_MODEL || 'female';
const rep = await p.evaluate(([only, MODEL]) => {
  const G = 733, X = INHIIT40.exercises, out = [];
  const ids = (only.length ? only : Object.keys(X)).filter(id => X[id] && X[id].catalog && !X[id].alias);
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); box.setAttribute('width', 400); box.setAttribute('height', 400);
  document.body.appendChild(box);
  const SKIP = /#cfbca7|#e6d4be|#77818a|#586572|#a1a8ae|#d2d6d8|#92999d|#52788c|#77848e|#467cac|#71a8d1/;
  // punto más bajo del dibujo del cuerpo (sin piso, sombras ni aparatos)
  function lowest(id, t) {
    const s = INHIIT40.render(id, t, { model: MODEL }); box.innerHTML = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const vb = s.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number); box.setAttribute('viewBox', vb.join(' '));
    let y = -1e9; const inv = box.getScreenCTM().inverse();
    for (const el of box.querySelectorAll('path,ellipse,rect,circle')) {
      if (el.closest('style')) continue;
      const fill = el.getAttribute('fill') || '', stroke = el.getAttribute('stroke') || '';
      if (SKIP.test(fill) || SKIP.test(stroke) || /M-2000 733|M-400 733/.test(el.getAttribute('d') || '')) continue;
      if (fill === 'none' && !el.getAttribute('class')) continue;
      const bb = el.getBBox(); if (!bb.width && !bb.height) continue;
      const m = inv.multiply(el.getScreenCTM());
      let e = -1e9; for (const [px, py] of [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]) e = Math.max(e, m.b * px + m.d * py + m.f);
      // la caja girada exagera: cerca del piso se mide sobre el contorno real
      if (e > G - 30 && el.getTotalLength) { e = -1e9; const Lt = el.getTotalLength(); for (let i = 0; i <= 60; i++) { const q = el.getPointAtLength(Lt * i / 60); e = Math.max(e, m.b * q.x + m.d * q.y + m.f); } }
      y = Math.max(y, e);
    }
    return y;
  }
  const JUMP = /jump|hop|skater|tuck|burpee|jacks|skip|180|star|clap|scissor_switch|butt_kick|plyo|bound|jog|quick_feet|high_knees|run|sprint|pop_squat|seal/;
  const KNEE = /knee_drops|knee_up_downs|kneeling|knee_push|mod_|childs_pose|donkey|fire_hydrant|quadruped|cat_cow|bird_dog/;
  const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const id of ids) {
    const tr = INHIIT40.exercises[id], N = 48, r = { id, v: tr.view, issues: [] };
    let P; try { P = Array.from({ length: N }, (_, i) => INHIIT40.pose(id, i / N)); } catch (e) { out.push({ id, err: e.message }); continue; }
    const low = Array.from({ length: N }, (_, i) => lowest(id, i / N));
    const ground = P[0] && P[0].legs && !/^(pull_ups|russian_twist_easy__b|russian_twist_hard__b|ab_hip_drop|windshield_wipers|fire_hydrant|ab_adductor_crunch|high_plank_jumping_jacks|high_plank_knee_to_elbow)$/.test(id) && tr.view !== 't';
    const isJump = JUMP.test(id);
    if (ground) {
      const under = Math.max(...low) - G; if (under > 10) r.issues.push({ k: 'bajo-el-piso', d: +under.toFixed(1), t: +(low.indexOf(Math.max(...low)) / N).toFixed(2) });
      const gaps = low.map(y => G - y), maxGap = Math.max(...gaps), minGap = Math.min(...gaps), airFrac = gaps.filter(g => g > 6).length / N;
      if (minGap > 10) r.issues.push({ k: 'flota', d: +minGap.toFixed(1), todo: true });
      else if (!isJump && maxGap > 10) r.issues.push({ k: 'flota', d: +maxGap.toFixed(1), t: +(gaps.indexOf(maxGap) / N).toFixed(2) });
      // pie colgando: cadera baja y un tobillo a 8–40 del piso sin estar en el aire de un salto
      const hang = {};
      const sole = l => { if (l.flat) return l.w[1] + 20; const a = (l.footAngle || 0) * Math.PI / 180; return l.w[1] + Math.max(...[[0, 17], [30, 17], [48, 16]].map(([x, y]) => x * Math.sin(a) + y * Math.cos(a))); };
      P.forEach((q, i) => { if (!q.legs || q.h[1] < G - 260 || q.twist || q.topReview) return; q.legs.forEach((l, j) => { const foot = G - sole(l), knee = G - (l.k[1] + 16); const other = q.legs[1 - j]; if (!l.kneeContact && knee > 6 && gaps[i] < 4 && Math.hypot(l.w[0] - other.w[0], l.w[1] - other.w[1]) > 40) (hang[j] = hang[j] || []).push(foot); }); });
      // un pie que nunca apoya ni se levanta de verdad: queda suspendido a pocos cm todo el ciclo
      for (const j in hang) { const v = hang[j]; if (v.length < N * .5 || Math.min(...v) < 8 || Math.max(...v) > 45) delete hang[j]; else hang[j] = Math.min(...v); }
      const hk = Object.entries(hang); if (hk.length) r.issues.push({ k: 'pie-colgando', d: hk.map(([j, v]) => (j === '0' ? 'atrás' : 'adelante') + '=' + v.toFixed(0)).join(' ') });
      if (KNEE.test(id) && P[0].legs) {
        const kmin = Math.min(...P.flatMap(q => q.legs.map(l => G - l.k[1] - 16))); if (kmin > 10 && /knee_drops|knee_up_downs/.test(id)) r.issues.push({ k: 'rodilla-no-apoya', d: +kmin.toFixed(0) });
      }
    }
    // poco recorrido: rango vertical de la cadera y de los hombros, y doblez de codo en flexiones
    if (P[0].h) {
      const hy = P.map(q => q.h[1]), range = Math.max(...hy) - Math.min(...hy);
      if (/^(push_ups|wide_push_ups|diamond_push_ups|decline_push_ups|staggered_push_ups|close_grip_push_ups)$/.test(id) && P[0].arms) {
        const el = P.map(q => { const a = q.arms[1]; const u = [a.k[0] - a.root[0], a.k[1] - a.root[1]], v = [a.w[0] - a.k[0], a.w[1] - a.k[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) * 180 / Math.PI; });
        if (Math.max(...el) < 70) r.issues.push({ k: 'poco-recorrido', d: 'codo ' + Math.max(...el).toFixed(0) + '°' });
      }
      if (/lunge|squat/.test(id) && !/jump|180|pulse|pulsing|wall/.test(id) && range < 60) r.issues.push({ k: 'poco-recorrido', d: 'cadera ' + range.toFixed(0) });
    }
    // saltos bruscos (articulaciones del dibujo)
    if (P[0].legs) {
      const pts = q => [q.h, ...q.legs.flatMap(l => [l.k, l.w]), ...q.arms.flatMap(a => [a.k, a.w])];
      const names = ['cadera', 'rodilla0', 'tobillo0', 'rodilla1', 'tobillo1', 'codo0', 'mano0', 'codo1', 'mano1'];
      const steps = names.map((_, j) => P.map((q, i) => L(pts(q)[j], pts(P[(i + 1) % N])[j])));
      steps.forEach((s, j) => { s.forEach((d, i) => { const nb = (s[(i + N - 1) % N] + s[(i + 1) % N]) / 2; if (d > 45 && d > 3.5 * nb) r.issues.push({ k: 'salto-brusco', d: names[j] + '@' + (i / N).toFixed(2) + '=' + d.toFixed(0) }); }); });
      if (tr.view === 's') {
        const segs = q => q.legs.flatMap(l => [L(l.root, l.k), L(l.k, l.w)]).concat(q.arms.flatMap(a => [L(a.root, a.k), L(a.k, a.w)]));
        const S0 = P.map(segs); S0[0].forEach((_, j) => { const v = S0.map(s => s[j]); if (Math.max(...v) / Math.min(...v) > 1.12) r.issues.push({ k: 'se-estira', d: ['muslo0', 'pierna0', 'muslo1', 'pierna1', 'brazo0', 'antebrazo0', 'brazo1', 'antebrazo1'][j] + ' ' + (Math.max(...v) / Math.min(...v)).toFixed(2) }); });
      }
    }
    // un solo aviso por tipo y parte
    const seen = new Set(); r.issues = r.issues.filter(x => { const k = x.k + (typeof x.d === 'string' ? x.d.split(/[@ =]/)[0] : ''); if (seen.has(k)) return false; seen.add(k); return true; });
    out.push(r);
  }
  return out;
}, [only, MODEL]);
const bad = rep.filter(r => r.err || r.issues.length);
const byKind = {}; bad.forEach(r => (r.issues || []).forEach(i => (byKind[i.k] = byKind[i.k] || []).push(r.id + (i.d != null ? ':' + i.d : ''))));
for (const [k, v] of Object.entries(byKind)) console.log(k.padEnd(18), v.length, '·', v.join('  '));
rep.filter(r => r.err).forEach(r => console.log('ERROR', r.id, r.err));
console.log(rep.length, 'animaciones,', bad.length, 'con avisos');
if (outFile) fs.writeFileSync(outFile, JSON.stringify(rep, null, 1));
await b.close();
