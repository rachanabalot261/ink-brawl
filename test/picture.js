'use strict';
// Pictures for the tests: plain arrays of pixels, like the ones that come from the screen.
class Picture {
  constructor(w, h, colour = [255, 255, 255]) {
    this.w = w; this.h = h; this.data = new Uint8ClampedArray(w * h * 4).fill(255); this.rect(0, 0, w, h, colour);
  }
  rect(x, y, w, h, [r, g, b]) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const o = (j * this.w + i) * 4; this.data[o] = r; this.data[o + 1] = g; this.data[o + 2] = b;
      }
    return this;
  }
  // a word of block letters, 8 px wide and 12 px high, with gaps of 2 px like in real text; returns its box
  word(x, y, letters, colour = [30, 30, 30]) {
    for (let i = 0; i < letters; i++) {
      const at = x + i * 10; this.rect(at, y, 2, 12, colour); this.rect(at + 6, y, 2, 12, colour);
      this.rect(at, y + (i % 3) * 5, 8, 2, colour);
    }
    return { x, y, w: letters * 10 - 2, h: 12, kind: 'word' };
  }
  noise(random, size) {
    for (let i = 0; i < this.data.length; i++) if (i % 4 < 3) this.data[i] += (random() - .5) * 2 * size;
    return this;
  }
  // the same picture on a screen with a scale of 150 % or 200 %, as one frame of the screen
  frame(scale = 1) {
    const w = Math.round(this.w * scale), h = Math.round(this.h * scale), b = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const from = (Math.floor(y / scale) * this.w + Math.floor(x / scale)) * 4;
        b.set(this.data.subarray(from, from + 4), (y * w + x) * 4);
      }
    return { b, w, h, stride: w * 4 };
  }
}
module.exports = { Picture };
