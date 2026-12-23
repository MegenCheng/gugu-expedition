/* M4-Art 正式 VFX 序列帧（亮度图，运行时按技能色染色 + 叠加白芯）
 * 12 组：hit / crit / spin / ring / beam / meteor / rain / burst / shield / shieldbreak / burn / level
 * 每组为水平排列的帧条：宽 = size × n，高 = size；透明底。
 */
export const FX_DEFS = [
  { key: 'hit', size: 192, n: 6 },
  { key: 'crit', size: 224, n: 8 },
  { key: 'spin', size: 224, n: 8 },
  { key: 'ring', size: 256, n: 8 },
  { key: 'beam', size: 256, n: 6 },
  { key: 'meteor', size: 288, n: 10 },
  { key: 'rain', size: 192, n: 8 },
  { key: 'burst', size: 224, n: 8 },
  { key: 'shield', size: 256, n: 10 },
  { key: 'shieldbreak', size: 192, n: 8 },
  { key: 'burn', size: 128, n: 4 },
  { key: 'level', size: 256, n: 10 }
];

const W = '#ffffff', WARM = '#fff2c8', TAU = Math.PI * 2;
const r2 = (n) => n.toFixed(1);

function star(cx, cy, n, r1, r2v, rot) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i * Math.PI / n, r = i % 2 ? r2v : r1;
    d += (i ? ' L' : 'M') + r2(cx + Math.cos(a) * r) + ' ' + r2(cy + Math.sin(a) * r);
  }
  return d + ' Z';
}
function arc(cx, cy, r, a0, a1, w) {
  const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
  const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
  return `<path d="M${r2(x0)} ${r2(y0)} A${r2(r)} ${r2(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}" fill="none" stroke="${W}" stroke-width="${r2(w)}" stroke-linecap="round"/>`;
}

function frame(kind, p, S) {
  const c = S / 2;
  if (kind === 'hit') {
    const a = -0.62 + p * 0.25, R = S * (0.2 + p * 0.22), al = (1 - p) * 0.95;
    const x0 = c + Math.cos(a) * R, y0 = c + Math.sin(a) * R;
    return `<g opacity="${al.toFixed(2)}">` +
      `<path d="M${r2(x0)} ${r2(y0)} Q${r2(c + 12)} ${r2(c - 20)} ${r2(c + R * 0.35)} ${r2(c - R * 0.55)}" fill="none" stroke="${W}" stroke-width="${r2(S * (0.11 - p * 0.07))}" stroke-linecap="round"/>` +
      `<path d="M${r2(c - R * 0.4)} ${r2(c + R * 0.45)} L${r2(c + R * 0.5)} ${r2(c - R * 0.4)}" stroke="${WARM}" stroke-width="${r2(S * 0.035)}" stroke-linecap="round" opacity=".85"/>` +
      sparkSmall(c + R * 0.35, c - R * 0.5, S * 0.06 * (1 - p * 0.4), W) +
      `<circle cx="${r2(c - 4)}" cy="${r2(c + 6)}" r="${r2(S * 0.05 * (1 - p))}" fill="${W}" opacity=".8"/></g>`;
  }
  if (kind === 'crit') {
    const al = Math.max(0, 1 - p * 1.05), R = S * (0.22 + p * 0.26);
    return `<g opacity="${al.toFixed(2)}">` +
      `<path d="${star(c, c, 12, R, R * 0.36, p * 0.4)}" fill="${W}"/>` +
      `<path d="${star(c, c, 8, R * 0.62, R * 0.22, 0.35 + p * 0.4)}" fill="${WARM}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 0.32)}" fill="#ffffff"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 0.62)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.025 * (1 - p))}"/>` +
      [0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.047 + 0.3; return `<circle cx="${r2(c + Math.cos(a) * R * 1.18)}" cy="${r2(c + Math.sin(a) * R * 1.18)}" r="${r2(S * 0.018 * (1 - p * 0.5))}" fill="${W}"/>`; }).join('') + '</g>';
  }
  if (kind === 'spin') {
    const al = Math.max(0.15, 1 - p * 0.75);
    let arcs = '';
    for (let k = 0; k < 3; k++) {
      const a0 = p * Math.PI * 2.3 + k * TAU / 3;
      arcs += arc(c, c, S * 0.34, a0, a0 + 1.35, S * 0.07 * (1 - p * 0.45)) + arc(c, c, S * 0.22, a0 + 1.3, a0 + 2.2, S * 0.04);
    }
    return `<g opacity="${al.toFixed(2)}">${arcs}<circle cx="${c}" cy="${c}" r="${r2(S * 0.07 * (1 - p))}" fill="${W}"/></g>`;
  }
  if (kind === 'ring') {
    const R = S * (0.14 + p * 0.31), al = Math.max(0, 1 - p * 0.92);
    return `<g opacity="${al.toFixed(2)}">` +
      `<circle cx="${c}" cy="${c}" r="${r2(R)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.065 * (1 - p * 0.5))}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 0.78)}" fill="none" stroke="${WARM}" stroke-width="${r2(S * 0.022)}" stroke-dasharray="6 9"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 1.08)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.018)}" opacity=".65"/>` +
      [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 0.785 + p; return `<circle cx="${r2(c + Math.cos(a) * R * 1.08)}" cy="${r2(c + Math.sin(a) * R * 1.08)}" r="${r2(S * 0.016)}" fill="${W}"/>`; }).join('') + '</g>';
  }
  if (kind === 'beam') {
    const al = Math.max(0, 1 - Math.pow(p, 2.4) * 1.05);
    const th = S * 0.11 * Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5 + 0.15) * (1 - p * 0.55);
    const y0 = c - th / 2, y1 = c + th / 2, xa = S * 0.08, xb = S * 0.92;
    const len = xa + (xb - xa) * Math.min(1, p * 4);
    return `<g opacity="${al.toFixed(2)}">` +
      `<path d="M${xa} ${c} L${r2(xa + len * 0.16)} ${r2(y0)} L${r2(len)} ${r2(y0 * 0.55 + c * 0.45)} L${r2(len - S * 0.02)} ${c} L${r2(len)} ${r2(c + (y1 - y0) * 0.55)} L${r2(xa + len * 0.16)} ${r2(y1)} Z" fill="${W}" opacity=".82"/>` +
      `<path d="M${xa + S * 0.06} ${c} L${r2(xa + len * 0.16)} ${r2(c - th * 0.22)} L${r2(len - S * 0.04)} ${c} L${r2(xa + len * 0.16)} ${r2(c + th * 0.22)} Z" fill="${WARM}"/>` +
      `<circle cx="${xa}" cy="${c}" r="${r2(S * 0.09 * (1 - p * 0.4))}" fill="${W}"/>` +
      `<circle cx="${r2(len)}" cy="${c}" r="${r2(S * 0.06 * (1 - p * 0.3))}" fill="${W}"/>` +
      [0.18, 0.34, 0.52, 0.68].map((f, i) => `<circle cx="${r2(xa + len * f)}" cy="${r2(c + (i % 2 ? 1 : -1) * th * (0.55 + i * 0.1))}" r="${r2(S * 0.018)}" fill="${W}"/>`).join('') + '</g>';
  }
  if (kind === 'meteor') {
    if (p < 0.55) {
      const q = p / 0.55, x = S * (0.82 - q * 0.32), y = S * (0.12 + q * 0.38), R = S * 0.085;
      let trail = '';
      for (let i = 1; i <= 4; i++) trail += `<circle cx="${r2(x + i * R * 0.75)}" cy="${r2(y - i * R * 0.85)}" r="${r2(R * (1 - i * 0.2))}" fill="${WARM}" opacity="${(0.5 - i * 0.08).toFixed(2)}"/>`;
      return `<g>${trail}<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(R * 1.15)}" fill="${WARM}"/><circle cx="${r2(x - R * 0.2)}" cy="${r2(y - R * 0.15)}" r="${r2(R * 0.62)}" fill="${W}"/></g>`;
    }
    const ip = (p - 0.55) / 0.45, al = Math.max(0, 1 - ip), R = S * (0.08 + ip * 0.3);
    return `<g opacity="${al.toFixed(2)}">` +
      `<path d="${star(c, c, 10, R, R * 0.42, ip * 0.5)}" fill="${WARM}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 0.45)}" fill="${W}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 1.05)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.03 * (1 - ip))}"/>` +
      [0, 1, 2, 3, 4].map(i => { const a = i * 1.256 + 0.5; return `<circle cx="${r2(c + Math.cos(a) * R * 1.25)}" cy="${r2(c + Math.sin(a) * R * 1.25)}" r="${r2(S * 0.02 * (1 - ip * 0.6))}" fill="${W}"/>`; }).join('') + '</g>';
  }
  if (kind === 'rain') {
    const al = Math.max(0, 1 - p * 0.85);
    let g = `<g opacity="${al.toFixed(2)}">`;
    for (let i = 0; i < 4; i++) {
      const q = Math.min(1, Math.max(0, p * 1.3 - i * 0.12));
      if (q <= 0) continue;
      const x = S * (0.2 + i * 0.17 + q * 0.04), y = S * (0.05 + q * 0.55);
      g += `<path d="M${r2(x + S * 0.05)} ${r2(y - S * 0.09)} L${r2(x - S * 0.03)} ${r2(y + S * 0.07)}" stroke="${W}" stroke-width="${r2(S * 0.035)}" stroke-linecap="round"/>` +
        `<path d="M${r2(x - S * 0.03)} ${r2(y + S * 0.07)} L${r2(x - S * 0.07)} ${r2(y + S * 0.02)} L${r2(x + S * 0.02)} ${r2(y + S * 0.03)} Z" fill="${W}"/>`;
      if (q > 0.86) { const ix = x - S * 0.03, iy = y + S * 0.1; g += `<circle cx="${r2(ix)}" cy="${r2(iy)}" r="${r2(S * 0.05 * (q - 0.82) / 0.18)}" fill="none" stroke="${WARM}" stroke-width="${r2(S * 0.018)}"/>`; }
    }
    return g + '</g>';
  }
  if (kind === 'burst') {
    const R = S * (0.1 + p * 0.34), al = Math.max(0, 1 - p * 0.95);
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.2, r0 = R * 0.45, r1 = R * (1 + (i % 2) * 0.16);
      rays += `<path d="M${r2(c + Math.cos(a) * r0)} ${r2(c + Math.sin(a) * r0)} L${r2(c + Math.cos(a) * r1)} ${r2(c + Math.sin(a) * r1)}" stroke="${W}" stroke-width="${r2(S * 0.034 * (1 - p * 0.5))}" stroke-linecap="round"/>`;
    }
    return `<g opacity="${al.toFixed(2)}">${rays}<circle cx="${c}" cy="${c}" r="${r2(R * 0.5)}" fill="${WARM}"/><circle cx="${c}" cy="${c}" r="${r2(R * 0.24)}" fill="${W}"/><circle cx="${c}" cy="${c}" r="${r2(R * 0.92)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.024)}"/></g>`;
  }
  if (kind === 'shield') {
    const R = S * (0.22 + Math.min(1, p * 2.2) * 0.16), al = Math.max(0.08, 1 - p * 0.8);
    const inner = Math.max(0, 1 - p * 1.4);
    let hex = '';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3;
      hex += `<path d="M${r2(c + Math.cos(a) * R * 0.72)} ${r2(c + Math.sin(a) * R * 0.72)} L${r2(c + Math.cos(a) * R * 0.72 + 12)} ${r2(c + Math.sin(a) * R * 0.72 + 10)}" stroke="${W}" stroke-width="${r2(S * 0.016)}" stroke-linecap="round" opacity=".7"/>`;
    }
    return `<g opacity="${al.toFixed(2)}">` +
      `<circle cx="${c}" cy="${c}" r="${r2(R)}" fill="${W}" opacity="${(0.08 + inner * 0.12).toFixed(2)}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.04)}"/>` +
      `<circle cx="${c}" cy="${c}" r="${r2(R * 0.85)}" fill="none" stroke="${WARM}" stroke-width="${r2(S * 0.018)}" stroke-dasharray="12 10" transform="rotate(${r2(p * 90)} ${c} ${c})"/>` +
      hex +
      [0, 1, 2, 3].map(i => { const a = i * 1.57 + p * 2; return sparkSmall(c + Math.cos(a) * R * 1.02, c + Math.sin(a) * R * 1.02, S * 0.04, W); }).join('') + '</g>';
  }
  if (kind === 'shieldbreak') {
    const R = S * (0.08 + p * 0.34), al = Math.max(0, 1 - p * 0.95);
    let sh = '';
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + 0.15, r = R * (0.75 + (i % 3) * 0.15), x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      const s = S * (0.055 - p * 0.025);
      sh += `<path d="M${r2(x)} ${r2(y - s)} L${r2(x + s)} ${r2(y + s * 0.7)} L${r2(x - s * 0.8)} ${r2(y + s * 0.5)} Z" fill="${W}" transform="rotate(${r2(a * 57 + p * 120)} ${r2(x)} ${r2(y)})" opacity="${(0.9 - p * 0.3).toFixed(2)}"/>`;
    }
    return `<g opacity="${al.toFixed(2)}"><circle cx="${c}" cy="${c}" r="${r2(R * 0.55)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.03 * (1 - p))}"/>${sh}<circle cx="${c}" cy="${c}" r="${r2(S * 0.06 * (1 - p * 0.8))}" fill="${WARM}"/></g>`;
  }
  if (kind === 'burn') {
    const q = (p + 0.01);
    return `<g>` +
      `<path d="M${c} ${r2(S * 0.86)} C${r2(c - S * 0.26)} ${r2(S * 0.64)}, ${r2(c - S * 0.12)} ${r2(S * 0.46)}, ${r2(c)} ${r2(S * 0.26 + (p % 0.5) * S * 0.08)} C${r2(c + S * 0.14)} ${r2(S * 0.42)}, ${r2(c + S * 0.3)} ${r2(S * 0.58)}, ${r2(c + S * 0.12)} ${r2(S * 0.8)} Z" fill="${W}" opacity=".9"/>` +
      `<path d="M${c} ${r2(S * 0.78)} C${r2(c - S * 0.14)} ${r2(S * 0.64)}, ${r2(c - S * 0.04)} ${r2(S * 0.52)}, ${r2(c + S * 0.02)} ${r2(S * 0.42)} C${r2(c + S * 0.1)} ${r2(S * 0.56)}, ${r2(c + S * 0.13)} ${r2(S * 0.68)}, ${r2(c + S * 0.04)} ${r2(S * 0.78)} Z" fill="${WARM}" opacity=".95"/>` +
      `<circle cx="${r2(c + (q > 0.5 ? 1 : -1) * S * 0.28)}" cy="${r2(S * 0.34)}" r="${r2(S * 0.035)}" fill="${W}" opacity=".75"/>` +
      `<circle cx="${r2(c - S * 0.24)}" cy="${r2(S * 0.5)}" r="${r2(S * 0.024)}" fill="${W}" opacity=".6"/></g>`;
  }
  /* level */
  const R = S * (0.12 + p * 0.34), al = Math.max(0, 1 - p * 0.96);
  return `<g opacity="${al.toFixed(2)}">` +
    `<path d="${star(c, c, 8, R * 0.9, R * 0.3, p * 0.4)}" fill="${WARM}"/>` +
    `<circle cx="${c}" cy="${c}" r="${r2(R * 0.5)}" fill="${W}"/>` +
    `<circle cx="${c}" cy="${c}" r="${r2(R * 1.02)}" fill="none" stroke="${W}" stroke-width="${r2(S * 0.024 * (1 - p * 0.6))}"/>` +
    `<circle cx="${c}" cy="${c}" r="${r2(R * 1.16)}" fill="none" stroke="${WARM}" stroke-width="${r2(S * 0.016)}" stroke-dasharray="5 9" transform="rotate(${r2(p * 160)} ${c} ${c})"/>` +
    [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * 0.785 + p * 1.2; return sparkSmall(c + Math.cos(a) * R * 1.16, c + Math.sin(a) * R * 1.16, S * 0.03 * (1 - p * 0.4), W); }).join('') + '</g>';
}

function sparkSmall(x, y, s, color) {
  return `<path d="M${r2(x)} ${r2(y - s)} L${r2(x + s * 0.28)} ${r2(y)} L${r2(x)} ${r2(y + s)} L${r2(x - s * 0.28)} ${r2(y)} Z" fill="${color}"/>`;
}

export function fxStripSvg(def) {
  const S = def.size, n = def.n;
  let g = '';
  for (let i = 0; i < n; i++) {
    const p = n > 1 ? i / (n - 1) : 0;
    g += `<g transform="translate(${i * S} 0)">${frame(def.key, p, S)}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S * n}" height="${S}" viewBox="0 0 ${S * n} ${S}">${g}</svg>`;
}
