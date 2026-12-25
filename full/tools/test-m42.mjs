// M4.2/M4.3/M4.4 端到端：符文 UI/互换/未解锁、3 套套装、同伴 8 只+3 位、背包扩容/套装筛选、成就 30、音乐模式、灼烧/护盾/新敌型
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
const PORT = 9350;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m42');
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
const overflowExpr = `(function(){ var iw = innerWidth, bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) bad.push((el.id || el.className || el.tagName) + ' L' + Math.round(r.left) + '-R' + Math.round(r.right)); }); var q = function(s){ var e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().width) : -1; }; return JSON.stringify({iw: iw, docSW: document.documentElement.scrollWidth, appW: q('#app'), panelH: Math.round(document.querySelector('.panel').getBoundingClientRect().height), battleH: Math.round(document.getElementById('battle').getBoundingClientRect().height), overflow: [...new Set(bad)].slice(0, 8)}); })()`;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

/* ================= 1) 主存档：满进度 8 同伴/3 位、3 槽符文、6 烈焰套、12 件背包 ================= */
const A = L.newSave(Date.now());
A.guideStep = 9; A.sound = false; A.music = true;
A.level = 46; A.cls = 'elementalist'; A.skills = ['firestorm', 'lavaburst', 'firstaid'];
A.cleared = 100; A.stage = 101; A.bestStage = 101; A.kills = 0;
A.gold = 50000; A.books = 5; A.lampLv = 10; A.totalLamps = 300;
A.mine.depth = 20; A.mine.ore = 300; A.life.harvest = 15;
A.runes = ['keen', 'tough', 'greed'];
const mk = (slot, rar, ilvl, set, lock) => ({ slot, rar, ilvl, set: set || 0, affixes: [{ k: 'atk', v: 10 }], lock: lock || 0 });
for (const sl of D.SLOTS) { A.slotEnh[sl.key] = 5; A.equipped[sl.key] = mk(sl.key, 3, 20, 2); } /* 6 件烈焰 */
A.bag.autoSalvage = 1;
A.bag.items = [];
for (let i = 0; i < 10; i++) A.bag.items.push(mk('ring', 1, 5, 0, 1));     /* 10 件锁定（守财奴） */
A.bag.items.push(mk('weapon', 4, 30, 2, 0));                               /* 烈焰更强武器 */
A.bag.items.push(mk('armor', 1, 5, 0, 0));                                 /* 弱护甲（可卖） */
await loadSeed(A);

ok((await ev(`document.getElementById('badgeBag').textContent`)) === '12', '背包角标显示 12 件');
ok((await ev(`document.getElementById('btnComp').textContent`)) === '同伴 8/8', '同伴按钮显示 8/8');

/* 人物面板：套装 3 套 + 符文 3 槽 */
await click('#btnChar'); await sleep(380);
let cs = await js(`(function(){ var names = Array.from(document.querySelectorAll('.cp-set-name')); var rows = Array.from(document.querySelectorAll('.cp-set-row')); var rn = Array.from(document.querySelectorAll('.rn-row')); return { title: modalTitle.textContent, setNames: names.map(function(n){ return n.innerText.replace(/\\n/g, ' ').trim(); }), onRows: rows.filter(function(r){ return r.classList.contains('on'); }).length, totalRows: rows.length, rnTotal: rn.length, rnActive: rn.filter(function(r){ return !r.classList.contains('locked'); }).length, rnNames: rn.map(function(r){ return (r.querySelector('.rn-name')||{innerText:''}).innerText.trim(); }), hasRuneMeta: modalBody.innerText.indexOf('符文槽 3 / 3') >= 0, power: GG.state.power, runes: GG.state.save.runes }; })()`);
ok(cs.title === '人物面板' && cs.setNames.length === 3 && cs.setNames[0].indexOf('菇菇套') >= 0 && cs.setNames[0].indexOf('0 / 6') >= 0 && cs.setNames[1].indexOf('烈焰套') >= 0 && cs.setNames[1].indexOf('6 / 6') >= 0 && cs.setNames[2].indexOf('荆棘套') >= 0 && cs.setNames[2].indexOf('0 / 6') >= 0, '人物面板展示 3 套套装与各自件数', cs.setNames);
ok(cs.totalRows === 9 && cs.onRows === 3, '烈焰 6 件激活 2/4/6 全部 3 行（共 9 行）', { on: cs.onRows, total: cs.totalRows });
ok(cs.rnTotal === 3 && cs.rnActive === 3 && cs.rnNames[0].indexOf('锋锐') >= 0 && cs.rnNames[1].indexOf('坚韧') >= 0 && cs.hasRuneMeta && cs.runes.join('|') === 'keen|tough|greed', '符文区：3 槽全部解锁并显示锋锐/坚韧/贪欲', cs.rnNames);
await ev(`document.querySelector('.rn-list').scrollIntoView({ block: 'center' })`); await sleep(220);
await shot('m42-01-char-runes.png');

/* 符文选择弹窗 + 更换 + 互换 */
const power0 = cs.power;
await click('[data-rnslot="0"]'); await sleep(320);
let pk = await js(`(function(){ var items = Array.from(document.querySelectorAll('.sk-pick')); return { title: modalTitle.textContent, total: items.length, disabled: items.filter(function(b){ return b.disabled; }).length, keys: items.map(function(b){ return b.getAttribute('data-rpick'); }), cur: items.filter(function(b){ return b.querySelector('.sk-tag.on'); }).map(function(b){ return b.getAttribute('data-rpick'); }) }; })()`);
ok(pk.title.indexOf('符文槽 1') >= 0 && pk.total === 12 && pk.keys[0] === 'keen' && pk.keys[11] === 'hunter', '符文弹窗列出全部 12 个符文', pk);
ok(pk.disabled === 1 && pk.cur.join() === 'keen', '满进度下 12 个符文均已解锁，仅当前符文禁用', pk);
await shot('m42-02-rune-picker.png');
await click('[data-rpick="bulwark"]'); await sleep(340);
let afterR = await js(`(function(){ var s = GG.state.save; return { runes: s.runes, title: modalTitle.textContent, shield: GG.state.stats.shieldBoost, power: GG.state.power, toast: document.getElementById('toast').textContent }; })()`);
ok(afterR.runes.join('|') === 'bulwark|tough|greed' && afterR.title === '人物面板' && afterR.shield === 1.3, '符文槽 1 换成坚壁：shieldBoost 1.3', afterR);
ok(afterR.power !== power0, '更换符文后战力重算（' + power0 + ' → ' + afterR.power + '）');
/* 与已装备符文互换：把 greed 换到槽 1 → bulwark 去槽 3 */
await click('[data-rnslot="0"]'); await sleep(300);
await click('[data-rpick="greed"]'); await sleep(340);
afterR = await js(`(function(){ var s = GG.state.save; return { runes: s.runes, title: modalTitle.textContent, rnNames: Array.from(document.querySelectorAll('.rn-name')).map(function(n){ return n.innerText.trim(); }) }; })()`);
ok(afterR.runes.join('|') === 'greed|tough|bulwark' && afterR.rnNames[0].indexOf('贪欲') >= 0 && afterR.rnNames[2].indexOf('坚壁') >= 0, '选择已装备符文与当前槽互换（贪欲|坚韧|坚壁）', afterR);
await click('#modalBody #mOk'); await sleep(220);

/* 装备格套装角标 & 详情显示套装名 */
let slotInfo = await js(`(function(){ var first = document.querySelector('#slots .slot'); var badge = first.querySelector('.s-set'); return { text: badge.textContent, shown: badge.style.display !== 'none' }; })()`);
ok(slotInfo.text === '焰' && slotInfo.shown, '装备格套装角标显示「焰」', slotInfo);

/* ================= 2) 同伴 8 只 / 3 位 ================= */
await click('#btnComp'); await sleep(360);
let comp = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.comp-row')); return { title: modalTitle.textContent, rows: rows.length, unlocked: rows.filter(function(r){ return !r.classList.contains('locked'); }).length, on: rows.filter(function(r){ return r.querySelector('.comp-btn.on'); }).length, full: rows.filter(function(r){ return r.querySelector('.comp-btn.full'); }).length, text: document.querySelector('#modalBody p').innerText.replace(/\\n/g, ' ') }; })()`);
ok(comp.title === '同伴' && comp.rows === 8 && comp.unlocked === 8 && comp.on === 3, '同伴弹窗：8 只全部解锁、3 只已上阵（3 位）', comp);
ok(comp.text.indexOf('最多上阵 3 只') >= 0 && comp.text.indexOf('3/3') >= 0, '同伴弹窗显示最多 3 只、当前 3/3', comp.text.slice(0, 60));
await shot('m42-03-companions8.png');
/* 下阵一只 → 2/3，上阵另一只 → 3/3，满员点已满 toast */
const rowsClick = async (name) => ev(`(function(){ var rows = Array.from(document.querySelectorAll('.comp-row')); var r = rows.filter(function(x){ return x.textContent.indexOf(${JSON.stringify(name)}) >= 0; })[0]; if (!r) return 'no-row'; var b = r.querySelector('.comp-btn'); if (!b) return 'no-btn'; b.click(); return 'ok'; })()`);
await rowsClick('矿工菇'); await sleep(280);
let t1 = await js(`(function(){ return { team: GG.state.save.companions.team.map(function(k){ return GG.data.COMPANION_BY_KEY[k].name; }), summary: document.querySelector('#modalBody p').innerText.replace(/\\n/g,' ') }; })()`);
ok(t1.team.length === 2 && t1.summary.indexOf('2/3') >= 0, '下阵一只后 2/3 即时刷新', t1);
await rowsClick('盾卫龟'); await sleep(280);
let t2 = await js(`(function(){ var on = document.querySelectorAll('.comp-row .comp-btn.on').length; var full = document.querySelectorAll('.comp-row .comp-btn.full').length; return { on: on, full: full, summary: document.querySelector('#modalBody p').innerText.replace(/\\n/g,' ') }; })()`);
ok(t2.on === 3 && t2.full === 5, '再上阵一只到 3/3，其余 5 个未上阵按钮显示已满', t2);
await rowsClick('矿工菇'); await sleep(200);
ok((await ev(`document.getElementById('toast').textContent`)).indexOf('同伴位已满（最多上阵 3 只）') >= 0, '满员点已满提示最多 3 只');
await click('#modalBody #mOk'); await sleep(220);

/* ================= 3) 背包：套装筛选 / 扩容 48→72→96 / 成就 ================= */
await click('#btnBag'); await sleep(370);
let bag = await js(`(function(){ var badges = Array.from(document.querySelectorAll('.bag-row .bag-set')).map(function(b){ return b.innerText.trim(); }); return { title: modalTitle.textContent, rows: document.querySelectorAll('.bag-row').length, top: document.querySelector('.bag-top').innerText, upBtn: !!document.getElementById('btnBagUp'), upText: (document.getElementById('btnBagUp')||{innerText:''}).innerText, setBadges: badges.length, filterCount: document.querySelectorAll('[data-bfil]').length }; })()`);
ok(bag.title === '背包' && bag.rows === 12 && bag.top.indexOf('12 / 48') >= 0 && bag.filterCount === 10, '背包 12 件/48 格、10 个筛选', bag);
ok(bag.upBtn && bag.upText.indexOf('72') >= 0 && bag.upText.indexOf('8000') >= 0, '扩容按钮：扩容到 72 格 · 8000 金币', bag.upText);
ok(bag.setBadges === 1, '套装件显示「焰套」角标（背包中 1 件）', bag.setBadges);
await shot('m42-04-bag-upgrade.png');
/* 套装筛选 */
await click('[data-bfil="set"]'); await sleep(280);
ok((await ev(`document.querySelectorAll('.bag-row').length`)) === 1, '筛选「套装」→ 1 件');
await click('[data-bfil="all"]'); await sleep(260);
/* 扩容 1 */
await click('#btnBagUp'); await sleep(380);
let up1 = await js(`(function(){ var s = GG.state.save; return { cap: s.bag.cap, top: document.querySelector('.bag-top').innerText, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, upText: (document.getElementById('btnBagUp')||{innerText:''}).innerText, ore: s.mine.ore }; })()`);
ok(up1.cap === 1 && up1.top.indexOf('/ 72') >= 0 && up1.banner.indexOf('72 格') >= 0 && up1.upText.indexOf('96') >= 0 && up1.upText.indexOf('3.5万') >= 0 && up1.upText.indexOf('矿石 200') >= 0, '第一次扩容：48→72 格，按钮变为 96 格（35000 金币 + 矿石 200）', up1);
/* 扩到 96 再点一下确认无按钮 */
const oreBefore = up1.ore;
await click('#btnBagUp'); await sleep(380);
let up2 = await js(`(function(){ var s = GG.state.save; return { cap: s.bag.cap, top: document.querySelector('.bag-top').innerText, banner: (document.querySelector('.res-banner')||{innerText:''}).innerText, hasBtn: !!document.getElementById('btnBagUp'), tip: (document.querySelector('.bag-up-tip')||{innerText:''}).innerText, ore: s.mine.ore, gold: s.gold, persisted: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().bag.cap }; })()`);
ok(up2.cap === 2 && up2.top.indexOf('/ 96') >= 0 && up2.banner.indexOf('96 格') >= 0 && !up2.hasBtn && up2.tip.indexOf('最大 96 格') >= 0, '第二次扩容：72→96 格，达到上限', up2);
ok(up2.ore === oreBefore - 200 && up2.persisted === 2, '扩容扣 200 矿石并落盘 cap=2', { oreBefore, ore: up2.ore, persisted: up2.persisted });
await click('#modalBody #mOk'); await sleep(220);

/* 成就 30 + 新成就可领取（烈焰齐鸣 / 三人同行 / 满载而归 / 守财奴 / 符文入门 等） */
ok((await ev(`document.getElementById('badgeAch').textContent`)) !== '', '成就角标显示可领取数量');
await click('#btnAch'); await sleep(360);
let ach = await js(`(function(){ var rows = Array.from(document.querySelectorAll('.ach-row')); var claim = rows.filter(function(r){ return r.querySelector('.ach-btn'); }).map(function(r){ return (r.querySelector('.ach-name')||{innerText:''}).innerText; }); return { title: modalTitle.textContent, total: rows.length, claim: claim, hasNew: ['烈焰齐鸣', '三人同行', '满载而归', '守财奴'].every(function(n){ return rows.some(function(r){ return r.textContent.indexOf(n) >= 0; }); }) }; })()`);
ok(ach.title === '成就' && ach.total === 32 && ach.hasNew, '成就弹窗 32 项，含新成就', { total: ach.total, hasNew: ach.hasNew });
ok(ach.claim.indexOf('烈焰齐鸣') >= 0 && ach.claim.indexOf('三人同行') >= 0 && ach.claim.indexOf('满载而归') >= 0 && ach.claim.indexOf('守财奴') >= 0, '新成就达成后可领取', ach.claim);
await shot('m42-05-ach30.png');
await click('#modalBody #mOk'); await sleep(220);

/* ================= 4) 设置：音乐开关 + 导出前缀 ================= */
await click('#btnSettings'); await sleep(340);
let set1 = await js(`(function(){ return { title: modalTitle.textContent, music: document.getElementById('setMusic').textContent, saveMusic: GG.state.save.music, audioOn: GG.Audio.isMusicEnabled(), exp: document.getElementById('expArea').value.slice(0, 6), area: document.getElementById('impArea').getAttribute('placeholder') }; })()`);
ok(set1.title === '设置' && set1.music === '已开启' && set1.saveMusic === true && set1.audioOn === true, '设置页音乐开关默认开启', set1);
ok(set1.exp === 'GUGU7.' && set1.area.indexOf('GUGU7.') >= 0 && set1.area.indexOf('GUGU6.') >= 0 && set1.area.indexOf('GUGU2.') >= 0 && set1.area.indexOf('GUGU4.') >= 0 && set1.area.indexOf('GUGU5.') >= 0, '设置页导出 GUGU7.（账号级），导入提示兼容旧码（GUGU2–6）', set1);
await click('#setMusic'); await sleep(220);
let set2 = await js(`(function(){ return { text: document.getElementById('setMusic').textContent, saveMusic: GG.state.save.music, audioOn: GG.Audio.isMusicEnabled(), persisted: (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })().music }; })()`);
ok(set2.text === '已关闭' && set2.saveMusic === false && set2.audioOn === false && set2.persisted === false, '关闭音乐：开关/存档/音频立即生效并落盘', set2);
await click('#setMusic'); await sleep(200);
ok((await ev(`GG.state.save.music && GG.Audio.isMusicEnabled()`)) === true, '再次打开音乐恢复');
await click('#modalBody #mOk'); await sleep(220);

/* 音乐模式随界面/关卡切换 */
await sleep(200);
let m1 = await ev(`GG.Audio.musicMode()`);
await ev(`(function(){ var s = GG.state.save; s.stage = 60; s.cleared = 60; GG.UI.renderAll(); })()`); await sleep(260);
let m2 = await ev(`GG.Audio.musicMode()`);
await ev(`(function(){ var s = GG.state.save; s.stage = 66; s.cleared = 65; GG.UI.renderAll(); })()`); await sleep(260);
let m3 = await ev(`GG.Audio.musicMode()`);
await click('#btnBag'); await sleep(300);
let m4 = await ev(`GG.Audio.musicMode()`);
await click('#modalBody #mOk'); await sleep(220);
ok(m1 === 'tower' && m2 === 'boss' && m3 === 'battle' && m4 === 'title', '音乐模式：塔 tower / BOSS boss / 普通战斗 battle / 弹窗 title（' + [m1, m2, m3, m4].join(',') + '）', [m1, m2, m3, m4]);

/* 持久化检查 */
const persisted = await js(`(function(){ var s = (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })(); return { v: s.v, cap: s.bag.cap, runes: s.runes, music: s.music, companions: s.companions.unlocked.length, ach: Object.keys(s.ach || {}).length }; })()`);
ok(persisted.v === 6 && persisted.cap === 2 && persisted.runes.join('|') === 'greed|tough|bulwark' && persisted.music === true && persisted.companions === 8, 'M4.2 字段已落盘 v6', persisted);

/* ================= 5) 低进度档：符文未解锁置灰 ================= */
const E = L.newSave(Date.now());
E.guideStep = 9; E.sound = false; E.music = false; E.level = 16; E.cleared = 10; E.bestStage = 11; E.stage = 11;
await loadSeed(E);
await click('#btnChar'); await sleep(360);
let low = await js(`(function(){ var rn = Array.from(document.querySelectorAll('.rn-row')); return { active: rn.filter(function(r){ return !r.classList.contains('locked'); }).length, locked: rn.filter(function(r){ return r.classList.contains('locked'); }).length, names: rn.map(function(r){ return (r.querySelector('.rn-name')||{innerText:''}).innerText.trim(); }), meta: modalBody.innerText.indexOf('符文槽 1 / 3') >= 0, runes: GG.state.save.runes }; })()`);
ok(low.active === 1 && low.locked === 2 && low.names[0].indexOf('锋锐') >= 0 && low.meta && low.runes.join('|') === 'keen||', 'Lv.16 低进度档：仅 1 个符文槽解锁并自动装上锋锐', low);
await click('[data-rnslot="0"]'); await sleep(320);
let lowPk = await js(`(function(){ var items = Array.from(document.querySelectorAll('.sk-pick')); return { total: items.length, disabled: items.filter(function(b){ return b.disabled; }).length, locked: items.filter(function(b){ return b.classList.contains('locked'); }).length, texts: items.filter(function(b){ return b.classList.contains('locked'); }).slice(0, 2).map(function(b){ return b.innerText.replace(/\\n/g, ' '); }) }; })()`);
// 已解锁：锋锐(Lv5)、坚韧(Lv10) 共 2；其余 10 个锁定；当前 keen 与 locked 均 disabled → disabled=11
ok(lowPk.total === 12 && lowPk.locked === 10 && lowPk.disabled === 11 && lowPk.texts[0].indexOf('未解锁') >= 0, 'Lv.16 符文弹窗：10 个未解锁置灰并显示条件', lowPk);
await click('#modalBody #mCancel'); await sleep(260);
/* 窄屏 320×568 人物面板（含符文区）无溢出 */
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await sleep(450);
console.log('[320] 人物面板:', await ev(overflowExpr));
let lw = JSON.parse(await ev(overflowExpr));
ok(lw.overflow.length === 0 && lw.docSW <= 320, '320×568 人物面板（符文区）无横向溢出', lw);
await shot('m42-06-small-char.png');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(400);

/* ================= 6) 战斗实测：灼烧、护盾、新敌型 5/6、音乐模式 ================= */
const F = L.newSave(Date.now());
F.guideStep = 9; F.sound = false; F.music = false; F.level = 46; F.cls = 'elementalist';
F.cleared = 65; F.stage = 66; F.bestStage = 66; F.kills = 0;
F.skills = ['fireball', 'lavaburst', 'firstaid'];
F.runes = ['bulwark', 'regen', 'wick'];
F.mine.depth = 20; F.mine.ore = 300; F.life.harvest = 15; F.totalLamps = 300;
for (const k of ['weapon', 'helmet', 'armor', 'boots', 'necklace', 'ring']) {
  F.slotEnh[k] = 5;
  F.equipped[k] = { slot: k, rar: 4, ilvl: 32, set: 0, affixes: [{ k: 'atk', v: 20 }, { k: 'hp', v: 60 }], lock: 0 };
}
await loadSeed(F, 900);
await ev(`GG.Battle.resetAll()`); await sleep(100);
const obs = { kinds: {}, burn: false, shield: false, shieldDecreased: false, executeLabel: false, buffs: {} };
const t0 = Date.now();
let shotDone = false;
while (Date.now() - t0 < 9000) {
  const snap = await js(`(function(){ var b = GG.Battle.state, h = b.hero; return { kinds: b.enemies.filter(function(e){ return !e.dead; }).map(function(e){ return e.kind; }), burn: b.enemies.filter(function(e){ return !e.dead && e.burn; }).length, shield: h.shield, shieldMax: h.shieldMax, hp: h.hp, hpMax: GG.state.stats.hp, regen: GG.state.stats.hpRegenPct, shieldBoost: GG.state.stats.shieldBoost, nums: b.nums.map(function(n){ return n.text; }).filter(function(t){ return t.indexOf('斩杀') >= 0 || t.indexOf('护盾') >= 0; }) }; })()`);
  for (const k of snap.kinds) obs.kinds[k] = (obs.kinds[k] || 0) + 1;
  if (snap.burn > 0) obs.burn = true;
  if (snap.shield > 0) {
    if (!obs.shield) { obs.shield = true; obs.shieldFirst = snap.shield; }
    if (snap.shield < obs.shieldFirst) obs.shieldDecreased = true;
    if (!shotDone) { shotDone = true; await shot('m42-07-battle-burn-shield.png'); }
  }
  for (const t of snap.nums) if (t.indexOf('斩杀') >= 0) obs.executeLabel = true;
  if (snap.regen > 0) obs.buffs.regen = snap.regen;
  if (snap.shieldBoost > 1) obs.buffs.shieldBoost = snap.shieldBoost;
  await sleep(70);
}
ok(obs.burn === true, '灼烧：敌人身上出现灼烧状态并持续跳伤');
ok(obs.shield === true && obs.shieldFirst > 0, '急救术：回复并获得护盾（首次盾量 ' + Math.round(obs.shieldFirst) + '）');
ok(obs.buffs.regen === 0.006 && obs.buffs.shieldBoost === 1.3, '符文回春 0.6%/秒 与坚壁护盾 ×1.3 在战斗数值中生效', obs.buffs);
ok((obs.kinds[5] || 0) > 0 && (obs.kinds[6] || 0) > 0, '第 66 关出现新敌型：幽灵菇(kind5) 与 石甲虫(kind6)', obs.kinds);
const aliveDuring = obs.kinds[0] || obs.kinds[1] || obs.kinds[2] || obs.kinds[4] || 0;
ok(aliveDuring > 0, '旧敌型（史莱姆/蝙蝠）仍在混合出现', obs.kinds);

/* 三档视口：战斗界面无溢出 */
for (const [w, h, name] of [[390, 844, ''], [320, 568, 'm42-08-small-main.png'], [1280, 860, 'm42-09-desktop.png']]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w > 800 ? 1 : 2, mobile: w <= 800 }); await sleep(450);
  const l = JSON.parse(await ev(overflowExpr));
  console.log('[' + w + 'x' + h + ']', JSON.stringify(l));
  ok(l.overflow.length === 0, w + '×' + h + ' 主界面无横向溢出', l);
  if (name) await shot(name);
}

console.log(`\nM4.2 端到端测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill();
rmSync(PROFILE, { recursive: true, force: true });
process.exit(fail || errors.length ? 1 : 0);
