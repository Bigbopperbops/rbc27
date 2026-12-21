import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 9350;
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
    if (t === 'error' || t === 'warning') console.log('CONSOLE', t, msg.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 300));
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
async function shot(name) {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(name, Buffer.from(s.result.data, 'base64'));
}
const label = async () => (await evalJs(`(() => { try { var m = RBC27.master(); var b = yyInst(m, m, 100809); var v = ds_map_find_value(m.gmlmap_options, 'exh_op_matchlength'); return JSON.stringify({map: v, text: b ? b.gmltext : null}); } catch(e) { return 'ERR ' + e.message; } })()`)).value;

await click(640, 350, 4000);     // TAP TO START -> home
await click(1104, 240, 2500);    // PLAY EXHIBITION -> rm_exhibition
await click(172, 662, 2000);     // options
console.log('START', await label());
for (let i = 1; i <= 7; i++) {
  await click(716, 495, 600);
  const l = await label();
  console.log('CLICK' + i, l);


}
// leave 15 MINS selected: click until map === 4
for (let i = 0; i < 8; i++) {
  const l = await label();
  if (l.includes('"map":4')) break;
  await click(716, 495, 500);
}
console.log('FINAL', await label());
ws.close(); chrome.kill();
setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(0); }, 500);
