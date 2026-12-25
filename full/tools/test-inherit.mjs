// 验证“强化归部位（slotEnh）”：换新装备不掉强化、强化一次后继续换装仍保留、提示文案、存档落盘
// （M4 起强化等级不再挂在单件装备上，而是由部位统一持有；本脚本替代旧“装备间继承”测试）
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { rmSync } from 'node:fs';
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
const DIR = 'D:/工作/小游戏/full';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9347;
const KEY = 'gugu_expedition_save_v2';

const s = L.newSave(Date.now());
s.lampLv = 50; s.oil = 170; s.guideStep = 9; s.sound = false; s.level = 10; s.gold = 100000; s.selected = 'weapon';
s.equipped.weapon = { slot: 'weapon', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 };
s.slotEnh.weapon = 7;

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(DIR, 'tools', 'profile-inh'), 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });
async function getTarget() { for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(200); } throw new Error('no target'); }
const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval err'); return r.result.value; }
async function js(expr) { return JSON.parse(await ev('JSON.stringify(' + expr + ')')); }

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const inject = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(s))})}catch(e){}` });
await send('Page.navigate', { url: 'file:///' + DIR + '/index.html' });
await sleep(800);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inject.identifier });

let pass = 0, fail = 0;
function ok(c, name) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }
const wSig = `(function(){ var w=GG.state.save.equipped.weapon; return w ? [w.rar,w.ilvl,JSON.stringify(w.affixes)].join('|') : 'none'; })()`;

// 1) 换到更好的武器：槽位强化保持 +7，装备本身不再携带 enh 字段
const before = await ev(wSig);
let ticks = 0;
while (await ev(wSig) === before && ticks < 12) { await ev(`document.getElementById('btnTen').click()`); ticks++; await sleep(60); }
const w1 = JSON.parse(await ev(`JSON.stringify(GG.state.save.equipped.weapon)`));
const enh1 = await ev(`GG.state.save.slotEnh.weapon`);
ok(w1.ilvl === 50 && (w1.rar > 0 || w1.ilvl > 1), '武器已被更好的新装备替换（' + ticks + ' 次十连）: ' + JSON.stringify({ rar: w1.rar, ilvl: w1.ilvl }));
ok(enh1 === 7, '新武器沿用部位强化 slotEnh.weapon=7（实际 ' + enh1 + '）');
ok(!('enh' in w1), '装备对象不再自带 enh 字段');

// 2) 强化该部位到 +8（价格按当前武器品质/等级 + 部位强化等级计算；同一段脚本内读金币差，避开战斗金币干扰）
await ev(`(function(){ GG.state.save.selected='weapon'; GG.UI.renderAll(); })()`);
const eh = await js(`(function(){ var s = GG.state.save; var cost = GG.L.enhanceCost(s.equipped.weapon, s.slotEnh.weapon); var g0 = s.gold; document.getElementById('btnEnhance').click(); return { cost: cost, delta: s.gold - g0, lv: s.slotEnh.weapon }; })()`);
await sleep(120);
ok(eh.lv === 8 && eh.delta === -eh.cost, '武器强化到 +8，金币按部位强化等级扣费（-' + eh.cost + '）', eh);

// 3) 再次换装仍保留 +8（先把当前武器换成同等级普通品质，保证后续十连一定能换到更强的）
await ev(`(function(){ var s = GG.state.save; s.equipped.weapon = { slot: 'weapon', rar: 0, ilvl: 50, set: 0, affixes: [], lock: 0 }; GG.UI.renderAll(); })()`);
const sig1 = await ev(`JSON.stringify(GG.state.save.equipped.weapon)`);
let ticks2 = 0;
while (await ev(`JSON.stringify(GG.state.save.equipped.weapon)`) === sig1 && ticks2 < 20) { await ev(`document.getElementById('btnTen').click()`); ticks2++; await sleep(70); }
const w2 = JSON.parse(await ev(`JSON.stringify(GG.state.save.equipped.weapon)`));
const enh2 = await ev(`GG.state.save.slotEnh.weapon`);
ok(enh2 === 8 && JSON.stringify(w2) !== sig1 && w2.ilvl === 50, '第二次换装后部位强化仍为 +8（' + ticks2 + ' 次十连）');

// 4) 单抽换上时提示包含“部位强化+8”（先把武器换成同等级的普通装备，保证接下来单抽能换到更好的武器）
await ev(`(function(){ var s = GG.state.save; s.equipped.weapon = { slot: 'weapon', rar: 0, ilvl: 50, set: 0, affixes: [], lock: 0 }; GG.UI.renderAll(); })()`);
let gotTip = '';
for (let i = 0; i < 80 && !gotTip; i++) {
  await ev(`(function(){ GG.state.save.oil = 30; document.getElementById('btnLamp').click(); })()`);
  await sleep(50);
  const t = await ev(`document.getElementById('ticker').textContent`);
  if (t.indexOf('已换上') >= 0 && t.indexOf('部位强化+8') >= 0) gotTip = t;
}
ok(gotTip.length > 0, '单抽换装提示含“部位强化+8”：' + gotTip.slice(0, 60));

// 5) 空槽位（头盔）首次开出装备：不凭空获得强化（slotEnh.helmet 仍为 0）
const enhHelm = await ev(`GG.state.save.slotEnh.helmet`);
const helm = await ev(`GG.state.save.equipped.helmet ? JSON.stringify(GG.state.save.equipped.helmet) : 'none'`);
ok(enhHelm === 0, '头盔部位强化保持 0（实际 ' + enhHelm + '，装备=' + helm + '）');

// 6) 存档落盘 v3 且字段一致
const persistedAll = JSON.parse(await ev(`localStorage.getItem('${KEY}')`));
const persisted = persistedAll.slots[persistedAll.active];
ok(persistedAll.v === 7 && persisted.v === 6 && persisted.slotEnh.weapon === 8 && persisted.equipped.weapon && !('enh' in persisted.equipped.weapon), '存档已落盘账号档案 v7（角色 v6），slotEnh.weapon=8');
ok(Array.isArray(persisted.skills) && persisted.skills.length === 3 && persisted.bag && persisted.bag.items.length >= 0, '存档含 skills / bag 新字段');
console.log(`\n强化归部位测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
ws.close(); chrome.kill();
rmSync(path.join(DIR, 'tools', 'profile-inh'), { recursive: true, force: true });
process.exit(fail ? 1 : 0);
