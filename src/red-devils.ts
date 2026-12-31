import * as THREE from "three";

/** Pixels of the drawing for each metre of the fin. */
const SCALE = 190;
const WIDTH = 1026,
  HEIGHT = 589;
const RED = "#d3202f",
  WHITE = "#f4f2ee",
  BLACK = "#202124",
  SILVER = "#c3c8cd";
/** Where the rays start from. */
const SUN = [680, 400] as const;

/**
 * Tail of the Tornado 6-13 painted in 2025 for the 154° Gruppo of Ghedi, nose
 * on the left: rays of a rising sun and a red devil diving in an arrowhead.
 */
function paint() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d")!;
  const shape = (color: string, path: string, line = 0) => {
    g.fillStyle = color;
    g.strokeStyle = WHITE;
    g.lineWidth = line;
    const p = new Path2D(path);
    g.fill(p);
    if (line) g.stroke(p);
  };
  g.fillStyle = BLACK;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const from = (-88 * Math.PI) / 180,
    step = (130 * Math.PI) / 180 / 9;
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 2 ? RED : WHITE;
    g.beginPath();
    g.moveTo(...SUN);
    g.arc(...SUN, 900, from + i * step, from + (i + 1) * step);
    g.fill();
  }
  // Half a Tornado and half an F-35, along the sides of the arrow.
  shape(SILVER, "M476 428 L500 392 L528 268 L566 236 L580 262 L640 252 Z");
  shape(SILVER, "M480 466 L548 470 L590 532 L622 532 L630 486 L668 512 V466 Z");
  shape(BLACK, "M452 462 L738 158 L700 340 L676 408 L736 462 Z", 7);
  // The devil: wings, body and legs, tail, then the horned head.
  shape(RED, "M566 398 Q592 268 716 198 Q672 262 664 314 Q640 306 632 340 Z");
  shape(RED, "M580 410 Q640 392 702 326 Q690 384 650 404 Q640 426 600 424 Z");
  shape(
    RED,
    "M530 420 L574 372 L622 384 L648 420 L700 452 L640 446 L596 424 Z",
  );
  shape(
    RED,
    "M514 398 L530 410 L556 400 L560 428 L540 450 L508 452 L518 430 Z",
  );
  shape(RED, "M548 380 L560 402 L540 408 Z");
  shape(WHITE, "M524 424 L538 420 L534 432 Z");
  g.strokeStyle = WHITE;
  g.lineWidth = 3;
  g.stroke(new Path2D("M584 390 Q610 300 694 222 M596 408 Q650 390 690 346"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map: texture });
}

/** Both faces of a fin, given its edges at a share of its height. */
export function redDevilsTail(
  fin: (share: number) => [front: number[], back: number[]],
  thick: number,
) {
  const position: number[] = [],
    uv: number[] = [];
  const [[, base, start]] = fin(0);
  for (const side of [1, -1]) {
    const at = (along: number, share: number) => {
      const [front, back] = fin(share);
      const z = front[2] + (back[2] - front[2]) * along;
      const deep = along === 0.4 ? (thick / 2) * (1 - 0.55 * share) : 0;
      return [side * (deep + 0.012), front[1], z];
    };
    for (const [a, b] of [
      [0, 0.4],
      [0.4, 1],
    ]) {
      const [p, q, r, s] = [at(a, 0), at(b, 0), at(b, 1), at(a, 1)];
      for (const v of side > 0 ? [p, q, r, p, r, s] : [p, r, q, p, s, r]) {
        position.push(...v);
        uv.push(
          ((start - v[2]) * SCALE) / WIDTH,
          ((v[1] - base) * SCALE) / HEIGHT,
        );
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(position, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return { geometry, material: paint() };
}
