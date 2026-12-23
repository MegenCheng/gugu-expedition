// 用虚拟时间快速推进，检查数值曲线与长时间运行是否卡死
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';

const DIR = 'D:/工作/小游戏/mvp';
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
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
let seq = 0; const pending = new Map(); const errors = []; let budgetResolve = null;
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === 'Emulation.virtualTimeBudgetExpired' && budgetResolve) { budgetResolve(); budgetResolve = null; }
};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description)); return r.result.value; };
const advance = async (ms) => { const p = new Promise(r => { budgetResolve = r; }); await send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: ms }); await p; };

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.removeItem('gugu_expedition_save_v1')}catch(e){}` });
await send('Page.navigate', { url: URL });
await sleep(900);
await evaluate(`document.getElementById('btnSound').click()`); // 静音，避免无手势环境下创建音频

const rows = [];
for (let it = 1; it <= 14; it++) {
  // 玩家操作：连开神灯、强化各部位、升级神灯
  await evaluate(`(function(){
    for (var i = 0; i < 4; i++) document.getElementById('btnTen').click();
    ['weapon','helmet','armor','boots'].forEach(function(k){
      var el = document.querySelectorAll('#slots .slot')[ ['weapon','helmet','armor','boots'].indexOf(k) ];
      el.click();
      var b = document.getElementById('btnEnhance');
      for (var j = 0; j < 6 && !b.disabled; j++) b.click();
    });
    var up = document.getElementById('btnUpLamp'); var n = 0;
    while (!up.disabled && n++ < 20) up.click();
  })()`);
  await sleep(8000);
  const st = await evaluate(`(function(){ var s = JSON.parse(localStorage.getItem('gugu_expedition_save_v1')); return JSON.stringify({stage:s.stage, best:s.bestStage, gold:s.gold, lamp:s.lampLv, power:document.getElementById('powerVal').textContent, phase: document.getElementById('stageLabel').textContent, cnt: document.getElementById('stageCount').textContent}); })()`);
  rows.push({ t: it * 8, ...JSON.parse(st) });
}
console.log('t(s) | bestStage | 当前关 | power | gold | lampLv');
for (const r of rows) console.log(String(r.t).padStart(4), '|', String(r.best).padStart(3), '|', r.phase, r.cnt, '|', r.power, '|', r.gold, '|', r.lamp);
console.log('ERRORS:', errors.length ? errors.slice(0, 5) : 'none');
chrome.kill(); process.exit(0);
