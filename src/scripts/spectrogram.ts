// Fig. 1 — 程序生成的“语谱图”点阵。
// 不是真实数据：用共振峰、基频和摩擦音噪声近似一段语音，
// “合成”模式模拟声码器常见的痕迹：高频截止、时间分块、固定频率的伪影。

const DUR = 2.0; // seconds
const FMAX = 8000; // Hz
const ROWS = 36;

type Syl = { c: number; w: number; f: [number, number, number]; glide: number; fric?: 'pre' | 'post' };
const SYL: Syl[] = [
  { c: 0.16, w: 0.075, f: [520, 1450, 2550], glide: 120, fric: 'pre' },
  { c: 0.36, w: 0.085, f: [330, 2150, 2950], glide: -160 },
  { c: 0.55, w: 0.07, f: [700, 1150, 2450], glide: 90, fric: 'post' },
  { c: 0.83, w: 0.1, f: [430, 1900, 2700], glide: -120 },
  { c: 1.18, w: 0.08, f: [610, 1050, 2600], glide: 140, fric: 'pre' },
  { c: 1.38, w: 0.09, f: [300, 2300, 3100], glide: -80 },
  { c: 1.62, w: 0.12, f: [560, 1300, 2500], glide: -200, fric: 'post' },
];

function hash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const g = (x: number) => Math.exp(-x * x);

function f0(t: number) {
  return 118 + 28 * Math.sin(2 * Math.PI * 0.55 * t + 0.6) - 18 * t;
}

function energy(t: number, f: number, synthetic: boolean, i: number, j: number) {
  const tq = synthetic ? Math.round(t / 0.035) * 0.035 : t; // frame blocking
  let voiced = 0;
  let fric = 0;
  for (const s of SYL) {
    const d = (tq - s.c) / s.w;
    const env = Math.exp(-(d * d * d * d)); // flat-topped syllable
    if (env > 0.002) {
      const p = Math.max(-1, Math.min(1, d));
      let e = 0.75 * g(f / 420); // low-frequency voicing bar
      s.f.forEach((F, k) => {
        const Fk = F + s.glide * p * (k === 1 ? 1.4 : 0.6);
        const bw = 140 + 90 * k;
        e += [1.2, 0.95, 0.62][k] * g((f - Fk) / bw);
      });
      // harmonic striation
      const h = f / f0(tq);
      e *= 0.7 + 0.3 * Math.cos(Math.PI * h) ** 2;
      voiced = Math.max(voiced, env * e * Math.exp(-f / 9000));
    }
    if (s.fric) {
      const fc = s.fric === 'pre' ? s.c - s.w * 1.45 : s.c + s.w * 1.45;
      const fe = g((t - fc) / 0.035);
      if (fe > 0.002) fric = Math.max(fric, fe * (0.08 + 0.42 * (1 / (1 + Math.exp(-(f - 4200) / 450)))));
    }
  }
  const jitter = synthetic ? 0.92 + 0.08 * hash(i >> 1, j) : 0.72 + 0.56 * hash(i, j);
  let e = Math.max(voiced, fric * (0.55 + 0.45 * hash(i * 7, j * 3))) * jitter;
  e += 0.035 * hash(i * 13 + 1, j * 17 + 5); // noise floor
  if (synthetic) {
    if (f > 5600) e *= 0.06 + 0.94 * Math.exp(-(f - 5600) / 200); // band limit
    const speech = SYL.some((s) => Math.abs(t - s.c) < s.w * 1.1);
    if (speech) e = Math.max(e, 0.45 * g((f - 4000) / 120)); // tonal artefact
  }
  return Math.min(1, e);
}

export function mountSpectrogram(fig: HTMLElement) {
  const canvas = fig.querySelector('canvas')!;
  const readout = fig.querySelector<HTMLElement>('[data-readout]')!;
  const buttons = [...fig.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const ctx = canvas.getContext('2d')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1, cols = 0;
  let real: Float32Array, synth: Float32Array;
  let mix = 0, mixTarget = 0;
  let probe = -1; // column index
  let reveal = reduce ? 1 : 0;
  let raf = 0;
  let ink = '#000', accent = '#b0391f', faint = '#ccc';

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    ink = cs.getPropertyValue('--ink').trim() || ink;
    accent = cs.getPropertyValue('--accent').trim() || accent;
    faint = cs.getPropertyValue('--rule').trim() || faint;
  };

  const build = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const pitch = H / ROWS;
    cols = Math.max(40, Math.floor(W / pitch));
    real = new Float32Array(cols * ROWS);
    synth = new Float32Array(cols * ROWS);
    for (let i = 0; i < cols; i++) {
      const t = ((i + 0.5) / cols) * DUR;
      for (let j = 0; j < ROWS; j++) {
        const f = ((j + 0.5) / ROWS) * FMAX;
        real[i * ROWS + j] = energy(t, f, false, i, j);
        synth[i * ROWS + j] = energy(t, f, true, i, j);
      }
    }
  };

  const val = (i: number, j: number) => {
    const k = i * ROWS + j;
    return real[k] + (synth[k] - real[k]) * mix;
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const px = W / cols, py = H / ROWS;
    const rmax = Math.min(px, py) * 0.46;
    const lastCol = Math.floor(reveal * cols);
    // 4 kHz / 8 kHz guides
    ctx.fillStyle = faint;
    for (const fr of [0.25, 0.5, 0.75]) ctx.fillRect(0, Math.round(H - fr * H), W, 0.5);
    for (let i = 0; i < Math.min(cols, lastCol + 1); i++) {
      const hot = probe >= 0 && Math.abs(i - probe) === 0;
      ctx.fillStyle = hot ? accent : ink;
      const x = (i + 0.5) * px;
      for (let j = 0; j < ROWS; j++) {
        const e = val(i, j);
        const r = rmax * Math.pow(e, 0.62);
        if (r < 0.35) continue;
        const y = H - (j + 0.5) * py;
        ctx.globalAlpha = hot ? 1 : 0.35 + 0.65 * e;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (probe >= 0) {
      ctx.fillStyle = accent;
      ctx.fillRect(Math.round((probe + 0.5) * px), 0, 0.75, H);
    }
  };

  const updateReadout = () => {
    if (probe < 0) {
      readout.innerHTML = document.documentElement.classList.contains('zh') ? '移动指针以探测' : 'move to probe';
      return;
    }
    const t = ((probe + 0.5) / cols) * DUR;
    let best = 0, bj = 0, sum = 0;
    for (let j = 0; j < ROWS; j++) {
      const e = val(probe, j);
      sum += e;
      if (e > best) { best = e; bj = j; }
    }
    const peak = ((bj + 0.5) / ROWS) * FMAX;
    const db = 20 * Math.log10(Math.max(1e-3, sum / ROWS));
    readout.innerHTML =
      `t <b>${t.toFixed(2)}</b> s   f₀ ${Math.round(f0(t))} Hz   peak ${(peak / 1000).toFixed(1)} kHz   ${db.toFixed(0).replace('-', '−')} dB`;
  };

  const loop = () => {
    raf = 0;
    let again = false;
    if (reveal < 1) { reveal = Math.min(1, reveal + 0.018); again = true; }
    if (Math.abs(mix - mixTarget) > 0.002) { mix += (mixTarget - mix) * 0.14; again = true; }
    else mix = mixTarget;
    draw();
    if (probe >= 0) updateReadout();
    if (again) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  const setProbe = (clientX: number) => {
    const r = canvas.getBoundingClientRect();
    const x = clientX - r.left;
    const p = Math.max(0, Math.min(cols - 1, Math.floor((x / r.width) * cols)));
    if (p !== probe) { probe = p; updateReadout(); kick(); }
  };
  canvas.addEventListener('pointermove', (e) => setProbe(e.clientX));
  canvas.addEventListener('pointerdown', (e) => setProbe(e.clientX));
  canvas.addEventListener('pointerleave', () => { probe = -1; updateReadout(); kick(); });
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      probe = Math.max(0, Math.min(cols - 1, (probe < 0 ? 0 : probe) + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1)));
      updateReadout(); kick();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      setMode(mixTarget ? 'real' : 'synthetic');
    }
  });
  canvas.addEventListener('blur', () => { probe = -1; updateReadout(); kick(); });

  const setMode = (m: string) => {
    mixTarget = m === 'synthetic' ? 1 : 0;
    if (reduce) mix = mixTarget;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    fig.dataset.mode = m;
    kick();
  };
  buttons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode!)));

  new ResizeObserver(() => { build(); kick(); }).observe(canvas);
  window.addEventListener('themechange', () => { readColors(); kick(); });
  window.addEventListener('langchange', updateReadout);

  // start the reveal only when visible
  readColors();
  build();
  updateReadout();
  if (reduce) { draw(); return; }
  draw();
  const io = new IntersectionObserver((en) => {
    if (en[0].isIntersecting) { kick(); io.disconnect(); }
  });
  io.observe(canvas);
}

document.querySelectorAll<HTMLElement>('[data-spectro]').forEach(mountSpectrogram);
