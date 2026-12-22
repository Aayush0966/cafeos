import * as T from "three";
import { buildJug, buildStream, buildSurface } from "./liquid";
import { ease } from "./timing";

export type View = { origin: number[]; lift: number; jugSize: number };
export function buildCup(host: HTMLElement) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, innerWidth < 900 ? 1.3 : 1.65),
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 70),
    root = new T.Group();
  scene.add(root);
  function mesh<M extends T.Material>(
    geo: T.BufferGeometry,
    material: M,
    parent = root,
  ) {
    const object = new T.Mesh(geo, material);
    parent.add(object);
    return object;
  }
  const lathe = (points: number[][]) =>
    new T.LatheGeometry(
      new T.SplineCurve(points.map((p) => new T.Vector2(...p))).getPoints(
        points.length * 4,
      ),
      112,
    );
  const material = (color: string, roughness = 0.38) =>
    new T.MeshStandardMaterial({ color, roughness });
  // Ceramic profile, saucer and swept handle from the supplied CafeOS model.
  const glaze = new T.MeshPhysicalMaterial({
    color: "#f4e5cc",
    roughness: 0.225,
    clearcoat: 0.36,
    clearcoatRoughness: 0.17,
  });
  const vessel = mesh(
    lathe([
      [0, 0.08],
      [0.45, 0.08],
      [0.51, 0.065],
      [0.56, 0.084],
      [0.59, 0.17],
      [0.78, 0.39],
      [0.955, 0.78],
      [1.023, 1.14],
      [1.025, 1.31],
      [1.012, 1.334],
      [0.982, 1.335],
      [0.967, 1.313],
      [0.961, 1.12],
      [0.887, 0.79],
      [0.72, 0.45],
      [0.53, 0.255],
      [0.33, 0.197],
      [0, 0.19],
    ]),
    glaze,
  );
  const saucer = mesh(
    lathe([
      [0, 0],
      [0.65, 0],
      [0.74, -0.02],
      [0.79, 0],
      [1.17, 0.019],
      [1.69, 0.119],
      [1.81, 0.175],
      [1.79, 0.205],
      [1.63, 0.187],
      [1.09, 0.09],
      [0.74, 0.081],
      [0.65, 0.062],
      [0, 0.062],
    ]),
    glaze,
  );
  const handle = mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0.97, 1.132, 0],
          [1.26, 1.159, 0],
          [1.455, 1.005, 0],
          [1.445, 0.747, 0],
          [1.17, 0.486, 0],
          [0.791, 0.372, 0],
        ].map((v) => new T.Vector3(...v)),
      ),
      56,
      0.092,
      18,
    ),
    glaze,
  );
  vessel.castShadow =
    handle.castShadow =
    vessel.receiveShadow =
    saucer.receiveShadow =
      true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const studio = new T.Scene();
  function softbox(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    color: number,
    power: number,
  ) {
    const light = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    studio.add(light);
  }
  softbox(-4, 3, 1, 4, 6, 0xffffff, 4);
  softbox(3, 2, -4, 2, 6, 0xffd4a6, 2);
  softbox(0, 6, 0, 6, 4, 0xffffff, 3);
  const env = new T.PMREMGenerator(renderer);
  const environment = env.fromScene(studio, 0, 0.1, 30, { size: 128 });
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.56;
  // Polished steel mirrors its surroundings, so the jug gets a lit room: a warm
  // backdrop with a floor glow and a slim strip light for the long highlights.
  studio.background = new T.Color(0x40362e);
  softbox(3.4, 0.6, 4, 1.1, 9, 0xfff0dc, 3);
  softbox(-3, -1.5, 4, 3, 2.4, 0xb79a80, 0.7);
  softbox(0, -5, 1, 7, 5, 0x6b5443, 0.8);
  const room = env.fromScene(studio, 0.04, 0.1, 30, { size: 256 });
  env.dispose();
  studio.children.forEach((obj) => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  function ring(r: number, y: number, t: number, mat: T.MeshStandardMaterial) {
    const rim = mesh(new T.TorusGeometry(r, t, 10, 112), mat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    rim.renderOrder = 4;
    return rim;
  }
  const residue = ring(
    0.96,
    1.23,
    0.009,
    new T.MeshStandardMaterial({
      color: "#a57241",
      transparent: true,
      opacity: 0,
    }),
  );
  const liquor = material("#3a1a0c", 0.19);
  const shot = mesh(new T.CylinderGeometry(0.92, 0.91, 0.275, 96), liquor);
  const milk = mesh(
    new T.CylinderGeometry(0.94, 0.92, 0.26, 96),
    material("#eac599"),
  );
  const crema = mesh(
    new T.CylinderGeometry(0.966, 0.95, 0.085, 112),
    material("#8a5c3a"),
  );
  const surface = buildSurface();
  const top = mesh(new T.CircleGeometry(0.964, 112), surface.material);
  top.rotation.x = -Math.PI / 2;
  const darkEdge = new T.Color("#271006"),
    foamEdge = crema.material.color.clone();
  const beans = new T.Group();
  root.add(beans);
  const seedShape = new T.SphereGeometry(1, 16, 12);
  const seedMats = [material("#51230e", 0.32), material("#381509", 0.38)];
  for (let i = 0; i < 15; i++) {
    const seed = new T.Group();
    beans.add(seed);
    seed.position.set(
      Math.cos(i * 2.4) * Math.sqrt(i) * 0.23,
      Math.cos(i * 4) * 0.21,
      Math.sin(i * 2.4) * Math.sqrt(i) * 0.23,
    );
    seed.rotation.set(0.4 * i, 1.37 * i, i * 0.6);
    for (const j of [-1, 1]) {
      const half = mesh(seedShape, seedMats[i % 2], seed);
      half.scale.set(0.047, 0.138, 0.077);
      half.position.x = j * 0.046;
      half.rotation.z = j * 0.052;
    }
  }
  const ambient = new T.HemisphereLight(0xffeddb, 0x69371d, 0.26),
    key = new T.DirectionalLight(0xffe1b8, 2.9),
    fill = new T.DirectionalLight(0xffd7ad, 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, {
    left: -4,
    right: 4,
    top: 6,
    bottom: -6,
    near: 0.1,
    far: 24,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.position.set(-4, 5, 2);
  fill.position.set(3, 3, -4);
  scene.add(ambient, key, fill);
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const ctx = shade.getContext("2d")!,
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.35, "#ffffffbd");
  grad.addColorStop(1, "#fff0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const blur = new T.CanvasTexture(shade);
  const shadow = mesh(
    new T.PlaneGeometry(5.6, 4.6),
    new T.MeshBasicMaterial({
      color: 0x100604,
      map: blur,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.24, -0.04, 0.08);
  const contact = mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      map: blur,
      color: 0x100604,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.1;
  const vapour = Array.from({ length: 9 }, () => {
    const steam = new T.Sprite(
      new T.SpriteMaterial({
        map: blur,
        color: "#fff3e0",
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    root.add(steam);
    return steam;
  });
  const stream = buildStream();
  const coffee = new T.MeshPhysicalMaterial({
    color: "#6a3a1a",
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.6,
  });
  const dairy = new T.MeshPhysicalMaterial({
    color: "#fff1da",
    roughness: 0.3,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    emissive: "#5a4028",
    emissiveIntensity: 0.32,
  });
  // The jug and both pours stay square to the camera while the cup turns.
  const bar = new T.Group();
  scene.add(bar);
  const pour = mesh<T.Material>(stream.geometry, coffee, bar);
  pour.frustumCulled = false;
  const jug = buildJug(dairy, room.texture);
  bar.add(jug.group);
  const from = new T.Vector3(),
    to = new T.Vector3();
  let w = 0,
    h = 0,
    born = -1;
  function resize(width: number, height: number) {
    w = width;
    h = height;
    renderer.setSize(w, h, false);
  }
  function paint(
    p: number,
    pose: number[],
    { origin, lift, jugSize }: View,
    now: number,
    day: number,
  ) {
    const [x, y, scale, elevation, yaw, orbit] = pose;
    // Leave room for the saucer beside each interface and inside the analytics dial.
    const fitted = (a: number, b: number, c: number, d: number) =>
      ease(p, a, b) - ease(p, c, d);
    const z =
      scale *
      (1 -
        0.275 * fitted(0.055, 0.115, 0.23, 0.295) -
        0.14 * fitted(0.23, 0.295, 0.385, 0.44) -
        0.37 * fitted(0.712, 0.769, 0.86, 0.94));
    const a = (elevation * Math.PI) / 180,
      o = (orbit * Math.PI) / 180;
    camera.left = -x / z;
    camera.right = (w - x) / z;
    camera.top = y / z;
    camera.bottom = (y - h) / z;
    camera.position
      .set(Math.sin(o) * Math.cos(a), Math.sin(a), Math.cos(o) * Math.cos(a))
      .multiplyScalar(18);
    camera.up.set(
      -Math.sin(o) * Math.sin(a),
      Math.cos(a),
      -Math.cos(o) * Math.sin(a),
    );
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const split = (t: number) =>
      ease(p, t, t + 0.04) * (1 - ease(p, 0.7, 0.747));
    const exp = split(0.567),
      oat = split(0.585),
      foam = split(0.601),
      grains = split(0.617),
      fillLevel = ease(p, 0.287, 0.365);
    root.rotation.y = (yaw * Math.PI) / 180;
    bar.position.y = -0.68;
    root.position.y = bar.position.y - 1.65 * exp;
    const lastSip = ease(p, 0.876, 0.95);
    residue.material.opacity = 0.64 * lastSip;
    ambient.intensity = 0.26 + day * 0.65;
    key.intensity = 3.6 + day * 1.7 - lastSip * 1.6;
    key.color.setRGB(1, 0.76 - 0.32 * lastSip, 0.54 - 0.36 * lastSip);
    key.position.set(-4 + day * 6, 5 - lastSip * 3.7, 2);
    // Keep the top just below the rim, then separate the drink into its original layers.
    const amount = 1 - 0.56 * lastSip;
    const level = 1.245 - 0.042 * (1 - fillLevel) - 1.025 * lastSip;
    // Black espresso stays dark until milk enters the cup at the bar.
    const height =
      level +
      1.59 * exp +
      0.28 * oat +
      0.71 * foam +
      0.069 * (1 - ease(p, 0.04, 0.115));
    crema.material.color.copy(darkEdge).lerp(foamEdge, fillLevel);
    shot.position.y = level + 1.59 * exp - 0.16 * amount;
    shot.scale.set(amount, amount * (0.05 + 0.95 * exp), amount);
    milk.position.y = level + 1.59 * exp + 0.28 * oat - 0.092 * amount;
    milk.scale.set(amount, amount * (0.08 + 0.92 * oat) * fillLevel, amount);
    milk.visible = fillLevel > 0;
    crema.position.y = height - 0.046 * amount;
    top.position.y = height;
    crema.scale.setScalar(amount);
    top.scale.setScalar(amount);
    beans.visible = grains > 0;
    beans.scale.setScalar(grains);
    beans.position.y = height + 0.91 * grains;
    beans.rotation.y = grains * 1.52 + exp * 0.75;
    const seconds = now / 1000;
    const hero = p < 0.1;
    // The head of the stream falls first; at the end its tail follows it down.
    const head = hero ? 1 : ease(p, 0.286, 0.299),
      tail = hero ? ease(p, 0.014, 0.046) : ease(p, 0.351, 0.366);
    pour.visible = head > 0.001 && tail < 0.999;
    if (hero) {
      from.set((origin[0] - x) / z, (y - origin[1]) / z + 0.68, 0);
      to.set(Math.min(0.72, from.x), height, 0);
    } else {
      // The barista circles once, then settles on the centre for the heart.
      const circle = ease(p, 0.292, 0.336) * Math.PI * 2,
        wide = 0.24 * (1 - ease(p, 0.318, 0.34));
      to.set(wide * Math.cos(circle), height, 0.1 + wide * Math.sin(circle));
      from.set(
        0.46 + to.x * 0.45,
        1.335 + lift * (1 - 0.16 * ease(p, 0.318, 0.345)),
        -0.12 + to.z * 0.3,
      );
    }
    if (pour.visible) {
      pour.material = hero ? coffee : dairy;
      stream.update(from, to, tail, head, hero ? 0.072 : 0.088, seconds);
    }
    const jugIn = ease(p, 0.246, 0.287),
      jugOut = ease(p, 0.364, 0.402);
    jug.group.visible = jugIn > 0 && jugOut < 1;
    if (jug.group.visible) {
      // Slides in from beyond the edge of the screen, whatever its width.
      const away = 1 - jugIn + jugOut;
      const edge = (w - x) / z + 0.6;
      from.x += away * edge;
      from.y += away * 0.55 + 0.004 * Math.sin(seconds * 1.7);
      const lean =
        0.5 + 0.58 * ease(p, 0.268, 0.291) - 0.62 * ease(p, 0.35, 0.372);
      jug.pose(
        from,
        lean + 0.12 * ease(p, 0.3, 0.35) + 0.008 * Math.sin(seconds * 1.3),
        0.42,
        -0.02 - 0.16 * (1 - ease(p, 0.279, 0.289) + ease(p, 0.351, 0.36)),
        jugSize,
      );
    }
    const u = surface.uniforms;
    const landed = ease(head, 0.9, 1) * (1 - ease(tail, 0.8, 1));
    u.uTime.value = seconds % 3600;
    u.uLand.value.set(to.x, to.z);
    u.uRipple.value = landed * (hero ? 0.8 : 1);
    u.uWhite.value = hero ? 0 : landed;
    u.uBloom.value = fillLevel;
    u.uHeart.value = ease(p, 0.326, 0.372);
    u.uKeep.value = 1 - ease(p, 0.876, 0.912);
    u.uYaw.value = root.rotation.y;
    if (born < 0) born = now;
    const warm = Math.min(1, (now - born) / 1800);
    vapour.forEach((s, i) => {
      const age = (now / 3650 + i / 9) % 1;
      s.material.opacity =
        0.055 * warm * Math.sin(age * Math.PI) * (1 - ease(p, 0.025, 0.084));
      s.scale.set(0.25 + age * 0.55, 0.63 + age * 0.55, 1);
      s.position.set(
        -0.24 + Math.sin(7 * age + i * 0.7) * age * 0.26,
        1.46 + age * 1.32,
        -0.25,
      );
    });
    renderer.render(scene, camera);
  }

  function dispose() {
    const materials = new Set<T.Material>();
    const geometries = new Set<T.BufferGeometry>();
    scene.traverse((node) => {
      if (node instanceof T.Mesh || node instanceof T.Sprite) {
        materials.add(node.material);
        geometries.add(node.geometry);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    coffee.dispose();
    dairy.dispose();
    blur.dispose();
    environment.dispose();
    room.dispose();
    key.shadow.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  host.append(renderer.domElement);
  // Compile everything now rather than when the scroll first reveals it.
  renderer.compile(scene, camera);
  return { paint, resize, dispose, canvas: renderer.domElement };
}
