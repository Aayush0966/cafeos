import * as T from "three";
import { lerp } from "../timing";
import type { Pose } from "./journey";

const TALL = 1.86;
const BEANS = 430;

/** Two jars for the shelf, filled to what is left in stock. */
export function buildJars(room: T.Texture, bean: T.Material, milk: T.Material) {
  const group = new T.Group();
  const lathe = (points: number[][]) =>
    new T.LatheGeometry(
      points.map(([x, y]) => new T.Vector2(x, y)),
      96,
    );
  const glass = new T.MeshPhysicalMaterial({
    color: "#fffaf2",
    transparent: true,
    opacity: 0.22,
    roughness: 0.05,
    clearcoat: 1,
    envMap: room,
    envMapIntensity: 2.6,
    depthWrite: false,
  });
  const wood = new T.MeshStandardMaterial({ color: "#bd9c70", roughness: 0.8 });
  const paint = new T.MeshStandardMaterial({
    color: "#e9b23c",
    roughness: 0.5,
    emissive: "#7a4b08",
    emissiveIntensity: 0.5,
  });
  const shell = lathe([
    [0, 0],
    [0.7, 0],
    [0.8, 0.03],
    [0.84, 0.12],
    [0.84, 1.75],
    [0.8, 1.92],
    [0.72, 2.02],
    [0.72, 2.12],
  ]);
  const lid = lathe([
    [0, 0.24],
    [0.16, 0.24],
    [0.2, 0.2],
    [0.2, 0.12],
    [0.24, 0.1],
    [0.72, 0.1],
    [0.78, 0.06],
    [0.78, -0.02],
    [0.72, -0.05],
    [0, -0.05],
  ]);
  const ring = new T.TorusGeometry(0.846, 0.014, 8, 96);
  function buildJar() {
    const jar = new T.Group();
    const wall = new T.Mesh(shell, glass),
      top = new T.Mesh(lid, wood),
      reorder = new T.Mesh(ring, paint);
    wall.renderOrder = 3;
    top.position.y = 2.12;
    top.castShadow = true;
    reorder.rotation.x = Math.PI / 2;
    reorder.position.y = 0.06 + TALL * 0.32;
    jar.add(wall, top, reorder);
    group.add(jar);
    return jar;
  }
  const beanJar = buildJar(),
    milkJar = buildJar();

  // Beans against the glass and across the top, round a dark core nobody can see into.
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const half = new T.SphereGeometry(1, 14, 10);
  const halves = [-1, 1].map(() => new T.InstancedMesh(half, bean, BEANS));
  const whole = new T.Object3D(),
    part = new T.Object3D(),
    tone = new T.Color();
  whole.add(part);
  for (let i = 0; i < BEANS; i++) {
    const top = i > BEANS * 0.8,
      angle = random() * 6.283,
      far = top ? Math.sqrt(random()) * 0.64 : 0.55 + random() * 0.1;
    whole.position.set(
      Math.cos(angle) * far,
      top ? 1.27 + random() * 0.07 : 0.12 + random() * 1.16,
      Math.sin(angle) * far,
    );
    whole.rotation.set(random() * 6, random() * 6, random() * 6);
    [-1, 1].forEach((side, n) => {
      part.scale.set(0.05, 0.135, 0.078);
      part.position.set(side * 0.046, 0, 0);
      part.rotation.z = side * 0.05;
      whole.updateMatrixWorld(true);
      halves[n].setMatrixAt(i, part.matrixWorld);
      halves[n].setColorAt(i, tone.setScalar(0.38 + random() * 0.42));
    });
  }
  const core = new T.Mesh(
    new T.CylinderGeometry(0.56, 0.56, 1.2, 48),
    new T.MeshStandardMaterial({ color: "#1d0c05", roughness: 0.9 }),
  );
  core.position.y = 0.68;
  core.castShadow = true;
  beanJar.add(...halves, core);

  const pool = new T.Mesh(
    new T.CylinderGeometry(0.79, 0.79, 1, 80).translate(0, 0.5, 0),
    milk,
  );
  pool.position.y = 0.06;
  pool.castShadow = true;
  milkJar.add(pool);

  return {
    group,
    pose({ at, slide, poured }: NonNullable<Pose["jars"]>) {
      beanJar.position.x = at[0] + slide * 9;
      milkJar.position.x = at[1] + slide * 11;
      beanJar.rotation.y = slide * 2.5 + 0.4;
      milkJar.rotation.y = slide * 2.5;
      pool.scale.y = TALL * lerp(0.3, 0.2, poured);
    },
  };
}
