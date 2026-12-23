import Image from "next/image";
import type { CSSProperties } from "react";
import { HOURS, ORDER, PEAK, clock, money } from "./sample";

// What lies on the table in each chapter, underneath the 3D scene.

/** Where a plate sits: x, y and width, and how far away it slides in from. */
type Spot = [x: number, y: number, width: number];
type Place = { wide: Spot; tall?: Spot; from: [x: number, y: number] };

const spot = ({ wide, tall = [0, 0, 0], from }: Place) =>
  ({
    "--x": wide[0],
    "--y": wide[1],
    "--d": wide[2],
    "--tx": tall[0],
    "--ty": tall[1],
    "--td": tall[2],
    "--fx": from[0],
    "--fy": from[1],
  }) as CSSProperties;

export function Dish({ name, sizes }: { name: string; sizes: string }) {
  return (
    <Image
      src={`/dishes/${name}.webp`}
      alt=""
      width={800}
      height={800}
      sizes={sizes}
      fetchPriority="low"
    />
  );
}
const PLATE = "(max-width: 699px) 36vw, 19vw";

function Plates({ plates }: { plates: (Place & { name: string })[] }) {
  return plates.map((plate) => (
    <div
      key={plate.name}
      className={plate.tall ? "meal" : "meal wide-only"}
      style={spot(plate)}
    >
      <Dish name={plate.name} sizes={PLATE} />
    </div>
  ));
}

const ROUND_THE_PHONE: (Place & { name: string })[] = [
  {
    name: "iced-americano",
    wide: [813, 262, 226],
    tall: [26, 372, 112],
    from: [-190, -120],
  },
  {
    name: "avocado-toast",
    wide: [775, 520, 236],
    tall: [22, 506, 116],
    from: [-240, 0],
  },
  { name: "ilam-first-flush", wide: [831, 778, 226], from: [-190, 150] },
  {
    name: "almond-croissant",
    wide: [1345, 256, 232],
    tall: [364, 366, 114],
    from: [210, -120],
  },
  {
    name: "turkish-eggs",
    wide: [1383, 518, 240],
    tall: [368, 502, 118],
    from: [240, 0],
  },
  { name: "masala-chiya", wide: [1325, 776, 226], from: [190, 150] },
];
const LAST_TABLE: (Place & { name: string })[] = [
  {
    name: "almond-croissant",
    wide: [1120, 212, 196],
    tall: [330, 192, 112],
    from: [160, -150],
  },
  {
    name: "masala-chiya",
    wide: [1120, 706, 196],
    tall: [330, 580, 112],
    from: [160, 150],
  },
  { name: "iced-latte", wide: [902, 726, 172], from: [40, 200] },
  { name: "turkish-eggs", wide: [538, 726, 172], from: [-40, 200] },
  {
    name: "flat-white",
    wide: [320, 212, 196],
    tall: [60, 580, 112],
    from: [-160, -150],
  },
  {
    name: "avocado-toast",
    wide: [320, 706, 196],
    tall: [195, 632, 112],
    from: [-160, 150],
  },
  {
    name: "iced-americano",
    wide: [234, 470, 236],
    tall: [60, 192, 112],
    from: [-240, 0],
  },
];
const ON_THE_BILL: Record<string, Place> = {
  cappuccino: { wide: [270, 300, 266], tall: [116, 152, 136], from: [0, 0] },
  "almond-croissant": {
    wide: [566, 292, 266],
    tall: [270, 148, 136],
    from: [90, -160],
  },
  "masala-chiya": {
    wide: [258, 600, 246],
    tall: [112, 302, 126],
    from: [-160, 130],
  },
  "chicken-momo": {
    wide: [556, 602, 280],
    tall: [270, 303, 144],
    from: [60, 190],
  },
};

type Props = {
  /** Plates that are paid for in "They pay for their own plates". */
  paid: string[];
  pay: (id: string) => void;
  hour: number | null;
  pickHour: (hour: number | null) => void;
};

export default function Sets({ paid, pay, hour, pickHour }: Props) {
  return (
    <>
      <div className="set sun" data-set="0" aria-hidden="true">
        <Window />
      </div>
      <div className="set shelf" data-set="5" aria-hidden="true" />
      <div className="set" data-set="1">
        <Plates plates={ROUND_THE_PHONE} />
        <div className="phone">
          {/* As it is: the 3D card wears the same file, and small print needs every pixel. */}
          <Image
            unoptimized
            src="/landing/menu.webp"
            alt="The menu at Table 4 of Kiln Coffee House, open on a guest’s phone with a cappuccino chosen"
            width={975}
            height={1950}
            fetchPriority="low"
          />
        </div>
      </div>
      <div className="set" data-set="4">
        {ORDER.map(({ id, name, cost }) => (
          <button
            key={id}
            className="meal"
            style={spot(ON_THE_BILL[id])}
            aria-pressed={paid.includes(id)}
            aria-label={`${name}, ${money(cost)}`}
            onClick={() => pay(id)}
          >
            {/* The cappuccino is the 3D cup. */}
            {id !== "cappuccino" && <Dish name={id} sizes={PLATE} />}
          </button>
        ))}
      </div>
      <div className="set" data-set="6">
        <Dial hour={hour} pickHour={pickHour} />
      </div>
      <div className="set" data-set="7">
        <Image
          className="photo"
          src="/landing/kiln.webp"
          alt="Morning light over the pastry counter at Kiln, a barista making coffee and two guests by the window"
          width={1254}
          height={1254}
          sizes="(max-width: 699px) 65vw, 42vw"
          fetchPriority="low"
        />
      </div>
      <div className="set" data-set="8">
        <Plates plates={LAST_TABLE} />
      </div>
    </>
  );
}

/** Sales by hour, round a clock with the cup at its centre. */
function Dial({ hour, pickHour }: Pick<Props, "hour" | "pickHour">) {
  return (
    <svg
      className="dial"
      viewBox="-280 -280 560 560"
      role="img"
      aria-label="Sales by hour on a sample day, drawn round a clock with the cup at its centre. Sales start at 6 am, peak between 8 and 9 am and end by 10 pm."
    >
      <text y="-258">midnight</text>
      <text x="262" y="6">
        {clock(6)}
      </text>
      <text y="272">noon</text>
      <text x="-262" y="6">
        {clock(18)}
      </text>
      {HOURS.map((sales, i) => (
        <g
          key={i}
          className="hour"
          transform={`rotate(${i * 15 + 7.5})`}
          onMouseEnter={() => pickHour(i)}
          onMouseLeave={() => pickHour(null)}
        >
          <path d="M-16-122-30-246H30L16-122Z" fill="none" />
          <line
            y1="-148"
            y2={-148 - (5 + (sales / HOURS[PEAK]) * 80) * 1.16}
            pathLength="116"
            className={
              !sales
                ? "closed"
                : i === PEAK
                  ? "peak"
                  : i === hour
                    ? "picked"
                    : undefined
            }
          />
        </g>
      ))}
    </svg>
  );
}

const PANES = [620, 835, 1050, 1265].flatMap((x) =>
  [0, 1, 2].map((row) => `M${x + row * 62} ${row * 330 - 60}h190l58 300h-190z`),
);
const LEAVES = [
  "M1446 -9Q1455 47 1412 98Q1406 31 1446 -9Z",
  "M1446 -9Q1389 -5 1340 -54Q1409 -53 1446 -9Z",
  "M1390 18Q1392 77 1342 126Q1345 56 1390 18Z",
  "M1390 18Q1326 5 1280 -57Q1355 -37 1390 18Z",
  "M1333 41Q1342 95 1300 142Q1294 79 1333 41Z",
  "M1333 41Q1278 36 1242 -18Q1306 -7 1333 41Z",
  "M1274 60Q1273 111 1224 144Q1229 85 1274 60Z",
  "M1274 60Q1213 52 1168 -7Q1240 8 1274 60Z",
  "M1214 75Q1215 132 1165 178Q1169 111 1214 75Z",
  "M1214 75Q1165 63 1146 8Q1201 27 1214 75Z",
  "M1153 85Q1145 138 1091 168Q1104 107 1153 85Z",
  "M1153 85Q1100 66 1079 4Q1138 32 1153 85Z",
  "M1091 92Q1093 137 1047 161Q1050 109 1091 92Z",
  "M1091 92Q1043 74 1028 17Q1082 41 1091 92Z",
  "M1029 94Q1024 137 976 153Q986 103 1029 94Z",
  "M1029 94Q987 82 982 33Q1028 51 1029 94Z",
  "M967 91Q960 139 909 161Q921 106 967 91Z",
  "M967 91Q927 76 925 27Q970 48 967 91Z",
  "M967 91Q919 107 865 80Q923 66 967 91Z",
  "M1483 341Q1479 400 1428 448Q1437 379 1483 341Z",
  "M1483 341Q1427 313 1397 243Q1462 281 1483 341Z",
  "M1425 348Q1415 402 1360 436Q1377 374 1425 348Z",
  "M1425 348Q1375 326 1353 265Q1410 295 1425 348Z",
  "M1368 351Q1351 400 1295 422Q1319 366 1368 351Z",
  "M1368 351Q1325 330 1315 275Q1364 303 1368 351Z",
  "M1310 350Q1287 398 1227 416Q1258 361 1310 350Z",
  "M1310 350Q1262 328 1246 269Q1300 299 1310 350Z",
  "M1252 345Q1236 390 1182 405Q1205 354 1252 345Z",
  "M1252 345Q1214 318 1217 264Q1258 299 1252 345Z",
  "M1195 336Q1178 377 1127 384Q1150 339 1195 336Z",
  "M1195 336Q1157 311 1159 258Q1200 291 1195 336Z",
  "M1195 336Q1149 345 1103 314Q1157 308 1195 336Z",
];
const TWIGS =
  "M1500 -40L1446 -9L1390 18L1333 41L1274 60L1214 75L1153 85L1091 92L1029 94L967 91" +
  "M1540 330L1483 341L1425 348L1368 351L1310 350L1252 345L1195 336";

/** Morning light through a window, with a branch moving outside it. */
function Window() {
  return (
    <>
      <svg className="panes" viewBox="0 0 1440 850">
        <path d={PANES.join("")} />
      </svg>
      <svg className="leaves" viewBox="0 0 1440 850">
        <path d={LEAVES.join("")} />
        <path className="twig" d={TWIGS} />
      </svg>
    </>
  );
}
