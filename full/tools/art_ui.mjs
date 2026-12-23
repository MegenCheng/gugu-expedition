/* M4-Art 第二批：品质框 / 空槽剪影 / 导航图标 / 副本横幅 / 9-slice 纸艺面板 */
import { svg, lin, rad, OL } from './art_lib.mjs';

function spark(x, y, s, c) {
  return `<path d="M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28} Z" fill="${c}"/>`;
}

/* 6 档品质框（128×128，透明中心叠在装备图标外） */
export const FRAME_COLORS = [
  { key: 'rar0', name: '普通', main: '#9aa7b4', hi: '#e6edf4', dark: '#66727f', gem: '#cfd8e2' },
  { key: 'rar1', name: '精良', main: '#3fa85e', hi: '#a9f0b8', dark: '#256b3a', gem: '#7be08c' },
  { key: 'rar2', name: '稀有', main: '#2f86e0', hi: '#a9dcff', dark: '#1c5599', gem: '#7fd0ff' },
  { key: 'rar3', name: '史诗', main: '#8a4fe0', hi: '#d9b6ff', dark: '#5b2ca1', gem: '#e2a8ff' },
  { key: 'rar4', name: '传说', main: '#e88a1a', hi: '#ffdc8a', dark: '#a2570a', gem: '#ffd166' },
  { key: 'rar5', name: '神话', main: '#ff5a4e', hi: '#ffd166', dark: '#a8221c', gem: '#ffe08a' }
];
export function frameIcons() {
  return FRAME_COLORS.map((c, idx) => {
    const defs = lin('fr', [[0, c.hi], [0.45, c.main], [1, c.dark]]);
    let g = `<rect x="9" y="9" width="110" height="110" rx="29" fill="none" stroke="${c.dark}" stroke-width="12" opacity=".55"/>` +
      `<rect x="9" y="9" width="110" height="110" rx="29" fill="none" stroke="url(#fr)" stroke-width="7.5"/>` +
      `<rect x="17" y="17" width="94" height="94" rx="22" fill="none" stroke="${c.hi}" stroke-width="2" opacity=".65"/>`;
    /* 四角饰 */
    const corner = (cx, cy, sx, sy) => `<path d="M${cx} ${cy + sy * 12} L${cx} ${cy + sy * 3} Q${cx} ${cy} ${cx + sx * 3} ${cy} L${cx + sx * 12} ${cy}" fill="none" stroke="${c.hi}" stroke-width="4.5" stroke-linecap="round"/>` +
      `<circle cx="${cx + sx * 7}" cy="${cy + sy * 7}" r="2.6" fill="${c.gem}" stroke="${c.dark}" stroke-width="1.2"/>`;
    g += corner(12, 12, 1, 1) + corner(116, 12, -1, 1) + corner(12, 116, 1, -1) + corner(116, 116, -1, -1);
    if (idx >= 2) {
      g += `<circle cx="64" cy="9" r="4.6" fill="${c.gem}" stroke="${c.dark}" stroke-width="1.8"/><circle cx="64" cy="119" r="4.6" fill="${c.gem}" stroke="${c.dark}" stroke-width="1.8"/>` +
        `<circle cx="9" cy="64" r="4.6" fill="${c.gem}" stroke="${c.dark}" stroke-width="1.8"/><circle cx="119" cy="64" r="4.6" fill="${c.gem}" stroke="${c.dark}" stroke-width="1.8"/>`;
    }
    if (idx >= 4) {
      g += `<path d="M38 8 C32 0, 20 0, 14 6 C24 8, 30 12, 34 18 Z" fill="${c.main}" stroke="${c.dark}" stroke-width="2.4" stroke-linejoin="round"/>` +
        `<path d="M90 8 C96 0, 108 0, 114 6 C104 8, 98 12, 94 18 Z" fill="${c.main}" stroke="${c.dark}" stroke-width="2.4" stroke-linejoin="round"/>` +
        spark(64, 6, 6, c.hi);
    }
    if (idx === 5) {
      g += `<path d="M46 122 L64 112 L82 122 L78 110 L86 104 L64 108 L42 104 L50 110 Z" fill="${c.hi}" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"/>`;
    }
    return { key: `frame_${idx}`, svg: svg(128, 128, g, defs) };
  });
}

/* 6 个空槽剪影（128×128） */
export function emptySlotIcons() {
  const shape = {
    weapon: `<path d="M38 92 L86 40 L96 30 L98 48 L52 100 L38 106 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-linejoin="round" stroke-dasharray="7 5"/><path d="M38 78 L56 96" stroke="#b7a594" stroke-width="7" stroke-linecap="round"/>`,
    helmet: `<path d="M26 82 C26 44, 46 24, 64 24 C82 24, 102 44, 102 82 C86 92, 42 92, 26 82 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-dasharray="7 5"/><path d="M36 80 Q64 90 92 80" fill="none" stroke="#b7a594" stroke-width="4"/>`,
    armor: `<path d="M30 44 L48 28 L54 36 Q64 44 74 36 L80 28 L98 44 L90 56 L94 102 Q64 114 34 102 L38 56 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-dasharray="7 5" stroke-linejoin="round"/>`,
    boots: `<path d="M32 30 L58 28 L60 74 L48 100 Q28 104 18 94 Q14 82 28 76 Z M70 30 L96 28 L98 74 L86 100 Q66 104 56 94 Q52 82 66 76 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-dasharray="7 5" stroke-linejoin="round"/>`,
    necklace: `<path d="M24 28 C28 58, 44 72, 64 80 C84 72, 100 58, 104 28" fill="none" stroke="#b7a594" stroke-width="6" stroke-dasharray="7 5" stroke-linecap="round"/><path d="M64 74 L84 94 L64 116 L44 94 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-dasharray="6 4" stroke-linejoin="round"/>`,
    ring: `<circle cx="64" cy="80" r="30" fill="none" stroke="#b7a594" stroke-width="9" stroke-dasharray="8 5"/><path d="M64 34 L80 52 L64 70 L48 52 Z" fill="#fff7ea" stroke="#b7a594" stroke-width="4" stroke-dasharray="6 4" stroke-linejoin="round"/>`
  };
  return Object.keys(shape).map(slot => {
    const bg = `<rect x="8" y="8" width="112" height="112" rx="26" fill="#fffaf1" opacity=".35" stroke="#c9b6a2" stroke-width="3" stroke-dasharray="8 7"/>`;
    return { key: `empty_${slot}`, svg: svg(128, 128, bg + `<g opacity=".78">${shape[slot]}</g>`) };
  });
}

/* 5 个手绘导航图标（96×96） */
export function navIcons() {
  const base = (c1, c2, glyph) => {
    const defs = lin('bg', [[0, c1], [1, c2]]);
    return svg(96, 96, `<rect x="6" y="6" width="84" height="84" rx="24" fill="url(#bg)" stroke="${OL}" stroke-width="5"/>` +
      `<rect x="12" y="12" width="72" height="72" rx="19" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".28"/>` +
      `<path d="M22 22 C32 15, 44 14, 56 14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>` + glyph, defs);
  };
  return [
    { key: 'nav_dungeon', svg: base('#ffc45e', '#e8861a',
      `<path d="M30 72 L30 40 C30 27, 40 18, 48 18 C56 18, 66 27, 66 40 L66 72 Z" fill="none" stroke="#fff8e8" stroke-width="7" stroke-linejoin="round"/><path d="M40 72 L40 44 C40 36, 44 32, 48 32 C52 32, 56 36, 56 44 L56 72" fill="none" stroke="#fff8e8" stroke-width="4" opacity=".8"/><path d="M24 72 L72 72" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/><path d="M48 10 L54 18 L48 24 L42 18 Z" fill="#fff3c4" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`) },
    { key: 'nav_mine', svg: base('#a9bfd6', '#627893',
      `<path d="M28 74 L64 38" stroke="#fff8e8" stroke-width="8" stroke-linecap="round"/><path d="M42 26 C56 22, 74 28, 84 44 C72 40, 62 38, 54 40 C50 32, 46 28, 42 26 Z" fill="#fff8e8" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 62 L44 74" stroke="${OL}" stroke-width="4" opacity=".35" stroke-linecap="round"/><path d="M30 42 L44 34 L54 44 L40 54 Z" fill="#9ff3ff" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/><path d="M36 42 L44 39" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`) },
    { key: 'nav_manor', svg: base('#8fe0a8', '#3f9e68',
      `<path d="M48 78 L48 46" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/><path d="M48 54 C48 38, 32 32, 22 38 C26 52, 36 58, 48 54 Z" fill="#fff8e8" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M48 48 C48 32, 64 26, 74 32 C70 46, 60 52, 48 48 Z" fill="#fff8e8" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M48 42 C50 28, 58 20, 68 18 C66 30, 58 38, 48 42 Z" fill="#fff3c4" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M24 78 Q48 86 72 78" fill="none" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/>`) },
    { key: 'nav_ach', svg: base('#c9a6ff', '#8455d8',
      `<path d="M32 24 L64 24 L64 44 C64 56, 56 64, 48 66 C40 64, 32 56, 32 44 Z" fill="#fff8e8" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/><path d="M32 30 C20 30, 18 42, 32 46 M64 30 C76 30, 78 42, 64 46" fill="none" stroke="#fff8e8" stroke-width="6" stroke-linecap="round"/><path d="M48 66 L48 78 M36 80 L60 80" stroke="#fff8e8" stroke-width="7" stroke-linecap="round"/><path d="M48 34 L52 42 L60 44 L54 50 L55 58 L48 54 L41 58 L42 50 L36 44 L44 42 Z" fill="${'#ffd166'}" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round"/>`) },
    { key: 'nav_bag', svg: base('#e5b982', '#a86a2e',
      `<path d="M34 36 C34 24, 44 18, 48 24 C52 18, 62 24, 62 36" fill="none" stroke="#fff8e8" stroke-width="6" stroke-linecap="round"/><rect x="26" y="36" width="44" height="40" rx="12" fill="#fff8e8" stroke="${OL}" stroke-width="3.5"/><path d="M26 52 L70 52" stroke="${OL}" stroke-width="3" opacity=".4"/><rect x="40" y="46" width="16" height="14" rx="5" fill="#ffd166" stroke="${OL}" stroke-width="3"/><circle cx="48" cy="52" r="2.4" fill="${OL}"/>`) }
  ];
}

/* 3 张弹窗横幅（720×240） */
export function bannerSvgs() {
  const out = [];
  {
    const defs = lin('sky', [[0, '#ffd9a0'], [0.55, '#ffe9c2'], [1, '#f6c47a']]) + lin('stone', [[0, '#b79aa8'], [0.5, '#8a6a82'], [1, '#5a4058']]) + rad('portal', [[0, '#fff6c8'], [0.5, '#ffd166', 0.85], [1, '#ff8a3d', 0]]);
    const g = `<rect width="720" height="240" fill="url(#sky)"/>` +
      `<circle cx="360" cy="126" r="150" fill="url(#portal)"/>` +
      `<path d="M78 240 L96 66 L156 66 L172 240 Z" fill="url(#stone)" stroke="${OL}" stroke-width="6"/><path d="M548 240 L566 66 L626 66 L642 240 Z" fill="url(#stone)" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M156 88 C220 28, 500 28, 564 88 L548 118 C492 72, 228 72, 172 118 Z" fill="url(#stone)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M258 240 L276 128 C300 84, 420 84, 444 128 L462 240 L420 240 L408 160 C392 140, 328 140, 312 160 L300 240 Z" fill="#2f2038" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M276 128 C300 84, 420 84, 444 128 L432 142 C408 110, 312 110, 288 142 Z" fill="#ffcf6a" opacity=".65"/>` +
      `<path d="M110 70 L130 70 L138 166 L118 180 L102 168 Z" fill="#ff6a5c" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><path d="M590 70 L610 70 L618 168 L598 180 L582 168 Z" fill="#ffd166" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M0 216 C160 198, 280 214, 360 206 C460 196, 580 218, 720 200 L720 240 L0 240 Z" fill="#3f2a4a" opacity=".9"/>` +
      `<path d="M280 232 L320 198 L400 198 L440 232" fill="none" stroke="#ffe08a" stroke-width="6" opacity=".6" stroke-linecap="round"/>`;
    out.push({ key: 'banner_dungeon', svg: svg(720, 240, g, defs) });
  }
  {
    const defs = lin('cave', [[0, '#3d3a5c'], [0.6, '#5a4a6e'], [1, '#2a2238']]) + lin('rock', [[0, '#7f7092'], [1, '#443a58']]) + lin('wood', [[0, '#d9a05a'], [1, '#8a5326']]) + rad('cry', [[0, '#fff8d0'], [0.5, '#ffd166', 0.8], [1, '#ff9a3d', 0]]);
    const g = `<rect width="720" height="240" fill="url(#cave)"/>` +
      `<path d="M0 0 L720 0 L720 84 C620 52, 520 96, 420 64 C320 32, 220 92, 110 58 C60 44, 20 64, 0 50 Z" fill="#241c36"/>` +
      `<path d="M0 240 L0 150 C80 128, 140 170, 220 180 C300 190, 320 220, 360 240 Z" fill="url(#rock)"/><path d="M720 240 L720 140 C640 120, 580 164, 500 178 C430 190, 400 218, 360 240 Z" fill="url(#rock)"/>` +
      `<path d="M182 240 L182 92 L246 92 L246 240 Z" fill="url(#wood)" stroke="${OL}" stroke-width="6"/><path d="M474 240 L474 92 L538 92 L538 240 Z" fill="url(#wood)" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M156 96 L564 96 L564 126 L156 126 Z" fill="url(#wood)" stroke="${OL}" stroke-width="6"/><path d="M168 126 L212 96 M548 126 L508 96" stroke="${OL}" stroke-width="5" opacity=".6"/>` +
      `<circle cx="360" cy="150" r="96" fill="url(#cry)"/><path d="M360 104 L388 150 L360 198 L332 150 Z" fill="#9ff3ff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M360 118 L374 150 L360 178 L346 150 Z" fill="#e9fcff"/>` +
      `<path d="M250 196 L286 164 L322 196 L316 226 L258 226 Z" fill="#5d6f86" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><circle cx="286" cy="216" r="9" fill="#2b3340" stroke="${OL}" stroke-width="3"/>` +
      `<path d="M106 210 L160 210 M560 210 L614 210 M134 194 L134 222 M586 194 L586 222" stroke="#c9b6a2" stroke-width="5" stroke-linecap="round" opacity=".45"/>` +
      `<path d="M0 232 C120 218, 250 236, 360 230 C480 222, 600 240, 720 226 L720 240 L0 240 Z" fill="#1e172e"/>`;
    out.push({ key: 'banner_mine', svg: svg(720, 240, g, defs) });
  }
  {
    const defs = lin('sky', [[0, '#9fdcff'], [0.65, '#e8f8ff'], [1, '#fff6dc']]) + lin('gnd', [[0, '#9fe07a'], [1, '#5eb54d']]) + lin('soil', [[0, '#c98a4b'], [1, '#8a5326']]);
    const g = `<rect width="720" height="240" fill="url(#sky)"/>` +
      `<circle cx="610" cy="52" r="34" fill="#ffe08a"/><circle cx="610" cy="52" r="50" fill="#ffe08a" opacity=".3"/>` +
      `<g fill="#fff"><ellipse cx="120" cy="48" rx="46" ry="18"/><ellipse cx="88" cy="54" rx="28" ry="14"/><ellipse cx="152" cy="54" rx="32" ry="15"/></g>` +
      `<path d="M0 150 C140 112, 280 146, 420 136 C540 128, 640 152, 720 138 L720 240 L0 240 Z" fill="#bfe6b0"/>` +
      `<g transform="translate(500 142)"><path d="M-64 0 L-64 -58 L64 -58 L64 0 Z" fill="#f6e6c8" stroke="${OL}" stroke-width="6"/><path d="M-84 -54 L0 -108 L84 -54 Z" fill="#ff8a5c" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/><rect x="-24" y="-42" width="28" height="28" rx="5" fill="#ffd166" stroke="${OL}" stroke-width="4"/><rect x="16" y="-38" width="24" height="38" rx="5" fill="#a86a2e" stroke="${OL}" stroke-width="4"/></g>` +
      `<g stroke="#c9a06a" stroke-width="7" stroke-linecap="round"><path d="M24 152 L24 196 M58 148 L58 194 M92 152 L92 198 M126 156 L126 200 M160 160 L160 202"/><path d="M18 166 L168 176 M18 184 L168 194" stroke-width="5"/></g>` +
      `<path d="M0 190 C160 170, 330 200, 500 186 C600 178, 680 194, 720 184 L720 240 L0 240 Z" fill="url(#gnd)"/>` +
      `<g stroke="#8a5326" stroke-width="7" stroke-linecap="round"><path d="M190 232 L600 206 M210 208 L620 186"/></g>` +
      `<g><ellipse cx="260" cy="196" rx="26" ry="8" fill="url(#soil)"/><circle cx="260" cy="190" r="14" fill="#ff6a5c" stroke="${OL}" stroke-width="4"/><path d="M260 176 C254 164, 260 154, 272 150 C270 162, 266 170, 260 176 Z" fill="#7ccf6a" stroke="${OL}" stroke-width="4"/></g>` +
      `<g><ellipse cx="380" cy="188" rx="26" ry="8" fill="url(#soil)"/><circle cx="380" cy="182" r="14" fill="#ffd166" stroke="${OL}" stroke-width="4"/><path d="M380 168 C374 156, 380 146, 392 142 C390 154, 386 162, 380 168 Z" fill="#7ccf6a" stroke="${OL}" stroke-width="4"/></g>` +
      `<g><ellipse cx="500" cy="182" rx="26" ry="8" fill="url(#soil)"/><circle cx="500" cy="176" r="14" fill="#b58bff" stroke="${OL}" stroke-width="4"/><path d="M500 162 C494 150, 500 140, 512 136 C510 148, 506 156, 500 162 Z" fill="#7ccf6a" stroke="${OL}" stroke-width="4"/></g>` +
      `<circle cx="200" cy="70" r="5" fill="#ffd166"/><circle cx="240" cy="92" r="4" fill="#ff8fb0"/><path d="M300 96 C296 86, 306 82, 310 90 C316 84, 322 92, 314 98 Z" fill="#fff" opacity=".85"/>`;
    out.push({ key: 'banner_manor', svg: svg(720, 240, g, defs) });
  }
  return out;
}

/* 9-slice 弹窗纸艺面板（192×192，slice 48，fill 为奶油纸底） */
export function panelSvg() {
  const defs = lin('paper', [[0, '#fffdf9'], [0.55, '#fff9f0'], [1, '#fff3e2']]);
  const dots = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < 34; i++) dots.push(`<circle cx="${(16 + rnd() * 160).toFixed(1)}" cy="${(16 + rnd() * 160).toFixed(1)}" r="${(0.8 + rnd() * 1.3).toFixed(1)}" fill="#d9bf9c" opacity="${(0.12 + rnd() * 0.14).toFixed(2)}"/>`);
  const g = `<rect x="4" y="4" width="184" height="184" rx="42" fill="#d9be98" opacity=".55"/>` +
    `<rect x="6" y="5" width="180" height="180" rx="40" fill="url(#paper)" stroke="#c9a97e" stroke-width="3"/>` +
    `<rect x="13" y="12" width="166" height="166" rx="34" fill="none" stroke="#ead6b8" stroke-width="2" stroke-dasharray="6 5"/>` +
    `<path d="M22 26 C50 12, 78 11, 104 12" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".85"/>` +
    dots.join('') +
    `<circle cx="24" cy="24" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/><circle cx="168" cy="24" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/><circle cx="24" cy="168" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/><circle cx="168" cy="168" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/>`;
  return svg(192, 192, g, defs);
}
