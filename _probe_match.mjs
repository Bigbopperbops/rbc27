import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLICKS = Number(process.env.CLICKS || 5);
const PORT = 9351 + (CLICKS % 10);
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
const clock = async () => (await evalJs(`(() => { try { var c = RBC27.controller(), m = RBC27.master(); return JSON.stringify(c ? {q: c.gmlquarter, m: c.gmlminutes, s: c.gmlseconds, len: m && m.gmlop_matchlength, opt: ds_map_find_value(m.gmlmap_options,'exh_op_matchlength'), state: c.gmlstate, k: RBC27ExhClock.multiplier(), mins: RBC27ExhClock.minutes()} : {no: true}); } catch(e) { return 'ERR ' + e.message; } })()`)).value;
const label = async () => (await evalJs(`(() => { try { var m = RBC27.master(); var b = yyInst(m, m, 100809); return b ? b.gmltext : null; } catch(e) { return 'ERR ' + e.message; } })()`)).value;

await click(640, 350, 4000);
await click(1104, 240, 2500);
await click(172, 662, 2000);
for (let i = 0; i < CLICKS; i++) await click(716, 495, 500);
console.log('OPTION', await label());
await click(68, 662, 6000);
await click(640, 350, 5000);
await click(1104, 240, 3500);
await click(1215, 662, 3000);
console.log('PRE', await clock());
await click(640, 400, 600);
for (let i = 0; i < 5; i++) { console.log('T' + i, await clock()); await sleep(450); }
ws.close(); chrome.kill();
setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(0); }, 500);
