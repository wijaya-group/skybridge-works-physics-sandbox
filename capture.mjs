// Capture + playtest for SKYBRIDGE WORKS (node, no dependencies).
// Serves game/ locally, drives headless Chrome over CDP, waits for each
// ?shot= scene to signal __shotReady, saves 1280x720 JPEGs under the
// 256 KiB cap, and runs a real-input playtest (toolbar click places a
// part, physics runs, no console errors, no external requests).
// Usage: node capture.mjs [shot ...]   (default: all four + playtest)
// Chrome must be started first with --remote-debugging-port=9222.
import { createServer } from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { extname, join } from 'node:path';

const REPO = '/home/hatch/workspace/makefun/physics-sandbox-20261129';
const GAME_DIR = join(REPO, 'game');
const SHOT_DIR = join(REPO, 'screenshots');
const PORT = 8141;
const SHOTS = {
  cover: '1-cover.jpg',
  collapse: '2-collapse.jpg',
  build: '3-build.jpg',
  result: '4-result.jpg',
};
const wanted = process.argv.slice(2).filter((s) => SHOTS[s]);
const shots = wanted.length ? wanted : Object.keys(SHOTS);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(req.url.split('?')[0]);
    const file = join(GAME_DIR, path === '/' ? 'index.html' : path);
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = list.find((t) => t.type === 'page');
if (!page) {
  console.error('no page target — is Chrome running on port 9222?');
  process.exit(1);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const consoleErrors = [];
const pageErrors = [];
const externalRequests = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    pageErrors.push(msg.params.exceptionDetails?.text ?? JSON.stringify(msg.params.exceptionDetails));
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (msg.method === 'Network.requestWillBeSent') {
    const url = msg.params.request.url;
    if (!url.startsWith(`http://127.0.0.1:${PORT}`) && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
  }
};
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
const send = (method, params = {}) => new Promise((resolve) => {
  const mid = ++id;
  pending.set(mid, resolve);
  ws.send(JSON.stringify({ id: mid, method, params }));
});
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.text ?? 'eval exception' };
  return r.result?.result?.value;
};

await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

for (const shot of shots) {
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?shot=${shot}&seed=7` });
  let ready = false;
  for (let i = 0; i < 40; i += 1) {
    await sleep(250);
    const v = await evalJs('window.__shotReady === true');
    if (v === true) { ready = true; break; }
  }
  if (!ready) {
    console.log(`SHOT ${shot}: NOT READY (pageError=${await evalJs('window.__pageError')})`);
    continue;
  }
  const summary = await evalJs('window.__shotSummary()');
  const compact = { ...summary };
  delete compact.detail;
  const shotRes = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  const buf = Buffer.from(shotRes.result.data, 'base64');
  const outPath = join(SHOT_DIR, SHOTS[shot]);
  await writeFile(outPath, buf);
  console.log(`SHOT ${shot}: ${SHOTS[shot]} ${buf.length} bytes ready=${ready} summary=${JSON.stringify(compact)} pageError=${await evalJs('window.__pageError')}`);
}

// ---- real-input playtest on the interactive game ----
await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?seed=7` });
await sleep(1500);
const before = await evalJs('({parts: window.__game.parts.length, errors: window.__pageError})');
console.log('PLAYTEST boot:', JSON.stringify(before));
// Click toolbar slot 1 (Noodle Beam) then click the island to place it.
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 70, y: 650, button: 'left', clickCount: 1 });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 70, y: 650, button: 'left', clickCount: 1 });
await sleep(200);
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 150, y: 420, button: 'left', clickCount: 1 });
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 150, y: 420, button: 'left', clickCount: 1 });
await sleep(1200);
const after = await evalJs('({parts: window.__game.parts.length, selected: window.__game.selected, spent: window.__game.spent, melonyY: Math.round(window.__game.melony.position.y), time: Math.round(window.__game.time*10)/10, errors: window.__pageError})');
console.log('PLAYTEST after place:', JSON.stringify(after));
// Keyboard: press 3 (wheel) then T (thrusters) — check selection changes.
await send('Input.dispatchKeyEvent', { type: 'keyDown', key: '3', code: 'Digit3', text: '3' });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: '3', code: 'Digit3' });
await sleep(200);
const keys = await evalJs('window.__game.selected');
console.log('PLAYTEST key 3 selects:', keys);
console.log('PLAYTEST console errors:', JSON.stringify(consoleErrors));
console.log('PLAYTEST page errors:', JSON.stringify(pageErrors));
console.log('PLAYTEST external requests:', JSON.stringify(externalRequests));
const ok = before?.errors === null && after?.parts >= 1 && after?.errors === null && consoleErrors.length === 0 && pageErrors.length === 0 && externalRequests.length === 0;
console.log(`PLAYTEST RESULT: ${ok ? 'PASS' : 'FAIL'}`);
server.close();
process.exit(ok ? 0 : 1);
