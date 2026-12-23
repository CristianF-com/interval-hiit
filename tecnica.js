/* ---------- Técnica de cada ejercicio ----------
   2 o 3 claves y el error más común. Se arma por familia de ejercicio (sentadillas, zancadas, flexiones, planchas…)
   con algunos casos propios. Se ve al tocar un ejercicio en la lista de la sesión, en la Biblioteca y, durante
   los descansos, la primera clave del ejercicio que viene. tecOf(id) → { k: [claves], e: 'error común' } o null. */
const TEC_F = {
  squat: { k: ['Rodillas en la misma dirección que los pies', 'Peso en talones y medio pie', 'Pecho alto y espalda recta'], e: 'Que las rodillas se vayan hacia adentro' },
  jump: { k: ['Aterriza suave y con las rodillas flexionadas', 'Rodillas en la línea de los pies al caer', 'Si te falta el aire, salta más bajo, no peor'], e: 'Caer con las piernas rectas y de golpe' },
  jacks: { k: ['Rebote corto sobre la punta de los pies', 'Brazos completos, sin acortar', 'Abdomen firme'], e: 'Talonear fuerte contra el suelo' },
  lunge: { k: ['Rodilla de adelante sobre el tobillo', 'Torso erguido', 'Baja recto hacia el suelo, no hacia adelante'], e: 'Que la rodilla de adelante se meta hacia adentro' },
  lungeJump: { k: ['Rodilla de adelante sobre el tobillo', 'Cambia de pierna en el aire y cae suave', 'Torso erguido'], e: 'Caer con la rodilla de atrás golpeando el suelo' },
  sideLunge: { k: ['La pierna estirada queda bien recta', 'Cadera hacia atrás, como para sentarte', 'Pie de apoyo entero en el suelo'], e: 'Que la rodilla flexionada pase mucho la punta del pie' },
  push: { k: ['Cuerpo en una línea de la cabeza a los talones (o rodillas)', 'Codos a unos 45° del cuerpo', 'Baja el pecho, no la cabeza'], e: 'Cadera hundida o en pico' },
  plank: { k: ['Manos bajo los hombros', 'Aprieta abdomen y glúteos', 'Cadera a la altura de los hombros'], e: 'Hundir la zona lumbar' },
  lowPlank: { k: ['Codos bajo los hombros', 'Aprieta abdomen y glúteos', 'Cuello largo, mirada al suelo'], e: 'Levantar la cadera o hundirla' },
  sidePlank: { k: ['Codo (o mano) justo bajo el hombro', 'Cuerpo recto de lado, cadera arriba', 'Mirada al frente'], e: 'Dejar caer la cadera' },
  burpee: { k: ['Manos firmes bajo los hombros al bajar', 'En plancha, cuerpo recto', 'Salto y aterrizaje suaves'], e: 'Arquear la espalda al llevar los pies atrás' },
  crunch: { k: ['Zona lumbar pegada al suelo', 'Sube con el abdomen, no tirando del cuello', 'Exhala al subir'], e: 'Tirar de la cabeza con las manos' },
  legs: { k: ['Zona lumbar contra el suelo todo el tiempo', 'Baja despacio y con control', 'Si se despega la espalda, flexiona las rodillas'], e: 'Arquear la espalda al bajar las piernas' },
  twist: { k: ['Espalda larga, sin encorvarte', 'Gira desde el torso, no solo los brazos', 'Pies apoyados si te cuesta'], e: 'Encorvar la espalda' },
  vup: { k: ['Brazos y piernas suben a la vez', 'Baja controlando, sin dejarte caer', 'Zona lumbar firme'], e: 'Tomar impulso con un tirón del cuello' },
  bridge: { k: ['Talones cerca de los glúteos', 'Aprieta los glúteos arriba', 'Línea recta de hombros a rodillas'], e: 'Subir arqueando la zona lumbar' },
  crab: { k: ['Manos bajo los hombros, dedos hacia los pies', 'Sube la cadera apretando glúteos', 'Cuello relajado'], e: 'Dejar caer la cadera' },
  quad: { k: ['Manos bajo los hombros, rodillas bajo la cadera', 'Espalda quieta, como una mesa', 'Movimiento lento y controlado'], e: 'Girar o hundir la cadera al levantar la pierna' },
  prone: { k: ['Mira al suelo, cuello largo', 'Sube con la espalda alta y los glúteos', 'Pausa un segundo arriba'], e: 'Tirar la cabeza hacia atrás' },
  hipSide: { k: ['Cuerpo alineado de costado', 'Sube la pierna sin girar la cadera', 'Baja despacio'], e: 'Llevar la pierna hacia adelante para subir más' },
  balance: { k: ['Rodilla de apoyo apenas flexionada', 'Cadera hacia atrás, espalda recta', 'Mira un punto fijo'], e: 'Encorvar la espalda para llegar más abajo' },
  cardio: { k: ['Sobre la punta de los pies, pasos cortos', 'Brazos activos', 'Respira con ritmo'], e: 'Ir encorvado hacia adelante' },
  calf: { k: ['Sube bien alto sobre los dedos', 'Baja lento', 'Apóyate en una pared si pierdes el equilibrio'], e: 'Rebotar rápido sin control' },
  wallSit: { k: ['Espalda entera contra la pared', 'Rodillas a 90°, sobre los tobillos', 'Peso en los talones'], e: 'Apoyar las manos en los muslos para aguantar' },
  stretch: { k: ['Respira lento y profundo', 'Llega a una tensión cómoda, sin dolor', 'Quieto, sin rebotes'], e: 'Rebotar o forzar hasta que duela' },
  warm: { k: ['Movimientos amplios y suaves', 'Aumenta el rango de a poco'], e: 'Empezar demasiado rápido' },
  // mancuernas
  dbSquat: { k: ['Mancuerna pegada al pecho', 'Rodillas en la dirección de los pies', 'Baja con el pecho alto'], e: 'Que la mancuerna se aleje del cuerpo' },
  dbRdl: { k: ['Rodillas apenas flexionadas', 'Cadera hacia atrás, mancuernas cerca de las piernas', 'Espalda recta todo el tiempo'], e: 'Encorvar la espalda para bajar más' },
  dbRow: { k: ['Espalda recta, inclinada hacia adelante', 'Tira con los codos hacia la cintura', 'Junta los omóplatos arriba'], e: 'Tirar con los brazos girando el torso' },
  dbPress: { k: ['Muñecas firmes, sobre los codos', 'Baja hasta que los codos toquen el suelo', 'Empuja sin trabar los codos'], e: 'Abrir los codos a 90° del cuerpo' },
  dbShoulder: { k: ['Abdomen y glúteos firmes', 'Empuja vertical, sin echarte hacia atrás', 'Baja hasta la altura de las orejas'], e: 'Arquear la zona lumbar al empujar' },
  dbCurl: { k: ['Codos pegados al cuerpo', 'Sube sin balancear el torso', 'Baja lento'], e: 'Tomar impulso con la espalda' },
  dbLateral: { k: ['Codos apenas flexionados', 'Sube hasta la altura de los hombros', 'Hombros lejos de las orejas'], e: 'Subir encogiendo los hombros' },
  dbTriceps: { k: ['Codos apuntando al frente, cerca de la cabeza', 'Baja por detrás con control', 'Abdomen firme'], e: 'Abrir los codos hacia los costados' },
};
// casos propios (ganan a la familia)
const TEC_ID = {
  triceps_dip: { k: ['Codos hacia atrás, no hacia afuera', 'Hombros lejos de las orejas', 'Baja hasta que los codos lleguen a 90°'], e: 'Encoger los hombros' },
  pike_push_ups: { k: ['Cadera alta, en forma de V invertida', 'La cabeza baja entre las manos', 'Codos hacia atrás'], e: 'Bajar con la cadera en vez de con los brazos' },
  wall_lateral_pull_downs: { k: ['Espalda y cabeza contra la pared', 'Codos bajan hacia las costillas', 'Junta los omóplatos'], e: 'Separar la zona lumbar de la pared' },
  inchworms: { k: ['Rodillas lo más rectas que puedas', 'Camina con las manos hasta la plancha', 'Abdomen firme en la plancha'], e: 'Hundir la cadera al llegar a la plancha' },
  plank_to_down_dog: { k: ['Empuja el suelo con las manos', 'Cadera arriba y atrás, espalda larga', 'Talones hacia el suelo'], e: 'Redondear la espalda en el perro' },
  punches: { k: ['Golpe con el brazo casi estirado, sin trabar el codo', 'Gira un poco el torso en cada golpe', 'Rodillas suaves'], e: 'Golpear con el hombro encogido' },
  crossing_punches: { k: ['Cruza el golpe girando el torso', 'Brazo casi estirado, sin trabar el codo', 'Rodillas suaves'], e: 'Golpear con el hombro encogido' },
  mountain_climbers: { k: ['Manos bajo los hombros', 'Cadera baja, en línea con los hombros', 'Lleva la rodilla al pecho rápido'], e: 'Subir la cadera para ir más rápido' },
  reverse_plank: { k: ['Manos bajo los hombros, dedos hacia los pies', 'Cuerpo recto de hombros a talones', 'Aprieta glúteos'], e: 'Dejar caer la cadera' },
  commander_push_ups: { k: ['Pasa de manos a codos sin mover la cadera', 'Pies separados para tener estabilidad', 'Abdomen firme'], e: 'Balancear la cadera de lado a lado' },
  skier_abs: { k: ['Hombros sobre las manos', 'Gira la cadera hacia un lado y al otro con las rodillas juntas', 'Abdomen firme'], e: 'Sacar los hombros hacia atrás' },
  sit_ups: { k: ['Pies apoyados, rodillas flexionadas', 'Sube enroscando la espalda, vértebra a vértebra', 'Baja despacio'], e: 'Tirar del cuello con las manos' },
  beetle: { k: ['Zona lumbar pegada al suelo', 'Estira brazo y pierna contrarios a la vez', 'Exhala al estirar'], e: 'Que la espalda se despegue al estirar' },
  windshield_wipers: { k: ['Hombros pegados al suelo', 'Lleva las piernas de lado a lado con control', 'Rodillas flexionadas si te cuesta'], e: 'Despegar los hombros al girar' },
};
function tecFamily(id, e) {
  if (e.t === 's') return 'stretch';
  if (e.t === 'w') return 'warm';
  if (/^db_/.test(id)) return { db_goblet_squat: 'dbSquat', db_thruster: 'dbSquat', db_rdl: 'dbRdl', db_lunge: 'lunge', db_row: 'dbRow', db_floor_press: 'dbPress', db_shoulder_press: 'dbShoulder',
    db_curl: 'dbCurl', db_hammer_curl: 'dbCurl', db_lateral_raise: 'dbLateral', db_triceps_ext: 'dbTriceps', db_calf_raise: 'calf' }[id] || null;
  if (/^ab_/.test(id)) return { ab_hip_raise: 'legs', ab_scissor_legs: 'legs', ab_bent_leg_raise: 'legs', ab_hip_drop: 'legs', ab_table_twist: 'crunch',
    ab_side_bridge: 'sidePlank', ab_side_plank_lift: 'sidePlank', ab_thread_needle: 'sidePlank', ab_side_leg_lift: 'hipSide', ab_double_knee: 'quad' }[id] || 'crunch';
  if (/burpee|inchworm_tuck/.test(id)) return 'burpee';
  if (/push_ups?$|push_up_|_push_ups|alligator/.test(id)) return 'push';
  if (/side.*plank|side_star|mod_.*side/.test(id)) return 'sidePlank';
  if (/crunch/.test(id) && !/plank/.test(id)) return /straight_leg|reverse/.test(id) ? 'legs' : 'crunch';
  if (/^low_plank/.test(id)) return 'lowPlank';
  if (/plank|climber|up_downs|skier_abs|commander/.test(id)) return 'plank';
  if (/jump_lunge|lunge_high_knee_jumps|scissor_switch/.test(id)) return 'lungeJump';
  if (/side_lunge/.test(id)) return 'sideLunge';
  if (/lunge/.test(id)) return 'lunge';
  if (/jacks?$|jumping_jacks|star_toe/.test(id) && !/high_plank/.test(id)) return 'jacks';
  if (/jump|tuck|skater|rockstar|squat_stars|180|lateral_jump|skier_jumps/.test(id)) return 'jump';
  if (/wall_sit/.test(id)) return 'wallSit';
  if (/squat/.test(id)) return 'squat';
  if (/russian/.test(id)) return 'twist';
  if (/v_up/.test(id)) return 'vup';
  if (/leg_raises|scissor_kicks|reverse_crunch|windshield|straight_leg/.test(id)) return 'legs';
  if (/crunch|sit_ups|beetle/.test(id)) return 'crunch';
  if (/crab/.test(id)) return 'crab';
  if (/bridge/.test(id)) return 'bridge';
  if (/donkey|hydrant|quadruped/.test(id)) return 'quad';
  if (/superman|prone/.test(id)) return 'prone';
  if (/hip_ab|hip_ad/.test(id)) return 'hipSide';
  if (/^sl_|single_leg_deadlift/.test(id)) return 'balance';
  if (/calf/.test(id)) return 'calf';
  if (/knees|jog|quick_feet|punch|march/.test(id)) return 'cardio';
  return null;
}
function tecOf(id) {
  if (!id || id === 'pause') return null;
  const base = (typeof ID_ALIAS !== 'undefined' && ID_ALIAS[id]) || id.replace(/_(l|r)$/, '');
  if (TEC_ID[base]) return TEC_ID[base];
  const e = CATALOG[base] || CATALOG[id]; if (!e) return null;
  const f = tecFamily(base, e); return f ? TEC_F[f] : null;
}
// bloque para mostrar (claves con ✓ y el error con ✗)
function tecHTML(id) {
  const T = tecOf(id); if (!T) return '';
  return `<div class="tec"><b class="tec-h">${t('Técnica')}</b>${T.k.map(k => `<span class="tec-k">✓ ${esc(t(k))}</span>`).join('')}<span class="tec-e">✗ ${esc(t('Evita:'))} ${esc(t(T.e))}</span></div>`;
}
// texto para escuchar: nombre, cómo se hace, claves de técnica y el error a evitar (grabado en las 6 voces)
function exInfoText(id, withName = true) {
  const e = ex(id), T = tecOf(id), d = (e.d || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*El esquema muestra hacia dónde va el pecho\./, '').trim();
  return [withName ? e.n + '.' : '', d, T ? t('Técnica') + ': ' + T.k.map(k => t(k)).join('. ') + '. ' + t('Evita:') + ' ' + t(T.e) + '.' : ''].filter(Boolean).join(' ');
}
// se pidió escuchar: suena aunque el entrenamiento esté en pitidos o en silencio
function sayInfo(id, withName = true) { if (typeof say !== 'function') return; const prev = S.sound; S.sound = 'voz'; say(exInfoText(id, withName)); S.sound = prev; }
// hoja con la animación, la descripción y la técnica (Biblioteca)
function openTec(id) {
  const e = ex(id);
  const pu = /^pull_ups/.test(id) && typeof openGrips === 'function';
  sheet(`<h3>${esc(e.n)}</h3><div class="tec-anim" id="tec-anim"></div><p class="sub">${esc(e.d || '')}</p>${tecHTML(id)}<button class="btn ghost small" id="tec-say" style="margin-top:12px">${t('Escuchar instrucciones')}</button>${pu ? `<button class="btn ghost small" id="tec-grips" style="margin-top:12px">${t('Tipos de agarre')}</button>` : ''}`, () => {
    try { const el = $('#tec-anim'); if (el && typeof Anim !== 'undefined') Anim.mount(el, id); } catch (err) {}
    $('#tec-say').onclick = () => sayInfo(id);
    if (pu) $('#tec-grips').onclick = sheetFrom(() => openTec(id), () => openGrips());
  });
}
