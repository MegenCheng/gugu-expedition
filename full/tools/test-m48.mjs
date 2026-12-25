// M4.8 / v2.0 端到端验收：多角色（角色槽 / 独立进度 / 存档 v7 / GUGU7.）
// 覆盖：旧单档→档案 v7 迁移、顶栏角色入口、角色弹窗、创建（标准/快速起步）、切换独立性、
//       离线不跨角色、删除（取消/非当前/当前自动切/删空重建）、试炼中拦截、刷新持久化、
//       GUGU7 整号导出导入（确认/取消）、GUGU6 旧码只覆盖当前槽、重置账号、三档视口、?art=0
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
const PORT = 9353;
const KEY = 'gugu_expedition_save_v2';
const OUT = path.join(DIR, 'tools');
const PROFILE = path.join(OUT, 'profile-m48');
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
async function loadSeed(obj, wait = 1100) {
  const script = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(obj))})}catch(e){}` });
  await send('Page.navigate', { url: URL });
  await sleep(wait);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
  await sleep(250);
}
async function reload(wait = 1000) { await send('Page.navigate', { url: URL }); await sleep(wait); }

const calmExpr = `(function(){
  var B = GG.Battle.state;
  if (B) { B.enemies = []; B.shots = []; B.spawnIdx = 0; B.spawnTimer = 999; B.phase = 'fight'; B.banner = null; }
  return true;
})()`;
const calm = () => ev(calmExpr);

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

let pass = 0, fail = 0;
function ok(c, name, extra) { if (c) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } }

function mkChar(name, stage, level, cls, tweak) {
  const s = L.newSave(Date.now());
  s.name = name; s.guideStep = 4; s.sound = false; s.music = false;
  s.stage = stage; s.cleared = Math.max(0, stage - 1); s.bestStage = stage; s.level = level; s.cls = cls;
  if (tweak) tweak(s);
  return s;
}
function mainChar(tweak) {
  return mkChar('主号战士', 45, 32, 'paladin', s => {
    s.gold = 12345; s.lampLv = 7; s.oil = 50; s.books = 5; s.totalLamps = 200; s.chSlot = 'ring'; s.chBest.dps = 'S'; s.chBest.bossrush = 'A';
    s.skills = ['holysmite', 'holyshock', 'holyshield']; s.runes = ['keen', 'tough', ''];
    D.SLOTS.forEach((sl, ii) => {
      s.slotEnh[sl.key] = ii === 0 ? 4 : 2;
      s.equipped[sl.key] = { uid: 3 + ii, slot: sl.key, rar: 3, ilvl: 45, set: 1, affixes: [{ k: 'atk', v: 8 }], lock: 0 };
    });
    s.bag.items = [{ uid: 20, slot: 'ring', rar: 2, ilvl: 40, set: 1, affixes: [], lock: 0 }, { uid: 21, slot: 'boots', rar: 2, ilvl: 40, set: 1, affixes: [], lock: 0 }];
    s.nextUid = 30;
    s.mine.ore = 77; s.mine.depth = 15; s.mine.tech.atk = 2; s.mine.picks = 1;
    s.companions.unlocked = ['miner', 'sprite']; s.companions.team = ['miner', 'sprite'];
    s.life.dungeon = 6;
    if (tweak) tweak(s);
  });
}
function mkProfile(chars, active = 0, settings) {
  const slots = [null, null, null];
  chars.forEach((c, i) => { if (c) slots[i] = c; });
  return { v: 7, active, guideDone: true, settings: settings || { sound: false, music: false }, slots };
}
function encodeChar(save, tag) {
  const b = Buffer.from(JSON.stringify(save), 'utf8').toString('base64').replace(/=+$/, '');
  let h = 2166136261; for (let i = 0; i < b.length; i++) { h ^= b.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (tag || 'GUGU6') + '.' + b + '.' + h.toString(16);
}
const mainSnapExpr = `(function(){ var s = GG.state.save; return { name: s.name, stage: s.stage, cleared: s.cleared, level: s.level, cls: s.cls, gold: s.gold, lampLv: s.lampLv, totalLamps: s.totalLamps, weaponUid: s.equipped.weapon && s.equipped.weapon.uid, bagN: s.bag.items.length, mineOre: s.mine.ore, chBestDps: s.chBest.dps, chSlot: s.chSlot, skills: s.skills.join('|'), runes: s.runes.join('|'), comps: s.companions.team.join(','), lifeD: s.life.dungeon }; })()`;

/* ============================================================
 * 1) 旧单档 → 档案 v7 迁移 + 顶栏角色入口 + 人物面板角色行
 * ============================================================ */
const legacyMain = mainChar();
await loadSeed(legacyMain);
await calm();
const mig = await js(`(function(){
  var p = GG.state.profile, raw = JSON.parse(localStorage.getItem('${KEY}'));
  var btn = document.getElementById('btnRoster'), r = btn.getBoundingClientRect();
  var av = document.getElementById('rosterAv'), fb = document.getElementById('rosterFb');
  return { pv: p.v, active: p.active, n: p.slots.length, filled: p.slots.filter(Boolean).length, name0: p.slots[0].name,
    rawV: raw.v, rawSlots: raw.slots.length, rawSound: raw.settings.sound, rawMusic: raw.settings.music,
    btnW: Math.round(r.width), btnH: Math.round(r.height), btnVis: r.width > 0, title: btn.title,
    avSrc: av.getAttribute('src') || '', avHidden: av.classList.contains('hidden'), fbHidden: fb.classList.contains('hidden') };
})()`);
ok(mig.pv === 7 && mig.active === 0 && mig.n === 3 && mig.filled === 1 && mig.name0 === '主号战士', 'v6 单档加载：自动迁移为 profile v7（slot0=主号战士，其余空）', mig);
ok(mig.rawV === 7 && mig.rawSlots === 3 && mig.rawSound === false && mig.rawMusic === false, '落盘格式为 v7 档案（3 槽 + settings 取自旧档）', mig);
ok(mig.btnVis && mig.btnW >= 28 && mig.btnW <= 36 && mig.title.indexOf('主号战士') >= 0, '顶栏角色按钮可见且 title 含角色名', mig);
ok(mig.avSrc.indexOf('avatar_paladin') >= 0 && !mig.avHidden && mig.fbHidden, '顶栏显示当前职业头像 avatar_paladin', mig);

/* 角色弹窗 */
await click('#btnRoster'); await sleep(300);
const rm1 = await js(`(function(){
  var cards = Array.from(document.querySelectorAll('#modalBody .roster-card'));
  var act = document.querySelector('#modalBody .roster-card.active');
  return { title: modalTitle.textContent, n: cards.length, activeN: cards.filter(function(c){ return c.classList.contains('active'); }).length,
    emptyN: cards.filter(function(c){ return c.classList.contains('empty'); }).length,
    actText: act ? act.innerText.replace(/\\s+/g, ' ') : '', note: (document.querySelector('.roster-note') || {}).innerText || '',
    thumbs: Array.from(document.querySelectorAll('#modalBody .roster-avatar img')).map(function(i){ return i.getAttribute('src'); }) };
})()`);
ok(rm1.title === '角色' && rm1.n === 3 && rm1.activeN === 1 && rm1.emptyN === 2, '角色弹窗：3 张卡片（1 当前 + 2 空位）', rm1);
ok(rm1.actText.indexOf('主号战士') >= 0 && rm1.actText.indexOf('圣盾骑士') >= 0 && rm1.actText.indexOf('Lv.32') >= 0 && rm1.actText.indexOf(L.stageLabel(45)) >= 0 && rm1.actText.indexOf('当前') >= 0, '角色卡：名字/职业/等级/关卡/当前标记', rm1.actText);
ok(rm1.note.indexOf('相互独立') >= 0 && rm1.note.indexOf('音效/音乐') >= 0 && rm1.thumbs.some(s => s.indexOf('avatar_paladin') >= 0), '角色弹窗含独立性说明与头像', rm1.note);
await shot('m48-01-roster-modal.png');
await click('#mOk'); await sleep(200);

await click('#btnChar'); await sleep(320);
const cpRow = await js(`(function(){ var row = document.querySelector('.cp-roster-row'); var b = document.getElementById('cpRoster'); return { txt: row ? row.innerText.replace(/\\s+/g, ' ') : '', btn: !!b, title: modalTitle.textContent }; })()`);
ok(cpRow.title === '人物面板' && cpRow.txt.indexOf('主号战士') >= 0 && cpRow.txt.indexOf('1/3') >= 0 && cpRow.btn, '人物面板顶部显示当前角色与槽位 1/3 + 切换按钮', cpRow);
await click('#cpRoster'); await sleep(300);
ok((await ev(`modalTitle.textContent`)) === '角色', '人物面板「切换角色」打开角色弹窗');
await click('#mOk'); await sleep(200);

/* ============================================================
 * 2) 创建标准新角色 → 自动进入；独立进度；切回主号完全保留
 * ============================================================ */
const snap0 = await js(mainSnapExpr);
await click('#btnRoster'); await sleep(280);
await click('[data-rnew="1"]'); await sleep(220);
const form1 = await js(`(function(){ var f = document.getElementById('rosterForm'), inp = document.getElementById('rName'), cr = document.getElementById('rfClsRow'); return { hidden: f.classList.contains('hidden'), name: inp.value, max: inp.getAttribute('maxlength'), clsHidden: cr.classList.contains('hidden'), slotTxt: document.getElementById('rfSlot').textContent, rstart: document.querySelector('[data-rstart].on').getAttribute('data-rstart') }; })()`);
ok(!form1.hidden && form1.name === '冒险者2' && form1.max === '8' && form1.clsHidden && form1.rstart === 'novice', '创建表单：默认名字「冒险者2」、默认 Lv.1 见习、快速职业行隐藏', form1);
await ev(`(function(){ var i = document.getElementById('rName'); i.value = '新手小号'; })()`);
await click('#rCreate'); await sleep(380);
const c1 = await js(`(function(){
  var s = GG.state.save, p = GG.state.profile, r = document.getElementById('btnRoster').getBoundingClientRect();
  return { active: p.active, modalHidden: document.getElementById('modal').classList.contains('hidden'), name: s.name, level: s.level, cls: s.cls,
    stage: s.stage, cleared: s.cleared, gold: s.gold, lampLv: s.lampLv, totalLamps: s.totalLamps, weapon: s.equipped.weapon,
    bagN: s.bag.items.length, mineOre: s.mine.ore, depth: s.mine.depth, best: s.chBest.dps, comps: s.companions.unlocked.length,
    skills: s.skills.join('|'), runes: s.runes.join('|'), guideStep: s.guideStep, coachHidden: document.getElementById('coach').classList.contains('hidden'),
    lvText: document.getElementById('lvText').textContent, stageText: document.getElementById('stageLabel').textContent, ticker: document.getElementById('ticker').textContent,
    avSrc: document.getElementById('rosterAv').getAttribute('src') || '', affix: GG.Battle.state.affix, bPhase: GG.Battle.state.phase,
    hp: GG.Battle.state.hero.hp, hpMax: GG.state.stats.hp, rLeft: Math.round(r.left), rRight: Math.round(r.right), iw: innerWidth };
})()`);
ok(c1.active === 1 && c1.modalHidden && c1.name === '新手小号' && c1.level === 1 && c1.cls === 'novice' && c1.stage === 1 && c1.cleared === 0, '创建标准角色：进入槽 1，Lv.1 见习第 1 关', c1);
ok(c1.weapon === null && c1.bagN === 0 && c1.mineOre === 0 && c1.depth === 1 && c1.best === '' && c1.comps === 0 && c1.totalLamps === 0 && c1.lampLv === 1 && c1.gold < 500, '新角色独立：无装备/背包/矿石/试炼最佳/同伴/点灯，金币从 0 起', c1);
ok(c1.skills === 'smash||' && c1.runes === '||', '新角色初始技能 smash、无符文', { skills: c1.skills, runes: c1.runes });
ok(c1.guideStep === 4 && c1.coachHidden, '主号已完成引导：新角色自动跳过新手引导', { guideStep: c1.guideStep });
ok(c1.lvText.indexOf('Lv.1 见习者') >= 0 && c1.stageText === L.stageLabel(1) && c1.ticker.indexOf('已创建角色') >= 0 && c1.ticker.indexOf('新手小号') >= 0, 'HUD 切到新角色（等级/关卡/ticker）', { lv: c1.lvText, st: c1.stageText, ticker: c1.ticker });
ok(c1.avSrc.indexOf('avatar_novice') >= 0 && c1.affix === null && c1.bPhase === 'fight' && c1.hp === c1.hpMax && c1.rRight <= c1.iw, '顶栏头像变 novice、战斗重置（第 1 关无词缀、满血）', c1);

/* 切回主号：进度完整保留 */
await click('#btnRoster'); await sleep(280);
const act2 = await js(`(function(){ var cards = Array.from(document.querySelectorAll('#modalBody .roster-card')); return { active: (document.querySelector('#modalBody .roster-card.active')||{innerText:''}).innerText.replace(/\\s+/g,' '), n: cards.filter(function(c){ return !c.classList.contains('empty'); }).length }; })()`);
ok(act2.n === 2 && act2.active.indexOf('新手小号') >= 0 && act2.active.indexOf('见习者') >= 0, '角色弹窗：当前卡为新手小号，已有 2 个角色', act2);
await click('[data-rgo="0"]'); await sleep(380);
const back = await js(mainSnapExpr);
ok(back.stage === snap0.stage && back.cleared === snap0.cleared && back.level === snap0.level && back.cls === snap0.cls && back.gold === snap0.gold && back.lampLv === snap0.lampLv && back.totalLamps === snap0.totalLamps, '切回主号：关卡/等级/职业/金币/神灯/累计点灯完全保留', { before: snap0, after: back });
ok(back.weaponUid === snap0.weaponUid && back.bagN === snap0.bagN && back.mineOre === snap0.mineOre && back.chBestDps === snap0.chBestDps && back.chSlot === snap0.chSlot && back.skills === snap0.skills && back.runes === snap0.runes && back.comps === snap0.comps && back.lifeD === snap0.lifeD, '切回主号：装备/背包/矿石/试炼最佳/技能/符文/同伴/成就计数完全保留', { before: snap0, after: back });
const backUi = await js(`(function(){ return { active: GG.state.profile.active, name: GG.state.save.name, lv: document.getElementById('lvText').textContent, st: document.getElementById('stageLabel').textContent, av: document.getElementById('rosterAv').getAttribute('src') || '', ticker: document.getElementById('ticker').textContent, affix: GG.Battle.state.affix && GG.Battle.state.affix.key, modalHidden: document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent }; })()`);
ok(backUi.active === 0 && backUi.name === '主号战士' && backUi.lv.indexOf('Lv.32 圣盾骑士') >= 0 && backUi.st.indexOf(L.stageLabel(snap0.stage)) >= 0 && backUi.av.indexOf('avatar_paladin') >= 0, '切回主号后 HUD/头像/关卡词缀同步', backUi);
ok(backUi.ticker.indexOf('已切换') >= 0 && backUi.ticker.indexOf('主号战士') >= 0 && backUi.modalHidden, '切换成功关闭弹窗 + ticker 提示', backUi);
ok(backUi.affix === ((L.stageAffix(snap0.stage) || {}).key || null), '战斗重置后词缀按主号当前关（' + snap0.stage + ' 关）', { got: backUi.affix, want: (L.stageAffix(snap0.stage) || {}).key });

/* 非当前角色不累计离线收益：把槽 1 lastTime 拨到 3 小时前再切过去 */
const beforeSwitch = await ev(`(function(){ GG.state.profile.slots[1].lastTime = Date.now() - 3*3600*1000; GG.state.profile.slots[1].gold = 0; return GG.state.profile.slots[1].gold; })()`);
await click('#btnRoster'); await sleep(280);
await click('[data-rgo="1"]'); await sleep(420);
const noOff = await js(`(function(){ var s = GG.state.save; return { active: GG.state.profile.active, name: s.name, gold: s.gold, modalHidden: document.getElementById('modal').classList.contains('hidden'), lv: document.getElementById('lvText').textContent }; })()`);
ok(noOff.active === 1 && noOff.name === '新手小号' && noOff.gold < beforeSwitch + 300 && noOff.modalHidden, '切到离开 3 小时的角色：不结算跨角色离线收益', { beforeSwitch, after: noOff });

/* ============================================================
 * 3) 快速起步（Lv.10 法师）＋ 角色位满
 * ============================================================ */
await loadSeed(mkProfile([mainChar()], 0));
await calm();
await click('#btnRoster'); await sleep(280);
await click('[data-rnew="2"]'); await sleep(220);
await ev(`(function(){ document.getElementById('rName').value = '冰法小号'; })()`);
await click('[data-rstart="quick"]'); await sleep(220);
const qf = await js(`(function(){ var cr = document.getElementById('rfClsRow'); return { hidden: cr.classList.contains('hidden'), txt: cr.innerText.replace(/\\s+/g,' '), on: (document.querySelector('[data-rstart].on')||{}).getAttribute ? document.querySelector('[data-rstart].on').getAttribute('data-rstart') : '', slotTxt: document.getElementById('rfSlot').textContent }; })()`);
ok(!qf.hidden && qf.on === 'quick' && qf.txt.indexOf('战士') >= 0 && qf.txt.indexOf('法师') >= 0 && qf.txt.indexOf('射手') >= 0 && qf.txt.indexOf('500') >= 0 && qf.txt.indexOf('技能书 2') >= 0, '快速起步表单：三职业可选 + 显示起步补给', qf);
await click('[data-rcls="mage"]'); await sleep(150);
await ev(`(function(){ window.__pre = { clsOn: Array.from(document.querySelectorAll('[data-rcls].on')).map(function(x){ return x.getAttribute('data-rcls'); }) }; })()`);
const preCls = await ev(`window.__pre.clsOn.join(',')`);
ok(preCls === 'mage', '选择快速起步职业：法师高亮', preCls);
await click('#rCreate'); await sleep(380);
const quick = await js(`(function(){
  var s = GG.state.save, p = GG.state.profile, w = s.equipped.weapon;
  return { active: p.active, name: s.name, level: s.level, cls: s.cls, exp: s.exp, stage: s.stage, gold: s.gold, oilFloor: Math.floor(s.oil), books: s.books,
    weapon: w ? { rar: w.rar, ilvl: w.ilvl, set: w.set, uid: w.uid, aff: w.affixes.length, slot: w.slot } : null, nextUid: s.nextUid,
    skills: s.skills.join('|'), runes: s.runes.join('|'), guideStep: s.guideStep, lvText: document.getElementById('lvText').textContent,
    avSrc: document.getElementById('rosterAv').getAttribute('src') || '', ticker: document.getElementById('ticker').textContent, power: document.getElementById('powerVal').textContent,
    coachHidden: document.getElementById('coach').classList.contains('hidden') };
})()`);
ok(quick.active === 2 && quick.name === '冰法小号' && quick.level === 10 && quick.cls === 'mage' && quick.exp === 0 && quick.stage === 1, '快速起步：槽 2 / Lv.10 法师 / 第 1 关', quick);
ok(quick.gold === 500 && quick.oilFloor >= 29 && quick.oilFloor <= 30 && quick.books === 2, '快速起步补给：金币 500 / 灯油 30 / 技能书 2', { gold: quick.gold, oil: quick.oilFloor, books: quick.books });
ok(quick.weapon && quick.weapon.rar === 2 && quick.weapon.ilvl === 10 && quick.weapon.set === 1 && quick.weapon.uid === 1 && quick.weapon.aff === 1 && quick.weapon.slot === 'weapon' && quick.nextUid === 2, '快速起步：装备 1 件稀有武器（rar2 ilvl10 套装1 + 1 词条 + uid1）', quick.weapon);
ok(quick.skills === 'smash|meteor|' && quick.guideStep === 4 && quick.coachHidden, '快速起步：法师自动装 2 技能（重击+陨石术），已读引导跳过', { skills: quick.skills, guideStep: quick.guideStep });
ok(quick.lvText.indexOf('Lv.10 法师') >= 0 && quick.avSrc.indexOf('avatar_mage') >= 0 && quick.power !== '0' && quick.ticker.indexOf('冰法小号') >= 0, '快速起步 HUD/头像/战力/ticker', quick);

/* 槽 1 仍空；再建一个标准角色 → 满员；再创建报 full */
await click('#btnRoster'); await sleep(280);
await shot('m48-02-roster-2chars.png');
await click('[data-rnew="1"]'); await sleep(200);
await ev(`(function(){ document.getElementById('rName').value = '小弓手'; })()`);
await click('#rCreate'); await sleep(360);
const fullInfo = await js(`(function(){ var p = GG.state.profile; var r = GG.L.rosterCreate(p, { name: '多余', start: 'novice' }, Date.now()); return { filled: p.slots.filter(Boolean).length, active: p.active, rOk: r.ok, reason: r.reason, names: p.slots.map(function(s){ return s ? s.name : null; }) }; })()`);
ok(fullInfo.filled === 3 && fullInfo.names.join('|') === '主号战士|小弓手|冰法小号' && fullInfo.rOk === false && fullInfo.reason === 'full' && fullInfo.active === 1, '3 个角色槽已满：第 4 个创建失败 full', fullInfo);
await click('#btnRoster'); await sleep(280);
const fullModal = await js(`(function(){ var p = GG.state.profile; return { emptyN: document.querySelectorAll('#modalBody .roster-card.empty').length, cards: Array.from(document.querySelectorAll('#modalBody .roster-card')).map(function(c){ return c.innerText.replace(/\\s+/g,' ').slice(0, 50); }), active: p.active }; })()`);
ok(fullModal.cards.length === 3 && fullModal.emptyN === 0, '满员时角色弹窗无空位卡（无「创建」入口）', fullModal);
await shot('m48-03-roster-full.png');

/* ============================================================
 * 4) 删除角色：取消 / 非当前 / 当前自动切最高进度 / 删光重建
 * ============================================================ */
await click('[data-rdel="2"]'); await sleep(300);
const delC = await js(`(function(){ return { title: modalTitle.textContent, txt: modalBody.innerText.replace(/\s+/g,' '), cancel: !!document.getElementById('rdCancel'), ok: !!document.getElementById('rdOk') }; })()`);
ok(delC.title === '删除角色' && delC.txt.indexOf('冰法小号') >= 0 && delC.txt.indexOf('无法恢复') >= 0 && delC.cancel && delC.ok, '删除确认弹窗：角色名 + 不可恢复提示 + 取消/确认', delC);
await click('#rdCancel'); await sleep(280);
let afterCancel = await js(`(function(){ var p = GG.state.profile; return { title: modalTitle.textContent, filled: p.slots.filter(Boolean).length, active: p.active }; })()`);
ok(afterCancel.title === '角色' && afterCancel.filled === 3 && afterCancel.active === 1, '取消删除：角色与状态不变', afterCancel);

/* 删除非当前角色（槽 2 冰法小号；当前是槽 1 小弓手） */
await click('[data-rdel="2"]'); await sleep(280);
await click('#rdOk'); await sleep(350);
let afterDel1 = await js(`(function(){ var p = GG.state.profile; return { title: modalTitle.textContent, filled: p.slots.filter(Boolean).length, slot2: p.slots[2], active: p.active, emptyN: document.querySelectorAll('#modalBody .roster-card.empty').length, toast: document.getElementById('toast').textContent }; })()`);
ok(afterDel1.title === '角色' && afterDel1.filled === 2 && afterDel1.slot2 === null && afterDel1.active === 1 && afterDel1.emptyN === 1, '删除非当前角色：槽 2 清空、当前仍为小弓手、空位出现', afterDel1);
ok(afterDel1.toast.indexOf('已删除角色') >= 0 && afterDel1.toast.indexOf('冰法小号') >= 0, '删除成功 toast 提示角色名', afterDel1.toast);

/* 切到空槽被拒绝 */
const emptyTry = await js(`(function(){ var r = GG.UI.switchCharacter(2); return { ret: r, active: GG.state.profile.active, toast: document.getElementById('toast').textContent }; })()`);
ok(emptyTry.ret === false && emptyTry.active === 1 && emptyTry.toast.indexOf('还没有角色') >= 0, '切换空槽：拒绝并提示「还没有角色」', emptyTry);

/* 删除当前角色（槽 1 小弓手 Lv.1 第1关）→ 自动切到剩余最高进度（槽 0 主号 Lv32 第45关） */
await click('#btnRoster'); await sleep(260);
await click('[data-rdel="1"]'); await sleep(260);
await click('#rdOk'); await sleep(360);
const afterDelActive = await js(`(function(){ var p = GG.state.profile; return { active: p.active, name: p.slots[p.active].name, stage: GG.state.save.stage, lv: document.getElementById('lvText').textContent, filled: p.slots.filter(Boolean).length, modalTitle: modalTitle.textContent, stLabel: document.getElementById('stageLabel').textContent }; })()`);
ok(afterDelActive.active === 0 && afterDelActive.name === '主号战士' && afterDelActive.stage === 45 && afterDelActive.lv.indexOf('Lv.32 圣盾骑士') >= 0 && afterDelActive.filled === 1, '删除当前角色：自动切到剩余最高进度（主号战士）并刷新 HUD', afterDelActive);

/* 删光：只剩槽 0 主号 → 删掉它 → 自动在槽 0 新建 Lv.1 见习，且已读引导跳过 */
await click('[data-rdel="0"]'); await sleep(260);
await click('#rdOk'); await sleep(380);
const afterAll = await js(`(function(){ var p = GG.state.profile, s = GG.state.save; return { active: p.active, filled: p.slots.filter(Boolean).length, name: s.name, level: s.level, cls: s.cls, stage: s.stage, gold: s.gold, guideStep: s.guideStep, coachHidden: document.getElementById('coach').classList.contains('hidden'), lv: document.getElementById('lvText').textContent, title: modalTitle.textContent, filledCards: document.querySelectorAll('#modalBody .roster-card:not(.empty)').length, emptyCards: document.querySelectorAll('#modalBody .roster-card.empty').length, toast: document.getElementById('toast').textContent }; })()`);
ok(afterAll.active === 0 && afterAll.filled === 1 && afterAll.name === '冒险者1' && afterAll.level === 1 && afterAll.cls === 'novice' && afterAll.stage === 1 && afterAll.gold < 200 && afterAll.lv.indexOf('Lv.1 见习者') >= 0, '删光全部角色：自动在槽 0 建 Lv.1 新手「冒险者1」', afterAll);
ok(afterAll.filledCards === 1 && afterAll.emptyCards === 2 && afterAll.title === '角色' && afterAll.coachHidden && afterAll.guideStep === 4, '删光后角色弹窗 1 角色 + 2 空位；新角色跳过已读引导', afterAll);

/* ============================================================
 * 5) 试炼进行中：切换/创建/删除全部被拦截
 * ============================================================ */
await loadSeed(mkProfile([mainChar(), mkChar('备用号', 5, 6, 'novice')], 0));
await calm();
const chStart = await ev(`(function(){ var r = GG.Battle.startChallenge('dps'); return { ok: !!r, inCh: !!GG.Battle.state.challenge }; })()`);
await sleep(250);
await ev(`GG.UI.openRosterModal()`); await sleep(300);
const busyModal = await js(`(function(){
  var note = Array.from(document.querySelectorAll('.roster-note')).map(function(e){ return e.innerText; }).join(' ');
  var btns = Array.from(document.querySelectorAll('#modalBody [data-rgo], #modalBody [data-rdel], #modalBody [data-rnew]'));
  return { title: modalTitle.textContent, note: note, disN: btns.length, allDis: btns.length > 0 && btns.every(function(b){ return b.disabled; }),
    active: GG.state.profile.active, goTxt: Array.from(document.querySelectorAll('#modalBody [data-rgo]')).map(function(b){ return b.textContent; }) };
})()`);
ok(chStart.ok && chStart.inCh && busyModal.title === '角色' && busyModal.note.indexOf('试炼进行中') >= 0, '试炼中打开角色弹窗：显示「试炼进行中」提示', { chStart: chStart, busyModal: busyModal });
ok(busyModal.disN >= 4 && busyModal.allDis, '试炼中角色弹窗：进入/删除/创建全部禁用', busyModal);
const swBusy = await js(`(function(){ var before = GG.state.profile.active; var r = GG.UI.switchCharacter(1); return { ret: r, before: before, after: GG.state.profile.active, toast: document.getElementById('toast').textContent }; })()`);
ok(swBusy.ret === false && swBusy.before === 0 && swBusy.after === 0 && swBusy.toast.indexOf('试炼进行中') >= 0, '试炼中 switchCharacter 被拦截（active 不变 + toast）', swBusy);
await click('#mOk'); await sleep(150);
await click('#btnRoster'); await sleep(220);
const topBusy = await js(`(function(){ return { modalHidden: document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent }; })()`);
ok(topBusy.modalHidden && topBusy.toast.indexOf('试炼进行中') >= 0, '试炼中点顶栏角色按钮：不打开弹窗并提示', topBusy);
await ev(`GG.Battle.abandonChallenge()`); await sleep(330);
await click('#modalBody #mOk'); await sleep(200);

/* ============================================================
 * 6) 刷新持久化：多角色 / active / 各自进度
 * ============================================================ */
const altP = mkChar('冰法二号', 3, 10, 'mage', s => { s.gold = 555; s.books = 2; s.skills = ['smash', 'meteor', '']; s.runes = ['keen', '', '']; s.equipped.weapon = { uid: 1, slot: 'weapon', rar: 2, ilvl: 10, set: 1, affixes: [{ k: 'atk', v: 7 }], lock: 0 }; s.nextUid = 5; });
await loadSeed(mkProfile([mainChar(), altP], 1, { sound: false, music: false }));
await calm();
let p1 = await js(`(function(){ var p = GG.state.profile, s = GG.state.save; return { active: p.active, name: s.name, stage: s.stage, gold: s.gold, cls: s.cls, mainStage: p.slots[0].stage, mainName: p.slots[0].name, mainWeapon: p.slots[0].equipped.weapon && p.slots[0].equipped.weapon.uid }; })()`);
ok(p1.active === 1 && p1.name === '冰法二号' && p1.stage === 3 && p1.gold >= 555 && p1.gold <= 800 && p1.cls === 'mage' && p1.mainStage === 45 && p1.mainName === '主号战士' && p1.mainWeapon === 3, '档案含 2 角色、active=1（冰法二号第 3 关），槽 0 主号独立保留', p1);
await sleep(2300); await reload(); await calm();
let p2 = await js(`(function(){ var raw = JSON.parse(localStorage.getItem('${KEY}')); var p = GG.state.profile, s = GG.state.save; return { pv: p.v, active: p.active, name: s.name, stage: s.stage, gold: s.gold, rawV: raw.v, rawLen: raw.slots.length, rawActive: raw.active, raw0: raw.slots[0] && raw.slots[0].stage, raw1: raw.slots[1] && raw.slots[1].cls, raw2: raw.slots[2], lv: document.getElementById('lvText').textContent, guideDone: p.guideDone }; })()`);
ok(p2.pv === 7 && p2.active === 1 && p2.name === '冰法二号' && p2.stage === 3 && p2.gold >= 555 && p2.gold <= 900 && p2.lv.indexOf('Lv.10 法师') >= 0, '刷新后：active 角色（冰法二号）与进度保留', p2);
ok(p2.rawV === 7 && p2.rawLen === 3 && p2.rawActive === 1 && p2.raw0 === 45 && p2.raw1 === 'mage' && p2.raw2 === null, '落盘 JSON：v7 / 3 槽 / active=1 / 槽0=45关 / 槽1=法师 / 槽2=空', p2);

/* ============================================================
 * 7) 导出 GUGU7 / 导入确认 / 旧 GUGU6 只覆盖当前槽 / 重置
 * ============================================================ */
const seedExp = mkProfile([mainChar(), altP], 1, { sound: false, music: true });
await loadSeed(seedExp);
await calm();
await click('#btnSettings'); await sleep(320);
const setUi = await js(`(function(){ var v = document.getElementById('expArea').value; var note = (document.querySelector('.set-note') || {}).textContent || ''; var ph = document.getElementById('impArea').placeholder; return { code: v, prefix: v.slice(0, 6), len: v.length, note: note, ph: ph }; })()`);
ok(setUi.prefix === 'GUGU7.' && setUi.len > 100 && setUi.note.indexOf('v2.1.0') >= 0, '设置页：导出 GUGU7. 账号存档码 + 版本 v2.1.0', { prefix: setUi.prefix, len: setUi.len, note: setUi.note });
ok(setUi.ph.indexOf('GUGU7.') >= 0 && setUi.ph.indexOf('GUGU6.') >= 0 && setUi.ph.indexOf('GUGU2.') >= 0, '导入提示：GUGU7 整号 + 兼容旧码 GUGU2–6', setUi.ph);
await shot('m48-04-settings.png');
const code7 = setUi.code;
/* 改乱当前状态，再导入并先取消 */
await ev(`(function(){ var p = GG.state.profile; p.slots[1].gold = 1; p.slots[1].name = '被改过'; p.slots[0] = null; p.settings.music = false; p.active = 0; GG.UI.renderAll(); GG.UI.state.save = p.slots[0] || p.slots[1]; })()`);
await ev(`(function(){ document.getElementById('impArea').value = ${JSON.stringify(code7)}; document.getElementById('btnImport').click(); })()`);
await sleep(320);
const confImp = await js(`(function(){ return { title: modalTitle.textContent, txt: modalBody.innerText.replace(/\\s+/g,' '), ok: !!document.getElementById('imOk'), cancel: !!document.getElementById('imCancel') }; })()`);
ok(confImp.title === '导入账号存档' && confImp.ok && confImp.cancel && confImp.txt.indexOf('全部角色') >= 0, 'GUGU7 导入：弹出确认提示（全部角色/设置）', confImp);
await click('#imCancel'); await sleep(250);
const afterImpCancel = await js(`(function(){ var p = GG.state.profile; return { modalHidden: document.getElementById('modal').classList.contains('hidden'), slot1Name: p.slots[1] && p.slots[1].name, music: p.settings.music, slot0: p.slots[0] }; })()`);
ok(afterImpCancel.modalHidden && afterImpCancel.slot1Name === '被改过' && afterImpCancel.music === false && afterImpCancel.slot0 === null, '取消整号导入：当前状态不变', afterImpCancel);

await click('#btnSettings'); await sleep(280);
await ev(`(function(){ document.getElementById('impArea').value = ${JSON.stringify(code7)}; document.getElementById('btnImport').click(); })()`);
await sleep(300);
await click('#imOk'); await sleep(450);
const afterImpOk = await js(`(function(){ var p = GG.state.profile; return { pv: p.v, active: p.active, slot0Name: p.slots[0] && p.slots[0].name, slot0Gold: p.slots[0] && p.slots[0].gold, slot0Weapon: p.slots[0] && p.slots[0].equipped.weapon && p.slots[0].equipped.weapon.uid, slot1Name: p.slots[1] && p.slots[1].name, slot1Gold: p.slots[1] && p.slots[1].gold, slot2: p.slots[2], music: p.settings.music, sound: p.settings.sound, modalHidden: document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent, saveName: GG.state.save.name, lv: document.getElementById('lvText').textContent, av: document.getElementById('rosterAv').getAttribute('src') || '' }; })()`);
ok(afterImpOk.pv === 7 && afterImpOk.active === 1 && afterImpOk.slot0Name === '主号战士' && afterImpOk.slot0Gold === 12345 && afterImpOk.slot0Weapon === 3 && afterImpOk.slot1Name === '冰法二号' && afterImpOk.slot1Gold >= 555 && afterImpOk.slot1Gold <= 900 && afterImpOk.slot2 === null, '确认整号导入：全部角色与进度/active 还原', afterImpOk);
ok(afterImpOk.music === true && afterImpOk.sound === false && afterImpOk.modalHidden && afterImpOk.toast.indexOf('导入成功') >= 0 && afterImpOk.saveName === '冰法二号' && afterImpOk.lv.indexOf('Lv.10 法师') >= 0 && afterImpOk.av.indexOf('avatar_mage') >= 0, '整号导入还原设置 + 关闭弹窗 + HUD 同步 active 角色', afterImpOk);

/* 旧 GUGU6 单角色码：只覆盖当前槽位（槽 1），槽 0 保留 */
const oldChar = L.newSave(Date.now());
oldChar.name = '旧版弓手'; oldChar.guideStep = 4; oldChar.sound = false; oldChar.music = true;
oldChar.stage = 33; oldChar.cleared = 32; oldChar.level = 20; oldChar.cls = 'archer'; oldChar.gold = 777; oldChar.books = 3; oldChar.lampLv = 5;
oldChar.equipped.weapon = { uid: 9, slot: 'weapon', rar: 4, ilvl: 30, set: 2, affixes: [], lock: 0 }; oldChar.nextUid = 12;
const code6Legacy = encodeChar(oldChar, 'GUGU6');
await click('#btnSettings'); await sleep(300);
await ev(`(function(){ document.getElementById('impArea').value = ${JSON.stringify(code6Legacy)}; document.getElementById('btnImport').click(); })()`);
await sleep(450);
const afterLeg = await js(`(function(){ var p = GG.state.profile, s = GG.state.save; return { active: p.active, pv: p.v, name: s.name, stage: s.stage, level: s.level, cls: s.cls, gold: s.gold, books: s.books, lampLv: s.lampLv, weaponUid: s.equipped.weapon && s.equipped.weapon.uid, lv: document.getElementById('lvText').textContent, av: document.getElementById('rosterAv').getAttribute('src') || '', slot0Name: p.slots[0].name, slot0Stage: p.slots[0].stage, slot1Name: p.slots[1].name, slot2: p.slots[2], modalHidden: document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent, chars: p.slots.filter(Boolean).length }; })()`);
ok(afterLeg.pv === 7 && afterLeg.active === 1 && afterLeg.name === '旧版弓手' && afterLeg.stage === 33 && afterLeg.level === 20 && afterLeg.cls === 'archer' && afterLeg.gold === 777 && afterLeg.books === 3 && afterLeg.lampLv === 5 && afterLeg.weaponUid === 9, 'GUGU6 旧码导入：覆盖当前槽 1（旧版弓手 Lv20 第33关）', afterLeg);
ok(afterLeg.chars === 2 && afterLeg.slot0Name === '主号战士' && afterLeg.slot0Stage === 45 && afterLeg.slot1Name === '旧版弓手' && afterLeg.slot2 === null && afterLeg.active === 1, 'GUGU6 旧码导入：槽 0 主号完整保留、空槽仍空、active 不变', afterLeg);
ok(afterLeg.lv.indexOf('Lv.20 射手') >= 0 && afterLeg.av.indexOf('avatar_archer') >= 0 && afterLeg.modalHidden && afterLeg.toast.indexOf('导入成功') >= 0 && afterLeg.toast.indexOf('旧版') >= 0, '旧码导入后 HUD/头像同步 + toast 说明导入到当前角色', afterLeg);

/* 重置账号：清空全部角色与设置 → 新档案（1 新手 + 2 空位） */
await click('#btnSettings'); await sleep(280);
await click('#btnWipe'); await sleep(300);
const wipeC = await js(`(function(){ return { title: modalTitle.textContent, txt: modalBody.innerText.replace(/\\s+/g,' '), ok: !!document.getElementById('mOk') }; })()`);
ok(wipeC.title === '重置存档' && wipeC.txt.indexOf('全部角色') >= 0 && wipeC.ok, '重置确认：说明清空全部角色', wipeC);
await click('#modalBody #mOk'); await sleep(400);
const afterWipe = await js(`(function(){ var p = GG.state.profile, raw = JSON.parse(localStorage.getItem('${KEY}')); return { pv: p.v, active: p.active, chars: p.slots.filter(Boolean).length, name: GG.state.save.name, level: GG.state.save.level, stage: GG.state.save.stage, settings: p.settings, rawV: raw.v, rawActive: raw.active, rawChars: raw.slots.filter(Boolean).length, modalHidden: document.getElementById('modal').classList.contains('hidden'), toast: document.getElementById('toast').textContent, lv: document.getElementById('lvText').textContent, av: document.getElementById('rosterAv').getAttribute('src') || '' }; })()`);
ok(afterWipe.pv === 7 && afterWipe.active === 0 && afterWipe.chars === 1 && afterWipe.name === '冒险者1' && afterWipe.level === 1 && afterWipe.stage === 1 && afterWipe.rawV === 7 && afterWipe.rawChars === 1, '重置账号：整号变回 v7 新档案（槽 0 冒险者1 / 2 空位）', afterWipe);
ok(afterWipe.settings.sound === true && afterWipe.settings.music === true && afterWipe.modalHidden && afterWipe.toast.indexOf('存档已重置') >= 0 && afterWipe.lv.indexOf('Lv.1 见习者') >= 0 && afterWipe.av.indexOf('avatar_novice') >= 0, '重置后设置恢复默认、弹窗关闭、HUD 回到新手', afterWipe);

/* ============================================================
 * 8) 三档视口：顶栏无重叠/溢出；角色弹窗（含创建表单）无溢出
 * ============================================================ */
await loadSeed(mkProfile([mainChar(), altP], 1));
await calm();
for (const [w, h] of [[320, 568], [390, 844], [480, 854]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await sleep(420);
  const lo = await js(`(function(){
    var r = function(sel){ var e = document.querySelector(sel); if (!e) return null; var b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; };
    var items = { roster: r('#btnRoster'), power: r('.pill-power'), gold: r('.pill-gold'), settings: r('#btnSettings') };
    var keys = Object.keys(items), pairs = [];
    var hit = function(a, b){ return !!(a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5); };
    for (var i = 0; i < keys.length; i++) for (var j = i + 1; j < keys.length; j++) if (hit(items[keys[i]], items[keys[j]])) pairs.push(keys[i] + '×' + keys[j]);
    var out = { iw: innerWidth, sw: document.documentElement.scrollWidth, pairs: pairs, items: items };
    Object.keys(items).forEach(function(k){ if (items[k] && (items[k].l < -0.5 || items[k].r > innerWidth + 0.5 || items[k].w < 16)) pairs.push(k + ' out'); });
    return out;
  })()`);
  ok(lo.sw <= lo.iw + 1 && lo.pairs.length === 0, '视口 ' + w + '×' + h + ' 顶栏：角色/战力/金币/设置不重叠且无横向溢出', lo);
  await click('#btnRoster'); await sleep(300);
  const mo = await js(`(function(){
    var body = document.getElementById('modalBody'), card = document.getElementById('modal').querySelector('.modal-card') || document.getElementById('modal');
    var br = body.getBoundingClientRect(), bad = [];
    Array.from(document.querySelectorAll('#modalBody .roster-card')).forEach(function(c){ var r = c.getBoundingClientRect(); if (r.left < br.left - 1 || r.right > br.right + 1) bad.push('card'); });
    var top = document.getElementById('modal').querySelector('.modal-card');
    var tr = top ? top.getBoundingClientRect() : br;
    return { iw: innerWidth, sw: document.documentElement.scrollWidth, bodySW: body.scrollWidth, bodyCW: body.clientWidth, bad: bad, modalRight: Math.round(tr.right), modalLeft: Math.round(tr.left), title: modalTitle.textContent };
  })()`);
  ok(mo.sw <= mo.iw + 1 && mo.bad.length === 0 && mo.modalLeft >= -1 && mo.modalRight <= mo.iw + 1, '视口 ' + w + '×' + h + ' 角色弹窗：不溢出、卡片在面板内', mo);
  if (w === 320) await shot('m48-05-roster-320.png');
  if (w === 390) await shot('m48-06-roster-390.png');
  if (w === 480) await shot('m48-07-roster-480.png');
  /* 打开创建表单再测一次溢出 */
  await click('[data-rnew="2"]'); await sleep(220);
  const fo = await js(`(function(){ var body = document.getElementById('modalBody'); var inp = document.getElementById('rName'); var r = inp.getBoundingClientRect(); var f = document.getElementById('rosterForm').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: innerWidth, inpR: Math.round(r.right), inpL: Math.round(r.left), formR: Math.round(f.right), formL: Math.round(f.left) }; })()`);
  ok(fo.sw <= fo.iw + 1 && fo.inpL >= 0 && fo.inpR <= fo.iw + 1 && fo.formR <= fo.iw + 1, '视口 ' + w + '×' + h + ' 创建表单：输入框/表单不溢出', fo);
  await click('#mOk'); await sleep(180);
}

/* ============================================================
 * 9) ?art=0：顶栏与角色弹窗头像回退文字
 * ============================================================ */
await send('Page.navigate', { url: URL + '?art=0' }); await sleep(1050);
const fb = await js(`(function(){ var av = document.getElementById('rosterAv'), f = document.getElementById('rosterFb'); var out = { avHidden: av.classList.contains('hidden'), fHidden: f.classList.contains('hidden'), fbTxt: f.textContent, title: document.getElementById('btnRoster').title, ready: GG.Art.ready, enabled: GG.Art.enabled }; GG.UI.openRosterModal(); return out; })()`);
await sleep(320);
const fbModal = await js(`(function(){ var avs = Array.from(document.querySelectorAll('#modalBody .roster-avatar')); return { n: avs.length, imgs: avs.filter(function(a){ return !!a.querySelector('img'); }).length, txts: avs.map(function(a){ return a.textContent.trim(); }) }; })()`);
ok(fb.avHidden && !fb.fHidden && fb.fbTxt === '法' && fb.title.indexOf('冰法二号') >= 0, '?art=0：顶栏角色头像回退为职业首字「法」', fb);
ok(fbModal.n === 2 && fbModal.imgs === 0 && fbModal.txts.join('|') === '圣|法', '?art=0：角色弹窗头像回退为首字（无 img）', fbModal);
await click('#mOk'); await sleep(150);

ok(errors.length === 0, '全程无 JS 报错', errors.slice(0, 5));
console.log(`\nv2.0 多角色端到端测试：${pass} 通过，${fail} 失败`);
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
ws.close(); chrome.kill(); process.exit(fail ? 1 : 0);
