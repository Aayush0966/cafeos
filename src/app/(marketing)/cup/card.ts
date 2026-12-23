import qrcode from "qrcode-generator";
import * as T from "three";
import { ease, lerp } from "../timing";
import type { Pose } from "./journey";
import { thrown, type buildPottery } from "./pottery";

const WIDTH = 6.97;
const HEIGHT = 13.56;
const CORNER = 1.1;
const DEPTH = 0.4;
/** The table under the card's foot. */
const TABLE = -0.5;
/** Where the phone's cappuccino is, so that it ends up in the middle of the scene. */
const DRINK = 3.866;

function outline(width: number, height: number, corner: number) {
  const side = width / 2;
  const shape = new T.Shape();
  shape.moveTo(-side + corner, 0);
  shape.absarc(side - corner, corner, corner, -Math.PI / 2, 0);
  shape.absarc(side - corner, height - corner, corner, 0, Math.PI / 2);
  shape.absarc(-side + corner, height - corner, corner, Math.PI / 2, Math.PI);
  shape.absarc(-side + corner, corner, corner, Math.PI, Math.PI * 1.5);
  return shape;
}

function print(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

/** The printed side: the café, the table and a code that opens `link`. */
function printed(link: string, font: string) {
  const code = qrcode(0, "Q");
  code.addData(link);
  code.make();
  const cells = code.getModuleCount(),
    size = 590,
    cell = size / cells;
  const middle = 550,
    centre = 1170;
  return print(1100, 2140, (context) => {
    context.fillStyle = "#3e0f1b";
    context.fillRect(0, 0, 1100, 2140);
    context.textAlign = "center";
    context.fillStyle = "#f4e9e4";
    context.font = `500 62px ${font}`;
    context.fillText("Kiln Coffee House", middle, 232);
    context.font = `300 270px ${font}`;
    context.letterSpacing = "-8px";
    context.fillText("Table 4", middle, 520);
    context.letterSpacing = "0px";
    for (const [radius, color] of [
      [468, "#c7ab82"],
      [452, "#f3ece2"],
    ] as const) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(middle, centre, radius, 0, 7);
      context.fill();
    }
    context.fillStyle = "#2a0c13";
    for (let row = 0; row < cells; row++)
      for (let column = 0; column < cells; column++)
        if (code.isDark(row, column))
          context.fillRect(
            middle - size / 2 + column * cell,
            centre - size / 2 + row * cell,
            cell + 0.6,
            cell + 0.6,
          );
    context.fillStyle = "#f4e9e4";
    context.font = `500 74px ${font}`;
    context.fillText("Scan for the menu", middle, 1840);
  });
}

/** The back: the menu, as it looks on a guest's phone. */
const screen = (menu: ImageBitmap) =>
  print(1022, 1988, (context) => {
    context.fillStyle = "#2a0c13";
    context.fillRect(0, 0, 1022, 1988);
    context.beginPath();
    context.roundRect(28, 28, 966, 1932, 133);
    context.clip();
    context.drawImage(menu, 28, 28, 966, 1932);
  });

/** The card that stands on the table. Tipped over, it lies down as the guest's phone. */
export function buildCard(
  pottery: ReturnType<typeof buildPottery>,
  menu: ImageBitmap,
  link: string,
  font: string,
) {
  const group = new T.Group(),
    card = new T.Group();
  const thickness = DEPTH - 0.12;
  const board = new T.Mesh(
    new T.ExtrudeGeometry(outline(WIDTH - 0.1, HEIGHT - 0.1, CORNER - 0.05), {
      depth: thickness,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.06,
      bevelSegments: 4,
      curveSegments: 24,
    }).translate(0, 0.05, -thickness / 2),
    new T.MeshPhysicalMaterial({
      color: "#3a0d19",
      roughness: 0.5,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
    }),
  );
  board.castShadow = board.receiveShadow = true;

  function face(z: number, flipped: boolean, material: T.Material) {
    const geometry = new T.ShapeGeometry(
      outline(WIDTH - 0.12, HEIGHT - 0.12, CORNER - 0.06),
      24,
    ).translate(0, 0.06, 0);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const up = position.getY(i) / HEIGHT;
      uv.setXY(i, position.getX(i) / WIDTH + 0.5, flipped ? 1 - up : up);
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.position.z = z;
    return mesh;
  }
  const front = face(
    DEPTH / 2 + 0.004,
    false,
    new T.MeshPhysicalMaterial({
      map: printed(link, font),
      roughness: 0.55,
      clearcoat: 0.25,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.7,
    }),
  );
  const back = face(
    -DEPTH / 2 - 0.004,
    true,
    new T.MeshBasicMaterial({
      map: screen(menu),
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  back.renderOrder = 1;
  card.add(board, front, back);

  const foot = new T.Mesh(
    thrown(
      [
        [0, 0],
        [1.9, 0],
        [2.12, 0.05],
        [2.24, 0.2],
        [2.26, 0.55],
        [2.2, 0.86],
        [2.06, 1],
        [1.85, 1.04],
        [0, 1.04],
      ],
      120,
      128,
    ),
    pottery.material(pottery.wall(0, 0.42, 1.5, 1.2)),
  );
  foot.castShadow = foot.receiveShadow = true;
  foot.position.y = TABLE;

  const shade = new T.Mesh(
    new T.PlaneGeometry(80, 80),
    new T.ShadowMaterial({ color: "#2c1c14", opacity: 0.34 }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = TABLE;
  shade.receiveShadow = true;
  group.add(card, foot, shade);

  return {
    group,
    pose({ tip, look }: NonNullable<Pose["card"]>, time: number) {
      const loose = ease(tip, 0, 0.5),
        down = ease(tip, 0.05, 1);
      card.rotation.set(
        lerp(-0.13 + look[1] * 0.05, Math.PI / 2, down),
        lerp(-0.27 + 0.09 * Math.sin(time * 0.55) + look[0] * 0.24, 0, loose),
        0,
        "YXZ",
      );
      card.position.set(
        0,
        lerp(TABLE + 0.62, TABLE + DEPTH / 2, down) +
          Math.sin(Math.PI * tip) * 2.6,
        lerp(0, DRINK - HEIGHT / 2, down),
      );
      const size = 1 - ease(tip, 0.4, 0.86);
      foot.rotation.y = card.rotation.y;
      foot.scale.set(0.6 + 0.4 * size, 0.02 + 0.98 * size, 0.6 + 0.4 * size);
      foot.visible = tip < 0.995;
      board.castShadow = shade.visible = tip < 0.97;
    },
  };
}
