// 完整版无头回归：报错、布局溢出、核心流程（引导/点灯/强化/升神灯/转职/同伴/导出导入/离线收益）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';

const DIR = 'D:/工作/小游戏/full';
const OUT = path.join(DIR, 'tools');
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9341;
const KEY = 'gugu_expedition_save_v2';
mkdirSync(OUT, { recursive: true });
rmSync(path.join(OUT, 'profile'), { recursive: true, force: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(OUT, 'profile'), 'about:blank'
], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });

async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page;
    } catch {}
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
async function click(sel) { await ev(`(function(){ var el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)}); el.click(); })()`); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64')); }
async function load(wait = 1000) { await send('Page.navigate', { url: URL }); await sleep(wait); }
const stateExpr = `JSON.stringify({power: powerVal.textContent, gold: goldVal.textContent, stage: stageLabel.textContent, cnt: stageCount.textContent, lv: lvText.textContent, oil: chipOil.textContent.trim(), pity: chipPity.textContent, rare: chipRare.textContent, lamp: lampLv.textContent, comp: btnComp.textContent, evolveShown: !document.getElementById('btnEvolve').classList.contains('hidden'), modal: !document.getElementById('modal').classList.contains('hidden'), modalTitle: modalTitle.textContent, coach: !document.getElementById('coach').classList.contains('hidden'), ticker: ticker.textContent})`;
async function state() { return JSON.parse(await ev(stateExpr)); }
const overflowExpr = `(function(){ var iw = innerWidth, bad = []; document.querySelectorAll('#app *').forEach(function(el){ var r = el.getBoundingClientRect(); if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) bad.push((el.id || el.className || el.tagName) + ' L' + Math.round(r.left) + '-R' + Math.round(r.right)); }); var q = function(s){ var e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().width) : -1; }; return JSON.stringify({iw: iw, docSW: document.documentElement.scrollWidth, appW: q('#app'), panelH: Math.round(document.querySelector('.panel').getBoundingClientRect().height), battleH: Math.round(document.getElementById('battle').getBoundingClientRect().height), overflow: [...new Set(bad)].slice(0, 8)}); })()`;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

// 干净启动（脚本在文档开始前清掉存档）
const clearScript = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.removeItem('${KEY}')}catch(e){}` });
await send('Page.navigate', { url: URL });
await sleep(700);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clearScript.identifier });
await load(1500);
console.log('[1] 首屏布局 390x844:', await ev(overflowExpr));
console.log('[1] 首次状态:', JSON.stringify(await state()));
await shot('audit-01-guide.png');

// 引导：点灯一次 → 引导推进 → 点“下一步”
await click('#btnLamp'); await sleep(350);
console.log('[2] 点灯一次:', JSON.stringify(await state()));
await shot('audit-02-first-lamp.png');
await click('#coachNext'); await sleep(250);
let st = await state();
console.log('[2] 引导下一步 coach=', st.coach);
await click('#coachNext'); await sleep(250);
st = await state();
console.log('[2] 引导第二步 coach=', st.coach);
await click('#coachNext'); await sleep(250);
st = await state();
console.log('[2] 引导结束后 coach=', st.coach);

// 连开十次
await click('#btnTen'); await sleep(300);
console.log('[3] 连开×10:', JSON.stringify(await state()));
await sleep(4200);
console.log('[3] 战斗 4.2s 后:', JSON.stringify(await state()));
await shot('audit-03-battle.png');

// 强化选中的武器 & 升神灯（先塞金币方便测）
await ev(`(function(){ var s = GG.state.save; s.gold += 5000; var k = ['weapon','helmet','armor','boots','necklace','ring'].filter(function(k){ return !!s.equipped[k]; })[0]; if (k) s.selected = k; GG.UI.renderAll(); })()`);
await click('#btnEnhance'); await sleep(200);
await click('#btnUpLamp'); await sleep(250);
console.log('[4] 强化+升神灯:', JSON.stringify(await state()));
await shot('audit-04-enhance-lamp.png');

// 转职流程：升到 10 级
await ev(`(function(){ var s = GG.state.save; s.level = 10; GG.UI.renderAll(); })()`);
await sleep(300);
await click('#btnEvolve'); await sleep(350);
console.log('[5] 转职弹窗:', JSON.stringify(await state()));
await shot('audit-05-evolve-modal.png');
const optCount = await ev(`document.querySelectorAll('#modalBody .opt-card').length`);
console.log('[5] 可选职业数:', optCount);
await click('#modalBody .opt-card[data-cls="mage"]'); await sleep(500);
await ev(`(function(){ var s = GG.state.save; s.level = 25; GG.UI.renderAll(); })()`);
await sleep(300);
await click('#btnEvolve'); await sleep(300);
const advOpts = await ev(`Array.from(document.querySelectorAll('#modalBody .opt-card')).map(function(e){return e.getAttribute('data-cls');}).join(',')`);
await click('#modalBody .opt-card[data-cls="arcanist"]'); await sleep(500);
st = await state();
console.log('[5] 进阶选项:', advOpts, '→ 转职后:', st.lv, '| cls =', await ev(`GG.state.save.cls`), '| evolveShown =', st.evolveShown);

// 同伴：直接推到第 5 关通关后的解锁状态
await ev(`(function(){ var s = GG.state.save; s.cleared = 45; s.stage = 46; s.kills = 0; GG.L.unlockCheck(s); GG.UI.renderAll(); })()`);
await sleep(200);
await click('#btnComp'); await sleep(350);
console.log('[6] 同伴状态:', await state());
await shot('audit-06-companions.png');
const compSnap = async () => JSON.parse(await ev(`JSON.stringify({ team: GG.state.save.companions.team, summary: (document.querySelector('#modalBody p') || {}).innerText.replace(/\\n/g, ' ').slice(-24), btns: Array.from(document.querySelectorAll('#modalBody [data-comp]')).map(function (b) { return b.getAttribute('data-comp') + ':' + b.textContent + (b.className.indexOf('full') >= 0 ? '(满)' : ''); }), title: modalTitle.textContent, open: !document.getElementById('modal').classList.contains('hidden') })`));
console.log('[6a] 同伴弹窗初始:', JSON.stringify(await compSnap()));
await click('#modalBody [data-comp="miner"]'); await sleep(220);
console.log('[6a] 点矿工菇下阵后(免重开即时刷新):', JSON.stringify(await compSnap()));
await click('#modalBody [data-comp="fox"]'); await sleep(220);
console.log('[6a] 点火尾狐上阵后:', JSON.stringify(await compSnap()));
await click('#modalBody [data-comp="miner"]'); await sleep(180);
console.log('[6a] 满员点“已满”:', await ev(`JSON.stringify({ toast: document.getElementById('toast').textContent, shown: document.getElementById('toast').classList.contains('show'), toastZ: getComputedStyle(document.getElementById('toast')).zIndex })`), JSON.stringify((await compSnap()).team));
await click('#modalBody #mOk'); await sleep(220);

// 人物面板：打开 / 关闭按钮 / 点遮罩关闭
await click('#btnChar'); await sleep(380);
console.log('[6b] 人物面板打开:', await ev(`JSON.stringify({ open: !document.getElementById('modal').classList.contains('hidden'), title: modalTitle.textContent, name: document.querySelector('.char-name').innerText, power: document.querySelector('.char-power b').innerText, cells: document.querySelectorAll('.cp-cell').length, traits: document.querySelectorAll('.cp-trait').length, setRows: document.querySelectorAll('.cp-set-row').length, setOn: document.querySelectorAll('.cp-set-row.on').length, skillRows: document.querySelectorAll('.sk-row').length, skill: (document.querySelector('.sk-name')||{innerText:''}).innerText.slice(0, 42), comps: document.querySelectorAll('.cp-comp').length, cardScroll: document.getElementById('modalCard').scrollHeight + '/' + document.getElementById('modalCard').clientHeight })`));
await shot('audit-06b-charpanel-top.png');
await ev(`document.getElementById('modalCard').scrollTop = 9999`); await sleep(160);
await shot('audit-06c-charpanel-bottom.png');
await click('#modalBody #mOk'); await sleep(220);
console.log('[6b] 关闭按钮后隐藏:', await ev(`document.getElementById('modal').classList.contains('hidden')`));
await click('#btnChar'); await sleep(260);
await ev(`document.getElementById('modal').click()`); await sleep(220);
console.log('[6b] 点遮罩后隐藏:', await ev(`document.getElementById('modal').classList.contains('hidden')`));

// 设置：导出 / 导入
await click('#btnSettings'); await sleep(350);
const code = await ev(`document.getElementById('expArea').value`);
console.log('[7] 设置弹窗: 存档码长度', code.length, '前缀', code.slice(0, 6));
await shot('audit-07-settings.png');
await click('#mOk'); await sleep(200);

// 导入：构造另一位玩家的存档码并导入
const otherCode = await ev(`(function(){ var s = GG.L.newSave(); s.gold = 88888; s.stage = 33; s.level = 12; s.cls = 'archer'; s.lampLv = 9; s.lampLv = 9; return GG.L.encodeSave(s); })()`);
await click('#btnSettings'); await sleep(250);
await ev(`(function(){ document.getElementById('impArea').value = ${JSON.stringify(otherCode)}; })()`);
await click('#btnImport'); await sleep(500);
st = await state();
console.log('[7] 导入后:', st.stage, st.gold, st.lv, 'cls =', await ev(`GG.state.save.cls`), 'lamp =', st.lamp, 'ticker =', st.ticker);

// 离线收益：把存档改成 2 小时前并停在第 5 关，然后重载
const seed = await ev(`(function(){ var s = GG.state.save; s.lastTime = Date.now() - 2*3600*1000; s.stage = 5; s.kills = 0; s.gold = 500; s.level = 10; s.cls = 'novice'; s.guideStep = 3; s.guideStep = 3; s.guideStep = 3; s.oil = 3; s.oilTs = Date.now() - 2*3600*1000; return JSON.stringify(s); })()`);
const inject = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(seed)})}catch(e){}` });
await load(1500);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inject.identifier });
console.log('[8] 离线收益弹窗:', await ev(`JSON.stringify({modal: !document.getElementById('modal').classList.contains('hidden'), title: modalTitle.textContent, text: modalBody.innerText.replace(/\\n+/g, ' / ').trim().slice(0, 90), gold: goldVal.textContent, oil: chipOil.textContent.trim()})`));
await shot('audit-08-offline.png');
await click('#modalBody #mOk'); await sleep(300);
await sleep(3600);
console.log('[8] BOSS 关战斗中:', JSON.stringify(await state()));
await shot('audit-09-boss.png');

// 窄屏与桌面布局
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
await sleep(500);
console.log('[9] 布局 320x568:', await ev(overflowExpr));
await shot('audit-10-small.png');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await sleep(600);
console.log('[9] 布局 1280x860:', await ev(overflowExpr));
await shot('audit-11-desktop.png');

// 老存档（v1 MVP）迁移：注入 4 部位存档
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const v1 = JSON.stringify({ v: 1, stage: 7, kills: 2, gold: 321, lampLv: 4, selected: 'boots', totalLamps: 40, bestStage: 8, sound: true, lastTime: Date.now(), equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 4, enh: 2 }, helmet: { slot: 'helmet', rar: 1, ilvl: 4, enh: 0 }, armor: { slot: 'armor', rar: 0, ilvl: 3, enh: 1 }, boots: { slot: 'boots', rar: 2, ilvl: 4, enh: 0 } } });
const inject2 = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(v1)})}catch(e){}` });
await load(1500);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inject2.identifier });
console.log('[10] v1 存档迁移:', await ev(`JSON.stringify({save: (function(){ var p = JSON.parse(localStorage.getItem('${KEY}')); var s = p.slots[p.active]; return {v: p.v, active: p.active, chars: p.slots.filter(Boolean).length, stage: s.stage, lampLv: s.lampLv, slots: Object.keys(s.equipped).length, level: s.level, cls: s.cls}; })(), hud: {stage: stageLabel.textContent, power: powerVal.textContent, lamp: lampLv.textContent, ticker: ticker.textContent}})`));

console.log('ERRORS:', errors.length ? errors.slice(0, 8) : 'none');
ws.close(); chrome.kill(); process.exit(0);
