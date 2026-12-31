import test from "node:test";
import { Vector3 } from "three";
import { flightPosition } from "./app/skyline.js";
import assert from "node:assert/strict";
import {
  bridges,
  ignite,
  outdoorZone,
  siteOf,
  centers,
  centerOf,
  travel,
  initWorld,
  view,
  constrain,
  floorTarget,
  angleAt,
} from "./lib/walk.mjs";

for (const [a, b] of bridges)
  test("Both directions across bridge " + a + " to " + b, () => {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const w = { place: outdoorZone(from) };
      initWorld(w);
      const [x, , z] = centers[from],
        [u, , v] = centers[to];
      for (let j = 0; j <= 150; j++) {
        const px = x + ((u - x) * j) / 150,
          pz = z + ((v - z) * j) / 150;
        const [cx, , cz] = centerOf(w.place);
        travel(w, 0, { op: "walk", place: w.place, pos: [px - cx, pz - cz] });
        const [nx, , nz] = centerOf(w.place);
        assert.ok(
          Math.hypot(nx + w.position[0] - px, nz + w.position[1] - pz) < 1e-5,
        );
        assert.ok([from, to].includes(siteOf(w.place)));
      }
      assert.equal(w.place, outdoorZone(to));
      assert.equal(view(w, 1).place, outdoorZone(from));
    }
  });
test("Water stops floor taps, gallery confines visitors", () => {
  assert.ok(floorTarget(0, [0, 0], [0, -15])[1] > -10);
  assert.deepEqual(constrain(1, 50, -45), [4.15, -15.9]);
});
test("Paired travel, boarding and continuous wheel phase", () => {
  const w = { place: 0, holdingHands: true, speed: 1, created: 100 };
  travel(w, 0, { op: "place", n: 4 });
  travel(w, 0, { op: "ride" });
  assert.deepEqual(view(w, 0), view(w, 1));
  assert.ok(w.riders.every(Boolean));
  const phase = angleAt(w, 10000);
  assert.equal(
    angleAt({ ...w, speed: 3, speedAt: 10000, phase }, 10000),
    phase,
  );
  travel(w, 0, { op: "ride" });
  assert.deepEqual(w.riders, [false, false]);
});

test("Theater seats follow hand approval, independent seats survive partner travel", () => {
  const w = { place: 2, holdingHands: true };
  travel(w, 0, { op: "seat" });
  assert.deepEqual(w.seats, [true, true]);
  w.holdingHands = false;
  travel(w, 0, { op: "place", n: 4 });
  assert.deepEqual(w.seats, [false, true]);
  travel(w, 1, { op: "seat" });
  assert.equal(view(w, 1).watching, false);
});

test("Boarding together, joining mid-flight and leaving keep the shared clock", () => {
  const w = { place: 7, holdingHands: true };
  travel(w, 0, { op: "flight" }, 1000);
  assert.deepEqual(w.airborne, [true, true]);
  assert.equal(view(w, 1).flying, true);
  w.holdingHands = false;
  travel(w, 1, { op: "flight" }, 2000);
  assert.deepEqual(w.airborne, [true, false]);
  travel(w, 1, { op: "flight" }, 5000);
  assert.equal(w.flightAt, 1000);
  ignite(w, 6000);
  assert.deepEqual(w.hearts, { zone: 7, at: 6000, flightAt: 1000 });
  travel(w, 0, { op: "place", n: 8 });
  assert.deepEqual(w.airborne, [false, true]);
  travel(w, 1, { op: "place", n: 6 });
  travel(w, 0, { op: "place", n: 7 });
  travel(w, 0, { op: "flight" }, 12000);
  assert.equal(w.flightAt, 12000);
});
test("Both screens calculate the same balloon path from elapsed time", () => {
  const pos = new Vector3();
  assert.deepEqual(flightPosition(pos, 0).toArray(), [24, 0, 15]);
  let previous = 0;
  for (let i = 0; i <= 90; i++) {
    flightPosition(pos, i * 0.1);
    assert.ok(pos.y >= previous - 0.05);
    previous = pos.y;
  }
  assert.ok(pos.y > 27 && pos.y < 29);
  assert.deepEqual(pos, flightPosition(new Vector3(), 9));
});
