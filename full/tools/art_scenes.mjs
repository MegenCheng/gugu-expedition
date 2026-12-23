/* M4-Art 场景背景（6 张 1024×768）+ 品牌资产（图标 / Logo） */
import { svg, lin, rad, OL } from './art_lib.mjs';

const W = 1024, H = 768;

function cloud(x, y, s, a) {
  return `<g opacity="${a === undefined ? 0.9 : a}" transform="translate(${x} ${y}) scale(${s})" fill="#ffffff">` +
    `<ellipse cx="0" cy="0" rx="74" ry="30"/><ellipse cx="-54" cy="10" rx="48" ry="22"/><ellipse cx="58" cy="10" rx="54" ry="24"/><ellipse cx="10" cy="-24" rx="46" ry="26"/></g>`;
}
function star4(x, y, s, c, op) {
  return `<path d="M${x} ${y - s} L${x + s * 0.28} ${y - s * 0.28} L${x + s} ${y} L${x + s * 0.28} ${y + s * 0.28} L${x} ${y + s} L${x - s * 0.28} ${y + s * 0.28} L${x - s} ${y} L${x - s * 0.28} ${y - s * 0.28} Z" fill="${c || '#fff8e0'}" opacity="${op === undefined ? 0.9 : op}"/>`;
}
function dots(seed, n, x0, x1, y0, y1, r, c, op) {
  let out = '';
  let x = seed;
  const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  for (let i = 0; i < n; i++) {
    out += `<circle cx="${(x0 + rnd() * (x1 - x0)).toFixed(1)}" cy="${(y0 + rnd() * (y1 - y0)).toFixed(1)}" r="${(r * (0.5 + rnd())).toFixed(2)}" fill="${c}" opacity="${(op * (0.5 + rnd() * 0.6)).toFixed(2)}"/>`;
  }
  return out;
}
function tuft(x, y, s, c, c2) {
  return `<path d="M${x} ${y} q${-3 * s} ${-10 * s} ${-7 * s} ${-13 * s} M${x} ${y} q${0} ${-12 * s} ${2 * s} ${-17 * s} M${x} ${y} q${5 * s} ${-7 * s} ${9 * s} ${-9 * s}" fill="none" stroke="${c}" stroke-width="${3 * s}" stroke-linecap="round"/>` +
    (c2 ? `<path d="M${x} ${y} q${-1 * s} ${-8 * s} ${-3 * s} ${-11 * s}" fill="none" stroke="${c2}" stroke-width="${2 * s}" stroke-linecap="round"/>` : '');
}
function flower(x, y, c, s) {
  s = s || 1;
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 L0 12" stroke="#3f8a45" stroke-width="2.5" stroke-linecap="round"/><circle cx="0" cy="-2" r="3" fill="${c}"/><circle cx="-4" cy="1" r="3" fill="${c}"/><circle cx="4" cy="1" r="3" fill="${c}"/><circle cx="0" cy="-2" r="1.6" fill="#ffe08a"/></g>`;
}
function tree(x, y, s, trunk, leaf, leaf2) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 0 C-5 -30, -5 -48, -8 -70 L8 -70 C5 -48, 5 -30, 7 0 Z" fill="${trunk}" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="-86" r="34" fill="${leaf}" stroke="${OL}" stroke-width="4"/><circle cx="-26" cy="-70" r="24" fill="${leaf}" stroke="${OL}" stroke-width="4"/><circle cx="26" cy="-72" r="25" fill="${leaf}" stroke="${OL}" stroke-width="4"/><circle cx="-8" cy="-102" r="20" fill="${leaf2 || leaf}" opacity=".85"/><path d="M-18 -92 C-12 -104, 0 -110, 12 -108" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".35"/></g>`;
}
function bigMushroom(x, y, s, cap, capD, stalk, glow) {
  return `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-22 0 C-14 -40, -16 -78, -26 -112 L26 -112 C16 -78, 14 -40, 22 0 Z" fill="${stalk}" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>` +
    (glow ? `<ellipse cx="0" cy="-128" rx="92" ry="36" fill="${glow}" opacity=".35"/>` : '') +
    `<path d="M-104 -106 C-98 -172, -52 -206, 0 -206 C52 -206, 98 -172, 104 -106 C66 -88, -66 -88, -104 -106 Z" fill="${cap}" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M-78 -132 C-68 -170, -36 -186, -6 -188" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity=".35"/>` +
    `<circle cx="-44" cy="-136" r="13" fill="${capD}" opacity=".8"/><circle cx="34" cy="-156" r="17" fill="${capD}" opacity=".8"/><circle cx="66" cy="-122" r="10" fill="${capD}" opacity=".8"/>` +
    `<ellipse cx="0" cy="-104" rx="88" ry="12" fill="${capD}" opacity=".45"/></g>`;
}

export function sceneSvg(key) {
  let defs = '', g = '';
  if (key === 'ch1_meadow') {
    defs = lin('sky', [[0, '#7ccbff'], [0.55, '#cdefff'], [1, '#fff3d8']]) + lin('gnd', [[0, '#9fe07a'], [0.45, '#7fd060'], [1, '#55ab45']]) + lin('hill1', [[0, '#c6efcb'], [1, '#9ddcae']]) + lin('hill2', [[0, '#9ad9a0'], [1, '#77c58a']]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    g += `<circle cx="850" cy="128" r="92" fill="#fff2b8" opacity=".45"/><circle cx="850" cy="128" r="56" fill="#ffe68a"/><circle cx="830" cy="112" r="18" fill="#fff6cc" opacity=".7"/>`;
    g += cloud(170, 120, 1.35, 0.95) + cloud(520, 78, 0.9, 0.8) + cloud(730, 196, 0.8, 0.75) + cloud(380, 210, 0.6, 0.55);
    g += `<path d="M0 520 C130 430, 260 468, 390 500 C520 532, 660 442, 800 472 C900 492, 968 456, 1024 442 L1024 768 L0 768 Z" fill="url(#hill1)"/>`;
    g += `<path d="M0 566 C150 512, 300 548, 460 560 C640 574, 790 522, 1024 552 L1024 768 L0 768 Z" fill="url(#hill2)"/>`;
    /* 风车 */
    g += `<g transform="translate(812 470)"><path d="M-30 0 C-22 -72, -16 -110, -12 -150 L12 -150 C16 -110, 22 -72, 30 0 Z" fill="#fff4de" stroke="${OL}" stroke-width="5"/><path d="M-40 -148 L0 -188 L40 -148 Z" fill="#ff8a5c" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><rect x="-12" y="-66" width="24" height="40" rx="10" fill="#b56a3a" stroke="${OL}" stroke-width="4"/><g transform="translate(0 -146)"><path d="M0 0 L-68 -52 M0 0 L62 -60 M0 0 L64 44 M0 0 L-56 58" stroke="${OL}" stroke-width="11" stroke-linecap="round"/><path d="M0 0 L-68 -52 M0 0 L62 -60 M0 0 L64 44 M0 0 L-56 58" stroke="#fff4de" stroke-width="6" stroke-linecap="round"/><circle cx="0" cy="0" r="10" fill="#ffd166" stroke="${OL}" stroke-width="4"/></g></g>`;
    /* 树与蘑菇 */
    g += tree(120, 620, 1.15, '#9a6a3c', '#63bf62', '#8fdc7c') + tree(242, 606, 0.8, '#9a6a3c', '#74cc6c', '#a3e58c') + tree(932, 610, 1.0, '#9a6a3c', '#5eb85c', '#8cd87a');
    g += bigMushroom(680, 618, 0.44, '#ff8a6a', '#ffe1c4', '#fff0d8', '#ffd166') + bigMushroom(490, 600, 0.3, '#ffd166', '#fff0c0', '#fff2dc');
    /* 草地 */
    g += `<path d="M0 610 C160 594, 332 620, 500 606 C680 592, 840 620, 1024 600 L1024 768 L0 768 Z" fill="url(#gnd)"/>`;
    g += `<path d="M0 628 C170 614, 320 636, 490 624 C700 610, 850 634, 1024 618" fill="none" stroke="#c8f0a0" stroke-width="8" opacity=".55"/>`;
    let fl = '';
    const fcols = ['#ff8fb0', '#ffe066', '#ffffff', '#b59bff', '#ff9d5c'];
    for (let i = 0; i < 22; i++) fl += flower(40 + i * 44 + (i % 3) * 11, 642 + (i % 4) * 20, fcols[i % fcols.length], 0.9 + (i % 3) * 0.15);
    g += fl;
    for (let i = 0; i < 14; i++) g += tuft(30 + i * 73, 700 + (i % 3) * 18, 1.2, '#4a9c4c', '#7fcc6f');
    g += `<ellipse cx="180" cy="690" rx="34" ry="12" fill="#c9b99a" opacity=".7"/><ellipse cx="760" cy="706" rx="46" ry="14" fill="#c9b99a" opacity=".6"/>` + dots(7, 14, 0, 1024, 0, 300, 1.4, '#ffffff', 0.5);
  } else if (key === 'ch2_forest') {
    defs = lin('sky', [[0, '#0d3a3c'], [0.45, '#1f6759'], [0.78, '#65b98d'], [1, '#c8f0b8']]) + lin('gnd', [[0, '#3d8a5e'], [0.5, '#2a6a4b'], [1, '#163c30']]) + rad('glow', [[0, '#fff8b0', 0.85], [0.5, '#ffe066', 0.35], [1, '#ffe066', 0]]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    g += `<g opacity=".14" fill="#fff6c0"><path d="M120 0 L260 0 L470 620 L270 620 Z"/><path d="M520 0 L610 0 L740 620 L610 620 Z"/><path d="M800 0 L900 0 L980 620 L850 620 Z"/></g>`;
    g += `<circle cx="760" cy="150" r="160" fill="url(#glow)"/>`;
    for (let i = 0; i < 12; i++) g += bigMushroom(70 + i * 86, 570 + (i % 3) * 18, 0.62 + (i % 4) * 0.18, i % 2 ? '#2f8b6a' : '#246f62', '#a8efc0', '#cfe8cd', i % 3 === 0 ? '#fff2a0' : '');
    g += `<path d="M0 560 C180 520, 360 560, 520 548 C700 534, 870 566, 1024 534 L1024 768 L0 768 Z" fill="#1f5547" opacity=".85"/>`;
    g += `<path d="M0 606 C190 574, 380 612, 560 596 C730 582, 900 612, 1024 590 L1024 768 L0 768 Z" fill="url(#gnd)"/>`;
    g += dots(3, 40, 80, 980, 160, 580, 3.4, '#fff6a0', 0.9);
    /* 光斑 */
    g += `<ellipse cx="250" cy="640" rx="80" ry="12" fill="#a8efc0" opacity=".35"/><ellipse cx="780" cy="660" rx="100" ry="14" fill="#a8efc0" opacity=".3"/>`;
    for (let i = 0; i < 10; i++) g += tuft(50 + i * 100, 690 + (i % 2) * 20, 1.3, '#1c4a3c', '#3f8a63');
  } else if (key === 'ch3_dunes') {
    defs = lin('sky', [[0, '#ffbf72'], [0.45, '#ffd89a'], [1, '#ffe9c4']]) + lin('dune', [[0, '#ffd28a'], [0.5, '#eea55a'], [1, '#c97a3a']]) + lin('gnd', [[0, '#f4bf72'], [0.5, '#e29a4c'], [1, '#bd7536']]) + lin('rock', [[0, '#e0794a'], [1, '#9c4428']]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    g += `<circle cx="760" cy="190" r="120" fill="#fff3c4" opacity=".55"/><circle cx="760" cy="190" r="78" fill="#ffe9a0"/>`;
    g += cloud(180, 160, 1.1, 0.5) + cloud(520, 110, 0.8, 0.45);
    g += `<path d="M0 500 L90 420 L150 440 L220 360 L280 420 L350 410 L430 468 L520 430 L620 480 L720 420 L820 470 L900 400 L1024 470 L1024 600 L0 600 Z" fill="url(#rock)"/>`;
    g += `<path d="M0 490 L90 420 L150 440 L220 360 L280 420 L320 416 L310 500 L0 520 Z" fill="#f09a67" opacity=".35"/>`;
    /* 仙人掌菇 */
    g += `<g transform="translate(182 610)"><rect x="-30" y="-190" width="60" height="190" rx="28" fill="#5fae66" stroke="${OL}" stroke-width="6"/><path d="M-30 -120 C-78 -120, -82 -150, -78 -186 C-54 -190, -44 -164, -44 -132" fill="#6fc474" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/><path d="M30 -96 C78 -96, 82 -126, 78 -160 C54 -164, 44 -138, 44 -108" fill="#6fc474" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/><path d="M-16 -176 L-16 -60 M10 -176 L10 -60" stroke="#3f8a4c" stroke-width="4" opacity=".6"/><circle cx="0" cy="-202" r="16" fill="#ff8fb0" stroke="${OL}" stroke-width="5"/></g>`;
    /* 遗迹拱门 */
    g += `<g transform="translate(560 610)"><path d="M-96 0 L-96 -150 C-96 -214, 96 -214, 96 -150 L96 0 L54 0 L54 -140 C54 -172, -54 -172, -54 -140 L-54 0 Z" fill="#e2a05c" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M-108 -160 L0 -204 L108 -160 L108 -184 L0 -230 L-108 -184 Z" fill="#d0814c" stroke="${OL}" stroke-width="6" stroke-linejoin="round"/><path d="M-70 -140 L-70 -92 M70 -140 L70 -92" stroke="#a85c30" stroke-width="5" opacity=".5"/><circle cx="0" cy="-186" r="9" fill="#ffe08a" stroke="${OL}" stroke-width="4"/></g>`;
    g += `<path d="M0 588 C160 538, 340 586, 520 568 C700 550, 860 590, 1024 562 L1024 768 L0 768 Z" fill="url(#dune)"/>`;
    g += `<path d="M0 630 C170 598, 350 632, 530 620 C720 606, 880 636, 1024 612 L1024 768 L0 768 Z" fill="url(#gnd)"/>`;
    g += `<path d="M60 650 C220 620, 380 664, 560 646 C740 628, 890 660, 1010 640" fill="none" stroke="#ffe3ae" stroke-width="7" opacity=".5"/>`;
    for (let i = 0; i < 12; i++) g += tuft(60 + i * 85, 705 + (i % 3) * 14, 1.0, '#b57634', '#f0c274');
    g += `<ellipse cx="850" cy="700" rx="40" ry="13" fill="#c08a4a" opacity=".6"/><ellipse cx="360" cy="716" rx="30" ry="10" fill="#c08a4a" opacity=".5"/>`;
  } else if (key === 'ch4_frost') {
    defs = lin('sky', [[0, '#7fbff0'], [0.45, '#bfe4ff'], [1, '#eef8ff']]) + lin('gnd', [[0, '#ffffff'], [0.45, '#e2f0fb'], [1, '#b9d7ef']]) + lin('ice', [[0, '#f6fdff'], [0.5, '#9fe0ff'], [1, '#5aa8e0']]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    /* 极光 */
    g += `<g opacity=".55" fill="none" stroke-linecap="round"><path d="M-40 170 C160 90, 320 210, 520 140 C700 78, 860 170, 1060 110" stroke="#7dffd0" stroke-width="46"/><path d="M-40 236 C170 160, 340 268, 560 206 C740 152, 880 230, 1060 176" stroke="#b79bff" stroke-width="30"/></g>`;
    g += cloud(180, 200, 1.2, 0.85) + cloud(720, 130, 1.0, 0.75) + cloud(470, 260, 0.7, 0.6);
    /* 雪山 */
    g += `<path d="M0 520 L150 350 L250 450 L380 300 L520 470 L660 340 L800 470 L930 360 L1024 460 L1024 768 L0 768 Z" fill="#d8edfb"/>`;
    g += `<path d="M380 300 L330 372 L376 360 L410 388 L452 356 L440 330 Z M660 340 L610 412 L660 392 L700 424 L724 390 Z M150 350 L110 404 L154 392 L190 418 L214 394 Z" fill="#ffffff" opacity=".95"/>`;
    /* 雪丘 */
    g += `<path d="M0 540 C180 490, 360 556, 560 534 C740 514, 900 556, 1024 522 L1024 768 L0 768 Z" fill="#e6f3fd"/>`;
    /* 冰晶树 */
    for (let i = 0; i < 7; i++) {
      const x = 70 + i * 148, s = 0.64 + (i % 3) * 0.2;
      g += `<g transform="translate(${x} 600) scale(${s})"><path d="M0 0 L0 -140" stroke="#7fa9c9" stroke-width="10" stroke-linecap="round"/><path d="M0 -50 L-56 -92 L-40 -58 L-72 -64 L-30 -24 Z" fill="url(#ice)" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M0 -82 L54 -122 L40 -86 L72 -92 L30 -54 Z" fill="url(#ice)" stroke="${OL}" stroke-width="4" stroke-linejoin="round"/><path d="M0 -128 L0 -180" stroke="#bfeaff" stroke-width="6" stroke-linecap="round"/></g>`;
    }
    /* 暖灯小屋 */
    g += `<g transform="translate(806 606)"><path d="M-74 0 L-74 -74 L74 -74 L74 0 Z" fill="#f4e4cc" stroke="${OL}" stroke-width="6"/><path d="M-96 -70 L0 -134 L96 -70 Z" fill="#fff6e6" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M-96 -70 L96 -70" stroke="#b9d7ef" stroke-width="12" stroke-linecap="round"/><rect x="-44" y="-52" width="34" height="34" rx="6" fill="#ffd166" stroke="${OL}" stroke-width="5"/><path d="M-27 -52 L-27 -18 M-44 -35 L-10 -35" stroke="${OL}" stroke-width="4"/><rect x="12" y="-52" width="30" height="52" rx="6" fill="#b5814f" stroke="${OL}" stroke-width="5"/><path d="M-20 -118 C-8 -144, 22 -144, 34 -120 C22 -126, 8 -122, -2 -108 Z" fill="#fff" opacity=".85"/></g>`;
    g += `<path d="M0 600 C180 572, 340 616, 520 600 C700 584, 880 620, 1024 594 L1024 768 L0 768 Z" fill="url(#gnd)"/>`;
    g += dots(11, 46, 20, 1004, 600, 760, 2.6, '#ffffff', 0.9);
    g += dots(5, 18, 40, 980, 80, 420, 2.4, '#ffffff', 0.8);
    for (let i = 0; i < 8; i++) g += `<path d="M${80 + i * 130} 700 l18 -10 l18 10 l-18 10 Z" fill="#d3e9f8" opacity=".8"/>`;
  } else if (key === 'ch5_citadel') {
    defs = lin('sky', [[0, '#140c30'], [0.45, '#331a5e'], [0.8, '#642e74'], [1, '#8a3d6e']]) + lin('gnd', [[0, '#3d2463'], [0.5, '#261642'], [1, '#150c28']]) + rad('moon', [[0, '#fff4c4'], [0.7, '#ffe08a'], [1, '#e0a94a']]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    g += dots(9, 70, 0, 1024, 0, 430, 2.6, '#fff4d0', 0.85);
    g += `<circle cx="790" cy="150" r="92" fill="url(#moon)"/><circle cx="790" cy="150" r="120" fill="#ffe08a" opacity=".16"/>`;
    g += `<circle cx="754" cy="126" r="16" fill="#e9bd62" opacity=".5"/><circle cx="826" cy="180" r="22" fill="#e9bd62" opacity=".4"/>`;
    /* 远塔剪影 */
    g += `<g fill="#1c1038"><path d="M80 580 L112 380 L136 380 L144 300 L164 300 L172 380 L196 380 L228 580 Z"/><path d="M500 580 L520 330 L548 330 L560 230 L584 230 L596 330 L624 330 L644 580 Z"/><path d="M820 580 L844 360 L868 360 L880 250 L904 250 L916 360 L940 360 L966 580 Z"/></g>`;
    /* 王城主堡 */
    g += `<g transform="translate(400 600)"><path d="M-150 0 L-150 -190 L-110 -190 L-110 -236 L-74 -236 L-74 -190 L-42 -190 L-42 -300 L-16 -330 L10 -300 L10 -190 L42 -190 L42 -236 L78 -236 L78 -190 L118 -190 L118 -236 L150 -236 L150 0 Z" fill="#2a1a50" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M-150 -190 L-110 -190 L-110 -214 L-150 -214 Z M-42 -300 L-16 -330 L10 -300 L10 -276 L-42 -276 Z M118 -236 L150 -236 L150 -214 L118 -214 Z" fill="#5a3a9e" opacity=".8"/></g>`;
    g += `<g fill="#ffe08a" opacity=".9"><rect x="270" y="470" width="12" height="24" rx="6"/><rect x="510" y="370" width="14" height="28" rx="7"/><rect x="828" y="470" width="12" height="22" rx="6"/></g>`;
    /* 尖塔窗 */
    g += `<g fill="#ff8a6a" opacity=".8"><path d="M384 450 l10 -18 l10 18 v26 h-20 z"/><path d="M540 450 l10 -18 l10 18 v26 h-20 z"/></g>`;
    g += bigMushroom(120, 620, 0.56, '#5a2a86', '#c79bff', '#2f1c54') + bigMushroom(900, 626, 0.66, '#4a2272', '#b98aff', '#2a184a') + bigMushroom(660, 612, 0.4, '#3d1c62', '#9a70e0', '#261440');
    g += `<path d="M0 606 C170 570, 360 616, 520 592 C700 566, 860 606, 1024 578 L1024 768 L0 768 Z" fill="url(#gnd)"/>`;
    /* 红毯 */
    g += `<path d="M420 620 L604 620 L680 768 L344 768 Z" fill="#8f2f4f" stroke="${OL}" stroke-width="6"/><path d="M446 628 L580 628 L630 754 L394 754 Z" fill="none" stroke="#ffd166" stroke-width="5" opacity=".65" stroke-dasharray="14 10"/>`;
    g += dots(17, 30, 20, 1004, 250, 700, 3, '#ff9bd0', 0.55);
    for (let i = 0; i < 8; i++) g += tuft(70 + i * 128, 706 + (i % 2) * 16, 1.1, '#1e1138', '#522e86');
  } else {
    /* tower_corridor 星界回廊 */
    defs = lin('sky', [[0, '#090a30'], [0.45, '#201962'], [0.8, '#442a9e'], [1, '#6a44c8']]) + rad('core', [[0, '#ffffff'], [0.3, '#ffe9a0'], [0.65, '#ff9f4a'], [1, '#ff7a3d', 0]]) + lin('bridge', [[0, '#7b68d8'], [0.5, '#3a2c86'], [1, '#1b1350']]);
    g += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
    g += dots(21, 110, 0, 1024, 0, 620, 2.4, '#fff4d8', 0.9);
    g += `<circle cx="512" cy="200" r="330" fill="url(#core)" opacity=".6"/>`;
    g += `<circle cx="512" cy="200" r="210" fill="none" stroke="#ffe08a" stroke-width="5" opacity=".35"/><circle cx="512" cy="200" r="280" fill="none" stroke="#b79bff" stroke-width="4" opacity=".3" stroke-dasharray="10 16"/>`;
    /* 远处塔心 */
    g += `<g transform="translate(512 260)"><path d="M0 -168 L62 -40 L42 130 L-42 130 L-62 -40 Z" fill="#2a1e6a" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/><path d="M0 -150 L40 -40 L28 110 L-28 110 L-40 -40 Z" fill="#5a44b8" opacity=".8"/><circle cx="0" cy="10" r="42" fill="url(#core)" stroke="#ffe08a" stroke-width="6"/><circle cx="0" cy="10" r="18" fill="#fffbe8"/><path d="M0 -168 L0 -216 M-52 -54 L-88 -84 M52 -54 L88 -84" stroke="#ffe08a" stroke-width="6" stroke-linecap="round"/></g>`;
    /* 星轨拱桥 */
    g += `<g opacity=".75" fill="none" stroke="#b9a4ff" stroke-width="5"><path d="M-20 380 C180 250, 360 300, 512 260 C680 300, 860 250, 1060 380"/><path d="M-20 450 C200 330, 380 380, 512 340 C680 380, 850 330, 1060 450" stroke="#6f5ac8" stroke-width="4"/></g>`;
    /* 浮空石台 */
    for (let i = 0; i < 5; i++) {
      const x = 90 + i * 210, y = 520 + (i % 2) * 26;
      g += `<g transform="translate(${x} ${y})"><path d="M-70 0 L70 0 L48 24 L10 40 L-30 34 L-58 18 Z" fill="#4a3a94" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/><path d="M-52 -8 L52 -8 L44 0 L-44 0 Z" fill="#8f7be0" stroke="${OL}" stroke-width="4"/>${star4(0, -26, 9, '#ffe08a', 0.85)}</g>`;
    }
    g += `<path d="M0 620 C190 596, 360 630, 520 616 C700 602, 860 632, 1024 606 L1024 768 L0 768 Z" fill="url(#bridge)"/>`;
    g += `<path d="M0 646 C190 624, 360 654, 520 640 C700 626, 860 652, 1024 632" fill="none" stroke="#ffe08a" stroke-width="5" opacity=".35" stroke-dasharray="18 12"/>`;
    g += dots(33, 24, 40, 984, 650, 748, 3.2, '#b9a4ff', 0.75) + dots(4, 12, 100, 920, 660, 720, 4, '#ffe08a', 0.6);
  }
  return svg(W, H, g, defs);
}

export function appIconSvg() {
  const defs = lin('bg', [[0, '#bfe9ff'], [0.55, '#fff3d8'], [1, '#ffe0a8']]) + rad('sun', [[0, '#fffbe0'], [1, '#ffe08a', 0]]) + lin('grass', [[0, '#9fe07a'], [1, '#5eb54d']]);
  const g = `<rect width="512" height="512" rx="112" fill="url(#bg)"/>` +
    `<circle cx="256" cy="210" r="190" fill="url(#sun)"/>` +
    cloud(120, 130, 1.1, 0.9) + cloud(400, 180, 0.9, 0.85) +
    /* 草地 */
    `<path d="M0 370 C110 340, 220 372, 330 356 C410 344, 470 360, 512 350 L512 512 L0 512 Z" fill="url(#grass)"/>` +
    `<path d="M0 384 C120 358, 230 386, 340 372 C420 362, 474 376, 512 366" fill="none" stroke="#c8f0a0" stroke-width="10" opacity=".6"/>` +
    /* 主角菌菇（大头） */
    `<ellipse cx="250" cy="452" rx="150" ry="22" fill="#2f6a3a" opacity=".22"/>` +
    `<path d="M174 436 C166 380, 172 336, 186 300 L314 300 C328 336, 334 380, 326 436 C296 454, 204 454, 174 436 Z" fill="#fff1d6" stroke="${OL}" stroke-width="14" stroke-linejoin="round"/>` +
    `<path d="M198 336 C222 350, 284 350, 304 334" fill="none" stroke="#ffd166" stroke-width="26" stroke-linecap="round"/>` +
    `<path d="M208 386 L208 430 M292 386 L292 430" stroke="#e8cfa6" stroke-width="10" stroke-linecap="round"/>` +
    `<path d="M92 300 C104 148, 200 86, 256 86 C312 86, 408 148, 420 300 C344 342, 168 342, 92 300 Z" fill="#ff6a5c" stroke="${OL}" stroke-width="14" stroke-linejoin="round"/>` +
    `<path d="M132 236 C150 156, 206 122, 252 118" fill="none" stroke="#ffffff" stroke-width="18" stroke-linecap="round" opacity=".4"/>` +
    `<circle cx="166" cy="244" r="24" fill="#fff4e0" stroke="${OL}" stroke-width="7"/><circle cx="335" cy="230" r="30" fill="#fff4e0" stroke="${OL}" stroke-width="7"/><circle cx="368" cy="278" r="18" fill="#fff4e0" stroke="${OL}" stroke-width="7"/><circle cx="250" cy="296" r="13" fill="#fff4e0" stroke="${OL}" stroke-width="6"/><circle cx="118" cy="296" r="15" fill="#fff4e0" stroke="${OL}" stroke-width="6"/>` +
    /* 脸 */
    `<ellipse cx="212" cy="376" rx="18" ry="24" fill="#3b2a23"/><ellipse cx="288" cy="376" rx="18" ry="24" fill="#3b2a23"/>` +
    `<circle cx="205" cy="366" r="7" fill="#ffffff"/><circle cx="281" cy="366" r="7" fill="#ffffff"/>` +
    `<ellipse cx="170" cy="408" rx="22" ry="12" fill="#ff8f8a" opacity=".55"/><ellipse cx="332" cy="408" rx="22" ry="12" fill="#ff8f8a" opacity=".55"/>` +
    `<path d="M236 410 Q250 426 264 410" fill="none" stroke="${OL}" stroke-width="10" stroke-linecap="round"/>` +
    /* 小史莱姆 */
    `<path d="M96 470 C96 424, 132 402, 160 402 C188 402, 224 424, 224 470 C190 484, 130 484, 96 470 Z" fill="#72d66c" stroke="${OL}" stroke-width="11" stroke-linejoin="round"/>` +
    `<ellipse cx="140" cy="430" rx="18" ry="10" fill="#fff" opacity=".45" transform="rotate(-20 140 430)"/>` +
    `<circle cx="140" cy="448" r="8" fill="#33261f"/><circle cx="174" cy="448" r="8" fill="#33261f"/><circle cx="137" cy="445" r="3" fill="#fff"/><circle cx="171" cy="445" r="3" fill="#fff"/>` +
    `<path d="M148 464 Q158 472 168 464" fill="none" stroke="${OL}" stroke-width="6" stroke-linecap="round"/>` +
    /* 星点 */
    star4(424, 108, 20, '#ffe08a', 0.95) + star4(78, 180, 13, '#ffffff', 0.9) + star4(448, 330, 12, '#ffe08a', 0.85);
  return svg(512, 512, g, defs);
}

export function logoSvg() {
  const defs = lin('txt', [[0, '#ff8a4d'], [0.5, '#f5a623'], [1, '#c97a00']]) + lin('cap', [[0, '#ff8a6a'], [1, '#d9443e']]);
  /* 640×240：左蘑菇徽记 + 文字（用系统黑体，作为图形字标题使用） */
  const g = `<g transform="translate(78 126)">` +
    `<ellipse cx="0" cy="86" rx="56" ry="10" fill="#3b2a23" opacity=".15"/>` +
    `<path d="M-26 82 C-22 50, -22 28, -14 10 L14 10 C22 28, 22 50, 26 82 C14 90, -14 90, -26 82 Z" fill="#fff1d6" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M-64 14 C-58 -46, -26 -72, 0 -72 C26 -72, 58 -46, 64 14 C44 28, -44 28, -64 14 Z" fill="url(#cap)" stroke="${OL}" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M-44 -16 C-36 -48, -14 -60, 4 -62" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".45"/>` +
    `<circle cx="-30" cy="-8" r="10" fill="#fff4e0" stroke="${OL}" stroke-width="4"/><circle cx="26" cy="-22" r="12" fill="#fff4e0" stroke="${OL}" stroke-width="4"/><circle cx="44" cy="2" r="7" fill="#fff4e0" stroke="${OL}" stroke-width="4"/>` +
    `<ellipse cx="-12" cy="42" rx="6" ry="8" fill="#3b2a23"/><ellipse cx="12" cy="42" rx="6" ry="8" fill="#3b2a23"/><circle cx="-14" cy="39" r="2.2" fill="#fff"/><circle cx="10" cy="39" r="2.2" fill="#fff"/>` +
    `<path d="M-5 54 Q0 59 5 54" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M-36 6 Q0 20 36 6" fill="none" stroke="#ffd166" stroke-width="7" stroke-linecap="round"/>` +
    `</g>` +
    `<text x="150" y="148" font-family="'Microsoft YaHei','PingFang SC','SimHei',sans-serif" font-weight="900" font-size="104" fill="url(#txt)" stroke="${OL}" stroke-width="14" paint-order="stroke" letter-spacing="4">菇菇远征</text>` +
    `<text x="156" y="204" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="800" font-size="28" fill="#8a5a2b" letter-spacing="10">GUGU EXPEDITION</text>`;
  return svg(640, 240, g, defs);
}

/* 启动页 1080×1920（9:16，引导层 cover 展示） */
export function splashSvg() {
  const W2 = 1080, H2 = 1920;
  const defs = lin('sky', [[0, '#79c9ff'], [0.5, '#cdeeff'], [1, '#fff1d2']]) +
    rad('sun', [[0, '#fffbe0', 0.95], [0.5, '#ffe08a', 0.6], [1, '#ffe08a', 0]]) +
    lin('gnd', [[0, '#a6e37f'], [0.5, '#7fce62'], [1, '#4ea344']]) +
    lin('txt', [[0, '#ff8a4d'], [0.5, '#f5a623'], [1, '#c97a00']]) +
    lin('cap', [[0, '#ff8a6c'], [1, '#d9443e']]);
  let g = `<rect width="${W2}" height="${H2}" fill="url(#sky)"/>`;
  g += `<circle cx="790" cy="420" r="330" fill="url(#sun)"/><circle cx="790" cy="420" r="128" fill="#ffe9a0"/><circle cx="750" cy="378" r="40" fill="#fff6cc" opacity=".7"/>`;
  g += cloud(210, 300, 2.6, 0.95) + cloud(820, 210, 2.0, 0.9) + cloud(520, 470, 1.5, 0.8) + cloud(920, 680, 1.7, 0.7);
  g += `<path d="M0 1180 C190 1050, 380 1120, 560 1070 C740 1020, 900 1110, 1080 1040 L1080 1920 L0 1920 Z" fill="#c8edc6"/>`;
  g += `<path d="M0 1280 C200 1180, 420 1250, 640 1200 C820 1160, 950 1240, 1080 1190 L1080 1920 L0 1920 Z" fill="#a4dd9a"/>`;
  g += bigMushroom(170, 1300, 1.25, '#ffd166', '#fff0c0', '#fff2dc', '#ffd166') + bigMushroom(920, 1340, 1.5, '#8f6bff', '#d7c4ff', '#e8ddff', '#b28cff');
  g += `<path d="M0 1380 C240 1310, 480 1370, 720 1340 C880 1320, 990 1350, 1080 1320 L1080 1920 L0 1920 Z" fill="url(#gnd)"/>`;
  /* 主角大头 */
  g += `<ellipse cx="540" cy="1200" rx="280" ry="46" fill="#2f6a3a" opacity=".22"/>`;
  g += `<path d="M388 1160 C372 1010, 386 900, 414 800 L666 800 C694 900, 708 1010, 692 1160 C630 1200, 450 1200, 388 1160 Z" fill="#fff1d6" stroke="${OL}" stroke-width="26" stroke-linejoin="round"/>`;
  g += `<path d="M430 910 C490 944, 590 944, 650 910" fill="none" stroke="#ffd166" stroke-width="50" stroke-linecap="round"/>`;
  g += `<path d="M468 1010 L468 1128 M612 1010 L612 1128" stroke="#e8cfa6" stroke-width="18" stroke-linecap="round"/>`;
  g += `<path d="M242 792 C264 510, 420 388, 540 388 C660 388, 816 510, 838 792 C650 880, 430 880, 242 792 Z" fill="url(#cap)" stroke="${OL}" stroke-width="28" stroke-linejoin="round"/>`;
  g += `<path d="M318 644 C344 500, 442 442, 522 434" fill="none" stroke="#ffffff" stroke-width="34" stroke-linecap="round" opacity=".4"/>`;
  [[-0.3, 0.42, 52], [0.14, 0.68, 66], [0.33, 0.38, 40], [-0.05, 0.24, 32], [-0.44, 0.22, 34]].forEach(s => {
    g += `<circle cx="${540 + s[0] * 560}" cy="${792 - s[1] * 404}" r="${s[2]}" fill="#fff4e0" stroke="${OL}" stroke-width="14"/>`;
  });
  g += `<ellipse cx="448" cy="974" rx="40" ry="54" fill="#3b2a23"/><ellipse cx="632" cy="974" rx="40" ry="54" fill="#3b2a23"/>`;
  g += `<circle cx="432" cy="952" r="16" fill="#fff"/><circle cx="616" cy="952" r="16" fill="#fff"/>`;
  g += `<ellipse cx="360" cy="1048" rx="48" ry="26" fill="#ff8f8a" opacity=".5"/><ellipse cx="720" cy="1048" rx="48" ry="26" fill="#ff8f8a" opacity=".5"/>`;
  g += `<path d="M496 1052 Q540 1090 584 1052" fill="none" stroke="${OL}" stroke-width="22" stroke-linecap="round"/>`;
  /* 小跟班 */
  g += `<path d="M150 1168 C150 1070, 226 1022, 292 1022 C358 1022, 434 1070, 434 1168 C352 1200, 232 1200, 150 1168 Z" fill="#72d66c" stroke="${OL}" stroke-width="20" stroke-linejoin="round"/>` +
    `<ellipse cx="246" cy="1084" rx="40" ry="22" fill="#fff" opacity=".45" transform="rotate(-20 246 1084)"/>` +
    `<circle cx="248" cy="1120" r="17" fill="#33261f"/><circle cx="340" cy="1120" r="17" fill="#33261f"/><circle cx="242" cy="1112" r="6" fill="#fff"/><circle cx="334" cy="1112" r="6" fill="#fff"/>` +
    `<path d="M270 1158 Q294 1176 318 1158" fill="none" stroke="${OL}" stroke-width="12" stroke-linecap="round"/>`;
  g += star4(160, 560, 34, '#ffe08a', 0.95) + star4(914, 890, 26, '#ffffff', 0.9) + star4(280, 330, 18, '#ffffff', 0.85) + star4(880, 480, 16, '#ffe08a', 0.9);
  /* 标题 */
  g += `<text x="540" y="1470" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC','SimHei',sans-serif" font-weight="900" font-size="168" fill="url(#txt)" stroke="${OL}" stroke-width="24" paint-order="stroke" letter-spacing="10">菇菇远征</text>`;
  g += `<text x="540" y="1556" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="800" font-size="44" fill="#8a5a2b" letter-spacing="16">GUGU EXPEDITION</text>`;
  g += `<text x="540" y="1650" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="700" font-size="38" fill="#6b5546" letter-spacing="8">离线单机 · 放置远征</text>`;
  /* 底部草丛/花 */
  for (let i = 0; i < 9; i++) g += tuft(60 + i * 122, 1840 - (i % 2) * 26, 3.2, '#3f8a45', '#6cc062');
  for (let i = 0; i < 8; i++) g += flower(90 + i * 128, 1778 + (i % 3) * 22, ['#ff8fb0', '#ffe066', '#ffffff', '#b59bff'][i % 4], 3.4);
  return svg(W2, H2, g, defs);
}
