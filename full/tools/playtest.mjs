// 实时试玩（无头 Chrome）：模拟玩家每隔几秒点灯/强化/升神灯/转职，记录关卡推进
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const DIR = 'D:/工作/小游戏/full';
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9342;
const KEY = 'gugu_expedition_save_v2';
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(DIR, 'tools', 'profile2'), 'about:blank'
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
  throw new Error('devtools not ready');
}
const target = await getTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval error'); return r.result.value; }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(DIR, 'tools', name), Buffer.from(r.data, 'base64')); }

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.removeItem('${KEY}')}catch(e){}` });
await send('Page.navigate', { url: URL });
await sleep(900);

// 关掉音效（无手势环境）并跳过引导
await ev(`(function(){ var s = GG.state.save; s.sound = false; GG.Audio.setEnabled(false); s.guideStep = 9; GG.UI.renderAll(); })()`);

const rows = [];
const ROUNDS = 18, STEP = 6; // 108 秒
for (let r = 1; r <= ROUNDS; r++) {
  await ev(`(function(){
    var s = GG.state.save;
    var ten = document.getElementById('btnTen');
    for (var i = 0; i < 6 && !ten.disabled; i++) ten.click();
    var lamp = document.getElementById('btnLamp');
    for (var j = 0; j < 10 && !lamp.disabled; j++) lamp.click();
    if (!document.getElementById('btnEvolve').classList.contains('hidden')) {
      document.getElementById('btnEvolve').click();
      var c = document.querySelector('#modalBody .opt-card'); if (c) c.click();
    }
    var slots = document.querySelectorAll('#slots .slot');
    for (var k = 0; k < slots.length; k++) {
      slots[k].click();
      var b = document.getElementById('btnEnhance');
      for (var m = 0; m < 8 && !b.disabled; m++) b.click();
    }
    var up = document.getElementById('btnUpLamp'); var n = 0;
    while (!up.disabled && n++ < 30) up.click();
    var mo = document.getElementById('modal');
    if (!mo.classList.contains('hidden')) { var ok = document.querySelector('#modalBody .btn-primary, #modalBody #mOk'); if (ok) ok.click(); }
  })()`);
  await sleep(STEP * 1000);
  const st = JSON.parse(await ev(`JSON.stringify((function(){ var s = (function(){ var __p = JSON.parse(localStorage.getItem('${KEY}')); return __p.slots ? __p.slots[__p.active] : __p; })(); return { stage: s.stage, lvl: s.level, cls: s.cls, power: document.getElementById('powerVal').textContent, gold: document.getElementById('goldVal').textContent, lamp: s.lampLv, oil: Math.floor(s.oil), cleared: s.cleared, comps: s.companions.unlocked.length }; })())`));
  rows.push({ t: r * STEP, ...st });
  if (r === 6) await shot('playtest-a.png');
  if (r === 12) await shot('playtest-b.png');
}
console.log('t(s) | 关卡 | 已通关 | 等级 | 职业 | 战力 | 金币 | 神灯 | 灯油 | 同伴');
for (const r of rows) console.log(String(r.t).padStart(4), '|', String(r.stage).padStart(3), '|', String(r.cleared).padStart(3), '|', String(r.lvl).padStart(2), '|', r.cls.padEnd(9), '|', String(r.power).padStart(6), '|', String(r.gold).padStart(6), '|', String(r.lamp).padStart(3), '|', String(r.oil).padStart(3), '|', r.comps);
await shot('playtest-final.png');
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
chrome.kill(); process.exit(0);
