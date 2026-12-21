import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 9361;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rcb27-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1280,720', '--no-first-run', '--no-default-browser-check', 'about:blank'
], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json`);
      const page = (await r.json()).find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) {}
    await sleep(250);
  }
  throw new Error('no ws');
}
const ws = new WebSocket(await getWs());
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method === 'Runtime.consoleAPICalled') {
    const t = msg.params.type;
    if (t === 'error' || t === 'warning' || (msg.params.args.map(a => a.value ?? a.description).join(' ').includes('CW')))
      console.log('CONSOLE', t, msg.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
  }
  else if (msg.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', msg.params.exceptionDetails.text, (msg.params.exceptionDetails.exception?.description || '').slice(0, 400));
});
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8081/' });
await sleep(9000);
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.result;
async function click(x, y, wait = 700) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(wait);
}
await click(640, 350, 4000);
await click(1104, 240, 2500);
await click(172, 662, 2000);
for (let i = 0; i < 5; i++) await click(716, 495, 500);
await click(68, 662, 6000);
await click(640, 350, 5000);
await click(1104, 240, 3500);
await click(1215, 662, 3000);
await click(640, 400, 1200);
console.log('BEFORE', (await evalJs(`(() => { try { return JSON.stringify({active: RBCScorebug.active, forced: RBCScorebug.forced, cwLoaded: RBCScorebug.inspect().cwLoaded, cwAssets: RBCScorebug.inspect().cwAssets}); } catch(e) { return 'ERR ' + e.message; } })()`)).value);
console.log('FORCE', (await evalJs(`RBCScorebug.force('cw')`)).value);
await sleep(3000);
console.log('AFTER', (await evalJs(`(() => { try { var i = RBCScorebug.inspect(); return JSON.stringify({active: RBCScorebug.active, forced: RBCScorebug.forced, cwLoaded: i.cwLoaded, cwAssets: i.cwAssets, selected: i.selectedRenderer}); } catch(e) { return 'ERR ' + e.message; } })()`)).value);
const stats = await evalJs(`(() => {
  const c = document.querySelector('canvas#rbc-scorebug');
  if (!c) return 'NO CANVAS';
  const r = c.getBoundingClientRect();
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let pink = 0, green = 0, opaque = 0;
  for (let i = 0; i < d.length; i += 4) {
    const R = d[i], G = d[i+1], B = d[i+2], A = d[i+3];
    if (!A) continue;
    opaque++;
    if (R > 100 && B > 100 && G < R * 0.78 && G < B * 0.78) pink++;
    if (G > 100 && G > R * 1.28 && G > B * 1.28) green++;
  }
  return JSON.stringify({w:c.width,h:c.height,rect:[r.left,r.top,r.width,r.height],opaque,pink,green});
})()`);
console.log('STATS', stats.value);
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('_cw_probe.png', Buffer.from(shot.result.data, 'base64'));
ws.close(); chrome.kill();
setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(0); }, 500);
