// M4.9 / v2.1 端到端验收：遗物（12 件 / 3 槽）+ 菇灵觉醒（Lv.60 精华 / 9 天赋）+ 体验补完（技能冷却小图标 / 背包逐项对比 / 塔里程碑进度）
// 覆盖：战斗区技能冷却、塔里程碑行、人物面板遗物/觉醒区、遗物选择/装备/互换/卸下/未解锁置灰、
//       余烬之心爆发倍率实测、觉醒购买/前置/精华不足/未到 Lv.60、精华与塔里程碑发放、刷新持久化、
//       背包展开对比/收起、低进度锁定态与转职按钮避让、三档视口、设置版本 v2.1.0 / GUGU7 导出含新字段、?art=0 回退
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
const PORT = 9354;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m49');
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
async function loadSeed(obj, wait = 1200, url) {
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(obj))})}catch(e){}` });
  await send('Page.navigate', { url: url || URL });
  await sleep(wait);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await sleep(300);
}
async function reload(wait = 1200, url) { await send('Page.navigate', { url: url || URL }); await sleep(wait); }

const calmExpr = `(function(){
  var B = GG.Battle.state;
  if (B) { B.enemies = []; B.shots = []; B.spawnIdx = 0; B.spawnTimer = 999; B.phase = 'fight'; B.banner = null; }
  return true;
})()`;
const calm = () => ev(calmExpr);

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

function mkChar(name, stage, level, cls, tweak) {
  const s = L.newSave(Date.now());
  s.name = name; s.guideStep = 4; s.sound = false; s.music = false;
  s.stage = stage; s.cleared = Math.max(0, stage - 1); s.bestStage = stage; s.level = level; s.cls = cls;
  if (tweak) tweak(s);
  return s;
}
function highChar(tweak) {
  return mkChar('觉醒狂战', 115, 60, 'berserker', s => {
    s.cleared = 105; s.gold = 88888; s.lampLv = 9; s.oil = 50; s.books = 6; s.totalLamps = 520; s.essence = 5000;
    s.skills = ['bloodwhirl', 'bloodrage', 'earthsplit']; s.runes = ['keen', 'tough', 'lethal'];
    s.chBest.dps = 'S'; s.chBest.bossrush = 'A'; s.chSlot = 'ring'; s.life.digs = 60; s.life.harvest = 35;
    D.SLOTS.forEach((sl, ii) => {
      s.slotEnh[sl.key] = ii;
      s.equipped[sl.key] = { uid: 3 + ii, slot: sl.key, rar: 3, ilvl: 100, set: 1, affixes: [{ k: 'atk', v: 20 }], lock: 0 };
    });
    s.bag.items = [
      { uid: 20, slot: 'weapon', rar: 4, ilvl: 105, set: 2, affixes: [{ k: 'atk', v: 30 }, { k: 'crit', v: 5 }], lock: 0 },
      { uid: 21, slot: 'ring', rar: 3, ilvl: 90, set: 1, affixes: [], lock: 0 }
    ];
    s.nextUid = 30;
    if (tweak) tweak(s);
  });
}
function lowChar(tweak) {
  return mkChar('新生菇', 50, 10, 'novice', s => {
    s.cleared = 50; s.gold = 3000; s.lampLv = 3; s.skills = ['smash', '', '']; s.runes = ['keen', '', ''];
    s.life.digs = 5; s.life.harvest = 2; s.totalLamps = 40; s.books = 1;
    D.SLOTS.forEach((sl, ii) => { s.slotEnh[sl.key] = 1; s.equipped[sl.key] = { uid: 3 + ii, slot: sl.key, rar: 2, ilvl: 40, set: 0, affixes: [], lock: 0 }; });
    s.bag.items = [{ uid: 20, slot: 'weapon', rar: 2, ilvl: 50, set: 0, affixes: [{ k: 'atk', v: 5 }], lock: 0 }];
    s.nextUid = 30;
    if (tweak) tweak(s);
  });
}
function mkProfile(ch, settings) { return { v: 7, active: 0, guideDone: true, settings: settings || { sound: false, music: false }, slots: [ch, null, null] }; }

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

/* ============================================================
 * 1) 加载高进度角色：技能冷却小图标 / 塔里程碑行 / 战斗区基本态
 * ============================================================ */
await loadSeed(mkProfile(highChar()));
await calm();
const hud0 = await js(`(function(){
  var B = GG.Battle.state, h = B.hero;
  var rect = function(sel){ var e = document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:Math.round(r.width),h:Math.round(r.height)}; };
  var scd = Array.from(document.querySelectorAll('#skillCd .scd'));
  return {
    scdShown: !document.getElementById('skillCd').classList.contains('hidden'),
    scdN: scd.length, scdImg: scd.filter(function(x){ return x.querySelector('img') && x.querySelector('img').getAttribute('src').indexOf('skill_') >= 0; }).length,
    scdRects: scd.map(function(x){ return rect('#skillCd'); })[0],
    battle: rect('#battle'), lv: rect('.lv-chip'), burst: rect('#btnBurst'), stage: rect('.stage-chip'),
    affixText: document.getElementById('stageAffix').innerText,
    affixDesc: document.getElementById('stageAffix')._desc || '',
    timers: (h.skillTimers || []).slice()
  };
})()`);
ok(hud0.scdShown && hud0.scdN === 3 && hud0.scdImg === 3, '战斗区显示 3 个技能冷却小图标（复用技能图标）', hud0);
ok(hud0.affixText.indexOf('里程碑 5/10') >= 0 && hud0.affixDesc.indexOf('里程碑奖励') >= 0, '无尽塔 15 层词缀行显示「里程碑 5/10」+ 点击说明', { t: hud0.affixText, d: hud0.affixDesc });
ok(hud0.scdRects && hud0.battle && hud0.scdRects.t >= hud0.lv.b && hud0.scdRects.b < hud0.battle.b && hud0.scdRects.r <= hud0.battle.r, '技能冷却行位于等级条下方、战斗区内', { scd: hud0.scdRects, lv: hud0.lv, battle: hud0.battle });
await shot('m49-01-battle-hud.png');

/* 冷却倒计时实时刷新：强制 3 个技能冷却，检查遮罩数字与 ready 类 */
await ev(`(function(){ GG.Battle.state.hero.skillTimers = [3.4, 0, 1.2]; GG.Battle.state.hero.castLock = 99; return true; })()`);
await sleep(420);
const scd1 = await js(`(function(){
  var it = Array.from(document.querySelectorAll('#skillCd .scd'));
  return it.map(function(x){ return { ready: x.classList.contains('ready'), txt: (x.querySelector('b')||{textContent:''}).textContent }; });
})()`);
ok(scd1.length === 3 && !scd1[0].ready && /^[23]\.\d$/.test(scd1[0].txt) && scd1[1].ready && scd1[1].txt === '' && !scd1[2].ready && /^[01]\.\d$/.test(scd1[2].txt), '冷却中图标显示剩余秒数，就绪图标隐藏遮罩', scd1);
await ev(`(function(){ GG.Battle.state.hero.castLock = 0; GG.Battle.state.hero.skillTimers = [0, 0, 0]; return true; })()`);
await sleep(200);

/* ============================================================
 * 2) 人物面板：遗物区 / 觉醒区 结构与初始态
 * ============================================================ */
await click('#btnChar'); await sleep(320);
const panel0 = await js(`(function(){
  var body = document.getElementById('modalBody');
  var rl = body.querySelectorAll('.rl-row');
  return {
    title: modalTitle.textContent,
    rlN: rl.length, rlLocked: body.querySelectorAll('.rl-row.locked').length,
    rlEmpty: body.querySelectorAll('.rl-row.empty').length,
    rlSlots: body.querySelectorAll('[data-rlslot]').length,
    tlN: body.querySelectorAll('.tl-row').length, tlOn: body.querySelectorAll('.tl-btn.on').length, tlDisabled: body.querySelectorAll('.tl-btn[disabled]').length,
    branches: body.querySelectorAll('.tl-branch').length,
    headTexts: Array.from(body.querySelectorAll('.cp-title')).map(function(x){ return x.innerText; }),
    talOnIds: Array.from(body.querySelectorAll('.tl-btn.on')).map(function(x){ return x.getAttribute('data-talent'); }),
    blade1Text: (body.querySelector('[data-talent="blade1"]')||{innerText:''}).innerText,
    awNote: (body.querySelector('.aw-note')||{innerText:''}).innerText
  };
})()`);
ok(panel0.title === '人物面板' && panel0.rlN === 3 && panel0.rlLocked === 0 && panel0.rlEmpty === 3 && panel0.rlSlots === 3, '人物面板遗物区：3 个已解锁空遗物槽（高进度角色）', panel0);
ok(panel0.tlN === 9 && panel0.branches === 3 && panel0.tlOn === 3 && panel0.tlDisabled === 6 && panel0.talOnIds.join(',') === 'blade1,guard1,fort1', '菇灵觉醒：3 分支 × 3 层，仅一层可参悟', panel0);
ok(panel0.headTexts.some(function(t){ return t.indexOf('精华 5000') >= 0 && t.indexOf('0 / 9') >= 0; }) && panel0.blade1Text.indexOf('参悟 · 400') >= 0 && panel0.awNote === '', '觉醒标题显示精华/进度，一层按钮显示花费，Lv.60 无锁定提示', { heads: panel0.headTexts, b: panel0.blade1Text });
await ev(`document.querySelector('.rl-list').scrollIntoView({ block: 'center' })`); await sleep(250);
await shot('m49-02-char-relics.png');

/* ============================================================
 * 3) 遗物选择弹窗：装备 / 互换 / 卸下 / 属性生效 / 余烬之心爆发倍率实测
 * ============================================================ */
await click('[data-rlslot="0"]'); await sleep(300);
const pk0 = await js(`(function(){ return {
  title: modalTitle.textContent, n: document.querySelectorAll('[data-rlpick]').length,
  locked: document.querySelectorAll('[data-rlpick].locked').length,
  unequip: !!document.getElementById('rlUnequip'),
  ghost: !!document.querySelector('[data-rlpick="ember"]'),
  txt: (document.querySelector('.sk-pick-list')||{innerText:''}).innerText.slice(0, 120)
}; })()`);
ok(pk0.title === '遗物槽 1 · 选择遗物' && pk0.n === 12 && pk0.locked === 0 && !pk0.unequip && pk0.ghost, '遗物选择弹窗：12 件全解锁、空槽无卸下按钮', pk0);

await click('[data-rlpick="ember"]'); await sleep(420);
const eq1 = await js(`(function(){ var s = GG.state.save, raw = JSON.parse(localStorage.getItem('${KEY}')); var rs = raw.slots ? raw.slots[raw.active] : raw; return {
  title: modalTitle.textContent, relics: s.relics.join('|'), rawRelics: rs.relics.join('|'),
  burstAdd: GG.state.stats.burstMultAdd, burstGain: GG.state.stats.burstGainMul,
  rowTxt: (document.querySelector('.rl-list')||{innerText:''}).innerText.slice(0, 120),
  hasUnequip: false
}; })()`);
ok(eq1.title === '人物面板' && eq1.relics === 'ember||' && eq1.rawRelics === 'ember||', '装备余烬之心到槽 1 并落盘，返回人物面板', eq1);
ok(eq1.burstAdd === 1 && eq1.burstGain === 0.85 && eq1.rowTxt.indexOf('余烬之心') >= 0 && eq1.rowTxt.indexOf('灯焰爆发倍率 +1.0') >= 0, '余烬之心生效：burstMultAdd=1 / burstGainMul=0.85，面板显示效果', eq1);

/* 装上守夜灯到槽 2 */
await click('[data-rlslot="1"]'); await sleep(300);
await click('[data-rlpick="warden"]'); await sleep(400);
const eq2 = await js(`(function(){ var s = GG.state.save; return { relics: s.relics.join('|'), shieldBoost: GG.state.stats.shieldBoost, breakPct: GG.state.stats.shieldBreakPct }; })()`);
ok(eq2.relics === 'ember|warden|' && eq2.shieldBoost === 1.4 && eq2.breakPct === 0.08, '装备守夜灯到槽 2：护盾 +40% / 破盾爆炸 8%', eq2);

/* 把守夜灯装到槽 1：与槽 2 的余烬之心互换 */
await click('[data-rlslot="0"]'); await sleep(300);
const tags = await js(`(function(){ var b = document.querySelector('[data-rlpick="warden"]'); return { txt: b.innerText, on: b.classList.contains('on') }; })()`);
ok(tags.txt.indexOf('槽 2') >= 0, '选择弹窗给已在别槽的遗物标「槽 2」', tags);
await click('[data-rlpick="warden"]'); await sleep(420);
const eq3 = await js(`(function(){ var s = GG.state.save; return { relics: s.relics.join('|'), burstAdd: GG.state.stats.burstMultAdd, shieldBoost: GG.state.stats.shieldBoost }; })()`);
ok(eq3.relics === 'warden|ember|' && eq3.burstAdd === 1 && eq3.shieldBoost === 1.4, '遗物装到已占用槽位：与另一槽互换', eq3);

/* 卸下槽 1 的守夜灯（此时槽 1=warden, 槽 2=ember） */
await click('[data-rlslot="0"]'); await sleep(300);
const hasUn = await js(`(function(){ return !!document.getElementById('rlUnequip'); })()`);
ok(hasUn === true, '已装备的槽位在选择弹窗出现「卸下当前遗物」', hasUn);
await click('#rlUnequip'); await sleep(420);
const eq4 = await js(`(function(){ var s = GG.state.save; return { relics: s.relics.join('|'), shieldBoost: GG.state.stats.shieldBoost, burstAdd: GG.state.stats.burstMultAdd }; })()`);
ok(eq4.relics === '|ember|' && eq4.shieldBoost === 1 && eq4.burstAdd === 1, '卸下遗物：清空槽位并撤销其属性/特效', eq4);

/* 余烬之心爆发倍率实测：单敌 10 万血、固定攻击 100 / 0 暴击 / 技能增伤 1，爆发伤害应落在 100×4.5×(0.95~1.08) */
const burstProbe = await js(`(function(){
  var B = GG.Battle.state, h = B.hero, st = GG.state.stats;
  calm: { B.enemies = []; B.shots = []; B.spawnIdx = 0; B.spawnTimer = 999; B.phase = 'fight'; B.banner = null; }
  st.atk = 100; st.crit = 0; st.critMult = 1; st.skillDmg = 1; st.bossDmg = 1; st.normalDmgMul = 1; st.spd = 1;
  var e = { idx: 0, x: h.x + 90, yJit: 0, hp: 100000, maxHp: 100000, atk: 0, baseAtk: 0, isBoss: false, isChap: false, kind: 0, speed: 0, state: 'cool', timer: 999, flash: 0, seed: 1, dead: false, deadT: 0, lunge: 0, enraged: false, enrageT: 0, gold: 0, exp: 0, atkGap: 1, surge: 0, burn: null, dummy: true, split: false, regenT: 0 };
  h.buff = null; B.enemies = [e]; h.rage = 100; h.skillTimers = [0, 0, 0]; h.castLock = 99;
  var before = e.hp, okB = GG.Battle.burst();
  var res = { ok: okB, dealt: before - e.hp, burstAdd: st.burstMultAdd, rage: h.rage };
  B.enemies = []; B.shots = []; return res;
})()`);
ok(burstProbe.ok && burstProbe.dealt >= 427 && burstProbe.dealt <= 487 && burstProbe.burstAdd === 1 && burstProbe.rage === 0, '余烬之心实测：灯焰爆发伤害 = 攻击×4.5（427–487），释放后清零', burstProbe);

/* ============================================================
 * 4) 菇灵觉醒：参悟 / 前置 / 精华不足 / 属性与持久化
 * ============================================================ */
const stBefore = await js(`(function(){ return { atk: GG.state.stats.atk, bossDmg: GG.state.stats.bossDmg, essence: GG.state.save.essence }; })()`);
await click('[data-talent="blade1"]'); await sleep(420);
const t1 = await js(`(function(){ var s = GG.state.save, body = document.getElementById('modalBody'); return {
  title: modalTitle.textContent, essence: s.essence, talents: Object.keys(s.talents).join(','), count: GG.L.talentCount(s),
  atk: GG.state.stats.atk, b1disabled: (body.querySelector('[data-talent="blade1"]')||{disabled:false}).disabled,
  b1txt: (body.querySelector('[data-talent="blade1"]')||{innerText:''}).innerText,
  b2on: (body.querySelector('[data-talent="blade2"]')||{classList:{contains:function(){return false;}}}).classList.contains('on'),
  b3txt: (body.querySelector('[data-talent="blade3"]')||{innerText:''}).innerText
}; })()`);
ok(t1.essence === 4600 && t1.talents === 'blade1' && t1.count === 1 && t1.atk > stBefore.atk, '参悟「锋刃」：扣 400 精华、攻击提升', { t1, stBefore });
ok(t1.b1disabled && t1.b1txt.indexOf('已参悟') >= 0 && t1.b2on && t1.b3txt.indexOf('需「破势」') >= 0, '参悟后按钮变已参悟，二层解锁，三层仍受前置限制', t1);

await click('[data-talent="blade2"]'); await sleep(420);
const t2 = await js(`(function(){ var s = GG.state.save; return { essence: s.essence, bossDmg: GG.state.stats.bossDmg, talents: Object.keys(s.talents).join(',') }; })()`);
ok(t2.essence === 3400 && t2.bossDmg === 1.15 && t2.talents === 'blade1,blade2', '参悟「破势」：扣 1200，对 BOSS 伤害 ×1.15', t2);

await click('[data-talent="guard1"]'); await sleep(400);
await click('[data-talent="blade3"]'); await sleep(420);
const t3 = await js(`(function(){ var s = GG.state.save, body = document.getElementById('modalBody'); return {
  essence: s.essence, talents: Object.keys(s.talents).join(','), skillCd: GG.state.stats.skillCd, skillDmg: GG.state.stats.skillDmg,
  g2txt: (body.querySelector('[data-talent="guard2"]')||{innerText:''}).innerText,
  g2disabled: (body.querySelector('[data-talent="guard2"]')||{disabled:false}).disabled,
  b3disabled: (body.querySelector('[data-talent="blade3"]')||{disabled:false}).disabled
}; })()`);
ok(t3.essence === 0 && t3.talents.split(',').sort().join(',') === 'blade1,blade2,blade3,guard1' && t3.b3disabled && t3.g2disabled && t3.g2txt.indexOf('精华 1200') >= 0, '参悟「终式」后精华归零；精华不足时按钮禁用并显示所需精华', t3);
await ev(`document.querySelector('.tl-list').scrollIntoView({ block: 'start' })`); await sleep(250);
await shot('m49-03-char-talents.png');
await click('#modalBody #mOk'); await sleep(250);

/* 刷新持久化：遗物 / 精华 / 天赋 */
await reload();
await calm();
const afterReload = await js(`(function(){ var s = GG.state.save; return { relics: s.relics.join('|'), essence: s.essence, talents: Object.keys(s.talents).join(','), bossDmg: GG.state.stats.bossDmg, skillCd: GG.state.stats.skillCd, burstAdd: GG.state.stats.burstMultAdd }; })()`);
ok(afterReload.relics === '|ember|' && afterReload.essence === 0 && afterReload.talents === 'blade1,blade2,blade3,guard1' && afterReload.bossDmg === 1.15 && afterReload.burstAdd === 1, '刷新后遗物 / 精华 / 天赋与属性完整保留', afterReload);

/* ============================================================
 * 5) 塔里程碑精华发放（onStageClear）
 * ============================================================ */
const tmBefore = await js(`(function(){ var s = GG.state.save; s.cleared = 109; s.stage = 111; s.kills = 0; return { essence: s.essence || 0, gold: s.gold, books: s.books, ore: s.mine.ore }; })()`);
await ev(`(function(){ GG.onStageClear(110, 500); return true; })()`);
await sleep(300);
const tmAfter = await js(`(function(){ var s = GG.state.save; return { essence: s.essence, gold: s.gold, books: s.books, ore: s.mine.ore, cleared: s.cleared, ticker: document.getElementById('ticker').innerText }; })()`);
ok(tmAfter.cleared === 110 && tmAfter.essence === tmBefore.essence + 250 && tmAfter.gold > tmBefore.gold && tmAfter.books === tmBefore.books + 1 && tmAfter.ore === tmBefore.ore + 22, '无尽塔 10 层里程碑：金币/技能书 1/矿石 22/精华 +250 入账', { tmBefore, tmAfter });
ok(tmAfter.ticker.indexOf('菇灵精华 +250') >= 0, '里程碑提示包含菇灵精华 +250', tmAfter.ticker);

/* ============================================================
 * 6) 背包点行展开：逐项属性对比 / 收起
 * ============================================================ */
await click('#btnBag'); await sleep(360);
const bag0 = await js(`(function(){ return { title: modalTitle.textContent, rows: document.querySelectorAll('.bag-row').length, details: document.querySelectorAll('.bag-detail').length, arrow: (document.querySelector('.bag-arrow')||{textContent:''}).textContent }; })()`);
ok(bag0.title === '背包' && bag0.rows === 2 && bag0.details === 0 && bag0.arrow === '▸', '背包初始未展开（2 件装备，箭头 ▸）', bag0);
await click('.bag-main[data-bagexpand="0"]'); await sleep(360);
const bag1 = await js(`(function(){ var d = document.querySelector('.bag-detail'); var t = d ? d.innerText : ''; return { open: document.querySelectorAll('.bag-row.open').length, details: document.querySelectorAll('.bag-detail').length, text: t, arrow: (document.querySelector('.bag-row.open .bag-arrow')||{textContent:''}).textContent, acts: document.querySelectorAll('.bag-row.open .bag-acts .bag-btn').length }; })()`);
ok(bag1.open === 1 && bag1.details === 1 && bag1.arrow === '▾' && bag1.acts === 3, '点击背包行展开对比区（箭头 ▾，操作按钮保留）', bag1);
ok(bag1.text.indexOf('与当前【武器】对比') >= 0 && bag1.text.indexOf('战力 +') >= 0 && bag1.text.indexOf('攻击') >= 0 && bag1.text.indexOf('→') >= 0 && bag1.text.indexOf('（+') >= 0, '展开显示逐项属性「当前 → 新值（±差）」与战力差', bag1.text);
await shot('m49-04-bag-compare.png');
await click('.bag-main[data-bagexpand="0"]'); await sleep(340);
const bag2 = await js(`(function(){ return { details: document.querySelectorAll('.bag-detail').length, rows: document.querySelectorAll('.bag-row').length }; })()`);
ok(bag2.details === 0 && bag2.rows === 2, '再次点击同一行收起对比区', bag2);
await click('#modalBody #mOk'); await sleep(250);

/* ============================================================
 * 7) 设置页：版本 v2.1.0 + GUGU7 导出含新字段
 * ============================================================ */
await click('#btnSettings'); await sleep(320);
const setUi = await js(`(function(){ var ta = document.getElementById('expArea'); var note = document.querySelector('.set-note').innerText; return { note: note, code: ta ? ta.value : '' }; })()`);
const dec = L.decodeProfileCode(setUi.code);
const dch = dec && dec.kind === 'profile' ? dec.profile.slots[0] : null;
ok(setUi.note.indexOf('v2.1.0') >= 0 && setUi.code.indexOf('GUGU7.') === 0 && dec && dec.kind === 'profile', '设置页版本 v2.1.0，导出码仍为 GUGU7.（不升存档版本）', { note: setUi.note, p: setUi.code.slice(0, 8) });
ok(dch && dch.relics.join('|') === '|ember|' && dch.essence === 250 && dch.talents.blade1 === 1 && dch.talents.blade3 === 1, 'GUGU7 导出码包含遗物 / 精华 / 天赋字段', dch && { r: dch.relics, e: dch.essence, t: dch.talents });
await click('#modalBody #mOk'); await sleep(220);

/* ============================================================
 * 8) 低进度角色：锁定态 / 遗物未解锁置灰 / 觉醒未开启 / 转职按钮避让 + 三档视口
 * ============================================================ */
await loadSeed(mkProfile(lowChar()));
await calm();
const lowHud = await js(`(function(){
  var rect = function(sel){ var e = document.querySelector(sel); if (!e || e.classList.contains('hidden')) return null; var r = e.getBoundingClientRect(); return { l:r.left, t:r.top, r:r.right, b:r.bottom }; };
  var cd = document.getElementById('skillCd');
  return {
    evolveVis: !document.getElementById('btnEvolve').classList.contains('hidden'),
    cdLow: cd.classList.contains('low'), cdN: document.querySelectorAll('#skillCd .scd').length,
    cd: rect('#skillCd'), evolve: rect('#btnEvolve'), lv: rect('.lv-chip'), burst: rect('#btnBurst'), speed: rect('#btnSpeed'), stage: rect('.stage-chip'),
    overflow: Array.from(document.querySelectorAll('#app *')).filter(function(el){ var r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).length
  };
})()`);
function hit(a, b) { return !!(a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5); }
ok(lowHud.evolveVis && lowHud.cdLow && lowHud.cdN === 1, '未转职角色：转职按钮显示时技能冷却行自动下移（1 个技能图标）', lowHud);
ok(lowHud.cd && lowHud.lv && lowHud.evolve && lowHud.cd.t >= lowHud.lv.b && !hit(lowHud.cd, lowHud.evolve) && !hit(lowHud.cd, lowHud.burst) && !hit(lowHud.cd, lowHud.speed), '技能冷却行不与等级条 / 转职按钮 / 爆发 / 速度键重叠', lowHud);
await shot('m49-05-low-hud.png');

await click('#btnChar'); await sleep(320);
const lowPanel = await js(`(function(){ var body = document.getElementById('modalBody'); return {
  rlRows: body.querySelectorAll('.rl-row').length, rlLocked: body.querySelectorAll('.rl-row.locked').length, rlEmpty: body.querySelectorAll('.rl-row.empty').length,
  tlOn: body.querySelectorAll('.tl-btn.on').length, tlDisabled: body.querySelectorAll('.tl-btn[disabled]').length,
  b1txt: (body.querySelector('[data-talent="blade1"]')||{innerText:''}).innerText,
  awNote: (body.querySelector('.aw-note')||{innerText:''}).innerText,
  rlText: Array.from(body.querySelectorAll('.rl-row')).map(function(x){ return x.innerText.replace(/\\n/g, ' '); }).join(' | ')
}; })()`);
ok(lowPanel.rlRows === 3 && lowPanel.rlLocked === 2 && lowPanel.rlEmpty === 1 && lowPanel.rlText.indexOf('通关第 60 关解锁第 2 个遗物槽') >= 0 && lowPanel.rlText.indexOf('通关第 90 关解锁第 3 个遗物槽') >= 0, '低进度角色：仅 1 个遗物槽可用，其余显示解锁关卡', lowPanel.rlText);
ok(lowPanel.tlDisabled === 9 && lowPanel.tlOn === 0 && lowPanel.b1txt.indexOf('需 Lv.60') >= 0 && lowPanel.awNote.indexOf('Lv.60 开启') >= 0 && lowPanel.awNote.indexOf('25%') >= 0, '未满级角色：9 个天赋全部禁用并提示 Lv.60 开启 / 25% 转化', lowPanel);

await click('[data-rlslot="0"]'); await sleep(300);
const lowPick = await js(`(function(){
  var gl = document.querySelector('[data-rlpick="glutton"]'), fin = document.querySelector('[data-rlpick="finale"]');
  return { n: document.querySelectorAll('[data-rlpick]').length, locked: document.querySelectorAll('[data-rlpick].locked').length,
    emLocked: gl ? gl.classList.contains('locked') : null, emDisabled: gl ? gl.disabled : null, finTxt: fin ? fin.innerText : '', finDisabled: fin ? fin.disabled : null };
})()`);
ok(lowPick.n === 12 && lowPick.locked === 9 && lowPick.emLocked === true && lowPick.emDisabled === true && lowPick.finTxt.indexOf('未解锁 · 通关第 100 关') >= 0 && lowPick.finDisabled, '遗物选择弹窗：未满足条件的遗物置灰并显示解锁条件（9 件未解锁）', lowPick);
await shot('m49-06-low-relic-picker.png');
await click('#mCancel'); await sleep(250);
await click('#modalBody #mOk'); await sleep(220);

/* 三档视口：技能冷却 / HUD 无溢出、无重叠 */
for (const [w, h] of [[320, 568], [390, 844], [480, 854]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await sleep(420);
  const lo = await js(`(function(){
    var rect = function(sel){ var e = document.querySelector(sel); if (!e || e.classList.contains('hidden')) return null; var r = e.getBoundingClientRect(); return { l:r.left, t:r.top, r:r.right, b:r.bottom }; };
    var bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5)) bad.push(el.id || el.className || el.tagName); });
    var ab = document.getElementById('battle').getBoundingClientRect();
    return { cd: rect('#skillCd'), lv: rect('.lv-chip'), evolve: rect('#btnEvolve'), burst: rect('#btnBurst'), speed: rect('#btnSpeed'), battle: { t: ab.top, b: ab.bottom, l: ab.left, r: ab.right }, overflow: Array.from(new Set(bad)).slice(0, 5) };
  })()`);
  ok(lo.overflow.length === 0 && lo.cd && lo.cd.t >= lo.battle.t && lo.cd.b <= lo.battle.b && lo.cd.r <= lo.battle.r && lo.cd.l >= lo.battle.l && !hit(lo.cd, lo.lv) && !hit(lo.cd, lo.evolve) && !hit(lo.cd, lo.burst) && !hit(lo.cd, lo.speed), '视口 ' + w + '×' + h + '：技能冷却在战斗区内、不与 HUD 重叠、无横向溢出', lo);
  if (w === 320) await shot('m49-07-low-320.png');
}

/* ?art=0：技能冷却回退技能首字，无报错 */
await reload(1100, URL + '?art=0');
await calm();
const noArt = await js(`(function(){
  var it = Array.from(document.querySelectorAll('#skillCd .scd'));
  return { n: it.length, imgs: it.filter(function(x){ return !!x.querySelector('img'); }).length, chars: it.map(function(x){ return (x.querySelector('i')||{textContent:''}).textContent; }).join(''), btnRoster: !!document.getElementById('rosterFb') };
})()`);
ok(noArt.n === 1 && noArt.imgs === 0 && noArt.chars.length === 1, '?art=0：技能冷却图标回退技能首字', noArt);

ok(errors.length === 0, '全程无 console 错误 / 未捕获异常', errors.slice(0, 5));

console.log(`\nM4.9/v2.1 E2E: ${pass} 通过, ${fail} 失败`);
ws.close();
process.exit(fail ? 1 : 0);
