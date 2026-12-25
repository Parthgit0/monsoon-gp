// Opens a page in the installed Chrome, headless, with the real graphics card.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
// The graphics card on a Mac; elsewhere drawn by the processor, which is slow but needs no card.
const GPU = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// If BROWSER_SLOTS names a folder, at most six browsers run at once, whoever starts them: more than that and a computer runs out of memory and everything crawls. Waits its turn, but never longer than 100 s.
const SLOTS = process.env.BROWSER_SLOTS || '', alive = p => { try { process.kill(p, 0); return true; } catch { return false; } };
async function turn() { if (!SLOTS || !fs.existsSync(SLOTS)) return () => {}; const t0 = Date.now(); let told = false; while (Date.now() - t0 < 100000) { for (let i = 0; i < 6; i++) { const f = `${SLOTS}/${i}`; try { const p = +fs.readFileSync(f, 'utf8'); if (p && !alive(p)) fs.unlinkSync(f); } catch {} try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); let on = true; const off = () => { if (on) { on = false; try { fs.unlinkSync(f); } catch {} } }; process.once('exit', off); return off; } catch {} } if (!told) { told = true; console.error('(waiting for a free browser)'); } await new Promise(r => setTimeout(r, 700)); } return () => {}; }
export async function open(url, { w = 1280, h = 800, dpr = 1, touch = false, args = [] } = {}) {
  const done = await turn(), b = await chromium.launch({ channel: 'chrome', headless: true, args: [...GPU, '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...args] }).catch(e => { done(); throw e; }); b.on('disconnected', done);
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errors = [];
  p.on('console', m => { if (m.type() === 'error' || /THREE\.(WebGL|Warn)/.test(m.text())) errors.push(m.text().slice(0, 400)); }); p.on('pageerror', e => errors.push('page: ' + e.message + ' ' + (e.stack || '').split('\n')[1])); await p.goto(url); return { b, c, p, errors, close: () => b.close() };
}
