// 用 Chrome DevTools Protocol 对 MVP 做自动化检查：报错、布局溢出、交互与存档
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';

const DIR = 'D:/工作/小游戏/mvp';
const OUT = path.join(DIR, 'tools');
const URL = 'file:///' + DIR + '/index.html';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
mkdirSync(OUT, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(OUT, 'profile'), 'about:blank'
], { stdio: 'ignore' });
process.on('exit', () => { try { chrome.kill(); } catch {} });

async function getTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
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

let seq = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push('EXCEPTION: ' + JSON.stringify(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  } else if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
    errors.push('CONSOLE.' + msg.params.type + ': ' + msg.params.args.map(a => a.value ?? a.description).join(' '));
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    errors.push('LOG: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
  }
};
function send(method, params = {}) {
  return new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
}
async function load(waitMs = 1400) {
  await send('Page.navigate', { url: URL });
  await sleep(waitMs);
}
const overflowSnippet = `(() => {
  const iw = innerWidth; const bad = [];
  document.querySelectorAll('#app *').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) bad.push((el.id || el.className || el.tagName) + ' left=' + Math.round(r.left) + ' right=' + Math.round(r.right));
  });
  const q = s => Math.round(document.querySelector(s).getBoundingClientRect().width);
  return { iw, docSW: document.documentElement.scrollWidth, appW: q('#app'), panelW: q('.panel'), overflow: [...new Set(bad)].slice(0, 10) };
})()`;

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });

// 1) 干净状态加载
await load(600);
const clearScript = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.removeItem('gugu_expedition_save_v1')}catch(e){}` });
await load(1600);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clearScript.identifier });
console.log('[1] layout 390x844:', JSON.stringify(await evaluate(overflowSnippet)));
console.log('[1] state:', await evaluate(`JSON.stringify({stage: stageLabel.textContent, power: powerVal.textContent, gold: goldVal.textContent, btnUpDisabled: btnUpLamp.disabled, ticker: ticker.textContent})`));
await shot('audit-1-load.png');

// 2) 点灯 6 次
for (let i = 0; i < 6; i++) { await evaluate(`document.getElementById('btnLamp').click()`); await sleep(120); }
console.log('[2] after 6 lamps:', await evaluate(`JSON.stringify({power: powerVal.textContent, gold: goldVal.textContent, save: JSON.parse(localStorage.getItem('gugu_expedition_save_v1')), ticker: ticker.textContent})`));
await shot('audit-2-lamps.png');

// 3) 等战斗推进
await sleep(4500);
console.log('[3] battle:', await evaluate(`JSON.stringify({stage: stageLabel.textContent, count: stageCount.textContent, gold: goldVal.textContent, fill: stageFill.style.width})`));
await shot('audit-3-battle.png');

// 4) 连开10次 + 强化 + 升神灯（如果钱够）
await evaluate(`document.getElementById('btnTen').click()`);
await sleep(200);
console.log('[4] after ten:', await evaluate(`JSON.stringify({power: powerVal.textContent, gold: goldVal.textContent, ticker: ticker.textContent, detail: detailText.textContent})`));
await evaluate(`document.getElementById('btnEnhance').click(); document.getElementById('btnUpLamp').click();`);
await sleep(200);
console.log('[4] after enhance/up:', await evaluate(`JSON.stringify({power: powerVal.textContent, gold: goldVal.textContent, lamp: lampLv.textContent, ticker: ticker.textContent})`));
await shot('audit-4-ten.png');

// 5) 存档 + 离线收益
await sleep(2400); // 等自动存档
const seed = await evaluate(`(() => { const s = JSON.parse(localStorage.getItem('gugu_expedition_save_v1')); s.lastTime = Date.now() - 2*3600*1000; s.stage = 5; s.kills = 0; s.gold = 500; return JSON.stringify(s); })()`);
const injected = await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('gugu_expedition_save_v1', ${JSON.stringify(seed)})}catch(e){}` });
await load(1300);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: injected.identifier });
console.log('[5] offline modal:', await evaluate(`JSON.stringify({modalHidden: document.getElementById('modal').classList.contains('hidden'), title: modalTitle.textContent, text: modalText.innerText, gold: goldVal.textContent, stage: stageLabel.textContent})`));
await shot('audit-5-offline.png');
await evaluate(`document.querySelector('#modalActions .btn').click()`);
await sleep(3800);
await shot('audit-6-boss.png');
console.log('[6] boss stage:', await evaluate(`JSON.stringify({stage: stageLabel.textContent, count: stageCount.textContent, gold: goldVal.textContent})`));

// 7) 320 宽小屏 & 桌面宽屏布局
await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
await sleep(500);
console.log('[7] layout 320x568:', JSON.stringify(await evaluate(overflowSnippet)));
await shot('audit-7-small.png');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });
await sleep(500);
console.log('[8] layout 1280x860:', JSON.stringify(await evaluate(overflowSnippet)));
await shot('audit-8-desktop.png');

console.log('ERRORS:', errors.length ? errors : 'none');
ws.close();
chrome.kill();
process.exit(0);
