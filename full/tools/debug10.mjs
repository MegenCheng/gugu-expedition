// 复现“打完关卡后卡住”诊断：注入指定关卡存档，观察阶段切换
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
const DIR = 'D:/工作/小游戏/full';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9346;
const KEY = 'gugu_expedition_save_v2';

const stage = Number(process.argv[2] || 10);
const startKills = Number(process.argv[3] || 0);
const SECS = Number(process.argv[4] || 14);
const s = L.newSave(Date.now());
s.stage = stage; s.kills = startKills; s.cleared = Math.max(0, stage - 1);
s.level = 18; s.cls = 'berserker'; s.guideStep = 9; s.sound = false; s.lampLv = 10;
s.bestStage = stage;
D.SLOTS.forEach(function (slot) {
  s.equipped[slot.key] = { slot: slot.key, rar: 4, ilvl: 10, set: 1, affixes: [{ k: 'atk', v: 30 }, { k: 'crit', v: 5 }, { k: 'lifesteal', v: 2 }] };
  s.slotEnh[slot.key] = 6;
});
const seed = JSON.stringify(s);

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(DIR, 'tools', 'profile-dbg'), 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });
async function getTarget() { for (let i = 0; i < 60; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = list.find(t => t.type === 'page'); if (p) return p; } catch {} await sleep(200); } throw new Error('no target'); }
const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval err'); return r.result.value; }

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const inject = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('${KEY}', ${JSON.stringify(seed)})}catch(e){}` });
await send('Page.navigate', { url: 'file:///' + DIR + '/index.html' });
await sleep(700);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inject.identifier });

console.log(`注入：第 ${stage} 关，起始击杀 ${startKills}/6`);
const poll = `JSON.stringify((function(){ var S = GG.state.save, B = GG.Battle.state; var alive = B.enemies.filter(function(e){return !e.dead;}); return { stage: S.stage, kills: S.kills, phase: B.phase, phaseT: Math.round(B.phaseT*10)/10, spawnIdx: B.spawnIdx, enemies: B.enemies.map(function(e){ return (e.isBoss?'B':e.idx)+':'+Math.round(e.hp)+'/'+Math.round(e.maxHp)+'@'+Math.round(e.x)+':'+e.state+(e.dead?'x':''); }), deadN: alive.length, heroDead: B.hero.dead, heroHp: Math.round(B.hero.hp), modal: !document.getElementById('modal').classList.contains('hidden'), banner: B.banner ? B.banner.text : '' }; })())`;
const dieMode = process.argv[5] === 'die';
for (let t = 0; t <= SECS; t += 1) {
  await sleep(1000);
  if (dieMode && !globalThis.dieDone) {
    const r = await ev(`(function(){ var b=GG.Battle.state; var e=b.enemies.filter(function(x){return !x.dead;})[0]; if(!e) return 'no enemy'; e.x = b.hero.x + 50; e.state='windup'; e.timer=0.02; b.hero.hp = 1; return 'ok'; })()`);
    if (r === 'ok') { globalThis.dieDone = true; console.log('  >> 已让一只敌人贴脸起手并压低英雄血量，触发阵亡'); }
  }
  console.log(String(t + 1).padStart(2) + 's', await ev(poll));
}
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
ws.close(); chrome.kill(); process.exit(0);
