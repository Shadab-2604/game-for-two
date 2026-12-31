import { landmarks, makeBalloon, flightPosition, heartShow } from "./skyline";
import { museum } from "./museum";
import { playStep } from "./sound";
import {
  constrain,
  floorTarget,
  centers,
  destinations,
  outdoorZone,
  bridges,
  centerOf,
  angleAt,
} from "../lib/walk.mjs";
import * as T from "three";
import { gsap } from "gsap";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos;
export function island(root, send, host, world, now) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  root.appendChild(renderer.domElement);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.04, 310);
  scene.fog = new T.FogExp2(0x443668, 0.024);
  const stat = new T.Group();
  scene.add(stat);
  const mat = new Map(),
    geos = new Map(),
    targets = [];
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function mesh(parent, geo, color, x, y, z) {
    if (!mat.has(color))
      mat.set(
        color,
        color.isMaterial
          ? color
          : typeof color === "string" && color.startsWith("!")
            ? new T.MeshBasicMaterial({ color: color.slice(1) })
            : new T.MeshStandardMaterial({
                color,
                roughness: 0.86,
                flatShading: true,
              }),
      );
    const m = new T.Mesh(geo, mat.get(color));
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function geo(key, f) {
    if (!geos.has(key)) geos.set(key, f());
    return geos.get(key);
  }
  function shape(g, b, c, x, y, z, w, h, d) {
    let m = mesh(g, b, c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  const box = (g, c, x, y, z, w, h, d) =>
    shape(
      g,
      geo("box", () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    );
  const ball = (g, c, x, y, z, w, h = w, d = w) =>
    shape(
      g,
      geo("ball", () => new T.SphereGeometry(1, 10, 8)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    );
  const blob = (g, c, x, y, z, w, h = w, d = w) =>
    shape(
      g,
      geo("tree", () => new T.DodecahedronGeometry(1)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    );
  const cyl = (g, c, x, y, z, r, h, n = 12, k = 1) =>
    shape(
      g,
      geo(n + "_" + k, () => new T.CylinderGeometry(k, 1, 1, n)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
    );
  function beam(g, c, a, b, r = 0.05) {
    const v = new T.Vector3(...a),
      u = new T.Vector3(...b).sub(v);
    v.addScaledVector(u, 0.5);
    const m = cyl(g, c, ...v.toArray(), r, u.length(), 8);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), u.normalize());
    return m;
  }
  let seed = 142;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gold = "!#ffce82",
    rose = "!#ff839e",
    wood = 0x7d3c47,
    dark = 0x391f42,
    brass = 0xf1a551;
  const sky = mesh(
    scene,
    new T.SphereGeometry(205, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 v; void main(){v=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 v;void main(){float a=normalize(v).y;gl_FragColor=vec4(mix(vec3(.92,.39,.55),mix(vec3(.29,.21,.53),vec3(.017,.035,.153),smoothstep(.0,.44,a)),smoothstep(-.1,.09,a)),1.);}",
    }),
    0,
    0,
    0,
  );
  scene.add(new T.HemisphereLight(0xffedf9, 0xab86ff, 1.65));
  const sun = new T.DirectionalLight(0xffd0aa, 2.1);
  sun.position.set(5, 9, 5);
  scene.add(sun);
  const back = new T.DirectionalLight(0x829fff, 2);
  back.position.set(-6, 4, -8);
  scene.add(back);
  const sea = mesh(
    scene,
    new T.PlaneGeometry(580, 580),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}",
      fragmentShader:
        "varying vec3 v;uniform float time;void main(){float f=sin(v.z*9.+sin(v.x*1.1+time)+time)*sin(v.z*18.+v.x*.8-time*.7);float s=smoothstep(.75,1.,f);gl_FragColor=vec4(mix(vec3(.045,.12,.31),vec3(.38,.32,.63),min(1.,length(v.xz)*.016)) +(s*vec3(.45,.28,.21)+.05*f)*(1.-smoothstep(60.,160.,length(v.xz))),1.);}",
    }),
    0,
    -0.63,
    0,
  );
  sea.rotation.x = -pi / 2;
  function points(parent, arr, color, size) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
    const stars = new T.Points(
      g,
      new T.PointsMaterial({
        size,
        color,
        fog: false,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    parent.add(stars);
    return stars;
  }
  const star = [];
  for (let i = 0; i < 2300; i++) {
    const a = random() * pi * 2,
      r = random() * 1.4;
    star.push(146 * cos(a) * cos(r), 146 * sin(r), 146 * sin(a) * cos(r));
  }
  points(sky, star, 0xfff1d9, 0.32);
  const grad = document.createElement("canvas");
  grad.width = grad.height = 96;
  const ctx = grad.getContext("2d"),
    fill = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  fill.addColorStop(0, "#fff");
  fill.addColorStop(0.24, "#ffffff55");
  fill.addColorStop(1, "#ffffff00");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 96, 96);
  const halo = new T.CanvasTexture(grad);
  function glow(g, x, y, z, size, color = 0xff975a) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.8,
        color,
        depthWrite: false,
      }),
    );
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    g.add(s);
    return s;
  }
  ball(
    sky,
    new T.MeshBasicMaterial({ color: 0xffe6b1, fog: false }),
    18,
    19,
    -121,
    5.2,
  );
  glow(sky, 18, 19, -121, 32);
  function lantern(g, x, y, z, r = 0.22) {
    cyl(g, gold, x, y, z, r, r * 2.5, 8);
    for (let i of [-1, 1])
      cyl(g, dark, x, y + i * r * 1.25, z, r * 0.9, r * 0.3, 8);
    cyl(g, rose, x, y - r * 1.8, z, r * 0.14, r);
  }
  function string(g, x, y, z, len) {
    let prev = [x, y, z];
    for (let i = 1; i <= 16; i++) {
      let v = [x + (len * i) / 16, y - 0.52 * sin((i * pi) / 16), z];
      beam(g, dark, prev, v, 0.023);
      ball(g, i % 3 ? gold : rose, ...v, 0.071);
      prev = v;
    }
  }
  function tree(g, x, z, s) {
    const t = group(g, x, 0, z);
    t.scale.setScalar(s);
    cyl(t, wood, 0, 1.25, 0, 0.24, 2.6, 8, 0.62);
    for (let i = 0; i < 8; i++) {
      let a = i * 2.4,
        r = i === 7 ? 0 : 1.18,
        h = 2.5 + random() * 0.8 + (i === 7 ? 0.97 : 0);
      beam(t, wood, [0, 1.35, 0], [cos(a) * r, h, sin(a) * r], 0.095);
      blob(
        t,
        [0xff9fbf, 0xdf6094, 0xad4982, 0xffb5b8][i % 4],
        cos(a) * r,
        h,
        sin(a) * r,
        1.03,
        0.88,
        1.12,
      );
    }
    lantern(t, 0.94, 1.78, 0.42, 0.14);
  }

  const sites = centers.map(([x, y, z], i) => {
    let g = group(stat, x, 0, z);
    cyl(g, 0x593955, 0, -0.72, 0, 10.8, 1.22, 40, 0.9);
    cyl(g, 0x25565b, 0, -0.12, 0, 10, 0.24, 40, 0.98);
    cyl(g, 0x8e5b72, 0, 0.01, 0, 4.8, 0.05, 48);
    cyl(g, brass, 0, 0.041, 0, 4.48, 0.024, 48);
    cyl(g, i === 3 ? 0x502b61 : 0x825366, 0, 0.061, 0, 4.4, 0.025, 48);
    for (let j = 0; j < 44; j++) {
      const a = (j * pi) / 22,
        r = 8.9 + random() * 0.9,
        u = r * cos(a),
        v = r * sin(a);
      if (
        bridges.some(([a, b]) => {
          if (a !== i && b !== i) return false;
          const [tx, , tz] = centers[a === i ? b : a];
          return (
            ((tx - x) * u + (tz - z) * v) / Math.hypot(tx - x, tz - z) >
            r - 0.55
          );
        })
      )
        continue;
      blob(
        g,
        j % 2 ? 0x185761 : 0x397661,
        u,
        0.24,
        v,
        0.6,
        0.28 + random() * 0.45,
        0.65,
      );
      for (let k = 0; k < 3; k++)
        blob(
          g,
          k % 2 ? 0xff809b : 0xffc487,
          u + random() * 0.7,
          0.64,
          v + random() * 0.5,
          0.11,
        );
      if (j % 5 === 0) lantern(g, u, 1, v);
    }
    for (let side of [-1, 1]) {
      tree(g, side * (i === 2 ? 8.5 : 7.1), -3.1, i === 2 ? 0.78 : 1.05);
      tree(g, side * 4, 7.6, 0.79);
      for (let z of [-1, 1, 3]) {
        cyl(g, wood, side * 3.75, 0.55, z, 0.1, 1.1);
        lantern(g, side * 3.75, 1.38, z);
      }
    }
    return g;
  });
  for (const [a, b] of bridges) {
    const start = new T.Vector3(...centers[a]),
      end = new T.Vector3(...centers[b]),
      mid = start.clone().lerp(end, 0.5);
    let bridge = group(stat, ...mid.toArray());
    bridge.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
    const len = start.distanceTo(end) - 9;
    for (const dir of [-1, 1]) {
      const arch = group(bridge, 0, 0, dir * (len / 2 - 2.8));
      arch.rotation.y = dir < 0 ? Math.PI : 0;
      const dest = dir < 0 ? b : a;
      for (const side of [-1, 1]) {
        cyl(arch, wood, side * 2.07, 1.9, 0, 0.13, 3.8);
        for (const h of [0.28, 2.88, 3.7])
          cyl(arch, brass, side * 2.07, h, 0, 0.19, 0.16);
        lantern(arch, side * 1.68, 2.75, 0, 0.23);
      }
      box(arch, dark, 0, 3.58, 0, 4.95, 0.32, 0.5);
      box(arch, gold, 0, 3.78, 0, 5, 0.05, 0.5);
      string(arch, -2, 3.39, 0, 4);
      sign(
        arch,
        destinations[dest === 1 ? 1 : outdoorZone(dest)],
        0,
        3.55,
        0.3,
        3.2,
        0.76,
      );
    }
    for (let z = -len / 2; z < len / 2; z += 0.5) {
      box(bridge, wood, 0, 0.02, z, 4.35, 0.12, 0.47);
      if (Math.round(z * 2) % 4 === 0)
        for (let side of [-1, 1]) {
          cyl(bridge, dark, side * 2, 0.4, z, 0.06, 0.8);
          ball(bridge, gold, side * 2, 0.86, z, 0.1);
        }
    }
  }
  function sign(g, text, x, y, z, width, height) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = Math.round((1024 * height) / width);
    const cx = c.getContext("2d");
    cx.fillStyle = "#401f3d";
    cx.fillRect(0, 0, c.width, c.height);
    cx.strokeStyle = "#f5bf74";
    cx.lineWidth = 8;
    cx.strokeRect(6, 6, c.width - 12, c.height - 12);
    cx.fillStyle = "#ffe6b8";
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.font = "italic bold " + Math.round(c.height * 0.56) + "px Georgia";
    cx.fillText(text, 512, c.height * 0.49, 934);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    return mesh(
      g,
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map: texture }),
      x,
      y,
      z,
    );
  }
  const gate = sites[0];
  for (const side of [-1, 1]) {
    const x = side * 2.25;
    cyl(gate, wood, x, 2, -1.3, 0.18, 4);
    for (const h of [0.4, 3.4, 3.9]) cyl(gate, brass, x, h, -1.3, 0.23, 0.13);
    lantern(gate, x * 0.8, 2.88, -1.25, 0.27);
    glow(scene, x * 0.8, 2.88, 6.9, 2);
  }
  box(gate, wood, 0, 3.44, -1.3, 5.6, 0.22, 0.37);
  box(gate, dark, 0, 4, -1.3, 6.1, 0.31, 0.64);
  box(gate, brass, 0, 4.18, -1.3, 6.3, 0.08, 0.68);
  sign(gate, world.names.join("  &  "), 0, 3.62, -0.92, 3.5, 0.8);
  string(gate, -2.2, 3.36, -1.2, 4.4);
  for (let i = 0; i < 3; i++)
    for (let side of [-1, 1]) {
      const x = side * (1.65 + 0.32 * i),
        z = 1 + i * 0.97;
      lantern(gate, x, 0.35, z, 0.18);
      glow(scene, x, 0.35, z + 8, 1.55);
    }

  const music = sites[2];
  // Open-air cinema. The frame and screen share a projection in the seated view.
  const screenFrame = group(scene, 18, 4.65, -11);
  box(screenFrame, dark, 0, 0, -0.22, 8.46, 4.94, 0.34);
  box(screenFrame, brass, 0, 0, -0.032, 8.16, 4.66, 0.055);
  box(screenFrame, 0x170f30, 0, 0, 0, 8, 4.5, 0.03);
  const title = sign(screenFrame, destinations[2], 0, 0, 0.04, 5.7, 1.25);
  const bars = [];
  for (let j = -8; j <= 8; j++)
    bars.push(
      box(
        screenFrame,
        j % 2 ? gold : rose,
        j * 0.23,
        -1.3,
        0.05,
        0.12,
        0.3,
        0.05,
      ),
    );
  for (const s of [-1, 1]) {
    const x = s * 5.03;
    box(music, wood, s * 3.78, 3.43, -4.28, 0.28, 6.75, 0.34);
    box(music, dark, x, 2.43, -4.24, 1.45, 4.78, 0.96);
    box(music, brass, x, 2.43, -3.73, 1.34, 4.64, 0.08);
    box(music, 0x171028, x, 2.43, -3.66, 1.26, 4.55, 0.07);
    for (const y of [1.12, 2.56, 3.86]) {
      const r = y > 3 ? 0.36 : 0.54;
      for (const [z, rad, color] of [
        [-3.59, r, rose],
        [-3.53, r * 0.9, 0x392b49],
        [-3.46, r * 0.5, dark],
        [-3.4, r * 0.32, gold],
      ])
        cyl(music, color, x, y, z, rad, 0.075, 24).rotation.x = pi / 2;
    }
    lantern(music, x, 5.16, -4, 0.25);
    const chair = group(music, s * 0.79, 0, 1.45);
    box(chair, dark, 0, 0.29, 0, 1.41, 0.5, 1.14);
    box(chair, 0xb03359, 0, 0.57, 0, 1.31, 0.26, 1.06);
    box(chair, 0xa12b53, 0, 0.99, 0.49, 1.38, 0.87, 0.24);
    box(chair, 0xee7991, 0, 1.41, 0.49, 1.38, 0.08, 0.24);
    for (const x of [-0.61, 0.61]) {
      box(chair, wood, x, 0.73, 0, 0.16, 0.58, 1.09);
      box(chair, brass, x, 1.02, 0, 0.18, 0.045, 1.09);
    }
    for (let k = 0; k < 5; k++) lantern(music, s * 2.48, 0.33, k - 1, 0.13);
  }
  string(music, -5.9, 8.6, -4, 11.8);
  for (const side of [-1, 1]) cyl(music, wood, side * 5.9, 4.3, -4, 0.075, 8.6);
  {
    const k = 3;
    let g = sites[k];
    for (let i = 0; i < 8; i++) {
      const a = (pi * i) / 4;
      if (sin(a) < 0.45) {
        cyl(g, wood, 4 * cos(a), 2.2, 4 * sin(a), 0.12, 4.4);
        lantern(g, 4 * cos(a), 3.72, 4 * sin(a));
      }
      beam(g, brass, [4 * cos(a), 4.36, 4 * sin(a)], [0, 5.9, 0], 0.08);
    }
    cyl(g, 0xaa4165, 0, 5.24, 0, 5, 1.66, 8, 0.05);
    cyl(g, brass, 0, 4.4, 0, 5.08, 0.12, 8);
    string(g, -3.8, 4.28, -1, 7.6);
  }
  const dance = sites[3];
  for (let j = -3; j <= 3; j++)
    for (let k = -3; k <= 3; k++)
      if (Math.hypot(j, k) < 4)
        box(
          dance,
          (j + k) % 2 ? 0xa4609a : 0x663969,
          j,
          0.08,
          k,
          0.97,
          0.06,
          0.97,
        );
  ball(dance, 0xffdcaa, 0, 3.7, 0, 0.43);
  glow(scene, -12, 3.7, -30, 3);
  const facade = sites[1];
  for (const dir of [-1, 1]) {
    box(facade, wood, dir * 2.7, 1.95, -2, 2.4, 3.9, 0.6);
    box(facade, gold, dir * 2.7, 2, -1.65, 1.54, 1.85, 0.06);
    box(facade, wood, dir * 2.7, 2, -1.55, 0.09, 2, 0.1);
    box(facade, wood, dir * 2.7, 2, -1.55, 1.6, 0.09, 0.1);
    for (const x of [1.54, 3.86])
      cyl(facade, brass, dir * x, 1.95, -1.55, 0.1, 3.9);
    beam(facade, rose, [dir * 4.5, 3.85, -1.4], [0, 5.7, -1.4], 0.08);
    lantern(facade, dir * 1.33, 2.85, -1.54, 0.22);
  }
  box(facade, dark, 0, 3.92, -2, 8.74, 0.43, 2);
  sign(facade, "Our Gallery", 0, 3.94, -0.9, 4.6, 1);
  string(facade, -4, 3.58, -1.7, 8);
  box(facade, 0xa82f59, 0, 0.09, 0, 2.7, 0.05, 5);
  const stand = sites[4];
  for (const side of [-1, 1]) {
    beam(stand, brass, [side * 3.55, 0, -4], [0, 7.9, -4], 0.22);
    beam(stand, rose, [side * 3.55, 0, -3.77], [0, 7.9, -3.77], 0.045);
  }
  function batch(source, parent) {
    source.updateMatrixWorld(true);
    const batches = new Map();
    source.traverse((o) => {
      if (!o.isMesh || o.material.map) return;
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      if (!batches.has(o.material)) batches.set(o.material, []);
      batches.get(o.material).push(g);
      o.visible = false;
    });
    for (const [m, gs] of batches) {
      parent.add(new T.Mesh(mergeGeometries(gs), m));
      gs.forEach((g) => g.dispose());
    }
  }
  landmarks(sites, { box, cyl, beam, ball, lantern, string, sign });
  batch(stat, scene);
  const signs = [];
  stat.traverse((o) => {
    if (o.isMesh && o.material.map) signs.push(o);
  });
  for (const sign of signs) scene.attach(sign);
  scene.remove(stat);
  const outdoors = group(scene);
  for (const o of [...scene.children])
    if (o !== outdoors && o !== sky && !o.isLight) outdoors.add(o);
  const craft = makeBalloon(outdoors, {
    group,
    box,
    cyl,
    beam,
    ball,
    batch,
    mesh,
  });
  const updateHearts = heartShow(outdoors, points);
  const deck = new T.Vector3();
  let descent = null;
  const hub = group(outdoors, 13, 7.9, -33),
    rotor = group(hub),
    rim = new T.Group(),
    pod = new T.Group();
  const radius = 6.25,
    count = 12,
    mint = "!#82fff1";
  for (const z of [-0.46, 0.46]) {
    for (const [r, color] of [
      [radius, rose],
      [radius - 0.28, gold],
      [1.25, mint],
    ]) {
      mesh(rim, new T.TorusGeometry(r, 0.056, 6, 84), color, 0, 0, z);
    }
    for (let j = 0; j < count; j++) {
      const a = (j * 2 * pi) / count;
      const point = (r, b) => [r * sin(b), -r * cos(b), z];
      beam(rim, brass, [0, 0, z], point(radius, a), 0.077);
      beam(
        rim,
        j % 2 ? mint : rose,
        point(0.9, a),
        point(4.25, a + 0.26),
        0.043,
      );
      beam(rim, gold, point(0.9, a + 0.524), point(4.25, a + 0.26), 0.043);
      for (let k = 0; k < 6; k++)
        ball(
          rim,
          k % 2 ? mint : gold,
          ...point(radius + 0.09, a + (k * pi) / 36),
          0.086,
        );
    }
  }
  ball(rim, gold, 0, 0, 0.49, 0.67, 0.67, 0.3);
  batch(rim, rotor);
  box(pod, 0xb73064, 0, -0.64, -0.19, 2.32, 0.39, 1.1);
  box(pod, 0xb73064, 0, 0.12, -0.56, 2.3, 0.93, 0.17);
  box(pod, gold, 0, -0.69, 0.39, 2.32, 0.068, 0.055);
  for (const x of [-1.09, 1.09]) {
    for (const z of [-0.59, 0.61]) cyl(pod, brass, x, 0.56, z, 0.047, 2.22);
    box(pod, brass, x, 0.36, 0, 0.08, 0.1, 1.36);
  }
  box(pod, brass, 0, 0.04, 0.75, 2.28, 0.067, 0.066);
  box(pod, 0xb73064, 0, 1.72, 0, 2.52, 0.17, 1.6);
  box(pod, gold, 0, 1.63, 0.79, 2.54, 0.06, 0.055);
  box(pod, 0xc44d69, 0, -0.32, -0.22, 2.25, 0.32, 0.86);
  beam(pod, brass, [0, 1.72, -0.48], [0, 1.72, -1.32], 0.08);
  beam(pod, brass, [0, 1.72, -1.32], [0, 0, -1.32], 0.08);
  const template = new T.Group();
  batch(pod, template);
  const cabins = Array.from({ length: count }, () => {
    const car = template.clone();
    hub.add(car);
    return car;
  });
  const seatPoint = new T.Vector3();
  function turnWheel(stamp) {
    const angle = angleAt(world, stamp);
    rotor.rotation.z = angle;
    cabins.forEach((car, j) => {
      const a = angle + (j * 2 * pi) / count;
      car.position.set(radius * sin(a), -radius * cos(a), 1.32);
    });
    seatPoint.copy(hub.position).add(cabins[0].position);
    seatPoint.y -= 0.73;
    seatPoint.z += 0.16;
  }
  const gallery = museum(
    scene,
    { group, box, cyl, ball, beam, glow, sign, lantern, blob },
    world.names,
  );
  targets.push(...gallery.slots.map((s) => s.m));
  const getPos = (w, i) =>
    (Array.isArray(w.positions) && w.positions[i]) || w.position || [0, 0];
  function avatar(i) {
    const girl = world.gender === "female" ? i === 0 : i === 1;
    const rootGroup = group(scene),
      a = group(rootGroup),
      body = group(a, 0, 0.74, 0),
      skin = 0xffb38e,
      hair = 0x301725,
      shirt = girl ? 0xf6678c : 0xffe1b9;
    cyl(body, shirt, 0, 0.13, 0, 0.265, 0.62, 16, 0.86);
    if (girl) cyl(body, 0xff7994, 0, -0.18, 0, 0.37, 0.54, 24, 0.62);
    const head = group(body, 0, 0.73, 0);
    ball(head, skin, 0, 0, 0, 0.35, 0.36, 0.335);
    ball(head, hair, 0, 0.135, -0.061, 0.383, 0.328, 0.367);
    if (girl) ball(head, hair, 0, -0.17, -0.19, 0.398, 0.607, 0.24);
    for (let j = 0; j < 5; j++)
      ball(
        head,
        hair,
        (j - 2) * 0.121,
        0.241 - 0.032 * j,
        0.236,
        0.128,
        0.14,
        0.086,
      );
    if (girl) {
      ball(head, rose, 0.312, 0.205, 0.225, 0.092);
      ball(head, gold, 0.348, 0.211, 0.25, 0.045);
    }
    const arms = [],
      legs = [];
    for (let s of [-1, 1]) {
      ball(head, 0x291022, s * 0.134, -0.036, 0.307, 0.032, 0.052, 0.018);
      ball(head, "!#ffffff", s * 0.134, -0.018, 0.324, 0.011);
      ball(head, 0xea7173, s * 0.207, -0.11, 0.249, 0.055, 0.024, 0.019);
      const arm = group(body, s * 0.259, 0.31, 0);
      cyl(arm, shirt, 0, -0.2, 0, 0.091, 0.414, 14);
      ball(arm, skin, 0, -0.46, 0, 0.095, 0.115, 0.095);
      arms.push(arm);
      const leg = group(a, s * 0.113, 0.63, 0);
      cyl(leg, girl ? skin : 0x273453, 0, -0.263, 0, 0.1, 0.52, 12);
      ball(leg, girl ? 0xb9375e : dark, 0, -0.518, 0.042, 0.106, 0.092, 0.162);
      legs.push(leg);
    }
    const smile = mesh(
      head,
      new T.TorusGeometry(0.056, 0.009, 6, 12, pi),
      dark,
      0,
      -0.11,
      0.32,
    );
    smile.rotation.z = pi;
    a.scale.setScalar(girl ? 0.93 : 1);
    const shadow = mesh(
      rootGroup,
      new T.PlaneGeometry(1.75, 1.6),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0x190e2a,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
      0,
      0.03,
      0,
    );
    shadow.rotation.x = -pi / 2;
    return {
      root: rootGroup,
      a,
      body,
      head,
      arms,
      legs,
      girl,
      shadow,
      target: new T.Vector3(),
      heading: 0,
      stride: 0,
      walk: 0,
    };
  }
  const people = [avatar(0), avatar(1)];
  const self = host ? 0 : 1;
  const warm = new T.PointLight(0xffad7d, 6, 7);
  scene.add(warm);
  const fire = [];
  for (let i = 0; i < 7; i++) {
    const arr = [];
    for (let j = 0; j < 210; j++) {
      const a = random() * 2 * pi,
        b = Math.acos(2 * random() - 1),
        r = 0.7 + random() * 0.3;
      arr.push(r * cos(a) * sin(b), r * cos(b), r * sin(a) * sin(b));
    }
    const f = points(scene, arr, [0xffad68, 0xff80b3, 0x9cefff][i % 3], 0.094);
    f.position.set(
      13 + (i % 2 ? 1 : -1) * (1 + random() * 2.1),
      5 + random() * 3,
      -39 - random() * 4,
    );
    const trails = [];
    for (let k = 0; k < 3; k++) {
      const tail = new T.Points(f.geometry, f.material.clone());
      tail.material.size = 0.063 - k * 0.012;
      scene.add(tail);
      trails.push(tail);
    }
    f.userData.trails = trails;
    fire.push(f);
  }
  const dust = [];
  for (const [x, , z] of centers)
    for (let i = 0; i < 110; i++)
      dust.push(x + random() * 20 - 10, random() * 6, z + random() * 20 - 10);
  const flies = points(outdoors, dust, 0xffce84, 0.038);
  const center = new T.Vector3(...centerOf(world.place)),
    focus = center.clone(),
    aim = center.clone();
  const pose = { yaw: 0, pitch: 0, distance: 12 };
  let drag,
    frame,
    last = 0,
    lastStep = 0,
    disposed = false;
  const cameraOffset = new T.Vector3();
  const floor = new T.Plane(new T.Vector3(0, 1, 0), -0.1),
    ray = new T.Raycaster();
  // Undo the game container's quarter-turn for taps, orbit and thumbstick input.
  function localPoint(e, element = root) {
    const r = element.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const turn = Number(root.parentElement.dataset.turn);
    return turn ? [turn * y, -turn * x] : [x, y];
  }
  function point(e) {
    const [x, y] = localPoint(e);
    return new T.Vector2(
      (2 * x) / root.clientWidth,
      (-2 * y) / root.clientHeight,
    );
  }
  const canvas = renderer.domElement;
  const stick = root.parentElement.querySelector(".joystick");
  const input = new T.Vector2(),
    velocity = new T.Vector2(),
    keys = new Set();
  let pointer = null,
    holdUntil = 0,
    lastSync = 0,
    driving = false;
  const canControl = () =>
    !world.flying &&
    !world.watching &&
    !world.riding &&
    !world.inspect &&
    (host || !world.holdingHands);
  function publish() {
    const [x, , z] = centerOf(world.place);
    const myTarget = people[self].target;
    holdUntil = performance.now() + 1000;
    send("walk", 0, {
      place: world.place,
      pos: [+(myTarget.x - x).toFixed(3), +(myTarget.z - z).toFixed(3)],
    });
  }
  function stop(sync = true) {
    input.set(0, 0);
    velocity.set(0, 0);
    keys.clear();
    pointer = null;
    if (stick) stick.firstElementChild.style.transform = "";
    if (sync && driving) publish();
    driving = false;
  }
  function stickMove(e) {
    if (e.pointerId !== pointer) return;
    const r = stick.getBoundingClientRect(),
      limit = r.width * 0.31;
    input
      .set(...localPoint(e, stick))
      .divideScalar(limit)
      .clampLength(0, 1);
    stick.firstElementChild.style.transform =
      "translate(" + input.x * limit + "px," + input.y * limit + "px)";
  }
  if (stick) {
    stick.onpointerdown = (e) => {
      if (pointer !== null || !canControl()) return;
      pointer = e.pointerId;
      stick.setPointerCapture(pointer);
      stickMove(e);
    };
    stick.onpointermove = stickMove;
    stick.onlostpointercapture =
      stick.onpointercancel =
      stick.onpointerup =
        (e) => {
          if (e.pointerId === pointer) stop();
        };
  }
  const reset = () => {
    drag = null;
    stop();
  };
  const down = (e) => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.matches("input,textarea,select,[contenteditable]") ||
      root.parentElement.querySelector(".overlay")
    )
      return;
    const k = e.key.toLowerCase();
    if (!world.watching && !world.inspect) {
      if (k === "c") {
        gsap.to(pose, { yaw: 0, pitch: 0, duration: 0.35 });
        return;
      }
      if (k === "q" || k === "r") {
        gsap.killTweensOf(pose);
        keys.add(k);
        return;
      }
    }
    if (
      canControl() &&
      !e.target.matches("input,textarea") &&
      !root.parentElement.querySelector(".overlay") &&
      [
        "a",
        "d",
        "w",
        "s",
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
      ].includes(e.key.toLowerCase())
    ) {
      e.preventDefault();
      keys.add(e.key.toLowerCase());
    }
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  function move(dt, ms) {
    pose.yaw += dt * 1.85 * (Number(keys.has("q")) - Number(keys.has("r")));
    if (!canControl()) {
      if (driving) stop(false);
      return;
    }
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const dx = input.x + held("d", "arrowright") - held("a", "arrowleft"),
      dz = input.y + held("s", "arrowdown") - held("w", "arrowup");
    const len = Math.hypot(dx, dz);
    if (len < 0.1) {
      if (driving) {
        publish();
        driving = false;
        velocity.set(0, 0);
      }
      return;
    }
    const yaw = pose.yaw,
      speed =
        ((world.place === 1 ? 4.5 : 5.35) * Math.min(1, (len - 0.1) / 0.9)) /
        len;
    const a = 1 - Math.exp(-dt * 14);
    velocity.x += ((dx * cos(yaw) + dz * sin(yaw)) * speed - velocity.x) * a;
    velocity.y += ((dz * cos(yaw) - dx * sin(yaw)) * speed - velocity.y) * a;
    const [x, , z] = centerOf(world.place);
    const me = people[self];
    if (!driving) {
      me.target.copy(me.root.position);
      driving = true;
    }
    const pos = constrain(
      world.place,
      me.target.x - x + velocity.x * dt,
      me.target.z - z + velocity.y * dt,
    );
    me.target.set(x + pos[0], 0.13, z + pos[1]);
    holdUntil = ms + 1000;
    if (ms - lastSync >= 180) {
      publish();
      lastSync = ms;
    }
  }
  canvas.onpointerdown = (e) => {
    if (drag || world.watching) return;
    gsap.killTweensOf(pose);
    canvas.setPointerCapture(e.pointerId);
    drag = [...localPoint(e), pose.yaw, pose.pitch, e.pointerId];
  };
  canvas.onpointermove = (e) => {
    if (drag?.[4] !== e.pointerId || world.inspect) return;
    const [x, y] = localPoint(e);
    pose.yaw = drag[2] - (x - drag[0]) * 0.007;
    pose.pitch = T.MathUtils.clamp(
      drag[3] + (y - drag[1]) * 0.004,
      -0.19,
      world.place === 1 ? 0.37 : 0.62,
    );
  };
  canvas.onpointerup = (e) => {
    if (drag?.[4] !== e.pointerId) return;
    const [x0, y0] = localPoint(e);
    const tap = Math.hypot(x0 - drag[0], y0 - drag[1]) < 9;
    drag = null;
    if (!tap || driving || world.riding) return;
    ray.setFromCamera(point(e), cam);
    if (world.place === 1) {
      const hit = ray.intersectObjects(targets, false)[0];
      if (hit && world.photos[hit.object.userData.photo])
        return send("photo", hit.object.userData.photo);
      if (world.inspect) return;
    }
    if (!canControl()) return;
    const q = ray.ray.intersectPlane(floor, new T.Vector3());
    if (!q) return;
    const [x, , z] = centerOf(world.place);
    const from = people[self].root.position;
    const pos = floorTarget(
      world.place,
      [from.x - x, from.z - z],
      constrain(world.place, q.x - x, q.z - z),
    );
    people[self].target.set(x + pos[0], 0.13, z + pos[1]);
    publish();
  };
  canvas.onpointercancel = (e) => {
    if (e.pointerId === drag?.[4]) drag = null;
  };
  canvas.ondblclick = () => gsap.to(pose, { yaw: 0, pitch: 0 });
  let maxRatio = 1.5,
    slowFrames = 0;
  function resize() {
    if (drag || pointer !== null) reset();
    const { clientWidth: w, clientHeight: h } = root;
    cam.aspect = w / h;
    cam.fov = w < h ? 72 : 54;
    cam.clearViewOffset();
    screenFrame.scale.y = 1;
    title.visible = !world.watching;
    if (world.watching) {
      const width = Math.round(Math.max(200, Math.min(w * 0.68, h * 0.91)));
      const height = Math.max(200, Math.round((width * 9) / 16));
      const cy = Math.round(
        Math.max(height / 2 + 12, h * (w < h ? 0.39 : 0.345)),
      );
      screenFrame.scale.y = (height * 8) / (width * 4.5);
      cam.fov = T.MathUtils.radToDeg(2 * Math.atan((h * 4) / (20 * width)));
      cam.setViewOffset(w, h, 0, h / 2 - cy, w, h);
      const style = root.parentElement.style;
      style.setProperty("--screen-width", width + "px");
      style.setProperty("--screen-height", height + "px");
      style.setProperty("--screen-center", cy + "px");
    }
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, maxRatio, Math.sqrt(2100000 / (w * h))),
    );
    renderer.setSize(w, h);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  function update(w) {
    const indoor = w.place === 1,
      travel =
        indoor !== (world.place === 1) ||
        w.riding !== world.riding ||
        w.flying !== world.flying ||
        w.watching !== world.watching ||
        w.holdingHands !== world.holdingHands ||
        w.jumps?.[self] !== world.jumps?.[self];
    if (
      travel ||
      w.inspect !== world.inspect ||
      w.finale !== world.finale ||
      ((w.flying || w.place === 6) && w.hearts?.at !== world.hearts?.at)
    ) {
      gsap.killTweensOf(pose);
      gsap.to(pose, { yaw: 0, pitch: 0, duration: 0.5 });
      stop(false);
      holdUntil = 0;
      drag = null;
    }
    const cinemaChanged = w.watching !== world.watching;
    if (
      world.airborne.some(Boolean) &&
      !w.airborne.some(Boolean) &&
      w.place === 7
    ) {
      descent = { at: performance.now(), from: deck.clone() };
    }
    if (w.airborne.some(Boolean) || w.place !== 7) descent = null;
    world = w;
    if (cinemaChanged) resize();
    outdoors.visible = !indoor;
    gallery.hall.visible = indoor;
    if (indoor) gallery.hang(w.photos);

    center.set(...centerOf(w.place));
    people.forEach((person, i) => {
      const zone = w.zones[i],
        [x, , z] = centerOf(zone),
        [px, pz] = getPos(w, i);
      person.root.visible = (zone === 1) === indoor && !w.inspect;
      if (i !== self || performance.now() > holdUntil || travel)
        person.target.set(x + px, 0.13, z + pz);
      if (travel || person.root.position.distanceTo(person.target) > 7) {
        person.root.position.copy(person.target);
        person.heading = indoor ? pi : 0;
      }
    });
    if (travel) {
      aim.copy(people[self].target);
      aim.y = 1.8;
    }
  }
  people.forEach((p) => {
    p.heading = world.place === 1 ? pi : 0;
  });
  update(world);
  people.forEach((p) => p.root.position.copy(p.target));

  function animate(ms) {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    if (document.hidden || ms - last < 1000 / 62) return;
    const dt = Math.min((ms - last) * 0.001, 0.22);
    last = ms;
    // Lower the pixel cost after sustained slow rendering, never on an isolated frame.
    if (maxRatio > 1 && renderer.getPixelRatio() > 1) {
      slowFrames = dt > 1 / 28 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 36) {
        maxRatio = Math.max(1, renderer.getPixelRatio() - 0.25);
        renderer.setPixelRatio(maxRatio);
        slowFrames = 0;
      }
    }
    const stamp = now(),
      t = (stamp - world.created || ms) / 1000,
      p = world.place;
    const side = world.gender === "female" ? 1 : -1;
    const atSwing = world.riding,
      atDance = p === 3,
      atGallery = p === 1;
    const action =
      world.action && stamp - world.action.at < 4200 ? world.action.n : -1;
    const paired = action >= 0;
    const holding =
      !!world.holdingHands &&
      !world.airborne[0] &&
      !world.riders[0] &&
      !world.seats[0] &&
      !paired;
    move(Math.min(dt, 0.06), ms);

    if (!atGallery) {
      turnWheel(stamp);
      const flying = world.airborne.some(Boolean);
      flightPosition(deck, flying ? (stamp - world.flightAt) / 1000 : 0);
      if (descent) {
        const progress = Math.min(1, Math.max(0, (ms - descent.at) / 2200));
        deck.lerp(descent.from, 1 - progress * progress * (3 - 2 * progress));
        if (progress === 1) descent = null;
      }
      craft.position.copy(deck);
      updateHearts(world.hearts, stamp);
    }
    scene.fog.density = atGallery ? 0.012 : world.flying ? 0.008 : 0.016;

    people.forEach((person, i) => {
      if (world.airborne[i]) {
        person.stride = 0;
        person.root.position.copy(deck);
        person.root.position.x += i ? 0.51 : -0.51;
        person.root.position.y += 0.32;
        person.heading = pi;
        return;
      }
      if (world.seats[i]) {
        person.stride = 0;
        person.root.position.set(18 + (i ? 0.79 : -0.79), 0.09, -5.55);
        return;
      }
      if (world.riders[i]) {
        person.stride = 0;
        person.root.position.copy(seatPoint);
        return;
      }
      if (holding && i === 1) person.target.copy(people[0].target);
      const dist = person.root.position.distanceTo(person.target);
      const walking = dist > 0.045 && !paired;
      if (walking) {
        const next = Math.atan2(
          person.target.x - person.root.position.x,
          person.target.z - person.root.position.z,
        );
        person.heading +=
          Math.atan2(sin(next - person.heading), cos(next - person.heading)) *
          (1 - Math.exp(-dt * 14));
      }
      person.stride +=
        ((walking ? 1 : 0) - person.stride) * (1 - Math.exp(-dt * 14));
      person.walk += dt * 11;
      const isLocal = i === self;
      const blend =
        1 - Math.exp(-dt * (isLocal && driving ? 18 : isLocal ? 6 : 4));
      person.root.position.lerp(
        person.target,
        Math.min(
          blend,
          (isLocal && !driving && dist < 9 ? dt * 4.8 : 100) /
            Math.max(dist, 0.001),
        ),
      );
    });

    if (holding || paired)
      people[1].root.position.copy(people[0].root.position);
    const coupleYaw = holding ? people[0].heading : 0;

    people.forEach((person, i) => {
      const { root: pRoot, a, body, head, arms, legs, girl, shadow } = person;
      const sitting = world.seats[i],
        atSwing = world.riders[i] || sitting,
        together = atSwing || paired || holding,
        atDance = world.zones[i] === 3;
      const s = i ? 1 : -1;
      const activeStride = holding ? people[0].stride : person.stride;
      const activeWalk = holding ? people[0].walk : person.walk;
      const isWalking = activeStride > 0.12 && !atSwing && !paired;
      if (
        i === self &&
        isWalking &&
        activeStride > 0.35 &&
        !world.airborne[i] &&
        ms - lastStep > 380
      ) {
        lastStep = ms;
        playStep();
      }
      shadow.visible = !atSwing && !world.airborne[i];
      shadow.position.x = together ? s * 0.48 : 0;

      let x = together && !sitting ? s * 0.49 : 0,
        y = 0,
        z = 0,
        ry = 0,
        rz = 0,
        ax = 0,
        az = 0.14,
        bend = 0;

      if (!paired && !holding && atDance && !isWalking) {
        const d = world.dance;
        ry = (-s * pi) / 2;
        ax = 1.32;
        if (d === 0) {
          z = 0.21 * sin(t * 2);
          rz = 0.11 * sin(t * 2);
        }
        if (d === 1) {
          if (girl) ry += t * 3;
          ax = 2.35;
        }
        if (d === 2) {
          z = s * 0.18;
          ax = 1.15;
        }
        if (d === 3) {
          bend = girl ? -0.72 * (0.5 + 0.5 * sin(t * 1.6)) : 0.32;
          ax = 1.28;
        }
      } else if (paired) {
        ry = (-s * pi) / 2;
        if (action === 0) {
          x = s * 0.29;
          ax = 1.36;
          az = 0.16;
          z = s * 0.13;
        }
        if (action === 1) {
          bend = 0.58 * Math.abs(sin(t * 2));
        }
        if (action === 2) {
          if (girl) {
            x = side * 0.58;
            y = 0.66;
            z = 0.285;
            rz = side * 0.27;
            ry = 0;
            ax = 1.03;
          } else {
            x = 0;
            z = -0.16;
            ry = 0;
            ax = 1.36;
            az = 0.43;
          }
        }
        if (action === 3) {
          x = s * 0.456;
          ax = 2.09 + 0.27 * sin(t * 6);
        }
        if (action === 4) {
          x = s * 0.333;
          rz = -s * 0.17;
          ax = 1.04;
        }
      } else if (holding) {
        x = s * 0.48;
        ry = 0;
      }

      if (together) {
        pRoot.rotation.set(0, sitting ? pi : coupleYaw, 0);
        a.position.set(
          x,
          y + (atSwing ? 0 : activeStride * 0.045 * Math.abs(sin(activeWalk))),
          z,
        );
      } else {
        pRoot.rotation.set(
          0,
          atDance && !isWalking && world.dance === 2
            ? t * 1.4
            : isWalking || !atDance
              ? person.heading
              : 0,
          0,
        );
        a.position.set(
          x,
          y +
            0.018 * sin(t * 3 + i) +
            activeStride * 0.052 * Math.abs(sin(activeWalk)),
          z,
        );
      }

      a.rotation.set(0, ry, action === 2 && girl ? side * 0.9 : 0);
      body.rotation.set(bend, 0, rz);
      head.rotation.z = paired ? -s * 0.15 : 0.036 * sin(t * 1.8);
      const handHold = holding;
      arms.forEach((v, j) => {
        const k = j ? 1 : -1;
        v.rotation.set(
          handHold && i !== j
            ? 0
            : -ax + activeStride * k * sin(activeWalk) * 0.42,
          0,
          k * (handHold && i !== j ? 0.47 : az),
        );
        legs[j].rotation.x = atSwing
          ? -1.43
          : activeStride > 0.01
            ? -activeStride * k * sin(activeWalk) * 0.6
            : atDance && !isWalking
              ? 0.18 * k * sin(3 * t)
              : 0;
      });
    });
    bars.forEach((bar, i) => {
      bar.visible = !world.watching;
      bar.scale.y = 0.36 + 0.94 * Math.abs(sin(t * 2.8 + i * 0.63));
    });
    const age = (stamp - world.finale) / 1000;
    fire.forEach((f, i) => {
      const a = (age - i * 0.5) % 3.5;
      f.visible = !atGallery && age < 20 && age >= 0 && a >= 0 && a < 2.35;
      if (f.visible) {
        f.scale.setScalar(0.06 + 2.5 * (1 - Math.exp(-a * 2.8)));
        f.material.opacity = 1 - a / 2.35;
        if (atSwing)
          f.position.x = seatPoint.x + (i % 2 ? 1 : -1) * (1 + i * 0.43);
        else f.position.x = 13 + (i % 2 ? 1 : -1) * (1 + i * 0.66);
        f.position.y =
          (atSwing ? seatPoint.y + 4.4 : 7.5) + sin(i) * 1.95 - a * a * 0.33;
      }
      f.userData.trails.forEach((tail, j) => {
        tail.visible = f.visible;
        if (!f.visible) return;
        tail.position.copy(f.position);
        tail.scale.setScalar(f.scale.x * (0.95 - j * 0.055));
        tail.material.opacity = f.material.opacity * (0.65 - j * 0.16);
      });
    });

    const ratio = Math.max(1, Math.min(1.56, 0.54 / cam.aspect));
    const framePhoto =
      atGallery && world.inspect && world.photos.length
        ? gallery.slots[world.photo]
        : null;
    focus.copy(center);
    const wide = world.flying && root.parentElement.dataset.view === "wide";
    const islandView =
      world.flying && root.parentElement.dataset.view === "island";
    if (atSwing) focus.copy(seatPoint);
    focus.y = atSwing
      ? seatPoint.y + 1.38
      : atGallery
        ? 2.4
        : atDance
          ? 1.5
          : 1.94;
    const myPos = people[self].root.position;
    if (!atSwing) {
      focus.x = myPos.x;
      focus.z = myPos.z;
      if (p === 4) focus.y = 5.7;
      if (p === 6) focus.y = 4.2;
      if (p === 7) focus.y = 5.85;
      if (p === 8) focus.y = 6.1;
      if (world.flying) {
        focus.copy(deck);
        focus.y += wide ? 4.9 : 1.48;
      }
      if (p === 2) focus.y = 2.7;
      if (framePhoto) {
        focus.x = center.x + framePhoto.point.x;
        focus.y = framePhoto.point.y;
        focus.z = center.z + framePhoto.point.z;
      }
    }
    if (atGallery && !framePhoto) {
      focus.copy(myPos);
      focus.y = 1.85;
    }
    aim.lerp(focus, 1 - Math.exp(-dt * (world.flying ? 30 : atSwing ? 16 : 5)));
    const viewDistance =
      (atSwing
        ? 5.4
        : p === 4
          ? Math.max(12, 8.7 / cam.aspect)
          : atDance
            ? 6.32
            : 7.8) * (p === 4 && !atSwing ? 1 : ratio);
    const desired = world.flying
      ? (wide ? 22 : 5.25) * ratio
      : p === 8
        ? Math.max(17, 10 / cam.aspect)
        : p === 6
          ? Math.max(10, 7 / cam.aspect)
          : p === 7
            ? Math.max(13, 7 / cam.aspect)
            : atGallery
              ? framePhoto
                ? Math.max(4.85, 3.57 / cam.aspect)
                : cam.aspect < 0.8
                  ? 6.15
                  : 5.4
              : viewDistance;
    pose.distance += (desired - pose.distance) * (1 - Math.exp(-dt * 5));
    const distance = pose.distance;
    const elevation =
      (world.flying ? 0.395 : atSwing ? 0.025 : atGallery ? 0.1 : 0.165) +
      pose.pitch;
    const yaw = framePhoto ? framePhoto.yaw : pose.yaw;
    cam.position
      .copy(aim)
      .add(
        cameraOffset
          .set(
            sin(yaw) * cos(elevation),
            sin(elevation),
            cos(yaw) * cos(elevation),
          )
          .multiplyScalar(distance),
      );
    // Clip scenery between the lens and the occupied stage during close-ups.
    cam.near = Math.max(
      0.05,
      distance - (framePhoto ? 2.1 : atSwing ? 4.2 : atDance ? 5.6 : 3.55),
    );
    if (atGallery)
      cam.near = Math.max(0.1, distance - (framePhoto ? 1.45 : 2.0));
    if (p >= 6) cam.near = Math.max(0.15, distance - 6);
    if (world.flying) cam.near = 0.15;
    if (islandView) {
      cam.position.copy(deck);
      cam.position.y += 2.08;
      cam.position.x -= sin(yaw) * 1.55;
      cam.position.z -= cos(yaw) * 1.55;
      cam.rotation.set(
        -(-0.16 + 0.6 * Math.min(1, deck.y / 10) + pose.pitch),
        yaw,
        0,
        "YXZ",
      );
    }
    if (world.watching) {
      cam.position.set(18, 4.65, 9);
      cam.near = 11.2;
      cam.rotation.set(0, 0, 0);
    } else if (!islandView) cam.lookAt(aim);
    cam.updateProjectionMatrix();
    flies.position.y = 0.28 * sin(t);
    warm.position.copy(people[self].root.position);
    warm.position.y += 2;
    warm.position.z += 1;
    sea.material.uniforms.time.value = t;
    renderer.render(scene, cam);
  }
  frame = requestAnimationFrame(animate);
  return {
    update,
    stop,
    dispose() {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      if (stick)
        stick.onpointerdown =
          stick.onpointermove =
          stick.onlostpointercapture =
          stick.onpointercancel =
          stick.onpointerup =
            null;
      gallery.dispose();
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      gsap.killTweensOf([center, pose]);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
