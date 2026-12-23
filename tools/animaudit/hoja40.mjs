// Hoja de contacto del motor de figura: node tools/animaudit/hoja40.mjs <salida.png> id[:fase] ... [--cols N]
// Sin fase muestra 0, .25, .5, .75. El piso se marca en rojo para ver apoyos y partes que lo atraviesan.
import { createRequire } from 'module'; const require = createRequire(new URL('../pruebas/', import.meta.url));
const { chromium } = require('playwright');
const a = process.argv.slice(2), out = a[0], ci = a.indexOf('--cols'), cols = ci > 0 ? +a[ci + 1] : 6;
const specs = a.slice(1).filter((x, i, arr) => x !== '--cols' && arr[i - 1] !== '--cols');
const b = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const p = await (await b.newContext({ viewport: { width: cols * 204 + 8, height: 600 } })).newPage();
await p.addInitScript(() => { window.NO_CLOUD = 1; window.NO_READY = 1; });
await p.goto('http://localhost:8776/'); await p.waitForTimeout(700);
await p.evaluate(([specs, cols]) => {
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#e9ebef;font:11px sans-serif';
  const g = document.createElement('div'); g.style.cssText = `display:grid;grid-template-columns:repeat(${cols},200px);gap:4px;padding:4px`; document.body.appendChild(g);
  for (const s of specs) { const [id, t] = s.split(':'); for (const f of t != null ? [+t] : [0, .25, .5, .75]) {
    const d = document.createElement('div'); d.style.cssText = 'background:#fff;height:170px;position:relative;overflow:hidden';
    d.innerHTML = INHIIT40.render(id, f).replace('<svg', '<svg width="200" height="150"').replace('</svg>', '<path d="M-3000 733H3000" stroke="#e5262680" stroke-width="2"/></svg>') + `<div style="position:absolute;bottom:2px;left:4px">${id} ${f}</div>`; g.appendChild(d); } }
}, [specs, cols]);
await p.setViewportSize({ width: cols * 204 + 8, height: await p.evaluate(() => document.body.scrollHeight + 8) }); await p.screenshot({ path: out }); await b.close();
