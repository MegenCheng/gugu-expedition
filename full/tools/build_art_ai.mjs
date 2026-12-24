/* v1.9 AI 美术构建（B 主体 56 张）：art_gen/processed|raw → assets/art/**（同名同 key）
 * 用法：node tools/build_art_ai.mjs [--only bg|boss|hero|avatar|enemy|pet]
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

let total = 0, lines = [];
for (const [cat, arr] of Object.entries(sizes)) {
  const kb = arr.reduce((n, x) => n + x[1], 0);
  total += kb;
  const big = arr.slice().sort((a, b) => b[1] - a[1])[0];
  lines.push(`  ${cat.padEnd(6)} ${String(arr.length).padStart(2)} 文件  ${(kb / 1024).toFixed(0).padStart(5)} KB  (最大 ${big[0]} ${(big[1] / 1024).toFixed(0)}KB)`);
}
console.log('AI 美术构建 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's 合计 ' + (total / 1024).toFixed(0) + ' KB');
console.log(lines.join('\n'));
