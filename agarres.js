/* ---------- Agarres de dominadas ----------
   Las pruebas del reto se hacen siempre con el mismo agarre («agarre para medir», s.grip) para que los números
   se puedan comparar. En las series, si «Variar el agarre» está activo (s.vary, por defecto), rota entre prono,
   supino y neutro (este solo si hay paralelas o asas: s.neu). En «Primera dominada» se sugiere el supino.
   Ilustración: las manos como las ves al mirar la barra. */

const GRIPS = {
  pro: { n: 'Prono', s: 'Palmas hacia adelante, al ancho de hombros',
    w: 'La dominada clásica: espalda (dorsales) y antebrazos. Es el agarre de referencia para medir.',
    k: ['Manos un poco más abiertas que los hombros', 'Pulgares rodeando la barra', 'Baja hasta estirar los brazos del todo'] },
  sup: { n: 'Supino', alt: 'chin-up', s: 'Palmas hacia vos, al ancho de hombros',
    w: 'Más bíceps y casi siempre salen 1 a 3 más. El mejor para conseguir la primera dominada.',
    k: ['Manos al ancho de hombros o un poco menos', 'Lleva el pecho hacia la barra', 'Codos hacia abajo y adelante, sin abrirlos'] },
  neu: { n: 'Neutro', s: 'Palmas enfrentadas, en paralelas o asas',
    w: 'El más amable con hombros y codos. Dificultad intermedia: ideal si algo molesta.',
    k: ['Agarra las asas paralelas con las palmas enfrentadas', 'Codos pegados al cuerpo al subir', 'Barbilla por encima de las manos'] },
  anc: { n: 'Ancho', s: 'Palmas hacia adelante, bien abiertas',
    w: 'Más difícil y con menos recorrido. Úsalo como variante, no como base: puede cargar el hombro.',
    k: ['Manos una vez y media el ancho de hombros', 'Sube sin adelantar la cabeza', 'Si molesta el hombro, vuelve al prono'] },
};
const GRIP_MEASURE = ['pro', 'sup', 'neu'];
const gripName = g => t(GRIPS[g] ? GRIPS[g].n : '');

// dibujo de las manos sobre la barra (viewBox 120×76). Prono/ancho: se ve el dorso con los nudillos y el pulgar
// hacia adentro; supino: la palma, con los dedos que pasan por encima de la barra y el pulgar hacia afuera;
// neutro: dos asas paralelas con las manos de costado y los pulgares arriba.
function gripSVG(g, cls = '') {
  const SK = '#e3a679', SKD = '#c98a5e', PALM = '#f5d3b8', LN = '#8a5a3c';
  const bar = `<rect x="2" y="15" width="116" height="7" rx="3.5" fill="currentColor" opacity=".55"/>`;
  const arm = cx => `<path d="M${cx - 7} 44 L${cx - 8} 76 L${cx + 8} 76 L${cx + 7} 44Z" fill="${SKD}"/>`;
  const back = (cx, side) => {   // side: -1 mano izquierda (pulgar hacia la derecha), 1 derecha
    const th = cx - side * 11;
    return `${arm(cx)}<ellipse cx="${th}" cy="26" rx="4" ry="6.5" transform="rotate(${-side * 35} ${th} 26)" fill="${SKD}"/>
      <rect x="${cx - 11}" y="10" width="22" height="34" rx="8" fill="${SK}"/>
      ${[-7.5, -2.5, 2.5, 7.5].map(d => `<circle cx="${cx + d}" cy="16" r="2.7" fill="${SKD}"/>`).join('')}
      <path d="M${cx - 6} 31 L${cx - 5} 40 M${cx - 1.5} 31 L${cx - 1.5} 41 M${cx + 3} 31 L${cx + 2.5} 41" stroke="${SKD}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  };
  const palm = (cx, side) => {   // supino: pulgar hacia afuera
    const th = cx + side * 12;
    return `${arm(cx)}<rect x="${cx - 11}" y="19" width="22" height="26" rx="9" fill="${PALM}"/>
      <ellipse cx="${th}" cy="22" rx="4" ry="7.5" transform="rotate(${side * 30} ${th} 22)" fill="${SK}"/>
      ${[-7.5, -2.5, 2.5, 7.5].map((d, i) => `<rect x="${cx + d - 2.3}" y="${i === 0 || i === 3 ? 11 : 9}" width="4.6" height="${i === 0 || i === 3 ? 13 : 15}" rx="2.3" fill="${SK}" stroke="${LN}" stroke-width=".5"/>`).join('')}
      <path d="M${cx - 8} 30 Q${cx} 27 ${cx + 8} 29 M${cx - 7} 35 Q${cx - 1} 33 ${cx + 6} 37" stroke="${LN}" stroke-width=".9" fill="none" opacity=".7"/>`;
  };
  // neutro: asa vertical; las palmas se miran entre sí, así que el dorso queda hacia afuera y los dedos rodean
  // el asa y asoman del lado de adentro (hacia la otra mano); el pulgar pasa por encima, también hacia adentro
  const neutral = (cx, side) => {   // side: -1 mano izquierda (adentro = derecha), 1 derecha
    const inn = -side;
    return `<rect x="${cx - 3.5}" y="4" width="7" height="50" rx="3.5" fill="currentColor" opacity=".6"/>
      <path d="M${cx + side * 4 - 6} 50 L${cx + side * 4 - 7} 76 L${cx + side * 4 + 7} 76 L${cx + side * 4 + 6} 50Z" fill="${SKD}"/>
      <rect x="${cx + side * 5 - 9}" y="21" width="18" height="31" rx="7" fill="${SK}"/>
      ${[24, 30, 36, 42].map((y, i) => `<rect x="${inn > 0 ? cx - 2 : cx - 8 + (i === 3 ? 1.5 : 0)}" y="${y}" width="${i === 3 ? 8.5 : 10}" height="5.2" rx="2.6" fill="${SK}" stroke="${LN}" stroke-width=".5"/>`).join('')}
      <ellipse cx="${cx + inn * 2}" cy="19.5" rx="6" ry="3.4" transform="rotate(${inn * 15} ${cx + inn * 2} 19.5)" fill="${SKD}"/>`;
  };
  let body;
  if (g === 'neu') body = `<rect x="20" y="2" width="80" height="6" rx="3" fill="currentColor" opacity=".55"/>${neutral(44, -1)}${neutral(76, 1)}`;
  else if (g === 'sup') body = bar + palm(37, -1) + palm(83, 1);
  else if (g === 'anc') body = `${bar}<path d="M37 4v68 M83 4v68" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity=".45"/>${back(15, -1)}${back(105, 1)}`;
  else body = bar + back(37, -1) + back(83, 1);
  return `<svg class="grip-svg ${cls}" viewBox="0 0 120 76" role="img" aria-label="${esc(t('Agarre') + ' ' + gripName(g))}">${body}</svg>`;
}

// agarre para medir (pruebas). En «Primera dominada» sugiere el supino
const gripMeasure = s => (s && GRIPS[s.grip]) ? s.grip : (s && s.k < 0 ? 'sup' : 'pro');
// agarre de un día del reto: las pruebas y las etapas de negativas/asistidas con el de medir; las series rotan
function gripFor(s, d, ahead = 0) {
  const m = gripMeasure(s);
  if (!s || !d || d.test || d.initial || s.vary === false || (s.k < 0 && s.stage < 3)) return m;
  const list = ['pro', 'sup'].concat(s.neu || m === 'neu' ? ['neu'] : []);
  const i0 = Math.max(0, list.indexOf(m));
  const n = (s.log || []).filter(l => !l.test && !l.partial && !l.off).length + ahead;
  return list[(i0 + n) % list.length];
}
// tarjeta chica «Hoy: agarre …» con el dibujo
const gripTodayHTML = (g, lbl) => `<button class="grip-today" data-grip-info="${g}">${gripSVG(g)}<span><small>${esc(lbl || t('Agarre de hoy'))}</small><b>${esc(gripName(g))}${GRIPS[g].alt ? ` <em>(${GRIPS[g].alt})</em>` : ''}</b><small>${esc(t(GRIPS[g].s))}</small></span><i>ⓘ</i></button>`;
// guía de agarres
function openGrips(focus) {
  const card = ([g, G]) => `<div class="grip-card${g === focus ? ' on' : ''}" id="grip-${g}">${gripSVG(g)}
    <div><b>${esc(t(G.n))}${G.alt ? ` <em>(${G.alt})</em>` : ''}</b><small class="grip-s">${esc(t(G.s))}</small><p>${esc(t(G.w))}</p>
    <ul>${G.k.map(k => `<li>✓ ${esc(t(k))}</li>`).join('')}</ul></div></div>`;
  sheet(`<h3>${t('Tipos de agarre')}</h3>
    <p class="sub">${t('Así ves tus manos al mirar la barra.')}</p>
    <div class="grip-list">${Object.entries(GRIPS).map(card).join('')}</div>
    <p class="note">${t('Las pruebas del reto se hacen siempre con el mismo agarre para que los números se puedan comparar. En las series conviene rotar: reparte la carga en codos y hombros y trabaja la espalda y los brazos desde distintos ángulos. El agarre mixto (una mano de cada forma) no se usa: carga de forma desigual.')}</p>`,
  () => { if (focus) { const el = document.getElementById('grip-' + focus); if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); } });
}
// fuera de las hojas (por ejemplo en el reproductor del reto); dentro de una hoja se abre con «‹» para volver
document.addEventListener('click', e => { const b = e.target.closest('[data-grip-info]'); if (b && !b.closest('#sheet-root')) openGrips(b.dataset.gripInfo); });
