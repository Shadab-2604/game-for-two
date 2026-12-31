import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The museum is an interior with its own floor, lighting and camera bounds.
export function museum(parent, tools, names) {
  const { group, box, cyl, ball, beam, glow, sign, lantern, blob } = tools;
  const hall = group(parent, -12, 0, -2),
    shell = group(hall);
  const brass = 0xe2a359,
    plum = 0x462740,
    oak = 0x542334,
    wine = 0x802f56,
    gilt = "!#ffc988",
    light = "!#ffebbc";
  let seed = 25;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function surface(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map });
  }
  const boards = surface(1024, 2048, (c) => {
    c.fillStyle = "#2d1526";
    c.fillRect(0, 0, 1024, 2048);
    for (let i = 0; i < 32; i++)
      for (let j = -1; j < 9; j++) {
        const x = i * 32,
          y = j * 256 + (i % 3) * 85;
        c.fillStyle =
          "hsl(" + (10 + rand() * 10) + " 34% " + (20 + rand() * 9) + "%)";
        c.fillRect(x, y, 31, 255);
        for (let k = 0; k < 50; k++) {
          c.fillStyle = rand() < 0.5 ? "#ffc88b12" : "#27051421";
          c.fillRect(x + rand() * 30, y + rand() * 180, 1, rand() * 75);
        }
      }
  });
  box(shell, boards, 0, 0.035, -6, 12, 0.12, 24);
  box(shell, wine, 0, 0.107, -6, 3.65, 0.02, 23.8);
  for (let s of [-1, 1]) {
    for (let x of [1.53, 1.64])
      box(shell, brass, x * s, 0.122, -6, 0.033, 0.012, 23.8);
    for (let j = -17; j < 6; j++)
      box(shell, brass, 1.32 * s, 0.124, j, 0.11, 0.01, 0.11).rotation.y =
        0.785;
  }
  const overhead = surface(512, 1024, (c) => {
    c.fillStyle = "#241e43";
    c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rand() > 0.42 ? "#eed7ad" : "#ae89ee";
      c.fillRect(
        rand() * 512,
        rand() * 1024,
        rand() * 2 + 0.6,
        rand() * 2 + 0.6,
      );
    }
  });
  box(shell, overhead, 0, 7.45, -6, 12, 0.16, 24);
  for (let s of [-1, 1]) {
    box(shell, oak, 6.1 * s, 3.7, -6, 0.22, 7.5, 24);
    for (let y of [0.25, 1, 1.11, 4.35, 4.54, 5.4, 7.2])
      box(shell, y === 4.54 ? gilt : brass, 5.98 * s, y, -6, 0.12, 0.062, 24);
    for (let j = 0; j < 24; j++)
      box(shell, plum, 5.965 * s, 0.58, 5.5 - j, 0.1, 0.66, 0.91);
  }
  for (let z of [-18, 6]) {
    box(shell, oak, 0, 3.7, z, 12, 7.45, 0.21);
    for (let y of [0.3, 1, 4.5, 5.8, 7.2])
      box(shell, brass, 0, y, z === 6 ? 5.85 : -17.85, 12, 0.07, 0.1);
  }
  for (let i = 0; i <= 6; i++) {
    const z = 6 - i * 4;
    for (let s of [-1, 1]) {
      cyl(shell, plum, 5.66 * s, 2.45, z, 0.21, 4.9, 12);
      for (let y of [0.34, 0.63, 4.12, 4.4])
        cyl(shell, brass, 5.66 * s, y, z, 0.3, 0.12, 12);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 16,
          b = ((j + 1) * Math.PI) / 16;
        beam(
          shell,
          brass,
          [s * 5.66 * Math.cos(a), 4.45 + 2.74 * Math.sin(a), z],
          [s * 5.66 * Math.cos(b), 4.45 + 2.74 * Math.sin(b), z],
          0.074,
        );
      }
      if (i > 0 && i < 6) {
        lantern(shell, 5.36 * s, 3.68, z, 0.16);
        glow(hall, 5.3 * s, 3.68, z, 1.22);
      }
    }
    if (i % 2 === 1) {
      cyl(shell, brass, 0, 6.48, z, 0.035, 1.62);
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5,
          x = Math.cos(a) * 0.8,
          v = Math.sin(a) * 0.8;
        beam(shell, brass, [0, 5.8, z], [x, 5.21, z + v], 0.026);
        ball(shell, light, x, 5.21, z + v, 0.078, 0.16, 0.078);
      }
      ball(shell, gilt, 0, 5.36, z, 0.19, 0.34, 0.19);
      glow(hall, 0, 5.36, z, 2.8);
    }
  }
  sign(shell, names.join("   &   "), 0, 5.06, -17.72, 5.4, 0.98);
  sign(shell, "Midnight Isle", 0, 4.9, 5.7, 5, 1).rotation.y = Math.PI;
  for (let s of [-1, 1]) {
    for (let z of [-16.95, 5.15]) {
      cyl(shell, brass, 4.82 * s, 0.56, z, 0.44, 1, 12, 1.3);
      for (let j = 0; j < 16; j++)
        blob(
          shell,
          [0xf787a0, 0xffb6aa, 0x985882, 0x42786a][j % 4],
          4.82 * s + 0.52 * Math.cos(j * 2.4),
          1.1 + rand() * 0.9,
          z + 0.5 * Math.sin(j * 2.4),
          0.29,
        );
    }
  }
  // Alternate between the long walls and the end wall so even a small album fills the room.
  const locations = [
    [0, -17.72, 0],
    [-5.92, 0, 1.571],
    [5.92, 0, -1.571],
  ];
  for (let z of [-4, -8, -12, -16, 4])
    for (let s of [-1, 1]) locations.push([5.92 * s, z, (-s * Math.PI) / 2]);
  locations.push([-3.43, -17.72, 0], [3.43, -17.72, 0]);
  const slots = locations.map(([x, z, yaw], i) => {
    const g = group(shell, x, 2.62, z);
    g.rotation.y = yaw;
    box(g, plum, 0, 0, 0, 3.28, 3.03, 0.12);
    box(g, brass, 0, 0, 0.09, 3.06, 2.82, 0.15);
    box(g, gilt, 0, 0, 0.18, 2.92, 2.68, 0.026);
    box(g, 0xffe5c9, 0, 0, 0.21, 2.84, 2.6, 0.037);
    box(g, brass, 0, 1.64, 0.38, 1.12, 0.09, 0.21);
    box(g, light, 0, 1.58, 0.38, 1.05, 0.057, 0.15);
    const panel = group(hall, x, 2.62, z);
    panel.rotation.y = yaw;
    const m = new T.Mesh(
      new T.PlaneGeometry(2.64, 2.41),
      new T.MeshBasicMaterial({ color: 0x46203a }),
    );
    m.position.z = 0.245;
    panel.add(m);
    m.userData.photo = i;
    const label = sign(
      panel,
      "Nº  " + String(i + 1).padStart(2, "0"),
      0,
      -1.65,
      0.17,
      0.8,
      0.31,
    );
    const point = new T.Vector3(x, 2.62, z).addScaledVector(
      new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
      0.25,
    );
    return { m, point, yaw, label };
  });
  // Bake the architecture into a handful of draw calls.
  shell.updateMatrix();
  shell.updateMatrixWorld(true);
  const batches = new Map();
  shell.traverse((o) => {
    if (!o.isMesh) return;
    const list = batches.get(o.material) || [];
    const geo = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    list.push(geo);
    batches.set(o.material, list);
  });
  for (const [m, gs] of batches) {
    hall.add(new T.Mesh(mergeGeometries(gs), m));
    gs.forEach((g) => g.dispose());
  }
  hall.remove(shell);
  const art = surface(512, 480, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 480);
    grad.addColorStop(0, "#251634");
    grad.addColorStop(1, "#af5369");
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 480);
    c.fillStyle = "#ffdfae";
    c.beginPath();
    c.arc(258, 201, 74, 0, 7);
    c.fill();
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ["#753758", "#53304c", "#291937"][k];
      c.beginPath();
      c.moveTo(0, 480);
      for (let x = 0; x <= 512; x++)
        c.lineTo(
          x,
          293 + 49 * k + Math.sin(x * 0.012 + k * 4) * 47 + rand() * 7,
        );
      c.lineTo(512, 480);
      c.fill();
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = "#fff1c0";
      c.fillRect(rand() * 512, rand() * 187, 2, 2);
    }
  });
  let current = "",
    disposed = false;
  function hang(photos) {
    const key = photos.join("|") || "sample";
    if (current === key) return;
    current = key;
    slots.forEach(({ m, label }, i) => {
      const url =
        photos[i] || (!photos.length && i % 3 === 0 ? "/isle.webp" : "");
      label.visible = !!photos[i];
      if (m.userData.src === url) return;
      m.userData.src = url;
      if (m.material.map && m.material.map !== art.map)
        m.material.map.dispose();
      m.material.color.set(0xffffff);
      m.material.map = art.map;
      m.material.needsUpdate = true;
      m.scale.set(1, 1, 1);
      if (!url) return;
      new T.TextureLoader().load(url, (tex) => {
        if (disposed || url !== m.userData.src) {
          tex.dispose();
          return;
        }
        tex.colorSpace = T.SRGBColorSpace;
        const r = tex.image.width / tex.image.height / (2.64 / 2.41);
        m.scale.set(Math.min(1, r), Math.min(1, 1 / r), 1);
        m.material.map = tex;
        m.material.needsUpdate = true;
      });
    });
  }
  return {
    hall,
    slots,
    hang,
    dispose() {
      disposed = true;
      art.dispose();
      art.map.dispose();
    },
  };
}
