// M4 端到端测试：多技能槽（解锁/更换/互换/转职自动填充/战斗施放）+ 背包（入包/排序/装备/锁定/分解/一键分解/自动分解线/导出导入）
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
const PORT = 9349;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m4');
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
async function clickByText(rowSel, text, btnSel) {
  return await ev(`(function(){ var rows = Array.from(document.querySelectorAll(${JSON.stringify(rowSel)})); var r = rows.filter(function(x){ return x.textContent.indexOf(${JSON.stringify(text)}) >= 0; })[0]; if (!r) return 'no-row:' + ${JSON.stringify(text)}; var b = r.querySelector(${JSON.stringify(btnSel)}); if (!b) return 'no-btn'; if (b.disabled) return 'disabled'; b.click(); return 'ok'; })()`);
}
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); }
async function loadSeed(obj, wait = 950) {
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(obj))})}catch(e){}` });
  await send('Page.navigate', { url: URL });
  await sleep(wait);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await sleep(250);
}
const overflowExpr = `(function(){ var iw = innerWidth, bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) bad.push((el.id || el.className || el.tagName) + ' L' + Math.round(r.left) + '-R' + Math.round(r.right)); }); var q = function(s){ var e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().width) : -1; }; return JSON.stringify({iw: iw, docSW: document.documentElement.scrollWidth, appW: q('#app'), panelH: Math.round(document.querySelector('.panel').getBoundingClientRect().height), battleH: Math.round(document.getElementById('battle').getBoundingClientRect().height), overflow: [...new Set(bad)].slice(0, 8)}); })()`;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

/* ================= 1) 新手上路：技能槽随转职解锁 ================= */
const A = L.newSave(Date.now());
A.guideStep = 9; A.sound = false; A.level = 10; A.lampLv = 3; A.oil = 60; A.gold = 800;
await loadSeed(A);

ok(await ev(`!document.getElementById('btnEvolve').classList.contains('hidden')`), 'Lv.10 显示转职按钮');
await click('#btnChar'); await sleep(320);
let cs = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.sk-row')); return { title: modalTitle.textContent, rows: rows.map(function(r){ return { locked: r.classList.contains('locked'), name: (r.querySelector('.sk-name')||{innerText:''}).innerText.trim(), btn: !!r.querySelector('[data-skslot]') }; }), hasMeta: modalBody.innerText.indexOf('技能槽 1 / 1') >= 0, power: document.querySelector('.char-power b').innerText }; })()`);
ok(cs.title === '人物面板' && cs.rows.length === 3 && cs.rows[0].name.indexOf('重击') >= 0 && cs.rows[0].btn && cs.rows[1].locked && cs.rows[2].locked, '见习者人物面板：1 个已解锁技能槽 + 2 个未解锁', cs.rows);
ok(cs.hasMeta, '人物面板显示「技能槽 1 / 1」');
await ev(`document.querySelector('.sk-list').scrollIntoView({ block: 'center' })`); await sleep(200);
await shot('m4-01-char-skills.png');
await click('[data-skslot="0"]'); await sleep(320);
let pk = await js(`(function(){ return { title: modalTitle.textContent, items: Array.from(document.querySelectorAll('.sk-pick')).map(function(b){ return { k: b.getAttribute('data-pick'), disabled: b.disabled, text: b.innerText.replace(/\\n/g, ' ').slice(0, 40) }; }) }; })()`);
ok(pk.title.indexOf('技能槽 1') >= 0 && pk.items.length === 3 && pk.items[0].k === 'smash' && pk.items[0].disabled && pk.items[1].k === 'firstaid' && pk.items[2].k === 'fighting', '见习者技能池 3 个（重击当前 + 2 个通用技能）', pk);
await click('#modalBody #mCancel'); await sleep(280);
ok(await ev(`modalTitle.textContent`) === '人物面板', '技能选择「返回人物面板」回到人物面板');
await click('#modalBody #mOk'); await sleep(220);

// 一转：战士 → 2 槽，自动填入旋风斩
await click('#btnEvolve'); await sleep(320);
const evoText = await ev(`document.querySelector('#modalBody .opt-card[data-cls="warrior"]').innerText`);
ok(evoText.indexOf('旋风斩') >= 0 && evoText.indexOf('战吼') >= 0, '转职弹窗展示新职业技能（旋风斩/战吼）', evoText.slice(0, 60));
await shot('m4-02-evolve.png');
await click('#modalBody .opt-card[data-cls="warrior"]'); await sleep(450);
let sv = await js(`(function(){ var s = GG.state.save; return { cls: s.cls, skills: s.skills, slots: GG.L.skillSlotCount(s), toast: document.getElementById('toast').textContent, ticker: document.getElementById('ticker').textContent }; })()`);
ok(sv.cls === 'warrior' && sv.skills.join('|') === 'smash|whirl|' && sv.slots === 2, '转职战士：自动填入第 2 槽「旋风斩」', sv);
ok(sv.toast.indexOf('第 2 个技能槽') >= 0 && sv.ticker.indexOf('旋风斩') >= 0, '转职提示解锁第 2 技能槽与旋风斩', sv.toast);

// 人物面板：更换技能（选择战吼）+ 互换
await click('#btnChar'); await sleep(320);
cs = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.sk-row')); return { active: rows.filter(function(r){return !r.classList.contains('locked');}).length, locked: rows.filter(function(r){return r.classList.contains('locked');}).length, names: rows.map(function(r){ return (r.querySelector('.sk-name')||{innerText:''}).innerText.trim(); }), hasMeta: modalBody.innerText.indexOf('技能槽 2 / 2') >= 0, power: GG.state.power }; })()`);
ok(cs.active === 2 && cs.locked === 1 && cs.names[0].indexOf('重击') >= 0 && cs.names[1].indexOf('旋风斩') >= 0 && cs.hasMeta, '战士人物面板：2 个技能槽已解锁，第 3 槽未解锁', cs.names);
const powerW = cs.power;
await click('[data-skslot="1"]'); await sleep(320);
pk = await js(`(function(){ return { title: modalTitle.textContent, items: Array.from(document.querySelectorAll('.sk-pick')).map(function(b){ return b.getAttribute('data-pick'); }), cur: Array.from(document.querySelectorAll('.sk-tag')).map(function(t){ return t.textContent; }) }; })()`);
ok(pk.title.indexOf('技能槽 2') >= 0 && pk.items.join('|') === 'whirl|warcry|shieldbash|smash|firstaid|fighting' && pk.cur.indexOf('当前') >= 0, '战士技能选择弹窗列出 6 个可用技能（6 选 2）', pk);
await shot('m4-03-skill-picker.png');
await click('[data-pick="warcry"]'); await sleep(320);
sv = await js(`(function(){ var s = GG.state.save; return { skills: s.skills, title: modalTitle.textContent, power: GG.state.power, toast: document.getElementById('toast').textContent }; })()`);
ok(sv.skills.join('|') === 'smash|warcry|' && sv.title === '人物面板', '第 2 槽换成战吼并返回人物面板', sv);
ok(sv.power !== powerW, '更换技能后战力重新计算（' + powerW + ' → ' + sv.power + '）');

// 把已在第 2 槽的战吼装到第 1 槽 → 与第 1 槽互换
await click('[data-skslot="0"]'); await sleep(280);
await click('[data-pick="warcry"]'); await sleep(320);
sv = await js(`GG.state.save.skills`);
ok(sv.join('|') === 'warcry|smash|', '已在别槽的技能会与当前槽互换（warcry|smash）', sv);
await click('[data-skslot="0"]'); await sleep(280);
await click('[data-pick="whirl"]'); await sleep(320);
sv = await js(`GG.state.save.skills`);
ok(sv.join('|') === 'whirl|smash|', '换回未装备技能不改动其它槽', sv);

// 进阶：狂战士 → 3 槽，自动填入狂血旋斩
await ev(`(function(){ GG.state.save.level = 25; GG.UI.renderAll(); })()`); await sleep(160);
await click('#modalBody #mOk'); await sleep(200);
await click('#btnEvolve'); await sleep(300);
await click('#modalBody .opt-card[data-cls="berserker"]'); await sleep(450);
sv = await js(`(function(){ var s = GG.state.save; return { cls: s.cls, skills: s.skills, slots: GG.L.skillSlotCount(s), toast: document.getElementById('toast').textContent, ticker: document.getElementById('ticker').textContent }; })()`);
ok(sv.cls === 'berserker' && sv.slots === 3 && sv.skills.join('|') === 'whirl|smash|bloodwhirl', '进阶狂战士：自动填入第 3 槽「狂血旋斩」', sv);
ok(sv.toast.indexOf('第 3 个技能槽') >= 0 && sv.ticker.indexOf('狂血旋斩') >= 0, '进阶提示解锁第 3 技能槽与狂血旋斩', sv.ticker);

await click('#btnChar'); await sleep(320);
cs = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.sk-row')); return { active: rows.filter(function(r){return !r.classList.contains('locked');}).length, names: rows.map(function(r){ return (r.querySelector('.sk-name')||{innerText:''}).innerText.trim(); }), hasMeta: modalBody.innerText.indexOf('技能槽 3 / 3') >= 0 }; })()`);
ok(cs.active === 3 && cs.hasMeta && cs.names[2].indexOf('狂血旋斩') >= 0, '狂战士人物面板 3 个技能槽全部解锁', cs.names);
await click('[data-skslot="2"]'); await sleep(300);
const pickCount = await ev(`document.querySelectorAll('.sk-pick').length`);
ok(pickCount === 9, '进阶职业技能池 9 个可选（实际 ' + pickCount + '）');
await click('#modalBody #mCancel'); await sleep(250);
await shot('m4-04-char-3slots.png');
await click('#modalBody #mOk'); await sleep(200);

/* ================= 2) 战斗：3 个技能独立冷却、护盾与增益 ================= */
const B = L.newSave(Date.now());
B.guideStep = 9; B.sound = false; B.level = 25; B.cls = 'paladin'; B.stage = 25; B.cleared = 24; B.bestStage = 25; B.kills = 0; B.skillLv = 5;
for (const k of ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring']) {
  B.slotEnh[k] = 6;
  B.equipped[k] = { slot: k, rar: 5, ilvl: 30, set: 0, affixes: [{ k: 'atk', v: 30 }, { k: 'hp', v: 80 }], lock: 0 };
}
B.skills = ['holyshield', 'warcry', 'holyshock'];
await loadSeed(B, 900);
// 重新开始战斗计时，保证从满状态观测
await ev(`GG.Battle.resetAll()`); await sleep(120);
const obs = { shieldSeen: false, shieldDecreased: false, buffFields: {}, maxTimers: [0, 0, 0], castAt: {}, hpDrop: false, armed: false };
let shieldShotDone = false;
const t0 = Date.now();
while (Date.now() - t0 < 9000) {
  const snap = await js(`(function(){ var h = GG.Battle.state.hero; return { shield: h.shield, shieldMax: h.shieldMax, shieldT: h.shieldT, buff: h.buff ? { atk: h.buff.atk, spd: h.buff.spd, dmgTaken: h.buff.dmgTaken, t: h.buff.t } : null, timers: h.skillTimers.slice(), castLock: h.castLock, hp: h.hp, phase: GG.Battle.state.phase, count: GG.state.save.kills }; })()`);
  if (snap.shield > 0) {
    if (!obs.shieldSeen) { obs.shieldSeen = true; obs.shieldFirst = snap.shield; if (!shieldShotDone) { shieldShotDone = true; await shot('m4-05-battle-shield.png'); } }
    if (snap.shield < obs.shieldFirst) obs.shieldDecreased = true;
    if (!obs.armed) {
      obs.armed = await ev(`(function(){ var b = GG.Battle.state; var e = b.enemies.filter(function(x){ return !x.dead; })[0]; if (!e) return false; e.x = b.hero.x + 50; e.state = 'windup'; e.timer = 0.04; e.atk = 80; e.baseAtk = 80; return true; })()`);
    }
  }
  if (snap.buff) {
    for (const k of ['atk', 'spd', 'dmgTaken']) if (snap.buff[k]) obs.buffFields[k] = true;
  }
  for (let i = 0; i < 3; i++) if (snap.timers[i] > obs.maxTimers[i]) obs.maxTimers[i] = snap.timers[i];
  await sleep(70);
}
ok(obs.shieldSeen && obs.shieldFirst > 0, '圣光壁垒：战斗中出现护盾（首次 ' + Math.round(obs.shieldFirst) + '）');
ok(obs.shieldDecreased, '护盾吸收了敌人的伤害（盾量下降）');
ok(obs.buffFields.spd === true, '战吼生效：观测到攻速增益');
ok(obs.maxTimers[0] > 10 && obs.maxTimers[1] > 8 && obs.maxTimers[2] > 3, '3 个技能独立冷却并各自施放（最大计时 ' + obs.maxTimers.map(x => x.toFixed(1)).join(' / ') + '）');
const aliveErr = errors.slice();
ok(aliveErr.length === 0, '战斗 9 秒零报错', aliveErr.slice(0, 3));

/* ================= 3) 背包：排序 / 装备 / 锁定 / 分解 / 一键分解 / 自动分解线 / 导出导入 ================= */
const C = L.newSave(Date.now());
C.guideStep = 9; C.sound = false; C.level = 25; C.cls = 'warrior'; C.stage = 10; C.cleared = 9; C.bestStage = 10;
C.gold = 1000; C.lampLv = 5; C.oil = 60; C.skills = ['whirl', 'warcry', ''];
for (const k of ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring']) {
  C.slotEnh[k] = 7;
  C.equipped[k] = { slot: k, rar: 4, ilvl: 20, set: 0, affixes: [{ k: 'atk', v: 10 }], lock: k === 'helmet' ? 1 : 0 };
}
C.bag.autoSalvage = 1;
C.bag.items = [
  { slot: 'weapon', rar: 3, ilvl: 10, set: 0, affixes: [{ k: 'atk', v: 8 }], lock: 0 },                     // 弱
  { slot: 'helmet', rar: 5, ilvl: 30, set: 1, affixes: [{ k: 'atk', v: 40 }, { k: 'crit', v: 3 }], lock: 0 }, // 更强
  { slot: 'armor', rar: 2, ilvl: 8, set: 0, affixes: [], lock: 0 },                                        // 弱（可卖）
  { slot: 'boots', rar: 5, ilvl: 30, set: 0, affixes: [{ k: 'spd', v: 0.05 }], lock: 0 },                  // 更强
  { slot: 'ring', rar: 2, ilvl: 5, set: 0, affixes: [], lock: 1 },                                         // 弱但锁定
  { slot: 'necklace', rar: 3, ilvl: 5, set: 0, affixes: [], lock: 0 }                                      // 弱（可卖）
];
await loadSeed(C, 950);
ok((await ev(`document.getElementById('badgeBag').textContent`)) === '6', '背包角标显示 6 件');

await click('#btnBag'); await sleep(350);
let bag = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.bag-row')); return { title: modalTitle.textContent, n: rows.length, top: rows.slice(0,2).map(function(r){ return { up: !!r.querySelector('.bag-cmp.up'), name: r.querySelector('.bag-name').innerText, cmp: r.querySelector('.bag-cmp').innerText, sellDisabled: r.querySelector('[data-bagsell]').disabled, locked: r.classList.contains('locked') }; }), lockedRows: rows.filter(function(r){return r.classList.contains('locked');}).length, topText: document.querySelector('.bag-top').innerText, chips: document.querySelectorAll('.bag-chip').length }; })()`);
ok(bag.title === '背包' && bag.n === 6, '背包弹窗显示 6 件');
ok(bag.top[0].up && bag.top[1].up && bag.top[0].name.indexOf('神话') >= 0 && bag.top[0].cmp.indexOf('↑') >= 0, '排序：可换装的装备排在最前并显示 ↑ 战力差', bag.top);
ok(bag.lockedRows === 1 && bag.top.length === 2, '锁定装备有锁定样式提示（1 件）', bag.lockedRows);
ok(bag.topText.indexOf('6 / 48') >= 0 && bag.topText.indexOf('可回收') >= 0, '顶栏显示容量与可回收金币', bag.topText);
await shot('m4-06-bag.png');

// 筛选：可换装 → 2 件；全部 → 6 件；已锁定 → 1 件
await click('[data-bfil="up"]'); await sleep(260);
ok((await ev(`document.querySelectorAll('.bag-row').length`)) === 2, '筛选「可换装」→ 2 件');
await click('[data-bfil="lock"]'); await sleep(260);
ok((await ev(`document.querySelectorAll('.bag-row').length`)) === 1, '筛选「已锁定」→ 1 件');
await click('[data-bfil="weapon"]'); await sleep(260);
ok((await ev(`document.querySelectorAll('.bag-row').length`)) === 1, '筛选「武器」→ 1 件');
await click('[data-bfil="all"]'); await sleep(260);
ok((await ev(`document.querySelectorAll('.bag-row').length`)) === 6, '筛选「全部」→ 6 件');

// 装备更强的神话头盔（身上头盔已锁定 → 手动替换仍可，旧锁定头盔进背包）
const power0 = await ev(`GG.state.power`);
let clickRes = await clickByText('.bag-row', '神话·头盔', '[data-bagequip]');
await sleep(380);
let st = await js(`(function(){ var s = GG.state.save; return { res: this.clickRes, helRar: s.equipped.helmet.rar, helIlvl: s.equipped.helmet.ilvl, helLock: s.equipped.helmet.lock, bagN: s.bag.items.length, oldHelm: s.bag.items.filter(function(i){ return i.slot==='helmet' && i.rar===4; }).map(function(i){ return { lock: i.lock }; }), enh: s.slotEnh.helmet, power: GG.state.power, title: modalTitle.textContent, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText }; }).bind({ clickRes: ${JSON.stringify(clickRes)} })()`);
ok(st.res === 'ok' && st.helRar === 5 && st.helIlvl === 30 && st.bagN === 6 && st.oldHelm.length === 1 && st.oldHelm[0].lock === 1, '装备背包里的神话头盔：旧锁定头盔进背包（净 6 格）', st);
ok(st.enh === 7 && st.power > power0 && st.title === '背包' && st.banner.indexOf('已装备') >= 0 && st.banner.indexOf('旧装备已放进背包') >= 0, '部位强化保持 +7、战力上升、弹窗即时刷新提示', { enh: st.enh, dp: st.power - power0, banner: st.banner });

// 锁定 / 解锁背包物品
clickRes = await clickByText('.bag-row', '史诗·武器', '[data-baglock]'); await sleep(320);
st = await js(`(function(){ var s = GG.state.save; var w = s.bag.items.filter(function(i){ return i.slot==='weapon'; })[0]; return { lock: w.lock, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, btnText: (function(){ var rows = Array.from(document.querySelectorAll('.bag-row')); var r = rows.filter(function(x){return x.textContent.indexOf('史诗·武器')>=0;})[0]; return r ? r.querySelector('[data-baglock]').innerText + '|' + r.querySelector('[data-bagsell]').disabled : 'none'; })() }; })()`);
ok(st.lock === 1 && st.banner.indexOf('已锁定') >= 0 && st.btnText === '解锁|true', '锁定背包物品：按钮变解锁、分解禁用、提示已锁定', st);
clickRes = await clickByText('.bag-row', '史诗·武器', '[data-baglock]'); await sleep(320);
ok((await ev(`GG.state.save.bag.items.filter(function(i){return i.slot==='weapon';})[0].lock`)) === 0, '再次点击可解锁');

// 单件分解：稀有·护甲（rar=2）——同一段脚本内点击并读金币差，避开战斗击杀金币的干扰
st = await js(`(function(){ var s = GG.state.save; var armor = s.bag.items.filter(function(i){ return i.slot === 'armor'; })[0]; var expect = GG.L.salvageValue(armor); var g0 = s.gold; var rows = Array.from(document.querySelectorAll('.bag-row')); var r = rows.filter(function(x){ return x.textContent.indexOf('稀有·护甲') >= 0; })[0]; if (!r) return { res: 'no-row' }; r.querySelector('[data-bagsell]').click(); return { res: 'ok', gain: s.gold - g0, expect: expect, n: s.bag.items.length, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText }; })()`);
await sleep(200);
ok(st.res === 'ok' && st.n === 5 && st.gain === st.expect && st.banner.indexOf('分解') >= 0, '单件分解稀有护甲：金币 +' + st.expect + '，剩 5 件', st);

// 一键分解（确认 → 取消 → 再确认）
await click('#btnSalvageJunk'); await sleep(320);
let cf = await js(`(function(){ return { title: modalTitle.textContent, text: modalBody.innerText.replace(/\\n/g, ' ') }; })()`);
ok(cf.title === '一键分解' && cf.text.indexOf('未锁定') >= 0, '一键分解弹出确认框', cf.title);
await click('#modalBody #mCancel'); await sleep(300);
ok((await ev(`modalTitle.textContent`)) === '背包', '取消后回到背包');
const gold2 = await ev(`GG.state.save.gold`);
const bagN2 = await ev(`GG.state.save.bag.items.length`);
await click('#btnSalvageJunk'); await sleep(260);
await click('#modalBody #mConfirm'); await sleep(380);
st = await js(`(function(){ var s = GG.state.save; return { gold: s.gold, items: s.bag.items.map(function(i){ return { slot: i.slot, rar: i.rar, ilvl: i.ilvl, lock: i.lock }; }), banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, enh: s.slotEnh.helmet, title: modalTitle.textContent }; })()`);
// 剩余：神话靴子(可换装保留) + 旧锁定头盔 + 锁定戒指；未锁定的弱装备（史诗武器、史诗项链）被一键分解
ok(st.gold > gold2 && st.title === '背包' && st.banner.indexOf('分解了') >= 0, '一键分解完成：金币 +' + (st.gold - gold2) + '，' + st.banner);
const remainLocked = st.items.filter(i => i.lock).length, remainUp = st.items.filter(i => !i.lock && i.rar === 5).length, remainWeakUnlocked = st.items.filter(i => !i.lock && i.rar < 5).length;
ok(remainLocked === 2 && remainUp === 1 && remainWeakUnlocked === 0 && st.items.length === 3, '一键分解保留锁定与可换装，清掉弱而未锁定的（剩 3 件）', st.items);
ok(st.enh === 7, '分解/换装不影响部位强化');

// 自动分解线切换（2 = 稀有及以下；再切回 1）
await click('[data-autosv="2"]'); await sleep(320);
st = await js(`(function(){ var s = GG.state.save; return { auto: s.bag.autoSalvage, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, persisted: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().bag.autoSalvage }; })()`);
ok(st.auto === 2 && st.banner.indexOf('稀有及以下') >= 0 && st.persisted === 2, '自动分解线切到「稀有及以下」并落盘', st);
await click('[data-autosv="1"]'); await sleep(300);
ok((await ev(`GG.state.save.bag.autoSalvage`)) === 1, '自动分解线切回默认「普通+精良」');

// 导出 / 导入（GUGU3.）保留技能、背包与部位强化
await click('#modalBody #mOk'); await sleep(220);
await click('#btnSettings'); await sleep(320);
const code = await ev(`document.getElementById('expArea').value`);
ok(code.indexOf('GUGU7.') === 0, '导出码前缀为 GUGU7.', code.slice(0, 8));
await ev(`(function(){ var s = GG.state.save; s.bag.items = []; s.skills = ['smash','','']; s.slotEnh.weapon = 1; GG.UI.renderAll(); })()`);
await ev(`(function(){ document.getElementById('impArea').value = ${JSON.stringify(code)}; })()`);
await click('#btnImport'); await sleep(320);
const m4imp = await js(`(function(){ return { title: document.getElementById('modalTitle').textContent, ok: !!document.querySelector('#imOk') }; })()`);
ok(m4imp.title === '导入账号存档' && m4imp.ok, 'GUGU7 导入弹出确认提示', m4imp);
await click('#imOk'); await sleep(500);
st = await js(`(function(){ var s = GG.state.save; return { n: s.bag.items.length, skills: s.skills, enh: s.slotEnh.weapon, helRar: s.equipped.helmet.rar, auto: s.bag.autoSalvage, toast: document.getElementById('toast').textContent }; })()`);
ok(st.n === 3 && st.skills.join('|') === 'whirl|warcry|' && st.enh === 7 && st.helRar === 5 && st.auto === 1, '导入存档码恢复背包/技能/部位强化/头盔', st);

// 点灯结算与背包联动：把灯油加满连开，确认无报错且 ticker 更新
await ev(`(function(){ var s = GG.state.save; s.oil = 200; s.lampLv = 10; s.gold = 50000; GG.UI.renderAll(); })()`);
const tick0 = await ev(`document.getElementById('ticker').textContent`);
await click('#btnTen'); await sleep(350);
const ten = await js(`(function(){ var s = GG.state.save; return { ticker: document.getElementById('ticker').textContent, bagN: s.bag.items.length, badge: document.getElementById('badgeBag').textContent, gold: s.gold, power: GG.state.power }; })()`);
ok(ten.ticker.indexOf('连开 10 次') >= 0 && ten.ticker !== tick0 && ten.gold > 0, '十连开灯：ticker 汇总换上/入包/分解', ten.ticker);
ok(ten.badge === (ten.bagN > 0 ? (ten.bagN > 99 ? '99+' : String(ten.bagN)) : ''), '背包角标与件数一致（' + ten.badge + '）', ten);

/* ================= 4) 三档视口与截图 ================= */
await click('#btnBag'); await sleep(320);
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await sleep(450);
console.log('[layout 320] 背包弹窗:', await ev(overflowExpr));
let lw = JSON.parse(await ev(overflowExpr));
ok(lw.overflow.length === 0 && lw.docSW <= 320, '320×568 背包弹窗无横向溢出', lw);
await shot('m4-07-bag-small.png');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false }); await sleep(500);
console.log('[layout 1280] 背包弹窗:', await ev(overflowExpr));
lw = JSON.parse(await ev(overflowExpr));
ok(lw.overflow.length === 0, '1280×860 背包弹窗无横向溢出', lw);
await shot('m4-08-bag-desktop.png');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(400);
await click('#modalBody #mOk'); await sleep(220);
console.log('[layout 390] 主界面:', await ev(overflowExpr));

console.log(`\nM4 端到端测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill();
rmSync(PROFILE, { recursive: true, force: true });
process.exit(fail || errors.length ? 1 : 0);
