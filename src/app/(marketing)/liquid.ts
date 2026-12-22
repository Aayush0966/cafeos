import * as T from "three";

// The drink's surface: espresso that milk blooms into, then a poured heart.
// Coordinates are the cup's own radius, 0 at the centre and 1 at the wall.
export function buildSurface() {
  const uniforms = {
    uTime: { value: 0 },
    uLand: { value: new T.Vector2() },
    uRipple: { value: 0 },
    uWhite: { value: 0 },
    uBloom: { value: 0 },
    uHeart: { value: 0 },
    uKeep: { value: 1 },
    uYaw: { value: 0 },
    uEspresso: { value: new T.Color("#150906") },
    uEdge: { value: new T.Color("#5e3820") },
    uCrema: { value: new T.Color("#704a2f") },
    uCremaLight: { value: new T.Color("#8c6544") },
    uMilk: { value: new T.Color("#f6e6cc") },
  };
  const material = new T.MeshStandardMaterial({ roughness: 0.2 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDisc;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvDisc = position.xy;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vDisc;
        uniform float uTime, uRipple, uWhite, uBloom, uHeart, uKeep, uYaw;
        uniform vec2 uLand;
        uniform vec3 uEspresso, uEdge, uCrema, uCremaLight, uMilk;
        float milkiness;
        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
            mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) {
          float sum = 0., amp = .5;
          for (int i = 0; i < 4; i++) {
            sum += amp * noise(p);
            p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
            amp *= .5;
          }
          return sum;
        }
        float dot2(vec2 v) { return dot(v, v); }
        // Signed distance to a heart with its tip at the origin.
        float heart(vec2 p) {
          p.x = abs(p.x);
          if (p.y + p.x > 1.) return sqrt(dot2(p - vec2(.25, .75))) - .35355;
          return sqrt(min(dot2(p - vec2(0, 1)), dot2(p - .5 * max(p.x + p.y, 0.))))
            * sign(p.x - p.y);
        }
        // Disc coordinates turned to match the scene, so the pour stays put
        // while the cup itself turns. The result is (x, z) in scene space.
        vec2 scenePoint() {
          float c = cos(uYaw), s = sin(uYaw);
          return vec2(c * vDisc.x - s * vDisc.y, -s * vDisc.x - c * vDisc.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 q = scenePoint();
          float r = length(vDisc), d = distance(q, uLand);
          float busy = 4. * uBloom * (1. - uBloom);
          vec2 drift = vec2(fbm(q * 2.1 + uTime * .05), fbm(q * 2.1 + 9. - uTime * .04));
          // Milk spreads outwards from where the stream lands.
          float bloom = smoothstep(0., .62,
            uBloom * 2.6 - d + (drift.x - .5) * 1.7 * busy);
          float mottle = fbm(vDisc * 3.4 + drift * .4);
          vec3 coffee = mix(uEspresso, uEdge, smoothstep(.86, .96, r) * .85);
          vec3 crema = mix(uCrema, uCremaLight, smoothstep(.25, .75, mottle));
          crema = mix(crema, uCremaLight * 1.12, smoothstep(.84, .95, r) * .5);
          // Soft folds of milk that have not mixed in yet.
          float fold = fbm(q * 1.7 + drift * 2.6);
          float wisps = smoothstep(.47, .66, fold) * bloom * busy
            * smoothstep(1.05, .15, d) * .75;
          float landing = exp(-d * d * 34.) * uWhite;
          vec2 k = vDisc;
          float size = mix(.12, .98, uHeart);
          k = (k + (fbm(vDisc * 5.) - .5) * .02) / size;
          float shape = heart(vec2(k.x * .92, k.y + .56)) * size;
          float poured = smoothstep(.014, -.014, shape) * smoothstep(0., .12, uHeart) * uKeep;
          // Two fine crema lines folded into the heart as it is pulled through.
          float upper = smoothstep(-.34, .22, vDisc.y / size);
          float lines = smoothstep(.012, .002, abs(shape + .085 * size))
            + .7 * smoothstep(.01, .002, abs(shape + .165 * size));
          float veil = poured * (1. - .42 * lines * upper * smoothstep(.55, 1., uHeart));
          milkiness = clamp(max(veil, wisps + landing), 0., 1.);
          vec3 tone = mix(mix(coffee, crema, bloom), uMilk, milkiness);
          diffuseColor.rgb = tone * (.97 + .06 * noise(vDisc * 90.) * bloom);
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .42, milkiness);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec2 away = scenePoint() - uLand;
          float d = max(length(away), .001);
          float wave = cos(d * 34. - uTime * 8.5) * exp(-d * 3.6)
            * smoothstep(.02, .12, d) * uRipple * .17;
          vec2 slope = away / d * wave;
          normal = normalize(normal + (viewMatrix * vec4(slope.x, 0., slope.y, 0.)).xyz);
        }`,
      );
  };
  return { material, uniforms };
}

const RINGS = 56;
const SIDES = 20;

// A falling stream. It leaves the spout as a flat ribbon, narrows as it speeds
// up, and its head and tail can be anywhere between spout and cup.
export function buildStream() {
  const geometry = new T.BufferGeometry();
  const count = (RINGS + 1) * (SIDES + 1);
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const normal = new T.BufferAttribute(new Float32Array(count * 3), 3);
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  const index: number[] = [];
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j,
        b = a + SIDES + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  geometry.setIndex(index);

  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  function update(
    from: T.Vector3,
    to: T.Vector3,
    tail: number,
    head: number,
    radius: number,
    time: number,
  ) {
    const dx = to.x - from.x,
      dz = to.z - from.z,
      drop = from.y - to.y;
    const reach = Math.hypot(dx, dz);
    // Horizontal direction of travel; a straight drop can use any.
    const hx = reach > 0.001 ? dx / reach : 1,
      hz = reach > 0.001 ? dz / reach : 0;
    for (let i = 0; i <= RINGS; i++) {
      const u = tail + ((head - tail) * i) / RINGS;
      const cx = from.x + dx * u,
        cy = from.y - drop * (0.24 * u + 0.76 * u * u),
        cz = from.z + dz * u;
      const down = drop * (0.24 + 1.52 * u),
        speed = Math.hypot(reach, down) || 1;
      // Normal within the plane of the fall.
      const nx = down / speed,
        ny = reach / speed;
      let r = radius * Math.sqrt(0.6 / (0.6 + 1.52 * u));
      r *=
        1 +
        u *
          (0.05 * Math.sin(u * 19 - time * 11) +
            0.035 * Math.sin(u * 31 - time * 17));
      // It gathers from a thin film on the lip.
      if (tail === 0) r *= 0.5 + 0.5 * smooth(u / 0.16);
      if (head < 1) r *= Math.sqrt(Math.min(1, (head - u) / 0.07));
      else r *= 1 + 0.75 * smooth((u - 0.955) / 0.045);
      if (tail > 0) r *= Math.sqrt(Math.min(1, (u - tail) / 0.16));
      const round = smooth(u / 0.42);
      const wide = r * (1.4 - 0.4 * round),
        thin = r * (0.62 + 0.38 * round);
      for (let j = 0; j <= SIDES; j++) {
        const angle = (j / SIDES) * Math.PI * 2,
          c = Math.cos(angle),
          s = Math.sin(angle);
        const at = i * (SIDES + 1) + j;
        position.setXYZ(
          at,
          cx + c * thin * nx * hx - s * wide * hz,
          cy + c * thin * ny,
          cz + c * thin * nx * hz + s * wide * hx,
        );
        const a = c * wide,
          b = s * thin,
          l = Math.hypot(a, b) || 1;
        normal.setXYZ(
          at,
          (a * nx * hx - b * hz) / l,
          (a * ny) / l,
          (a * nx * hz + b * hx) / l,
        );
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
  return { geometry, update };
}

const HEIGHT = 1.28;
const jugRadius = (h: number) => {
  const flare = Math.min(1, Math.max(0, (h - 0.88) / 0.4));
  return (
    0.4 +
    0.13 * Math.exp(-(((h - 0.38) / 0.4) ** 2)) +
    0.06 * flare * flare * (3 - 2 * flare)
  );
};
const LIP = 0.17;

// A steel milk jug whose origin is its pouring lip, so tilting it keeps the
// stream attached.
export function buildJug(dairy: T.Material, room: T.Texture) {
  const jug = new T.Group();
  jug.rotation.order = "YZX";
  const steel = new T.MeshStandardMaterial({
    color: "#d8d1c7",
    metalness: 1,
    roughness: 0.27,
    envMap: room,
    envMapIntensity: 1.15,
    side: T.DoubleSide,
  });
  const profile: T.Vector2[] = [
    new T.Vector2(0, 0),
    new T.Vector2(jugRadius(0) - 0.05, 0),
    new T.Vector2(jugRadius(0) - 0.012, 0.014),
  ];
  for (let i = 0; i <= 44; i++) {
    const h = 0.05 + ((HEIGHT - 0.05) * i) / 44;
    profile.push(new T.Vector2(jugRadius(h), h));
  }
  // Fold the rim back so the wall has a visible edge.
  profile.push(new T.Vector2(jugRadius(HEIGHT) - 0.012, HEIGHT + 0.012));
  for (let i = 0; i <= 20; i++) {
    const h = HEIGHT - ((HEIGHT - 0.06) * i) / 20;
    profile.push(new T.Vector2(jugRadius(h) - 0.024, h));
  }
  profile.push(new T.Vector2(0, 0.05));
  const shell = new T.LatheGeometry(profile, 128, Math.PI / 2);
  const points = shell.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const angle = Math.atan2(z, -x);
    const rise = Math.max(0, (y - 0.72) / (HEIGHT - 0.72));
    const pull = LIP * rise * rise * Math.exp(-((angle / 0.36) ** 2));
    points.setX(i, x - pull);
    points.setY(i, y + pull * 0.22);
  }
  shell.computeVertexNormals();
  // The seam sits behind the handle; share its normals so it does not crease.
  const normals = shell.attributes.normal;
  const last = points.count - profile.length;
  const first = new T.Vector3(),
    second = new T.Vector3();
  for (let i = 0; i < profile.length; i++) {
    first.fromBufferAttribute(normals, i);
    second.fromBufferAttribute(normals, last + i);
    first.add(second).normalize();
    normals.setXYZ(i, first.x, first.y, first.z);
    normals.setXYZ(last + i, first.x, first.y, first.z);
  }
  const body = new T.Mesh(shell, steel);
  const grip = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0.41, 1.1],
          [0.62, 1.16],
          [0.83, 1.06],
          [0.87, 0.78],
          [0.76, 0.46],
          [0.51, 0.27],
        ].map(([x, y]) => new T.Vector3(x, y, 0)),
      ),
      48,
      0.045,
      14,
    ),
    steel,
  );
  grip.scale.z = 1.5;
  // Milk lies level with the lip however far the jug leans; the part of the
  // sheet outside the wall is discarded.
  const milk = (dairy as T.MeshStandardMaterial).clone();
  milk.side = T.DoubleSide;
  const inverse = { value: new T.Matrix4() };
  milk.onBeforeCompile = (shader) => {
    shader.uniforms.uJug = inverse;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform mat4 uJug;\nvarying vec3 vJug;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvJug = (uJug * modelMatrix * vec4(position, 1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vJug;")
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        float wall = .372 + .13 * exp(-pow((vJug.y - .38) / .4, 2.))
          + .06 * smoothstep(.88, 1.28, vJug.y);
        float lean = max(0., (vJug.y - .72) / .56);
        wall += ${LIP} * lean * lean * exp(-pow(atan(vJug.z, -vJug.x) / .36, 2.));
        if (length(vJug.xz) > wall || vJug.y > 1.3 || vJug.y < .05) discard;`,
      );
  };
  const sheet = new T.Mesh(new T.PlaneGeometry(4, 4), milk);
  sheet.rotation.x = -Math.PI / 2;
  const inner = new T.Group();
  inner.position.set(jugRadius(HEIGHT) + LIP - 0.01, -HEIGHT - LIP * 0.22, 0);
  inner.add(body, grip);
  jug.add(inner);
  const group = new T.Group();
  group.add(jug, sheet);
  return {
    group,
    pose(
      lip: T.Vector3,
      tilt: number,
      turn: number,
      fill: number,
      size: number,
    ) {
      jug.scale.setScalar(size);
      jug.position.copy(lip);
      jug.rotation.set(0, turn, tilt);
      sheet.position.set(lip.x, lip.y + fill, lip.z);
      group.updateWorldMatrix(true, true);
      inverse.value.copy(inner.matrixWorld).invert();
    },
  };
}
