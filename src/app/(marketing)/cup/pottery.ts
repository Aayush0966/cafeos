import * as T from "three";

const CLAY = "#c7ab82";
const SAUCER = 1.83;

const canvas = (width: number, height: number) => {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return [element, element.getContext("2d")!] as const;
};
/** The same specks on every visit. */
const dice = (seed: number) => () =>
  (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Turns a drawn outline into a smooth thrown shape. */
export function thrown(outline: number[][], points: number, sides: number) {
  const curve = new T.CatmullRomCurve3(
    outline.map(([x, y]) => new T.Vector3(x, y, 0)),
    false,
    "centripetal",
  );
  return new T.LatheGeometry(
    curve
      .getSpacedPoints(points)
      .map((p) => new T.Vector2(Math.max(0, p.x), p.y)),
    sides,
  );
}

/** Speckled stoneware in a cobalt glaze, painted from a photo of the real thing. */
export function buildPottery(photo: ImageBitmap) {
  /** 1 fully glazed, 0 bare clay. The glaze travels round the cup in between. */
  const glaze = { value: 1 };

  function specks(
    context: CanvasRenderingContext2D,
    count: number,
    spot: (random: () => number) => void,
    random: () => number,
  ) {
    for (let i = 0; i < count; i++) {
      context.fillStyle =
        random() < 0.45 ? "rgba(74,48,26,.62)" : "rgba(255,240,212,.36)";
      context.beginPath();
      spot(random);
      context.fill();
    }
  }
  function finish(image: HTMLCanvasElement) {
    const texture = new T.CanvasTexture(image);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = T.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  }

  /** Glaze for a thrown wall, left bare between `from` and `to` (shares of the outline). */
  function wall(from: number, to: number, across: number, up: number) {
    const [image, context] = canvas(2048, 1024);
    const [tile, small] = canvas(1024, 1024);
    small.drawImage(photo, 0, 0, 1024, 1024);
    context.save();
    context.scale(across, up);
    context.fillStyle = context.createPattern(tile, "repeat")!;
    context.fillRect(0, 0, 2048 / across, 1024 / up);
    context.restore();
    const top = (1 - to) * 1024,
      height = (to - from) * 1024,
      blur = 9;
    const fade = context.createLinearGradient(
      0,
      top - blur,
      0,
      top + height + blur,
    );
    const edge = blur / (height + 2 * blur);
    fade.addColorStop(0, CLAY + "00");
    fade.addColorStop(edge, CLAY);
    fade.addColorStop(1 - edge, CLAY);
    fade.addColorStop(1, CLAY + "00");
    context.fillStyle = fade;
    context.fillRect(0, top - blur, 2048, height + 2 * blur);
    specks(
      context,
      height * 7,
      (random) =>
        context.ellipse(
          random() * 2048,
          top + random() * height,
          1 + random() * 2.6,
          0.8 + random() * 1.8,
          0,
          0,
          7,
        ),
      dice(7),
    );
    return finish(image);
  }

  /** Glaze for the saucer, seen flat, with a bare rim. */
  function saucer() {
    const [image, context] = canvas(2048, 2048);
    context.scale(2.27, 2.27);
    context.fillStyle = context.createPattern(photo, "repeat")!;
    context.fillRect(0, 0, 2048, 2048);
    context.setTransform(1, 0, 0, 1, 1024, 1024);
    const unit = 1024 / SAUCER;
    context.lineWidth = 0.075 * unit;
    context.strokeStyle = context.shadowColor = CLAY;
    context.shadowBlur = 9;
    context.beginPath();
    context.arc(0, 0, 1.815 * unit, 0, 7);
    context.stroke();
    context.shadowBlur = 0;
    specks(
      context,
      1500,
      (random) => {
        const angle = random() * 6.283,
          far = (1.78 + random() * 0.04) * unit;
        context.arc(
          Math.cos(angle) * far,
          Math.sin(angle) * far,
          1.2 + random() * 3,
          0,
          7,
        );
      },
      dice(11),
    );
    const texture = finish(image);
    texture.flipY = false;
    return texture;
  }

  function material(map: T.Texture) {
    const ceramic = new T.MeshPhysicalMaterial({
      map,
      roughness: 0.42,
      clearcoat: 0.42,
      clearcoatRoughness: 0.2,
      bumpMap: map,
      bumpScale: 0.9,
      envMapIntensity: 0.9,
    });
    ceramic.onBeforeCompile = (shader) => {
      shader.uniforms.uGlaze = glaze;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vPot;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvPot = (modelMatrix * vec4(position, 1.)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vPot;
          uniform float uGlaze;
          float bare;`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            float turn = fract(atan(vPot.x, vPot.z) / 6.2831853 + .38);
            float grain = dot(diffuseColor.rgb, vec3(.3, .59, .11));
            float edge = uGlaze * 1.06 - .03 + (grain - .12) * .05;
            bare = smoothstep(edge - .012, edge + .012, turn);
            vec3 clay = vec3(.43, .36, .285) * (.84 + .55 * clamp(grain * 2.2, 0., 1.));
            diffuseColor.rgb = mix(diffuseColor.rgb, clay, bare);
          }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, bare);",
        )
        .replace(
          "#include <lights_physical_fragment>",
          "#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - bare;",
        );
    };
    return ceramic;
  }

  function buildCup() {
    const wallOutline = [
      [0, 0.1],
      [0.5, 0.1],
      [0.56, 0.085],
      [0.6, 0.12],
      [0.66, 0.24],
      [0.84, 0.44],
      [0.98, 0.76],
      [1.045, 1.08],
      [1.062, 1.26],
      [1.05, 1.325],
      [1.01, 1.345],
      [0.972, 1.32],
      [0.962, 1.24],
      [0.95, 1.0],
      [0.87, 0.7],
      [0.7, 0.42],
      [0.45, 0.26],
      [0, 0.22],
    ];
    const saucerOutline = [
      [0, 0],
      [0.65, 0],
      [0.74, -0.02],
      [0.8, 0],
      [1.2, 0.03],
      [1.62, 0.13],
      [1.79, 0.2],
      [1.815, 0.235],
      [1.79, 0.258],
      [1.74, 0.248],
      [1.5, 0.17],
      [1.1, 0.095],
      [0.74, 0.085],
      [0, 0.08],
    ];
    // The glaze stops just short of the lip, the ninth point of the outline.
    let length = 0,
      lip = 0;
    wallOutline.forEach(([x, y], i) => {
      if (i)
        length += Math.hypot(
          x - wallOutline[i - 1][0],
          y - wallOutline[i - 1][1],
        );
      if (i === 8) lip = length;
    });
    const vessel = new T.Mesh(
      thrown(wallOutline, 180, 160),
      material(wall(lip / length - 0.004, 1, 0.9, 1.15)),
    );
    const flat = thrown(saucerOutline, 180, 160);
    const { position, uv } = flat.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(
        i,
        0.5 + position.getX(i) / (2 * SAUCER),
        0.5 + position.getZ(i) / (2 * SAUCER),
      );
    const plate = new T.Mesh(flat, material(saucer()));
    const group = new T.Group();
    group.add(vessel, plate);
    for (const part of [vessel, plate])
      part.castShadow = part.receiveShadow = true;
    return group;
  }

  return { glaze, buildCup, material, wall };
}
