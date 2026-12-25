// M4.6 / v1.8 端到端验收：关卡词缀 · 首领机制 · 副本试炼（存档 v6 / GUGU6）
// 覆盖：词缀 HUD/横幅/再生/迟缓/荆棘甲/双生分裂、4 类试炼全流程、限制试炼三限制、
//       次数与恢复、结算弹窗与再来一次、GUGU6 导出导入与 GUGU5 迁移、刷新保留、三档视口布局、?art=0 回退
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { rmSync, writeFileSync } from 'node:fs';
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
const DIR = 'D:/工作/小游戏/full';
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9352;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m46');
rmSync(PROFILE, { recursive: true, force: true });

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + PORT, '--user-data-dir=' + PROFILE, 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });
async function getTarget() { for (let i = 0; i < 70; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(200); } throw new Error('no chrome target'); }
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
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails))); return r.result.value; }
async function js(expr) { return JSON.parse(await ev('JSON.stringify(' + expr + ')')); }
async function click(sel) { await ev(`(function(){ var el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ${sel.replace(/'/g, '')}'); el.click(); })()`); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); }
async function loadSeed(obj, wait = 1000) {
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(obj))})}catch(e){}` });
  await send('Page.navigate', { url: URL });
  await sleep(wait);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await sleep(300);
}
async function reload(wait = 1000) { await send('Page.navigate', { url: URL }); await sleep(wait); }

/* 通用：HUD 元素矩形与两两重叠检查 */
const rectExpr = `(function(){
  var ids = [['stage','.stage-chip'],['lv','.lv-chip'],['burst','#btnBurst'],['speed','#btnSpeed'],['quit','#btnQuit'],['evolve','#btnEvolve'],['score','#chScore'],['affix','#stageAffix']];
  var rect = function(sel){ var e = document.querySelector(sel); if (!e || e.classList.contains('hidden')) return null; var r = e.getBoundingClientRect(); var cs = getComputedStyle(e); if (cs.display === 'none') return null; return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:Math.round(r.width),h:Math.round(r.height)}; };
  var out = {}; ids.forEach(function(p){ out[p[0]] = rect(p[1]); });
  var keys = ['stage','lv','burst','speed','quit','evolve'];
  var pairs = [];
  var hit = function(a,b){ return !!(a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5); };
  for (var i = 0; i < keys.length; i++) for (var j = i + 1; j < keys.length; j++) if (hit(out[keys[i]], out[keys[j]])) pairs.push(keys[i] + '×' + keys[j]);
  /* 子行（词缀 / 计分）不得超出所在 .stage-chip 容器，且互不重叠 */
  ['affix','score'].forEach(function(k){
    var c = out[k], s = out.stage;
    if (c && s && (c.l < s.l - 0.5 || c.r > s.r + 0.5 || c.t < s.t - 0.5 || c.b > s.b + 0.5)) pairs.push(k + '∉stage');
  });
  if (hit(out.affix, out.score)) pairs.push('affix×score');
  var bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5)) bad.push(el.id || el.className || el.tagName); });
  out.overlap = pairs; out.overflow = [...new Set(bad)].slice(0, 6);
  out.battle = (function(){ var b = document.getElementById('battle').getBoundingClientRect(); return {h: Math.round(b.height), w: Math.round(b.width)}; })();
  return out;
})()`;
/* 清场：停掉自然刷怪与残血残留，便于构造精确场景 */
const calmExpr = `(function(){
  var B = GG.Battle.state;
  B.enemies = []; B.shots = []; B.spawnIdx = 0; B.spawnTimer = 99; B.phase = 'fight'; B.banner = null;
  B.hero.hp = GG.state.stats.hp; B.hero.buff = null; B.hero.shield = 0; B.hero.shieldT = 0;
  return true;
})()`;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

function baseSave(stage, extra) {
  const s = L.newSave(Date.now());
  s.guideStep = 9; s.sound = false; s.music = false; s.fast = false;
  s.level = 45; s.cls = 'warrior';
  s.stage = stage; s.cleared = stage - 1; s.bestStage = stage; s.kills = 0;
  s.gold = 50000; s.lampLv = 12; s.oil = 60; s.books = 10;
  s.skills = ['whirl', 'warcry', 'shieldbash'];
  s.runes = ['keen', 'tough', ''];
  s.companions.unlocked = ['miner', 'sprite']; s.companions.team = ['miner', 'sprite'];
  for (const sl of D.SLOTS) { s.slotEnh[sl.key] = 3; s.equipped[sl.key] = { slot: sl.key, rar: 3, ilvl: stage, set: 1, affixes: [{ k: 'atk', v: 8 }], lock: 0 }; }
  if (extra) Object.assign(s, extra);
  return s;
}

/* ============================================================
 * 1) 词缀：HUD / 点击说明 / 开战横幅（11 关 regen、12 关 slow、45 关 BOSS twin）
 * ============================================================ */
await loadSeed(baseSave(11));
await sleep(300);
let aff = await js(`(function(){ var a = stageAffix, r = a.getBoundingClientRect(); return { hidden: a.classList.contains('hidden'), txt: a.innerText.replace(/\\n/g,' '), desc: a._desc || '', h: Math.round(r.height), glyph: (a.querySelector('.af-g')||{}).textContent || '', bg: (a.querySelector('.af-g')||{}).style.background || '', banner: GG.Battle.state.banner ? (GG.Battle.state.banner.text + '|' + GG.Battle.state.banner.sub) : '' }; })()`);
ok(!aff.hidden && aff.txt.indexOf('再生') >= 0 && aff.txt.indexOf('每5秒回2%') >= 0 && aff.glyph === '生', '11 关 HUD 词缀行：再生 徽记「生」+ 短文案', aff);
ok(aff.bg.replace(/\s/g, '') === 'rgb(63,174,90)' || aff.bg.replace(/\s/g, '') === '#3fae5a', '再生徽记颜色 #3fae5a', aff.bg);
ok(aff.desc.indexOf('再生') >= 0 && aff.desc.indexOf('每 5 秒回复 2%') >= 0, '词缀行 _desc 存完整说明', aff.desc);
ok(aff.banner.indexOf('词缀·再生') >= 0 && aff.banner.indexOf('每 5 秒回复 2%') >= 0, '开战横幅副标题含词缀完整说明', aff.banner);
await shot('m46-01-affix-regen.png');
await click('#stageAffix'); await sleep(200);
let toastTxt = await ev(`document.getElementById('toast').textContent`);
ok(toastTxt.indexOf('再生') >= 0 && toastTxt.indexOf('每 5 秒回复 2%') >= 0, '点击词缀行弹完整说明 toast', toastTxt);

/* 1.2 再生：每 5 秒回 2% 最大生命，不超上限 */
const regenRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  ${calmExpr.replace(/GG\.Battle/g, 'GG.Battle')}
  var e = { idx:0, x:h.x + 300, yJit:0, hp:100, maxHp:10000, atk:0, baseAtk:0, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null, regenT:0 };
  B.enemies = [e]; B.spawnIdx = 0; B.spawnTimer = 99;
  /* 英雄不攻击、不放技能（避免把 100 血敌人打死） */
  h.atkTimer = 999; h.skillTimers = [999, 999, 999]; h.castLock = 999; h.buff = null;
  for (var i = 0; i < 49; i++) GG.Battle.update(0.1);
  var before = e.hp;
  GG.Battle.update(0.2);
  var after = e.hp;
  var over = 0, seen = B.nums.filter(function(n){ return n.text.indexOf('+') === 0; }).map(function(n){ return n.text; });
  for (var j = 0; j < 120; j++) {
    GG.Battle.update(0.1);
    if (e.hp > e.maxHp) over++;
    B.nums.forEach(function(n){ if (n.text.indexOf('+') === 0 && seen.indexOf(n.text) < 0) seen.push(n.text); });
  }
  return { before: before, after: after, over: over, hp: e.hp, maxHp: e.maxHp, nums: seen.slice(-4) };
})()`);
ok(regenRun.after > regenRun.before && regenRun.after - regenRun.before === 200, '再生：5 秒跳血 +200（2% × 10000）', regenRun);
ok(regenRun.over === 0 && regenRun.hp <= regenRun.maxHp, '再生：回血不超过上限', regenRun);
ok(regenRun.nums.some(t => t === '+200'), '再生：绿色 +X 飘字', regenRun.nums);

/* 1.3 12 关迟缓：攻速 ×0.85 */
await loadSeed(baseSave(12));
await sleep(250);
const slowHud = await js(`(function(){ return { txt: stageAffix.innerText.replace(/\\n/g,' '), key: GG.Battle.state.affix && GG.Battle.state.affix.key, mul: GG.Battle.state.affix && GG.Battle.state.affix.heroSpdMul }; })()`);
ok(slowHud.key === 'slow' && slowHud.txt.indexOf('迟缓') >= 0 && slowHud.txt.indexOf('攻速-15%') >= 0, '12 关 HUD 词缀行：迟缓 攻速-15%', slowHud);
const spdRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  B.enemies = []; B.shots = []; B.spawnIdx = 0; B.spawnTimer = 99;
  var e = { idx:0, x:h.x + 120, yJit:0, hp:1e15, maxHp:1e15, atk:0, baseAtk:0, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; h.atkTimer = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.buff = null;
  var shots = 0, prev = B.shots.length;
  for (var i = 0; i < 60; i++) { GG.Battle.update(0.05); if (B.shots.length > prev) shots += B.shots.length - prev; prev = B.shots.length; }
  return { shots: shots, spd: GG.state.stats.spd, expect: GG.state.stats.spd * 0.85 };
})()`);
const slowShots = Math.round(spdRun.expect * 3.0);
ok(spdRun.shots >= slowShots - 2 && spdRun.shots <= slowShots + 1, '迟缓：3 秒普攻次数按 ×0.85 下降（' + spdRun.shots + ' 次，期望约 ' + slowShots + '）', spdRun);
/* 对照：同存档去掉词缀（noAffix）时的攻速应更高 */
const noAffixShots = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var e = B.enemies[0]; e.hp = 1e15;
  var save = GG.state.save;
  B.affix = null; /* 临时清掉词缀做对照 */
  B.enemies = [e]; B.shots = []; h.atkTimer = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.buff = null;
  var shots = 0, prev = B.shots.length;
  for (var i = 0; i < 60; i++) { GG.Battle.update(0.05); if (B.shots.length > prev) shots += B.shots.length - prev; prev = B.shots.length; }
  B.affix = GG.L.stageAffix(save.stage);
  return { shots: shots };
})()`);
ok(noAffixShots.shots > spdRun.shots, '迟缓对照：无词缀时同样 3 秒普攻次数更多', { slow: spdRun.shots, none: noAffixShots.shots });

/* 1.4 45 关 BOSS 双生：HUD / 横幅 / 50% 分裂 / 直接击杀不分裂 */
await loadSeed(baseSave(45));
await sleep(250);
const bossHud = await js(`(function(){ var b = GG.Battle.state.banner; return { key: GG.Battle.state.affix && GG.Battle.state.affix.key, txt: stageAffix.innerText.replace(/\\n/g,' '), label: stageLabel.textContent, banner: b ? (b.text + '|' + b.sub) : '' }; })()`);
ok(bossHud.key === 'twin' && bossHud.txt.indexOf('双生') >= 0 && bossHud.txt.indexOf('半血分裂') >= 0, '45 关 BOSS 词缀：双生 半血分裂', bossHud);
ok(bossHud.label.indexOf('BOSS') >= 0 && bossHud.banner.indexOf('词缀·双生：') >= 0 && bossHud.banner.indexOf('分裂成两只小 BOSS') >= 0, '45 关开战横幅副标题含双生完整说明', bossHud);
await shot('m46-02-affix-twin.png');

/* 精确分裂：把 BOSS 血量设到 50% + 300（略高于半血），用一次 update 内的技能命中打到 ≤50% */
const splitRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  ${calmExpr}
  var d = GG.L.enemyFor(45, 5);
  var boss = { idx:5, x:h.x + 100, yJit:0, hp:Math.round(d.maxHp * 0.5) + 300, maxHp:d.maxHp, atk:d.atk, baseAtk:d.atk, isBoss:true, isChap:false, kind:3, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:d.gold, exp:d.exp, atkGap:1, surge:0, burn:null, split:false };
  B.enemies = [boss]; B.spawnIdx = 6; B.spawnTimer = 99;
  h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99; h.buff = null;
  GG.state.save.kills = 0;
  var killed0 = GG.state.save.kills;
  /* 单步 update：技能（旋风斩）命中 → 血量跌破 50% → 分裂 */
  GG.Battle.update(0.05);
  var alive = B.enemies.filter(function(e){ return !e.dead; });
  return { dead: boss.dead, bossHp: boss.hp, alive: alive.length, split: alive.map(function(e){ return !!e.split; }), hps: alive.map(function(e){ return [e.hp, e.maxHp]; }), kills: GG.state.save.kills, banner: B.banner ? (B.banner.text + '|' + B.banner.sub) : '', bossMax: d.maxHp, bossAtk: d.atk, atks: alive.map(function(e){ return e.atk; }), gaps: alive.map(function(e){ return e.atkGap; }), xs: alive.map(function(e){ return Math.round(e.x - boss.x); }), enr: alive.map(function(e){ return !!e.enraged; }) };
})()`);
const expectEach = Math.max(1, Math.round(splitRun.bossMax * 0.35));
ok(splitRun.dead && splitRun.alive === 2 && splitRun.split.every(Boolean), '双生：BOSS 跌破 50% 分裂为两只小 BOSS', splitRun);
ok(splitRun.hps.every(hp => hp[0] === expectEach && hp[1] === expectEach), '双生：小 BOSS 血量 = 原 BOSS 35%（' + expectEach + '）', splitRun.hps);
ok(splitRun.atks.every(a => a === Math.round(splitRun.bossAtk * 0.75)), '双生：小 BOSS 攻击 = 原 BOSS 75%', splitRun.atks);
ok(splitRun.gaps.every(g => Math.abs(g - 1.1) < 1e-6), '双生：小 BOSS 攻击间隔 ×1.1', splitRun.gaps);
ok(splitRun.kills === 1 && splitRun.banner.indexOf('双生分裂！') >= 0, '双生：击杀计数 +1（封顶前）与分裂横幅', { kills: splitRun.kills, banner: splitRun.banner });
ok(splitRun.enr.every(v => !v), '双生：分裂体初始不狂暴（不继承半血狂暴）', splitRun.enr);
await shot('m46-03-twin-split.png');

/* 不重复分裂：再打一只分裂体到 40% 不应再分裂 */
const noResplit = await js(`(function(){
  var B = GG.Battle.state, alive = B.enemies.filter(function(e){ return !e.dead; });
  var e = alive[0]; e.hp = Math.round(e.maxHp * 0.4);
  var before = alive.length;
  /* 直接让它受到一次伤害：走 hero 普攻不便，改调用一次 update 前把技能就绪 */
  var h = B.hero; h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99;
  for (var i = 0; i < 6; i++) GG.Battle.update(0.05);
  var after = B.enemies.filter(function(x){ return !x.dead; });
  return { before: before, after: after.length, splits: after.filter(function(x){ return x.split; }).length };
})()`);
ok(noResplit.splits <= 2 && noResplit.after <= 2, '双生：分裂体不会再次分裂', noResplit);

/* 直接击杀（一次伤害打穿 50% 以下到 0）不分裂 */
const oneShot = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  ${calmExpr}
  var d = GG.L.enemyFor(45, 5);
  var boss = { idx:5, x:h.x + 100, yJit:0, hp:1, maxHp:d.maxHp, atk:d.atk, baseAtk:d.atk, isBoss:true, isChap:false, kind:3, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:d.gold, exp:d.exp, atkGap:1, surge:0, burn:null, split:false };
  B.enemies = [boss]; B.spawnIdx = 6; B.spawnTimer = 99;
  GG.state.save.kills = 0;
  h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99; h.buff = null;
  GG.Battle.update(0.05);
  var alive = B.enemies.filter(function(e){ return !e.dead; });
  return { dead: boss.dead, alive: alive.length, kills: GG.state.save.kills };
})()`);
ok(oneShot.dead && oneShot.alive === 0 && oneShot.kills === 1, '双生：单次伤害直接击杀不分裂', oneShot);

/* 1.6 双生 BOSS 过关正常：两只分裂体打完 → 通关（击杀计数封顶 6、关卡 45→46） */
await loadSeed(baseSave(45));
await sleep(250);
const twinClear = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  ${calmExpr}
  var d = GG.L.enemyFor(45, 5);
  var boss = { idx:5, x:h.x + 100, yJit:0, hp:Math.round(d.maxHp * 0.5) + 300, maxHp:d.maxHp, atk:0, baseAtk:0, isBoss:true, isChap:false, kind:3, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:d.gold, exp:d.exp, atkGap:1, surge:0, burn:null, split:false };
  B.enemies = [boss]; B.spawnIdx = 6; B.spawnTimer = 99;
  GG.state.save.kills = 5;
  h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99; h.buff = null;
  GG.Battle.update(0.05);
  var afterSplit = B.enemies.filter(function(e){ return !e.dead; }).length;
  var killsAfterSplit = GG.state.save.kills;
  /* 把两只分裂体血量打到 1，再各补一刀（用技能） */
  var guard = 0;
  while (guard++ < 200) {
    var alive = B.enemies.filter(function(e){ return !e.dead; });
    if (!alive.length) break;
    alive.forEach(function(e){ e.hp = Math.min(e.hp, 1); });
    h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99;
    GG.Battle.update(0.05);
  }
  return { afterSplit: afterSplit, killsAfterSplit: killsAfterSplit, kills: GG.state.save.kills, phase: B.phase, stage: GG.state.save.stage, alive: B.enemies.filter(function(e){ return !e.dead; }).length };
})()`);
ok(twinClear.afterSplit === 2 && twinClear.killsAfterSplit === 6 && twinClear.stage === 46 && (twinClear.phase === 'clear' || twinClear.phase === 'fight'), '双生：分裂体清完 → 过关（击杀计数封顶 6、关卡 45→46）', twinClear);

/* 1.5 荆棘甲（23 关）：反弹 4%，单次 ≤ 2.5% 最大生命，先扣护盾，击杀那下不反弹 */
await loadSeed(baseSave(23));
await sleep(250);
const thHud = await js(`(function(){ return { key: GG.Battle.state.affix && GG.Battle.state.affix.key, txt: stageAffix.innerText.replace(/\\n/g,' '), desc: stageAffix._desc }; })()`);
ok(thHud.key === 'thorns' && thHud.txt.indexOf('荆棘甲') >= 0 && thHud.txt.indexOf('反伤4%') >= 0, '23 关 HUD：荆棘甲 反伤4%', thHud);
const thornRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  ${calmExpr}
  var st = GG.state.stats;
  var e = { idx:0, x:h.x + 80, yJit:0, hp:1e15, maxHp:1e15, atk:0, baseAtk:0, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:1e9, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; B.spawnIdx = 0; B.spawnTimer = 99;
  /* 低伤一次：靠普攻命中反弹 4% */
  var hp0 = h.hp, shield0 = h.shield;
  h.shield = 0; h.shieldT = 0;
  h.atkTimer = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.buff = null;
  /* 打一次普攻：飞刀命中后反射；为避免暴击/浮动，直接多次取一次“小伤害” */
  var firstReflect = 0;
  for (var i = 0; i < 40 && !firstReflect; i++) {
    GG.Battle.update(0.05);
    var d = hp0 - h.hp;
    if (d > 0) firstReflect = d;
  }
  var lowDmg = firstReflect;
  /* 高伤一次：把护盾设为 100，看先扣盾 */
  h.hp = hp0; h.shield = 100; h.shieldT = 99; h.shieldMax = 100;
  var shieldBefore = h.shield;
  e.hp = 1e15;
  /* 让英雄施放一次大技能（旋风斩 2.2 倍）——先把技能冷却清零、把敌人拉近 */
  e.x = h.x + 90;
  h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99;
  var hpBeforeShield = h.hp;
  GG.Battle.update(0.05);
  var afterShield = h.shield, hpAfter = h.hp;
  /* 上限验证：单次反弹不超过 maxHp 2.5% */
  var cap = Math.round(GG.state.stats.hp * 0.025);
  return { lowDmg: lowDmg, cap: cap, maxHp: GG.state.stats.hp, shieldBefore: shieldBefore, afterShield: afterShield, hpBeforeShield: hpBeforeShield, hpAfter: hpAfter, reflectPct: GG.Battle.state.affix.reflectPct, reflectCap: GG.Battle.state.affix.reflectCap, nums: B.nums.filter(function(n){ return n.text.indexOf('反伤 -') === 0; }).map(function(n){ return n.text; }).slice(-3) };
})()`);
ok(thornRun.reflectPct === 0.04 && thornRun.reflectCap === 0.025, '荆棘甲常量：reflectPct 0.04 / reflectCap 0.025', thornRun);
ok(thornRun.lowDmg > 0 && thornRun.lowDmg <= Math.ceil(thornRun.maxHp * 0.025) + 1, '荆棘甲：低伤反弹按 4% 且不超过 2.5% 上限', { lowDmg: thornRun.lowDmg, cap: thornRun.cap });
ok(thornRun.nums.length > 0 && thornRun.nums.every(t => t.indexOf('反伤 -') === 0), '荆棘甲：橙色「反伤 -X」飘字', thornRun.nums);
ok(thornRun.afterShield >= 0 && thornRun.afterShield < thornRun.shieldBefore && thornRun.hpAfter === thornRun.hpBeforeShield, '荆棘甲：反弹先扣护盾、不扣生命', { shieldBefore: thornRun.shieldBefore, afterShield: thornRun.afterShield, hp0: thornRun.hpBeforeShield, hp1: thornRun.hpAfter });
/* 击杀那一下不反弹：敌人 1 血 */
const thornKill = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var e = B.enemies[0]; e.hp = 1; e.maxHp = 1;
  h.hp = GG.state.stats.hp; h.shield = 0; h.shieldT = 0;
  h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99;
  var hp0 = h.hp;
  GG.Battle.update(0.05);
  return { hp0: hp0, hp1: h.hp, dead: e.dead };
})()`);
ok(thornKill.dead && thornKill.hp1 === thornKill.hp0, '荆棘甲：击杀敌人的那一下不触发反弹', thornKill);

/* ============================================================
 * 2) 试炼：弹窗 / 进入 / HUD / 导航屏蔽 / 放弃 / 各模式结算
 * ============================================================ */
await loadSeed(baseSave(30));
await sleep(300);
const beforeCh = await js(`(function(){ var s = GG.state.save; return { ch: { dps: s.challenges.dps.n, survive: s.challenges.survive.n, bossrush: s.challenges.bossrush.n, restrict: s.challenges.restrict.n }, best: s.chBest, slot: s.chSlot, badge: badgeDungeon.textContent }; })()`);
ok(beforeCh.badge === '8' && beforeCh.ch.dps === 2, '初始：试炼角标 8（4 项 × 2 次）', beforeCh);

await click('#btnDungeon'); await sleep(350);
const chModal = await js(`(function(){
  var cards = [].slice.call(document.querySelectorAll('.dg-card'));
  return {
    title: document.getElementById('modalTitle').textContent,
    n: cards.length,
    keys: cards.map(function(c){ return c.getAttribute('data-chcard'); }),
    att: cards.map(function(c){ return (c.querySelector('.dg-att')||{}).textContent || ''; }),
    rules: cards.map(function(c){ return (c.querySelector('.ch-rules')||{}).innerText || ''; }),
    rewards: cards.map(function(c){ return (c.querySelector('.ch-reward')||{}).innerText || ''; }),
    best: cards.map(function(c){ return (c.querySelector('.ch-rank')||{}).textContent || ''; }),
    slotBtns: document.querySelectorAll('[data-chslot]').length,
    slotOn: (document.querySelector('.ch-slot-btn.on')||{}).getAttribute ? document.querySelector('.ch-slot-btn.on').getAttribute('data-chslot') : '',
    today: (document.querySelector('[data-chcard="restrict"] .ch-today')||{}).innerText || '',
    btns: document.querySelectorAll('[data-ch]').length
  };
})()`);
ok(chModal.title === '试炼' && chModal.n === 4 && chModal.keys.join(',') === 'dps,survive,bossrush,restrict', '试炼弹窗 4 张卡片（dps/survive/bossrush/restrict）', chModal);
ok(chModal.att.every(t => t.indexOf('次数 2/2') >= 0), '卡片显示次数 2/2', chModal.att);
ok(chModal.rules.every(t => t.indexOf('规则') >= 0) && chModal.rewards.every(t => t.indexOf('S 级奖励') >= 0), '卡片显示规则与 S 级奖励预览', { rules: chModal.rules, rewards: chModal.rewards });
ok(chModal.best.every(t => t === '–'), '尚未挑战：最佳评级显示 –', chModal.best);
ok(chModal.slotBtns === 6 && chModal.slotOn === 'weapon' && chModal.btns === 4, '首领连战 6 个部位按钮（当前 weapon）', chModal);
const rrNow = L.challengeRestriction(Date.now());
ok(chModal.today.indexOf(rrNow.name) >= 0 && chModal.today.indexOf(rrNow.desc) >= 0, '限制试炼显示今日限制：' + rrNow.name, chModal.today);
await shot('m46-04-challenge-modal.png');

/* 2.1 部位切换落盘 */
await click('[data-chslot="ring"]'); await sleep(200);
const slotSwitch = await js(`(function(){ return { slot: GG.state.save.chSlot, stored: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().chSlot, on: (document.querySelector('.ch-slot-btn.on')||{}).getAttribute ? document.querySelector('.ch-slot-btn.on').getAttribute('data-chslot') : '', onN: document.querySelectorAll('.ch-slot-btn.on').length }; })()`);
ok(slotSwitch.slot === 'ring' && slotSwitch.stored === 'ring' && slotSwitch.on === 'ring' && slotSwitch.onN === 1, '部位切换：chSlot=ring 落盘、高亮唯一', slotSwitch);

/* 2.2 进入限时爆发：次数扣除、训练桩、HUD、导航屏蔽 */
const stage0 = await ev(`GG.state.save.stage`), kills0 = await ev(`GG.state.save.kills`);
await click('[data-ch="dps"]'); await sleep(450);
const dpsStart = await js(`(function(){
  var B = GG.Battle.state, ch = B.challenge, s = GG.state.save;
  return {
    inCh: !!ch, mode: ch && ch.mode, key: ch && ch.key, n: s.challenges.dps.n, stored: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().challenges.dps.n,
    dummy: B.enemies.filter(function(e){ return e.dummy; }).length,
    dummyX: B.enemies[0] ? Math.round(B.enemies[0].x - B.hero.x) : -1,
    label: stageLabel.textContent, cnt: stageCount.textContent, quit: !btnQuit.classList.contains('hidden'),
    scoreShown: !chScore.classList.contains('hidden'), score: chScore.innerText.replace(/\\n/g,' '),
    affixTxt: stageAffix.innerText.replace(/\\n/g,' '), affixDesc: stageAffix._desc || '',
    modalHidden: document.getElementById('modal').classList.contains('hidden'),
    ticker: document.getElementById('ticker').innerText,
    evolveHidden: btnEvolve.classList.contains('hidden'), dur: ch && ch.dur, t: ch && ch.t, power: ch && ch.startedPower
  };
})()`);
ok(dpsStart.inCh && dpsStart.mode === 'dps' && dpsStart.n === 1 && dpsStart.stored === 1, '进入限时爆发：次数 2→1 且立即落盘', dpsStart);
ok(dpsStart.dummy === 1 && dpsStart.dummyX > 100 && dpsStart.dummyX < 260, '限时爆发：生成 1 个训练桩（站位 hero+150×scale）', dpsStart);
ok(dpsStart.label === '限时爆发' && dpsStart.quit && dpsStart.evolveHidden && dpsStart.scoreShown && dpsStart.score.indexOf('伤害') >= 0 && dpsStart.score.indexOf('预计') >= 0, '试炼 HUD：名称/剩余秒/计分估算/放弃键/隐藏转职', dpsStart);
ok(dpsStart.affixTxt.indexOf('60 秒') >= 0 && dpsStart.affixDesc.indexOf('训练桩') >= 0, '试炼 HUD 规则行（短规则 + 完整说明）', { txt: dpsStart.affixTxt, desc: dpsStart.affixDesc });
ok(dpsStart.ticker.indexOf('限时爆发') >= 0 && dpsStart.modalHidden, '开始试炼：关闭弹窗并写 ticker', dpsStart.ticker);

/* 试炼中导航 / 设置 / 转职被屏蔽 */
await click('#btnMine'); await sleep(200);
const navBlock = await js(`({ toast: document.getElementById('toast').textContent, shown: document.getElementById('toast').classList.contains('show'), modal: !document.getElementById('modal').classList.contains('hidden') })`);
ok(navBlock.shown && navBlock.toast.indexOf('试炼进行中') >= 0 && !navBlock.modal, '试炼中导航被屏蔽并提示', navBlock);
await click('#btnSettings'); await sleep(200);
const setBlock = await js(`({ modal: !document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent })`);
ok(!setBlock.modal && setBlock.toast.indexOf('试炼进行中') >= 0, '试炼中设置被屏蔽', setBlock);

/* 试炼中 点灯/连开/神灯/强化/锁定/同伴/人物面板 同样被屏蔽（否则可中途换装回血、改技能符文，破坏不回血与评级口径） */
const uiBefore = await js(`(function(){ var s = GG.state.save, h = GG.Battle.state.hero; return { oil: s.oil, gold: s.gold, lampLv: s.lampLv, enh: s.slotEnh.weapon, skills: s.skills.join('|'), runes: s.runes.join('|'), comp: s.companions.team.join('|'), power: GG.state.power, hp: h.hp, buff: !!h.buff, shield: h.shield, lock: s.equipped.weapon.lock, bg: document.getElementById('modalTitle').textContent }; })()`);
const uiBlocked = [];
for (const sel of ['#btnLamp', '#btnTen', '#btnUpLamp', '#btnEnhance', '#btnLockEquip', '#btnComp', '#btnChar']) {
  const dis = await ev(`(function(){ var el = document.querySelector('${sel}'); return !!(el && el.disabled); })()`);
  await click(sel); await sleep(110);
  const r = await js(`(function(){ return { toast: document.getElementById('toast').textContent, modal: !document.getElementById('modal').classList.contains('hidden'), title: document.getElementById('modalTitle').textContent }; })()`);
  uiBlocked.push({ sel: sel, dis: dis, toast: r.toast, modal: r.modal, title: r.title });
}
const uiAfter = await js(`(function(){ var s = GG.state.save, h = GG.Battle.state.hero; return { oil: s.oil, gold: s.gold, lampLv: s.lampLv, enh: s.slotEnh.weapon, skills: s.skills.join('|'), runes: s.runes.join('|'), comp: s.companions.team.join('|'), power: GG.state.power, hp: h.hp, buff: !!h.buff, shield: h.shield, lock: s.equipped.weapon.lock, bg: document.getElementById('modalTitle').textContent }; })()`);
ok(uiBlocked.every(b => !b.modal) && uiBlocked.filter(b => !b.dis).every(b => b.toast.indexOf('试炼进行中') >= 0), '试炼中点灯/连开/神灯/强化/锁定/同伴/人物面板全部被屏蔽（不打开弹窗并提示）', uiBlocked);
ok(uiAfter.gold === uiBefore.gold && uiAfter.lampLv === uiBefore.lampLv && uiAfter.enh === uiBefore.enh && uiAfter.skills === uiBefore.skills && uiAfter.runes === uiBefore.runes && uiAfter.comp === uiBefore.comp && uiAfter.power === uiBefore.power && uiAfter.hp === uiBefore.hp && uiAfter.lock === uiBefore.lock && Math.floor(uiAfter.oil) === Math.floor(uiBefore.oil), '试炼中被屏蔽的操作不改动任何存档/属性/血量/灯油', { before: uiBefore, after: uiAfter });

/* 2.3 限时爆发计时结束 → 评级与奖励（把 t 推到 60） */
const dpsEnd = await js(`(function(){
  var B = GG.Battle.state, ch = B.challenge, s = GG.state.save;
  var score0 = ch.score;
  /* 手动给一点分数，便于验证评级与奖励 */
  ch.score = Math.round(ch.startedPower * 60 / 2.3 * 1.2);
  ch.t = ch.dur - 0.05;
  GG.Battle.update(0.1);
  var r = B.challengeResult;
  return { score0: score0, res: r, inCh: !!B.challenge, best: s.chBest.dps, life: s.life.dungeon, modal: document.getElementById('modalTitle').textContent, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', name: (document.querySelector('.ch-result-name')||{}).innerText || '', again: !!document.getElementById('mAgain'), stage: s.stage, kills: s.kills, phase: B.phase };
})()`);
ok(!dpsEnd.inCh && dpsEnd.res && dpsEnd.res.mode === 'dps' && dpsEnd.res.reason === 'time' && dpsEnd.res.tier === 'S', '限时爆发：60 秒到自动结算（按分数评 S）', dpsEnd.res);
ok(dpsEnd.modal === '试炼结算' && dpsEnd.rank === 'S' && dpsEnd.name.indexOf('限时爆发') >= 0 && dpsEnd.name.indexOf('最佳 S') >= 0, '结算弹窗：S 评级徽章、名称、最佳', dpsEnd);
ok(dpsEnd.rows.indexOf('伤害') >= 0 && dpsEnd.rows.indexOf('技能书') >= 0 && dpsEnd.rows.indexOf('奖励') >= 0, '结算弹窗：成绩行 + 奖励行（技能书）', dpsEnd.rows);
ok(dpsEnd.best === 'S' && dpsEnd.life === 1 && dpsEnd.again === true && dpsEnd.stage === stage0 && dpsEnd.kills === kills0, '结算：最佳 S 记录、life.dungeon+1、主线进度不变、可再来一次', dpsEnd);
await shot('m46-05-dps-result.png');

/* 2.4 再来一次（次数 1→0，然后按钮消失） */
await click('#mAgain'); await sleep(450);
const again = await js(`(function(){ var B = GG.Battle.state, s = GG.state.save; return { inCh: !!B.challenge, mode: B.challenge && B.challenge.mode, n: s.challenges.dps.n, modal: !document.getElementById('modal').classList.contains('hidden'), dummy: B.enemies.filter(function(e){ return e.dummy; }).length }; })()`);
ok(again.inCh && again.mode === 'dps' && again.n === 0 && !again.modal && again.dummy === 1, '再来一次：直接进入新一轮、次数 1→0', again);
await click('#btnQuit'); await sleep(400);
const quitRes = await js(`(function(){ var r = GG.Battle.state.challengeResult; return { title: document.getElementById('modalTitle').textContent, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', reason: r && r.reason, tier: r && r.tier, sub: (document.querySelector('.ch-result-sub')||{}).innerText || '', rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', again: !!document.getElementById('mAgain'), best: GG.state.save.chBest.dps }; })()`);
ok(quitRes.title === '试炼结算' && quitRes.rank === 'D' && quitRes.reason === 'quit' && quitRes.tier === 'D', '放弃：D 级结算弹窗、reason=quit', quitRes);
ok(quitRes.sub.indexOf('已放弃') >= 0 && quitRes.rows.indexOf('未获得奖励') >= 0 && quitRes.again === false && quitRes.best === 'S', '放弃：不计奖励、次数 0 时无再来一次、最佳仍为 S', quitRes);
await click('#modalBody #mOk'); await sleep(250);

/* 2.5 次数耗尽：按钮禁用 + 恢复倒计时 */
await click('#btnDungeon'); await sleep(750); /* 等 modalUpdater（0.5s 节流）刷新倒计时行 */
const zero = await js(`(function(){ var b = document.querySelector('[data-ch="dps"]'); return { disabled: b.disabled, text: b.textContent, att: document.getElementById('chAtt_dps').textContent, sub: document.getElementById('chSub_dps').innerText }; })()`);
ok(zero.disabled && zero.text === '恢复中' && zero.att === '次数 0/2' && zero.sub.indexOf('下次恢复') >= 0 && zero.sub.indexOf('每 3 小时 +1') >= 0, '次数 0：按钮禁用、显示恢复倒计时', zero);
await shot('m46-06-challenge-zero.png');
await click('#modalBody #mOk'); await sleep(200);

/* ============================================================
 * 3) 生存试炼：进入 / 生成 / 死亡即结束（D 级）
 * ============================================================ */
await ev(`(function(){ var s = GG.state.save; s.challenges.survive.n = 2; GG.UI.renderAll(); })()`);
await click('#btnDungeon'); await sleep(350);
await click('[data-ch="survive"]'); await sleep(350);
const survStart = await js(`(function(){ var B = GG.Battle.state, ch = B.challenge; return { mode: ch && ch.mode, dur: ch && ch.dur, label: stageLabel.textContent, cnt: stageCount.textContent, n: GG.state.save.challenges.survive.n, affix: stageAffix.innerText.replace(/\\n/g,' ') }; })()`);
ok(survStart.mode === 'survive' && survStart.dur === 45 && survStart.label === '生存试炼' && survStart.n === 1, '进入生存试炼：45 秒、次数扣除', survStart);
const survSpawn = await js(`(function(){
  var B = GG.Battle.state, ch = B.challenge;
  var maxAlive = 0, spawned = 0;
  for (var i = 0; i < 200; i++) {
    GG.Battle.update(0.05);
    if (!B.challenge) break;
    var alive = B.enemies.filter(function(e){ return !e.dead; }).length;
    if (alive > maxAlive) maxAlive = alive;
    spawned = Math.max(spawned, ch.bossIdx);
  }
  return { maxAlive: maxAlive, spawned: spawned, t: ch.t, inCh: !!B.challenge, cnt: stageCount.textContent };
})()`);
ok(survSpawn.inCh && survSpawn.maxAlive >= 1 && survSpawn.maxAlive <= 5 && survSpawn.spawned >= 2, '生存试炼：每 1.5 秒增援、场上最多 5 只', survSpawn);
ok(/\d+s · 击 \d+/.test(survSpawn.cnt), '生存 HUD：剩余秒 · 击杀数', survSpawn.cnt);
/* 死亡即结束：把英雄血量打到 1 后让敌人攻击，或直接把 hp 设为 0 后走 update 的受伤路径 */
const survDie = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, ch = B.challenge;
  ch.t = 32; /* 死亡时 t≥30 应为 C 级 */
  h.hp = 1;
  /* 场上保证至少 2 只敌人同时在 windup，验证死亡同帧剩余旧敌人不会追打重置后的主线英雄 */
  var d = GG.L.challengeEnemy('survive', GG.state.save.stage, 0);
  while (B.enemies.filter(function(x){ return !x.dead; }).length < 2) B.enemies.push({ idx:B.enemies.length, x:h.x + 50, yJit:0, hp:d.maxHp, maxHp:d.maxHp, atk:99999, baseAtk:99999, isBoss:false, isChap:false, kind:d.kind, speed:0, state:'windup', timer:0.01, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null });
  B.enemies.forEach(function(x){ if (!x.dead) { x.atk = 99999; x.baseAtk = 99999; x.state = 'windup'; x.timer = 0.01; x.x = h.x + 50; x.lunge = 0; } });
  for (var i = 0; i < 20 && B.challenge; i++) GG.Battle.update(0.05);
  var r = B.challengeResult;
  return { inCh: !!B.challenge, res: r, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', title: document.getElementById('modalTitle').textContent, sub: (document.querySelector('.ch-result-sub')||{}).innerText || '', best: GG.state.save.chBest.survive, phase: B.phase, heroHp: B.hero.hp, heroMax: GG.state.stats.hp, dead: B.hero.dead };
})()`);
ok(!survDie.inCh && survDie.res && survDie.res.mode === 'survive' && survDie.res.reason === 'dead' && survDie.res.tier === 'C', '生存试炼：死亡立即结束（t≥30 → C 级）', survDie.res);
ok(survDie.title === '试炼结算' && survDie.sub.indexOf('英雄倒下') >= 0 && survDie.best === 'C', '生存失败结算：文案与最佳 C', survDie);
ok(survDie.phase === 'fight' && survDie.heroHp === survDie.heroMax && survDie.heroMax > 0 && survDie.dead === 0, '生存死亡结算后：同帧剩余旧敌人不再追打主线英雄（主线满血、非阵亡态）', { phase: survDie.phase, heroHp: survDie.heroHp, heroMax: survDie.heroMax, dead: survDie.dead });
await shot('m46-07-survive-result.png');
await click('#modalBody #mOk'); await sleep(200);

/* ============================================================
 * 4) 首领连战：3 只首领、不回血、指定部位装备奖励
 * ============================================================ */
await ev(`(function(){ var s = GG.state.save; s.challenges.bossrush.n = 2; s.chSlot = 'ring'; GG.UI.renderAll(); })()`);
await click('#btnDungeon'); await sleep(350);
await click('[data-ch="bossrush"]'); await sleep(400);
const brStart = await js(`(function(){ var B = GG.Battle.state, ch = B.challenge; return { mode: ch && ch.mode, dur: ch && ch.dur, label: stageLabel.textContent, cnt: stageCount.textContent, n: GG.state.save.challenges.bossrush.n, bosses: B.enemies.filter(function(e){ return e.isBoss; }).length, slot: GG.state.save.chSlot }; })()`);
ok(brStart.mode === 'bossrush' && brStart.dur === 180 && brStart.label === '首领连战' && brStart.n === 1 && brStart.bosses === 1, '进入首领连战：第 1 只首领已生成', brStart);
ok(brStart.cnt.indexOf('首领 1/3') >= 0, '首领连战 HUD：首领 1/3', brStart.cnt);
await shot('m46-08-bossrush.png');

/* 不回血：打掉第 1 只 BOSS 后英雄血量不回满（击杀不回血） */
const brRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, ch = B.challenge;
  var maxHp = GG.state.stats.hp;
  h.hp = Math.round(maxHp * 0.4);
  var hpBefore = h.hp;
  /* 第 1 只：打到 1 血，补刀 */
  var guard = 0;
  while (B.challenge && ch.kills < 1 && guard++ < 200) {
    var boss = B.enemies.filter(function(e){ return !e.dead && e.isBoss; })[0];
    if (!boss) { GG.Battle.update(0.05); continue; }
    boss.hp = 1;
    h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99;
    GG.Battle.update(0.05);
  }
  var hpAfterKill = h.hp, kills1 = ch.kills;
  /* 等 1 秒出第 2 只 */
  var guard2 = 0;
  while (B.challenge && ch.bossIdx < 2 && guard2++ < 80) GG.Battle.update(0.05);
  return { hpBefore: hpBefore, hpAfterKill: hpAfterKill, kills1: kills1, bossIdx: ch.bossIdx, cnt: stageCount.textContent, bosses: B.enemies.filter(function(e){ return e.isBoss && !e.dead; }).length, maxHp: maxHp, banner: B.banner ? B.banner.text : '' };
})()`);
ok(brRun.kills1 === 1 && brRun.hpAfterKill <= brRun.hpBefore + 1, '首领连战：击杀第 1 只不回血', brRun);
await sleep(300); /* HUD 0.12s 节流，等一帧后再读 */
const brHud = await js(`({ cnt: stageCount.textContent })`);
ok(brRun.bossIdx === 2 && brRun.bosses === 1 && brHud.cnt.indexOf('首领 2/3') >= 0, '首领连战：1 秒后出第 2 只、HUD 首领 2/3', { bossIdx: brRun.bossIdx, bosses: brRun.bosses, cnt: brHud.cnt });

/* 打完剩下两只 → 结算（3 只、奖励指定部位装备） */
const brEnd = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, ch = B.challenge, s = GG.state.save;
  var guard = 0;
  while (B.challenge && guard++ < 600) {
    var boss = B.enemies.filter(function(e){ return !e.dead && e.isBoss; })[0];
    if (boss) { boss.hp = 1; h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99; }
    GG.Battle.update(0.05);
  }
  var r = B.challengeResult;
  return { res: r, inCh: !!B.challenge, title: document.getElementById('modalTitle').textContent, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', best: s.chBest.bossrush, slot: s.chSlot, ring: s.equipped.ring && s.equipped.ring.rar, stage: s.stage, rage: B.hero.rage, timers: B.hero.skillTimers.join(','), phase: B.phase };
})()`);
ok(!brEnd.inCh && brEnd.res && brEnd.res.mode === 'bossrush' && brEnd.res.kills === 3 && brEnd.res.reason === 'kill' && brEnd.res.tier === 'S', '首领连战：击败 3 只 → 结算（用时短评 S）', brEnd.res);
ok(brEnd.title === '试炼结算' && brEnd.rank === 'S' && brEnd.rows.indexOf('击败首领') >= 0 && brEnd.rows.indexOf('装备 4 件') >= 0 && brEnd.rows.indexOf('戒指') >= 0, '首领连战结算：3/3、4 件戒指装备奖励', brEnd.rows);
ok(brEnd.best === 'S' && brEnd.slot === 'ring' && brEnd.stage === stage0, '首领连战：最佳 S、部位 ring、主线关卡不变', brEnd);
ok(brEnd.rage === 0 && brEnd.timers === '0.7,1.3,1.9' && brEnd.phase === 'fight', '首领连战：技能击杀末只首领后不把技能冷却/灯焰能量串改到主线', { rage: brEnd.rage, timers: brEnd.timers, phase: brEnd.phase });
await shot('m46-09-bossrush-result.png');
await click('#modalBody #mOk'); await sleep(200);

/* 4.x 首领连战瞬间放弃：D 级、不计奖励（D 级金币保底也不发）、不标新纪录、回到主线满血 */
await ev(`(function(){ var s = GG.state.save; s.challenges.bossrush.n = 1; GG.UI.renderAll(); })()`);
const gQ0 = await ev(`GG.state.save.gold`);
await click('#btnDungeon'); await sleep(350);
await click('[data-ch="bossrush"]'); await sleep(400);
await click('#btnQuit'); await sleep(350);
const brQuit = await js(`(function(){ var s = GG.state.save, r = GG.Battle.state.challengeResult; return { reason: r && r.reason, tier: r && r.tier, gold: s.gold, best: s.chBest.bossrush, n: s.challenges.bossrush.n, life: s.life.dungeon, rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', sub: (document.querySelector('.ch-result-sub')||{}).innerText || '', inCh: !!GG.Battle.state.challenge, hp: GG.Battle.state.hero.hp, hpMax: GG.state.stats.hp, phase: GG.Battle.state.phase }; })()`);
ok(brQuit.reason === 'quit' && brQuit.tier === 'D' && brQuit.gold === gQ0 && brQuit.best === 'S' && brQuit.n === 0 && !brQuit.inCh && brQuit.phase === 'fight' && brQuit.hp === brQuit.hpMax, '首领连战瞬间放弃：D 级、金币不变（D 级金币保底不发）、最佳仍 S、次数已扣、回主线满血', { brQuit: brQuit, gQ0: gQ0 });
ok(brQuit.rows.indexOf('未获得奖励') >= 0 && brQuit.sub.indexOf('已放弃') >= 0 && brQuit.sub.indexOf('新纪录') < 0, '首领连战放弃结算：文案「未获得奖励 / 已放弃」且不标新纪录', { rows: brQuit.rows, sub: brQuit.sub });
await click('#modalBody #mOk'); await sleep(200);

/* ============================================================
 * 5) 限制试炼：三种限制（按今日轮换，用固定时间戳驱动 challengeRestriction）
 * ============================================================ */
/* 先验证轮换：连续三天的 key 互不相同且覆盖三项 */
const rot = await js(`(function(){ var day = 86400000, t0 = 1700000000000 - (1700000000000 % day); return [0, 1, 2, 3].map(function(i){ return GG.L.challengeRestriction(t0 + i * day).key; }); })()`);
ok(rot[0] !== rot[1] && rot[1] !== rot[2] && rot[2] !== rot[0] && rot[0] === rot[3], '今日限制：三天轮换、第四天回到起点', rot);

/* 通过临时覆写 Date.now 固定到某项限制所在日（restrict 开始时会调用 Date.now） */
async function startRestrictFor(restrictionKey) {
  const day = 86400000;
  const base = 1700000000000 - (1700000000000 % day);
  const baseIdx = Math.floor(base / day) % 3;
  const want = ['noskill', 'noburst', 'norune'].indexOf(restrictionKey);
  const target = base + ((want - baseIdx + 3) % 3) * day; /* 该日期的 challengeRestriction 即目标限制 */
  await ev(`(function(){ var s = GG.state.save; s.challenges.restrict.n = 2; GG.UI.renderAll(); window.__realNow = Date.now; Date.now = function(){ return ${target} + 3600000; }; })()`);
  await click('#btnDungeon'); await sleep(350);
  await click('[data-ch="restrict"]'); await sleep(400);
  return await js(`(function(){ var B = GG.Battle.state, ch = B.challenge, s = GG.state.save; return { inCh: !!ch, mode: ch && ch.mode, restriction: ch && ch.restriction, dur: ch && ch.dur, label: stageLabel.textContent, cnt: stageCount.textContent, n: s.challenges.restrict.n, affix: stageAffix.innerText.replace(/\\n/g,' '), affixDesc: stageAffix._desc || '', bosses: B.enemies.filter(function(e){ return e.isBoss; }).length, over: !!B.overrideStats, runeAtk: GG.state.stats.atk, baseAtk: GG.state.stats.atk, power: GG.state.stats.atk, statsAtk: (B.overrideStats || GG.state.stats).atk, realAtk: GG.state.stats.atk }; })()`);
}
/* 5.1 禁技 */
const rNoSkill = await startRestrictFor('noskill');
ok(rNoSkill.inCh && rNoSkill.mode === 'restrict' && rNoSkill.restriction === 'noskill' && rNoSkill.dur === 120 && rNoSkill.bosses === 1, '限制试炼（禁技）：进入、单个首领、120 秒', rNoSkill);
ok(rNoSkill.affix.indexOf('今日限制：禁技') >= 0 && rNoSkill.affixDesc.indexOf('技能槽全部失效') >= 0, '禁技：HUD 规则行显示今日限制', { txt: rNoSkill.affix, desc: rNoSkill.affixDesc });
const nsRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var boss = B.enemies.filter(function(e){ return e.isBoss && !e.dead; })[0];
  boss.hp = boss.maxHp; boss.atk = 0; boss.baseAtk = 0;
  boss.x = h.x + 90;
  h.skillTimers = [0, 0, 0]; h.castLock = 0; h.atkTimer = 99;
  var nums0 = B.nums.length;
  var cast = 0;
  for (var i = 0; i < 10; i++) { GG.Battle.update(0.05); }
  /* 若施放了技能，会多出技能名飘字；这里统计 skillTimers 是否被重置为 cd 而非 0 */
  return { timers: h.skillTimers.slice(), hpDrop: boss.maxHp - boss.hp, nums: B.nums.slice(nums0).map(function(n){ return n.text; }) };
})()`);
ok(nsRun.timers.every(t => t === 0) && nsRun.nums.every(t => t !== '旋风斩' && t !== '战吼' && t !== '盾击'), '禁技：技能槽不被触发（冷却保持 0、无技能飘字）', nsRun);
/* 灯焰爆发仍可用 */
const nsBurst = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  h.rage = 100; h.rageAuto = 0;
  var hp0 = B.enemies.filter(function(e){ return !e.dead; })[0].hp;
  var r = GG.Battle.burst();
  return { ok: r, rage: h.rage, hpDrop: hp0 - B.enemies.filter(function(e){ return !e.dead; })[0].hp };
})()`);
ok(nsBurst.ok === true && nsBurst.rage === 0 && nsBurst.hpDrop > 0, '禁技：灯焰爆发照常可用', nsBurst);
await shot('m46-10-restrict-noskill.png');
await ev(`GG.Battle.abandonChallenge()`); await sleep(350);
await ev(`(function(){ Date.now = window.__realNow || Date.now; GG.state.save.lastTime = Date.now(); GG.state.save.oilTs = Date.now(); })()`);
await click('#modalBody #mOk'); await sleep(200);

/* 5.2 禁爆发 */
const rNoBurst = await startRestrictFor('noburst');
ok(rNoBurst.restriction === 'noburst' && rNoBurst.affix.indexOf('今日限制：禁爆发') >= 0, '限制试炼（禁爆发）：HUD 显示今日限制', rNoBurst);
const nbRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var boss = B.enemies.filter(function(e){ return e.isBoss && !e.dead; })[0];
  boss.hp = boss.maxHp; boss.atk = 0; boss.baseAtk = 0; boss.x = h.x + 90;
  h.rage = 100; h.rageAuto = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.atkTimer = 99;
  GG.UI.renderAll();
  var off = btnBurst.classList.contains('off');
  var r = GG.Battle.burst();
  var rageAfterBurst = h.rage;
  var guard = 0;
  while (guard++ < 120) GG.Battle.update(0.1);
  return { off: off, burstOk: r, rageAfterBurst: rageAfterBurst, rage: h.rage, rageAuto: h.rageAuto, inCh: !!B.challenge, t: B.challenge && B.challenge.t };
})()`);
ok(nbRun.off === true, '禁爆发：#btnBurst 加 .off 置灰', nbRun);
ok(nbRun.burstOk === false && nbRun.rageAfterBurst === 100 && nbRun.rage === 100 && nbRun.rageAuto === 0, '禁爆发：burst 被拒绝、能量不清零、不自动释放', nbRun);
/* 点按钮只弹提示、不消耗能量 */
await click('#btnBurst'); await sleep(200);
const nbClick = await js(`({ toast: document.getElementById('toast').textContent, rage: GG.Battle.state.hero.rage })`);
ok(nbClick.toast.indexOf('禁爆发') >= 0 && nbClick.rage === 100, '禁爆发：点击按钮弹提示且不消耗能量', nbClick);
await shot('m46-11-restrict-noburst.png');
await ev(`GG.Battle.abandonChallenge()`); await sleep(350);
await ev(`(function(){ Date.now = window.__realNow || Date.now; GG.state.save.lastTime = Date.now(); GG.state.save.oilTs = Date.now(); })()`);
await click('#modalBody #mOk'); await sleep(200);

/* 5.3 禁符文 */
const rNoRune = await startRestrictFor('norune');
ok(rNoRune.restriction === 'norune' && rNoRune.affix.indexOf('今日限制：禁符文') >= 0 && rNoRune.over === true, '限制试炼（禁符文）：HUD 显示今日限制、设置属性覆盖', rNoRune);
const nrRun = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, s = GG.state.save;
  var withRunes = GG.state.stats;
  var trial = {}; for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) trial[k] = s[k];
  trial.runes = ['', '', ''];
  var expect = GG.L.computeStats(trial);
  var ov = B.overrideStats;
  return { ovAtk: ov && ov.atk, expAtk: expect.atk, realAtk: withRunes.atk, ovHp: ov && ov.hp, expHp: expect.hp, realHp: withRunes.hp, heroHp: h.hp, savedRunes: s.runes.join('|') };
})()`);
ok(nrRun.ovAtk === nrRun.expAtk && nrRun.ovHp === nrRun.expHp && nrRun.ovAtk < nrRun.realAtk, '禁符文：试炼属性 = 无符文属性（攻击/生命下降）', nrRun);
ok(nrRun.savedRunes === 'keen|tough|greed' && nrRun.heroHp === nrRun.expHp, '禁符文：不改存档符文配置、英雄按无符文上限回满', nrRun);
/* 击杀首领 → S/A/B/C 结算，并清掉 overrideStats；改为灯焰爆发击杀，同时验证爆发副作用不串改主线状态 */
const nrEnd = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, ch = B.challenge;
  var boss = B.enemies.filter(function(e){ return e.isBoss && !e.dead; })[0];
  boss.hp = 1; boss.atk = 0; boss.baseAtk = 0;
  h.rage = 100; h.rageAuto = 0;
  h.skillTimers = [0.7, 1.3, 1.9];
  var burstOk = GG.Battle.burst();
  var r = B.challengeResult;
  return { res: r, burstOk: burstOk, inCh: !!B.challenge, over: !!B.overrideStats, title: document.getElementById('modalTitle').textContent, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', best: GG.state.save.chBest.restrict, statsAtk: GG.state.stats.atk, heroHp: B.hero.hp, heroMax: GG.state.stats.hp, realAtk: ${nrRun.realAtk}, rage: h.rage, timers: h.skillTimers.join(','), buff: !!h.buff, shield: h.shield, phase: B.phase };
})()`);
ok(!nrEnd.inCh && nrEnd.over === false && nrEnd.res && nrEnd.res.mode === 'restrict' && nrEnd.res.kills === 1 && nrEnd.res.reason === 'kill' && nrEnd.statsAtk === nrEnd.realAtk && nrEnd.heroHp === nrEnd.heroMax, '限制试炼：击杀首领即结算、清空覆盖并按带符文属性回满', nrEnd);
ok(['S', 'A', 'B', 'C'].indexOf(nrEnd.res.tier) >= 0 && nrEnd.title === '试炼结算' && nrEnd.rank === nrEnd.res.tier && nrEnd.rows.indexOf('限制') >= 0 && nrEnd.rows.indexOf('击杀用时') >= 0, '限制试炼结算：评级与成绩行', nrEnd);
ok(nrEnd.best === nrEnd.res.tier, '限制试炼：最佳评级写入 chBest.restrict', nrEnd.best);
ok(nrEnd.burstOk === true && nrEnd.rage === 0 && nrEnd.timers === '0.7,1.3,1.9' && nrEnd.buff === false && nrEnd.shield === 0 && nrEnd.phase === 'fight' && nrEnd.heroHp === nrEnd.heroMax, '限制试炼：灯焰爆发击杀首领后不把「冷却清零/吸血回血」等爆发副作用写到主线', { burstOk: nrEnd.burstOk, rage: nrEnd.rage, timers: nrEnd.timers, buff: nrEnd.buff, shield: nrEnd.shield, phase: nrEnd.phase, heroHp: nrEnd.heroHp, heroMax: nrEnd.heroMax });
await shot('m46-12-restrict-result.png');
await click('#modalBody #mOk'); await sleep(200);

/* ============================================================
 * 6) 存档：GUGU6 导出 / 导入、GUGU5 迁移、刷新保留
 * ============================================================ */
/* 6.1 导出码 */
await click('#btnSettings'); await sleep(350);
const exp = await js(`(function(){ var v = document.getElementById('expArea').value; var note = (document.querySelector('.set-note')||{}).textContent || ''; var ph = (document.getElementById('impArea')||{}).placeholder || ''; return { prefix: v.slice(0, 6), len: v.length, note: note, ph: ph }; })()`);
ok(exp.prefix === 'GUGU7.' && exp.len > 100, '导出账号存档码以 GUGU7. 开头', exp);
ok(exp.note.indexOf('v2.1.0') >= 0 && exp.ph.indexOf('GUGU7.') >= 0 && exp.ph.indexOf('GUGU6.') >= 0 && exp.ph.indexOf('GUGU5.') >= 0, '设置页版本 v2.1.0、导入提示 GUGU7（兼容旧码 GUGU2–6）', exp);
await shot('m46-13-settings.png');
/* 6.2 导入 GUGU5 旧档（含旧 dungeons 字段）：旧版单角色码只覆盖当前槽位；新字段默认、life.dungeon 保留、dungeons 丢弃 */
const old5 = L.newSave(Date.now());
old5.v = 5;
old5.stage = 33; old5.cleared = 32; old5.level = 28; old5.cls = 'mage'; old5.gold = 12345; old5.lampLv = 9;
old5.life.dungeon = 17;
old5.dungeons = { gold: { n: 0, ts: Date.now() - 3600000 }, gear: { n: 1, ts: Date.now() }, book: { n: 2, ts: Date.now() } };
delete old5.challenges; delete old5.chBest; delete old5.chSlot;
old5.equipped.weapon = { uid: 7, slot: 'weapon', rar: 4, ilvl: 33, set: 2, affixes: [{ k: 'atk', v: 12 }], lock: 0 };
old5.nextUid = 20;
const code5 = (function () { const b = Buffer.from(JSON.stringify(old5), 'utf8').toString('base64').replace(/=+$/, ''); let h = 2166136261; for (let i = 0; i < b.length; i++) { h ^= b.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return 'GUGU5.' + b + '.' + h.toString(16); })();
const code6 = await ev(`document.getElementById('expArea').value`);
/* 先导入 GUGU5 旧档 */
await ev(`(function(){ var a = document.getElementById('impArea'); a.value = ${JSON.stringify(code5)}; document.getElementById('btnImport').click(); })()`);
await sleep(500);
const mig5 = await js(`(function(){ var s = GG.state.save; return { v: s.v, stage: s.stage, level: s.level, cls: s.cls, gold: s.gold, life: s.life.dungeon, ch: { dps: s.challenges.dps.n, survive: s.challenges.survive.n, bossrush: s.challenges.bossrush.n, restrict: s.challenges.restrict.n }, best: s.chBest, slot: s.chSlot, hasDungeons: ('dungeons' in s), weaponUid: s.equipped.weapon && s.equipped.weapon.uid, weaponRar: s.equipped.weapon && s.equipped.weapon.rar, toast: document.getElementById('toast').textContent, modal: !document.getElementById('modal').classList.contains('hidden') }; })()`);
ok(mig5.v === 6 && mig5.stage === 33 && mig5.level === 28 && mig5.cls === 'mage' && mig5.gold === 12345, 'GUGU5 导入：主体进度不变、迁移为 v6', mig5);
ok(mig5.ch.dps === 2 && mig5.ch.survive === 2 && mig5.ch.bossrush === 2 && mig5.ch.restrict === 2 && mig5.best.dps === '' && mig5.best.restrict === '' && mig5.slot === 'weapon', 'GUGU5 迁移：试炼次数满 2/2、最佳全空、部位 weapon', mig5);
ok(mig5.life === 17 && mig5.hasDungeons === false && mig5.weaponUid === 7 && mig5.weaponRar === 4, 'GUGU5 迁移：life.dungeon 保留、旧 dungeons 丢弃、装备/uid 不变', mig5);
ok(mig5.toast.indexOf('导入成功') >= 0 && mig5.toast.indexOf('旧版') >= 0 && mig5.modal === false, '旧版码导入成功提示（导入到当前角色）并关闭弹窗', mig5.toast);
/* 再导入回刚才的 GUGU7 账号存档（整号替换需确认） */
await click('#btnSettings'); await sleep(350);
await ev(`(function(){ var a = document.getElementById('impArea'); a.value = ${JSON.stringify(code6)}; document.getElementById('btnImport').click(); })()`);
await sleep(320);
const impConfirm = await js(`(function(){ return { title: document.getElementById('modalTitle').textContent, ok: !!document.querySelector('#imOk'), cancel: !!document.querySelector('#imCancel') }; })()`);
ok(impConfirm.title === '导入账号存档' && impConfirm.ok && impConfirm.cancel, 'GUGU7 整号导入弹出确认提示（可取消）', impConfirm);
await click('#imOk'); await sleep(500);
const mig6 = await js(`(function(){ var s = GG.state.save; return { stage: s.stage, best: s.chBest, slot: s.chSlot, chDps: s.challenges.dps.n, life: s.life.dungeon, v: s.v, pv: GG.state.profile && GG.state.profile.v, chars: GG.state.profile.slots.filter(Boolean).length }; })()`);
ok(mig6.v === 6 && mig6.pv === 7 && mig6.chars === 1 && mig6.stage === stage0 && mig6.best.dps === 'S' && mig6.best.bossrush === 'S' && mig6.best.restrict === nrEnd.res.tier && mig6.slot === 'ring' && mig6.chDps === 0, 'GUGU7 整号往返导入：档案 v7 / chBest/chSlot/次数/life 完整还原', mig6);
/* 6.3 刷新保留 */
await sleep(2300);
await reload();
await sleep(400);
const afterReload = await js(`(function(){ var s = GG.state.save; return { v: s.v, best: s.chBest, slot: s.chSlot, chDps: s.challenges.dps.n, life: s.life.dungeon, affix: GG.Battle.state.affix && GG.Battle.state.affix.key, stage: s.stage }; })()`);
ok(afterReload.v === 6 && afterReload.best.dps === 'S' && afterReload.best.bossrush === 'S' && afterReload.slot === 'ring' && afterReload.chDps === 0 && afterReload.life === mig6.life && mig6.life > 3, '刷新后 chBest / chSlot / 次数 / life 保留', { afterReload: afterReload, before: mig6.life });

/* ============================================================
 * 7) 三档视口：无溢出、HUD 两两不重叠（主线词缀态 + 试炼态）
 * ============================================================ */
for (const [w, h] of [[320, 568], [390, 844], [480, 854]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mainLo = await js(rectExpr);
  ok(mainLo.overflow.length === 0 && mainLo.overlap.length === 0, '视口 ' + w + 'x' + h + ' 主线（含词缀行）：无溢出、HUD 不重叠', mainLo);
  /* 进入限时爆发看试炼态（有规则行 + 计分行 + 放弃键） */
  await ev(`(function(){ var s = GG.state.save; s.challenges.dps.n = 2; GG.UI.renderAll(); document.getElementById('btnDungeon').click(); })()`);
  await sleep(300);
  await ev(`(function(){ var b = document.querySelector('[data-ch="dps"]'); if (b && !b.disabled) b.click(); })()`);
  await sleep(400);
  const chLo = await js(rectExpr);
  ok(chLo.overflow.length === 0 && chLo.overlap.length === 0 && chLo.battle.h >= 150, '视口 ' + w + 'x' + h + ' 试炼态（规则/计分/放弃键）：无溢出、HUD 不重叠', chLo);
  await shot('m46-14-layout-' + w + '.png');
  await ev(`(function(){ if (GG.Battle.state.challenge) GG.Battle.abandonChallenge(); })()`);
  await sleep(300);
  await ev(`(function(){ var m = document.getElementById('modal'); if (!m.classList.contains('hidden')) document.getElementById('modalBody').querySelector('#mOk').click(); })()`);
  await sleep(200);
}
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

/* ============================================================
 * 8) ?art=0 回退：词缀徽记 / 试炼 HUD 照常工作
 * ============================================================ */
await send('Page.navigate', { url: URL + '?art=0' });
await sleep(1100);
const artOff = await js(`(function(){ var B = GG.Battle.state; return { enabled: GG.Art && GG.Art.enabled, affix: stageAffix.innerText.replace(/\\n/g,' '), hidden: stageAffix.classList.contains('hidden'), canvas: !!document.getElementById('canvas'), quit: !!document.getElementById('btnQuit') }; })()`);
ok(artOff.enabled === false && artOff.canvas && artOff.quit && artOff.affix.length > 0 && !artOff.hidden, '?art=0：美术回退、词缀行与试炼控件照常', artOff);
await ev(`(function(){ var s = GG.state.save; s.challenges.dps.n = 2; GG.UI.renderAll(); document.getElementById('btnDungeon').click(); })()`);
await sleep(300);
await ev(`(function(){ var b = document.querySelector('[data-ch="dps"]'); if (b && !b.disabled) b.click(); })()`);
await sleep(400);
const artOffCh = await js(`(function(){ var B = GG.Battle.state; return { inCh: !!B.challenge, label: stageLabel.textContent, score: !chScore.classList.contains('hidden'), dummy: B.enemies.filter(function(e){ return e.dummy; }).length, err: false }; })()`);
ok(artOffCh.inCh && artOffCh.label === '限时爆发' && artOffCh.score && artOffCh.dummy === 1, '?art=0：试炼可正常进入并渲染 HUD', artOffCh);
await ev(`(function(){ if (GG.Battle.state.challenge) GG.Battle.abandonChallenge(); })()`);
await sleep(250);

console.log(`\nv1.8 端到端测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill();
rmSync(PROFILE, { recursive: true, force: true });
process.exit(fail || errors.length ? 1 : 0);
