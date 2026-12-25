// M4-Art 验收：美术资产体积/完整性、预加载、装备/技能/符文/头像图标映射、?art=0 矢量回退
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';

const DIR = 'D:/工作/小游戏/full';
const OUT = path.join(DIR, 'tools');
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9342;
mkdirSync(OUT, { recursive: true });
rmSync(path.join(OUT, 'profile-art'), { recursive: true, force: true });
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(OUT, 'profile-art'), 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });
async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const page = list.find(t => t.type === 'page'); if (page) return page; } catch {}
    await sleep(200);
  }
  throw new Error('chrome devtools not ready');
}
const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push('CONSOLE.' + m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails))); return r.result.value; }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); }
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
const ok = (cond, msg, extra) => { if (cond) { pass++; } else { fail++; console.log('FAIL', msg, extra ? JSON.stringify(extra) : ''); } };

function dirSize(d) { let n = 0; for (const f of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); n += f.isDirectory() ? dirSize(p) : statSync(p).size; } return n; }
const ART = path.join(DIR, 'assets/art');
const sizeKB = Math.round(dirSize(ART) / 1024);
ok(sizeKB <= 5500, 'assets/art 总体积 ≤ 5.5MB（实际 ' + sizeKB + ' KB）', sizeKB);
const manifest = JSON.parse(readFileSync(path.join(ART, 'manifest.json'), 'utf8'));
/* v1.9：AI 重绘的 56 张主体资产规格（尺寸/透明角/非空） */
{
  const { createRequire } = await import('node:module');
  const sharp = createRequire(import.meta.url)(path.join(DIR, 'tools/.tooling/node_modules/sharp'));
  async function specOk(dir, names, W, H, alpha) {
    for (const k of names) {
      const p = path.join(ART, dir, k + '.webp');
      if (!existsSync(p)) return false;
      const m = await sharp(p).metadata();
      if (m.width !== W || m.height !== H) return { k, w: m.width, h: m.height };
      if (alpha) {
        const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const d = b.data, w = b.info.width, h = b.info.height;
        const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => d[(y * w + x) * 4 + 3]);
        if (cs.some(a => a > 8)) return { k, corner: cs };
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 16) n++;
        if (n / (w * h) < 0.08) return { k, cover: n / (w * h) };
      }
    }
    return true;
  }
  const sp = [
    ['bg', manifest.scenes, 1024, 768, false],
    ['boss', manifest.bosses.map(k => k.replace(/^boss_/, 'boss_')), 320, 340, true],
    ['hero', manifest.heroes.concat(manifest.heroAttacks), 420, 300, true],
    ['avatar', manifest.avatars.map(k => k.replace(/^avatar_/, 'avatar_')), 160, 160, true],
    ['enemy', manifest.enemies, 240, 240, true],
    ['pet', manifest.pets.map(k => 'pet_' + k), 160, 150, true],
  ];
  let allOk = true, bad = [];
  for (const [d, names, W, H, a] of sp) {
    // 文件名：hero/hero_<k>；boss/boss_<k>；avatar/avatar_<k>；pet/pet_<k>；enemy/<k>；bg/<k>
    const fileNames = names.map(k => k);
    const r = await specOk(d, fileNames, W, H, a);
    ok(r === true, 'AI 主体 ' + d + ' ' + names.length + ' 张规格 ' + W + '×' + H + (a ? '（透明角+内容非空）' : ''), r === true ? undefined : r);
  }
}

/* v1.9 P3：AI 图标 84 + 导航 5 + 横幅 3 + 面板 + 品牌 3 规格 */
{
  const { createRequire } = await import('node:module');
  const sharp = createRequire(import.meta.url)(path.join(DIR, 'tools/.tooling/node_modules/sharp'));
  async function tileOk(dir, names, W, coverMin) {
    for (const k of names) {
      const p = path.join(ART, dir, k + '.webp');
      if (!existsSync(p)) return { k, missing: true };
      const m = await sharp(p).metadata();
      if (m.width !== W || m.height !== W) return { k, w: m.width, h: m.height };
      const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => d[(y * w + x) * 4 + 3]);
      if (cs.some(a => a > 8)) return { k, corner: cs };
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 16) n++;
      if (n / (w * h) < coverMin) return { k, cover: n / (w * h) };
    }
    return true;
  }
  const r1 = await tileOk('equip', manifest.equips, 128, 0.9);
  ok(r1 === true, 'AI 装备图标 42 张 128×128（四角透明 + 满版圆角徽章）', r1 === true ? undefined : r1);
  const r2 = await tileOk('skill', manifest.skills, 128, 0.9);
  ok(r2 === true, 'AI 技能图标 30 张 128×128（四角透明 + 满版圆角徽章）', r2 === true ? undefined : r2);
  const r3 = await tileOk('rune', manifest.runes, 128, 0.9);
  ok(r3 === true, 'AI 符文图标 12 张 128×128（四角透明 + 满版圆角徽章）', r3 === true ? undefined : r3);
  const r4 = await tileOk('ui', manifest.nav, 96, 0.88);
  ok(r4 === true, 'AI 导航图标 5 张 96×96（四角透明 + 满版圆角徽章）', r4 === true ? undefined : r4);

  /* 横幅 3 张：720×240、无透明通道（不透明满版） */
  let badB = [];
  for (const k of manifest.banners) {
    const p = path.join(ART, 'ui', k + '.webp');
    if (!existsSync(p)) { badB.push(k + ' missing'); continue; }
    const m = await sharp(p).metadata();
    if (m.width !== 720 || m.height !== 240 || m.hasAlpha) badB.push(k + ' ' + m.width + 'x' + m.height + ' a=' + m.hasAlpha);
  }
  ok(badB.length === 0, 'AI 横幅 3 张 720×240 不透明', badB);

  /* 纸艺面板 192×192：四角透明、中心不透明（9-slice border-image 48 fill） */
  {
    const p = path.join(ART, 'ui/panel.webp');
    let rp = true;
    if (!existsSync(p)) rp = { missing: true };
    else {
      const m = await sharp(p).metadata();
      const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      const c0 = Math.max(at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1));
      const ctr = at(Math.floor(w / 2), Math.floor(h / 2));
      if (m.width !== 192 || m.height !== 192 || c0 > 8 || ctr < 250) rp = { w: m.width, h: m.height, c0, ctr };
    }
    ok(rp === true, 'AI 纸纹面板 192×192（四角透明 + 中心不透明）', rp === true ? undefined : rp);
  }

  /* 品牌 3 件：应用图标 512 圆角 PNG、Logo 640×240 透明底、启动页 720×1280 不透明 */
  {
    const bad = [];
    const pa = path.join(ART, 'brand/app_icon_512.png');
    if (!existsSync(pa)) bad.push('app_icon missing');
    else {
      const m = await sharp(pa).metadata();
      const b = await sharp(pa).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      if (m.width !== 512 || m.height !== 512 || at(0, 0) > 8 || at(256, 256) < 250) bad.push('app_icon ' + m.width + 'x' + m.height + ' a00=' + at(0, 0) + ' c=' + at(256, 256));
    }
    const pl = path.join(ART, 'brand/logo.webp');
    if (!existsSync(pl)) bad.push('logo missing');
    else {
      const m = await sharp(pl).metadata();
      const b = await sharp(pl).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      if (m.width !== 640 || m.height !== 240 || at(0, 0) > 8 || at(120, 120) < 200) bad.push('logo ' + m.width + 'x' + m.height + ' a00=' + at(0, 0) + ' em=' + at(120, 120));
    }
    const ps = path.join(ART, 'brand/splash.webp');
    if (!existsSync(ps)) bad.push('splash missing');
    else {
      const m = await sharp(ps).metadata();
      if (m.width !== 720 || m.height !== 1280 || m.hasAlpha) bad.push('splash ' + m.width + 'x' + m.height + ' a=' + m.hasAlpha);
    }
    ok(bad.length === 0, 'AI 品牌：应用图标 512 圆角 / Logo 640×240 透明底 / 启动页 720×1280 不透明', bad);
  }
}

/* v1.9 P3：AI 图标 84 + 导航 5 + 横幅 3 + 面板 + 品牌 3 规格 */
{
  const { createRequire } = await import('node:module');
  const sharp = createRequire(import.meta.url)(path.join(DIR, 'tools/.tooling/node_modules/sharp'));
  async function tileOk(dir, names, W, coverMin) {
    for (const k of names) {
      const p = path.join(ART, dir, k + '.webp');
      if (!existsSync(p)) return { k, missing: true };
      const m = await sharp(p).metadata();
      if (m.width !== W || m.height !== W) return { k, w: m.width, h: m.height };
      const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => d[(y * w + x) * 4 + 3]);
      if (cs.some(a => a > 8)) return { k, corner: cs };
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 16) n++;
      if (n / (w * h) < coverMin) return { k, cover: n / (w * h) };
    }
    return true;
  }
  const r1 = await tileOk('equip', manifest.equips, 128, 0.9);
  ok(r1 === true, 'AI 装备图标 42 张 128×128（四角透明 + 满版圆角徽章）', r1 === true ? undefined : r1);
  const r2 = await tileOk('skill', manifest.skills, 128, 0.9);
  ok(r2 === true, 'AI 技能图标 30 张 128×128（四角透明 + 满版圆角徽章）', r2 === true ? undefined : r2);
  const r3 = await tileOk('rune', manifest.runes, 128, 0.9);
  ok(r3 === true, 'AI 符文图标 12 张 128×128（四角透明 + 满版圆角徽章）', r3 === true ? undefined : r3);
  const r4 = await tileOk('ui', manifest.nav, 96, 0.88);
  ok(r4 === true, 'AI 导航图标 5 张 96×96（四角透明 + 满版圆角徽章）', r4 === true ? undefined : r4);

  /* 横幅 3 张：720×240、无透明通道（不透明满版） */
  let badB = [];
  for (const k of manifest.banners) {
    const p = path.join(ART, 'ui', k + '.webp');
    if (!existsSync(p)) { badB.push(k + ' missing'); continue; }
    const m = await sharp(p).metadata();
    if (m.width !== 720 || m.height !== 240 || m.hasAlpha) badB.push(k + ' ' + m.width + 'x' + m.height + ' a=' + m.hasAlpha);
  }
  ok(badB.length === 0, 'AI 横幅 3 张 720×240 不透明', badB);

  /* 纸艺面板 192×192：四角透明、中心不透明（9-slice border-image 48 fill） */
  {
    const p = path.join(ART, 'ui/panel.webp');
    let rp = true;
    if (!existsSync(p)) rp = { missing: true };
    else {
      const m = await sharp(p).metadata();
      const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      const c0 = Math.max(at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1));
      const ctr = at(Math.floor(w / 2), Math.floor(h / 2));
      if (m.width !== 192 || m.height !== 192 || c0 > 8 || ctr < 250) rp = { w: m.width, h: m.height, c0, ctr };
    }
    ok(rp === true, 'AI 纸纹面板 192×192（四角透明 + 中心不透明）', rp === true ? undefined : rp);
  }

  /* 品牌 3 件：应用图标 512 圆角 PNG、Logo 640×240 透明底、启动页 720×1280 不透明 */
  {
    const bad = [];
    const pa = path.join(ART, 'brand/app_icon_512.png');
    if (!existsSync(pa)) bad.push('app_icon missing');
    else {
      const m = await sharp(pa).metadata();
      const b = await sharp(pa).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      if (m.width !== 512 || m.height !== 512 || at(0, 0) > 8 || at(256, 256) < 250) bad.push('app_icon ' + m.width + 'x' + m.height + ' a00=' + at(0, 0) + ' c=' + at(256, 256));
    }
    const pl = path.join(ART, 'brand/logo.webp');
    if (!existsSync(pl)) bad.push('logo missing');
    else {
      const m = await sharp(pl).metadata();
      const b = await sharp(pl).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const d = b.data, w = b.info.width, h = b.info.height;
      const at = (x, y) => d[(y * w + x) * 4 + 3];
      if (m.width !== 640 || m.height !== 240 || at(0, 0) > 8 || at(120, 120) < 200) bad.push('logo ' + m.width + 'x' + m.height + ' a00=' + at(0, 0) + ' em=' + at(120, 120));
    }
    const ps = path.join(ART, 'brand/splash.webp');
    if (!existsSync(ps)) bad.push('splash missing');
    else {
      const m = await sharp(ps).metadata();
      if (m.width !== 720 || m.height !== 1280 || m.hasAlpha) bad.push('splash ' + m.width + 'x' + m.height + ' a=' + m.hasAlpha);
    }
    ok(bad.length === 0, 'AI 品牌：应用图标 512 圆角 / Logo 640×240 透明底 / 启动页 720×1280 不透明', bad);
  }
}

/* v1.9.2 P4：VFX 12 组 AI 帧条规格（宽=S×n、高=S、透明底、四角透明、整条与每帧内容非空） */
{
  const { createRequire } = await import('node:module');
  const sharp = createRequire(import.meta.url)(path.join(DIR, 'tools/.tooling/node_modules/sharp'));
  const FXS = [['hit', 6, 192], ['crit', 8, 224], ['spin', 8, 224], ['ring', 8, 256], ['beam', 6, 256], ['meteor', 10, 288], ['rain', 8, 192], ['burst', 8, 224], ['shield', 10, 256], ['shieldbreak', 8, 192], ['burn', 4, 128], ['level', 10, 256]];
  const bad = [];
  /* 防止与 manifest.fx 定义漂移 */
  for (const [k, n, S] of FXS) {
    const mf = (manifest.fx || []).find(f => f.key === k);
    if (!mf || mf.n !== n || mf.w !== S) bad.push(k + ' manifest mismatch');
    const p = path.join(ART, 'fx', 'fx_' + k + '.webp');
    if (!existsSync(p)) { bad.push(k + ' missing'); continue; }
    const m = await sharp(p).metadata();
    if (m.width !== S * n || m.height !== S || !m.hasAlpha) { bad.push(k + ' ' + m.width + 'x' + m.height + ' a=' + m.hasAlpha); continue; }
    const b = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const d = b.data, w = b.info.width, h = b.info.height;
    const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => d[(y * w + x) * 4 + 3]);
    if (cs.some(a => a > 8)) { bad.push(k + ' corner ' + cs.join(',')); continue; }
    let avg = 0;
    for (let f = 0; f < n; f++) {
      let c = 0;
      for (let y = 0; y < h; y++) for (let x = f * S; x < f * S + S; x++) if (d[(y * w + x) * 4 + 3] > 16) c++;
      const r = c / (S * S);
      avg += r / n;
      if (r < 0.003) bad.push(k + '#' + (f + 1) + ' empty ' + r.toFixed(4));
    }
    if (avg < 0.05) bad.push(k + ' sparse ' + avg.toFixed(3));
    /* 发光色应保持白/暖象牙（近中性偏暖），不应出现高饱和彩色（染色由运行时 source-in 负责） */
    const i0 = ((h >> 1) * w + (S >> 1)) * 4;
    if (d[i0 + 2] > d[i0] + 20) bad.push(k + ' bluish core');
  }
  ok(bad.length === 0, 'AI VFX 12 组帧条规格（S×n 宽 / 透明底四角 / 每帧非空 / 白或暖象牙）', bad);
}

ok(manifest.heroes.length === 10, '10 个英雄资产');
ok(manifest.avatars.length === 10, '10 个头像资产');
ok(manifest.enemies.length === 6, '6 个小怪资产');
ok(manifest.bosses.length === 6, '6 个 BOSS 资产');
ok(manifest.pets.length === 8, '8 个同伴资产');
ok(manifest.equips.length === 42, '42 个装备图标（6 套系 × 6 部位）');
ok(manifest.skills.length === 30, '30 个技能图标');
ok(manifest.runes.length === 12, '12 个符文图标');
ok(manifest.scenes.length === 6, '6 张场景背景');
ok(manifest.heroAttacks.length === 10, '10 张英雄挥击姿态');
ok(manifest.frames.length === 6, '6 个品质框');
ok(manifest.empties.length === 6, '6 个空槽剪影');
ok(manifest.nav.length === 5, '5 个导航美术图标');
ok(manifest.banners.length === 3, '3 张副本/矿山/庄园横幅');
ok(manifest.ui && manifest.ui.panel === 'ui/panel.webp', '9-slice 纸艺弹窗面板');
ok(manifest.brand.splash === 'brand/splash.webp' && manifest.brand.logo, '启动页与 Logo');
ok(manifest.fx.length === 12 && manifest.fx.every(f => f.w >= 128 && f.n >= 4), '12 组 VFX 序列帧规格');
for (const [d, arr] of [['hero', manifest.heroes], ['avatar', manifest.avatars], ['enemy', manifest.enemies], ['boss', manifest.bosses], ['pet', manifest.pets], ['bg', manifest.scenes]]) {
  const miss = arr.filter(k => !existsSync(path.join(ART, d, (d === 'boss' ? k : d === 'bg' ? k : k) + '.webp')));
  // 目录内直接按文件名核验
  const files = readdirSync(path.join(ART, d));
  ok(files.length >= arr.length && arr.every(k => files.some(f => f.indexOf(k.replace(/^pet_/, '')) >= 0)), d + ' 目录资产齐全', { n: files.length });
}
for (const [k, n] of [['fx', 12], ['ui', 9], ['equip', 54], ['hero', 20]]) {
  const files = readdirSync(path.join(ART, k));
  ok(files.length >= n, k + ' 目录文件数 ' + files.length + ' ≥ ' + n);
  if (k === 'fx') ok(manifest.fx.every(f => files.indexOf('fx_' + f.key + '.webp') >= 0), 'VFX 帧条文件齐全');
  if (k === 'ui') ok(['nav_dungeon', 'nav_mine', 'nav_manor', 'nav_ach', 'nav_bag', 'banner_dungeon', 'banner_mine', 'banner_manor', 'panel'].every(x => files.indexOf(x + '.webp') >= 0), 'UI 套件文件齐全', files);
}
ok(existsSync(path.join(ART, 'brand/logo.webp')) && existsSync(path.join(ART, 'brand/splash.webp')), '品牌 Logo 与启动页存在');
for (const [nm, px] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  const p = path.join(DIR, 'android/res/mipmap-' + nm, 'ic_launcher.png');
  ok(existsSync(p) && statSync(p).size > 200, 'mipmap-' + nm + ' 图标存在（' + px + 'px）');
}

// 1) 正常加载：预加载完成 & 全部核心贴图就绪
await send('Page.navigate', { url: URL });
await sleep(2600);
const pre = JSON.parse(await ev(`JSON.stringify({ enabled: GG.Art.enabled, ready: GG.Art.ready, total: GG.Art.total, done: GG.Art.done, failed: GG.Art.failed, imgs: Object.keys(GG.Art.imgs).filter(function(k){ var i = GG.Art.imgs[k]; return i && i.complete && i.naturalWidth > 0; }).length, heroImg: !!GG.Art.get('hero_novice'), heroAtk: !!GG.Art.get('hero_novice_attack'), fxCount: Object.keys(GG.Art.fxDims).filter(function(k){ return GG.Art.fxHas(k); }).length, scene: GG.Art.sceneForStage(1), boss: GG.Art.bossForStage(46), tower: GG.Art.sceneForStage(120), bootGone: (function(){ var b = document.getElementById('boot'); return !b || b.style.display === 'none' || b.classList.contains('boot-done'); })(), splashOk: !!(document.querySelector('.boot-splash') && document.querySelector('.boot-splash').naturalWidth > 0), nav: Array.from(document.querySelectorAll('.nav-ico-img')).map(function(i){ return i.naturalWidth > 0; }), emptyIcons: Array.from(document.querySelectorAll('.slot.empty .s-art')).map(function(i){ return { src: i.getAttribute('src'), ok: i.naturalWidth > 0, shown: i.style.display !== 'none' }; }) })`));
ok(pre.enabled === true && pre.ready === true, '美术资源预加载完成', pre);
ok(pre.failed === 0 && pre.done === pre.total && pre.total >= 36, '核心贴图 0 失败（' + pre.done + '/' + pre.total + '）', pre);
ok(pre.imgs === pre.total && pre.heroImg, '全部核心贴图可解码（' + pre.imgs + ' 张）', pre);
ok(pre.total >= 58 && pre.heroAtk && pre.fxCount === 12, '预加载含 10 挥击姿态 + 12 组 VFX（共 ' + pre.total + ' 张）', pre);
ok(pre.bootGone && pre.splashOk, '启动页展示后自动隐藏', { bootGone: pre.bootGone, splashOk: pre.splashOk });
ok(pre.nav.length === 5 && pre.nav.every(Boolean), '5 个导航美术图标加载', pre.nav);
ok(pre.emptyIcons.length === 6 && pre.emptyIcons.every(i => i.ok && i.shown && /empty_(weapon|helmet|armor|boots|necklace|ring)\.webp$/.test(i.src)), '6 个空槽剪影图标加载', pre.emptyIcons);
ok(pre.scene === 'ch1_meadow' && pre.boss === 'scorpion' && pre.tower === 'tower_corridor', '场景/BOSS 按章节映射正确', pre);
await shot('art-01-battle.png');

// 2) 场景切换绘制 6 章 + 塔都不报错
const scenesOk = await ev(`(function(){ var s = GG.state.save, errs = []; var orig = s.stage; [1,21,41,61,81,101].forEach(function(st){ s.stage = st; GG.Battle.resize(); GG.Battle.render(); }); s.stage = orig; return errs.length === 0; })()`);
ok(scenesOk, '6 张场景逐章绘制无异常');

// 3) 界面图标：装备格/背包/技能/符文/头像
await ev(`(function(){ var s = GG.state.save; var slots = ['weapon','helmet','armor','boots','necklace','ring']; slots.forEach(function(k, i){ s.equipped[k] = { slot: k, rar: 4, ilvl: 10 + i * 12, set: i === 0 ? 2 : (i === 1 ? 3 : (i === 2 ? 1 : 0)), affixes: [], lock: 0 }; s.slotEnh[k] = 5; }); s.cls = 'elementalist'; s.level = 46; s.skills = ['fireball','lavaburst','firstaid']; s.runes = ['keen','tough','greed']; s.cleared = 40; s.bag.items = [{ slot: 'weapon', rar: 5, ilvl: 40, set: 2, affixes: [], lock: 0 }, { slot: 'helmet', rar: 2, ilvl: 12, set: 0, affixes: [], lock: 1 }]; GG.UI.renderAll(); })()`);
await sleep(400);
const slotIcons = JSON.parse(await ev(`JSON.stringify(Array.from(document.querySelectorAll('.slot .s-art')).map(function(i){ return { src: i.getAttribute('src'), shown: i.style.display !== 'none', ok: i.complete && i.naturalWidth > 0 }; }))`));
ok(slotIcons.length === 6 && slotIcons.every(i => i.shown && i.ok && /assets\/art\/equip\/equip_(gugu|fire|thorn|t[1-4])_/.test(i.src)), '装备格 6 件图标加载（含 3 套套装图标）', slotIcons.map(i => i.src));
const framesUi = JSON.parse(await ev(`JSON.stringify({ frames: Array.from(document.querySelectorAll('.slot .s-frame')).map(function(i){ return { src: i.getAttribute('src'), shown: i.style.display !== 'none', ok: i.complete && i.naturalWidth > 0 }; }), borderImg: getComputedStyle(document.getElementById('modalCard')).borderImageSource })`));
ok(framesUi.frames.length === 6 && framesUi.frames.every(i => i.shown && i.ok && /frame_[0-5]\.webp$/.test(i.src)), '装备格 6 个品质框叠加加载', framesUi.frames.map(i => i.src));
ok(/panel\.webp/.test(framesUi.borderImg), '弹窗 9-slice 纸艺面板生效', framesUi.borderImg);
await ev(`document.getElementById('btnChar').click()`); await sleep(450);
const charUi = JSON.parse(await ev(`JSON.stringify({ avatar: (document.querySelector('.char-avatar-img') || {}).src || '', avatarOk: !!(document.querySelector('.char-avatar-img') && document.querySelector('.char-avatar-img').naturalWidth > 0), skImgs: Array.from(document.querySelectorAll('.sk-art')).map(function(i){ return i.naturalWidth > 0; }), rnImgs: Array.from(document.querySelectorAll('.rn-art')).map(function(i){ return i.naturalWidth > 0; }) })`));
ok(/avatar_elementalist\.webp$/.test(charUi.avatar) && charUi.avatarOk, '人物面板职业头像已替换为美术头像', charUi.avatar);
ok(charUi.skImgs.length === 3 && charUi.skImgs.every(Boolean), '3 个技能槽显示技能图标', charUi.skImgs);
ok(charUi.rnImgs.length >= 1 && charUi.rnImgs.every(Boolean), '符文槽显示符文图标', charUi.rnImgs);
await ev(`document.getElementById('modalTitle').scrollIntoView && 0; document.getElementById('modalBody').parentElement.scrollTop = 9999;`); await sleep(200);
await shot('art-02-char-runes.png');
await ev(`document.getElementById('mOk').click()`); await sleep(250);
await ev(`document.getElementById('btnBag').click()`); await sleep(450);
const bagIcons = JSON.parse(await ev(`JSON.stringify(Array.from(document.querySelectorAll('.bag-art')).map(function(i){ return { src: i.getAttribute('src'), ok: i.naturalWidth > 0 }; }))`));
ok(bagIcons.length === 2 && bagIcons.every(i => i.ok), '背包装备行显示装备图标', bagIcons);
await shot('art-03-bag.png');
await ev(`document.getElementById('mOk').click()`); await sleep(200);
/* 横幅：副本/矿山/庄园 */
const bannerCheck = [];
for (const [btn, name] of [['btnDungeon', 'banner_dungeon'], ['btnMine', 'banner_mine'], ['btnManor', 'banner_manor']]) {
  await ev(`document.getElementById(${JSON.stringify(btn)}).click()`); await sleep(420);
  const r = JSON.parse(await ev(`(function(){ var i = document.querySelector('.m-banner img'); return JSON.stringify({ src: i ? i.getAttribute('src') : '', ok: !!(i && i.complete && i.naturalWidth > 0), title: document.getElementById('modalTitle').textContent }); })()`));
  bannerCheck.push(r);
  if (btn === 'btnDungeon') await shot('art-06-dungeon-banner.png');
  await ev(`document.getElementById('mOk').click()`); await sleep(180);
}
ok(bannerCheck.every((b, i) => b.ok && b.src.indexOf(['banner_dungeon', 'banner_mine', 'banner_manor'][i] + '.webp') >= 0), '副本/矿山/庄园横幅加载', bannerCheck);

/* VFX 序列帧：触发升级星芒并截图 */
const fxState = JSON.parse(await ev(`(function(){ GG.Battle.spawnFx('level', null, null, 0.95, '#ffe08a'); GG.Battle.spawnFx('shield', 130, 300, 0.6, '#8fd3ff'); GG.Battle.spawnFx('crit', 240, 300, 0.5, '#ffd166'); var f = GG.Battle.state.fx; return JSON.stringify({ kinds: f.map(function(x){ return x.kind; }), fxHas: Object.keys(GG.Art.fxDims).every(function(k){ return GG.Art.fxHas(k); }), sheetOk: ['fx_level', 'fx_shield', 'fx_crit'].every(function(k){ var i = GG.Art.get(k); return i && i.naturalWidth > 0; }) }); })()`));
ok(fxState.kinds.indexOf('level') >= 0 && fxState.kinds.indexOf('shield') >= 0 && fxState.kinds.indexOf('crit') >= 0 && fxState.fxHas && fxState.sheetOk, 'VFX 序列帧已触发且可绘制', fxState);
await sleep(170); await shot('art-07-fx.png');
await sleep(950);

await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
await sleep(300); await shot('art-04-small.png');
const smallOv = JSON.parse(await ev(`JSON.stringify({ sw: document.documentElement.scrollWidth, iw: innerWidth })`));
ok(smallOv.sw <= smallOv.iw + 1, '320×568 无横向溢出', smallOv);

// 4) ?art=0 回退
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: URL + '?art=0' });
await sleep(1400);
const fb = JSON.parse(await ev(`JSON.stringify({ enabled: GG.Art.enabled, ready: GG.Art.ready, imgs: Object.keys(GG.Art.imgs).length, avatar: !!document.querySelector('.char-avatar-img'), heroFallback: GG.Art.get('hero_novice') === null, navFallback: document.querySelectorAll('.nav-ico.no-art').length })`));
ok(fb.enabled === false && fb.imgs === 0 && fb.heroFallback && fb.navFallback === 5, '?art=0 禁用美术并回退矢量（导航回退文字）', fb);
await shot('art-05-fallback.png');

ok(errors.length === 0, '全程无报错', errors.slice(0, 5));
console.log(`M4-Art 验收：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
process.exit(fail ? 1 : 0);
