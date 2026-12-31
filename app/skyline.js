import * as T from "three";
const { sin, cos, PI } = Math;
function heart(t) {
  return [
    sin(t) ** 3,
    (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16,
  ];
}

export function landmarks(
  sites,
  { box, cyl, beam, ball, lantern, string, sign },
) {
  const gold = "!#ffcf7a",
    pearl = "!#fff1bd",
    pink = "!#ff749d",
    slate = 0x353364,
    trim = 0xe2a567;
  const plaza = sites[5],
    port = sites[6],
    castle = sites[7];
  for (let k = 0; k < 64; k++) {
    const [x, y] = heart((k * PI) / 32);
    ball(plaza, k % 4 ? pink : pearl, x * 3.65, 0.13, -y * 3.45, 0.094);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (1.45 + i * 0.92);
      cyl(plaza, slate, x, 0.51, -2.2, 0.24, 0.94, 12);
      cyl(plaza, trim, x, 0.95, -2.2, 0.26, 0.14, 12);
      cyl(plaza, i % 2 ? gold : pink, x, 1.06, -2.2, 0.19, 0.1);
    }
    for (let i = 0; i < 6; i++) lantern(port, s * 2.2, 0.38, -2 + i, 0.19);
    box(port, trim, s * 2, 0.115, 0.4, 0.07, 0.04, 5.6);
  }
  sign(plaza, "Heart Plaza", 0, 1.48, -3.8, 3.9, 0.76);
  box(port, 0x784347, 0, 0.085, 0.4, 4.3, 0.06, 5.6);
  sign(port, "Sky tours", 0, 0.9, 1.24, 2.4, 0.54);
  const ivory = 0xffceb5,
    roof = 0x4857a5,
    lilac = 0xb294ce;
  function tower(x, z, r, h, cap) {
    cyl(castle, ivory, x, h / 2, z, r, h, 12, 0.9);
    for (const y of [0.45, h * 0.56, h - 0.29, h])
      cyl(castle, y === h ? trim : lilac, x, y, z, r * 1.08, 0.22, 12);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      for (const y of [h * 0.35, h * 0.77]) {
        const pane = box(
          castle,
          i % 2 ? gold : pearl,
          x + 0.94 * r * sin(a),
          y,
          z + 0.94 * r * cos(a),
          0.29 * r,
          0.81,
          0.11,
        );
        pane.rotation.y = a;
      }
      box(
        castle,
        ivory,
        x + r * sin(a),
        h + 0.18,
        z + r * cos(a),
        0.35,
        0.45,
        0.35,
      );
    }
    cyl(castle, roof, x, h + cap / 2, z, 1.27 * r, cap, 16, 0.025);
    for (let n = 0; n < 3; n++)
      cyl(
        castle,
        n ? trim : slate,
        x,
        h + cap * 0.23 * n,
        z,
        1.31 * r * (1 - n * 0.224),
        0.11,
        16,
      );
    cyl(castle, trim, x, h + cap + 0.42, z, 0.045, 1);
    ball(castle, pearl, x, h + cap + 0.95, z, 0.115);
    box(castle, 0xe14376, x + 0.43, h + cap + 0.6, z, 0.86, 0.39, 0.075);
  }
  tower(0, -5, 1.66, 10.9, 5.3);
  for (const s of [-1, 1]) {
    tower(s * 2.56, -4.35, 1.14, 8, 4.3);
    tower(s * 5.08, -2.52, 1.13, 5.3, 3.55);
    tower(s * 1.99, -1.66, 0.8, 5.7, 2.65);
    box(castle, ivory, s * 3.81, 1.98, -2.47, 3.5, 4, 0.92);
    for (let j = 0; j < 5; j++)
      box(castle, ivory, s * (2.58 + j * 0.57), 4.21, -2.47, 0.34, 0.56, 0.88);
    for (const x of [3.15, 3.85])
      box(castle, gold, s * x, 2.32, -1.97, 0.32, 1.45, 0.12);
    for (let k = 0; k < 6; k++) lantern(castle, s * 1.85, 0.42, k - 0.25, 0.21);
    string(castle, s > 0 ? 2 : -5.2, 4.2, -1.68, 3.2);
  }
  box(castle, 0x9c305c, 0, 0.1, 1.9, 3.45, 0.05, 7.9);
  box(castle, ivory, 0, 5.45, -3.5, 4.2, 4.3, 1.55);
  box(castle, trim, 0, 7.58, -3.5, 4.5, 0.18, 1.72);
  for (let k = 0; k < 20; k++) {
    const a = (k * PI) / 20,
      b = ((k + 1) * PI) / 20;
    beam(
      castle,
      gold,
      [1.4 * cos(a), 2.48 + 1.4 * sin(a), -1.52],
      [1.4 * cos(b), 2.48 + 1.4 * sin(b), -1.52],
      0.104,
    );
  }
  for (let i = 0; i < 32; i++) {
    const [x, y] = heart((i * PI) / 16);
    ball(castle, i % 4 ? pink : pearl, x * 0.88, 5.78 + y * 0.84, -2.62, 0.105);
  }
}

export function makeBalloon(
  outdoors,
  { group, box, cyl, beam, ball, batch, mesh },
) {
  const craft = group(outdoors),
    g = new T.Group(),
    gold = "!#ffd485",
    plum = 0x622b50;
  box(g, 0x8b4934, 0, 0.2, 0, 2.84, 0.22, 1.9);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      box(
        g,
        i % 2 ? 0xb46444 : 0xc17d4c,
        0,
        0.38 + i * 0.16,
        0.87 * s,
        2.8,
        0.15,
        0.13,
      );
      box(
        g,
        i % 2 ? 0xb46444 : 0xc17d4c,
        1.34 * s,
        0.38 + i * 0.16,
        0,
        0.13,
        0.15,
        1.8,
      );
    }
    box(g, plum, 0, 1.16, 0.87 * s, 2.9, 0.2, 0.18);
    box(g, gold, 0, 1.2, 0.97 * s, 2.86, 0.045, 0.03);
    box(g, plum, 1.34 * s, 1.16, 0, 0.2, 0.2, 1.8);
    for (const z of [-1, 1]) {
      beam(
        g,
        plum,
        [1.32 * s, 0.24, z * 0.84],
        [1.32 * s, 3.43, z * 0.84],
        0.06,
      );
      beam(
        g,
        gold,
        [1.32 * s, 3.43, z * 0.84],
        [0.94 * s, 4.22, z * 0.65],
        0.042,
      );
      ball(g, gold, s * 1.33, 3.44, z * 0.84, 0.14);
    }
  }
  cyl(g, plum, 0, 3.42, 0, 0.5, 0.38);
  cyl(g, gold, 0, 3.89, 0, 0.24, 0.62, 12, 1.5);
  const profile = [
    [1.2, 4.2],
    [1.67, 5.3],
    [3.27, 7.4],
    [3.9, 9.45],
    [3.78, 10.66],
    [3.2, 12],
    [2.12, 12.88],
    [0.98, 13.26],
    [0, 13.32],
  ].map(([x, y]) => new T.Vector2(x, y));
  for (let k = 0; k < 16; k++) {
    const a = (k * PI) / 8;
    mesh(
      g,
      new T.LatheGeometry(profile, 4, a, PI / 8),
      [0xf34269, 0xffca8c, 0xb93364, 0xffdf9b][k % 4],
      0,
      0,
      0,
    );
    for (let j = 1; j < profile.length; j++) {
      const v = profile[j - 1],
        u = profile[j];
      beam(
        g,
        0xad5947,
        [v.x * sin(a), v.y, v.x * cos(a)],
        [u.x * sin(a), u.y, u.x * cos(a)],
        0.026,
      );
    }
    for (let j = 0; j < 5; j++) {
      const angle = a + (j * PI) / 40;
      ball(
        g,
        gold,
        3.95 * sin(angle),
        9.48 - 0.44 * sin((j * PI) / 5),
        3.95 * cos(angle),
        0.067,
      );
    }
  }
  cyl(g, plum, 0, 4.31, 0, 1.34, 0.34, 24);
  cyl(g, gold, 0, 4.48, 0, 1.37, 0.08, 24);
  batch(g, craft);
  return craft;
}
export function flightPosition(target, elapsed) {
  const t = Math.min(1, Math.max(0, elapsed / 9)),
    ease = t * t * (3 - 2 * t);
  return target.set(
    24 - 24 * ease + ease * 4 * sin(elapsed * 0.084),
    ease * (28 + 0.58 * sin(elapsed * 0.86)),
    15 + ease * 12,
  );
}

// Reuse the same point buffers for every volley.
export function heartShow(outdoors, points) {
  const origin = new T.Vector3();
  const sparks = Array.from({ length: 5 }, (_, i) => {
    const arr = [];
    for (let j = 0; j < 384; j++) {
      const [x, y] = heart((2 * PI * j) / 384);
      const r = 1 + 0.022 * sin(j * 13.4);
      arr.push(x * r, y * r, 0.06 * cos(j * 7.3));
    }
    const cloud = points(
      outdoors,
      arr,
      [0xff5284, 0xffcf80, 0xff6095, 0xffeee0, 0xff5492][i],
      0.128,
    );
    const tail = points(
      outdoors,
      Array.from({ length: 54 }, (_, k) => (k % 3 === 1 ? -k * 0.037 : 0)),
      0xffdfa4,
      0.096,
    );
    cloud.visible = tail.visible = false;
    return { cloud, tail };
  });
  let active = false;
  return (event, stamp) => {
    const age = event ? (stamp - event.at) / 1000 : Infinity;
    if (age >= 13 && !active) return;
    active = age < 13;
    const air = !!event?.flightAt;
    if (air) flightPosition(origin, (stamp - event.flightAt) / 1000);
    else origin.set(-24, 0, 15);
    sparks.forEach(({ cloud, tail }, i) => {
      const delay = age - i * 0.64;
      const t = delay % 3.48;
      tail.visible = delay >= 0 && age < 13 && t < 0.65;
      cloud.visible = delay >= 0 && age < 13 && t >= 0.65 && t < 3.05;
      if (!tail.visible && !cloud.visible) return;
      const x = origin.x + [0, -1, 1, -0.65, 0.65][i] * 4.2;
      const z = origin.z - (air ? 18 : 7) - i * 0.65;
      const y =
        (air ? Math.max(6.5, origin.y - 5.3) : 9) + [1, -1.6, -0.4, 2.2, 3][i];
      if (tail.visible) tail.position.set(x, y - (0.65 - t) * 13, z);
      else {
        const a = t - 0.65;
        cloud.position.set(x, y - 0.37 * a * a, z);
        cloud.scale.setScalar(
          (air ? 3.4 : 2.46) * (i ? 0.77 : 1) * (1 - Math.exp(-a * 6)),
        );
        cloud.material.opacity = Math.min(1, (2.4 - a) * 0.85);
      }
    });
  };
}
