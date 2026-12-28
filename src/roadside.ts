import { Wall } from "./buildings";
import { inBoundary, nearestOnLine, type Point } from "./geo";
import { addSpeedCamera, SPEED_CAMERA } from "./madonnina";
import { Prop } from "./monuments";
import type { Navigation } from "./navigation";
import type { Signs } from "./shops";
import type { At } from "./street";
import { elevation } from "./terrain";
import type { WorldData } from "./types";

/** OSM camera nodes often lie on the centreline: keep their housings off the road. */
export function roadsideFixtures(data: WorldData, nav: Navigation) {
  const taken: Point[] = [];
  return (data.roadside ?? []).flatMap((fixture) => {
    if (
      fixture.kind === "camera" &&
      Math.hypot(
        fixture.point[0] - SPEED_CAMERA[0],
        fixture.point[1] - SPEED_CAMERA[1],
      ) < 5
    )
      return [];
    const near = nav
      .segmentsNear(fixture.point)
      .map(({ line, half }) => ({
        line,
        half,
        ...nearestOnLine(fixture.point, line),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!near || near.distance > 20) return [];
    const [a, b] = near.line;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.01) return [];
    const dir: Point = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const options = [-1, 1]
      .flatMap((side) =>
        [1, 2, 3].map((gap) => ({
          point: [
            near.point[0] - dir[1] * side * (near.half + gap),
            near.point[1] + dir[0] * side * (near.half + gap),
          ] as Point,
          heading: Math.atan2(-dir[0] * side, -dir[1] * side),
        })),
      )
      .sort(
        (a, b) =>
          Math.hypot(
            a.point[0] - fixture.point[0],
            a.point[1] - fixture.point[1],
          ) -
          Math.hypot(
            b.point[0] - fixture.point[0],
            b.point[1] - fixture.point[1],
          ),
      );
    const pose = options.find(
      ({ point }) =>
        inBoundary(point, data.boundary) &&
        nav.isFree(point, 0.45) &&
        nav.roadClearance(point) > 0.5 &&
        taken.every((p) => Math.hypot(p[0] - point[0], p[1] - point[1]) > 1),
    );
    if (pose) taken.push(pose.point);
    return pose ? [{ ...fixture, ...pose }] : [];
  });
}

export function addRoadside(
  data: WorldData,
  at: At,
  nav: Navigation,
  signs: Signs,
) {
  const fixtures = roadsideFixtures(data, nav);
  for (const { point, heading, kind, limit } of fixtures) {
    if (kind === "camera") addSpeedCamera(at, nav, point, heading);
    const m = new Prop(at(point), point, heading, "detail");
    const y = kind === "camera" ? 2.8 : 2.1;
    if (kind === "camera" && !limit) continue;
    m.bar([0, 0, -0.08], [0, y + 0.3, -0.08], 0.04, 0.04, "#979d9f", 6);
    if (kind === "give_way") {
      m.slab(
        [
          [-0.48, y + 0.35],
          [0, y - 0.48],
          [0.48, y + 0.35],
        ],
        0,
        0.04,
        "#c7352d",
      );
      m.slab(
        [
          [-0.34, y + 0.27],
          [0, y - 0.32],
          [0.34, y + 0.27],
        ],
        0.04,
        0.05,
        "#f5f3e8",
      );
    } else {
      m.bar(
        [0, y, 0],
        [0, y, 0.04],
        0.43,
        0.43,
        "#c7352d",
        kind === "stop" ? 8 : 24,
      );
      if (kind === "camera")
        m.bar([0, y, 0.04], [0, y, 0.05], 0.34, 0.34, "#f5f3e8", 24);
      const wall = new Wall(m.spot(0.4, 0.06), m.spot(-0.4, 0.06), at(point));
      signs.add(
        kind === "stop" ? "STOP" : String(limit),
        wall,
        0.4,
        y - 0.16,
        0.64,
        elevation(point),
        kind === "stop" ? "#c7352d" : "#f5f3e8",
        0.01,
        0.3,
      );
    }
    if (kind !== "camera") nav.addObstacle(point, 0.12);
  }
  return fixtures;
}
