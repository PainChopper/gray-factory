/** Seconds of a snowfall during which new flakes appear; the flying ones then leave the screen. */
const FALL = 20;
/** The second by which the slowest flakes have faded out, over the last `FADE` of them. No frame is drawn after it. */
const END = 45;
const FADE = 10;
const FPS = 30;

interface Flake {
  x: number;
  y: number;
  r: number; // radius
  v: number; // speed, px per second
  a: number; // opacity
  p: number; // phase of the sway
  w: number; // width of the sway
  spin: number; // turn of a star per unit of the phase
  star: boolean; // a star rather than a dot
}

/** The two pictures of a flake, drawn once. */
function sprites() {
  const star = document.createElement('canvas');
  const dot = document.createElement('canvas');
  star.width = star.height = dot.width = dot.height = 48;
  const s = star.getContext('2d');
  const d = dot.getContext('2d');
  if (s && d) {
    s.translate(24, 24);
    s.strokeStyle = '#e6f2ff';
    s.lineWidth = 3;
    s.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      s.beginPath();
      s.moveTo(0, 0);
      s.lineTo(0, 21);
      s.moveTo(0, 11);
      s.lineTo(6, 17);
      s.moveTo(0, 11);
      s.lineTo(-6, 17);
      s.stroke();
      s.rotate(Math.PI / 3);
    }
    const glow = d.createRadialGradient(24, 24, 2, 24, 24, 22);
    glow.addColorStop(0, '#f4f9ff');
    glow.addColorStop(0.45, '#e3effcd0');
    glow.addColorStop(1, '#dcebfa00');
    d.fillStyle = glow;
    d.fillRect(0, 0, 48, 48);
  }
  return { star, dot };
}

/**
 * Falling flakes on a canvas behind the page: a snowfall at the start and each time the reader comes back to the tab.
 * With animations turned off in the system nothing falls. `hold(true)` leaves the flakes where they are and asks for no
 * frame until `hold(false)`; `stop` ends it all. `hidden` is asked for at every picture and tells which flakes are left
 * out of it, by their place in the window and their radius.
 */
export function startSnow(canvas: HTMLCanvasElement, hidden?: () => (x: number, y: number, r: number) => boolean): { hold: (held: boolean) => void; stop: () => void } {
  const g = canvas.getContext('2d');
  if (!g) return { hold: () => {}, stop: () => {} };
  const { star, dot } = sprites();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let scale = 1;
  let count = 0;
  let flakes: Flake[] = [];
  let request = 0;
  let last = 0;
  let clock = 0;
  let held = false;

  /** A new flake at the height `y`. */
  const make = (y: number): Flake => {
    const near = Math.random();
    const big = near > 0.84;
    return {
      x: Math.random() * width,
      y,
      r: big ? 4.5 + 4.5 * Math.random() : 1.7 + near * 3,
      v: 16 + near * 34,
      a: big ? 0.9 : 0.5 + near * 0.5,
      p: Math.random() * 7,
      w: 8 + 16 * Math.random(),
      spin: (Math.random() - 0.5) * 0.8,
      star: big,
    };
  };

  const paint = () => {
    const fade = Math.max(0, Math.min(1, (END - clock) / FADE));
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, width, height);
    const isHidden = hidden?.();
    for (const f of flakes) {
      const x = f.x + Math.sin(f.p) * f.w;
      if (isHidden?.(x, f.y, f.r)) continue;
      g.globalAlpha = f.a * fade;
      if (f.star) {
        g.save();
        g.translate(x, f.y);
        g.rotate(f.p * f.spin);
        g.drawImage(star, -f.r, -f.r, 2 * f.r, 2 * f.r);
        g.restore();
      } else g.drawImage(dot, x - f.r, f.y - f.r, 2 * f.r, 2 * f.r);
    }
  };

  const size = () => {
    scale = Math.min(2, devicePixelRatio || 1);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    // One flake for 11 000 square pixels, 130 at most.
    count = Math.round(Math.min(130, (width * height) / 11_000));
    flakes.length = Math.min(flakes.length, count);
    paint();
  };

  const stop = () => {
    cancelAnimationFrame(request);
    request = 0;
  };

  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    if (now - last < 1000 / FPS - 2) return;
    const passed = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += passed;
    for (const f of flakes) {
      f.y += f.v * passed;
      f.p += passed * 0.7;
    }
    if (clock < FALL) flakes = flakes.map((f) => (f.y > height + 12 ? make(-12) : f));
    else flakes = flakes.filter((f) => f.y <= height + 12);
    if (clock >= END || calm.matches) flakes = [];
    paint();
    if (flakes.length === 0) stop();
  };

  /** Asks for the frames of a snowfall, unless it is held or runs already. */
  const run = () => {
    if (held || request) return;
    request = requestAnimationFrame((now) => {
      last = now;
      frame(now);
    });
  };

  const hold = (next: boolean) => {
    held = next;
    if (held) stop();
    else if (flakes.length) run();
  };

  const fall = () => {
    if (calm.matches || document.hidden) return;
    clock = 0;
    // An empty sky is filled at once; into a running snowfall the missing flakes come from all heights above the screen.
    const empty = flakes.length === 0;
    while (flakes.length < count) flakes.push(make(empty ? Math.random() * height : -12 - Math.random() * height));
    run();
  };

  size();
  addEventListener('resize', size);
  fall();
  document.addEventListener('visibilitychange', fall);
  return {
    hold,
    stop: () => {
      stop();
      removeEventListener('resize', size);
      document.removeEventListener('visibilitychange', fall);
    },
  };
}
