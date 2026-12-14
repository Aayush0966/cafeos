import * as T from "three";
import { ease, lerp } from "./timing";
export function buildCup(host: HTMLElement, refresh: () => void) {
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
  const liquor = material("#542008", 0.19);
  const shot = mesh(new T.CylinderGeometry(0.92, 0.91, 0.275, 96), liquor);
  const milk = mesh(
    new T.CylinderGeometry(0.94, 0.92, 0.26, 96),
    material("#eac599"),
  );
  const crema = mesh(
    new T.CylinderGeometry(0.966, 0.95, 0.085, 112),
    material("#d47e33"),
  );
  const art = new T.TextureLoader().load("/landing/foam.jpg", () => refresh());
  art.colorSpace = T.SRGBColorSpace;
  const top = mesh(new T.CircleGeometry(0.964, 112), material("#ac561b", 0.27));
  top.rotation.x = -Math.PI / 2;
  const heart = mesh(
    new T.CircleGeometry(0.965, 112),
    new T.MeshStandardMaterial({
      map: art,
      transparent: true,
      roughness: 0.38,
    }),
  );
  heart.rotation.x = -Math.PI / 2;
  const glint = ring(0.926, 1, 0.008, material("#ffc575"));
  const espresso = new T.Color("#110805"),
    milkCoffee = top.material.color.clone();
  const darkEdge = new T.Color("#271006"),
    foamEdge = crema.material.color.clone();
  const cremaRing = new T.Color("#754022"),
    foamRing = glint.material.color.clone();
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
  contact.position.y = 0.093;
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
  const pour = mesh(
    new T.CylinderGeometry(0.083, 0.033, 24, 16, 32),
    material("#9c4112", 0.17),
  );
  const coffee = new T.Color("#260d04"),
    dairy = new T.Color("#fff0ce"),
    up = new T.Vector3(0, 1, 0);
  let w = 0,
    h = 0;
  function paint(
    p: number,
    pose: number[],
    origin: number[],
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
    if (host.clientWidth !== w || host.clientHeight !== h) {
      w = host.clientWidth;
      h = host.clientHeight;
      renderer.setSize(w, h, false);
    }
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
    root.position.y = -0.68 - 1.65 * exp;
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
    const surface =
      level +
      1.59 * exp +
      0.28 * oat +
      0.71 * foam +
      0.069 * (1 - ease(p, 0.04, 0.115));
    top.material.color.copy(espresso).lerp(milkCoffee, fillLevel);
    crema.material.color.copy(darkEdge).lerp(foamEdge, fillLevel);
    glint.material.color.copy(cremaRing).lerp(foamRing, fillLevel);
    top.material.roughness = lerp(0.19, 0.27, fillLevel);
    shot.position.y = level + 1.59 * exp - 0.16 * amount;
    shot.scale.set(amount, amount * (0.05 + 0.95 * exp), amount);
    milk.position.y = level + 1.59 * exp + 0.28 * oat - 0.092 * amount;
    milk.scale.set(amount, amount * (0.08 + 0.92 * oat) * fillLevel, amount);
    milk.visible = fillLevel > 0;
    crema.position.y = surface - 0.044 * amount;
    top.position.y = surface;
    heart.position.y = surface + 0.002 * amount;
    glint.position.y = surface + 0.003 * amount;
    for (const part of [crema, top, heart, glint]) part.scale.setScalar(amount);
    heart.material.opacity =
      ease(p, 0.323, 0.378) * (1 - ease(p, 0.876, 0.912));
    beans.visible = grains > 0;
    beans.scale.setScalar(grains);
    beans.position.y = surface + 0.91 * grains;
    beans.rotation.y = grains * 1.52 + exp * 0.75;
    const stream =
      1 - ease(p, 0.014, 0.046) + ease(p, 0.28, 0.294) - ease(p, 0.355, 0.371);
    pour.visible = stream > 0.001;
    if (pour.visible) {
      const to = new T.Vector3(p < 0.1 ? 0.45 : 0, surface + 0.001, 0);
      const from =
        p < 0.1
          ? new T.Vector3((origin[0] - x) / z, (y - origin[1]) / z + 0.68, 0)
          : new T.Vector3(0.57, 3.35, -0.31);
      from.lerp(to, 1 - stream);
      const direction = from.clone().sub(to);
      pour.position.copy(from).lerp(to, 0.5);
      pour.scale.set(
        0.96 + 0.06 * Math.sin(now * 0.013),
        direction.length() / 24,
        0.95,
      );
      pour.quaternion.setFromUnitVectors(up, direction.normalize());
      pour.material.color.copy(p < 0.1 ? coffee : dairy);
    }
    vapour.forEach((s, i) => {
      const age = (now / 3650 + i / 9) % 1;
      s.material.opacity =
        0.055 * Math.sin(age * Math.PI) * (1 - ease(p, 0.025, 0.084));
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
    root.traverse((node) => {
      if (node instanceof T.Mesh || node instanceof T.Sprite) {
        materials.add(node.material);
        geometries.add(node.geometry);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    art.dispose();
    blur.dispose();
    environment.dispose();
    key.shadow.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  host.append(renderer.domElement);
  return { paint, dispose, canvas: renderer.domElement };
}
