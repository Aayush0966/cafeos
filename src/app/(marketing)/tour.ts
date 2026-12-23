import type { Cup } from "./cup";
import type { pose } from "./cup/journey";
import { LAST, SALES, TABLE_PATH, money, salesAt } from "./sample";
import { ease, sample } from "./timing";

const MIDDLE = [0, 0];
/** Where the shelf's top edge rests in "Inside every cup", and how far below it starts. */
const SHELF = { wide: [560, 420], tall: [268, 640] };
/** When the phone layout is used. landing.css and the opening picture switch at the same point. */
export const TALL_LAYOUT = "(max-width: 699px), (max-aspect-ratio: 19/20)";

// The stone table behind everything: chapter, x, y, radius, on the same stage as
// the cup. The dark chapters close it down to a round.
const TABLE = {
  wide: [
    [2.34, 1088, 520, 2600],
    [2.8, 1088, 520, 286],
    [3.2, 1088, 520, 286],
    [3.66, 404, 476, 2600],
    [5.26, 404, 476, 2600],
    [5.72, 420, 476, 306],
    [6.22, 420, 476, 306],
    [6.7, 900, 476, 2600],
  ],
  tall: [
    [2.34, 178, 640, 1500],
    [2.8, 178, 640, 128],
    [3.2, 178, 640, 128],
    [3.66, 195, 220, 1500],
    [5.26, 195, 220, 1500],
    [5.72, 195, 220, 144],
    [6.22, 195, 220, 144],
    [6.7, 195, 220, 1500],
  ],
};
// Radii are mixed as logarithms, so the round opens and closes at an even pace.
const ROUND = Object.fromEntries(
  Object.entries(TABLE).map(([name, keys]) => [
    name,
    keys.map(([u, x, y, radius]) => [u, x, y, Math.log(radius)]),
  ]),
) as typeof TABLE;

type Ride = {
  from: number;
  to: number;
  start: number;
  length: number;
  /** Where the page was last put, to notice when the reader moves it instead. */
  at: number;
  then?: () => void;
};

/**
 * Runs the page: turns the scroll position into a chapter number and lays out
 * the table, the words and the live cup for it on every frame. `showStill` asks
 * for the picture of a chapter's cup, or for none once the live one is drawing.
 */
export function mountTour(
  root: HTMLElement,
  showStill: (chapter: number | null) => void,
) {
  const one = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const all = (selector: string) => [
    ...root.querySelectorAll<HTMLElement>(selector),
  ];
  const view = one(".view"),
    track = one(".track"),
    world = one(".world"),
    safe = one(".fit"),
    parts = one(".parts"),
    total = one(".takings"),
    dots = one(".dots");
  const scenes = all(".scene"),
    sets = all(".set"),
    steps = all(".stops li"),
    hours = all(".dial .hour"),
    dotList = all(".dots button"),
    links = [...all(".bar button"), ...dotList];

  const listeners = new AbortController(),
    { signal } = listeners;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"),
    narrow = matchMedia(TALL_LAYOUT);
  let size = { width: 0, height: 0, tall: false, k: 1, dx: 0, dy: 0 };
  let marks: { link: HTMLElement; x: number; y: number }[] = [];
  let u = 0,
    speed = 0,
    aimed = 0,
    shown = -1,
    last = 0,
    still: number | null | undefined;
  let ride: Ride | null = null;
  let cup: Cup | undefined,
    draw: typeof pose,
    loading = false,
    failed = false,
    live = false,
    lit = 0;
  let look = MIDDLE,
    pointer = MIDDLE;

  const reach = () => track.offsetHeight - view.offsetHeight;
  const goal = () => Math.min(1, Math.max(0, scrollY / (reach() || 1))) * LAST;

  function picture(chapter: number | null) {
    if (chapter === still) return;
    still = chapter;
    showStill(chapter);
  }

  function layout() {
    const width = view.clientWidth,
      height = view.clientHeight,
      room = safe.clientHeight;
    // Next.js keeps the page hidden, with no size, after someone leaves it.
    if (!width || !room) return;
    const starting = !size.width;
    const tall = narrow.matches,
      [w, h] = tall ? [390, 720] : [1440, 850];
    const k = Math.min(width / w, room / h);
    size = {
      width,
      height,
      tall,
      k,
      dx: (width - w * k) / 2,
      dy: (room - h * k) / 2,
    };
    cup?.resize(width, height, sharpness[level]);
    const box = view.getBoundingClientRect();
    marks = links.map((link) => {
      const { left, top, width, height } = link.getBoundingClientRect();
      return {
        link,
        x: left + width / 2 - box.left,
        y: top + height / 2 - box.top,
      };
    });
    // Start where the browser left off, without a run-up from the top.
    if (starting) u = calm.matches ? Math.round(goal()) : goal();
    compose();
    paint(performance.now());
  }

  /** Puts everything but the 3D scene where chapter `u` wants it. */
  function compose() {
    shown = u;
    const { tall, k, dx, dy } = size;
    scenes.forEach((scene, i) => {
      const alpha =
        (i ? ease(u, i - 0.36, i - 0.12) : 1) *
        (i < LAST ? 1 - ease(u, i + 0.14, i + 0.34) : 1);
      scene.style.opacity = String(alpha);
      scene.style.visibility = alpha > 0.01 ? "visible" : "hidden";
      scene.style.setProperty(
        "--up",
        (u < i ? 1 - alpha : alpha - 1) * 34 + "px",
      );
      scene.inert = alpha < 0.5;
    });
    for (const set of sets) {
      const i = Number(set.dataset.set),
        alpha =
          (i ? ease(u, i - 0.38, i - 0.04) : 1) *
          (i < LAST ? 1 - ease(u, i + 0.14, i + 0.4) : 1);
      set.style.setProperty("--in", String(alpha));
      set.style.visibility = alpha > 0.01 ? "visible" : "hidden";
      set.inert = alpha < 0.5;
    }
    // The 3D card lies down exactly where the picture of the phone then appears.
    root.style.setProperty("--lie", String(live ? ease(u, 0.8, 0.9) : 1));
    parts.style.setProperty(
      "--in",
      String(ease(u, 4.88, 4.98) * (1 - ease(u, 5.12, 5.2))),
    );

    const [tx, ty, log] = sample(u, tall ? ROUND.tall : ROUND.wide);
    const x = tx * k + dx,
      y = ty * k + dy,
      // Fully open it is larger still, to reach the corners of very wide screens.
      radius = Math.exp(log) * k * (1 + ease(log, 7, 7.8));
    view.style.setProperty("--cx", x + "px");
    view.style.setProperty("--cy", y + "px");
    view.style.setProperty("--r", radius + "px");
    // Each link takes the colour that reads on what is behind it: stone or burgundy.
    const [top, drop] = tall ? SHELF.tall : SHELF.wide;
    const shelf =
      (top + drop * (1 - ease(u, 4.62, 4.96) * (1 - ease(u, 5.14, 5.4)))) * k +
      dy;
    for (const mark of marks)
      mark.link.classList.toggle(
        "lit",
        Math.hypot(mark.x - x, mark.y - y) > radius || mark.y > shelf,
      );
    dots.classList.toggle("above", u > 0.68 && u < 1.3);
    const now = Math.round(u);
    dotList.forEach((dot, i) => {
      if (i === now) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });

    // The order's progress keeps pace with the glaze on the cup.
    const glaze = ease(u, 1.7, 2.42);
    steps.forEach((step, i) => {
      const from = [0, 0.02, 0.3, 0.97][i],
        to = [0, 0.3, 0.97, 1][i];
      step.classList.toggle("on", glaze >= from);
      step.style.setProperty(
        "--g",
        String(i ? Math.min(1, Math.max(0, (glaze - from) / (to - from))) : 1),
      );
    });
  }

  // The day arrives from left to right: each hour's line grows as the sweep
  // passes it while the total counts up, then a soft wave keeps crossing.
  let day: number | null | undefined;
  function drawHours(at: (x: number, hour: number) => [number, number]) {
    hours.forEach((line, hour) => {
      const x = (Math.sin(((hour * 15 + 7.5) * Math.PI) / 180) + 1) / 2;
      const [grown, wave] = at(x, hour);
      line.style.setProperty("--g", grown.toFixed(3));
      line.style.setProperty("--w", wave.toFixed(3));
    });
  }
  function count(amount: number) {
    // While an hour is picked out, its own figure is on show.
    if (!total.dataset.hour) total.textContent = money(amount);
  }
  function rush(now: number) {
    if (u < 5.62 || u > 6.5) {
      if (day === undefined) return;
      day = undefined;
      drawHours(() => [0, 0]);
      count(SALES);
      return;
    }
    if (calm.matches) {
      if (day === null) return;
      day = null;
      drawHours(() => [1, 0]);
      count(SALES);
      return;
    }
    day ??= now;
    const time = (now - day) / 1000 - 0.25;
    const wave = time < 3.4 ? -1 : ((time - 3.4) % 4.6) / 2.6;
    let sum = 0;
    drawHours((x, hour) => {
      const p = Math.min(1, Math.max(0, (time - x * 1.7) / 0.75));
      const grown = 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
      const away = (wave * 1.5 - 0.25 - x) / 0.15;
      sum += salesAt(hour) * ease(p, 0, 0.8);
      return [
        p ? Math.max(0, grown) : 0,
        wave < 0 ? 0 : Math.exp(-away * away),
      ];
    });
    if (time < 3) count(sum);
  }

  // On a slow device the cup is drawn a little less sharply, if that helps.
  const sharpness = [2, 1.5, 1.2]
    .map((most) => Math.min(most, devicePixelRatio || 1))
    .filter((value, i, list) => value !== list[i - 1]);
  let level = 0,
    frames = 0,
    spent = 0,
    before = 0,
    settled = false;
  function judge(took: number) {
    if (settled || took > 0.25) return;
    frames++;
    if (frames > 10) spent += took;
    if (frames < 50) return;
    const average = spent / 40;
    frames = spent = 0;
    if (before && average > before * 0.9) {
      level--;
      settled = true;
    } else if (average > 0.022 && level < sharpness.length - 1) {
      before = average;
      level++;
    } else {
      before = 0;
      return;
    }
    cup!.resize(size.width, size.height, sharpness[level]);
  }

  function paint(now: number) {
    if (!cup) return;
    cup.paint(draw(u, (now - lit) / 1000, size.tall, look), size);
  }

  function step(now: number) {
    frame = requestAnimationFrame(step);
    const took = last ? (now - last) / 1000 : 1 / 60,
      dt = Math.min(0.05, took);
    last = now;
    if (!size.width) return;
    if (ride) {
      const gone = (now - ride.start) / ride.length;
      if (Math.abs(scrollY - ride.at) > 3) ride = null;
      else {
        const y = ride.from + (ride.to - ride.from) * ease(gone, 0, 1);
        scrollTo({ top: y, behavior: "instant" });
        ride.at = scrollY;
        if (gone >= 1) {
          const { then } = ride;
          ride = null;
          then?.();
        }
      }
    }
    // A damped follow: the picture glides after the scrollbar and never overshoots.
    // A leap, such as the browser returning to an earlier place, is followed at once.
    const target = goal(),
      leap = Math.abs(target - aimed) > 1 && !ride;
    aimed = target;
    if (calm.matches) u = Math.round(target);
    else if (leap) {
      u = target;
      speed = 0;
    } else {
      const pull = 11,
        x = pull * dt,
        decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
        gap = u - target,
        push = (speed + pull * gap) * dt;
      speed = (speed - pull * push) * decay;
      u = target + (gap + push) * decay;
      if (Math.abs(u - target) < 0.0002 && Math.abs(speed) < 0.001) {
        u = target;
        speed = 0;
      }
    }
    if (u !== shown) compose();
    rush(now);
    if (!live) return picture(Math.round(u));
    if (scrollY > reach() + size.height) return;
    // Drawn on every frame, so the pour, the steam and the slow turns never stop.
    judge(took);
    look = look.map((v, i) => v + (pointer[i] - v) * Math.min(1, dt * 4));
    paint(now);
  }

  /** Brings in the live cup. With reduced motion, or without 3D, pictures of it stand in. */
  async function light() {
    world.hidden = calm.matches;
    live = !!cup && !calm.matches;
    shown = -1;
    if (live) return picture(null);
    if (calm.matches || loading || failed) return;
    loading = true;
    try {
      const [{ buildCup }, journey] = await Promise.all([
        import("./cup"),
        import("./cup/journey"),
      ]);
      if (signal.aborted) return;
      const built = await buildCup(
        world,
        new URL(TABLE_PATH, location.href).href,
      );
      if (signal.aborted) return built.dispose();
      cup = built;
      draw = journey.pose;
      cup.canvas.addEventListener("webglcontextlost", lose, { signal });
      cup.resize(size.width, size.height, sharpness[level]);
      // The clock starts now, from the very moment the opening picture shows.
      lit = performance.now();
      paint(lit);
      world.append(cup.canvas);
    } catch {
      failed = true;
    }
    loading = false;
    if (cup) light();
  }
  function lose() {
    failed = true;
    cup?.dispose();
    cup = undefined;
    light();
  }

  function go(chapter: number, then?: () => void, length?: number) {
    const from = scrollY,
      to = (reach() * chapter) / LAST;
    if (calm.matches) return scrollTo({ top: to, behavior: "instant" });
    length ??= Math.min(3200, 900 + (Math.abs(to - from) / reach()) * 5200);
    ride = { from, to, at: from, start: performance.now(), length, then };
  }
  /** Rides through every chapter, resting at each, until the reader takes over. */
  function play() {
    const next = (chapter: number) =>
      go(
        chapter,
        () => {
          if (chapter === LAST) return;
          const y = scrollY;
          ride = {
            from: y,
            to: y,
            at: y,
            start: performance.now(),
            length: chapter === 6 ? 4200 : 2300,
            then: () => next(chapter + 1),
          };
        },
        2600,
      );
    next(1);
  }

  for (const name of ["wheel", "touchstart", "pointerdown", "keydown"])
    addEventListener(name, () => (ride = null), { passive: true, signal });
  addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      pointer = [
        (event.clientX / innerWidth) * 2 - 1.4,
        (event.clientY / innerHeight) * 2 - 1,
      ];
    },
    { passive: true, signal },
  );
  calm.addEventListener("change", light, { signal });
  const watch = new ResizeObserver(layout);
  watch.observe(view);
  watch.observe(safe);
  document.fonts.ready.then(() => !signal.aborted && layout());

  document.documentElement.classList.add("on-landing");
  layout();
  picture(Math.round(u));
  light();
  let frame = requestAnimationFrame(step);

  return {
    go: (chapter: number) => go(chapter),
    play,
    dispose() {
      document.documentElement.classList.remove("on-landing");
      cancelAnimationFrame(frame);
      listeners.abort();
      watch.disconnect();
      cup?.dispose();
    },
  };
}
