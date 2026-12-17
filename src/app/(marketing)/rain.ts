// Rain outside Kiln's window in the closing scene. It is drawn only over the
// window in dusk.webp (fractions of the image below) and only while the
// scene is showing.
const WINDOW = { left: 0.537, bottom: 0.665 };
const LAMP = { x: 0.925, y: 0.03, rx: 0.1, ry: 0.115 };
const IMAGE_RATIO = 1672 / 941;
const SLANT = 0.12;
// Three depths of falling rain: farther drops are fainter, shorter, slower.
const LAYERS = [
  { alpha: 0.13, length: 0.03, speed: 1.05, share: 0.45 },
  { alpha: 0.22, length: 0.048, speed: 1.45, share: 0.35 },
  { alpha: 0.34, length: 0.07, speed: 1.9, share: 0.2 },
];

type Streak = { x: number; y: number; layer: number; jitter: number };
type Drop = {
  x: number;
  y: number;
  r: number;
  speed: number;
  rest: number;
  trail: number;
};

export function mountRain(canvas: HTMLCanvasElement) {
  const dusk = canvas.parentElement!;
  const context = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    last = 0,
    drawn = false,
    width = 0,
    height = 0,
    imageHeight = 0,
    lamp = { x: 0, y: 0, rx: 0, ry: 0 },
    streaks: Streak[] = [],
    drops: Drop[] = [];

  const random = (min: number, max: number) =>
    min + Math.random() * (max - min);

  function place(streak: Streak, anywhere: boolean) {
    streak.x = random(-height * SLANT, width);
    streak.y = anywhere ? random(-height, height) : random(-height * 0.25, 0);
  }

  function newDrop(anywhere: boolean): Drop {
    return {
      x: random(0, width),
      y: anywhere ? random(0, height) : random(-height * 0.1, height * 0.3),
      r: imageHeight * random(0.0028, 0.0052),
      speed: imageHeight * random(0.03, 0.09),
      rest: random(0, 2.5),
      trail: 0,
    };
  }

  // Matches the window to where the CSS draws dusk.webp: stretched to the
  // scene on wide screens, full height and offset on narrow ones.
  function layout() {
    const box = dusk.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const style = getComputedStyle(dusk);
    const size = style.backgroundSize.split(",").pop()!.trim();
    const position = style.backgroundPosition.split(",").pop()!.trim();
    let imageWidth = box.width,
      offset = 0;
    imageHeight = box.height;
    if (size.startsWith("auto")) {
      imageWidth = imageHeight * IMAGE_RATIO;
      offset = (box.width - imageWidth) * (parseFloat(position) / 100);
    }
    const left = Math.max(0, offset + WINDOW.left * imageWidth);
    const right = Math.min(box.width, offset + imageWidth);
    width = Math.max(0, right - left);
    height = WINDOW.bottom * imageHeight;
    lamp = {
      x: offset + LAMP.x * imageWidth - left,
      y: LAMP.y * imageHeight,
      rx: LAMP.rx * imageWidth,
      ry: LAMP.ry * imageHeight,
    };
    const ratio = Math.min(devicePixelRatio || 1, 2);
    Object.assign(canvas.style, {
      left: left + "px",
      width: width + "px",
      height: height + "px",
    });
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = Math.min(280, Math.round((width * height) / 2000));
    streaks = [];
    LAYERS.forEach((layer, index) => {
      for (let i = 0; i < count * layer.share; i++) {
        const streak = { x: 0, y: 0, layer: index, jitter: random(0.85, 1.15) };
        place(streak, true);
        streaks.push(streak);
      }
    });
    drops = Array.from({ length: Math.round(width / 70) }, () => newDrop(true));
  }

  function draw(dt: number) {
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.save();
    context.beginPath();
    context.rect(0, 0, width, height);
    context.ellipse(lamp.x, lamp.y, lamp.rx, lamp.ry, 0, 0, Math.PI * 2);
    context.clip("evenodd");

    context.lineCap = "round";
    context.strokeStyle = "rgb(214, 222, 230)";
    LAYERS.forEach((layer, index) => {
      const length = layer.length * imageHeight;
      context.globalAlpha = layer.alpha;
      context.lineWidth = [0.8, 1, 1.3][index];
      context.beginPath();
      for (const streak of streaks) {
        if (streak.layer !== index) continue;
        const fall = layer.speed * imageHeight * streak.jitter * dt;
        streak.y += fall;
        streak.x += fall * SLANT;
        if (streak.y > height) place(streak, false);
        context.moveTo(streak.x, streak.y);
        context.lineTo(streak.x + length * SLANT, streak.y + length);
      }
      context.stroke();
    });

    // Drops on the glass run down in short bursts and leave a faint trail.
    context.fillStyle = "rgb(255, 238, 214)";
    context.strokeStyle = "rgb(255, 238, 214)";
    drops.forEach((drop, i) => {
      if (drop.rest > 0) drop.rest -= dt;
      else {
        const step = drop.speed * dt;
        drop.y += step;
        drop.trail = Math.min(drop.trail + step, imageHeight * 0.09);
        if (Math.random() < dt * 0.6) drop.rest = random(0.3, 1.6);
      }
      if (drop.y - drop.trail > height) drops[i] = newDrop(false);
      if (drop.trail > 0) {
        context.globalAlpha = 0.1;
        context.lineWidth = drop.r * 0.9;
        context.beginPath();
        context.moveTo(drop.x, drop.y - drop.trail);
        context.lineTo(drop.x, drop.y);
        context.stroke();
      }
      context.globalAlpha = 0.4;
      context.beginPath();
      context.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.75;
      context.beginPath();
      context.arc(
        drop.x - drop.r * 0.3,
        drop.y - drop.r * 0.35,
        drop.r * 0.3,
        0,
        Math.PI * 2,
      );
      context.fill();
    });
    context.restore();
  }

  function tick(time: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.05, last ? (time - last) / 1000 : 0);
    last = time;
    // The tour fades the scene in with an inline opacity; skip work until then.
    const showing = parseFloat(dusk.style.opacity || "0") > 0.01;
    if (!showing || !width) {
      if (drawn) context?.clearRect(0, 0, width, height);
      drawn = false;
      return;
    }
    draw(dt);
    drawn = true;
  }

  const resize = new ResizeObserver(layout);
  function start() {
    if (frame || reduced.matches || !context) return;
    layout();
    resize.observe(dusk);
    last = 0;
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    resize.disconnect();
    context?.clearRect(0, 0, width, height);
    drawn = false;
  }
  function motionChanged() {
    if (reduced.matches) stop();
    else start();
  }
  reduced.addEventListener("change", motionChanged);
  start();
  return () => {
    reduced.removeEventListener("change", motionChanged);
    stop();
  };
}
