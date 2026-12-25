// v1.7 端到端测试：灯焰爆发 / 2 倍速 / 套装保护 / 构筑预设（v2.0 起账号档案 v7 / GUGU7，角色仍 v6）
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
const PORT = 9351;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m45');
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
async function loadSeed(obj, wait = 950) {
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(obj))})}catch(e){}` });
  await send('Page.navigate', { url: URL });
  await sleep(wait);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await sleep(250);
}
async function reload(wait = 950) { await send('Page.navigate', { url: URL }); await sleep(wait); }
const overflowExpr = `(function(){ var iw = innerWidth, bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) bad.push((el.id || el.className || el.tagName) + ' L' + Math.round(r.left) + '-R' + Math.round(r.right)); }); var q = function(s){ var e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().width) : -1; }; return JSON.stringify({iw: iw, docSW: document.documentElement.scrollWidth, panelH: Math.round(document.querySelector('.panel').getBoundingClientRect().height), battleH: Math.round(document.getElementById('battle').getBoundingClientRect().height), overflow: [...new Set(bad)].slice(0, 8)}); })()`;
const layoutExpr = `(function(){
  var ids = ['#btnBurst','#btnSpeed','#btnEvolve'];
  var rect = function(sel){ var e = document.querySelector(sel); if (!e || e.classList.contains('hidden')) return null; var r = e.getBoundingClientRect(); var cs = getComputedStyle(e); if (cs.display === 'none') return null; return {l:r.left,t:r.top,r:r.right,b:r.bottom}; };
  var hit = function(a,b){ return !!(a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5); };
  var out = { burst: rect('#btnBurst'), speed: rect('#btnSpeed'), evolve: rect('#btnEvolve'), stage: rect('.stage-chip'), lv: rect('.lv-chip'), battle: rect('#battle') };
  var pairs = [];
  [['burst','speed'],['burst','evolve'],['burst','stage'],['burst','lv'],['speed','stage'],['speed','lv'],['speed','evolve'],['evolve','lv']].forEach(function(p){ if (hit(out[p[0]], out[p[1]])) pairs.push(p[0] + '×' + p[1]); });
  out.overlap = pairs;
  out.inside = !!(out.burst && out.battle && out.burst.l >= out.battle.l - 0.5 && out.burst.r <= out.battle.r + 0.5 && out.burst.t >= out.battle.t - 0.5 && out.burst.b <= out.battle.b + 0.5);
  return JSON.stringify(out);
})()`;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

/* ================= 1) 灯焰爆发 / 2 倍速 ================= */
const S1 = L.newSave(Date.now());
S1.guideStep = 9; S1.sound = false; S1.level = 10; S1.cls = 'warrior';
S1.cleared = 9; S1.stage = 10; S1.bestStage = 10; S1.kills = 0;
S1.gold = 5000; S1.lampLv = 5; S1.oil = 60;
S1.skills = ['whirl', 'warcry', ''];
S1.companions.unlocked = ['miner']; S1.companions.team = ['miner'];
for (const sl of D.SLOTS) { S1.slotEnh[sl.key] = 3; S1.equipped[sl.key] = { slot: sl.key, rar: 3, ilvl: 10, set: 1, affixes: [{ k: 'atk', v: 8 }], lock: 0 }; }
await loadSeed(S1);

ok(await ev(`!!document.getElementById('btnBurst') && !!document.getElementById('btnSpeed')`), '灯焰与倍速按钮存在于战斗区');
ok(await ev(`document.getElementById('btnSpeed').classList.contains('hidden')`), '未通关第 10 关：2 倍速按钮隐藏');
ok(await ev(`(function(){ var s = GG.state.save; return GG.L.canFast(s) === false && GG.L.toggleFast(s) === false && s.fast === false; })()`), '未解锁时 toggleFast 无效');

/* 1.1 技能施放充能 +5；普攻命中 +3；击杀 +4 */
const charge1 = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var e = { idx:0, x:h.x + 70, yJit:0, hp:1e9, maxHp:1e9, atk:1, baseAtk:1, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:99, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; B.spawnIdx = 6; B.spawnTimer = 99;
  h.rage = 0; h.rageAuto = 0; h.skillTimers = [0, 99, 99]; h.castLock = 0; h.atkTimer = 99; h.buff = null;
  GG.Battle.update(0.05);
  var afterSkill = h.rage;
  /* 普攻命中 */
  h.rage = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.atkTimer = 0;
  for (var i = 0; i < 20 && h.rage === 0; i++) GG.Battle.update(0.05);
  var afterHit = h.rage;
  /* 击杀：低血敌人 */
  var e2 = Object.assign({}, e, { x: h.x + 50, hp: 1, maxHp: 1 });
  B.enemies = [e2]; B.spawnIdx = 1; GG.state.save.kills = 0;
  h.rage = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.atkTimer = 0;
  for (var j = 0; j < 30 && !e2.dead; j++) GG.Battle.update(0.05);
  var afterKill = h.rage;
  return { afterSkill: afterSkill, afterHit: afterHit, afterKill: afterKill, dead: e2.dead, g: GG.data.BURST };
})()`);
ok(charge1.afterSkill === D.BURST.gainSkill, '技能施放充能（+' + D.BURST.gainSkill + '）', charge1);
ok(charge1.afterHit >= D.BURST.gainHit && charge1.afterHit % D.BURST.gainHit === 0, '普攻命中充能（+' + D.BURST.gainHit + '/次）', charge1.afterHit);
ok(charge1.dead && charge1.afterKill === D.BURST.gainHit + D.BURST.gainKill, '击杀额外充能（命中+击杀=' + (D.BURST.gainHit + D.BURST.gainKill) + '）', charge1);

/* 1.2 满槽状态与手动点击爆发 */
const preBurst = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var e = { idx:0, x:h.x + 80, yJit:0, hp:1e9, maxHp:1e9, atk:1, baseAtk:1, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:99, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; B.spawnIdx = 6; B.spawnTimer = 99;
  h.rage = 100; h.rageAuto = 0; h.skillTimers = [3, 4, 5]; h.castLock = 0; h.atkTimer = 99; h.buff = null;
  GG.UI.renderAll();
  var btn = document.getElementById('btnBurst');
  return { full: btn.classList.contains('full'), p: btn.style.getPropertyValue('--p'), hp: e.hp };
})()`);
ok(preBurst.full === true && preBurst.p === '100', '满槽：按钮点亮（.full，--p=100）', preBurst);
await click('#btnBurst'); await sleep(60);
const postBurst = await js(`(function(){ var B = GG.Battle.state, h = B.hero, e = B.enemies[0]; return { rage: h.rage, rageAuto: h.rageAuto, timers: h.skillTimers.slice(), hp: e ? e.hp : null, full: document.getElementById('btnBurst').classList.contains('full'), pause: Math.max(0, 0) }; })()`);
ok(postBurst.rage === 0 && postBurst.rageAuto === 0, '点击爆发：能量清零', postBurst);
ok(postBurst.hp !== null && postBurst.hp < preBurst.hp - 100, '点击爆发：对敌人造成大额伤害', { before: preBurst.hp, after: postBurst.hp });
ok(postBurst.timers.every(t => t <= 0.3), '点击爆发：全部技能冷却清零', postBurst.timers);
ok(postBurst.full === false, '点击爆发：按钮回到充能态');

/* 1.3 满槽 6 秒自动释放 */
const auto = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var e = { idx:0, x:h.x + 80, yJit:0, hp:1e9, maxHp:1e9, atk:1, baseAtk:1, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:99, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; B.spawnIdx = 6; B.spawnTimer = 99;
  h.rage = 100; h.rageAuto = 0; h.skillTimers = [99, 99, 99]; h.castLock = 99; h.atkTimer = 99; h.buff = null;
  var hpBefore = e.hp, step = -1;
  for (var i = 1; i <= 70; i++) { GG.Battle.update(0.1); if (h.rage === 0) { step = i; break; } }
  return { step: step, rage: h.rage, timers: h.skillTimers.slice(), hpDrop: hpBefore - e.hp, delay: GG.data.BURST.autoDelay };
})()`);
ok(auto.step >= 59 && auto.step <= 63, '满槽未点击：约 ' + D.BURST.autoDelay + ' 秒后自动释放', auto);
ok(auto.rage === 0 && auto.hpDrop > 100 && auto.timers.every(t => t === 0), '自动释放：伤害生效并重置技能冷却', auto);

/* 1.4 无敌人时不释放；复活清零 */
const guards = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  B.enemies = []; h.rage = 100; h.rageAuto = 3;
  var r = GG.Battle.burst();
  var afterNoEnemy = { ok: r, rage: h.rage, auto: h.rageAuto };
  h.rage = 80; h.rageAuto = 2; GG.Battle.reviveNow();
  h.rage = 0; h.rageAuto = 0;
  var e = { idx:0, x:h.x + 90, yJit:0, hp:1e9, maxHp:1e9, atk:1, baseAtk:1, isBoss:false, isChap:false, kind:0, speed:0, state:'cool', timer:99, flash:0, seed:0, dead:false, deadT:0, lunge:0, enraged:false, enrageT:0, gold:0, exp:0, atkGap:1, surge:0, burn:null };
  B.enemies = [e]; B.spawnIdx = 6; B.spawnTimer = 99; B.phase = 'fight';
  return { noEnemy: afterNoEnemy, afterRevive: { rage: h.rage, auto: h.rageAuto } };
})()`);
ok(guards.noEnemy.ok === false && guards.noEnemy.rage === 100 && guards.noEnemy.auto === 3, '无存活敌人：不释放、能量保留', guards.noEnemy);
ok(guards.afterRevive.rage === 0 && guards.afterRevive.auto === 0, '复活后能量清零', guards.afterRevive);

/* 1.5 通关第 10 关解锁 2 倍速 + 提示 + 按钮 */
await ev(`(function(){ var s = GG.state.save; s.stage = 10; GG.UI.renderAll(); GG.onStageClear(10, 100); })()`);
await sleep(250);
const unlock = await js(`(function(){ var s = GG.state.save; var b = document.getElementById('btnSpeed'); return { cleared: s.cleared, hidden: b.classList.contains('hidden'), text: b.textContent, toast: document.getElementById('toast').textContent, ticker: document.getElementById('ticker').textContent, can: GG.L.canFast(s) }; })()`);
ok(unlock.cleared === 10 && unlock.can === true && unlock.hidden === false && unlock.text === '1x', '通关第 10 关：2 倍速按钮出现', unlock);
ok(unlock.toast.indexOf('2 倍速') >= 0 && unlock.ticker.indexOf('2 倍速') >= 0, '通关第 10 关：提示解锁 2 倍速', { toast: unlock.toast, ticker: unlock.ticker });

/* 1.6 倍速切换 / 只缩放战斗时钟 / 持久化 */
let t0 = await ev(`GG.Battle.state.time`); await sleep(800); let t1 = await ev(`GG.Battle.state.time`);
const d1 = t1 - t0;
await click('#btnSpeed'); await sleep(120);
const on = await js(`(function(){ var s = GG.state.save, b = document.getElementById('btnSpeed'); return { fast: s.fast, text: b.textContent, cls: b.classList.contains('on'), toast: document.getElementById('toast').textContent, stored: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().fast }; })()`);
ok(on.fast === true && on.text === '2x' && on.cls === true && on.toast.indexOf('2x') >= 0 && on.stored === true, '切换到 2x：按钮/提示/落盘', on);
t0 = await ev(`GG.Battle.state.time`); await sleep(800); t1 = await ev(`GG.Battle.state.time`);
const d2 = t1 - t0;
ok(d1 > 0.4 && d2 > d1 * 1.5 && d2 < d1 * 2.7, '2x 只加速战斗时钟（1x=' + d1.toFixed(2) + 's/s，2x=' + d2.toFixed(2) + 's/s）', { d1, d2 });
await reload();
const persist = await js(`(function(){ var s = GG.state.save, b = document.getElementById('btnSpeed'); return { v: s.v, fast: s.fast, text: b.textContent, cls: b.classList.contains('on') }; })()`);
ok(persist.v === 6 && persist.fast === true && persist.text === '2x' && persist.cls === true, '刷新后 2x 状态保留', persist);
await click('#btnSpeed'); await sleep(120);
const off = await js(`(function(){ var s = GG.state.save, b = document.getElementById('btnSpeed'); return { fast: s.fast, text: b.textContent, toast: document.getElementById('toast').textContent }; })()`);
ok(off.fast === false && off.text === '1x' && off.toast.indexOf('1x') >= 0, '切回 1x：状态与提示', off);

/* 1.7 HUD 布局：390 与 320 不重叠、不出界 */
let lay = JSON.parse(await ev(layoutExpr));
ok(lay.overlap.length === 0 && lay.inside, '390×844：爆发/倍速按钮不与其他 HUD 重叠且不出界', lay);
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await sleep(450);
lay = JSON.parse(await ev(layoutExpr));
ok(lay.overlap.length === 0 && lay.inside, '320×568：爆发/倍速按钮不与其他 HUD 重叠且不出界', lay);
let ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0 && ov.docSW <= 320, '320×568 主界面无横向溢出', ov);
await ev(`(function(){ GG.Battle.state.hero.rage = 100; GG.UI.renderAll(); })()`); await sleep(150);
await shot('m45-02-burst-full-320.png');
await ev(`(function(){ GG.Battle.state.hero.rage = 0; GG.UI.renderAll(); })()`); await sleep(100);
await shot('m45-01-main-320.png');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(450);
await shot('m45-01-main-390.png');

/* ================= 2) 套装保护 ================= */
const mk = (slot, rar, ilvl, set, lock) => ({ slot, rar, ilvl, set: set || 0, affixes: [{ k: 'atk', v: 10 }], lock: lock || 0 });
const S2 = L.newSave(Date.now());
S2.guideStep = 9; S2.sound = false; S2.level = 30; S2.cls = 'warrior';
S2.cleared = 60; S2.stage = 61; S2.bestStage = 61; S2.kills = 0;
S2.gold = 20000; S2.lampLv = 6; S2.oil = 45;
S2.slotEnh = { weapon: 5, helmet: 2, armor: 0, boots: 0, necklace: 0, ring: 0 };
S2.equipped = {
  weapon: mk('weapon', 3, 10, 1), helmet: mk('helmet', 3, 10, 1), armor: mk('armor', 2, 8, 0),
  boots: mk('boots', 2, 8, 0), necklace: mk('necklace', 2, 8, 0), ring: mk('ring', 2, 8, 0)
};
S2.bag.items = [mk('weapon', 2, 5, 0), mk('helmet', 2, 5, 0)];
S2.skills = ['whirl', 'warcry', '']; S2.runes = ['keen', 'tough', ''];
S2.companions.unlocked = ['miner', 'sprite', 'fox']; S2.companions.team = ['miner', 'sprite'];
await loadSeed(S2);

await click('#btnBag'); await sleep(300);
const bagUi1 = await js(`(function(){ var rows = document.querySelectorAll('.bag-protect'); var on = document.querySelector('[data-setprotect="1"]'); var off = document.querySelector('[data-setprotect="0"]'); return { isProtect: GG.state.save.setProtect, rows: rows.length, onOn: on && on.classList.contains('on'), offOn: off && off.classList.contains('on'), tip: (document.querySelector('.bag-protect-tip')||{textContent:''}).textContent }; })()`);
ok(bagUi1.isProtect === true && bagUi1.rows === 1 && bagUi1.onOn === true && bagUi1.offOn === false, '背包弹窗：套装保护默认开启', bagUi1);
ok(bagUi1.tip.indexOf('拆散') >= 0 && bagUi1.tip.indexOf('2 / 4 / 6') >= 0, '背包弹窗：保护说明文案', bagUi1.tip);

/* 保护开启：开灯掉落更强散件 → 不换上、进背包、ticker 提示 */
const betterChk = await js(`(function(){ var s = GG.state.save; return GG.L.power(GG.L.statsWithEquip(s, 'weapon', { slot:'weapon', rar:5, ilvl:30, set:0, affixes:[], lock:0 })) > GG.state.power; })()`);
ok(betterChk === true, '前置：散件单件战力高于当前 2 件套（会拆套）', betterChk);
await ev(`(function(){ window.__origRoll = GG.L.rollDrop; GG.L.rollDrop = function(){ return { item: { slot:'weapon', rar:5, ilvl:30, set:0, affixes:[], lock:0 }, pity: 0 }; }; })()`);
await click('#btnLamp'); await sleep(300);
await ev(`GG.L.rollDrop = window.__origRoll;`);
const prot1 = await js(`(function(){ var s = GG.state.save; var bw = s.bag.items.filter(function(it){ return it.slot==='weapon' && it.rar===5; }); return { eqRar: s.equipped.weapon.rar, eqSet: s.equipped.weapon.set, bagStrong: bw.length, ticker: document.getElementById('ticker').textContent, protect: s.setProtect }; })()`);
ok(prot1.protect === true && prot1.eqRar === 3 && prot1.eqSet === 1 && prot1.bagStrong === 1, '开启保护：更强散件不自动换上、进入背包', prot1);
ok(prot1.ticker.indexOf('拆散菇菇套（2→0）') >= 0 && prot1.ticker.indexOf('放入背包') >= 0, '开灯 ticker 提示拆套并放入背包', prot1.ticker);

/* 关闭保护：同样掉落会换上 */
await click('[data-setprotect="0"]'); await sleep(300);
const offUi = await js(`(function(){ var s = GG.state.save; var on = document.querySelector('[data-setprotect="1"]'), off = document.querySelector('[data-setprotect="0"]'); return { protect: s.setProtect, onOn: on.classList.contains('on'), offOn: off.classList.contains('on'), banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, stored: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().setProtect }; })()`);
ok(offUi.protect === false && offUi.onOn === false && offUi.offOn === true && offUi.banner.indexOf('关闭') >= 0 && offUi.stored === false, '背包弹窗关闭保护并落盘', offUi);
await ev(`(function(){ window.__origRoll = GG.L.rollDrop; GG.L.rollDrop = function(){ return { item: { slot:'weapon', rar:5, ilvl:30, set:0, affixes:[], lock:0 }, pity: 0 }; }; })()`);
await click('#btnLamp'); await sleep(300);
await ev(`GG.L.rollDrop = window.__origRoll;`);
const prot2 = await js(`(function(){ var s = GG.state.save; return { eqRar: s.equipped.weapon.rar, eqSet: s.equipped.weapon.set, ticker: document.getElementById('ticker').textContent }; })()`);
ok(prot2.eqRar === 5 && prot2.eqSet === 0 && prot2.ticker.indexOf('已换上') >= 0, '关闭保护：恢复按战力自动换装', prot2);

/* ================= 3) 构筑预设（重新载入 S2 干净状态） ================= */
await loadSeed(S2);
await click('#btnChar'); await sleep(320);
const cp1 = await js(`(function(){ var cards = document.querySelectorAll('.cp-preset'); return { title: document.getElementById('modalTitle').textContent, cards: cards.length, empty: cards[0] ? cards[0].classList.contains('empty') : false, sum: cards[0] ? cards[0].querySelector('.cp-preset-sum').textContent : '', saves: document.querySelectorAll('[data-pssave]').length, applies: document.querySelectorAll('[data-psapply]').length }; })()`);
ok(cp1.title === '人物面板' && cp1.cards === 3 && cp1.empty && cp1.sum.indexOf('空预设') >= 0 && cp1.saves === 3 && cp1.applies === 0, '人物面板：3 个空预设卡片', cp1);
await shot('m45-03-char-presets-empty-390.png');

/* 保存当前 → 预设 1 */
await click('[data-pssave="0"]'); await sleep(320);
const saved1 = await js(`(function(){ var s = GG.state.save; var cards = document.querySelectorAll('.cp-preset'); return { title: document.getElementById('modalTitle').textContent, filled: !!s.presets[0], items: s.presets[0] ? Object.keys(s.presets[0].items).length : 0, card0: cards[0].textContent, toast: document.getElementById('toast').textContent, applies: document.querySelectorAll('[data-psapply]').length, clears: document.querySelectorAll('[data-psclear]').length }; })()`);
ok(saved1.title === '人物面板' && saved1.filled && saved1.items === 6 && saved1.card0.indexOf('6 件装备') >= 0 && saved1.card0.indexOf('菇菇 2') >= 0 && saved1.toast.indexOf('预设 1 已保存') >= 0, '保存当前：预设 1 记录 6 件装备/技能/符文/同伴', saved1);
ok(saved1.applies === 1 && saved1.clears === 1 && saved1.card0.indexOf('技能 2') >= 0 && saved1.card0.indexOf('符文 2') >= 0 && saved1.card0.indexOf('同伴 2') >= 0, '预设卡片摘要含装备/技能/符文/同伴', saved1.card0);
await shot('m45-04-char-presets-saved-390.png');
await click('#mOk'); await sleep(220);

/* 改乱当前配置：换武器 / 换技能 / 换符文 / 换同伴 */
const mod = await js(`(function(){
  var s = GG.state.save;
  var wi = s.bag.items.findIndex(function(it){ return it.slot === 'weapon'; });
  var eq = GG.L.equipFromBag(s, wi);
  GG.L.equipSkill(s, 0, 'shieldbash');
  GG.L.equipRune(s, 0, 'lethal');
  GG.L.toggleTeam(s, 'sprite'); GG.L.toggleTeam(s, 'fox');
  GG.UI.renderAll();
  return { eqOk: eq.ok, weaponRar: s.equipped.weapon.rar, bag: s.bag.items.length, skills: s.skills, runes: s.runes, team: s.companions.team, enh: s.slotEnh.weapon };
})()`);
ok(mod.eqOk && mod.weaponRar === 2 && mod.skills[0] === 'shieldbash' && mod.runes[0] === 'lethal' && mod.team.join('|') === 'miner|fox', '前置：当前配置已改变（武器/技能/符文/同伴）', mod);

await click('#btnChar'); await sleep(320);
await click('[data-psapply="0"]'); await sleep(320);
const applyConfirm = await js(`(function(){ var b = document.getElementById('modalBody'); return { title: document.getElementById('modalTitle').textContent, text: b.textContent }; })()`);
ok(applyConfirm.title === '应用预设' && applyConfirm.text.indexOf('6 件装备') >= 0 && applyConfirm.text.indexOf('部位强化保留') >= 0 && applyConfirm.text.indexOf('已不在') < 0, '应用前确认：摘要与规则说明', applyConfirm);
await click('#mConfirm'); await sleep(320);
const applied = await js(`(function(){ var s = GG.state.save; return { title: document.getElementById('modalTitle').textContent, weaponRar: s.equipped.weapon.rar, weaponSet: s.equipped.weapon.set, enh: s.slotEnh.weapon, bag: s.bag.items.length, skills: s.skills, runes: s.runes, team: s.companions.team, toast: document.getElementById('toast').textContent, cards: document.querySelectorAll('.cp-preset').length }; })()`);
ok(applied.title === '人物面板' && applied.weaponRar === 3 && applied.weaponSet === 1, '应用预设 1：装备恢复为快照', applied);
ok(applied.enh === 5 && applied.bag === mod.bag, '应用预设：部位强化保留、背包件数净不变', { enh: applied.enh, bag: applied.bag, before: mod.bag });
ok(applied.skills.join('|') === 'whirl|warcry|' && applied.runes.join('|') === 'keen|tough|' && applied.team.join('|') === 'miner|sprite', '应用预设：技能/符文/同伴恢复', { skills: applied.skills, runes: applied.runes, team: applied.team });
ok(applied.toast.indexOf('已应用预设 1') >= 0 && applied.toast.indexOf('换上') >= 0 && applied.toast.indexOf('已不在') < 0, '应用预设：提示换上件数', applied.toast);

/* 同时应用后的再次应用为幂等（toast 不再显示换上） */
await click('[data-psapply="0"]'); await sleep(300); await click('#mConfirm'); await sleep(300);
const appliedAgain = await js(`(function(){ var s = GG.state.save; return { bag: s.bag.items.length, toast: document.getElementById('toast').textContent }; })()`);
ok(appliedAgain.bag === mod.bag && appliedAgain.toast.indexOf('换上') < 0, '重复应用同一预设：幂等、无多余换装', appliedAgain);

/* 覆盖保存（确认弹窗） */
await click('[data-pssave="0"]'); await sleep(300);
const overConfirm = await js(`document.getElementById('modalTitle').textContent`);
ok(overConfirm === '保存预设', '覆盖已保存预设：弹出确认', overConfirm);
await click('#mConfirm'); await sleep(300);
const overSaved = await js(`(function(){ var s = GG.state.save; return { title: document.getElementById('modalTitle').textContent, toast: document.getElementById('toast').textContent, items: Object.keys(s.presets[0].items).length }; })()`);
ok(overSaved.title === '人物面板' && overSaved.toast.indexOf('预设 1 已保存') >= 0 && overSaved.items === 6, '覆盖保存：预设 1 已更新', overSaved);

/* 保存预设 2，然后让快照中的武器被分解 → 失效提示 + 保留当前装备 */
await click('[data-pssave="1"]'); await sleep(320);
const saved2 = await js(`(function(){ var s = GG.state.save; return { filled: !!s.presets[1], toast: document.getElementById('toast').textContent }; })()`);
ok(saved2.filled && saved2.toast.indexOf('预设 2 已保存') >= 0, '保存预设 2（空槽直接保存）', saved2);
await click('#mOk'); await sleep(220);
const broken = await js(`(function(){
  var s = GG.state.save;
  var wi = s.bag.items.findIndex(function(it){ return it.slot === 'weapon'; });
  GG.L.equipFromBag(s, wi); /* 弱武器上身，强武器进包 */
  var si = s.bag.items.findIndex(function(it){ return it.slot === 'weapon' && it.rar === 3; });
  var g = GG.L.salvageBag(s, si); /* 分解快照中的强武器 */
  GG.UI.renderAll();
  return { equippedRar: s.equipped.weapon.rar, bag: s.bag.items.length, salvaged: g };
})()`);
ok(broken.equippedRar === 2 && broken.salvaged > 0, '前置：预设 2 快照中的武器已被分解', broken);
await click('#btnChar'); await sleep(320);
const missInfo = await js(`(function(){ var c = document.querySelectorAll('.cp-preset')[1]; return { text: c.textContent, miss: c.querySelectorAll('.cp-preset-miss').length }; })()`);
ok(missInfo.miss === 1 && missInfo.text.indexOf('1 件已失效') >= 0, '预设卡片显示「1 件已失效」', missInfo.text);
await click('[data-psapply="1"]'); await sleep(320);
const missConfirm = await js(`document.getElementById('modalBody').textContent`);
ok(missConfirm.indexOf('1 件装备已不在') >= 0, '应用确认文案提示失效件', missConfirm);
await click('#mConfirm'); await sleep(320);
const missResult = await js(`(function(){ var s = GG.state.save; return { weaponRar: s.equipped.weapon.rar, toast: document.getElementById('toast').textContent, title: document.getElementById('modalTitle').textContent }; })()`);
ok(missResult.weaponRar === 2 && missResult.toast.indexOf('已应用预设 2') >= 0 && missResult.toast.indexOf('武器 的装备已不在') >= 0 && missResult.toast.indexOf('保留当前装备') >= 0, '失效件保留当前装备并提示', missResult);

/* 清空预设 1 */
await click('[data-psclear="0"]'); await sleep(300);
const clearConfirm = await js(`document.getElementById('modalTitle').textContent`);
ok(clearConfirm === '清空预设', '清空预设：弹出确认', clearConfirm);
await click('#mConfirm'); await sleep(300);
const cleared0 = await js(`(function(){ var s = GG.state.save; var c = document.querySelectorAll('.cp-preset')[0]; return { empty: c.classList.contains('empty'), p0: s.presets[0], p1: !!s.presets[1], toast: document.getElementById('toast').textContent, weaponRar: s.equipped.weapon.rar }; })()`);
ok(cleared0.empty && cleared0.p0 === null && cleared0.p1 === true && cleared0.toast.indexOf('预设 1 已清空') >= 0 && cleared0.weaponRar === 2, '清空预设 1：快照清空、不影响当前装备', cleared0);
await shot('m45-05-char-presets-after-clear-390.png');
await click('#mOk'); await sleep(220);

/* 320 / 390 / 480 布局与截图 */
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await sleep(450);
await click('#btnChar'); await sleep(320);
ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0 && ov.docSW <= 320, '320×568 人物面板（含预设区）无横向溢出', ov);
await shot('m45-06-char-presets-320.png');
await click('#mOk'); await sleep(220);
await click('#btnBag'); await sleep(320);
ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0 && ov.docSW <= 320, '320×568 背包弹窗（含保护开关）无横向溢出', ov);
await shot('m45-07-bag-protect-320.png');
await click('#mOk'); await sleep(220);
await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 854, deviceScaleFactor: 2, mobile: true }); await sleep(450);
ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0, '480×854 主界面无横向溢出', ov);
await click('#btnChar'); await sleep(320);
ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0, '480×854 人物面板无横向溢出', ov);
await shot('m45-08-char-presets-480.png');
await click('#mOk'); await sleep(220);
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(450);

/* 设置页版本 / 导出码 / 导入提示 */
await click('#btnSettings'); await sleep(300);
const setUi = await js(`(function(){ var a = document.getElementById('expArea'); var imp = document.getElementById('impArea'); var note = document.querySelector('.set-note'); return { exp: a.value.slice(0, 6), imp: imp.placeholder, note: note ? note.textContent : '' }; })()`);
ok(setUi.exp === 'GUGU7.' && setUi.imp.indexOf('GUGU7.') >= 0 && setUi.imp.indexOf('GUGU6.') >= 0 && setUi.imp.indexOf('GUGU4.') >= 0 && setUi.note.indexOf('v2.1.0') >= 0, '设置页：GUGU7 账号导出码 / 导入提示 / v2.1.0 文案', setUi);
await click('#mOk'); await sleep(220);

/* 刷新后预设与存档字段保留 */
await reload();
const persisted = await js(`(function(){ var s = GG.state.save; return { v: s.v, p0: s.presets[0], p1: !!s.presets[1], protect: s.setProtect, nextUid: s.nextUid, uid: s.equipped.weapon.uid, bagUidOk: s.bag.items.every(function(it){ return it.uid > 0; }) }; })()`);
ok(persisted.v === 6 && persisted.p0 === null && persisted.p1 === true && persisted.protect === true && persisted.nextUid > 0 && persisted.uid > 0 && persisted.bagUidOk, '刷新后：v6 角色存档、预设 2 保留、预设 1 已清空、保护开启、uid 齐全', persisted);

/* ?art=0 回退下功能照常 */
await send('Page.navigate', { url: URL + '?art=0' }); await sleep(950);
const noArt = await js(`(function(){ var b = document.getElementById('btnBurst'), sp = document.getElementById('btnSpeed'); return { burst: !!b && getComputedStyle(b).display !== 'none', speed: !!sp && getComputedStyle(sp).display !== 'none', speedText: sp ? sp.textContent : '', boot: document.getElementById('boot').className, burstFn: typeof GG.Battle.burst }; })()`);
ok(noArt.burst && noArt.speed && noArt.speedText === '1x' && noArt.burstFn === 'function', '?art=0：灯焰与倍速按钮照常显示可用', noArt);
ov = JSON.parse(await ev(overflowExpr));
ok(ov.overflow.length === 0, '?art=0 主界面无横向溢出', ov);
await shot('m45-09-noart-390.png');

await sleep(200);
console.log(`\nv1.7 端到端测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill();
rmSync(PROFILE, { recursive: true, force: true });
process.exit(fail || errors.length ? 1 : 0);
