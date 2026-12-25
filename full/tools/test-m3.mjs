// M3 功能端到端测试：试炼（v1.8 替代副本）/ 矿山 / 庄园 / 成就 / 技能升级 / 导航角标 / 持久化
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { rmSync, writeFileSync } from 'node:fs';
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
const DIR = 'D:/工作/小游戏/full';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9348;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');

/* 种子存档：第 26 关、已通关 25、15 级战士、带一套稀有装备、资源充足 */
const s = L.newSave(Date.now());
s.stage = 26; s.kills = 0; s.cleared = 25; s.bestStage = 26;
s.level = 15; s.cls = 'warrior'; s.guideStep = 9; s.sound = false;
s.gold = 100000; s.lampLv = 12; s.totalLamps = 60; s.books = 10;
s.mine.picks = 30; s.mine.ore = 500; s.mine.depth = 1;
s.selected = 'weapon';
for (const slot of D.SLOTS) {
  s.equipped[slot.key] = { slot: slot.key, rar: 3, ilvl: 12, set: 1, affixes: [{ k: 'atk', v: 20 }, { k: 'crit', v: 4 }] };
  s.slotEnh[slot.key] = 3;
}
L.autoFillSkills(s);
s.flags.set6 = true; /* 6 件菇菇套在载入后应计入已激活，保持成就角标一致 */
const seed = JSON.stringify(s);

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(OUT, 'profile-m3'), 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });
async function getTarget() { for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(200); } throw new Error('no target'); }
const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails))); return r.result.value; }
async function js(expr) { return JSON.parse(await ev('JSON.stringify(' + expr + ')')); }
async function click(sel) { await ev(`(function(){ var el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ${sel.replace(/'/g, '')}'); el.click(); })()`); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); }
async function snap() { return await js(`(function(){ var s = GG.state.save; return { stage: s.stage, gold: s.gold, power: GG.state.power, books: s.books, skillLv: s.skillLv, ch: { dps: s.challenges.dps.n, survive: s.challenges.survive.n, bossrush: s.challenges.bossrush.n, restrict: s.challenges.restrict.n }, chBest: s.chBest, chSlot: s.chSlot, inCh: !!(GG.Battle.state.challenge), picks: s.mine.picks, ore: s.mine.ore, depth: s.mine.depth, tech: s.mine.tech, plots: s.manor.plots.map(function(p){return p.crop;}), life: s.life, ach: Object.keys(s.ach||{}).length, modal: !document.getElementById('modal').classList.contains('hidden'), title: document.getElementById('modalTitle').textContent, bagN: GG.L.bagItems(s).length, badges: { dg: badgeDungeon.textContent, mine: badgeMine.textContent, manor: badgeManor.textContent, ach: badgeAch.textContent } }; })()`); }

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const inject = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(seed)})}catch(e){}` });
await send('Page.navigate', { url: 'file:///' + DIR + '/index.html' });
await sleep(900);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inject.identifier });
await sleep(500);

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

// 0) 首屏导航与布局
const layout = await js(`(function(){ var bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > innerWidth + .5 || r.left < -.5)) bad.push(el.id || el.className); }); return { nav: !!document.querySelector('.nav-row'), navBtns: document.querySelectorAll('.nav-btn').length, panelH: Math.round(document.querySelector('.panel').getBoundingClientRect().height), battleH: Math.round(document.getElementById('battle').getBoundingClientRect().height), overflow: [...new Set(bad)].slice(0, 5) }; })()`);
console.log('[0] 首屏:', JSON.stringify(layout));
ok(layout.nav && layout.navBtns === 5 && layout.overflow.length === 0, '导航栏 5 个按钮（含背包）、无溢出');
let st0 = await snap();
const seedClaim = D.ACHIEVEMENTS.filter(a => L.achStatus(s, a) === 'claim').length;
ok(st0.badges.dg === '8' && st0.badges.mine === '30' && st0.badges.ach === String(seedClaim), '初始角标: 试炼8（4 项×2 次）/矿山30/成就' + seedClaim, st0.badges);
await shot('m3-01-nav.png');

// 1) 副本 → v1.8 试炼（4 类真实战斗 + S–D 评级）
await click('#btnDungeon'); await sleep(350);
let st = await snap();
ok(st.modal && st.title === '试炼' && await ev(`document.querySelectorAll('.dg-card').length`) === 4, '试炼弹窗含 4 张卡片');
ok(await ev(`document.querySelectorAll('[data-ch]').length`) === 4 && await ev(`document.querySelectorAll('[data-chslot]').length`) === 6, '4 个挑战按钮 + 首领连战 6 个部位选择');
await shot('m3-02-dungeon.png');
const stage0 = st.stage, kills0 = await ev(`GG.state.save.kills`);
await click('[data-ch="dps"]'); await sleep(400);
st = await snap();
const hud0 = await js(`(function(){ var b=GG.Battle.state; return { label: stageLabel.textContent, cnt: stageCount.textContent, quit: !btnQuit.classList.contains('hidden'), affix: stageAffix.innerText, score: chScore.innerText, scoreShown: !chScore.classList.contains('hidden'), mode: b.challenge && b.challenge.mode, dummy: b.enemies.filter(function(e){return e.dummy;}).length, modal: !document.getElementById('modal').classList.contains('hidden') }; })()`);
ok(st.inCh && st.ch.dps === 1 && hud0.mode === 'dps' && hud0.dummy === 1 && !hud0.modal, '进入限时爆发：次数 2→1、生成 1 个训练桩', hud0);
ok(hud0.label === '限时爆发' && hud0.quit && hud0.scoreShown && hud0.score.indexOf('伤害') >= 0, '试炼 HUD：名称/剩余秒/计分估算/放弃键', hud0);
// 试炼中导航被屏蔽
await click('#btnMine'); await sleep(200);
const navBlock = await js(`({ toast: document.getElementById('toast').textContent, shown: document.getElementById('toast').classList.contains('show'), modal: !document.getElementById('modal').classList.contains('hidden') })`);
ok(navBlock.shown && navBlock.toast.indexOf('试炼进行中') >= 0 && !navBlock.modal, '试炼中导航被屏蔽并提示', navBlock);
await sleep(700);
await shot('m3-03-challenge-dps.png');
// 放弃：D 级、回到主线原进度
await click('#btnQuit'); await sleep(400);
st = await snap();
const res0 = await js(`(function(){ var r=GG.Battle.state.challengeResult; return { title: document.getElementById('modalTitle').textContent, rank: (document.querySelector('.ch-rank.big')||{}).textContent || '', rows: (document.querySelector('.ch-result-rows')||{}).innerText || '', sub: (document.querySelector('.ch-result-sub')||{}).innerText || '', inCh: !!(GG.Battle.state.challenge), reason: r && r.reason, tier: r && r.tier, life: GG.state.save.life.dungeon, best: GG.state.save.chBest.dps }; })()`);
ok(!st.inCh && res0.title === '试炼结算' && res0.rank === 'D' && res0.reason === 'quit' && res0.tier === 'D', '放弃试炼：D 级结算弹窗、退出试炼', res0);
ok(res0.sub.indexOf('已放弃') >= 0 && res0.rows.indexOf('未获得奖励') >= 0 && st.stage === stage0 && st.life.dungeon === 1 && res0.best === 'D', '放弃：不计奖励、主线关卡不变、最佳 D', { sub: res0.sub, rows: res0.rows, stage: st.stage, life: st.life.dungeon, best: res0.best });
await shot('m3-04-challenge-result.png');
await click('#modalBody #mOk'); await sleep(250);
// 次数耗尽 → 按钮禁用 + 恢复倒计时
await ev(`GG.state.save.challenges.dps.n = 0; GG.UI.renderAll();`);
await click('#btnDungeon'); await sleep(350);
st = await snap();
ok(st.ch.dps === 0 && await ev(`document.querySelector('[data-ch="dps"]').disabled`) === true, '次数耗尽后按钮禁用为恢复中');
await sleep(700);
const chSub = await ev(`document.getElementById('chSub_dps').innerText`);
ok(chSub.indexOf('下次恢复') >= 0, '无次数时显示恢复倒计时：' + chSub);
// 限制试炼卡片显示今日限制
const todayTxt = await ev(`document.querySelector('[data-chcard="restrict"] .ch-today').innerText`);
const rrNow = L.challengeRestriction(Date.now());
ok(todayTxt.indexOf(rrNow.name) >= 0, '限制试炼卡片显示今日限制：' + todayTxt);
await click('#modalBody #mOk'); await sleep(200);

// 2) 矿山
await click('#btnMine'); await sleep(350);
st = await snap();
ok(st.modal && st.title === '矿山', '矿山弹窗打开');
await shot('m3-04-mine.png');
const ore0 = st.ore;
await click('#btnDig1'); await sleep(250);
st = await snap();
ok(st.picks === 29 && st.ore > ore0 && st.life.digs === 1, '挖一下：镐 30→29、矿石增加', { picks: st.picks, ore: st.ore });
const ore1 = st.ore;
await click('#btnDigAll'); await sleep(300);
st = await snap();
ok(st.picks === 0 && st.ore > ore1 && st.life.digs === 30 && st.depth === 1 + Math.floor(30 / 8), '连挖：镐用尽、深度按 8 镐/层提升', { picks: st.picks, depth: st.depth, digs: st.life.digs });
// 科技升级（先补矿石）
await ev(`GG.state.save.mine.ore = 500; GG.UI.renderAll();`);
await click('#btnMine'); await sleep(250);
const pwB = (await snap()).power;
await click('[data-tech="atk"]'); await sleep(250);
st = await snap();
ok(st.tech.atk === 1 && st.power > pwB && st.ore === 500 - L.techCost('atk', 0), '矿山科技 攻击强化 Lv.1：矿石扣除、战力提升', { tech: st.tech, dp: st.power - pwB });
await shot('m3-05-mine-after.png');
// 镐子按时间恢复（模拟 185 秒前用尽）
await ev(`(function(){ var s = GG.state.save; s.mine.ts = Date.now() - 185*1000; })()`);
await sleep(800);
st = await snap();
const minePickTxt = await ev(`document.getElementById('minePicks').innerText`);
ok(st.picks === 1 && minePickTxt === '1/30', '镐子离线恢复：185 秒后 +1 并即时刷新弹窗', { picks: st.picks, minePickTxt });
await click('#modalBody #mOk'); await sleep(200);

// 3) 庄园
await click('#btnManor'); await sleep(350);
st = await snap();
ok(st.modal && st.title === '庄园' && await ev(`document.querySelectorAll('.plot-card').length`) === 4, '庄园弹窗 4 块田（25 关已解锁 3 块）');
ok(await ev(`document.querySelectorAll('.plot-card.locked').length`) === 1, '第 4 块田锁定（需通关 40 关）');
await shot('m3-06-manor.png');
await click('[data-plant="0"][data-crop="gold"]'); await sleep(250);
await click('[data-plant="1"][data-crop="book"]'); await sleep(250);
st = await snap();
ok(st.plots[0] === 'gold' && st.plots[1] === 'book' && await ev(`document.querySelectorAll('.plot-card.growing').length`) === 2, '种下金菇与技能草（生长中）');
await shot('m3-07-manor-growing.png');
// 把田地 0 调成已成熟（11 分钟前种下），等待弹窗自动刷新为可收获
await ev(`(function(){ var s = GG.state.save; s.manor.plots[0].at = Date.now() - 11*60*1000; })()`);
await sleep(900);
ok(await ev(`document.querySelectorAll('.plot-card.ripe').length`) === 1, '到时间后弹窗自动变为可收获');
await shot('m3-08-manor-ripe.png');
const gainPair = await js(`(function(){ var s = GG.state.save; var g0 = s.gold; document.querySelector('[data-harvest="0"]').click(); return { gain: s.gold - g0, mul: GG.state.stats.goldMul, stage: s.stage }; })()`);
await sleep(250);
st = await snap();
const goldGain = gainPair.gain;
const expectGold = Math.round(L.stageClearGold(gainPair.stage) * 4 * gainPair.mul);
ok(st.plots[0] === null && st.life.harvest === 1 && goldGain === expectGold, '收获金菇：金币 +' + goldGain + '（关卡 ' + gainPair.stage + '，含金币加成 x' + gainPair.mul + '）', { goldGain, expectGold });
// 一键收获（技能草成熟）
await ev(`(function(){ var s = GG.state.save; s.manor.plots[1].at = Date.now() - 61*60*1000; })()`);
await sleep(900);
const bBefore = (await snap()).books;
await click('#btnHarvestAll'); await sleep(250);
st = await snap();
ok(st.books === bBefore + 1 && st.plots[1] === null && st.life.harvest === 2, '一键收获技能草：技能书 +1', { bBefore, books: st.books });
await shot('m3-09-manor-harvest.png');
await click('#modalBody #mOk'); await sleep(200);

// 4) 成就
await click('#btnAch'); await sleep(350);
st = await snap();
ok(st.modal && st.title === '成就', '成就弹窗打开');
const claimable = await ev(`document.querySelectorAll('.ach-row.claim').length`);
const totalRows = await ev(`document.querySelectorAll('.ach-row').length`);
ok(totalRows === D.ACHIEVEMENTS.length && claimable >= 4, '成就列表 ' + totalRows + ' 条，可领取 ' + claimable + ' 条');
const badgeAchBefore = st.badges.ach;
ok(String(claimable) === badgeAchBefore, '成就角标 = 可领取数量 (' + badgeAchBefore + ')');
await shot('m3-10-ach.png');
const claimId = await ev(`document.querySelector('.ach-row.claim [data-ach]').getAttribute('data-ach')`);
const goldA0 = (await snap()).gold;
await click(`[data-ach="${claimId}"]`); await sleep(250);
st = await snap();
ok(st.ach >= 1, '领取单个成就（' + claimId + '）成功，已领 ' + st.ach + ' 项');
if (await ev(`!!document.getElementById('btnClaimAll')`)) {
  await click('#btnClaimAll'); await sleep(300);
}
st = await snap();
const remainClaim = await ev(`document.querySelectorAll('.ach-row.claim').length`);
const claimable2 = await ev(`GG.L ? 0 : 0`) || 0;
ok(remainClaim === 0, '一键领取后没有可领取成就');
ok(st.badges.ach === '', '领取后成就角标消失');
await shot('m3-11-ach-done.png');
await click('#modalBody #mOk'); await sleep(200);

// 5) 人物面板：资源条 + 技能升级
await click('#btnChar'); await sleep(350);
const skill0 = await snap();
const canUp = await ev(`!document.getElementById('btnSkillUp').disabled`);
ok(await ev(`document.querySelectorAll('.char-res span').length`) === 5 && await ev(`document.querySelector('.char-res').innerText.indexOf('菇灵精华') >= 0`) && canUp, '人物面板显示资源条（含 v2.1 菇灵精华）且技能可升级');
await shot('m3-12-char.png');
await click('#btnSkillUp'); await sleep(300);
const skill1 = await snap();
ok(skill1.skillLv === skill0.skillLv + 1 && skill1.books === skill0.books - L.skillUpCost(skill0.skillLv) && skill1.power > skill0.power, '技能升级：Lv.' + skill0.skillLv + '→' + skill1.skillLv + '，技能书扣除，战力提升', { before: [skill0.skillLv, skill0.books, skill0.power], after: [skill1.skillLv, skill1.books, skill1.power] });
ok((await ev(`document.getElementById('modalTitle').textContent`)) === '人物面板', '升级后人物面板保持打开并刷新');
await shot('m3-13-char-skillup.png');
await click('#modalBody #mOk'); await sleep(200);

// 6) 持久化
await sleep(2300);
const saved = await js(`(function(){ var s = (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })(); return { level: s.level, books: s.books, skillLv: s.skillLv, ore: s.mine.ore, depth: s.mine.depth, techAtk: s.mine.tech.atk, chDps: s.challenges.dps.n, chBest: s.chBest, chSlot: s.chSlot, plots: s.manor.plots.map(function(p){return p.crop;}), ach: Object.keys(s.ach||{}).length, life: s.life, flags: s.flags }; })()`);
const cur = await snap();
ok(saved.skillLv === cur.skillLv && saved.books === cur.books && saved.ore === cur.ore && saved.depth === cur.depth && saved.techAtk === cur.tech.atk && saved.ach === cur.ach && saved.chDps === cur.ch.dps && saved.chBest.dps === 'D' && saved.chSlot === 'weapon', 'M3 字段与试炼字段已自动落盘', saved);

// 7) 三档视口溢出
for (const [w, h, name] of [[320, 568, 'm3-14-small.png'], [1280, 860, 'm3-15-desktop.png']]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 500 ? 2 : 1, mobile: w < 500 });
  await sleep(500);
  const lo = await js(`(function(){ var bad=[]; document.querySelectorAll('#app *').forEach(function(el){ var r=el.getBoundingClientRect(); if (r.width>0 && (r.right>innerWidth+.5 || r.left<-.5)) bad.push(el.id||el.className); }); var p=document.querySelector('.panel').getBoundingClientRect(), b=document.getElementById('battle').getBoundingClientRect(); return { w: innerWidth, panelH: Math.round(p.height), battleH: Math.round(b.height), overflow: [...new Set(bad)].slice(0,5) }; })()`);
  console.log('[layout ' + w + 'x' + h + ']', JSON.stringify(lo));
  ok(lo.overflow.length === 0 && lo.battleH >= 150, '视口 ' + w + 'x' + h + ' 无溢出且战斗区够高');
  await shot(name);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
}

console.log(`\nM3 测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill();
rmSync(path.join(OUT, 'profile-m3'), { recursive: true, force: true });
process.exit(fail || errors.length ? 1 : 0);
