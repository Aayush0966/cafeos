import * as T from "three";
import { ease, lerp } from "../timing";
import { buildCard } from "./card";
import { buildJars } from "./jars";
import { everything, type Pose } from "./journey";
import { buildJug, buildStream, buildSurface } from "./liquid";
import { buildPottery } from "./pottery";

export type Cup = Awaited<ReturnType<typeof buildCup>>;

/** How the page's stage is scaled and placed in the window. */
type Stage = { k: number; dx: number; dy: number };
/** Pixels per unit times distance: a long lens, 16 degrees over the 850 px of the stage. */
const LENS = 850 / 2 / Math.tan((8 * Math.PI) / 180);

async function picture(name: string, options?: ImageBitmapOptions) {
  const response = await fetch(`/landing/${name}.webp`);
  if (!response.ok) throw new Error(`Could not load ${name}`);
  return createImageBitmap(await response.blob(), options);
}

/** A soft round spot, used for the shadow under the cup and for steam. */
function softSpot() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const fade = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, alpha] of [
    [0, 1],
    [0.52, 0.86],
    [0.74, 0.34],
    [1, 0],
  ])
    fade.addColorStop(at, `rgba(255,255,255,${alpha})`);
  context.fillStyle = fade;
  context.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(canvas);
}

/** Two rooms of soft lamps to reflect: one for the pottery, a brighter one for steel and glass. */
function buildRooms(renderer: T.WebGLRenderer) {
  const studio = new T.Scene();
  studio.background = new T.Color("#b9afa2");
  function lamp(at: number[], size: number[], color: string, power: number) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(size[0], size[1]),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    mesh.position.set(at[0], at[1], at[2]);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  }
  const maker = new T.PMREMGenerator(renderer);
  lamp([-4, 3, 1], [3.4, 5], "#ffffff", 5);
  lamp([3.6, 2, -3], [1.6, 6], "#ffe2c0", 2.4);
  lamp([-1, 6, -2], [6, 2], "#ffffff", 0.9);
  lamp([-2.2, 0.9, 5], [0.45, 5], "#ffffff", 4.5);
  const soft = maker.fromScene(studio, 0.02);
  lamp([3.4, 0.6, 4], [1.1, 9], "#fff0dc", 3);
  lamp([0, -5, 1], [7, 5], "#8d8377", 0.8);
  const bright = maker.fromScene(studio, 0.04);
  maker.dispose();
  scrap(studio);
  return { soft, bright };
}

function scrap(scene: T.Object3D) {
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh || object instanceof T.Sprite)) return;
    object.geometry.dispose();
    const material = object.material as T.Material & { map?: T.Texture | null };
    material.map?.dispose();
    material.dispose();
  });
}

/**
 * The page's one 3D scene: a card on the table that becomes a phone, then a cup
 * that is served, emptied, poured again and taken apart. `paint` draws any moment of it.
 */
export async function buildCup(host: HTMLElement, link: string) {
  const [art, photo, menu] = await Promise.all([
    picture("art", { imageOrientation: "flipY" }),
    picture("glaze"),
    picture("menu"),
  ]);
  // The card is drawn with the page's own typeface, so that has to be here first.
  const font = getComputedStyle(host).fontFamily;
  await Promise.all([
    document.fonts.load(`300 100px ${font}`, "Table 4"),
    document.fonts.load(`500 40px ${font}`, "Scan for the menu"),
  ]).catch(() => {});

  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.VSMShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(),
    root = new T.Group();
  scene.add(root);
  function mesh<M extends T.Material>(
    geometry: T.BufferGeometry,
    material: M,
    parent: T.Object3D = root,
  ) {
    const object = new T.Mesh(geometry, material);
    parent.add(object);
    return object;
  }

  // Light
  const rooms = buildRooms(renderer);
  scene.environment = rooms.soft.texture;
  scene.environmentIntensity = 0.62;
  const key = new T.DirectionalLight("#fff0dc", 2.9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.blurSamples = 25;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const front = new T.DirectionalLight("#ffe9d2", 0.9);
  front.position.set(3, 3, 8);
  scene.add(key, front, new T.HemisphereLight("#ffffff", "#c9bda9", 0.75));

  // The cup, its saucer and the shadow they leave on the table
  const pottery = buildPottery(photo);
  const crockery = pottery.buildCup();
  root.add(crockery);
  const spot = softSpot();
  const floor = mesh(
    new T.PlaneGeometry(5, 5),
    new T.MeshBasicMaterial({
      map: spot,
      color: "#2c1c14",
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0.24, -0.05, 0.3);
  const shade = mesh(
    new T.PlaneGeometry(40, 40),
    new T.ShadowMaterial({ color: "#2c1c14", opacity: 0.26 }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = -0.045;
  shade.receiveShadow = true;

  // The drink, in layers that can be lifted apart
  const slab = (radius: number, half: number, round: number) =>
    new T.LatheGeometry(
      [
        [0, -half],
        [radius - round, -half],
        [radius - round * 0.3, -half + round * 0.3],
        [radius, -half + round],
        [radius, half - round],
        [radius - round * 0.3, half - round * 0.3],
        [radius - round, half],
        [0, half],
      ].map(([x, y]) => new T.Vector2(x, y)),
      112,
    );
  const espresso = mesh(
    slab(0.92, 0.15, 0.05),
    new T.MeshPhysicalMaterial({
      color: "#3a1a0c",
      roughness: 0.16,
      clearcoat: 0.8,
    }),
  );
  const milk = mesh(
    slab(0.935, 0.14, 0.055),
    new T.MeshPhysicalMaterial({
      color: "#f8ead2",
      roughness: 0.42,
      emissive: "#6b4a3a",
      emissiveIntensity: 0.35,
    }),
  );
  const crema = mesh(
    new T.CylinderGeometry(0.957, 0.945, 0.085, 112),
    new T.MeshStandardMaterial({ roughness: 0.3 }),
  );
  const cappuccino = new T.Texture(art);
  cappuccino.flipY = false;
  cappuccino.colorSpace = T.SRGBColorSpace;
  cappuccino.anisotropy = 8;
  cappuccino.needsUpdate = true;
  const surface = buildSurface(cappuccino);
  surface.material.envMapIntensity = 0.6;
  const top = mesh(new T.CircleGeometry(0.957, 112), surface.material);
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  for (const layer of [espresso, milk, crema]) layer.castShadow = true;
  const dark = new T.Color("#271006"),
    gold = new T.Color("#c08a45");

  const beans = new T.Group();
  root.add(beans);
  const half = new T.SphereGeometry(1, 24, 18);
  const roasts = [
    new T.MeshStandardMaterial({ color: "#5d2b12", roughness: 0.34 }),
    new T.MeshStandardMaterial({ color: "#43200e", roughness: 0.4 }),
  ];
  for (let i = 0; i < 18; i++) {
    const bean = new T.Group();
    bean.position.set(
      Math.cos(i * 2.4) * Math.sqrt(i) * 0.21,
      Math.cos(i * 4) * 0.2,
      Math.sin(i * 2.4) * Math.sqrt(i) * 0.21,
    );
    bean.rotation.set(0.4 * i, 1.37 * i, i * 0.6);
    beans.add(bean);
    for (const side of [-1, 1]) {
      const object = mesh(half, roasts[i % 2], bean);
      object.scale.set(0.055, 0.158, 0.09);
      object.position.x = side * 0.052;
      object.rotation.z = side * 0.05;
      object.castShadow = true;
    }
  }

  // What is poured, and the jug it comes from
  const coffee = new T.MeshPhysicalMaterial({
    color: "#43200f",
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 2.6,
  });
  const dairy = new T.MeshPhysicalMaterial({
    color: "#fff6e6",
    roughness: 0.28,
    clearcoat: 0.5,
    clearcoatRoughness: 0.2,
    emissive: "#6a5a48",
    emissiveIntensity: 0.3,
  });
  const stream = buildStream();
  const pour = mesh<T.Material>(stream.geometry, coffee);
  pour.frustumCulled = false;
  const jug = buildJug(dairy, rooms.bright.texture);
  root.add(jug.group);
  jug.group.children[0].traverse((object) => {
    object.castShadow = object instanceof T.Mesh;
  });
  const steam = Array.from({ length: 9 }, () => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: spot,
        color: "#fffaf0",
        transparent: true,
        depthWrite: false,
      }),
    );
    root.add(puff);
    return puff;
  });

  const card = buildCard(pottery, menu, link, font);
  const jars = buildJars(rooms.bright.texture, roasts[0], milk.material);
  scene.add(card.group, jars.group);

  let width = 1,
    height = 1,
    reach = 0;
  function resize(w: number, h: number, sharpness: number) {
    width = w;
    height = h;
    renderer.setPixelRatio(sharpness);
    renderer.setSize(w, h);
    camera.aspect = w / h;
  }

  function aim(q: Pose, { k, dx, dy }: Stage) {
    const angle = (q.elevation * Math.PI) / 180,
      far = LENS / q.unit;
    // The camera's distance depends on the pose alone and the window only widens
    // the lens, so the scene looks the same in every window and in the stills.
    camera.fov = (Math.atan(height / 2 / (q.unit * k * far)) * 360) / Math.PI;
    camera.position.set(
      0,
      q.aim + Math.sin(angle) * far,
      Math.cos(angle) * far,
    );
    camera.up.set(0, Math.cos(angle), -Math.sin(angle));
    camera.lookAt(0, q.aim, 0);
    camera.near = Math.max(0.1, far - 26);
    camera.far = far + 30;
    // Moving the picture, not the camera, keeps the perspective the same wherever the cup is.
    camera.setViewOffset(
      width,
      height,
      width / 2 - (q.x * k + dx),
      height / 2 - (q.y * k + dy),
      width,
      height,
    );
  }

  /** Morning sun for the card, daylight from the other side for the cup. */
  function light(tip: number) {
    const span = Math.max(tip < 0.97 ? 20 : 5, jars.group.visible ? 11 : 5);
    const far = span / 5,
      turn = ease(tip, 0.3, 0.95);
    key.position.set(
      lerp(-5.2, -4.2, turn) * far,
      8 * far,
      lerp(5.4, -2.6, turn) * far,
    );
    if (span === reach) return;
    // The shadow map only covers what is on the table, so that it stays sharp.
    reach = span;
    Object.assign(key.shadow.camera, {
      left: -span,
      right: span,
      top: span * 1.2,
      bottom: -span * 1.2,
      near: 0.1,
      far: 26 * far,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.radius = Math.max(5, 16 / Math.sqrt(far));
  }

  const from = new T.Vector3(),
    to = new T.Vector3();
  function drink(q: Pose) {
    const { espresso: lift, milk: oat, foam, beans: loose } = q.layers;
    const level = lerp(0.45, 1.235, q.fill),
      raised = level + 1.5 * lift,
      height = raised + 0.36 * oat + 0.62 * foam,
      width = lerp(0.72, 1, ease(q.fill, 0, 0.8)),
      wet = q.fill > 0.01;
    crema.visible = top.visible = wet;
    espresso.visible = wet && lift > 0;
    milk.visible = lift > 0;
    top.position.y = height;
    top.scale.setScalar(width);
    crema.position.y = height - 0.046;
    crema.scale.set(width, 1, width);
    crema.material.color.copy(dark).lerp(gold, q.bloom);
    espresso.position.y = raised - 0.2;
    espresso.scale.y = 0.05 + 0.95 * lift;
    milk.position.y = raised + 0.36 * oat - 0.09;
    milk.scale.y = 0.08 + 0.92 * oat;
    beans.visible = loose > 0;
    beans.scale.setScalar(Math.max(0.001, loose));
    beans.position.y = height + 0.72 * loose;
    beans.rotation.y = loose * 1.5;

    const [head, tail] = q.stream;
    pour.visible = head > 0.001 && tail < 0.999;
    if (q.jug) {
      const angle = q.jug.circle * Math.PI * 2,
        wide = 0.24 * (1 - q.jug.settle);
      to.set(wide * Math.cos(angle), height, 0.14 + wide * Math.sin(angle));
      from.set(
        0.44 + to.x * 0.45,
        2.35 - 0.25 * q.jug.settle,
        -0.02 + to.z * 0.3,
      );
    } else {
      to.set(0.02, Math.max(0.3, height), 0.06);
      from.set(0.02, q.spout, 0.06);
    }
    if (pour.visible) {
      pour.material = q.jug ? dairy : coffee;
      stream.update(from, to, tail, head, q.jug ? 0.088 : 0.1, q.time);
    }
    jug.group.visible = !!q.jug && q.jug.away < 1;
    if (q.jug && jug.group.visible) {
      from.x += q.jug.away * 6;
      from.y += q.jug.away * 1.1;
      jug.pose(from, q.jug.lean, 0.42, q.jug.milk, 1.05);
    }
    const { uniforms } = surface,
      landing = ease(head, 0.9, 1) * (1 - ease(tail, 0.8, 1));
    uniforms.uTime.value = q.time;
    uniforms.uLand.value.set(to.x, to.z);
    uniforms.uRipple.value = landing;
    uniforms.uWhite.value = q.jug ? landing : 0;
    uniforms.uBloom.value = q.bloom;
    uniforms.uHeart.value = q.heart;
  }

  function arrange(q: Pose, stage: Stage) {
    aim(q, stage);
    card.group.visible = !!q.card;
    if (q.card) card.pose(q.card, q.time);
    jars.group.visible = !!q.jars && q.jars.slide < 0.999;
    if (q.jars) jars.pose(q.jars);
    const tip = q.card?.tip ?? 1;
    light(tip);
    // The card and the cup each bring a surface for their shadow; only one is out at a time.
    shade.visible = tip >= 0.97;
    pottery.glaze.value = q.glaze;
    root.visible = !!q.cup;
    if (!q.cup) return;
    root.position.set(q.cup.x, q.cup.y, 0);
    crockery.rotation.y = q.cup.yaw;
    drink(q);
    steam.forEach((puff, i) => {
      const life = (q.time / 3.6 + i / 9) % 1;
      puff.visible = q.steam > 0;
      puff.material.opacity = 0.16 * q.steam * Math.sin(life * Math.PI);
      puff.scale.set(0.3 + life * 0.6, 0.7 + life * 0.6, 1);
      puff.position.set(
        -0.2 + Math.sin(7 * life + i * 0.7) * life * 0.28,
        1.6 + life * 1.4,
        -0.2,
      );
    });
  }
  function paint(q: Pose, stage: Stage) {
    arrange(q, stage);
    renderer.render(scene, camera);
  }

  function dispose() {
    scrap(scene);
    coffee.dispose();
    dairy.dispose();
    cappuccino.dispose();
    spot.dispose();
    rooms.soft.dispose();
    rooms.bright.dispose();
    for (const image of [art, photo, menu]) image.close();
    renderer.dispose();
    renderer.domElement.remove();
  }

  // Prepare every shader and texture now, so nothing stutters halfway down the page.
  resize(host.clientWidth || 1, host.clientHeight || 1, 1);
  arrange(everything(width, height), { k: 1, dx: 0, dy: 0 });
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  return { canvas: renderer.domElement, resize, paint, dispose };
}
