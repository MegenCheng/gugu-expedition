/* M4-Art 总构建：把原创 SVG 美术稿栅格化为 WebP 资产与 Android 图标
 * 用法：node tools/build_art.mjs
 * 依赖：tools/.tooling/node_modules/sharp（仅构建期使用，不进入 APK/仓库）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { HERO_CFG, heroSvg, slimeSvg, batSvg, ghostSvg, beetleSvg, bossSvg, petSvg } from './art_lib.mjs';
import { equipIcons, skillIcons, runeIcons } from './art_icons.mjs';
import { sceneSvg, appIconSvg, logoSvg, splashSvg } from './art_scenes.mjs';
import { frameIcons, emptySlotIcons, navIcons, bannerSvgs, panelSvg } from './art_ui.mjs';
import { FX_DEFS, fxStripSvg } from './art_fx.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets/art');
const req = createRequire(path.join(__dirname, '.tooling/package.json'));
const sharp = req('sharp');

function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); }
/* v1.9：164 张资产已由 AI 重绘（主体 56 + 图标/UI/品牌 96 + VFX 12；art_gen → tools/build_art_ai.mjs 输出）；
   重跑本旧矢量构建时不再覆盖这些文件（仅品质框 6 / 空槽剪影 6 仍由本脚本生成）。 */
const AI_OUT = new Set([
  ...['ch1_meadow', 'ch2_forest', 'ch3_dunes', 'ch4_frost', 'ch5_citadel', 'tower_corridor'].map(k => 'bg/' + k + '.webp'),
  ...['slimeking', 'sporeshroom', 'scorpion', 'frostyeti', 'nightmushroom', 'towerguard'].map(k => 'boss/boss_' + k + '.webp'),
  ...['novice', 'warrior', 'berserker', 'paladin', 'mage', 'elementalist', 'arcanist', 'archer', 'ranger', 'demonhunter']
    .flatMap(k => ['hero/hero_' + k + '.webp', 'hero/hero_' + k + '_attack.webp', 'avatar/avatar_' + k + '.webp']),
  ...['slime_green', 'slime_blue', 'slime_purple', 'bat', 'ghost', 'beetle'].map(k => 'enemy/' + k + '.webp'),
  ...['miner', 'sprite', 'fox', 'turtle', 'thunderbird', 'star', 'oreling', 'gardener'].map(k => 'pet/pet_' + k + '.webp'),
  /* P3：图标 84 + 导航 5 + 横幅 3 + 纸纹面板 + 品牌 3 */
  ...['t1', 't2', 't3', 't4', 'gugu', 'fire', 'thorn'].flatMap(st => ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring'].map(sl => 'equip/equip_' + st + '_' + sl + '.webp')),
  ...['smash', 'whirl', 'warcry', 'bloodwhirl', 'bloodrage', 'holyshock', 'holyshield', 'meteor', 'iceshield', 'firestorm', 'pyroblast', 'void', 'arcane', 'arrowrain', 'windstep', 'explode', 'armorpierce', 'pierce', 'huntmark', 'shieldbash', 'earthsplit', 'holysmite', 'fireball', 'lavaburst', 'arcanemissiles', 'poisonarrow', 'snipe', 'dragonbane', 'firstaid', 'fighting'].map(k => 'skill/skill_' + k + '.webp'),
  ...['keen', 'tough', 'greed', 'lethal', 'focus', 'amplify', 'bulwark', 'regen', 'thorns', 'execute', 'wick', 'hunter'].map(k => 'rune/rune_' + k + '.webp'),
  ...['dungeon', 'mine', 'manor', 'ach', 'bag'].map(k => 'ui/nav_' + k + '.webp'),
  ...['dungeon', 'mine', 'manor'].map(k => 'ui/banner_' + k + '.webp'),
  'ui/panel.webp', 'brand/app_icon_512.png', 'brand/logo.webp', 'brand/splash.webp',
  /* P4：VFX 12 组帧条 */
  ...['hit', 'crit', 'spin', 'ring', 'beam', 'meteor', 'rain', 'burst', 'shield', 'shieldbreak', 'burn', 'level'].map(k => 'fx/fx_' + k + '.webp'),
]);
async function toWebp(svgStr, file, w, h, quality, fit) {
  ensure(path.dirname(file));
  if (AI_OUT.has(path.relative(OUT, file).replace(/\\/g, '/'))) return;
  await sharp(Buffer.from(svgStr)).resize(w, h, { fit: fit || 'fill', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: quality || 90, alphaQuality: 100, smartSubsample: true }).toFile(file);
}
async function toPng(svgStr, file, w, h, fit) {
  ensure(path.dirname(file));
  if (AI_OUT.has(path.relative(OUT, file).replace(/\\/g, '/'))) return;
  await sharp(Buffer.from(svgStr)).resize(w, h, { fit: fit || 'fill', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(file);
}

const manifest = { heroes: [], heroAttacks: [], avatars: [], enemies: [], bosses: [], pets: [], equips: [], frames: [], empties: [], skills: [], runes: [], scenes: [], fx: [], nav: [], banners: [], ui: {}, brand: {} };
const t0 = Date.now();

/* 1) 英雄 10 + 头像 */
for (const key of Object.keys(HERO_CFG)) {
  const svgStr = heroSvg(key);
  const file = path.join(OUT, 'hero', `hero_${key}.webp`);
  await toWebp(svgStr, file, 420, 300, 92);
  manifest.heroes.push(`hero_${key}`);
  /* 挥击姿态（攻击/施法时切图 + 变换动画） */
  await toWebp(heroSvg(key, 'attack'), path.join(OUT, 'hero', `hero_${key}_attack.webp`), 420, 300, 92);
  manifest.heroAttacks.push(`hero_${key}_attack`);
  /* 头像：裁切头部区域（原 320×400 的 x:64..256, y:36..228） */
  const full = await sharp(Buffer.from(svgStr)).resize(560, 400).png().toBuffer();
  const crop = await sharp(full).extract({ left: 160, top: 18, width: 200, height: 200 }).resize(160, 160).png().toBuffer();
  if (!AI_OUT.has('avatar/avatar_' + key + '.webp')) {
    await sharp(crop).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(OUT, 'avatar', `avatar_${key}.webp`));
  }
  manifest.avatars.push(`avatar_${key}`);
}

/* 2) 小怪 6 */
const enemies = [['slime_green', slimeSvg(0), 240, 248], ['slime_blue', slimeSvg(1), 240, 248], ['slime_purple', slimeSvg(2), 240, 248], ['bat', batSvg(), 240, 240], ['ghost', ghostSvg(), 240, 240], ['beetle', beetleSvg(), 250, 240]];
for (const [k, s, w, h] of enemies) {
  await toWebp(s, path.join(OUT, 'enemy', `${k}.webp`), w, h, 92, 'contain');
  manifest.enemies.push(k);
}

/* 3) BOSS 6 */
for (const k of ['slimeking', 'sporeshroom', 'scorpion', 'frostyeti', 'nightmushroom', 'towerguard']) {
  await toWebp(bossSvg(k), path.join(OUT, 'boss', `boss_${k}.webp`), 320, 340, 92, 'contain');
  manifest.bosses.push(`boss_${k}`);
}

/* 4) 同伴 8 */
for (const k of ['miner', 'sprite', 'fox', 'turtle', 'thunderbird', 'star', 'oreling', 'gardener']) {
  await toWebp(petSvg(k), path.join(OUT, 'pet', `pet_${k}.webp`), 160, 150, 92, 'contain');
  manifest.pets.push(k);
}

/* 5) 装备 / 技能 / 符文图标 */
for (const it of equipIcons()) {
  await toWebp(it.svg, path.join(OUT, 'equip', `${it.key}.webp`), 128, 128, 90);
  manifest.equips.push(it.key);
}
for (const it of skillIcons()) {
  await toWebp(it.svg, path.join(OUT, 'skill', `${it.key}.webp`), 128, 128, 90);
  manifest.skills.push(it.key);
}
for (const it of runeIcons()) {
  await toWebp(it.svg, path.join(OUT, 'rune', `${it.key}.webp`), 128, 128, 90);
  manifest.runes.push(it.key);
}
for (const it of frameIcons()) {
  await toWebp(it.svg, path.join(OUT, 'equip', `${it.key}.webp`), 128, 128, 92);
  manifest.frames.push(it.key);
}
for (const it of emptySlotIcons()) {
  await toWebp(it.svg, path.join(OUT, 'equip', `${it.key}.webp`), 128, 128, 92);
  manifest.empties.push(it.key);
}

/* 6) 场景 6 */
for (const k of ['ch1_meadow', 'ch2_forest', 'ch3_dunes', 'ch4_frost', 'ch5_citadel', 'tower_corridor']) {
  await toWebp(sceneSvg(k), path.join(OUT, 'bg', `${k}.webp`), 1024, 768, 82);
  manifest.scenes.push(k);
}

/* 7) 品牌：应用图标 + 各密度 mipmap + Logo */
const appSvg = appIconSvg();
await toPng(appSvg, path.join(OUT, 'brand/app_icon_512.png'), 512, 512);
const densities = [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]];
for (const [name, size] of densities) {
  const out = path.join(ROOT, 'android/res', `mipmap-${name}`, 'ic_launcher.png');
  ensure(path.dirname(out));
  /* 桌面图标跟随 brand/app_icon_512.png（v1.9 起为 AI 重绘版；旧矢量构建不再覆盖） */
  await sharp(path.join(OUT, 'brand/app_icon_512.png')).resize(size, size).png().toFile(out);
}
await toWebp(logoSvg(), path.join(OUT, 'brand/logo.webp'), 640, 240, 92);
await toWebp(splashSvg(), path.join(OUT, 'brand/splash.webp'), 720, 1280, 84);
manifest.brand = { app_icon: 'brand/app_icon_512.png', logo: 'brand/logo.webp', splash: 'brand/splash.webp' };

/* 8) UI 套件：导航图标 / 副本横幅 / 纸艺 9-slice 面板 */
for (const it of navIcons()) {
  await toWebp(it.svg, path.join(OUT, 'ui', `${it.key}.webp`), 96, 96, 92);
  manifest.nav.push(it.key);
}
for (const it of bannerSvgs()) {
  await toWebp(it.svg, path.join(OUT, 'ui', `${it.key}.webp`), 720, 240, 86);
  manifest.banners.push(it.key);
}
await toWebp(panelSvg(), path.join(OUT, 'ui/panel.webp'), 192, 192, 92);
manifest.ui = { panel: 'ui/panel.webp' };

/* 9) VFX 序列帧条（亮度图，运行时染色） */
for (const def of FX_DEFS) {
  await toWebp(fxStripSvg(def), path.join(OUT, 'fx', `fx_${def.key}.webp`), def.size * def.n, def.size, 88);
  manifest.fx.push({ key: def.key, w: def.size, n: def.n });
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`art built in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
function dirSize(d) {
  let n = 0;
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    n += f.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return n;
}
console.log('assets/art total:', (dirSize(OUT) / 1024).toFixed(0) + ' KB');
