/* v1.9 AI 美术构建（主体 56 + P3 图标/UI/品牌 96 + P4 VFX 12 = 164 张）：art_gen/processed|p3/raw → assets/art/**（同名同 key）
 * 用法：node tools/build_art_ai.mjs [--only bg|boss|hero|avatar|enemy|pet|equip|skill|rune|ui|brand|fx]
 * 依赖：tools/.tooling/node_modules/sharp（构建期）；源图在 art_gen/（本地产物，不入库）
 * 说明：只替换 56 张主体资产；其余 121 张（技能/符文/装备图标、品质框/空槽、导航/横幅/面板、VFX、品牌）仍为原创矢量，由 build_art.mjs 生成。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = 'D:/工作/小游戏/full';
const sharp = require(path.join(ROOT, 'tools/.tooling/node_modules/sharp'));

const GEN = path.join(ROOT, 'art_gen');
const OUT = path.join(ROOT, 'assets/art');
const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : ''; })();
const t0 = Date.now();

const SCENES = {
  ch1_meadow: 'p0/raw/ch1_meadow.png', ch2_forest: 'p0/raw/ch2_forest.png',
  ch3_dunes: 'p1/raw/ch3_dunes.png', ch4_frost: 'p1/raw/ch4_frost.png', ch5_citadel: 'p1/raw/ch5_citadel.png', tower_corridor: 'p1/raw/tower_corridor.png',
};
const BOSSES = ['slimeking', 'sporeshroom', 'scorpion', 'frostyeti', 'nightmushroom', 'towerguard'];
const HEROES = ['novice', 'warrior', 'berserker', 'paladin', 'mage', 'elementalist', 'arcanist', 'archer', 'ranger', 'demonhunter'];
const ENEMIES = ['slime_green', 'slime_blue', 'slime_purple', 'bat', 'ghost', 'beetle'];
const PETS = ['miner', 'sprite', 'fox', 'turtle', 'thunderbird', 'star', 'oreling', 'gardener'];

const sizes = {};
function note(rel, bytes) { const k = rel.split('/')[0]; (sizes[k] = sizes[k] || []).push([rel, bytes]); }
function srcOf(key) {
  const f = path.join(GEN, 'processed', key + '.png');
  if (!fs.existsSync(f)) throw new Error('missing processed: ' + key);
  return f;
}

/* 裁 alpha 包围盒（阈值 12） */
async function trimAlpha(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (data[(y * W + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) throw new Error('empty alpha');
  return { buf: await sharp(buf).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer(), w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/* 透明主体：裁 bbox → 缩放 contain → 底部居中放入 W×H 画布 */
async function placeSprite(srcBuf, W, H, padX, padBtm, maxH) {
  const t = await trimAlpha(srcBuf);
  const availW = W - padX * 2, availH = Math.min(H - padBtm - 6, maxH || (H - padBtm - 6));
  const scale = Math.min(availW / t.w, availH / t.h);
  const w = Math.max(1, Math.round(t.w * scale)), h = Math.max(1, Math.round(t.h * scale));
  const resized = await sharp(t.buf).resize(w, h, { fit: 'fill' }).png().toBuffer();
  const left = Math.round((W - w) / 2), top = H - padBtm - h;
  return sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: resized, left, top }]).png().toBuffer();
}

/* 头像：从立绘（已裁 bbox）取头部区域（上半部居中方形），重采样到 160×160 透明画布 */
async function makeAvatar(key) {
  const t = await trimAlpha(fs.readFileSync(srcOf('hero_' + key)));
  const side = Math.max(8, Math.round(Math.min(t.w, t.h * 0.56)));
  const cx = Math.round(t.w / 2 - side / 2);
  const top = 0;
  const crop = await sharp(t.buf).extract({ left: Math.max(0, Math.min(t.w - side, cx)), top, width: Math.min(side, t.w), height: Math.min(side, t.h) }).png().toBuffer();
  const m = await sharp(crop).metadata();
  const s = Math.min(148 / m.width, 148 / m.height);
  const w = Math.round(m.width * s), h = Math.round(m.height * s);
  const resized = await sharp(crop).resize(w, h).png().toBuffer();
  return sharp({ create: { width: 160, height: 160, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: resized, left: Math.round((160 - w) / 2), top: Math.round((160 - h) / 2) }]).png().toBuffer();
}

async function saveWebp(buf, rel, quality, alphaQ) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf).webp({ quality, alphaQuality: alphaQ === undefined ? 100 : alphaQ, smartSubsample: true, effort: 5 }).toFile(file);
  note(rel, fs.statSync(file).size);
}

const want = (c) => !ONLY || ONLY === c;

if (want('bg')) {
  for (const [key, rel] of Object.entries(SCENES)) {
    const buf = await sharp(path.join(GEN, rel)).resize(1024, 768, { fit: 'cover' }).png().toBuffer();
    await saveWebp(buf, 'bg/' + key + '.webp', 86, 100);
  }
}
if (want('boss')) {
  for (const k of BOSSES) {
    const buf = await placeSprite(fs.readFileSync(srcOf('boss_' + k)), 320, 340, 8, 8, 316);
    await saveWebp(buf, 'boss/boss_' + k + '.webp', 90, 100);
  }
}
if (want('hero')) {
  for (const h of HEROES) {
    const idle = await placeSprite(fs.readFileSync(srcOf('hero_' + h)), 420, 300, 10, 6, 268);
    await saveWebp(idle, 'hero/hero_' + h + '.webp', 90, 100);
    const atk = await placeSprite(fs.readFileSync(srcOf('hero_' + h + '_attack')), 420, 300, 10, 6, 268);
    await saveWebp(atk, 'hero/hero_' + h + '_attack.webp', 90, 100);
  }
}
if (want('avatar')) {
  for (const h of HEROES) {
    const buf = await makeAvatar(h);
    await saveWebp(buf, 'avatar/avatar_' + h + '.webp', 92, 100);
  }
}
if (want('enemy')) {
  for (const k of ENEMIES) {
    const buf = await placeSprite(fs.readFileSync(srcOf(k)), 240, 240, 14, 10, 212);
    await saveWebp(buf, 'enemy/' + k + '.webp', 88, 100);
  }
}
if (want('pet')) {
  for (const k of PETS) {
    const buf = await placeSprite(fs.readFileSync(srcOf('pet_' + k)), 160, 150, 8, 6, 134);
    await saveWebp(buf, 'pet/pet_' + k + '.webp', 88, 100);
  }
}

/* ================= v1.9.0 P3：图标（装备 42 / 技能 30 / 符文 12）、导航 5、横幅 3、面板、品牌 3 =================
   原始图在 art_gen/p3/raw/<key>.png（2048+ 方图 / 2688×1536 横幅 / 1536×2688 竖版启动页），全部满版生成；
   图标/导航按原尺寸加圆角 alpha 遮罩；横幅取中央 3:1 带；启动页/Logo 叠加矢量标题文字（与原矢量版坐标同比例）。 */
const P3 = path.join(GEN, 'p3/raw');
function rawP3(key) {
  const f = path.join(P3, key + '.png');
  if (!fs.existsSync(f)) throw new Error('missing p3 raw: ' + key);
  return f;
}
const P3_STYLES = ['t1', 't2', 't3', 't4', 'gugu', 'fire', 'thorn'];
const P3_SLOTS = ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring'];
const P3_SKILLS = ['smash', 'whirl', 'warcry', 'bloodwhirl', 'bloodrage', 'holyshock', 'holyshield', 'meteor', 'iceshield', 'firestorm', 'pyroblast', 'void', 'arcane', 'arrowrain', 'windstep', 'explode', 'armorpierce', 'pierce', 'huntmark', 'shieldbash', 'earthsplit', 'holysmite', 'fireball', 'lavaburst', 'arcanemissiles', 'poisonarrow', 'snipe', 'dragonbane', 'firstaid', 'fighting'];
const P3_RUNES = ['keen', 'tough', 'greed', 'lethal', 'focus', 'amplify', 'bulwark', 'regen', 'thorns', 'execute', 'wick', 'hunter'];
const P3_NAV = ['dungeon', 'mine', 'manor', 'ach', 'bag'];
const P3_BANNERS = ['dungeon', 'mine', 'manor'];
const OL = '#4a3226';

async function roundMask(buf, W, H, r) {
  const svgM = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="0" y="0" width="${W}" height="${H}" rx="${r}" ry="${r}" fill="#fff"/></svg>`;
  const base = await sharp(buf).resize(W, H, { fit: 'cover' }).ensureAlpha().png().toBuffer();
  return sharp(base).composite([{ input: Buffer.from(svgM), blend: 'dest-in' }]).png().toBuffer();
}
async function p3Icon(key, outRel, q) {
  const src = await sharp(rawP3(key)).resize(256, 256, { fit: 'cover' }).png().toBuffer();
  const masked = await roundMask(src, 256, 256, 52);
  const small = await sharp(masked).resize(128, 128, { fit: 'cover' }).png().toBuffer();
  await saveWebp(small, outRel, q, 100);
}

if (want('equip')) {
  for (const st of P3_STYLES) for (const sl of P3_SLOTS) {
    const key = 'equip_' + st + '_' + sl;
    await p3Icon(key, 'equip/' + key + '.webp', 90);
  }
}
if (want('skill')) {
  for (const k of P3_SKILLS) await p3Icon('skill_' + k, 'skill/skill_' + k + '.webp', 90);
}
if (want('rune')) {
  for (const k of P3_RUNES) await p3Icon('rune_' + k, 'rune/rune_' + k + '.webp', 90);
}
if (want('ui')) {
  /* 导航 5：96×96 圆角方形徽章（原矢量 rx=24/96 → 256 画布 r=64，再缩到 96） */
  for (const k of P3_NAV) {
    const src = await sharp(rawP3('nav_' + k)).resize(256, 256, { fit: 'cover' }).png().toBuffer();
    const masked = await roundMask(src, 256, 256, 64);
    const small = await sharp(masked).resize(96, 96, { fit: 'cover' }).png().toBuffer();
    await saveWebp(small, 'ui/nav_' + k + '.webp', 90, 100);
  }
  /* 横幅 3：2688×1536 → 1440 宽 → 取中央 3:1 带 → 720×240 */
  for (const k of P3_BANNERS) {
    const wide = await sharp(rawP3('banner_' + k)).resize(1440, null, { fit: 'inside' }).png().toBuffer();
    const m = await sharp(wide).metadata();
    const bandH = Math.round(m.width / 3);
    const top = Math.round((m.height - bandH) / 2);
    const band = await sharp(wide).extract({ left: 0, top, width: m.width, height: bandH }).resize(720, 240, { fit: 'cover' }).png().toBuffer();
    await saveWebp(band, 'ui/banner_' + k + '.webp', 86, 100);
  }
  /* 纸艺 9-slice 面板 192×192：AI 纸纹 + 矢量描边/缝线/金钉（与原面板同几何，可直接替换 border-image） */
  {
    const W = 192, H = 192;
    /* AI 纸纹偏暗（内部 ≈237/226/202）；轻提亮到旧面板奶油色（≈253/248/232），保留纸纤维再叠矢量描边 */
    const tex = await sharp(rawP3('panel_paper')).resize(W, H, { fit: 'cover' }).linear([1.0, 1.0, 1.0], [17, 23, 32]).ensureAlpha().png().toBuffer();
    const rmask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="6" y="5" width="180" height="180" rx="40" fill="#fff"/></svg>`);
    const maskedTex = await sharp(tex).composite([{ input: rmask, blend: 'dest-in' }]).png().toBuffer();
    const under = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="4" y="5" width="184" height="183" rx="41" fill="#c9a97e" opacity=".5"/></svg>`);
    const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
      `<rect x="13" y="12" width="166" height="166" rx="34" fill="none" stroke="#ead6b8" stroke-width="2" stroke-dasharray="6 5"/>` +
      `<path d="M22 26 C50 12, 78 11, 104 12" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".85"/>` +
      `<circle cx="24" cy="24" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/><circle cx="168" cy="24" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/>` +
      `<circle cx="24" cy="168" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/><circle cx="168" cy="168" r="4" fill="#ffd166" stroke="#b98a3a" stroke-width="1.6"/>` +
      `</svg>`);
    const base = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: under, left: 0, top: 0 }, { input: maskedTex, left: 0, top: 0 }, { input: overlay, left: 0, top: 0 }])
      .png().toBuffer();
    const edge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="6" y="5" width="180" height="180" rx="40" fill="none" stroke="#c9a97e" stroke-width="3"/></svg>`);
    const out = await sharp(base).composite([{ input: edge, left: 0, top: 0 }]).png().toBuffer();
    await saveWebp(out, 'ui/panel.webp', 92, 100);
  }
}
if (want('brand')) {
  /* 应用图标 512 圆角（rx 112） */
  {
    const ai = await sharp(rawP3('app_icon')).resize(512, 512, { fit: 'cover' }).png().toBuffer();
    const ico = await roundMask(ai, 512, 512, 112);
    const file = path.join(OUT, 'brand/app_icon_512.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await sharp(ico).png({ compressionLevel: 9, effort: 10 }).toFile(file);
    note('brand/app_icon_512.png', fs.statSync(file).size);
  }
  /* 启动页 720×1280：AI 插画 + 矢量标题（坐标按 1080×1920 × 2/3） */
  {
    const base = await sharp(rawP3('splash')).resize(720, 1280, { fit: 'cover' }).png().toBuffer();
    const ov = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280">` +
      `<defs><linearGradient id="txt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a4d"/><stop offset="0.5" stop-color="#f5a623"/><stop offset="1" stop-color="#c97a00"/></linearGradient></defs>` +
      `<text x="360" y="980" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC','SimHei',sans-serif" font-weight="900" font-size="112" fill="url(#txt)" stroke="${OL}" stroke-width="16" paint-order="stroke" letter-spacing="7">菇菇远征</text>` +
      `<text x="360" y="1040" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="800" font-size="29" fill="#8a5a2b" letter-spacing="11">GUGU EXPEDITION</text>` +
      `<text x="360" y="1102" text-anchor="middle" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="700" font-size="25" fill="#6b5546" letter-spacing="5">离线单机 · 放置远征</text>` +
      `</svg>`);
    const out = await sharp(base).composite([{ input: ov, left: 0, top: 0 }]).png().toBuffer();
    await saveWebp(out, 'brand/splash.webp', 84, 100);
  }
  /* Logo 640×240：AI 蘑菇徽章（裁中央 90% + 圆遮罩）+ 矢量文字 */
  {
    const meta = await sharp(rawP3('logo_emblem')).metadata();
    const side = Math.round(Math.min(meta.width, meta.height) * 0.9);
    const left = Math.round((meta.width - side) / 2), top = Math.round((meta.height - side) / 2);
    const em = await sharp(rawP3('logo_emblem')).extract({ left, top, width: side, height: side }).resize(512, 512, { fit: 'fill' }).png().toBuffer();
    const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="256" r="256" fill="#fff"/></svg>`);
    const masked = await sharp(em).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer();
    const em208 = await sharp(masked).resize(208, 208).png().toBuffer();
    const txt = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240">` +
      `<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a4d"/><stop offset="0.5" stop-color="#f5a623"/><stop offset="1" stop-color="#c97a00"/></linearGradient></defs>` +
      `<text x="214" y="142" font-family="'Microsoft YaHei','PingFang SC','SimHei',sans-serif" font-weight="900" font-size="94" fill="url(#lg)" stroke="${OL}" stroke-width="13" paint-order="stroke" letter-spacing="2">菇菇远征</text>` +
      `<text x="220" y="196" font-family="'Microsoft YaHei','PingFang SC',sans-serif" font-weight="800" font-size="25" fill="#8a5a2b" letter-spacing="9">GUGU EXPEDITION</text>` +
      `</svg>`);
    const logo = await sharp({ create: { width: 640, height: 240, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: em208, left: 6, top: 16 }, { input: txt, left: 0, top: 0 }]).png().toBuffer();
    const file = path.join(OUT, 'brand/logo.webp');
    await sharp(logo).webp({ quality: 92, alphaQuality: 100, smartSubsample: true, effort: 5 }).toFile(file);
    note('brand/logo.webp', fs.statSync(file).size);
  }
}

/* ================= v1.9.2 P4：VFX 12 组帧条 =================
   原始图 art_gen/p4/raw/fx_<k>.png（ImageGen 21:9，黑底白/暖象牙发光、单行 n 等分帧）；
   按 n 等分列取中央正方形 → 去底噪 14 + 边缘 3px 清零 + 外圈 6% 羽化 → 黑底亮度转 alpha（保留白/象牙发光色）→
   缩到帧尺寸 S → 拼回 S×n 宽横条（与现版同键同尺寸，Art.fxDraw 直接可用）。 */
const P4_FX = [
  { key: 'hit', n: 6, S: 192 }, { key: 'crit', n: 8, S: 224 }, { key: 'spin', n: 8, S: 224 }, { key: 'ring', n: 8, S: 256 },
  { key: 'beam', n: 6, S: 256 }, { key: 'meteor', n: 10, S: 288 }, { key: 'rain', n: 8, S: 192 }, { key: 'burst', n: 8, S: 224 },
  { key: 'shield', n: 10, S: 256 }, { key: 'shieldbreak', n: 8, S: 192 }, { key: 'burn', n: 4, S: 128 }, { key: 'level', n: 10, S: 256 },
];
if (want('fx')) {
  for (const fx of P4_FX) {
    const rawPath = path.join(GEN, 'p4/raw', 'fx_' + fx.key + '.png');
    if (!fs.existsSync(rawPath)) throw new Error('missing p4 raw: fx_' + fx.key);
    const meta = await sharp(rawPath).metadata();
    const CH = meta.height, side = Math.min(Math.floor(meta.width / fx.n), CH);
    const cy = Math.round(CH / 2), PED = 14, SEAM = 3, EW = Math.max(4, Math.round(side * 0.06));
    const frames = [];
    for (let i = 0; i < fx.n; i++) {
      const cx = Math.round((i + 0.5) * (meta.width / fx.n));
      const left = Math.max(0, Math.min(meta.width - side, Math.round(cx - side / 2)));
      const top = Math.max(0, Math.min(meta.height - side, Math.round(cy - side / 2)));
      const { data } = await sharp(rawPath).extract({ left, top, width: side, height: side }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const rgba = Buffer.alloc(side * side * 4);
      for (let p = 0; p < side * side; p++) {
        const px = p % side, py = (p - px) / side;
        const r = data[p * 3], g = data[p * 3 + 1], b = data[p * 3 + 2];
        const mx = Math.max(r, g, b) - PED;
        const edge = Math.min(px, side - 1 - px, py, side - 1 - py);
        if (mx > 0 && edge >= SEAM) {
          let a = Math.min(255, Math.round(Math.pow(mx / (255 - PED), 0.92) * 255 * 1.05));
          if (edge < EW) { const q = (edge - SEAM) / Math.max(1, EW - SEAM); a = Math.round(a * q * q * (3 - 2 * q)); }
          /* 归一化分母与预览版一致（去底噪后的 mx），保证成品与预览观感一致 */
          rgba[p * 4] = Math.min(255, Math.round(r / mx * 255));
          rgba[p * 4 + 1] = Math.min(255, Math.round(g / mx * 255));
          rgba[p * 4 + 2] = Math.min(255, Math.round(b / mx * 255));
          rgba[p * 4 + 3] = a;
        }
      }
      frames.push(await sharp(rgba, { raw: { width: side, height: side, channels: 4 } }).resize(fx.S, fx.S, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer());
    }
    const strip = await sharp({ create: { width: fx.S * fx.n, height: fx.S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(frames.map((buf, i) => ({ input: buf, left: i * fx.S, top: 0 })))
      .webp({ quality: 84, alphaQuality: 100, smartSubsample: true, effort: 5 }).toBuffer();
    /* 直接落盘已编码的 WebP（勿再经 sharp 二次转码，避免二次有损） */
    const fxFile = path.join(OUT, 'fx', 'fx_' + fx.key + '.webp');
    fs.mkdirSync(path.dirname(fxFile), { recursive: true });
    fs.writeFileSync(fxFile, strip);
    note('fx/fx_' + fx.key + '.webp', strip.length);
  }
}

let total = 0, lines = [];
for (const [cat, arr] of Object.entries(sizes)) {
  const kb = arr.reduce((n, x) => n + x[1], 0);
  total += kb;
  const big = arr.slice().sort((a, b) => b[1] - a[1])[0];
  lines.push(`  ${cat.padEnd(6)} ${String(arr.length).padStart(2)} 文件  ${(kb / 1024).toFixed(0).padStart(5)} KB  (最大 ${big[0]} ${(big[1] / 1024).toFixed(0)}KB)`);
}
console.log('AI 美术构建 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's 合计 ' + (total / 1024).toFixed(0) + ' KB');
console.log(lines.join('\n'));
