// Hoja de contactos de animaciones: cada animación en 8 momentos del ciclo, en filas, para revisarlas a ojo.
// Uso: node tools/animaudit/hoja.mjs <carpeta-salida> [todas | auditoria.json | id1,id2,...] [filas-por-hoja]
//   todas           → todas las plantillas distintas (como las revisa audit.mjs)
//   auditoria.json  → solo las que marcó audit.mjs (salida de audit.mjs)
// Necesita el servidor en :8776. Genera hoja-01.png, hoja-02.png… y lista.txt con qué animación hay en cada fila.
import { createRequire } from 'module'; const require = createRequire(new URL('../pruebas/', import.meta.url));
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = process.argv[2] || '/tmp/hoja', sel = process.argv[3] || 'todas', PER = +(process.argv[4] || 12);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const p = await (await b.newContext({ serviceWorkers: 'block', viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 })).newPage();
await p.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
await p.goto('http://localhost:8776/'); await p.waitForTimeout(800);
let ids;
if (sel === 'todas') ids = await p.evaluate(() => { const { MAP, MAP2 } = Anim._dev, seen = new Set(), r = [];
  for (const id of new Set([...Object.keys(MAP), ...Object.keys(MAP2)])) { const s = MAP2[id] != null ? MAP2[id] : MAP[id]; if (s && s.combo) continue; const k = (MAP2[id] != null ? '2:' : '1:') + JSON.stringify(s); if (!seen.has(k)) { seen.add(k); r.push(id); } } return r; });
else if (sel.endsWith('.json')) ids = [...new Set(JSON.parse(fs.readFileSync(sel, 'utf8')).out.map(x => x.id))];
else ids = sel.split(',');
const pages = Math.ceil(ids.length / PER), lista = [];
for (let pg = 0; pg < pages; pg++) {
  const chunk = ids.slice(pg * PER, (pg + 1) * PER);
  const h = await p.evaluate(chunk => {
    document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#1e2128;color:#cfd3da;font:12px system-ui,sans-serif';
    const PH = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
    chunk.forEach(id => { const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;border-bottom:1px solid #333';
      const lb = document.createElement('div'); lb.textContent = id; lb.style.cssText = 'width:150px;padding:4px;word-break:break-all'; row.appendChild(lb);
      PH.forEach(ph => { const c = document.createElement('div'); c.style.cssText = 'width:150px;height:150px'; try { const s = Anim.still(id, ph); s.style.cssText = 'width:100%;height:100%'; c.appendChild(s); } catch (e) { c.textContent = 'ERROR ' + e.message; } row.appendChild(c); });
      document.body.appendChild(row); });
    return document.body.scrollHeight;
  }, chunk);
  await p.setViewportSize({ width: 1360, height: h });
  const f = path.join(out, `hoja-${String(pg + 1).padStart(2, '0')}.png`); await p.screenshot({ path: f });
  lista.push(path.basename(f) + ': ' + chunk.join(', '));
}
fs.writeFileSync(path.join(out, 'lista.txt'), lista.join('\n') + '\n');
console.log(`${ids.length} animaciones en ${pages} hojas → ${out}`);
await b.close();
