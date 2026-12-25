// Draws every lead as a dot and flies them between panes.
// Dots are written straight into the pixels, which keeps 60,000 of them smooth.

const still = matchMedia("(prefers-reduced-motion:reduce)");
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const hex = (c) => {
  const n = parseInt(c.slice(1), 16);
  return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); // pixels are stored as ABGR
};

export function makeSheet(box, canvas, paneBox) {
  const ctx = canvas.getContext("2d");
  let n = 0, step = 1; // one dot stands for `step` leads
  let x, y, fromX, fromY, toX, toY, wait, colour, nextColour, size, nextSize;
  let image, pixels, dot = 2, panes = [], frame = 0, started = 0;

  function load(count) {
    step = Math.max(1, Math.ceil(count / 90000));
    n = Math.ceil(count / step);
    [x, y, fromX, fromY, toX, toY, wait] = Array.from({ length: 7 }, () => new Float32Array(n));
    colour = new Int32Array(n);
    nextColour = new Int32Array(n);
    size = new Uint8Array(n);
    nextSize = new Uint8Array(n);
    for (let i = 0; i < n; i++) wait[i] = (i / n) * 0.3 + Math.random() * 0.12;
    panes = [];
  }

  // groups: [{ name, tint, colour }], state: group number of each lead
  function cut(groups, state, animate = true) {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const W = box.clientWidth;
    const phone = W < 720;
    const members = groups.map(() => []);
    for (let i = 0; i < n; i++) members[state[i * step]].push(i);
    const live = groups.map((g, k) => ({ ...g, k, dots: members[k] })).filter((g) => g.dots.length);
    const head = phone ? 58 : 92, pad = phone ? 8 : 10, gap = 6, least = phone ? 0 : 128;

    // Pick a dot spacing in whole device pixels, so the grid stays crisp.
    const area = phone ? W * 640 : W * (innerHeight > 800 ? 520 : 430);
    let pitch = Math.min(Math.max(phone ? (dpr >= 2.5 ? 5 : dpr >= 1.5 ? 4 : 3) : Math.round(3 * dpr), Math.floor(Math.sqrt(area / n) * dpr)), 16 * dpr);
    dot = Math.max(1, Math.round(pitch * 0.68));

    const inner = (px) => Math.max(1, Math.floor(((px - pad * 2) * dpr) / pitch));
    let H = 0;
    if (phone) {
      const cols = inner(W);
      live.sort((a, b) => a.dots.length - b.dots.length); // the small groups are the news
      for (const g of live) {
        const rows = Math.ceil(g.dots.length / cols);
        Object.assign(g, { left: 0, top: H, width: W, cols, rows, across: true, skip: 0, height: head + (rows * pitch) / dpr + pad });
        H += g.height + gap;
      }
      H -= gap;
    } else {
      const need = (rows) => live.reduce((sum, g) => sum + Math.max(least, (Math.ceil(g.dots.length / rows) * pitch) / dpr + pad * 2), (live.length - 1) * gap);
      let lo = 4, hi = 4000;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (need(mid) <= W) hi = mid; else lo = mid + 1; }
      H = head + (lo * pitch) / dpr + pad;
      const spare = W - need(lo);
      const widest = live.reduce((a, b) => (b.dots.length > a.dots.length ? b : a));
      let left = 0;
      for (const g of live) {
        const cols = Math.ceil(g.dots.length / lo);
        g.width = Math.max(least, (cols * pitch) / dpr + pad * 2) + (g === widest ? spare : 0);
        Object.assign(g, { left, top: 0, height: H, rows: lo, cols, across: false, skip: 0 });
        if (g !== widest && inner(g.width) > cols) {
          // Too few dots to fill the pane, so they settle at the bottom of it.
          g.cols = inner(g.width);
          g.rows = Math.ceil(g.dots.length / g.cols);
          g.across = true;
          g.skip = lo - g.rows;
        }
        left += g.width + gap;
      }
    }

    H = Math.ceil(H);
    const [cw, ch] = [Math.round(W * dpr), Math.round(H * dpr)];
    if (canvas.width !== cw || canvas.height !== ch) {
      const grow = canvas.width ? cw / canvas.width : 1;
      if (grow !== 1) for (let i = 0; i < n; i++) x[i] *= grow;
      canvas.width = cw;
      canvas.height = ch;
      image = ctx.createImageData(cw, ch);
      pixels = new Int32Array(image.data.buffer);
      box.style.cssText = `height:${H}px;min-height:0`;
    }
    const first = !panes.length;
    for (const g of live) {
      const ox = Math.round((g.left + pad) * dpr), oy = Math.round((g.top + head) * dpr) + g.skip * pitch;
      const top = g.across && !phone ? g.rows * g.cols - g.dots.length : 0; // the gap goes in the top row, not the bottom one
      const abgr = hex(g.colour);
      g.dots.forEach((i, j) => {
        const k = j + top;
        toX[i] = ox + (g.across ? k % g.cols : Math.floor(k / g.rows)) * pitch;
        toY[i] = oy + (g.across ? Math.floor(k / g.cols) : k % g.rows) * pitch;
        const mark = g.mark?.(i * step);
        nextColour[i] = mark ? hex(mark) : abgr;
        nextSize[i] = mark ? pitch : dot; // a marked lead fills its whole square, so it shines
      });
      Object.assign(g, { ox, oy, pitch, dpr, gapAt: top });
    }
    if (first) for (let i = 0; i < n; i++) { x[i] = toX[i]; y[i] = toY[i] - ch * (0.25 + 0.75 * Math.random()); colour[i] = nextColour[i]; size[i] = nextSize[i]; }
    fromX.set(x);
    fromY.set(y);
    panes = live;
    paint(live, animate && !first);
    cancelAnimationFrame(frame);
    if (still.matches || !animate) return draw(1);
    started = performance.now();
    const tick = (now) => { const t = Math.min((now - started) / 1500, 1); draw(t); if (t < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
  }

  function draw(t) {
    pixels.fill(0);
    const [w, h] = [canvas.width, canvas.height];
    for (let i = 0; i < n; i++) {
      const p = t >= 1 ? 1 : Math.min(Math.max((t - wait[i]) / 0.58, 0), 1);
      const e = ease(p);
      x[i] = fromX[i] + (toX[i] - fromX[i]) * e;
      y[i] = fromY[i] + (toY[i] - fromY[i]) * e;
      if (p > 0.45) { colour[i] = nextColour[i]; size[i] = nextSize[i]; }
      const px = x[i] | 0, py = y[i] | 0;
      const d = size[i];
      if (px < 0 || py < 0 || px + d > w || py + d > h) continue;
      const c = colour[i];
      for (let r = 0; r < d; r++) { const at = (py + r) * w + px; for (let k = 0; k < d; k++) pixels[at + k] = c; }
    }
    ctx.putImageData(image, 0, 0);
  }

  function paint(live, animate) {
    paneBox.classList.toggle("move", animate);
    const old = new Map([...paneBox.children].map((e) => [e.dataset.key, e]));
    for (const g of live) {
      const key = String(live.indexOf(g));
      const el = old.get(key) ?? document.createElement("div");
      old.delete(key);
      el.dataset.key = key;
      el.className = "glass";
      el.style.cssText = `left:${g.left}px;top:${g.top}px;width:${g.width}px;height:${g.height}px;background:var(--${g.tint})`;
      el.innerHTML = `<strong>${(g.count ?? g.dots.length * step).toLocaleString("en")}</strong><span>${g.name}</span>`;
      if (!el.isConnected) paneBox.append(el);
    }
    old.forEach((e) => e.remove());
  }

  // Which lead is under this point?
  function at(px, py) {
    const g = panes.find((p) => px >= p.left && px < p.left + p.width && py >= p.top && py < p.top + p.height);
    if (!g) return -1;
    const col = Math.floor((px * g.dpr - g.ox) / g.pitch), row = Math.floor((py * g.dpr - g.oy) / g.pitch);
    if (col < 0 || row < 0 || col >= g.cols || row >= g.rows) return -1;
    const i = g.dots[(g.across ? row * g.cols + col : col * g.rows + row) - g.gapAt];
    return i === undefined ? -1 : i * step;
  }

  return { load, cut, at, get step() { return step; } };
}
