// Drives the app in headless Chrome over the DevTools protocol, to see what a screen looks like and what a
// touch or a pointer does. Usage (the server must be running; `cargo run --release` serves on :4777):
//   node tools/drive.mjs <name> <path> [--phone|--laptop|--desk] [--base=url] [--out=dir] <step>...
// Steps: shot:suffix  wait:ms  tap:css-selector  tapxy:x,y  drag:x1,y1,x2,y2  key:Enter  type:text  eval:js
//        hold:css-selector,ms (press and hold)   text:css-selector (prints its text)
// The page always opens with `?dry`: nothing is written to the server or kept (--live turns that off, for a
// scratch server given with --base). Screenshots go to
// /tmp/sel-shots/<name>-<suffix>.png. Motion stays on; add --still for reduced motion.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const [name, path = '/', ...steps] = args.filter((a) => !a.startsWith('--'));
const form = flags.includes('--desk') ? 'desk' : flags.includes('--laptop') ? 'laptop' : 'phone';
const SIZES = { phone: [440, 956, 3, true], laptop: [1920, 1110, 1, false], desk: [3840, 2100, 1, false] };
const [width, height, scale, mobile] = SIZES[form];
const base = flags.find((f) => f.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:4777';
const out = flags.find((f) => f.startsWith('--out='))?.slice(6) ?? '/tmp/sel-shots';
mkdirSync(out, { recursive: true });

// Chrome picks a free debugging port and writes it to DevToolsActivePort in its own profile folder, so runs in
// parallel never share a browser.
const profile = mkdtempSync(join(tmpdir(), 'sel-drive-'));
let port = 0;
const CHROME = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const chrome = spawn(CHROME, [
  '--headless=new', '--hide-scrollbars', '--no-first-run', '--disable-gpu', '--password-store=basic', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  `--window-size=${width},${height}`, ...(flags.includes('--still') ? ['--force-prefers-reduced-motion'] : []), 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(200);
    try {
      port ||= Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]) || 0;
      if (port) target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    } catch { /* not up yet */ }
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m.result ?? m.error);
      waiting.delete(m.id);
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((r) => {
    waiting.set(++id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const middle = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, pointerType: 'mouse', ...extra });
  const press = async (x, y, ms = 0) => {
    if (mobile) {
      await touch('touchStart', x, y);
      if (ms) await sleep(ms);
      await touch('touchEnd', x, y);
    } else {
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y, { button: 'left', clickCount: 1 });
      if (ms) await sleep(ms);
      await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
    }
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  // --live leaves `?dry` off: only ever against a scratch server (--base=...), never the real one.
  const url = flags.includes('--live') ? base + path : base + path + (path.includes('?') ? '&' : '?') + 'dry';
  await send('Page.navigate', { url });
  await sleep(2600);
  for (const step of steps) {
    const cut = step.indexOf(':');
    const [verb, arg] = cut < 0 ? [step, ''] : [step.slice(0, cut), step.slice(cut + 1)];
    if (verb === 'wait') await sleep(Number(arg));
    else if (verb === 'shot') {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      const file = join(out, `${name}-${arg || 'shot'}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(file);
    } else if (verb === 'tap' || verb === 'hold') {
      const [selector, ms] = verb === 'hold' ? [arg.slice(0, arg.lastIndexOf(',')), Number(arg.slice(arg.lastIndexOf(',') + 1))] : [arg, 0];
      const at = await middle(selector);
      if (!at) console.log(`not found: ${selector}`);
      else await press(at[0], at[1], ms);
      await sleep(120);
    } else if (verb === 'tapxy') {
      const [x, y] = arg.split(',').map(Number);
      await press(x, y);
      await sleep(120);
    } else if (verb === 'drag') {
      const [x1, y1, x2, y2] = arg.split(',').map(Number);
      if (mobile) await touch('touchStart', x1, y1);
      else {
        await mouse('mouseMoved', x1, y1);
        await mouse('mousePressed', x1, y1, { button: 'left', clickCount: 1 });
      }
      for (let i = 1; i <= 14; i++) {
        const x = x1 + ((x2 - x1) * i) / 14;
        const y = y1 + ((y2 - y1) * i) / 14;
        if (mobile) await touch('touchMove', x, y);
        else await mouse('mouseMoved', x, y, { button: 'left', buttons: 1 });
        await sleep(18);
      }
      if (mobile) await touch('touchEnd', x2, y2);
      else await mouse('mouseReleased', x2, y2, { button: 'left', clickCount: 1 });
      await sleep(150);
    } else if (verb === 'key') {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: arg, code: arg, windowsVirtualKeyCode: arg === 'Enter' ? 13 : arg === 'Escape' ? 27 : 0 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: arg, code: arg });
    } else if (verb === 'type') await send('Input.insertText', { text: arg });
    else if (verb === 'eval') console.log(JSON.stringify(await evaluate(arg)));
    else if (verb === 'text') console.log(JSON.stringify(await evaluate(`document.querySelector(${JSON.stringify(arg)})?.innerText ?? null`)));
    else console.log(`unknown step: ${step}`);
  }
  if (errors.length) console.log('PAGE ERRORS:\n' + [...new Set(errors)].slice(0, 8).join('\n'));
  ws.close();
} finally {
  chrome.kill();
  setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500);
}
