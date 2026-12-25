// Rides laps without drawing: node tools/laps.mjs. Shows whether a lap can be done at all, how fast, and how far from the road a keyboard rider strays.
import fs from 'node:fs'; import * as R from '../src/track.js'; import { Ride, robot } from '../src/ride.js';
R.use(JSON.parse(fs.readFileSync(new URL('../public/data/buddh.json', import.meta.url)))); const V = process.argv.includes('-v');
let bad = 0;
for (const [name, nerve, keys, help] of [['smooth, easy', .95, 0, 'easy'], ['smooth, normal', .9, 0, 'normal'], ['smooth, hard', .9, 0, 'hard'], ['smooth, pro', .95, 0, 'pro'], ['keys, easy', .95, 1, 'easy'], ['keys, normal', .85, 1, 'normal'], ['keys, hard', .85, 1, 'hard'], ['keys, pro', .85, 1, 'pro'], ['too brave, pro', 1.12, 1, 'pro']]) {
  const falls = []; const b = new Ride((k, w) => { if (k === 'fall') falls.push(`${Math.round(b.s)} ${w}`); }); b.level = help; b.put(-12); let t = 0, last = b.s, far = 0, off = 0, go = 0, lean = 0, top = 0, laps = 0, tl = 0; const slow = {};
  for (; t < 400 && laps < 2; t += 1 / 60) { b.update(1 / 60, robot(b, nerve, !!keys)); if (b.s < 200 && last > R.LEN - 200) { laps++; tl = t; if (laps === 1) go = t; } last = b.s; const over = Math.abs(b.o) - R.val(R.T.w, b.s); if (over > 0) off += 1 / 60; if (over > far) far = over; lean = Math.max(lean, Math.abs(b.lean)); top = Math.max(top, b.v); for (const [n, s] of R.T.turns) if (Math.abs(b.s - s) < 60) slow[n] = Math.min(slow[n] ?? 999, Math.round(b.v * 3.6)); }
  console.log(`${name.padEnd(16)} lap ${laps > 1 ? (tl - go).toFixed(1) : '--'} s, top ${Math.round(top * 3.6)}, lean ${Math.round(lean * 57.3)}°, off the road ${off.toFixed(1)} s (most ${far.toFixed(1)} m), falls: ${falls.join('; ') || 'none'}`); if (V) console.log(JSON.stringify(slow));
  if (nerve < 1 && (laps < 2 || falls.length)) bad++;
}
{ const b = new Ride(); b.level = 'pro'; b.put(-300); let t = 0; while (b.v < 27.8) { b.update(1 / 120, { gas: 1, brake: 0, steer: 0 }); t += 1 / 120; } const a = t; while (b.v < 55.6) { b.update(1 / 120, { gas: 1, brake: 0, steer: 0 }); t += 1 / 120; } b.put(-300, 0, 83); let d = 0, u = 0; while (b.v > 25) { b.update(1 / 120, { gas: 0, brake: 1, steer: 0 }); d += b.v / 120; u += 1 / 120; } console.log(`0-100 ${a.toFixed(1)} s, 0-200 ${t.toFixed(1)} s, 300 to 90 km/h in ${u.toFixed(1)} s and ${Math.round(d)} m`);
  b.put(300, 0, 45); let k = 0; while (Math.abs(b.lean) < .7 && k < 3) { b.level = 'pro'; b.update(1 / 240, { gas: .5, brake: 0, steer: 1 }); k += 1 / 240; } console.log(`upright to 40° at 160 km/h: ${k.toFixed(2)} s`); }
process.exit(bad ? 1 : 0);
