/* M4-Art 图标生成：装备 42 + 技能 30 + 符文 12（统一 128×128 徽章） */
import { createRequire } from 'node:module';
import { svg, lin, rad, OL } from './art_lib.mjs';
const require = createRequire(import.meta.url);
require('../js/data.js');
const D = globalThis.GG.data;

export const EQUIP_STYLES = {
  t1: { main: '#d9b787', dark: '#946a3d', light: '#f8e5c2', gem: '#9fd8ff', trim: '#b98a55', motif: null, name: '1-15' },
  t2: { main: '#c8d6e6', dark: '#6e8299', light: '#f4f9ff', gem: '#ffd166', trim: '#a08860', motif: null, name: '16-30' },
  t3: { main: '#9fd8ff', dark: '#3f7db8', light: '#e6f6ff', gem: '#7ff0ff', trim: '#ffe08a', motif: 'rune', name: '31-45' },
  t4: { main: '#ffe08a', dark: '#b1791d', light: '#fff7d4', gem: '#ff8a4d', trim: '#ffd166', motif: 'star', name: '46+' },
  gugu: { main: '#ffd25a', dark: '#b1791d', light: '#fff2c0', gem: '#ff6a4d', trim: '#ff6a5c', motif: 'gugu', name: '菇菇' },
  fire: { main: '#ff9a4d', dark: '#b53a1d', light: '#ffe1b8', gem: '#ffe08a', trim: '#ff5a2e', motif: 'fire', name: '烈焰' },
  thorn: { main: '#7ccf8f', dark: '#2f7a4d', light: '#e2f7cf', gem: '#d6ff8a', trim: '#4a9a5c', motif: 'thorn', name: '荆棘' }
};
const SLOTS = ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring'];

function sparkle(x, y, s, color) {
  return `<path d="M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z" fill="${color}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`;
}
function motifSmall(kind, x, y, sc, c) {
  if (kind === 'gugu') {
    return `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M-13 2 C-13 -14, 13 -14, 13 2 C6 8, -6 8, -13 2 Z" fill="${c.gem}" stroke="${OL}" stroke-width="3"/><circle cx="-4" cy="-3" r="2.6" fill="#fff5e0"/><circle cx="5" cy="-4" r="2.2" fill="#fff5e0"/></g>`;
  }
  if (kind === 'fire') {
    return `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M0 10 C-12 2, -8 -10, 0 -16 C4 -8, 12 -4, 8 6 C6 10, 3 11, 0 10 Z" fill="${c.gem}" stroke="${OL}" stroke-width="3"/><path d="M0 6 C-4 2, -2 -4, 0 -7 C3 -2, 5 2, 0 6 Z" fill="#fff3c4"/></g>`;
  }
  if (kind === 'thorn') {
    return `<g transform="translate(${x} ${y}) scale(${sc})"><path d="M-14 6 C-6 -8, 8 -10, 14 -4 C6 -2, 0 4, -4 12 Z" fill="${c.gem}" stroke="${OL}" stroke-width="3"/><path d="M-10 6 L8 -3" stroke="${OL}" stroke-width="2.4" stroke-linecap="round"/></g>`;
  }
  if (kind === 'rune') {
    return `<path d="M${x - 8} ${y - 10} L${x + 6} ${y - 10} L${x + 10} ${y} L${x + 4} ${y + 10} L${x - 8} ${y + 10} Z" fill="${c.gem}" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${x - 2} ${y - 5} L${x + 3} ${y} L${x - 2} ${y + 5}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  if (kind === 'star') return sparkle(x, y, 12, c.gem);
  return '';
}

function equipSvg(styleKey, slot) {
  const c = EQUIP_STYLES[styleKey];
  const defs = lin('mg', [[0, c.light], [0.45, c.main], [1, c.dark]]) + lin('dg', [[0, c.light], [1, c.main]]);
  const w = 5.5, ol = `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round"`;
  const hi = (d) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`;
  let g = '';
  if (slot === 'weapon') {
    /* 斜向长剑 / 法杖风 */
    g += `<g transform="rotate(38 64 64)">` +
      `<path d="M64 8 L77 30 L76 82 L64 98 L52 82 L51 30 Z" fill="url(#mg)" ${ol}/>` +
      `<path d="M64 14 L71 32 L70 78 L64 90" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".6"/>` +
      `<path d="M64 68 L62 96" stroke="${c.dark}" stroke-width="4" opacity=".55"/>` +
      `<rect x="38" y="92" width="52" height="14" rx="7" fill="${c.trim}" ${ol}/>` +
      `<rect x="58" y="104" width="12" height="18" rx="5" fill="${c.dark}" ${ol}/>` +
      `<circle cx="64" cy="122" r="8" fill="${c.gem}" ${ol}/>` +
      `</g>` +
      motifSmall(c.motif, 88, 88, 0.8, c) +
      (c.motif === 'rune' ? `<circle cx="64" cy="58" r="8" fill="none" stroke="${c.gem}" stroke-width="4"/><circle cx="64" cy="58" r="3" fill="${c.gem}"/>` : '');
  } else if (slot === 'helmet') {
    if (c.motif === 'gugu') {
      g += `<path d="M22 74 C22 30, 42 14, 64 14 C86 14, 106 30, 106 74 C92 88, 36 88, 22 74 Z" fill="${c.main}" ${ol}/>` +
        `<path d="M36 72 C38 44, 48 30, 64 28" fill="none" stroke="#fff" stroke-width="5" opacity=".6" stroke-linecap="round"/>` +
        `<ellipse cx="64" cy="82" rx="34" ry="9" fill="${c.light}" ${ol}/>` +
        `<circle cx="46" cy="48" r="7" fill="#fff4d6" stroke="${OL}" stroke-width="3"/><circle cx="78" cy="38" r="8" fill="#fff4d6" stroke="${OL}" stroke-width="3"/><circle cx="86" cy="62" r="5" fill="#fff4d6" stroke="${OL}" stroke-width="3"/>` +
        `<rect x="26" y="80" width="76" height="18" rx="9" fill="${c.trim}" ${ol}/><circle cx="64" cy="89" r="6" fill="${c.gem}" stroke="${OL}" stroke-width="3"/>`;
    } else if (c.motif === 'fire') {
      g += `<path d="M26 76 C24 38, 44 18, 64 18 C84 18, 104 38, 102 76 Z" fill="url(#dg)" ${ol}/>` +
        `<path d="M28 66 C16 48, 12 34, 20 22 C30 32, 38 46, 40 62 Z" fill="${c.trim}" ${ol}/>` +
        `<path d="M100 66 C112 48, 116 34, 108 22 C98 32, 90 46, 88 62 Z" fill="${c.trim}" ${ol}/>` +
        `<path d="M64 12 C56 24, 58 34, 64 42 C70 34, 72 24, 64 12 Z" fill="${c.gem}" ${ol}/>` +
        `<rect x="24" y="72" width="80" height="18" rx="8" fill="${c.dark}" ${ol}/>` +
        `<path d="M42 80 L54 80 M74 80 L86 80" stroke="${c.gem}" stroke-width="6" stroke-linecap="round"/>`;
    } else if (c.motif === 'thorn') {
      g += `<path d="M24 80 C20 36, 42 14, 64 14 C86 14, 108 36, 104 80 C86 92, 42 92, 24 80 Z" fill="url(#dg)" ${ol}/>` +
        `<path d="M28 46 C14 34, 12 22, 22 14 C34 24, 40 34, 42 44 Z" fill="${c.gem}" ${ol}/>` +
        `<path d="M100 46 C114 34, 116 22, 106 14 C94 24, 88 34, 86 44 Z" fill="${c.gem}" ${ol}/>` +
        `<path d="M34 66 Q64 82 94 66" fill="none" stroke="${c.trim}" stroke-width="7" stroke-linecap="round"/>` +
        `<path d="M64 26 C56 38, 58 48, 64 56 C70 48, 72 38, 64 26 Z" fill="${c.light}" ${ol}/>`;
    } else {
      g += `<path d="M24 82 C22 40, 42 16, 64 16 C86 16, 106 40, 104 82 C88 94, 40 94, 24 82 Z" fill="url(#mg)" ${ol}/>` +
        `<path d="M34 60 C36 38, 48 28, 64 26" fill="none" stroke="#fff" stroke-width="5" opacity=".6" stroke-linecap="round"/>` +
        `<rect x="22" y="70" width="84" height="20" rx="9" fill="${c.trim}" ${ol}/>` +
        `<path d="M40 80 L52 80 M76 80 L88 80" stroke="${OL}" stroke-width="7" stroke-linecap="round"/>` +
        `<path d="M64 16 L58 2 L64 8 L70 2 Z" fill="${c.gem}" ${ol}/>` +
        (styleKey === 't4' ? `<path d="M42 40 L48 28 L54 42 L48 54 Z M86 40 L80 28 L74 42 L80 54 Z" fill="${c.gem}" ${ol}/>` : '');
    }
  } else if (slot === 'armor') {
    g += `<path d="M26 40 L44 22 L52 32 Q64 42 76 32 L84 22 L102 40 L92 54 L96 104 Q64 118 32 104 L36 54 Z" fill="url(#mg)" ${ol}/>` +
      `<path d="M44 30 Q64 48 84 30" fill="none" stroke="${c.trim}" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M64 46 L64 106" stroke="${c.dark}" stroke-width="4" opacity=".4"/>` +
      `<path d="M36 74 Q64 84 92 74" fill="none" stroke="${c.trim}" stroke-width="8" stroke-linecap="round"/>` +
      `<circle cx="64" cy="74" r="9" fill="${c.gem}" ${ol}/>` +
      (c.motif === 'gugu' ? `<path d="M50 44 C50 34, 78 34, 78 44 C72 50, 56 50, 50 44 Z" fill="${c.trim}" ${ol}/><circle cx="58" cy="41" r="2.6" fill="#fff4d6"/><circle cx="68" cy="40" r="2.4" fill="#fff4d6"/>` : '') +
      (c.motif === 'fire' ? `<path d="M40 92 C44 82, 52 86 52 78 C58 86, 56 96 48 102 Z M76 96 C80 86, 88 90 88 82 C94 90, 90 100 82 104 Z" fill="${c.gem}" stroke="${OL}" stroke-width="3"/>` : '') +
      (c.motif === 'thorn' ? `<path d="M32 58 C18 66, 14 78, 22 88 C32 82, 36 72, 36 62 Z M96 58 C110 66, 114 78, 106 88 C96 82, 92 72, 92 62 Z" fill="${c.gem}" ${ol}/>` : '');
  } else if (slot === 'boots') {
    g += `<path d="M26 26 L52 24 L54 70 L44 96 C30 100, 18 98, 14 90 C12 80, 18 72, 26 68 Z" fill="url(#mg)" ${ol}/>` +
      `<path d="M70 26 L96 24 L98 70 L88 96 C74 100, 62 98, 58 90 C56 80, 62 72, 70 68 Z" fill="url(#mg)" ${ol}/>` +
      `<path d="M26 26 L52 24 L52 42 L28 44 Z M70 26 L96 24 L94 42 L72 44 Z" fill="${c.trim}" ${ol}/>` +
      `<path d="M18 90 Q32 96 46 90 M62 90 Q76 96 90 90" fill="none" stroke="${c.dark}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M28 60 L42 60 M72 60 L86 60" stroke="${c.light}" stroke-width="4" stroke-linecap="round" opacity=".7"/>` +
      (c.motif === 'fire' ? `<path d="M54 6 C48 16, 50 24, 54 30 C60 24, 62 14, 54 6 Z" fill="${c.gem}" stroke="${OL}" stroke-width="3"/>` : '') +
      (c.motif === 'gugu' ? `<circle cx="40" cy="34" r="9" fill="${c.gem}" stroke="${OL}" stroke-width="3"/><circle cx="84" cy="34" r="9" fill="${c.gem}" stroke="${OL}" stroke-width="3"/>` : '');
  } else if (slot === 'necklace') {
    g += `<path d="M22 22 C26 50, 44 64, 64 72 C84 64, 102 50, 106 22" fill="none" stroke="${c.trim}" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M22 22 C26 50, 44 64, 64 72" fill="none" stroke="${c.light}" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/>` +
      `<circle cx="34" cy="44" r="5" fill="${c.gem}" stroke="${OL}" stroke-width="3"/><circle cx="94" cy="44" r="5" fill="${c.gem}" stroke="${OL}" stroke-width="3"/>`;
    if (c.motif === 'gugu') g += `<path d="M42 74 C42 54, 86 54, 86 74 C74 84, 54 84, 42 74 Z" fill="${c.gem}" ${ol}/><circle cx="56" cy="68" r="4" fill="#fff4d6"/><circle cx="72" cy="66" r="4.5" fill="#fff4d6"/>`;
    else if (c.motif === 'fire') g += `<path d="M64 52 C50 66, 52 82, 64 94 C76 82, 78 66, 64 52 Z" fill="${c.gem}" ${ol}/><path d="M64 68 C58 76, 60 84, 64 88 C68 84, 70 76, 64 68 Z" fill="#fff3c4"/>`;
    else if (c.motif === 'thorn') g += `<path d="M64 56 C84 60, 92 78, 84 98 C72 96, 62 86, 60 72 Z" fill="${c.gem}" ${ol}/><path d="M64 64 L80 88" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>`;
    else g += `<path d="M64 56 L84 76 L64 102 L44 76 Z" fill="url(#dg)" ${ol}/><path d="M64 68 L74 78 L64 90 L54 78 Z" fill="${c.gem}" stroke="${OL}" stroke-width="2.6"/>`;
  } else {
    /* ring */
    g += `<circle cx="64" cy="76" r="28" fill="none" stroke="${c.dark}" stroke-width="14"/>` +
      `<circle cx="64" cy="76" r="28" fill="none" stroke="${c.main}" stroke-width="8"/>` +
      `<path d="M44 58 A28 28 0 0 1 62 48" fill="none" stroke="${c.light}" stroke-width="4" stroke-linecap="round"/>`;
    if (c.motif === 'gugu') g += `<path d="M42 50 C42 30, 86 30, 86 50 C74 58, 54 58, 42 50 Z" fill="${c.gem}" ${ol}/><circle cx="56" cy="44" r="4" fill="#fff4d6"/><circle cx="72" cy="43" r="4" fill="#fff4d6"/>`;
    else if (c.motif === 'fire') g += `<path d="M64 24 C48 40, 52 54, 64 62 C76 54, 80 40, 64 24 Z" fill="${c.gem}" ${ol}/><path d="M64 40 C58 46, 60 54, 64 58 C68 54, 70 46, 64 40 Z" fill="#fff3c4"/>`;
    else if (c.motif === 'thorn') g += `<path d="M64 24 C84 32, 88 46, 78 60 C68 56, 60 48, 58 38 Z" fill="${c.gem}" ${ol}/><path d="M64 32 L74 52" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>`;
    else g += `<path d="M64 24 L82 44 L64 64 L46 44 Z" fill="url(#dg)" ${ol}/><path d="M64 34 L72 44 L64 54 L56 44 Z" fill="${c.gem}" stroke="${OL}" stroke-width="2.4"/>`;
  }
  if (styleKey === 't4') g += sparkle(104, 24, 9, '#ffe08a') + sparkle(22, 96, 6, '#ffffff');
  if (styleKey === 't3') g += sparkle(102, 28, 7, '#bff0ff');
  return svg(128, 128, g, defs);
}

export function equipIcons() {
  const out = [];
  for (const style of Object.keys(EQUIP_STYLES)) for (const slot of SLOTS) {
    out.push({ key: `equip_${style}_${slot}`, svg: equipSvg(style, slot) });
  }
  return out;
}

/* ---------------- 技能图标 ---------------- */
const SKILL_GLYPH = {
  smash: 'slash', whirl: 'whirl', warcry: 'shout', bloodwhirl: 'whirl', bloodrage: 'rage', holyshock: 'ring', holyshield: 'shield',
  meteor: 'meteor', iceshield: 'shield', firestorm: 'flame', pyroblast: 'bolt', void: 'void', arcane: 'spark',
  arrowrain: 'arrows', windstep: 'wind', explode: 'burst', armorpierce: 'arrow', pierce: 'arrow', huntmark: 'target',
  shieldbash: 'shield', earthsplit: 'slash', holysmite: 'hammer', fireball: 'fireball', lavaburst: 'flame', arcanemissiles: 'spark',
  poisonarrow: 'poison', snipe: 'target', dragonbane: 'arrow', firstaid: 'heal', fighting: 'buff'
};
const GLYPHS = {
  slash: `<path d="M34 92 L88 36" stroke="#fff8e8" stroke-width="13" stroke-linecap="round"/><path d="M88 36 L100 24" stroke="#ffe08a" stroke-width="7" stroke-linecap="round"/><path d="M30 78 L52 100" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/><path d="M64 44 C76 42, 88 46, 96 54" fill="none" stroke="#ffe9a0" stroke-width="5" stroke-linecap="round"/>`,
  whirl: `<path d="M30 64 C34 38, 66 26, 92 40" fill="none" stroke="#fff8e8" stroke-width="12" stroke-linecap="round"/><path d="M98 64 C94 90, 62 102, 36 88" fill="none" stroke="#fff8e8" stroke-width="12" stroke-linecap="round"/><path d="M88 26 L100 44 L80 46" fill="none" stroke="#ffe08a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="64" r="9" fill="#fff8e8"/>`,
  shout: `<path d="M30 48 L58 48 L76 32 L76 96 L58 80 L30 80 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M86 42 C96 50, 100 58, 100 64 C100 70, 96 78, 86 86" fill="none" stroke="#ffe08a" stroke-width="9" stroke-linecap="round"/><path d="M50 52 L60 68" stroke="${OL}" stroke-width="4" opacity=".4"/>`,
  rage: `<path d="M28 80 C34 54, 54 44, 64 22 C74 44, 94 54, 100 80 C88 92, 40 92, 28 80 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M46 72 Q54 62 62 72 M66 72 Q74 62 82 72" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M54 80 L74 80" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`,
  ring: `<circle cx="64" cy="64" r="32" fill="none" stroke="#fff8e8" stroke-width="11"/><circle cx="64" cy="64" r="18" fill="none" stroke="#ffe08a" stroke-width="6"/><path d="M64 18 L70 30 L64 34 L58 30 Z" fill="#fff8e8"/><path d="M110 64 L98 70 L94 64 L98 58 Z" fill="#fff8e8"/>`,
  shield: `<path d="M64 20 L100 32 L98 66 C96 88, 80 102, 64 110 C48 102, 32 88, 30 66 L28 32 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 36 L86 44 L84 66 C82 80, 74 88, 64 94" fill="none" stroke="#9fe0ff" stroke-width="7" stroke-linecap="round"/><path d="M64 48 L76 64 L64 80 L52 64 Z" fill="#ffe08a" stroke="${OL}" stroke-width="3"/>`,
  meteor: `<path d="M86 20 C102 30, 110 46, 108 62 L88 54 Z" fill="#ffe08a"/><path d="M24 44 L66 36 L86 46 L82 86 L40 98 L26 78 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M46 56 L66 52 L72 68 L56 78 L44 70 Z" fill="#ffd166"/><path d="M18 26 L38 34 M28 18 L44 30 M10 42 L28 42" stroke="#fff3c4" stroke-width="6" stroke-linecap="round"/>`,
  flame: `<path d="M64 98 C40 92, 28 72, 34 50 C42 58, 48 48, 46 32 C64 42, 74 22, 76 14 C86 34, 104 52, 100 72 C98 86, 84 100, 64 98 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 86 C52 82, 48 70, 52 60 C58 66, 62 58, 62 50 C72 58, 82 68, 78 80 C76 84, 70 88, 64 86 Z" fill="#ffe08a"/>`,
  bolt: `<path d="M74 14 L34 66 L60 66 L50 114 L96 56 L68 56 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M70 32 L52 58" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/>`,
  void: `<circle cx="64" cy="64" r="36" fill="none" stroke="#fff8e8" stroke-width="10"/><circle cx="64" cy="64" r="18" fill="#2a1650" stroke="${OL}" stroke-width="4"/><path d="M40 42 C52 26, 78 24, 92 38" fill="none" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/><circle cx="92" cy="88" r="5" fill="#fff8e8"/><circle cx="34" cy="84" r="4" fill="#ffe08a"/>`,
  spark: `<path d="M64 16 L74 48 L104 38 L84 62 L108 82 L76 78 L64 112 L54 78 L22 84 L44 62 L24 38 L54 48 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="64" r="10" fill="#ffe08a"/>`,
  arrows: `<path d="M34 24 L40 78 M64 18 L70 84 M94 24 L100 78" stroke="#fff8e8" stroke-width="8" stroke-linecap="round"/><path d="M34 88 L40 70 L48 86 Z M64 94 L70 76 L78 92 Z M94 88 L100 70 L108 86 Z" fill="#ffe08a" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/><path d="M28 40 L40 32 M58 34 L70 26 M88 40 L100 32" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>`,
  wind: `<path d="M22 46 C46 32, 72 38, 90 32 C100 28, 104 34, 98 40 C88 48, 66 46, 42 56" fill="none" stroke="#fff8e8" stroke-width="10" stroke-linecap="round"/><path d="M30 76 C54 66, 78 72, 102 64" fill="none" stroke="#fff8e8" stroke-width="9" stroke-linecap="round"/><path d="M48 92 C64 88, 78 92, 92 86" fill="none" stroke="#ffe08a" stroke-width="7" stroke-linecap="round"/>`,
  burst: `<path d="M64 12 L74 48 L108 34 L84 60 L112 76 L78 72 L82 110 L64 80 L46 110 L50 72 L16 76 L44 60 L20 34 L54 48 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="62" r="12" fill="#ffe08a"/>`,
  arrow: `<path d="M24 104 L96 32" stroke="#fff8e8" stroke-width="11" stroke-linecap="round"/><path d="M96 32 L108 20 L110 54 L98 44 Z" fill="#ffe08a" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M24 104 L42 100 L36 90 Z M24 104 L28 86 L38 92 Z" fill="#ffe08a" stroke="${OL}" stroke-width="3"/>`,
  target: `<circle cx="64" cy="64" r="38" fill="#fff8e8" stroke="${OL}" stroke-width="4"/><circle cx="64" cy="64" r="24" fill="none" stroke="${OL}" stroke-width="4"/><circle cx="64" cy="64" r="10" fill="#ffe08a" stroke="${OL}" stroke-width="3"/><path d="M64 8 L64 36 M64 92 L64 120 M8 64 L36 64 M92 64 L120 64" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/><circle cx="64" cy="64" r="5" fill="${OL}"/>`,
  hammer: `<path d="M30 98 L74 54" stroke="#fff8e8" stroke-width="10" stroke-linecap="round"/><path d="M54 32 L96 24 L104 62 L66 76 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M62 56 L88 48" stroke="${OL}" stroke-width="4" opacity=".4" stroke-linecap="round"/><path d="M30 98 L20 108" stroke="#ffe08a" stroke-width="8" stroke-linecap="round"/>`,
  fireball: `<path d="M32 96 C26 70, 44 40, 78 28 C98 26, 112 42, 106 62 C98 88, 66 102, 32 96 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M48 86 C42 68, 56 46, 80 38" fill="none" stroke="#ffe08a" stroke-width="8" stroke-linecap="round"/><path d="M26 38 L42 48 M38 24 L50 40 M18 58 L34 60" stroke="#fff3c4" stroke-width="5" stroke-linecap="round"/>`,
  poison: `<circle cx="64" cy="66" r="34" fill="#fff8e8" stroke="${OL}" stroke-width="4"/><path d="M64 22 C72 36, 74 46, 74 54" fill="none" stroke="#fff8e8" stroke-width="8" stroke-linecap="round"/><circle cx="52" cy="62" r="8" fill="#c8ffb0"/><circle cx="76" cy="72" r="6" fill="#c8ffb0"/><circle cx="58" cy="82" r="4" fill="#c8ffb0"/><path d="M50 60 Q58 68 66 62" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`,
  heal: `<path d="M64 96 C30 74, 26 48, 42 38 C52 32, 60 38, 64 46 C68 38, 76 32, 86 38 C102 48, 98 74, 64 96 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 54 L64 82 M50 68 L78 68" stroke="#5fd08a" stroke-width="9" stroke-linecap="round"/>`,
  buff: `<path d="M64 26 L76 54 L106 56 L82 72 L90 102 L64 84 L38 102 L46 72 L22 56 L52 54 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 44 L70 58 L84 60 L74 70 L78 84 L64 76 L50 84 L54 70 L44 60 L58 58 Z" fill="#ffe08a"/>`
};
export function skillIcons() {
  const out = [];
  for (const key of Object.keys(D.SKILLS)) {
    const sk = D.SKILLS[key];
    const col = sk.color || '#ffb347';
    const glyph = GLYPHS[SKILL_GLYPH[key] || 'spark'] || GLYPHS.spark;
    const defs = lin('bg', [[0, '#5a4030'], [0.6, '#3a2a22'], [1, '#241814']]) + rad('glow', [[0, col, 0.5], [1, col, 0]]);
    const g = `<rect x="6" y="6" width="116" height="116" rx="30" fill="url(#bg)" stroke="${OL}" stroke-width="7"/>` +
      `<circle cx="64" cy="60" r="52" fill="url(#glow)"/>` +
      `<rect x="14" y="14" width="100" height="100" rx="24" fill="none" stroke="${col}" stroke-width="3" opacity=".8"/>` +
      `<g>${glyph}</g>` +
      `<path d="M26 20 C38 14, 52 13, 66 14" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".25"/>`;
    out.push({ key: `skill_${key}`, svg: svg(128, 128, g, defs) });
  }
  return out;
}

/* ---------------- 符文图标 ---------------- */
const RUNE_GLYPH = {
  keen: `<path d="M38 96 L88 36 L100 26 L98 48 L50 104 L38 112 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M42 78 L62 96" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>`,
  tough: `<path d="M64 20 L98 32 L96 66 C94 88, 80 102, 64 110 C48 102, 34 88, 32 66 L30 32 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M50 62 L64 46 L78 62 M64 48 L64 84" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  greed: `<circle cx="64" cy="64" r="38" fill="#fff8e8" stroke="${OL}" stroke-width="5"/><circle cx="64" cy="64" r="27" fill="none" stroke="${OL}" stroke-width="3" opacity=".5"/><path d="M64 50 L64 78 M56 58 L64 48 L72 58 M56 70 L64 80 L72 70" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  lethal: `<circle cx="64" cy="64" r="36" fill="none" stroke="#fff8e8" stroke-width="10"/><circle cx="64" cy="64" r="18" fill="none" stroke="#fff8e8" stroke-width="5"/><circle cx="64" cy="64" r="7" fill="#fff8e8"/><path d="M64 16 L64 40 M64 88 L64 112 M16 64 L40 64 M88 64 L112 64" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/>`,
  focus: `<path d="M40 24 L88 24 L88 40 L74 64 L88 88 L88 104 L40 104 L40 88 L54 64 L40 40 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M46 40 L82 40 M46 88 L82 88" stroke="${OL}" stroke-width="4" opacity=".5"/><path d="M64 52 L68 64 L64 76 L60 64 Z" fill="#ffe08a" stroke="${OL}" stroke-width="3"/>`,
  amplify: `<path d="M64 16 L74 52 L108 64 L74 76 L64 112 L54 76 L20 64 L54 52 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><circle cx="64" cy="64" r="10" fill="#ffe08a" stroke="${OL}" stroke-width="3"/>`,
  bulwark: `<path d="M22 104 L22 58 L36 58 L36 44 L50 44 L50 58 L58 58 L58 30 L70 30 L70 58 L78 58 L78 44 L92 44 L92 58 L106 58 L106 104 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M52 88 L52 74 Q64 66 76 74 L76 88 Z" fill="#ffe08a" stroke="${OL}" stroke-width="3"/>`,
  regen: `<path d="M64 104 C34 84, 28 54, 44 34 C58 46, 64 62, 64 74 C72 58, 82 46, 96 40 C102 66, 88 92, 64 104 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 96 L64 58" stroke="${OL}" stroke-width="4" stroke-linecap="round"/><path d="M64 76 Q50 70 44 58 M64 68 Q78 62 86 52" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`,
  thorns: `<path d="M28 100 C28 62, 48 38, 64 24 C80 38, 100 62, 100 100 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M40 96 L48 70 L58 84 L64 56 L72 82 L82 66 L90 96" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M64 24 L58 12 M64 24 L70 12" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`,
  execute: `<path d="M36 100 L84 44 L98 30 L96 54 L50 108 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M34 40 L72 66 L64 78 L28 52 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M88 24 L100 36 M78 18 L92 30" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/>`,
  wick: `<path d="M64 108 C42 94, 34 72, 42 54 C50 62, 54 52, 54 36 C68 46, 78 28, 80 16 C92 38, 102 62, 94 82 C88 96, 78 106, 64 108 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M64 94 C52 86, 50 74, 56 64 C62 70, 66 62, 68 54 C78 68, 82 82, 72 92 Z" fill="#ffe08a"/><path d="M58 108 L70 108" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>`,
  hunter: `<path d="M28 100 C30 52, 52 26, 86 26 C82 34, 78 44, 78 60" fill="none" stroke="#fff8e8" stroke-width="10" stroke-linecap="round"/><path d="M28 100 L88 100" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/><path d="M78 60 L96 84 L78 88 Z" fill="#fff8e8" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M40 92 L62 44" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`
};
const RUNE_COLORS = {
  keen: '#ff8a5c', tough: '#6fc3ff', greed: '#ffd166', lethal: '#ff6a6a', focus: '#8fd3ff', amplify: '#c39bff',
  bulwark: '#9ad0ff', regen: '#6fd08a', thorns: '#4fae7a', execute: '#ff9a4d', wick: '#ffcf5a', hunter: '#ff8fb0'
};
export function runeIcons() {
  const out = [];
  for (const r of D.RUNES) {
    const col = RUNE_COLORS[r.key] || '#ffd166';
    const defs = lin('bg', [[0, '#fffaf0'], [0.65, '#f4e8d4'], [1, '#d9c8ae']]) + rad('glow', [[0, col, 0.45], [1, col, 0]]);
    const g = `<rect x="6" y="6" width="116" height="116" rx="30" fill="url(#bg)" stroke="${OL}" stroke-width="7"/>` +
      `<circle cx="64" cy="60" r="50" fill="url(#glow)"/>` +
      `<rect x="14" y="14" width="100" height="100" rx="24" fill="none" stroke="${col}" stroke-width="3" opacity=".9"/>` +
      `<circle cx="64" cy="64" r="40" fill="${col}" opacity=".16"/>` +
      `<g>${RUNE_GLYPH[r.key] || RUNE_GLYPH.keen}</g>`;
    out.push({ key: `rune_${r.key}`, svg: svg(128, 128, g, defs) });
  }
  return out;
}
