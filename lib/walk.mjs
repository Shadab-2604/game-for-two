export const centers = [
  [0, 0, 8],
  [-18, 0, -7],
  [18, 0, -7],
  [-12, 0, -30],
  [13, 0, -30],
  [-24, 0, 15],
  [24, 0, 15],
  [0, 0, -51],
];
export const bridges = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [3, 4],
  [1, 2],
  [0, 5],
  [1, 5],
  [0, 6],
  [2, 6],
  [3, 7],
  [4, 7],
];
// Zone 1 is the museum interior, zone 5 its outdoor landing.
export const siteOf = (p) => (p === 5 ? 1 : p >= 6 ? p - 1 : p);
export const outdoorZone = (i) => (i === 1 ? 5 : i >= 5 ? i + 1 : i);
export const centerOf = (p) => (p === 1 ? [-12, 0, -2] : centers[siteOf(p)]);
export const destinations = [
  "Entrance",
  "Gallery",
  "Open Theater",
  "Dance Area",
  "Aasmani Jhula",
  "Gallery steps",
  "Heart Plaza",
  "Hot Air Balloon",
  "Moonrise Castle",
];
export function ignite(w, now) {
  w.hearts = {
    at: now,
    zone: w.zones[0],
    flightAt: w.airborne[0] ? w.flightAt : null,
  };
}
export const wish =
  "My favorite part of every year is you. Here’s to another year of holding your hand.";
export function angleAt(w, now) {
  return (
    (w.phase || 0) +
    (now - (w.speedAt || w.created)) * 0.001 * [0, 0.15, 0.25, 0.39][w.speed]
  );
}
export function nearest(x, z) {
  let min = Infinity,
    n = 0;
  centers.forEach(([a, , b], i) => {
    const d = (x - a) ** 2 + (z - b) ** 2;
    if (d < min) {
      min = d;
      n = i;
    }
  });
  // The long east-west bridge runs closer to the entrance than either landing.
  if (min > 100 && Math.abs(x) <= 18 && Math.abs(z - centers[1][2]) <= 1.46)
    n = x < 0 ? 1 : 2;
  return outdoorZone(n);
}
export function constrain(p, x, z) {
  if (p === 1)
    return [
      Math.max(-4.15, Math.min(4.15, x)),
      Math.max(-15.9, Math.min(3.5, z)),
    ];
  const [u, , v] = centerOf(p);
  x += u;
  z += v;
  let best = Infinity,
    result;
  function disc(a, b, r) {
    const dx = x - a,
      dz = z - b,
      d = Math.hypot(dx, dz);
    if (d - r >= best) return;
    best = d - r;
    const scale = d <= r ? 1 : r / d;
    result = [a + dx * scale - u, b + dz * scale - v];
  }
  for (const [a, , b] of centers) disc(a, b, 9.55);
  for (const [i, j] of bridges) {
    const [a, , b] = centers[i],
      dx = centers[j][0] - a,
      dz = centers[j][2] - b;
    const t = Math.max(
      0,
      Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)),
    );
    disc(a + t * dx, b + t * dz, 1.45);
  }
  return result;
}
export function initWorld(w) {
  w.jumps ??= [0, 0];
  w.zones ??= [w.place, w.place];
  w.airborne ??= [false, false];
  w.riders ??= [false, false];
  w.seats ??= [false, false];
  w.frames ??= [null, null];
  w.positions ??= [w.position || [0, 0], w.position || [0, 0]];
}
export function view(w, i) {
  return {
    place: w.zones[i],
    position: w.positions[i],
    riding: w.riders[i],
    flying: w.airborne[i],
    watching: w.seats[i],
    photo: w.frames[i] ?? 0,
    inspect: w.frames[i] != null,
  };
}
export function follow(w) {
  w.zones[1] = w.zones[0];
  w.positions[1] = [...w.positions[0]];
  w.airborne[1] = w.airborne[0];
  w.riders[1] = w.riders[0];
  w.seats[1] = w.seats[0];
  w.frames[1] = null;
  w.action = null;
}
export function travel(w, i, d, now = Date.now()) {
  initWorld(w);
  if (d.op === "place") {
    w.jumps[i]++;
    if (w.holdingHands) w.jumps[1]++;
  }
  let p = d.op === "place" ? d.n : w.zones[i],
    pos = [i ? 0.55 : -0.55, 0];
  if (d.op === "walk") {
    p = d.place ?? p;
    pos = constrain(p, ...d.pos);
    if (p !== 1) {
      const [a, , b] = centerOf(p),
        x = a + pos[0],
        z = b + pos[1];
      p = nearest(x, z);
      const [u, , v] = centerOf(p);
      pos = [x - u, z - v];
    }
  }
  w.zones[i] = p;
  w.positions[i] = pos;
  if (d.op === "flight" && !w.airborne.some(Boolean)) w.flightAt = now;
  w.airborne[i] = d.op === "flight" && !w.airborne[i];
  if (p === 7 && d.op !== "walk") w.positions[i] = [i ? 0.6 : -0.6, 2.5];
  if (p === 8 && d.op === "place") w.positions[i] = [i ? 0.6 : -0.6, 3.3];
  w.riders[i] = d.op === "ride" && !w.riders[i];
  w.seats[i] = d.op === "seat" && !w.seats[i];
  if (d.op === "seat" || (d.op === "place" && p === 2))
    w.positions[i] = [i ? 0.65 : -0.65, 3.5];
  w.frames[i] = null;
  w.action = null;
  if (w.holdingHands) follow(w);
  w.place = w.zones[0];
  w.position = w.positions[0];
}

// Limit a floor tap to an uninterrupted stretch of land or bridge.
export function floorTarget(zone, start, end) {
  const dx = end[0] - start[0],
    dz = end[1] - start[1];
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) * 6));
  let result = start;
  for (let i = 1; i <= count; i++) {
    const x = start[0] + (dx * i) / count,
      z = start[1] + (dz * i) / count;
    const next = constrain(zone, x, z);
    if (Math.hypot(next[0] - x, next[1] - z) > 0.001) break;
    result = next;
  }
  return result;
}
