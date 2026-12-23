/* 菇菇远征 M4-Art 资产生成器 · 通用图元与角色/怪物/同伴绘制
 * 风格：A+ 糖霜淡彩 · 轻厚涂（暖棕描边 + 2 阶赛璐璐阴影 + 奶油高光）
 * 所有图形均为本项目原创矢量绘制，由 tools/build_art.mjs 栅格化为 WebP。
 */
export const OL = '#4a3226';
export const CREAM = '#fff8ee';

export function svg(w, h, inner, defs) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    (defs ? `<defs>${defs}</defs>` : '') + inner + '</svg>';
}
export function lin(id, stops, x1, y1, x2, y2) {
  return `<linearGradient id="${id}" x1="${x1 || 0}" y1="${y1 === undefined ? 0 : y1}" x2="${x2 === undefined ? 0 : x2}" y2="${y2 === undefined ? 1 : y2}">` +
    stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] !== undefined ? ` stop-opacity="${s[2]}"` : ''}/>`).join('') + '</linearGradient>';
}
export function rad(id, stops, cx, cy, r) {
  return `<radialGradient id="${id}" cx="${cx || '0.5'}" cy="${cy || '0.5'}" r="${r || '0.6'}">` +
    stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] !== undefined ? ` stop-opacity="${s[2]}"` : ''}/>`).join('') + '</radialGradient>';
}

/* ============================================================
 * 英雄 10 职业（320×400，脚底锚点 y=374，中心 x=160）
 * ============================================================ */
export const HERO_CFG = {
  novice: { hat: 'cap', cap: '#ff6a5c', capD: '#cf3d36', cloth: '#fff1d6', clothD: '#ead2a5', trim: '#ffc94a', gem: '#ff8a4d', weapon: 'wood', cape: null, aura: '#ffd166' },
  warrior: { hat: 'warcap', cap: '#ff8a4a', capD: '#c85526', cloth: '#e9dcc6', clothD: '#c4b18e', trim: '#ffc94a', gem: '#ff7a3d', weapon: 'sword', cape: '#c85526', armor: true, aura: '#ffb066' },
  berserker: { hat: 'spiky', cap: '#ff6a4d', capD: '#b93722', cloth: '#7a4a3a', clothD: '#5a3428', trim: '#ffd166', gem: '#ff3b30', weapon: 'axe', cape: '#8a2f22', armor: true, aura: '#ff5a4e' },
  paladin: { hat: 'helm', cap: '#ffcf5c', capD: '#c38d1c', cloth: '#fff3d8', clothD: '#e2c890', trim: '#ffe9a0', gem: '#6fc3ff', weapon: 'hammer', cape: '#ffe1a0', armor: true, aura: '#ffe066' },
  mage: { hat: 'wizard', cap: '#5b8cff', capD: '#3357bb', cloth: '#e8f1ff', clothD: '#bdd2f2', trim: '#ffe08a', gem: '#8fd3ff', weapon: 'starstaff', cape: '#3357bb', robe: true, aura: '#86d0ff' },
  elementalist: { hat: 'flame', cap: '#ff8a3d', capD: '#c8521c', cloth: '#ffe9c8', clothD: '#f0c287', trim: '#ffe08a', gem: '#ff5a2e', weapon: 'flamestaff', cape: '#d95a25', robe: true, aura: '#ff9a3d' },
  arcanist: { hat: 'void', cap: '#8f6bff', capD: '#573aa8', cloth: '#e9e0ff', clothD: '#c0aaf0', trim: '#c9b1ff', gem: '#d7b6ff', weapon: 'voidstaff', cape: '#49318f', robe: true, aura: '#c34bff' },
  archer: { hat: 'hood', cap: '#42c078', capD: '#2a8552', cloth: '#dff3cf', clothD: '#aacf93', trim: '#ffe08a', gem: '#ffe066', weapon: 'shortbow', cape: '#2f8f58', aura: '#8fe06a' },
  ranger: { hat: 'hoodr', cap: '#2fb37a', capD: '#1c7550', cloth: '#cfeecf', clothD: '#98c79a', trim: '#ffe08a', gem: '#8fe06a', weapon: 'longbow', cape: '#1f7e57', aura: '#5ee08a' },
  demonhunter: { hat: 'demon', cap: '#7a56d8', capD: '#452f8f', cloth: '#3e3158', clothD: '#2b2140', trim: '#ffe08a', gem: '#ff5a4e', weapon: 'crossbow', cape: '#35285a', armor: true, aura: '#9b6bff' }
};

function eyePair(cx, cy, spread, rx, ry, look) {
  const lx = cx - spread, rx2 = cx + spread;
  return `<fill/>` &&
    `<ellipse cx="${lx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${look || '#3b2a23'}"/>` +
    `<ellipse cx="${rx2}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${look || '#3b2a23'}"/>` +
    `<circle cx="${lx - rx * 0.28}" cy="${cy - ry * 0.36}" r="${rx * 0.38}" fill="#ffffff"/>` +
    `<circle cx="${rx2 - rx * 0.28}" cy="${cy - ry * 0.36}" r="${rx * 0.38}" fill="#ffffff"/>`;
}

function mushroomCap(cap, capD, spots, w, h) {
  /* 以 (160,166) 为底边中心，宽 w 高 h */
  const x0 = 160 - w / 2, x1 = 160 + w / 2;
  return `<path d="M${x0} 168 C${x0 - 4} ${168 - h * 0.72}, ${100} ${168 - h}, 160 ${168 - h} C${220} ${168 - h}, ${x1 + 4} ${168 - h * 0.72}, ${x1} 168 C${x1 - 40} 186, ${x0 + 40} 186, ${x0} 168 Z" fill="url(#capG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
    `<path d="M${x0 + 18} 158 C${x0 + 34} ${168 - h * 0.66}, 120 ${160 - h * 0.92}, 160 ${162 - h * 0.98}" fill="none" stroke="#ffffff" stroke-opacity=".42" stroke-width="8" stroke-linecap="round"/>` +
    `<ellipse cx="160" cy="177" rx="${w * 0.27}" ry="8" fill="${capD}" opacity=".55"/>` +
    [[-0.26, 0.46, 11], [0.08, 0.72, 14], [0.3, 0.42, 9], [-0.05, 0.3, 7], [-0.4, 0.26, 6]].map(s =>
      `<circle cx="${160 + s[0] * w}" cy="${168 - s[1] * h}" r="${s[2]}" fill="${spots}" stroke="${OL}" stroke-width="2.4" opacity=".95"/>`).join('');
}

export function heroSvg(key, pose) {
  const c = HERO_CFG[key] || HERO_CFG.novice;
  const atk = pose === 'attack';
  const defs = lin('capG', [[0, c.cap], [1, c.capD]]) + lin('clothG', [[0, c.cloth], [1, c.clothD]]) +
    rad('skinG', [[0, '#fff6de'], [1, '#f6dcb2']], '0.4', '0.35', '0.85') +
    (c.cape ? lin('capeG', [[0, c.cape], [1, '#3b2a23']]) : '');
  let g = '';

  /* 披风 / 背后饰物 */
  if (c.cape) {
    if (c.hat === 'helm') {
      g += `<path d="M96 232 C66 262, 62 330, 84 366 L120 348 L160 358 L200 348 L236 366 C258 330, 254 262, 224 232 Z" fill="url(#capeG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>`;
    } else if (c.robe) {
      g += `<path d="M104 238 C82 286, 78 338, 84 368 L160 352 L236 368 C242 338, 238 286, 216 238 Z" fill="url(#capeG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>`;
    } else {
      g += `<path d="M104 236 C84 270, 82 320, 92 350 L116 340 L160 350 L204 340 L228 350 C238 320, 236 270, 216 236 Z" fill="url(#capeG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>`;
    }
  }
  if (c.hat === 'demon') {
    /* 蝠翼残片 */
    g += `<path d="M92 250 C56 236, 44 272, 58 302 C74 288, 86 292, 96 306 Z" fill="#3b2d62" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>` +
      `<path d="M228 250 C264 236, 276 272, 262 302 C246 288, 234 292, 224 306 Z" fill="#3b2d62" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>`;
  }

  /* 脚 / 靴 */
  g += `<rect x="118" y="332" width="38" height="42" rx="17" fill="#c98a4b" stroke="${OL}" stroke-width="8"/>` +
    `<rect x="164" y="332" width="38" height="42" rx="17" fill="#c98a4b" stroke="${OL}" stroke-width="8"/>` +
    `<path d="M114 348 Q137 340 156 348" fill="none" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M164 348 Q183 340 206 348" fill="none" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/>`;

  /* 身体（长袍或甲衣） */
  if (c.robe) {
    g += `<path d="M118 228 C104 252, 96 312, 92 354 C124 368, 196 368, 228 354 C224 312, 216 252, 202 228 Z" fill="url(#clothG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M160 238 L160 356" stroke="${OL}" stroke-width="4" opacity=".35"/>` +
      `<path d="M108 330 Q160 346 212 330" fill="none" stroke="${c.trim}" stroke-width="10" stroke-linecap="round"/>` +
      `<circle cx="160" cy="262" r="13" fill="${c.gem}" stroke="${OL}" stroke-width="5"/><circle cx="156" cy="257" r="4" fill="#fff" opacity=".8"/>`;
  } else {
    g += `<path d="M114 226 C106 256, 106 300, 112 336 C132 346, 188 346, 208 336 C214 300, 214 256, 206 226 Z" fill="url(#clothG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>`;
    /* 腰带 */
    g += `<rect x="106" y="296" width="108" height="22" rx="11" fill="${c.trim}" stroke="${OL}" stroke-width="7"/>` +
      `<rect x="148" y="294" width="24" height="26" rx="7" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>`;
    if (c.armor) {
      g += `<path d="M116 240 Q160 256 204 240 L196 278 Q160 292 124 278 Z" fill="${c.trim}" opacity=".55" stroke="${OL}" stroke-width="5"/>` +
        `<path d="M132 252 L160 272 L188 252" fill="none" stroke="${OL}" stroke-width="4" opacity=".5" stroke-linecap="round"/>`;
    } else {
      g += `<path d="M138 232 L160 254 L182 232" fill="none" stroke="${c.gem}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }
  /* 围巾（见习） */
  if (c.hat === 'cap') {
    g += `<path d="M116 218 Q160 242 204 218 L198 242 Q160 258 122 242 Z" fill="${c.trim}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M196 232 Q228 246 226 282 L206 276 Q206 256 186 244 Z" fill="${c.trim}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>`;
  }

  /* 手臂（后臂） */
  g += `<ellipse cx="104" cy="266" rx="20" ry="30" fill="url(#clothG)" stroke="${OL}" stroke-width="8" transform="rotate(16 104 266)"/>` +
    `<circle cx="96" cy="296" r="15" fill="${'#fff0d2'}" stroke="${OL}" stroke-width="7"/>`;

  /* 头部 */
  g += `<ellipse cx="160" cy="196" rx="70" ry="60" fill="url(#skinG)" stroke="${OL}" stroke-width="9"/>`;
  g += eyePair(160, 200, 26, 8, 11);
  g += `<ellipse cx="122" cy="216" rx="11" ry="6" fill="#ff8f8a" opacity=".5"/><ellipse cx="198" cy="216" rx="11" ry="6" fill="#ff8f8a" opacity=".5"/>`;
  g += `<path d="M154 220 Q160 226 166 220" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`;

  /* 头饰 / 菌盖 */
  if (c.hat === 'cap' || c.hat === 'warcap' || c.hat === 'spiky') {
    g += mushroomCap(c.cap, c.capD, '#fff4e0', 204, 148);
    if (c.hat === 'warcap') {
      g += `<path d="M84 168 Q160 190 236 168" fill="none" stroke="${c.trim}" stroke-width="12" stroke-linecap="round"/>` +
        `<circle cx="160" cy="180" r="12" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>`;
      g += `<path d="M76 154 L60 132 L86 138 Z" fill="${c.trim}" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
        `<path d="M244 154 L260 132 L234 138 Z" fill="${c.trim}" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>`;
    } else if (c.hat === 'spiky') {
      g += `<path d="M72 146 L44 120 L82 118 Z" fill="${c.cap}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
        `<path d="M248 146 L276 120 L238 118 Z" fill="${c.cap}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
        `<path d="M104 110 L96 76 L126 96 Z" fill="${c.capD}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
        `<path d="M216 110 L224 76 L194 96 Z" fill="${c.capD}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
        `<path d="M100 162 Q160 176 220 162" fill="none" stroke="${OL}" stroke-width="8"/>` +
        `<path d="M128 148 L142 158 L156 148" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
    }
  } else if (c.hat === 'helm') {
    /* 圣盾骑士：金冠重盔 */
    g += `<path d="M84 170 C84 96, 112 66, 160 66 C208 66, 236 96, 236 170 C214 186, 106 186, 84 170 Z" fill="url(#capG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M100 162 C104 112, 126 88, 160 88 C194 88, 216 112, 220 162" fill="none" stroke="#fff3c4" stroke-width="8" opacity=".55" stroke-linecap="round"/>` +
      `<path d="M74 164 Q160 188 246 164 L242 184 Q160 208 78 184 Z" fill="${c.capD}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M132 172 Q160 186 188 172 L184 214 Q160 226 136 214 Z" fill="#fff3d8" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M122 112 L134 76 L152 100 L160 62 L168 100 L186 76 L198 112 Z" fill="${c.trim}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<circle cx="160" cy="108" r="12" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>` +
      `<path d="M148 162 L160 152 L172 162" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>`;
  } else if (c.hat === 'wizard' || c.hat === 'flame' || c.hat === 'void') {
    /* 法师尖帽 */
    const tip = c.hat === 'void' ? 34 : 44;
    g += `<path d="M92 176 C104 130, 134 ${tip + 46}, 172 ${tip} C184 82, 212 132, 228 176 Z" fill="url(#capG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M132 126 C142 94, 158 ${tip + 14}, 172 ${tip + 6}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity=".38"/>` +
      `<ellipse cx="160" cy="176" rx="114" ry="22" fill="${c.capD}" stroke="${OL}" stroke-width="9"/>` +
      `<path d="M70 176 Q160 196 250 176" fill="none" stroke="${c.trim}" stroke-width="11" stroke-linecap="round"/>` +
      `<circle cx="160" cy="170" r="14" fill="${c.gem}" stroke="${OL}" stroke-width="5"/><circle cx="155" cy="165" r="4.5" fill="#fff" opacity=".8"/>`;
    /* 星点 / 火焰纹 */
    const marks = c.hat === 'flame'
      ? [[132, 128, 5], [148, 102, 4], [172, 84, 5], [186, 130, 4]]
      : c.hat === 'void' ? [[136, 132, 4], [160, 100, 6], [180, 78, 4], [192, 142, 4], [150, 72, 3]] : [[140, 130, 5], [164, 104, 4], [180, 126, 5], [156, 82, 3]];
    marks.forEach(m => { g += `<circle cx="${m[0]}" cy="${m[1]}" r="${m[2]}" fill="${c.trim}"/>`; });
    if (c.hat === 'flame') {
      g += `<path d="M118 150 Q128 118 144 138 Q152 112 166 136 Q178 116 194 150" fill="none" stroke="${c.gem}" stroke-width="8" stroke-linecap="round"/>`;
    }
  } else if (c.hat === 'hood' || c.hat === 'hoodr') {
    /* 射手兜帽 + 羽饰 */
    g += `<path d="M82 208 C78 128, 112 82, 160 82 C208 82, 242 128, 238 208 C220 184, 200 172, 160 172 C120 172, 100 184, 82 208 Z" fill="url(#capG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M86 202 C96 172, 122 158, 160 158 C198 158, 224 172, 234 202" fill="none" stroke="${c.capD}" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M104 136 C120 104, 148 92, 176 94" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity=".32"/>`;
    const feather = c.hat === 'hoodr'
      ? `<path d="M204 112 C238 86, 262 82, 286 96 C258 98, 240 116, 224 138 Z" fill="#ffe08a" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M214 122 C238 104, 258 96, 274 96" fill="none" stroke="${c.trim}" stroke-width="4" stroke-linecap="round"/>`
      : `<path d="M204 116 C228 96, 248 94, 264 104 C246 108, 232 122, 220 138 Z" fill="${c.gem}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>`;
    g += feather;
    g += `<circle cx="160" cy="166" r="12" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>`;
  } else if (c.hat === 'demon') {
    /* 猎魔人：靛紫角盔 */
    g += `<path d="M84 168 C88 104, 118 74, 160 74 C202 74, 232 104, 236 168 C206 186, 114 186, 84 168 Z" fill="url(#capG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M92 164 Q160 188 228 164" fill="none" stroke="${c.trim}" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M102 112 C78 88, 60 82, 42 90 C64 96, 78 114, 90 138 Z" fill="${c.cap}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M218 112 C242 88, 260 82, 278 90 C256 96, 242 114, 230 138 Z" fill="${c.cap}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M160 78 L172 102 L160 126 L148 102 Z" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>` +
      `<path d="M126 150 Q160 166 194 150" fill="none" stroke="${c.clothD}" stroke-width="6" stroke-linecap="round" opacity=".7"/>`;
  }

  /* 前臂 + 武器（右手持握） */
  g += `<ellipse cx="214" cy="270" rx="20" ry="30" fill="url(#clothG)" stroke="${OL}" stroke-width="8" transform="rotate(-18 214 270)"/>`;
  g += `<circle cx="228" cy="292" r="15" fill="#fff0d2" stroke="${OL}" stroke-width="7"/>`;
  g += weaponSvg(c.weapon, c, pose);

  /* 560×400：向左右扩画布防武器/法杖被裁切，角色中心在 x=260（原 160 + 100） */
  return svg(560, 400, '<g transform="translate(100 0)"><g' + (atk ? ' transform="rotate(-4 160 360) translate(0 -4)"' : '') + '>' + g + '</g></g>', defs);
}

function weaponSvg(type, c, pose) {
  const extra = pose === 'attack' ? -34 : 0;
  const wrap = (inner, tx, ty, rot) => `<g transform="translate(${tx} ${ty}) rotate(${rot + extra})">${inner}</g>`;
  if (type === 'wood' || type === 'sword') {
    const blade = type === 'wood' ? '#e6c28f' : '#eaf2fa';
    const bladeD = type === 'wood' ? '#b58a55' : '#a9bfd6';
    const guard = type === 'wood' ? '#8a5a2b' : c.trim;
    return wrap(
      `<path d="M0 -16 L18 -8 L18 8 L0 16 Z" fill="#8a5a2b" stroke="${OL}" stroke-width="6"/>` +
      `<ellipse cx="0" cy="0" rx="24" ry="9" fill="${guard}" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M24 -11 L268 -16 L294 0 L268 16 L24 11 Z" fill="${blade}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M34 -4 L262 -8" stroke="${bladeD}" stroke-width="6" opacity=".7"/>` +
      `<path d="M250 -11 L270 -13 L284 0" fill="none" stroke="#ffffff" stroke-width="5" opacity=".75" stroke-linecap="round"/>` +
      `<circle cx="0" cy="0" r="7" fill="${c.gem}" stroke="${OL}" stroke-width="4"/>`,
      202, 292, -38);
  }
  if (type === 'axe') {
    return wrap(
      `<rect x="-16" y="-9" width="250" height="18" rx="9" fill="#8a5a2b" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M190 -70 C246 -72, 276 -34, 280 0 C276 34, 246 72, 190 70 L206 0 Z" fill="#ffd9c2" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M218 -44 C240 -34, 252 -18, 254 0" fill="none" stroke="#ff7a5e" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M40 0 L40 -34 C70 -30, 88 -22, 102 -14 L102 14 C88 22, 70 30, 40 34 Z" fill="#ffd9c2" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<rect x="-4" y="-22" width="22" height="44" rx="8" fill="${c.trim}" stroke="${OL}" stroke-width="6"/>`,
      204, 292, -42);
  }
  if (type === 'hammer') {
    return wrap(
      `<rect x="-6" y="-10" width="230" height="20" rx="10" fill="${c.trim}" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M200 -52 L284 -52 C298 -30, 298 30, 284 52 L200 52 Z" fill="#dbe7f4" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M214 -38 L270 -38" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".7"/>` +
      `<path d="M240 -52 L240 52" stroke="${c.trim}" stroke-width="8" opacity=".7"/>` +
      `<circle cx="242" cy="0" r="12" fill="${c.gem}" stroke="${OL}" stroke-width="5"/>`,
      204, 290, -40);
  }
  if (type === 'starstaff' || type === 'flamestaff' || type === 'voidstaff') {
    const orb = type === 'starstaff' ? '#8fd3ff' : type === 'flamestaff' ? '#ff8a3d' : '#c39bff';
    const orbL = type === 'starstaff' ? '#e8f7ff' : type === 'flamestaff' ? '#ffe08a' : '#f0e1ff';
    const head = type === 'flamestaff'
      ? `<path d="M276 4 C246 -22, 252 -62, 278 -84 C286 -56, 312 -46, 308 -16 C306 0, 292 10, 276 4 Z" fill="${orb}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M278 -18 C270 -32, 274 -48, 284 -60 C286 -44, 296 -36, 294 -20 Z" fill="${orbL}"/>`
      : type === 'voidstaff'
        ? `<circle cx="280" cy="-22" r="46" fill="#2a1c4a" stroke="${OL}" stroke-width="7"/><circle cx="280" cy="-22" r="30" fill="${orb}" stroke="${OL}" stroke-width="5"/><path d="M262 -40 C274 -54, 296 -52, 306 -34" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/><circle cx="270" cy="-14" r="5" fill="#fff" opacity=".7"/>`
        : `<circle cx="280" cy="-20" r="42" fill="${orb}" stroke="${OL}" stroke-width="7"/><path d="M280 -78 L288 -36 L330 -20 L288 -6 L280 40 L272 -6 L230 -20 L272 -36 Z" fill="${orbL}" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><circle cx="280" cy="-20" r="12" fill="#fff" opacity=".8"/>`;
    return wrap(
      `<rect x="-6" y="-12" width="276" height="24" rx="12" fill="#8a5a2b" stroke="${OL}" stroke-width="7"/>` +
      `<path d="M42 -12 L70 -12 L70 12 L42 12 Z" fill="${c.trim}" stroke="${OL}" stroke-width="5"/>` +
      `<path d="M92 -12 L98 -12" stroke="${c.trim}" stroke-width="16" stroke-linecap="round"/>` +
      `<g transform="translate(10 0)">${head}</g>`,
      198, 292, -50);
  }
  /* 弓（短弓/长弓/黑羽弩） */
  const bowColor = type === 'crossbow' ? '#4a3470' : type === 'longbow' ? '#7a4f2a' : '#a8713c';
  if (type === 'crossbow') {
    return wrap(
      `<rect x="-20" y="-10" width="250" height="20" rx="10" fill="${bowColor}" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M196 -84 C246 -66, 268 -34, 268 0 C268 34, 246 66, 196 84 L214 0 Z" fill="#6a4ca8" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
      `<path d="M196 -84 L196 84" stroke="#ffe08a" stroke-width="5"/>` +
      `<path d="M208 0 L286 0" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="M280 -12 L306 0 L280 12 Z" fill="#fff3c4" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<circle cx="120" cy="0" r="10" fill="${c.gem}" stroke="${OL}" stroke-width="4"/>`,
      198, 290, -44);
  }
  const tall = type === 'longbow' ? 1.16 : 1;
  return wrap(
    `<path d="M60 -104 C118 -84, 132 -40, 132 0 C132 40, 118 84, 60 104" fill="none" stroke="${bowColor}" stroke-width="20" stroke-linecap="round"/>` +
    `<path d="M60 -104 C118 -84, 132 -40, 132 0 C132 40, 118 84, 60 104" fill="none" stroke="#ffe08a" stroke-width="7" stroke-linecap="round" opacity=".7"/>` +
    `<path d="M60 -104 L60 104" stroke="#fff3d0" stroke-width="4"/>` +
    `<path d="M60 0 L180 0" stroke="#e2c69a" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M180 -12 L212 0 L180 12 Z" fill="#fff3c4" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M180 -10 L168 -22 L168 -6 Z" fill="${c.gem}" stroke="${OL}" stroke-width="4"/>`,
    204, 290, -34 * tall + 8);
}

/* ============================================================
 * 小怪 / BOSS / 同伴
 * ============================================================ */
function slimeBody(w, h, body, bodyD, light, extraDefs) {
  return `<path d="M${120 - w} 226 C${120 - w * 1.08} ${226 - h * 1.35}, ${120 - w * 0.55} ${226 - h * 1.78}, 120 ${226 - h * 1.72} C${120 + w * 0.55} ${226 - h * 1.78}, ${120 + w * 1.08} ${226 - h * 1.35}, ${120 + w} 226 C${120 + w * 0.5} 238, ${120 - w * 0.5} 238, ${120 - w} 226 Z" fill="url(#bodyG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>` +
    `<path d="M${120 - w * 0.62} ${226 - h * 0.95} C${120 - w * 0.7} ${226 - h * 1.36}, ${120 - w * 0.3} ${226 - h * 1.58}, ${120 - w * 0.04} ${226 - h * 1.56}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="11" stroke-linecap="round"/>` +
    `<path d="M${120 + w * 0.55} ${226 - h * 0.5} C${120 + w * 0.82} ${226 - h * 0.86}, ${120 + w * 0.78} ${226 - h * 1.06}, ${120 + w * 0.62} ${226 - h * 1.2}" fill="none" stroke="${bodyD}" stroke-opacity=".42" stroke-width="13" stroke-linecap="round"/>` +
    `<ellipse cx="120" cy="230" rx="${w * 0.64}" ry="10" fill="${bodyD}" opacity=".45"/>`;
}
function creatureFace(cx, cy, spread, eyeCol) {
  return `<ellipse cx="${cx - spread}" cy="${cy}" rx="10" ry="14" fill="${eyeCol || '#33261f'}"/><ellipse cx="${cx + spread}" cy="${cy}" rx="10" ry="14" fill="${eyeCol || '#33261f'}"/>` +
    `<circle cx="${cx - spread - 3}" cy="${cy - 5}" r="4" fill="#fff"/><circle cx="${cx + spread - 3}" cy="${cy - 5}" r="4" fill="#fff"/>` +
    `<path d="M${cx - 9} ${cy + 24} Q${cx} ${cy + 34} ${cx + 9} ${cy + 24}" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
    `<ellipse cx="${cx - spread - 24}" cy="${cy + 18}" rx="10" ry="6" fill="#ff7b7b" opacity=".4"/><ellipse cx="${cx + spread + 24}" cy="${cy + 18}" rx="10" ry="6" fill="#ff7b7b" opacity=".4"/>`;
}

export function slimeSvg(kind) {
  const cfg = [
    { body: '#72d66c', d: '#3f9f48', l: '#c9f5b8', eye: '#33261f', bubbles: 0 },
    { body: '#63bbff', d: '#3184d8', l: '#c6e6ff', eye: '#33261f', bubbles: 0, drop: true },
    { body: '#b78cff', d: '#7a50d0', l: '#e4d2ff', eye: '#33261f', bubbles: 1, fang: true }
  ][kind] || { body: '#72d66c', d: '#3f9f48', l: '#c9f5b8', eye: '#33261f' };
  const defs = lin('bodyG', [[0, cfg.l], [0.45, cfg.body], [1, cfg.d]]) + rad('gloss', [[0, '#ffffff', 0.75], [1, '#ffffff', 0]]);
  let extra = '';
  if (cfg.drop) {
    extra = `<path d="M120 26 C142 60, 150 82, 120 96 C90 82, 98 60, 120 26 Z" fill="${cfg.body}" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>` +
      `<path d="M116 40 C110 56, 110 68, 116 78" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/>` +
      `<ellipse cx="72" cy="150" rx="20" ry="30" fill="${cfg.body}" stroke="${OL}" stroke-width="8" transform="rotate(-28 72 150)"/>` +
      `<ellipse cx="168" cy="150" rx="20" ry="30" fill="${cfg.body}" stroke="${OL}" stroke-width="8" transform="rotate(28 168 150)"/>`;
  }
  if (cfg.bubbles) {
    extra = `<circle cx="58" cy="146" r="12" fill="${cfg.l}" opacity=".7" stroke="${OL}" stroke-width="4"/><circle cx="186" cy="124" r="8" fill="${cfg.l}" opacity=".7" stroke="${OL}" stroke-width="4"/><circle cx="176" cy="170" r="6" fill="${cfg.l}" opacity=".7" stroke="${OL}" stroke-width="4"/>`;
  }
  if (cfg.fang) {
    extra += `<path d="M104 204 L114 226 L122 206 Z" fill="#ffffff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M136 206 L144 226 L152 204 Z" fill="#ffffff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>`;
  }
  const g = `<ellipse cx="120" cy="232" rx="74" ry="10" fill="#3b2a23" opacity=".14"/>` + extra +
    slimeBody(68, 104, cfg.body, cfg.d, cfg.l) +
    `<ellipse cx="86" cy="118" rx="26" ry="16" fill="url(#gloss)" transform="rotate(-22 86 118)"/>` +
    creatureFace(120, 168, 24, cfg.eye);
  return svg(240, 248, g, defs);
}

export function batSvg() {
  const defs = lin('batG', [[0, '#b28bff'], [1, '#6a45d0']]) + lin('wingG', [[0, '#5c3bb4'], [1, '#3c2582']]);
  const g = `<ellipse cx="120" cy="226" rx="44" ry="8" fill="#3b2a23" opacity=".13"/>` +
    `<path d="M108 124 C72 86, 34 70, 10 82 C32 96, 40 122, 48 150 C64 138, 84 140, 98 154 Z" fill="url(#wingG)" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M132 124 C168 86, 206 70, 230 82 C208 96, 200 122, 192 150 C176 138, 156 140, 142 154 Z" fill="url(#wingG)" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M40 90 C58 104, 66 122, 70 140" fill="none" stroke="#8f6be0" stroke-width="4" stroke-linecap="round" opacity=".7"/>` +
    `<path d="M200 90 C182 104, 174 122, 170 140" fill="none" stroke="#8f6be0" stroke-width="4" stroke-linecap="round" opacity=".7"/>` +
    `<path d="M96 134 C86 106, 92 94, 100 82 L112 106 Z" fill="#8a63e6" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M144 134 C154 106, 148 94, 140 82 L128 106 Z" fill="#8a63e6" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<ellipse cx="120" cy="156" rx="58" ry="54" fill="url(#batG)" stroke="${OL}" stroke-width="8"/>` +
    `<ellipse cx="96" cy="130" rx="18" ry="11" fill="#ffffff" opacity=".35" transform="rotate(-20 96 130)"/>` +
    `<ellipse cx="104" cy="152" rx="11" ry="14" fill="#ffe05a" stroke="${OL}" stroke-width="4"/><ellipse cx="136" cy="152" rx="11" ry="14" fill="#ffe05a" stroke="${OL}" stroke-width="4"/>` +
    `<ellipse cx="105" cy="153" rx="4.5" ry="8" fill="#33261f"/><ellipse cx="135" cy="153" rx="4.5" ry="8" fill="#33261f"/>` +
    `<circle cx="101" cy="147" r="3.4" fill="#fff"/><circle cx="131" cy="147" r="3.4" fill="#fff"/>` +
    `<path d="M108 178 L114 196 L120 180 L126 196 L132 178 Z" fill="#fff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M120 108 L126 122 L120 136 L114 122 Z" fill="#ffd166" stroke="${OL}" stroke-width="4"/>`;
  return svg(240, 240, g, defs);
}

export function ghostSvg() {
  const defs = lin('ghG', [[0, '#d9f2ff'], [0.55, '#9ed8f5'], [1, '#6aaed6']]);
  const g = `<ellipse cx="120" cy="230" rx="50" ry="9" fill="#3b2a23" opacity=".1"/>` +
    `<path d="M120 42 C170 42, 202 84, 198 140 C196 180, 206 206, 196 230 C180 216, 166 222, 152 234 C138 220, 124 226, 112 236 C96 222, 80 224, 62 234 C54 208, 42 180, 42 140 C38 84, 72 42, 120 42 Z" fill="url(#ghG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round" opacity=".95"/>` +
    `<path d="M74 92 C86 70, 108 58, 132 58" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".6"/>` +
    `<path d="M104 44 C96 18, 74 12, 56 20 C72 28, 82 44, 88 62 Z" fill="#b8e6ff" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<ellipse cx="120" cy="86" rx="76" ry="40" fill="#7ab8e0" stroke="${OL}" stroke-width="8"/>` +
    `<ellipse cx="120" cy="92" rx="48" ry="20" fill="#eaf8ff" opacity=".75"/>` +
    `<ellipse cx="96" cy="150" rx="12" ry="16" fill="#23334a"/><ellipse cx="144" cy="150" rx="12" ry="16" fill="#23334a"/>` +
    `<circle cx="92" cy="144" r="5" fill="#9ff3ff"/><circle cx="140" cy="144" r="5" fill="#9ff3ff"/>` +
    `<path d="M106 178 Q120 190 134 178" fill="none" stroke="#3a5a78" stroke-width="6" stroke-linecap="round"/>` +
    `<circle cx="62" cy="118" r="10" fill="#bff3ff" opacity=".6"/><circle cx="182" cy="106" r="7" fill="#bff3ff" opacity=".6"/><circle cx="196" cy="170" r="5" fill="#bff3ff" opacity=".5"/>`;
  return svg(240, 240, g, defs);
}

export function beetleSvg() {
  const defs = lin('shellG', [[0, '#c6d2df'], [0.5, '#8a9db4'], [1, '#5d6f86']]);
  const g = `<ellipse cx="124" cy="228" rx="70" ry="10" fill="#3b2a23" opacity=".14"/>` +
    `<path d="M80 200 L56 216 L72 228 L96 214 M168 200 L192 216 L176 228 L152 214" fill="#788aa0" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M128 58 C176 58, 204 94, 206 142 C208 184, 184 210, 128 212 C72 210, 48 184, 50 142 C52 94, 80 58, 128 58 Z" fill="url(#shellG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
    `<path d="M128 62 L128 208" stroke="${OL}" stroke-width="5" opacity=".5"/>` +
    `<path d="M74 112 L104 96 L106 134 L76 146 Z M182 112 L152 96 L150 134 L180 146 Z M92 170 L118 160 L120 196 L94 198 Z M164 170 L138 160 L136 196 L162 198 Z" fill="#b9c8d8" stroke="${OL}" stroke-width="5" stroke-linejoin="round" opacity=".9"/>` +
    `<path d="M74 92 C82 78, 96 70, 110 68" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".65"/>` +
    `<path d="M80 108 C78 82, 90 66, 104 58" fill="none" stroke="${OL}" stroke-width="10" stroke-linecap="round"/>` +
    `<path d="M176 108 C178 82, 166 66, 152 58" fill="none" stroke="${OL}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="86" cy="166" r="9" fill="#ffe05a" stroke="${OL}" stroke-width="4"/><circle cx="170" cy="166" r="9" fill="#ffe05a" stroke="${OL}" stroke-width="4"/>` +
    `<circle cx="88" cy="166" r="3.5" fill="#33261f"/><circle cx="168" cy="166" r="3.5" fill="#33261f"/>`;
  return svg(250, 240, g, defs);
}

function crown(x, y, w, fill, gem, h) {
  h = h || 40;
  return `<path d="M${x - w / 2} ${y} L${x - w / 2 - 4} ${y - h} L${x - w / 4} ${y - h * 0.55} L${x} ${y - h * 1.18} L${x + w / 4} ${y - h * 0.55} L${x + w / 2 + 4} ${y - h} L${x + w / 2} ${y} Z" fill="${fill}" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<circle cx="${x}" cy="${y - h * 0.26}" r="${w * 0.08}" fill="${gem}" stroke="${OL}" stroke-width="4"/>` +
    `<circle cx="${x - w * 0.27}" cy="${y - h * 0.26}" r="${w * 0.055}" fill="${gem}" stroke="${OL}" stroke-width="3"/><circle cx="${x + w * 0.27}" cy="${y - h * 0.26}" r="${w * 0.055}" fill="${gem}" stroke="${OL}" stroke-width="3"/>`;
}

export function bossSvg(key) {
  /* 320×340 画布，脚底 y≈318 */
  if (key === 'slimeking') {
    const defs = lin('bodyG', [[0, '#c9f5b8'], [0.4, '#72d66c'], [1, '#3f9f48']]) + lin('capeG', [[0, '#ff6a5c'], [1, '#a8263a']]);
    const g = `<ellipse cx="160" cy="316" rx="120" ry="16" fill="#3b2a23" opacity=".15"/>` +
      `<path d="M64 208 C24 250, 30 306, 62 322 L118 300 L202 300 L258 322 C290 306, 296 250, 256 208 Z" fill="url(#capeG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M48 270 Q160 292 272 270" fill="none" stroke="#ffe08a" stroke-width="9" stroke-linecap="round" opacity=".8"/>` +
      `<path d="M58 230 C58 154, 104 118, 160 118 C216 118, 262 154, 262 230 C262 290, 216 314, 160 316 C104 314, 58 290, 58 230 Z" fill="url(#bodyG)" stroke="${OL}" stroke-width="10" stroke-linejoin="round"/>` +
      `<path d="M88 178 C100 146, 132 134, 158 134" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M220 210 C244 234, 246 270, 226 292" fill="none" stroke="#2f7a38" stroke-width="14" stroke-linecap="round" opacity=".4"/>` +
      `<ellipse cx="160" cy="310" rx="86" ry="12" fill="#2f7a38" opacity=".45"/>` +
      `<ellipse cx="132" cy="208" rx="14" ry="20" fill="#33261f"/><ellipse cx="188" cy="208" rx="14" ry="20" fill="#33261f"/>` +
      `<circle cx="127" cy="200" r="6" fill="#fff"/><circle cx="183" cy="200" r="6" fill="#fff"/>` +
      `<path d="M136 248 Q160 270 184 248" fill="none" stroke="${OL}" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M148 262 L156 280 L164 262 Z" fill="#fff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
      crown(160, 128, 96, '#ffd166', '#ff5a4e', 54) +
      `<path d="M128 138 Q160 156 192 138" fill="none" stroke="#ffe9a0" stroke-width="7" stroke-linecap="round" opacity=".8"/>`;
    return svg(320, 340, g, defs);
  }
  if (key === 'sporeshroom') {
    const defs = lin('capG', [[0, '#d7b3ff'], [0.55, '#9b6bff'], [1, '#5b34b8']]) + lin('bodyG', [[0, '#fff3d8'], [1, '#e0c69a']]);
    const g = `<ellipse cx="160" cy="318" rx="110" ry="14" fill="#3b2a23" opacity=".15"/>` +
      `<path d="M120 236 C104 268, 100 300, 112 320 L208 320 C220 300, 216 268, 200 236 Z" fill="url(#bodyG)" stroke="${OL}" stroke-width="9"/>` +
      `<path d="M132 252 L150 306 M188 252 L170 306" stroke="${OL}" stroke-width="5" opacity=".3" stroke-linecap="round"/>` +
      `<path d="M40 240 C34 158, 90 104, 160 104 C230 104, 286 158, 280 240 C242 266, 78 266, 40 240 Z" fill="url(#capG)" stroke="${OL}" stroke-width="10" stroke-linejoin="round"/>` +
      `<ellipse cx="160" cy="240" rx="106" ry="22" fill="#3a1e7a" opacity=".55"/>` +
      `<path d="M68 196 C80 150, 110 126, 142 118" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".45"/>` +
      `<circle cx="104" cy="176" r="16" fill="#ffe9a0" stroke="${OL}" stroke-width="5"/><circle cx="188" cy="156" r="20" fill="#ffe9a0" stroke="${OL}" stroke-width="5"/><circle cx="228" cy="204" r="12" fill="#ffe9a0" stroke="${OL}" stroke-width="5"/>` +
      `<circle cx="146" cy="210" r="9" fill="#fff2c4" opacity=".85"/><circle cx="92" cy="222" r="7" fill="#fff2c4" opacity=".85"/>` +
      `<ellipse cx="136" cy="284" rx="12" ry="16" fill="#33261f"/><ellipse cx="184" cy="284" rx="12" ry="16" fill="#33261f"/>` +
      `<circle cx="131" cy="278" r="5" fill="#fff"/><circle cx="179" cy="278" r="5" fill="#fff"/>` +
      `<path d="M144 302 Q160 312 176 302" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
      `<circle cx="48" cy="112" r="11" fill="#d7b3ff" opacity=".75" stroke="${OL}" stroke-width="4"/><circle cx="276" cy="128" r="8" fill="#d7b3ff" opacity=".75" stroke="${OL}" stroke-width="4"/><circle cx="252" cy="78" r="6" fill="#d7b3ff" opacity=".7"/><circle cx="70" cy="70" r="7" fill="#d7b3ff" opacity=".7"/>`;
    return svg(320, 340, g, defs);
  }
  if (key === 'scorpion') {
    const defs = lin('shellG', [[0, '#ffe0a6'], [0.5, '#e0a34d'], [1, '#9a5a1f']]) + lin('clawG', [[0, '#ffd08a'], [1, '#b06a24']]);
    const g = `<ellipse cx="166" cy="316" rx="116" ry="15" fill="#3b2a23" opacity=".15"/>` +
      `<path d="M62 252 C58 296, 78 318, 112 318 L230 318 C260 318, 276 292, 268 250 Z" fill="url(#shellG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M104 268 C124 286, 150 294, 180 294 C210 294, 232 284, 250 266" fill="none" stroke="#fff0c2" stroke-width="8" stroke-linecap="round" opacity=".45"/>` +
      `<path d="M238 254 C286 244, 314 202, 308 150 C304 112, 280 96, 262 112 C246 128, 252 160, 268 168 C276 172, 282 166, 280 158 C272 150, 266 138, 272 126 C278 118, 290 130, 292 150 C294 184, 274 214, 240 228 Z" fill="url(#shellG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M258 120 C266 106, 278 102, 288 108 C280 112, 274 120, 272 132 Z" fill="#ff5a4e" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      /* 双钳 */
      `<path d="M84 246 C40 226, 12 240, 14 280 C16 302, 40 306, 52 288 C62 274, 58 256, 48 252 C42 250, 38 258, 42 266 C48 272, 44 282, 34 280 C24 276, 28 258, 48 254 C64 250, 80 258, 92 270 Z" fill="url(#clawG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      /* 头 */
      `<path d="M78 232 C54 208, 64 172, 104 154 C140 138, 184 146, 208 172 C226 192, 224 222, 202 238 C178 256, 112 258, 78 232 Z" fill="url(#shellG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M96 196 C110 172, 138 160, 166 162" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M92 208 L112 196 L116 218 L98 226 Z M188 196 L168 188 L166 212 L186 220 Z" fill="#f3c57e" stroke="${OL}" stroke-width="4" opacity=".8"/>` +
      `<ellipse cx="122" cy="206" rx="10" ry="13" fill="#4a2410"/><ellipse cx="170" cy="200" rx="10" ry="13" fill="#4a2410"/>` +
      `<circle cx="119" cy="201" r="4.5" fill="#ffd166"/><circle cx="167" cy="195" r="4.5" fill="#ffd166"/>` +
      `<path d="M126 234 Q144 246 164 232" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="M104 320 L92 330 M144 320 L144 334 M186 320 L198 332 M224 318 L236 326" stroke="${OL}" stroke-width="8" stroke-linecap="round"/>`;
    return svg(320, 344, g, defs);
  }
  if (key === 'frostyeti') {
    const defs = lin('furG', [[0, '#ffffff'], [0.6, '#dbe9f7'], [1, '#9dbbdc']]) + lin('iceG', [[0, '#d9f6ff'], [0.5, '#8fd3ff'], [1, '#4f9be0']]);
    const g = `<ellipse cx="160" cy="320" rx="116" ry="16" fill="#3b2a23" opacity=".13"/>` +
      `<path d="M92 210 C40 230, 24 286, 52 316 L108 300 L128 226 Z" fill="url(#furG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M228 210 C280 230, 296 286, 268 316 L212 300 L192 226 Z" fill="url(#furG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M104 218 C98 262, 102 300, 120 322 L200 322 C218 300, 222 262, 216 218 C194 200, 126 200, 104 218 Z" fill="url(#furG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      /* 头与毛发 */
      `<path d="M88 132 C86 86, 108 58, 120 40 L138 64 L160 32 L182 64 L200 40 C212 58, 234 86, 232 132 C236 168, 212 200, 160 204 C108 200, 84 168, 88 132 Z" fill="url(#furG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M110 96 C124 80, 144 72, 162 72" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".8"/>` +
      /* 冰晶王冠 */
      `<path d="M112 64 L100 18 L132 44 L160 4 L188 44 L220 18 L208 64 Z" fill="url(#iceG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>` +
      `<path d="M160 12 L160 58 M126 36 L132 58 M194 36 L188 58" stroke="#ffffff" stroke-width="5" opacity=".75" stroke-linecap="round"/>` +
      /* 脸 */
      `<ellipse cx="160" cy="138" rx="56" ry="46" fill="#f7fbff" stroke="${OL}" stroke-width="7"/>` +
      `<ellipse cx="138" cy="130" rx="11" ry="14" fill="#23364f"/><ellipse cx="182" cy="130" rx="11" ry="14" fill="#23364f"/><circle cx="134" cy="125" r="4.5" fill="#fff"/><circle cx="178" cy="125" r="4.5" fill="#fff"/>` +
      `<path d="M142 154 Q160 168 178 154" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="M138 160 L144 180 L152 164 Z M168 164 L176 180 L182 160 Z" fill="#fff" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M118 176 C102 196, 108 220, 128 226 M202 176 C218 196, 212 220, 192 226" fill="none" stroke="#eaf4ff" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M160 214 L160 302" stroke="#c3d8ee" stroke-width="6" opacity=".6"/>` +
      `<path d="M132 300 L132 322 M160 304 L160 326 M188 300 L188 322" stroke="${OL}" stroke-width="8" stroke-linecap="round"/>`;
    return svg(320, 340, g, defs);
  }
  if (key === 'nightmushroom') {
    const defs = lin('capG', [[0, '#8a55e0'], [0.5, '#4e2c9a'], [1, '#241344']]) + lin('capeG', [[0, '#5a2c9e'], [1, '#1e1038']]);
    const g = `<ellipse cx="160" cy="318" rx="124" ry="16" fill="#3b2a23" opacity=".16"/>` +
      `<path d="M50 220 C18 264, 24 314, 62 330 L112 304 L208 304 L258 330 C296 314, 302 264, 270 220 Z" fill="url(#capeG)" stroke="${OL}" stroke-width="9" stroke-linejoin="round"/>` +
      `<path d="M40 284 Q160 306 280 284" fill="none" stroke="#ffd166" stroke-width="8" stroke-linecap="round" opacity=".65"/>` +
      `<path d="M104 234 C94 268, 96 298, 108 320 L212 320 C224 298, 226 268, 216 234 Z" fill="#2b1a4a" stroke="${OL}" stroke-width="9"/>` +
      `<path d="M52 230 C44 152, 96 102, 160 102 C224 102, 276 152, 268 230 C232 256, 88 256, 52 230 Z" fill="url(#capG)" stroke="${OL}" stroke-width="10" stroke-linejoin="round"/>` +
      `<ellipse cx="160" cy="230" rx="100" ry="20" fill="#160b2e" opacity=".7"/>` +
      `<path d="M84 186 C96 148, 122 126, 150 116" fill="none" stroke="#b48aff" stroke-width="11" stroke-linecap="round" opacity=".5"/>` +
      /* 星纹 */
      `<path d="M110 162 L114 150 L118 162 L130 166 L118 170 L114 182 L110 170 L98 166 Z" fill="#ffe08a"/><path d="M196 142 L204 124 L212 142 L230 150 L212 158 L204 176 L196 158 L178 150 Z" fill="#ffe08a"/><path d="M224 200 L228 190 L232 200 L242 204 L232 208 L228 218 L224 208 L214 204 Z" fill="#ffe9a0"/><circle cx="156" cy="126" r="6" fill="#ffd166"/>` +
      /* 王冠 */
      crown(160, 110, 82, '#ffd166', '#9b59f5', 46) +
      `<ellipse cx="134" cy="262" rx="10" ry="14" fill="#ff6a5e"/><ellipse cx="186" cy="262" rx="10" ry="14" fill="#ff6a5e"/>` +
      `<circle cx="131" cy="257" r="4.5" fill="#fff"/><circle cx="183" cy="257" r="4.5" fill="#fff"/>` +
      `<path d="M142 292 Q160 304 178 292" fill="none" stroke="#b48aff" stroke-width="6" stroke-linecap="round"/>`;
    return svg(320, 340, g, defs);
  }
  /* boss_towerguard：星界守卫 */
  const defs = rad('coreG', [[0, '#ffffff'], [0.4, '#ffe9a0'], [0.8, '#ffb84d'], [1, '#ff7a3d']]) + lin('stoneG', [[0, '#c9d3e8'], [1, '#65749a']]);
  const g = `<ellipse cx="160" cy="318" rx="104" ry="14" fill="#3b2a23" opacity=".12"/>` +
    `<ellipse cx="160" cy="322" rx="90" ry="16" fill="#ffd166" opacity=".25"/>` +
    `<ellipse cx="160" cy="172" rx="128" ry="52" fill="none" stroke="#ffe08a" stroke-width="10" transform="rotate(-16 160 172)" opacity=".8"/>` +
    `<ellipse cx="160" cy="172" rx="104" ry="38" fill="none" stroke="#b9a4ff" stroke-width="7" transform="rotate(18 160 172)" opacity=".7"/>` +
    /* 浮空石臂 */
    `<g transform="rotate(-28 160 170)"><rect x="18" y="146" width="74" height="48" rx="18" fill="url(#stoneG)" stroke="${OL}" stroke-width="9"/><rect x="32" y="158" width="20" height="24" rx="6" fill="#8fa1c2" opacity=".8"/><circle cx="70" cy="170" r="7" fill="#ffd166"/></g>` +
    `<g transform="rotate(28 160 170)"><rect x="228" y="146" width="74" height="48" rx="18" fill="url(#stoneG)" stroke="${OL}" stroke-width="9"/><rect x="268" y="158" width="20" height="24" rx="6" fill="#8fa1c2" opacity=".8"/><circle cx="250" cy="170" r="7" fill="#ffd166"/></g>` +
    `<circle cx="160" cy="172" r="92" fill="#241b4a" stroke="${OL}" stroke-width="10"/>` +
    `<circle cx="160" cy="172" r="68" fill="url(#coreG)" stroke="${OL}" stroke-width="8"/>` +
    `<path d="M160 118 L174 158 L214 172 L174 186 L160 226 L146 186 L106 172 L146 158 Z" fill="#fff6d8" opacity=".7"/>` +
    `<circle cx="136" cy="148" r="16" fill="#fff" opacity=".55"/>` +
    `<path d="M108 236 L122 248 L108 262 L94 248 Z M212 236 L226 248 L212 262 L198 248 Z" fill="#ffe08a" stroke="${OL}" stroke-width="4"/>` +
    `<path d="M118 300 L130 318 L142 300 M178 300 L190 318 L202 300" fill="url(#stoneG)" stroke="${OL}" stroke-width="8" stroke-linejoin="round"/>`;
  return svg(320, 340, g, defs);
}

/* 同伴 8 只（160×160） */
export function petSvg(key) {
  const base = `<ellipse cx="80" cy="138" rx="44" ry="8" fill="#3b2a23" opacity=".14"/>`;
  if (key === 'miner') {
    const defs = lin('g', [[0, '#ffe7a0'], [1, '#c99a3e']]);
    return svg(160, 150, base +
      `<rect x="44" y="62" width="72" height="66" rx="26" fill="#f2d7a6" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M84 70 L110 106 L96 126 L70 120 L64 92 Z" fill="#c98a4b" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M38 68 C38 34, 58 20, 80 20 C102 20, 122 34, 122 68 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<rect x="36" y="60" width="88" height="16" rx="8" fill="#ffd166" stroke="${OL}" stroke-width="5"/>` +
      `<circle cx="80" cy="40" r="9" fill="#fff6d8" stroke="${OL}" stroke-width="4"/>` +
      `<circle cx="68" cy="90" r="5" fill="#33261f"/><circle cx="92" cy="90" r="5" fill="#33261f"/><circle cx="66" cy="88" r="1.8" fill="#fff"/>` +
      `<path d="M74 106 Q80 112 86 106" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M126 116 L150 92" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/><path d="M136 88 Q152 80 156 98 Q144 98 136 102 Z" fill="#cfdbe8" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>`, defs);
  }
  if (key === 'sprite') {
    const defs = rad('g', [[0, '#ffffff'], [0.5, '#bdf4ff'], [1, '#6fd0ff']]);
    return svg(160, 150, base +
      `<path d="M80 28 C118 28, 134 62, 126 96 C142 108, 132 132, 108 128 C98 146, 78 142, 74 128 C48 136, 34 116, 44 100 C28 78, 42 42, 80 28 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<circle cx="80" cy="84" r="36" fill="#e9fbff" opacity=".75" stroke="${OL}" stroke-width="5"/>` +
      `<path d="M60 84 C66 72, 76 68, 88 68" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>` +
      `<circle cx="68" cy="88" r="5.5" fill="#2c3e50"/><circle cx="92" cy="88" r="5.5" fill="#2c3e50"/><circle cx="66" cy="86" r="2" fill="#fff"/><circle cx="90" cy="86" r="2" fill="#fff"/>` +
      `<path d="M74 102 Q80 108 86 102" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M30 62 L20 54 M130 56 L142 46 M22 100 L10 102" stroke="#8fe0ff" stroke-width="5" stroke-linecap="round"/>`, defs);
  }
  if (key === 'fox') {
    const defs = lin('g', [[0, '#ffb35e'], [1, '#f06a2a']]);
    return svg(160, 150, base +
      `<path d="M104 104 C138 96, 150 118, 136 132 C124 140, 108 128, 108 116 Z" fill="#ff8a3d" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M128 108 C146 100, 154 112, 148 124 C140 116, 134 114, 126 116 Z" fill="#ffe08a" stroke="${OL}" stroke-width="4"/>` +
      `<path d="M46 58 L36 22 L66 46 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M114 58 L124 22 L94 46 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M48 60 L44 36 L60 48 Z" fill="#ffe9d0"/><path d="M112 60 L116 36 L100 48 Z" fill="#ffe9d0"/>` +
      `<path d="M46 72 C46 50, 62 40, 80 40 C98 40, 114 50, 114 72 C118 104, 104 132, 80 132 C56 132, 42 104, 46 72 Z" fill="url(#g)" stroke="${OL}" stroke-width="6"/>` +
      `<ellipse cx="80" cy="106" rx="24" ry="20" fill="#fff3df" stroke="${OL}" stroke-width="4"/>` +
      `<ellipse cx="64" cy="84" rx="5.5" ry="7" fill="#33261f"/><ellipse cx="96" cy="84" rx="5.5" ry="7" fill="#33261f"/><circle cx="62.5" cy="82" r="2" fill="#fff"/><circle cx="94.5" cy="82" r="2" fill="#fff"/>` +
      `<path d="M76 96 L84 96 L80 102 Z" fill="#3b2a23"/><path d="M72 108 Q80 114 88 108" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`, defs);
  }
  if (key === 'turtle') {
    const defs = lin('g', [[0, '#a6e8a6'], [1, '#3f9e68']]);
    return svg(160, 150, base +
      `<ellipse cx="82" cy="94" rx="54" ry="40" fill="url(#g)" stroke="${OL}" stroke-width="6"/>` +
      `<path d="M42 84 C56 66, 108 66, 122 84 M42 104 C58 120, 106 120, 122 104 M82 56 L82 130" fill="none" stroke="${OL}" stroke-width="4" opacity=".5"/>` +
      `<path d="M54 70 C66 58, 88 56, 102 60" fill="none" stroke="#fff" stroke-width="5" opacity=".5" stroke-linecap="round"/>` +
      `<circle cx="112" cy="108" r="24" fill="#c9f2c0" stroke="${OL}" stroke-width="6"/>` +
      `<circle cx="104" cy="104" r="5" fill="#33261f"/><circle cx="120" cy="104" r="5" fill="#33261f"/><circle cx="102.5" cy="102" r="1.8" fill="#fff"/><circle cx="118.5" cy="102" r="1.8" fill="#fff"/>` +
      `<path d="M108 116 Q112 120 116 116" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M48 122 L42 138 M94 126 L100 140 M122 124 L130 136" stroke="${OL}" stroke-width="7" stroke-linecap="round"/>` +
      `<circle cx="54" cy="96" r="14" fill="#cfdbe8" stroke="${OL}" stroke-width="5"/><path d="M50 90 Q54 86 60 88" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`, defs);
  }
  if (key === 'thunderbird') {
    const defs = lin('g', [[0, '#ffe37a'], [1, '#8f6bff']]);
    return svg(160, 150, base +
      `<path d="M26 96 C8 84, 8 102, 22 112 C10 112, 8 126, 26 124 C22 138, 42 136, 44 122 Z" fill="#ffe05a" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M126 82 C144 62, 158 58, 152 78 C148 90, 134 94, 124 96 Z" fill="url(#g)" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M50 104 C42 68, 58 42, 86 42 C114 42, 128 68, 120 102 C112 128, 92 136, 78 134 C64 132, 54 124, 50 104 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M58 78 C70 60, 88 54, 102 56" fill="none" stroke="#fff" stroke-width="5" opacity=".55" stroke-linecap="round"/>` +
      `<path d="M82 42 C72 28, 82 22, 90 32 C98 20, 108 28, 98 40 Z" fill="#ffe05a" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<ellipse cx="70" cy="84" rx="6" ry="7" fill="#33261f"/><ellipse cx="98" cy="82" rx="6" ry="7" fill="#33261f"/><circle cx="68" cy="82" r="2" fill="#fff"/><circle cx="96" cy="80" r="2" fill="#fff"/>` +
      `<path d="M74 96 L88 96 L81 110 Z" fill="#ff8a3d" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M60 128 L54 142 M88 132 L94 144 M102 122 L116 130" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>`, defs);
  }
  if (key === 'star') {
    const defs = rad('g', [[0, '#fffbe0'], [0.6, '#ffe08a'], [1, '#ffb13d']]);
    return svg(160, 150, base +
      `<circle cx="80" cy="84" r="52" fill="none" stroke="#ffe9a0" stroke-width="5" opacity=".65"/>` +
      `<path d="M80 22 L98 66 L146 68 L108 96 L120 142 L80 116 L40 142 L52 96 L14 68 L62 66 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M80 42 L90 68 L118 70 L96 86 L102 112 L80 98 L58 112 L64 86 L42 70 L70 68 Z" fill="#fffbe8" opacity=".65"/>` +
      `<ellipse cx="68" cy="86" rx="5" ry="6.5" fill="#3b2a23"/><ellipse cx="92" cy="86" rx="5" ry="6.5" fill="#3b2a23"/><circle cx="66.5" cy="84" r="1.8" fill="#fff"/><circle cx="90.5" cy="84" r="1.8" fill="#fff"/>` +
      `<path d="M74 98 Q80 104 86 98" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
      `<circle cx="22" cy="42" r="3" fill="#ffe08a"/><circle cx="140" cy="32" r="4" fill="#ffe08a"/><circle cx="134" cy="126" r="3" fill="#ffe9a0"/>`, defs);
  }
  if (key === 'oreling') {
    const defs = lin('g', [[0, '#e3f1ff'], [1, '#7f9fc9']]) + lin('oreG', [[0, '#9ff3ff'], [1, '#3f7be0']]);
    return svg(160, 150, base +
      `<path d="M52 128 L46 66 L70 44 L92 62 L112 40 L116 128 Z" fill="url(#g)" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M70 44 L74 128 M92 62 L92 128" stroke="${OL}" stroke-width="3" opacity=".3"/>` +
      `<path d="M66 94 L86 72 L104 92 L96 124 L72 122 Z" fill="url(#oreG)" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M76 90 L88 80 L96 94" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>` +
      `<ellipse cx="70" cy="106" rx="4.5" ry="6" fill="#23364f"/><ellipse cx="88" cy="108" rx="4.5" ry="6" fill="#23364f"/><circle cx="68.5" cy="104" r="1.6" fill="#fff"/><circle cx="86.5" cy="106" r="1.6" fill="#fff"/>` +
      `<path d="M96 52 L130 24 M124 20 L142 14 L136 32 Z" fill="#cfdbe8" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
      `<circle cx="36" cy="52" r="5" fill="#9ff3ff" opacity=".8"/><circle cx="138" cy="106" r="4" fill="#9ff3ff" opacity=".8"/>`, defs);
  }
  /* gardener */
  const defs = lin('g', [[0, '#d9f0a0'], [1, '#5eb54d']]);
  return svg(160, 150, base +
    `<ellipse cx="74" cy="98" rx="34" ry="38" fill="#fff1d6" stroke="${OL}" stroke-width="6"/>` +
    `<path d="M42 64 C42 38, 58 26, 74 26 C90 26, 106 38, 106 64 Z" fill="#e8c46a" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M34 64 Q74 80 114 64 L112 76 Q74 92 36 76 Z" fill="#d9a94a" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    `<circle cx="74" cy="44" r="8" fill="#8a5a2b" opacity=".8"/>` +
    `<circle cx="64" cy="100" r="5" fill="#33261f"/><circle cx="86" cy="100" r="5" fill="#33261f"/><circle cx="62.5" cy="98" r="1.8" fill="#fff"/><circle cx="84.5" cy="98" r="1.8" fill="#fff"/>` +
    `<path d="M68 114 Q74 120 80 114" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M74 54 C74 40, 84 32, 96 32 C98 44, 90 54, 74 54 Z" fill="url(#g)" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M110 88 C128 84, 136 98, 130 112 L118 114 L112 104 C106 100, 106 92, 110 88 Z" fill="#8fd3ff" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    `<path d="M128 98 L146 92" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M112 88 C116 74, 128 68, 140 70" fill="none" stroke="#8fd3ff" stroke-width="4" stroke-dasharray="3 5" stroke-linecap="round"/>`, defs);
}
