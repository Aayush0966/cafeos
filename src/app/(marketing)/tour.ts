import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ease, sample } from "./timing";
import type { buildCup } from "./cup";
import { money, hourlySales } from "./demo";

type Cup = ReturnType<typeof buildCup>;
type Metrics = {
  keys: number[][];
  origin: number[];
  k: number;
  dy: number;
};
export function mountTour(
  root: HTMLElement,
  onStage: (status: number, paid: boolean) => void,
) {
  const get = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const all = (selector: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector));
  const art = get(".art"),
    stage = get(".stage"),
    hero = get(".hero"),
    scenes = all(".scene");
  const track = get("#track");
  const progress = root.querySelector("progress")!;
  const sale = get("#sales");
  const rays = root.querySelectorAll("line");
  const bars = all(".bars i");
  const listeners = new AbortController();
  const { signal } = listeners;
  let cup: Cup | undefined,
    trigger: ScrollTrigger | undefined,
    playTween: gsap.core.Tween | undefined;
  let flat = false,
    compact = false,
    nowP = 0,
    latest = -1,
    frame = 0,
    metrics: Metrics;
  const stops = [0, 0.194, 0.353, 0.484, 0.664, 0.829, 1];
  const labels = [
    "First pour",
    "Table 04 · Ordering",
    "At the bar",
    "At the counter",
    "Stock updated",
    "Daily overview",
    "Day closed",
  ];
  const hours = ["07:42", "07:42", "07:44", "08:12", "08:12", "21:25", "21:30"];
  // Each scene fades in, holds, then fades out over these scroll positions.
  const bounds: [number, number, number, number][] = [
    [0.074, 0.123, 0.231, 0.27],
    [0.251, 0.293, 0.38, 0.414],
    [0.399, 0.441, 0.516, 0.555],
    [0.547, 0.594, 0.699, 0.739],
    [0.73, 0.774, 0.855, 0.891],
  ];
  const smallView = matchMedia("(max-width:900px),(max-aspect-ratio:1/1)");
  const reduced = matchMedia(
    "(prefers-reduced-motion: reduce),(max-height:630px),(max-width:350px)",
  );
  function fit() {
    const width = get(".copy").clientWidth;
    all("h1 span").forEach((line, i) => {
      line.style.transform =
        "scaleX(" +
        (width * (compact || flat ? [0.88, 0.98][i] : [0.776, 0.856][i])) /
          line.offsetWidth +
        ")";
    });
  }
  function layout() {
    compact = smallView.matches;
    fit();
    if (flat) return;
    const w = hero.clientWidth,
      h = hero.clientHeight;
    const k = compact
      ? Math.min(w / 390, (h - 125) / 680)
      : Math.min(w / 1440, h / 900);
    const dx = (w - (compact ? 390 : 1440) * k) / 2,
      dy = (h - (compact ? 680 : 900) * k) / 2 + (compact ? 6 : 0);
    stage.style.transform =
      "translate(" + dx + "px," + dy + "px) scale(" + k + ")";
    const ax = art.offsetLeft,
      ay = art.offsetTop,
      aw = art.offsetWidth,
      ah = art.offsetHeight;
    const z = Math.min(aw * 0.078, ah * 0.14);
    const start = [ax + aw * 0.547, ay + ah * 0.804 - z * 0.743, z, 5, 0, 0];
    const finishScale = compact
      ? Math.min(w * 0.245, h * 0.139)
      : Math.min(w * 0.108, h * 0.192);
    const finish = [
      w * (compact ? 0.54 : 0.727),
      h * (compact ? 0.81 : 0.79) - finishScale * 0.74,
      finishScale,
      13,
      163,
      -12,
    ];
    // Scroll progress, x, y, scale, camera elevation, cup yaw, camera orbit.
    const poses = compact
      ? [
          [0.115, 222, 238, 67, 28, 26, 0],
          [0.224, 222, 238, 68, 32, 28, 0],
          [0.3, 188, 264, 74, 13, 0, 0],
          [0.376, 188, 264, 74, 13, 0, 0],
          [0.443, 188, 221, 65, 10, -27, 0],
          [0.517, 188, 221, 65, 10, -27, 0],
          [0.576, 153, 255, 52, 15, 3, 0],
          [0.653, 153, 255, 42, 11, 14, 20],
          [0.696, 153, 255, 42, 11, 14, 20],
          [0.778, 195, 262, 57, 90, 70, 0],
          [0.857, 195, 262, 57, 90, 70, 0],
        ]
      : [
          [0.125, 724, 439, 155, 30, 31, 0],
          [0.226, 724, 439, 162, 34, 33, 0],
          [0.3, 1135, 517, 174, 14, -16, 0],
          [0.377, 1135, 517, 174, 14, -16, 0],
          [0.446, 383, 609, 165, 10, 8, 0],
          [0.517, 383, 609, 165, 10, 8, 0],
          [0.575, 301, 470, 158, 15, 10, 0],
          [0.659, 301, 470, 119, 11, 25, 20],
          [0.699, 301, 470, 119, 11, 25, 20],
          [0.781, 372, 450, 159, 90, 74, 0],
          [0.855, 372, 450, 159, 90, 74, 0],
        ];
    const keys = [
      [0, ...start],
      [0.022, ...start],
      ...poses.map(([p, x, y, r, ...rest]) => [
        p,
        x * k + dx,
        y * k + dy,
        r * k,
        ...rest,
      ]),
      [0.959, ...finish],
      [1, ...finish],
    ];
    metrics = { keys, origin: [ax + aw * 0.608, ay + ah * 0.377], k, dy };
    const paths = compact
      ? [
          "M315 625 C430 576 346 224 224 237 S15 312 145 481",
          "M192 220 Q194 347 110 455 T190 648",
          "M192 220 Q194 347 272 455 T190 648",
        ]
      : [
          "M1190 695 C950 819 869 368 730 438 S386 377 483 527",
          "M419 609 Q659 597 700 458 T911 419",
          "M419 609 Q705 736 826 658 T1136 419",
        ];
    all(".route path").forEach((el, i) => el.setAttribute("d", paths[i]));
    request();
  }
  function stop() {
    if (playTween) playTween.kill();
    playTween = undefined;
  }

  function go(i: number) {
    stop();
    if (flat) {
      (i === 0 ? hero : i === 6 ? get(".end") : scenes[i - 1]).scrollIntoView({
        block: "start",
      });
      return;
    }
    const range = track.offsetHeight - hero.offsetHeight;
    const cursor = { y: scrollY },
      target = stops[i] * range;
    playTween = gsap.to(cursor, {
      y: target,
      duration: Math.min(
        2.25,
        0.65 + (Math.abs(target - cursor.y) / range) * 3,
      ),
      ease: "power2.inOut",
      onUpdate: () => scrollTo(0, cursor.y),
      onComplete: () => {
        playTween = undefined;
      },
    });
  }
  function show(el: HTMLElement, alpha: number) {
    el.style.opacity = String(alpha);
    const enabled = alpha > 0.48;
    el.style.visibility = alpha > 0 ? "visible" : "hidden";
    el.inert = !enabled;
  }
  function band(p: number, a: number, b: number, c: number, d: number) {
    return ease(p, a, b) - ease(p, c, d);
  }
  function graph(p: number) {
    const f = ease(p, 0.743, 0.836);
    rays.forEach((el, i) => {
      el.setAttribute(
        "y2",
        String(-141 - 1.56 * hourlySales[i] * ease(f, i / 30, (i + 7) / 30)),
      );
      el.style.opacity = String(0.12 + 0.88 * ease(f, i / 30, (i + 5) / 30));
    });
    bars.forEach(
      (el, i) => (el.style.height = (hourlySales[i + 6] / 33) * 100 * f + "%"),
    );
  }
  let priorChapter = -1;

  function compose(p: number, pose: number[]) {
    const day = band(p, 0.399, 0.446, 0.51, 0.558),
      start = 1 - ease(p, 0.024, 0.082),
      end = ease(p, 0.904, 0.96);
    hero.classList.toggle("inDay", day > 0.52);
    get(".stage-bg").style.setProperty("--day", String(day));
    get(".stage-bg").style.setProperty(
      "--spot",
      (pose[0] / hero.clientWidth) * 100 + "%",
    );
    art.style.opacity = String(1 - ease(p, 0.035, 0.105));
    get(".dusk").style.opacity = String(ease(p, 0.87, 0.952));
    show(get(".copy"), start);
    show(get(".features"), 1 - ease(p, 0.008, 0.048));
    get(".copy").style.translate = "0 " + (start - 1) * 24 + "px";
    get(".trail").style.opacity = String(start);
    all(".order").forEach((el, i) => {
      const out = ease(p, i ? 0.009 : 0.023, i ? 0.046 : 0.078);
      el.style.opacity = String(1 - out);
      el.style.translate =
        out * (i ? 31 : -34) + "% " + out * (i ? -10 : 77) + "%";
    });
    show(get(".end"), end);
    get(".signature path").style.strokeDashoffset = String(
      1 - ease(p, 0.928, 0.989),
    );
    const chapter = [0.1, 0.26, 0.41, 0.55, 0.73, 0.88].filter(
      (t) => p >= t,
    ).length;

    if (chapter !== priorChapter) {
      priorChapter = chapter;
      get("time").textContent = hours[chapter];
      get(".clock span").textContent = labels[chapter];
      all(".chapters button").forEach((b, i) => {
        b.classList.toggle("on", i <= chapter);
        if (i === chapter) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });
    }
    show(get(".controls"), ease(p, 0.026, 0.065));
    progress.value = p;
    scenes.forEach((el, i) => {
      const a = band(p, ...bounds[i]);
      show(el, a);
      el.querySelector<HTMLElement>(".headline")!.style.translate =
        "0 " + (1 - a) * 19 + "px";
    });
    get(".device").style.transform =
      "translateY(" + (1 - ease(p, 0.097, 0.158)) * 104 + "px)";
    get(".qr").style.setProperty(
      "--scan",
      10 + ease(p, 0.116, 0.172) * 65 + "%",
    );
    get(".qr").style.setProperty(
      "--lineAlpha",
      String(band(p, 0.112, 0.121, 0.166, 0.178)),
    );
    get(".board").style.transform =
      "translateX(" + -70 * (1 - ease(p, 0.252, 0.302)) + "px)";
    get(".active").style.opacity = String(ease(p, 0.268, 0.304));
    const split = !get(".guests").classList.contains("unsplit");
    const separate = split ? ease(p, 0.43, 0.474) : 0;
    all(".guest").forEach(
      (el, i) => (el.style.translate = (i ? 1 : -1) * separate * 5 + "px 0"),
    );
    get(".paper").style.clipPath =
      "inset(0 0 " + 100 * (1 - ease(p, 0.405, 0.455)) + "% 0)";
    const trail = get("#send");
    trail.style.strokeDashoffset = String(1 - ease(p, 0.202, 0.306));
    trail.style.opacity = String(band(p, 0.196, 0.22, 0.301, 0.329));
    for (const line of [get("#branch"), get("#branch2")]) {
      line.style.strokeDashoffset = String(1 - ease(p, 0.432, 0.5));
      line.style.opacity = String(split ? band(p, 0.43, 0.451, 0.5, 0.519) : 0);
    }
    const explode = (t: number) =>
      ease(p, t, t + 0.04) * (1 - ease(p, 0.7, 0.747));
    const exp = explode(0.567),
      oat = explode(0.585),
      foam = explode(0.601),
      bean = explode(0.617);
    const top = 1.245 + 1.59 * exp + 0.28 * oat + 0.71 * foam;
    const layerHeights = [
      top + 0.91 * bean,
      top,
      1.153 + 1.59 * exp + 0.28 * oat,
      1.085 + 1.59 * exp,
    ];
    all(".leaders span").forEach((el, i) => {
      const line = explode([0.617, 0.601, 0.585, 0.567][i]);
      el.style.opacity = String(line);
      el.style.setProperty("--draw", String(line));
      el.style.top =
        (pose[1] -
          metrics.dy -
          (layerHeights[i] - 0.68 - 1.65 * exp) *
            pose[2] *
            Math.cos((pose[3] * Math.PI) / 180)) /
          metrics.k -
        (compact ? 8 : 11) +
        "px";
    });
    get(".dial").style.opacity = String(band(p, 0.751, 0.783, 0.85, 0.883));
    graph(p);
    get("#timer").textContent =
      "01:" + String(Math.round(42 * ease(p, 0.265, 0.361))).padStart(2, "0");
    const f = ease(p, 0.754, 0.823);
    sale.textContent = money(Number(sale.dataset.total) * f);
    get("#drinks").textContent = String(Math.round(214 * f));
    setStage(p >= 0.398 ? 2 : p >= 0.361 ? 1 : 0, p > 0.504);
  }
  // React owns the demo state. Update it only when scrolling changes a status.
  let ticket = 0,
    paid = false;
  function setStage(next: number, settled: boolean) {
    if (next === ticket && paid === settled) return;
    ticket = next;
    paid = settled;
    onStage(ticket, paid);
  }
  function request() {
    if (!frame && !flat && !signal.aborted && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function draw(time: number) {
    frame = 0;
    if (flat || !metrics) return;
    const p = nowP,
      pose = sample(p, metrics.keys);
    if (p !== latest) {
      compose(p, pose);
      latest = p;
    }
    if (!cup) return;
    try {
      cup.paint(
        p,
        pose,
        metrics.origin,
        time,
        band(p, 0.398, 0.445, 0.516, 0.555),
      );
      if (!root.classList.contains("has-cup")) root.classList.add("has-cup");
    } catch {
      staticMode();
      return;
    }
    // Steam and the pour are the only effects that move while scrolling stops.
    if (p < 0.083 || (p > 0.28 && p < 0.371)) request();
  }
  function release() {
    stop();
    cancelAnimationFrame(frame);
    frame = 0;
    trigger?.kill();
    trigger = undefined;
    cup?.dispose();
    cup = undefined;
    root.classList.remove("has-cup");
  }
  function staticMode() {
    flat = true;
    release();
    root.classList.add("is-static");
    hero.classList.remove("inDay");
    for (const el of all(
      ".art,.stage,.scene,.copy,.features,.end,.headline,.device,.qr,.board,.active,.paper,.dial,.guest,.order,.trail,.signature path,.controls",
    )) {
      el.style.cssText = "";
      el.inert = false;
    }
    graph(1);
    fit();
    setStage(0, false);
    sale.textContent = money(Number(sale.dataset.total));
    get("#drinks").textContent = "214";
  }
  function refresh() {
    latest = -1;
    if (flat) sale.textContent = money(Number(sale.dataset.total));
    else request();
  }
  function resize() {
    latest = -1;
    layout();
  }
  async function start() {
    if (reduced.matches) {
      staticMode();
      return;
    }
    flat = false;
    root.classList.remove("is-static");
    priorChapter = -1;
    resize();
    gsap.registerPlugin(ScrollTrigger);
    trigger = ScrollTrigger.create({
      trigger: track,
      start: "top top",
      end: () => "+=" + (track.offsetHeight - hero.offsetHeight),
      scrub: 0.42,
      animation: gsap.to(
        { position: 0 },
        {
          position: 1,
          duration: 1,
          ease: "none",
          onUpdate() {
            nowP = this.progress();
            request();
          },
        },
      ),
    });
    try {
      const { buildCup } = await import("./cup");
      if (signal.aborted || flat || cup) return;
      cup = buildCup(get(".world"), request);
      cup.canvas.addEventListener("webglcontextlost", staticMode, {
        once: true,
        signal,
      });
      request();
    } catch {
      if (!signal.aborted) staticMode();
    }
  }
  for (const event of ["wheel", "touchstart", "keydown", "pointerdown"]) {
    window.addEventListener(event, stop, { passive: true, signal });
  }
  window.addEventListener("resize", resize, { signal });
  reduced.addEventListener("change", start, { signal });
  document.addEventListener(
    "visibilitychange",
    () => (document.hidden ? stop() : request()),
    { signal },
  );
  document.fonts.ready.then(() => {
    if (!signal.aborted) resize();
  });
  start();
  return {
    go,
    refresh,
    dispose() {
      listeners.abort();
      release();
    },
  };
}
