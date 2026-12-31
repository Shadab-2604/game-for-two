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
    cam = new T.PerspectiveCamera(48, 1, 0.04, 180);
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
      geo("ball", () => new T.SphereGeometry(1, 12, 9)),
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
    new T.SphereGeometry(125, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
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
    new T.PlaneGeometry(240, 240),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}",
      fragmentShader:
        "varying vec3 v;uniform float time;void main(){float f=sin(v.z*9.+sin(v.x*1.1+time)+time)*sin(v.z*18.+v.x*.8-time*.7);float s=smoothstep(.75,1.,f);gl_FragColor=vec4(mix(vec3(.045,.12,.31),vec3(.38,.32,.63),min(1.,length(v.xz)*.021)) +s*vec3(.45,.28,.21)+.05*f,1.);}",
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
    star.push(76 * cos(a) * cos(r), 76 * sin(r), 76 * sin(a) * cos(r));
  }
  points(sky, star, 0xfff1d9, 0.18);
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
    6,
    5.4,
    -51,
    2.15,
  );
  glow(sky, 6, 5.4, -51, 14);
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
  const centers = [
    [0, 0, 8],
    [-12, 0, -2],
    [12, 0, -2],
    [-8, 0, -17],
    [9, 0, -17],
  ];
  const sites = centers.map(([x, y, z], i) => {
    let g = group(stat, x, 0, z);
    cyl(g, 0x593955, 0, -0.72, 0, 7.8, 1.22, 40, 0.9);
    cyl(g, 0x25565b, 0, -0.12, 0, 7.12, 0.24, 40, 0.98);
    cyl(g, 0x8e5b72, 0, 0.01, 0, 4.8, 0.05, 48);
    cyl(g, brass, 0, 0.041, 0, 4.48, 0.024, 48);
    cyl(g, i === 3 ? 0x502b61 : 0x825366, 0, 0.061, 0, 4.4, 0.025, 48);
    for (let j = 0; j < 44; j++) {
      const a = (j * pi) / 22,
        r = 5.9 + random() * 0.9,
        u = r * cos(a),
        v = r * sin(a);
      if (Math.abs(u) < 1.7 || Math.abs(v) < 1.7) continue;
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
      tree(g, side * 4.7, -2.9, 1.05);
      tree(g, side * 5.9, 0.5, 0.79);
      for (let z of [-1, 1, 3]) {
        cyl(g, wood, side * 3.75, 0.55, z, 0.1, 1.1);
        lantern(g, side * 3.75, 1.38, z);
      }
    }
    return g;
  });
  for (const [a, b] of [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 4],
  ]) {
    const start = new T.Vector3(...centers[a]),
      end = new T.Vector3(...centers[b]),
      mid = start.clone().lerp(end, 0.5);
    let bridge = group(stat, ...mid.toArray());
    bridge.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
    const len = start.distanceTo(end) - 9;
    for (let z = -len / 2; z < len / 2; z += 0.5) {
      box(bridge, wood, 0, 0.02, z, 2.5, 0.12, 0.47);
      if (Math.round(z * 2) % 4 === 0)
        for (let side of [-1, 1]) {
          cyl(bridge, dark, side, 0.4, z, 0.06, 0.8);
          ball(bridge, gold, side, 0.86, z, 0.1);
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

  const frames = [];
  let galleryGroup;
  function galleryWall() {
    const count = world.photos.length || 3,
      cols = Math.min(5, count),
      rows = Math.ceil(count / cols);
    const wall = group(scene, -12, 0, -4.6);
    galleryGroup = wall;
    box(wall, 0x482747, 0, 2.45, -0.16, 9.8, 5.15, 0.28);
    for (let i of [-1, 1]) box(wall, brass, 4.85 * i, 2.45, 0, 0.1, 5.15, 0.12);
    box(wall, wood, 0, 5, 0, 10.4, 0.24, 0.8);
    string(wall, -4.75, 4.94, 0.22, 9.5);
    for (let side of [-1, 1]) {
      const edge = group(wall, 4.7 * side, 0, 0);
      edge.rotation.y = -side * 0.3;
      box(edge, 0x3c2441, 0, 2.45, 1.65, 0.22, 5.1, 3.3);
      for (let y of [0.26, 4.6]) box(edge, brass, 0, y, 1.65, 0.3, 0.08, 3.3);
      lantern(edge, -0.3 * side, 3, 2.95);
    }
    for (let y of [0.12, 0.24, 4.85])
      box(wall, brass, 0, y, 0.04, 9.55, 0.045, 0.06);
    for (let i = 0; i < count; i++) {
      const h = Math.min(2.45, 4.4 / rows - 0.14),
        w = Math.min(2.7, 9.4 / cols - 0.15);
      const x = ((i % cols) - (cols - 1) / 2) * (w + 0.14),
        y = 2.5 + ((rows - 1) / 2 - Math.floor(i / cols)) * (h + 0.14);
      box(wall, brass, x, y, 0.025, w, h, 0.09);
      box(wall, 0xffeacc, x, y, 0.08, w - 0.11, h - 0.11, 0.03);
      const m = mesh(
        wall,
        new T.PlaneGeometry(w - 0.25, h - 0.25),
        new T.MeshBasicMaterial({ color: 0xffffff }),
        x,
        y,
        0.11,
      );
      m.userData.photo = i;
      frames.push(m);
      targets.push(m);
    }
  }
  galleryWall();
  const cache = new Map();
  function hang() {
    frames.forEach((f, i) => {
      const url = world.photos[i] || "/isle.png";
      if (f.userData.url === url) return;
      f.userData.url = url;
      const t = new T.TextureLoader().load(url, (tex) => {
        if (f.userData.url !== url) return;
        const aspect = tex.image.width / tex.image.height,
          frame = f.geometry.parameters.width / f.geometry.parameters.height;
        f.scale.set(
          Math.min(1, aspect / frame),
          Math.min(1, frame / aspect),
          1,
        );
      });
      t.colorSpace = T.SRGBColorSpace;
      cache.set(i, t);
      f.material.map = t;
      f.material.needsUpdate = true;
    });
  }
  hang();
  const music = sites[2];
  for (let x of [-2, 2]) {
    box(music, dark, x, 1.27, -1.7, 1.33, 2.5, 0.78);
    for (let y of [0.79, 1.8]) {
      let m = cyl(music, brass, x, y, -1.29, 0.49, 0.08);
      m.rotation.x = pi / 2;
      m = cyl(music, 0x201439, x, y, -1.22, 0.43, 0.09);
      m.rotation.x = pi / 2;
      ball(music, rose, x, y, -1.16, 0.22, 0.22, 0.06);
    }
  }
  sign(music, "Sangeet", 0, 3.55, -2, 3.5, 0.72);
  const bars = [];
  for (let j = -8; j <= 8; j++)
    bars.push(
      box(scene, j % 2 ? gold : rose, 12 + j * 0.15, 1.7, -4, 0.1, 1, 0.1),
    );
  for (const k of [2, 3]) {
    let g = sites[k];
    for (let i = 0; i < 8; i++) {
      const a = (pi * i) / 4;
      if (sin(a) < 0.45) {
        cyl(g, wood, 4 * cos(a), 2.2, 4 * sin(a), 0.12, 4.4);
        lantern(g, 4 * cos(a), 3.72, 4 * sin(a));
      }
      beam(g, brass, [4 * cos(a), 4.36, 4 * sin(a)], [0, 5.9, 0], 0.08);
    }
    cyl(g, k === 3 ? 0xaa4165 : 0x484479, 0, 5.24, 0, 5, 1.66, 8, 0.05);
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
  glow(scene, -8, 3.7, -17, 3);
  const stand = sites[4];
  for (let x of [-2, 2]) {
    for (let z of [-1.4, 1.4]) beam(stand, wood, [x, 0, z], [x, 4.2, 0], 0.115);
    lantern(stand, x, 3.45, 0);
  }
  box(stand, wood, 0, 4.2, 0, 4.9, 0.22, 0.3);
  string(stand, -2.3, 4.21, 0.1, 4.6);
  for (let s of [-1, 1]) {
    glow(scene, 9 + s * 2, 3.45, -16.8, 2.5);
    glow(scene, 12 + s * 2, 1.8, -3.1, 2, 0xff5072);
    glow(scene, -8 + s * 2.8, 3.65, -19.7, 2.1);
  }
  const swing = group(scene, 9, 4.1, -17);
  for (let x of [-1.4, 1.4]) cyl(swing, brass, x, -1.56, 0, 0.033, 3.12);
  box(swing, wood, 0, -3.13, 0, 3.1, 0.16, 0.96);
  box(swing, 0xc55372, 0, -3.01, 0, 2.88, 0.14, 0.81);
  // Batch static geometry by shared material to keep phone draw calls low.
  stat.updateMatrixWorld(true);
  const batches = new Map();
  stat.traverse((o) => {
    if (!o.isMesh || o.material.map || frames.includes(o)) return;
    let list = batches.get(o.material) || [];
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    list.push(g);
    batches.set(o.material, list);
    o.visible = false;
  });
  for (let [m, gs] of batches) {
    scene.add(new T.Mesh(mergeGeometries(gs), m));
    gs.forEach((g) => g.dispose());
  }
  const duo = group(scene);
  function avatar(i) {
    const girl = world.gender === "female" ? i === 0 : i === 1;
    const a = group(duo),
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
    return { a, body, head, arms, legs, girl };
  }
  const people = [avatar(0), avatar(1)];
  const shadow = mesh(
    duo,
    new T.PlaneGeometry(3.5, 1.6),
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
      9 + (i % 2 ? 1 : -1) * (1 + random() * 2.1),
      5 + random() * 3,
      -24 - random() * 4,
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
  for (let i = 0; i < 290; i++)
    dust.push(random() * 28 - 14, random() * 8, random() * 26 - 13);
  const flies = points(scene, dust, 0xffce84, 0.038);
  const center = new T.Vector3(...centers[world.place]),
    focus = center.clone(),
    target = center.clone(),
    aim = center.clone();
  const pose = { yaw: 0, pitch: 0, distance: 12 };
  let walk = 0,
    drag,
    frame,
    last = 0,
    seat = 0,
    disposed = false;
  const floor = new T.Plane(new T.Vector3(0, 1, 0), -0.1),
    ray = new T.Raycaster();
  function point(e) {
    return new T.Vector2(
      (e.clientX / root.clientWidth) * 2 - 1,
      1 - (e.clientY / root.clientHeight) * 2,
    );
  }
  const canvas = renderer.domElement;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, pose.yaw, pose.pitch];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    pose.yaw = drag[2] - (e.clientX - drag[0]) * 0.007;
    pose.pitch = T.MathUtils.clamp(
      drag[3] + (e.clientY - drag[1]) * 0.005,
      -0.22,
      0.68,
    );
  };
  canvas.onpointerup = (e) => {
    const click =
      drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 9;
    drag = null;
    if (!host || !click) return;
    ray.setFromCamera(point(e), cam);
    const hit = ray.intersectObjects(targets, false)[0];
    if (world.place === 1 && hit && world.photos[hit.object.userData.photo])
      return send("photo", hit.object.userData.photo);
    if (world.place === 4) return;
    const q = ray.ray.intersectPlane(floor, new T.Vector3());
    if (!q) return;
    q.sub(center);
    const scale = Math.min(1, 4.3 / q.length());
    send("walk", 0, {
      pos: [q.x * scale, Math.max(world.place === 1 ? -1.7 : -3, q.z * scale)],
    });
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.ondblclick = () => gsap.to(pose, { yaw: 0, pitch: 0 });
  function resize() {
    const { clientWidth: w, clientHeight: h } = root;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.6, Math.sqrt(2100000 / (w * h))),
    );
    renderer.setSize(w, h);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  function update(w) {
    const travel = world.place !== w.place,
      change = world.photo !== w.photo || world.inspect !== w.inspect;
    const rebuild = w.photos.length !== world.photos.length;
    const launching = w.finale !== world.finale;
    world = w;
    if (rebuild) {
      galleryGroup.traverse((o) => {
        if (o.material?.map) {
          o.material.map.dispose();
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      scene.remove(galleryGroup);
      frames.length = targets.length = 0;
      cache.clear();
      galleryWall();
    }
    const [x, y, z] = centers[w.place];
    if (travel || change || launching) {
      gsap.killTweensOf(pose);
      gsap.to(pose, { yaw: 0, pitch: 0, duration: 0.65 });
    }
    if (travel) {
      gsap.killTweensOf(center);
      gsap.to(center, { x, y, z, duration: 1.85, ease: "power2.inOut" });
    }
    target.set(x + w.position[0], 0.13, z + w.position[1]);
    if (w.place === 1 && w.inspect && w.photos.length) {
      const frame = frames[w.photo];
      if (frame) {
        target.x = x + frame.position.x + w.position[0] * 0.17;
        target.z = z + 1.7;
      }
    }
    hang();
  }
  update(world);
  duo.position.copy(target);
  function animate(ms) {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    if (document.hidden || ms - last < 1000 / 40) return;
    const dt = Math.min((ms - last) * 0.001, 0.22);
    last = ms;
    const stamp = now(),
      t = (stamp - world.created || ms) / 1000,
      p = world.place;
    const side = world.gender === "female" ? 1 : -1;
    const atSwing = p === 4,
      atDance = p === 3,
      atGallery = p === 1;
    const action =
      world.action && stamp - world.action.at < 4200 ? world.action.n : -1;
    const paired = action >= 0;
    const dist = duo.position.distanceTo(target),
      walking = dist > 0.18 && !atSwing;
    walk += dt * 10;

    seat += ([0, 0.25, 0.48, 0.72][world.speed] - seat) * dt * 3;
    const angle =
      seat *
      sin(
        (stamp - (world.speedAt || world.created || 0)) *
          0.001 *
          [0, 1.25, 1.85, 2.4][world.speed],
      );
    swing.rotation.x = angle;
    duo.position.lerp(target, 1 - Math.exp(-dt * 4));
    if (atSwing) {
      duo.position.set(9, 4.1 - 3.51 * cos(angle), -17 - 3.51 * sin(angle));
    }
    duo.rotation.x = atSwing ? angle : 0;
    duo.rotation.y = atDance && !paired && world.dance === 2 ? t * 1.4 : 0;
    shadow.visible = !atSwing;
    people.forEach(({ a, body, head, arms, legs, girl }, i) => {
      const s = i ? 1 : -1;
      let x = s * 0.49,
        y = 0,
        z = 0,
        ry = atGallery ? pi : 0,
        rz = 0,
        ax = 0,
        az = 0.14,
        bend = 0;
      if (walking)
        ry = Math.atan2(target.x - duo.position.x, target.z - duo.position.z);
      if (!paired && atDance) {
        const d = world.dance;
        ry = (-s * pi) / 2;
        ax = 1.32;
        x = s * 0.455;
        if (d === 0) {
          z = 0.21 * sin(t * 2);
          rz = 0.11 * sin(t * 2);
        }
        if (d === 1) {
          x *= 1.4;
          if (girl) ry += t * 3;
          ax = 2.35;
        }
        if (d === 2) {
          z = s * 0.18;
          ax = 1.15;
        }
        if (d === 3) {
          x = s * 0.38;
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
          x = s * 0.48;
          ry = 0;
        }
        if (action === 2) {
          if (girl) {
            x = 0;
            y = 0.55;
            z = 0.285;
            rz = side * 0.27;
            x = side * 0.58;
            y = 0.66;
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
      }
      a.position.set(
        x,
        y + 0.018 * sin(t * 3 + i) + (walking ? 0.06 * Math.abs(sin(walk)) : 0),
        z,
      );
      a.rotation.set(0, ry, action === 2 && girl ? side * 0.9 : 0);
      body.rotation.set(bend, 0, rz);
      head.rotation.z = paired ? -s * 0.15 : 0.036 * sin(t * 1.8);
      arms.forEach((v, j) => {
        const k = j ? 1 : -1;
        v.rotation.set(
          -ax + (walking ? k * sin(walk) * 0.42 : 0),
          0,
          k * (action === 1 && i !== j ? 0.47 : az),
        );
        legs[j].rotation.x = atSwing
          ? -1.43
          : walking
            ? -k * sin(walk) * 0.6
            : atDance
              ? 0.18 * k * sin(3 * t)
              : 0;
      });
    });
    bars.forEach((bar, i) => {
      bar.scale.y = 0.35 + 1.8 * Math.abs(sin(t * 2.8 + i * 0.63));
      bar.position.y = 0.65 + bar.scale.y / 2;
    });
    const age = (stamp - world.finale) / 1000;
    fire.forEach((f, i) => {
      const a = (age - i * 0.5) % 3.5;
      f.visible = age < 20 && age >= 0 && a >= 0 && a < 2.35;
      if (f.visible) {
        f.scale.setScalar(0.06 + 2.5 * (1 - Math.exp(-a * 2.8)));
        f.material.opacity = 1 - a / 2.35;
        f.position.y = 6.65 + sin(i) * 1.95 - a * a * 0.33;
      }
      f.userData.trails.forEach((tail, j) => {
        tail.visible = f.visible;
        if (!f.visible) return;
        tail.position.copy(f.position);
        tail.scale.setScalar(f.scale.x * (0.95 - j * 0.055));
        tail.material.opacity = f.material.opacity * (0.65 - j * 0.16);
      });
    });
    const lift = Math.min(
      1,
      center.distanceTo(new T.Vector3(...centers[p])) * 0.28,
    );
    const ratio = Math.max(1, Math.min(1.56, 0.72 / cam.aspect));
    const framePhoto =
      atGallery && world.inspect && world.photos.length
        ? frames[world.photo]
        : null;
    focus.copy(center);
    focus.y = atSwing ? 2.5 : atGallery ? 2.4 : atDance ? 1.5 : 1.94;
    if (!lift && !atSwing) {
      focus.x += world.position[0] * 0.82;
      focus.z += world.position[1] * 0.82;
      if (framePhoto) {
        focus.x = center.x + framePhoto.position.x;
        focus.y = framePhoto.position.y;
        focus.z = center.z - 2.45;
      }
    }
    aim.lerp(focus, 1 - Math.exp(-dt * 5));
    const viewDistance =
      (framePhoto
        ? 5.25
        : atSwing
          ? 8.5
          : atGallery
            ? 8.4
            : atDance
              ? 6.32
              : 7.8) *
        ratio +
      lift * 4;
    pose.distance += (viewDistance - pose.distance) * (1 - Math.exp(-dt * 5));
    const distance = pose.distance;
    const elevation =
      (atSwing ? 0.025 : atGallery ? 0.1 : 0.165) + pose.pitch + lift * 0.63;
    cam.position
      .copy(aim)
      .add(
        new T.Vector3(
          sin(pose.yaw) * cos(elevation),
          sin(elevation),
          cos(pose.yaw) * cos(elevation),
        ).multiplyScalar(distance),
      );
    // Clip scenery between the lens and the occupied stage during close-ups.
    cam.near = Math.max(
      0.05,
      distance -
        (framePhoto ? 2.1 : atSwing ? 4.2 : atDance ? 5.6 : 3.55) -
        lift * 14,
    );
    cam.updateProjectionMatrix();
    cam.lookAt(aim);
    sky.position.copy(cam.position);
    flies.position.copy(center);
    flies.position.y = 0.5 * sin(t);
    warm.position.copy(duo.position);
    warm.position.y += 2;
    warm.position.z += 1;
    sea.material.uniforms.time.value = t;
    renderer.render(scene, cam);
  }
  frame = requestAnimationFrame(animate);
  return {
    update,
    dispose() {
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
