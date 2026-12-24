/* INHIIT — artwork for the optional male avatar. Original SVG shapes.
 * Coordinates are in the common rig's local space (hip [0,355], shoulder [-6,204]).
 * Only silhouettes change; foot, wrist, knee and elbow anchors are shared.
 */
const INHIIT_MALE = Object.freeze({
  frontTorso: `<path id="male-front-neck" class="skin" d="M-17 143L17 143L17 162Q18 174 28 176L39 181Q0 204-39 181L-28 176Q-18 174-17 162Z"/>
<path id="male-front-torso" fill="#357c87" d="M-29 175Q-44 177-57 181C-69 185-72 195-69 209Q-66 220-54 231Q-50 250-46 276L-42 320Q0 327 42 320L46 276Q50 250 54 231Q66 220 69 209C72 195 69 185 57 181Q44 177 29 175L19 179Q0 194-19 179Z"/>
<path fill="#29616c" d="M-57 190Q-47 208-53 231L-45 276L-42 320Q-46 321-48 317L-52 274Q-63 233-69 209Q-69 198-57 190Z M57 190Q47 208 53 231L45 276L42 320Q46 321 48 317L52 274Q63 233 69 209Q69 198 57 190Z"/>
<path d="M-38 230Q-20 238 0 232Q20 238 38 230M-41 316Q0 324 41 316" fill="none" stroke="#27616c" stroke-width="1.8" stroke-linecap="round"/>
<path d="M-22 177Q0 193 22 177" fill="none" stroke="#69a4aa" stroke-width="2.4" stroke-linecap="round"/>`,
  frontHead: `<path d="M-16 150Q0 164 16 150L15 155Q0 169-15 155Z" fill="#d98655" opacity=".34"/>
<g id="male-front-head"><path class="hair" d="M-36 107Q-38 82-23 69Q-9 57 13 63Q37 64 40 88L37 118L25 129L-25 129L-37 118Z"/>
<path class="skin" d="M-30 99Q-29 80-4 78Q20 77 32 96L32 122Q30 141 15 153Q0 162-15 153Q-30 141-32 122Z"/>
<path class="skin" d="M-30 113Q-39 108-38 121Q-37 130-31 129M31 113Q39 108 38 121Q37 130 31 129"/>
<path class="hair" d="M-36 107L-32 119L-29 103Q-23 98-22 89Q-3 96 12 86Q23 83 29 91L32 117L37 106Q40 90 34 77Q20 59 0 64Q-23 61-32 74Q-40 86-36 107Z"/>
<path class="hair-light" d="M-28 79Q-16 65 5 67Q22 66 28 76Q7 72-5 79Q-18 84-28 79Z"/></g>`,
  sideHead: `<path d="M-8 149Q5 156 18 157L17 161Q1 159-8 153Z" fill="#d98655" opacity=".36"/>
<g id="male-side-head"><path class="hair" d="M-40 106Q-43 82-27 69Q-9 54 14 63Q36 68 40 86Q42 99 36 114L18 138L-20 145Q-40 137-40 106Z"/>
<path class="skin" d="M-13 94Q0 76 21 82Q37 86 38 103L38 119L47 132Q48 135 42 137L39 145Q38 154 30 160L17 157L-4 148Q-17 139-18 123Z"/>
<path class="hair" d="M-40 105Q-44 83-26 69Q-8 57 14 64Q37 68 40 87L34 100Q22 96 17 88Q5 98-10 103L-15 121L-20 139Q-33 136-38 125Z"/>
<path class="hair-light" d="M-31 82Q-15 64 7 68Q23 68 32 80Q15 76-2 80Q-18 85-31 82Z"/>
<path class="skin" d="M-10 113Q-20 107-20 118Q-20 132-12 130Q-5 126-10 113Z"/><path d="M-17 116Q-12 113-12 122" stroke="#d98655" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>`,
  topBack: `<path class="skin" d="M-17 147L17 147L17 165Q21 176 31 178L-31 178Q-21 176-17 165Z"/><path fill="#357c87" d="M-30 175Q-52 178-67 190Q-72 210-53 233L-43 321Q0 330 43 321L53 233Q72 210 67 190Q52 178 30 175Q0 191-30 175Z"/><path d="M0 192V312" stroke="#29616c" stroke-width="2" opacity=".55"/>`,
  topHair: `<path class="hair" d="M-33 145Q-44 124-39 96Q-35 69-11 65Q14 58 31 77Q44 96 38 125L29 149Q0 159-33 145Z"/><path class="hair-light" d="M-30 99Q-24 73-3 70Q18 68 31 85Q6 77-15 91Z"/>`,
  sideTorso(back,front){
    const xy=p=>p.join(' ');
    return `<path class="skin" d="M-16 148L18 149L16 175Q14 182 27 190L-29 190Q-17 175-16 148Z"/>
<path id="male-side-torso" fill="#357c87" d="M-19 181C-32 193-36 210-31 232C-27 254-24 276-23 295Q-25 320 ${xy(back)}L${xy(front)}Q34 325 36 297L37 269Q39 246 45 231Q45 218 35 205Q23 187 16 182Q0 190-19 181Z"/>
<path d="M22 202Q41 217 39 230Q25 241 11 237M-21 330Q7 338 32 339" stroke="#29616c" fill="none" stroke-width="2" stroke-linecap="round"/>`;
  }
});
