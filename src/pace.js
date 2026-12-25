// How fast this computer draws, and what to do about it. Graphics go down a step within seconds, from the opening flight on, and once back up if it was only the start that was busy.
const SLOW = 24, FAST = 18; // milliseconds a frame: below 42 frames a second is too slow; steady 55 and more is room to spare
export class Pace {
  constructor() { this.top = 2; this.reset(30); this.tried = this.stay = false; }
  reset(skip = 12) { this.L = []; this.sum = 0; this.good = 0; this.skip = skip; }
  /** One frame took ms. level: 0 low, 1 medium, 2 high. calm: nothing is being prepared in the background. Answers -1, 0 or 1: the step to take. */
  frame(ms, level, calm) {
    if (this.skip > 0) { this.skip--; return 0; } this.L.push(ms); if ((this.sum += ms) < 1500 || this.L.length < 12) return 0;
    const L = this.L.sort((a, b) => a - b), mid = L[L.length >> 1], most = L[Math.floor(L.length * .9)], good = this.good; this.reset(0);
    if (mid > SLOW) { if (this.tried) this.stay = true; if (level < 1) return 0; this.reset(); return -1; } // the middle frame, so that a few long ones do not count
    if (calm && !this.stay && !this.tried && level < this.top && most < FAST) { this.good = good + 1; if (this.good >= 5) { this.tried = true; this.reset(); return 1; } } return 0;
  }
}
