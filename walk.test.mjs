import test from "node:test";
import assert from "node:assert/strict";
import {
  bridges,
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
      const w = { place: from === 1 ? 5 : from };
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
        assert.ok([from, to].includes(w.place === 5 ? 1 : w.place));
      }
      assert.equal(w.place, to === 1 ? 5 : to);
      assert.equal(view(w, 1).place, from === 1 ? 5 : from);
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
