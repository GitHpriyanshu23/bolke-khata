// A little kirana shop diorama: customers walk in, ask for things, and the shopkeeper
// records udhaar by speaking into Bolke Khata on his phone. Plain three.js, no assets.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { VISITS } from "./story.js";
export { VISITS };

const PALETTE = ["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#264653", "#ff6b6b", "#4361ee", "#f72585", "#06d6a0", "#ffd166", "#118ab2", "#ef476f", "#8338ec", "#fb8500"];

function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }));
  return matCache.get(key);
}
function mesh(geo, material, { x = 0, y = 0, z = 0, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, typeof material === "string" ? mat(material) : material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {
    tex,
    redraw(fn = draw) {
      ctx.clearRect(0, 0, w, h);
      fn(ctx, w, h);
      tex.needsUpdate = true;
    },
  };
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------------------------------------------------------------- people
function makePerson(o) {
  const { skin, top, bottom, hair, scale = 1 } = o;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const limb = (r, len, color) => mesh(new THREE.CapsuleGeometry(r, len, 4, 10), color);
  const mkLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.86, 0);
    const leg = limb(0.09, 0.6, bottom);
    leg.position.y = -0.4;
    const shoe = mesh(new RoundedBoxGeometry(0.16, 0.09, 0.28, 2, 0.04), "#3b2a20", { y: -0.8, z: 0.05 });
    p.add(leg, shoe);
    body.add(p);
    return p;
  };
  const legL = mkLeg(-0.12);
  const legR = mkLeg(0.12);

  const torso = limb(0.24, 0.42, top);
  torso.position.y = 1.2;
  torso.scale.z = 0.78;
  body.add(torso);

  if (o.kurta) {
    const k = mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.6, 20), top, { y: 0.86 });
    k.scale.z = 0.8;
    body.add(k);
  }
  if (o.dress) {
    const skirt = mesh(new THREE.CylinderGeometry(0.24, 0.4, 0.92, 22), bottom, { y: 0.5 });
    skirt.scale.z = 0.85;
    const border = mesh(new THREE.CylinderGeometry(0.405, 0.41, 0.08, 22), o.accent, { y: 0.08 });
    border.scale.z = 0.85;
    const pallu = mesh(new THREE.BoxGeometry(0.16, 0.75, 0.43), o.accent, { y: 1.25, x: 0.03 });
    pallu.rotation.z = 0.55;
    body.add(skirt, border, pallu);
  }

  const mkArm = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 1.55, 0);
    const arm = limb(0.075, 0.46, top);
    arm.position.y = -0.3;
    const hand = mesh(new THREE.SphereGeometry(0.075, 12, 10), skin, { y: -0.6 });
    p.add(arm, hand);
    body.add(p);
    return { pivot: p, hand };
  };
  const armL = mkArm(-0.33);
  const armR = mkArm(0.33);

  const head = new THREE.Group();
  head.position.y = 1.9;
  body.add(head);
  body.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 10), skin, { y: 1.74 }));
  head.add(mesh(new THREE.SphereGeometry(0.2, 24, 18), skin));
  const hairCap = mesh(new THREE.SphereGeometry(0.212, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, { y: 0.015, z: -0.02 });
  hairCap.rotation.x = -0.25;
  head.add(hairCap);
  if (o.bun) head.add(mesh(new THREE.SphereGeometry(0.1, 14, 10), hair, { y: 0.06, z: -0.21 }));
  for (const ex of [-0.07, 0.07]) {
    head.add(mesh(new THREE.SphereGeometry(0.026, 8, 6), "#1b1b1b", { x: ex, y: 0.02, z: 0.18, cast: false }));
  }
  head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), skin, { y: -0.03, z: 0.2, cast: false }));
  if (o.mustache) {
    const m = mesh(new RoundedBoxGeometry(0.15, 0.035, 0.04, 2, 0.015), hair === "#d9d4cc" ? "#cfc8bd" : "#1f1a17", { y: -0.075, z: 0.185, cast: false });
    head.add(m);
  }
  if (o.glasses) {
    for (const ex of [-0.07, 0.07]) {
      const r = mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16), "#3a3a3a", { x: ex, y: 0.02, z: 0.195, cast: false });
      head.add(r);
    }
  }
  if (o.cap) {
    const cap = mesh(new RoundedBoxGeometry(0.3, 0.1, 0.36, 2, 0.04), o.cap, { y: 0.17 });
    cap.rotation.z = 0.08;
    head.add(cap);
  }
  if (o.dot) head.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), "#d62828", { y: 0.09, z: 0.19, cast: false }));

  g.scale.setScalar(scale);
  return { group: g, body, legL, legR, armL, armR, head, height: 2.2 * scale };
}

// ---------------------------------------------------------------- the scene
export function createShopScene({ host, overlay, leader, leaderDot, card, sound = null, onEvent = () => {}, reducedMotion = false }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.style.display = "block";
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3(0.9, 1.7, 0.6);

  // light
  scene.add(new THREE.HemisphereLight("#fff4e0", "#c98f5a", 1.25));
  const sun = new THREE.DirectionalLight("#ffe2b8", 2.6);
  sun.position.set(7, 11, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const bulbLight = new THREE.PointLight("#ffc46b", 6, 7, 1.6);
  bulbLight.position.set(-0.4, 2.85, -1.4);
  scene.add(bulbLight);

  const R = rng(7);
  const world = new THREE.Group();
  scene.add(world);

  // diorama base
  const base = mesh(new RoundedBoxGeometry(11.4, 0.7, 9.6, 4, 0.25), "#b7794b", { y: -0.36, z: 0.2 });
  world.add(base);
  const shadowCatcher = mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.12 }), { y: -0.72, cast: false });
  shadowCatcher.rotation.x = -Math.PI / 2;
  world.add(shadowCatcher);
  // shop floor tiles
  const floorTex = canvasTexture(512, 256, (ctx, w, h) => {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = (i + j) % 2 ? "#efe3cf" : "#e2cfae";
        ctx.fillRect(i * 32, j * 32, 32, 32);
      }
  });
  floorTex.tex.wrapS = floorTex.tex.wrapT = THREE.RepeatWrapping;
  floorTex.tex.repeat.set(1.5, 1.4);
  const floor = mesh(new THREE.BoxGeometry(7.6, 0.06, 5.0), new THREE.MeshStandardMaterial({ map: floorTex.tex, roughness: 0.6 }), { y: 0.03, z: -1.55 });
  world.add(floor);
  // step + street
  world.add(mesh(new THREE.BoxGeometry(7.8, 0.12, 0.5), "#d7c4a3", { y: 0.06, z: 1.15 }));
  world.add(mesh(new THREE.BoxGeometry(11.2, 0.02, 3.4), "#cdb79a", { y: 0.01, z: 3.15 }));
  for (let x = -5; x <= 5; x += 1.1) {
    world.add(mesh(new THREE.BoxGeometry(0.5, 0.025, 0.08), "#f3e6cf", { x, y: 0.02, z: 4.35, cast: false }));
  }
  // grass patches left & right of shop
  world.add(mesh(new RoundedBoxGeometry(1.6, 0.08, 5.6, 2, 0.04), "#7cb96b", { x: -4.75, y: 0.03, z: -1.65 }));
  world.add(mesh(new RoundedBoxGeometry(1.6, 0.08, 5.6, 2, 0.04), "#7cb96b", { x: 4.75, y: 0.03, z: -1.65 }));

  // walls & roof
  const wallC = "#5fb3a6";
  world.add(mesh(new THREE.BoxGeometry(7.6, 3.5, 0.2), wallC, { y: 1.75, z: -4.0 }));
  world.add(mesh(new THREE.BoxGeometry(0.2, 3.5, 5.0), wallC, { x: -3.7, y: 1.75, z: -1.55 }));
  world.add(mesh(new THREE.BoxGeometry(0.2, 3.5, 5.0), wallC, { x: 3.7, y: 1.75, z: -1.55 }));
  // painted dado band
  world.add(mesh(new THREE.BoxGeometry(7.4, 0.7, 0.02), "#3f8f84", { y: 0.38, z: -3.89, cast: false }));
  world.add(mesh(new THREE.BoxGeometry(8.0, 0.28, 5.4), "#f1e4cc", { y: 3.62, z: -1.45 }));
  world.add(mesh(new THREE.BoxGeometry(8.1, 0.08, 5.5), "#d6c2a0", { y: 3.79, z: -1.45 }));
  // pillars at the front
  for (const x of [-3.62, 3.62]) world.add(mesh(new THREE.BoxGeometry(0.34, 3.5, 0.34), "#2f6f66", { x, y: 1.75, z: 0.85 }));

  // signboard
  const sign = canvasTexture(1024, 128, (ctx, w, h) => {
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#14532d");
    grd.addColorStop(1, "#0b3d2e");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = "#fff7e6";
    ctx.font = "800 72px Mukta, 'Noto Sans Devanagari', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("गुप्ता किराना स्टोर", w / 2, h / 2 + 6);
    ctx.fillStyle = "#f59e0b";
    for (const x of [90, w - 90]) {
      ctx.beginPath();
      ctx.arc(x, h / 2, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  document.fonts?.load("800 72px Mukta").then(() => sign.redraw()).catch(() => {});
  const signMats = Array(6).fill(mat("#0b3d2e"));
  signMats[4] = new THREE.MeshStandardMaterial({ map: sign.tex, roughness: 0.5, emissive: "#ffffff", emissiveMap: sign.tex, emissiveIntensity: 0.18 });
  world.add(mesh(new THREE.BoxGeometry(7.6, 0.95, 0.14), signMats, { y: 4.3, z: 0.95 }));

  // striped awning with scalloped edge
  const stripes = 10;
  const sw = 7.6 / stripes;
  const slope = Math.atan2(0.5, 1.0);
  for (let i = 0; i < stripes; i++) {
    const x = -3.8 + sw / 2 + i * sw;
    const c = i % 2 ? "#fff3e0" : "#ea580c";
    const s = mesh(new THREE.BoxGeometry(sw, 0.05, 1.14), c, { x, y: 3.12, z: 1.47 });
    s.rotation.x = slope;
    world.add(s);
    const sc = mesh(new THREE.CircleGeometry(sw / 2, 18, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }), { x, y: 2.87, z: 1.98 });
    world.add(sc);
  }

  // shelves on back + left wall
  const item = (x, y, z) => {
    const t = R();
    const color = PALETTE[Math.floor(R() * PALETTE.length)];
    let m;
    if (t < 0.45) {
      const h = 0.24 + R() * 0.24;
      m = mesh(new THREE.BoxGeometry(0.16 + R() * 0.12, h, 0.18), color, { x, y: y + h / 2, z });
      m.add(mesh(new THREE.BoxGeometry(0.1, h * 0.35, 0.005), "#ffffff", { z: 0.092, cast: false }));
    } else if (t < 0.75) {
      m = new THREE.Group();
      m.position.set(x, y, z);
      m.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.25, transparent: true, opacity: 0.92 }), { y: 0.13 }));
      m.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 14), "#f2c14e", { y: 0.285 }));
    } else {
      m = new THREE.Group();
      m.position.set(x, y, z);
      m.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.3, 12), color, { y: 0.15 }));
      m.add(mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.1, 10), color, { y: 0.35 }));
      m.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 10), "#ffffff", { y: 0.415 }));
    }
    world.add(m);
  };
  for (const y of [0.85, 1.55, 2.25, 2.95]) {
    world.add(mesh(new THREE.BoxGeometry(7.0, 0.06, 0.55), "#9a5b2e", { y, z: -3.62 }));
    let x = -3.3;
    while (x < 3.3) {
      item(x, y + 0.03, -3.6 + (R() - 0.5) * 0.12);
      x += 0.24 + R() * 0.08;
    }
  }
  for (const y of [0.85, 1.55, 2.25]) {
    world.add(mesh(new THREE.BoxGeometry(0.55, 0.06, 2.9), "#9a5b2e", { x: -3.32, y, z: -2.2 }));
    let z = -3.5;
    while (z < -0.85) {
      item(-3.3 + (R() - 0.5) * 0.1, y + 0.03, z);
      z += 0.25 + R() * 0.08;
    }
  }

  // hanging packet strips (the classic kirana look)
  for (const x of [-3.2, -2.85, -2.5, 2.5, 2.85, 3.2]) {
    world.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 4), "#555", { x, y: 2.75, z: 0.6, cast: false }));
    const c1 = PALETTE[Math.floor(R() * PALETTE.length)];
    for (let k = 0; k < 6; k++) {
      const p = mesh(new RoundedBoxGeometry(0.26, 0.22, 0.04, 2, 0.02), k % 2 ? c1 : "#ffd166", { x, y: 3.35 - k * 0.25, z: 0.6 });
      p.rotation.y = (R() - 0.5) * 0.4;
      world.add(p);
    }
  }

  // cold drinks fridge
  const fridge = new THREE.Group();
  fridge.position.set(3.0, 0, -2.7);
  fridge.rotation.y = -Math.PI / 2;
  fridge.add(mesh(new RoundedBoxGeometry(1.0, 2.0, 0.8, 3, 0.06), "#d62828", { y: 1.0 }));
  fridge.add(mesh(new THREE.BoxGeometry(0.8, 1.3, 0.02), new THREE.MeshStandardMaterial({ color: "#cfefff", emissive: "#bfe8ff", emissiveIntensity: 0.35, roughness: 0.1 }), { y: 1.15, z: 0.41 }));
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      fridge.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 10), PALETTE[(r * 4 + c) % PALETTE.length], { x: -0.28 + c * 0.19, y: 0.65 + r * 0.42, z: 0.32 }));
    }
  world.add(fridge);

  // open grain sacks
  [
    [2.2, -0.15, "#f7f1e1"],
    [2.95, 0.05, "#f4b942"],
    [2.55, -0.85, "#b5793d"],
  ].forEach(([x, z, grain]) => {
    world.add(mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.62, 18), "#d9c39a", { x, y: 0.37, z }));
    const rim = mesh(new THREE.TorusGeometry(0.33, 0.05, 8, 20), "#cdb183", { x, y: 0.68, z });
    rim.rotation.x = Math.PI / 2;
    world.add(rim);
    const mound = mesh(new THREE.SphereGeometry(0.31, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), grain, { x, y: 0.62, z });
    mound.scale.y = 0.35;
    world.add(mound);
  });

  // counter
  const counter = new THREE.Group();
  counter.position.set(-0.6, 0, 0.3);
  counter.add(mesh(new RoundedBoxGeometry(4.0, 1.0, 0.8, 3, 0.04), "#a0612b", { y: 0.56 }));
  counter.add(mesh(new RoundedBoxGeometry(4.2, 0.08, 0.95, 2, 0.03), "#d8b07a", { y: 1.1 }));
  for (let i = 0; i < 4; i++) counter.add(mesh(new THREE.BoxGeometry(0.85, 0.6, 0.02), "#8a4f22", { x: -1.45 + i * 0.97, y: 0.58, z: 0.41, cast: false }));
  // candy jars
  [-1.85, -1.5].forEach((x, i) => {
    const j = new THREE.Group();
    j.position.set(x, 1.14, 0.1);
    j.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 18), new THREE.MeshStandardMaterial({ color: "#e8f6ff", transparent: true, opacity: 0.35, roughness: 0.05 }), { y: 0.17 }));
    j.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 18), i ? "#e63946" : "#2a9d8f", { y: 0.36 }));
    for (let k = 0; k < 9; k++) j.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), PALETTE[(k + i * 3) % PALETTE.length], { x: (R() - 0.5) * 0.15, y: 0.06 + R() * 0.2, z: (R() - 0.5) * 0.15 }));
    counter.add(j);
  });
  // weighing scale
  counter.add(mesh(new RoundedBoxGeometry(0.42, 0.14, 0.32, 2, 0.04), "#e5e5e5", { x: 1.35, y: 1.21 }));
  counter.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), "#b8b8b8", { x: 1.35, y: 1.3 }));
  counter.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.01), "#1fd18b", { x: 1.35, y: 1.21, z: 0.165, cast: false }));
  // the old paper khata, closed for good
  counter.add(mesh(new RoundedBoxGeometry(0.5, 0.07, 0.36, 2, 0.02), "#b91c1c", { x: 0.9, y: 1.18, z: -0.1 }));
  world.add(counter);

  // hanging bulb
  world.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), "#333", { x: -0.4, y: 3.2, z: -1.4, cast: false }));
  world.add(mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshStandardMaterial({ color: "#fff2c4", emissive: "#ffcf70", emissiveIntensity: 2.2 }), { x: -0.4, y: 2.85, z: -1.4, cast: false }));

  // UPI poster on the right outer wall
  const upi = canvasTexture(256, 340, (ctx, w, h) => {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, 0, 0, w, h, 18);
    ctx.fill();
    ctx.fillStyle = "#0b3d2e";
    ctx.font = "800 34px Mukta, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("UPI से भुगतान", w / 2, 46);
    const r = rng(3);
    const s = 11;
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 15; j++) {
        const edge = (i < 4 && j < 4) || (i > 10 && j < 4) || (i < 4 && j > 10);
        if (edge ? !(i % 3 === 1 && j % 3 === 1) && (i % 3 !== 2 || i > 10) : r() > 0.5) {
          ctx.fillRect(46 + i * s, 70 + j * s, s - 1, s - 1);
        }
      }
    ctx.fillStyle = "#ea580c";
    ctx.font = "700 24px Mukta, sans-serif";
    ctx.fillText("guptakirana@upi", w / 2, 270);
    ctx.fillStyle = "#555";
    ctx.font = "500 20px Mukta, sans-serif";
    ctx.fillText("स्कैन करें", w / 2, 305);
  });
  document.fonts?.load("800 34px Mukta").then(() => upi.redraw()).catch(() => {});
  const poster = mesh(new THREE.PlaneGeometry(0.95, 1.26), new THREE.MeshStandardMaterial({ map: upi.tex, roughness: 0.6 }), { x: 3.81, y: 1.9, z: -0.6, cast: false });
  poster.rotation.y = Math.PI / 2;
  world.add(poster);

  // outside: tree, plants, fruit crates, street lamp
  const tree = new THREE.Group();
  tree.position.set(4.75, 0, -2.6);
  tree.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 2.2, 10), "#7a4a2a", { y: 1.1 }));
  [
    [0, 2.6, 0, 0.95],
    [0.45, 2.25, 0.25, 0.7],
    [-0.4, 2.3, -0.1, 0.72],
    [0.1, 3.15, -0.1, 0.65],
  ].forEach(([x, y, z, r]) => tree.add(mesh(new THREE.IcosahedronGeometry(r, 1), "#4f9d5d", { x, y, z })));
  world.add(tree);
  const pot = (x, z, c) => {
    world.add(mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 14), "#c2410c", { x, y: 0.2, z }));
    world.add(mesh(new THREE.IcosahedronGeometry(0.3, 1), c, { x, y: 0.55, z }));
  };
  pot(-4.6, 0.4, "#5aa469");
  pot(4.6, 0.5, "#6cb86f");
  const crate = (x, z, fruit, fr) => {
    world.add(mesh(new RoundedBoxGeometry(0.7, 0.32, 0.5, 2, 0.03), "#c08a4d", { x, y: 0.28, z }));
    for (let i = 0; i < 8; i++) world.add(mesh(new THREE.SphereGeometry(fr, 10, 8), fruit, { x: x - 0.22 + (i % 4) * 0.15, y: 0.47 + Math.floor(i / 4) * 0.05, z: z - 0.08 + Math.floor(i / 4) * 0.16 }));
  };
  crate(-2.95, 1.25, "#e63946", 0.075);
  crate(-2.15, 1.3, "#ffb703", 0.07);
  world.add(mesh(new RoundedBoxGeometry(1.7, 0.22, 0.65, 2, 0.04), "#9a5b2e", { x: -2.55, y: 0.11, z: 1.3 }));
  const lamp = new THREE.Group();
  lamp.position.set(-5.05, 0, 2.0);
  lamp.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.0, 8), "#2b2b2b", { y: 1.5 }));
  lamp.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), "#2b2b2b", { x: 0.28, y: 2.98 }));
  lamp.add(mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: "#fff1c1", emissive: "#ffd27a", emissiveIntensity: 1.2 }), { x: 0.55, y: 2.85 }));
  world.add(lamp);

  // ---------------------------------------------------------------- actors
  const actors = [];
  function addActor(look, pos) {
    const p = makePerson(look);
    p.group.position.set(pos[0], 0, pos[1]);
    world.add(p.group);
    const a = { p, look, path: [], speed: 1.55, phase: 0, yaw: 0, targetYaw: 0, scale: 0, targetScale: 1, armR: 0, armL: 0, talk: 0, bubble: null, bubbleAnchor: null };
    a.bubble = document.createElement("div");
    a.bubble.className = "scene-bubble";
    overlay.appendChild(a.bubble);
    actors.push(a);
    return a;
  }
  function removeActor(a) {
    world.remove(a.p.group);
    a.bubble.remove();
    actors.splice(actors.indexOf(a), 1);
  }

  const keeper = addActor({ skin: "#b9805a", top: "#f2a65a", bottom: "#4a4a4a", hair: "#1c1715", mustache: true, kurta: true }, [-0.35, -0.4]);
  keeper.scale = 1;
  keeper.targetYaw = keeper.yaw = -0.35;
  // keeper's phone (in the right hand)
  const phoneScreen = canvasTexture(128, 256, drawPhone("idle"));
  const phone = new THREE.Group();
  phone.add(mesh(new RoundedBoxGeometry(0.15, 0.28, 0.025, 2, 0.01), "#111", { cast: false }));
  phone.add(mesh(new THREE.PlaneGeometry(0.13, 0.25), new THREE.MeshBasicMaterial({ map: phoneScreen.tex, toneMapped: false }), { z: 0.014, cast: false }));
  phone.position.set(0, -0.66, 0.06);
  phone.rotation.x = -0.2;
  keeper.p.armR.pivot.add(phone);
  const phoneGlow = new THREE.PointLight("#7dffb7", 0, 1.2, 2);
  phone.add(phoneGlow);

  function drawPhone(state) {
    return (ctx, w, h) => {
      ctx.fillStyle = "#f5f1ea";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#0b3d2e";
      ctx.fillRect(0, 0, w, 70);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(12, 20, 60, 8);
      ctx.fillRect(12, 38, 90, 16);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = "#fff";
        roundRect(ctx, 8, 82 + i * 28, w - 16, 22, 6);
        ctx.fill();
        ctx.fillStyle = i === 0 && state === "saved" ? "#16a34a" : "#d6d3d1";
        ctx.fillRect(16, 90 + i * 28, 50, 6);
      }
      ctx.fillStyle = state === "listening" ? "#ef4444" : state === "saved" ? "#16a34a" : "#ea580c";
      ctx.beginPath();
      ctx.arc(w / 2, h - 30, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(w / 2 - 4, h - 42, 8, 16);
    };
  }

  // ---------------------------------------------------------------- bubbles
  const v = new THREE.Vector3();
  function project(obj, dy = 0) {
    obj.getWorldPosition(v);
    v.y += dy;
    v.project(camera);
    return [(v.x * 0.5 + 0.5) * width, (-v.y * 0.5 + 0.5) * height];
  }
  const appBubble = document.createElement("div");
  appBubble.className = "scene-bubble app";
  overlay.appendChild(appBubble);

  function showBubble(el, text) {
    el.textContent = text;
    el.classList.add("show");
  }
  const hideBubble = (el) => el.classList.remove("show");

  // ---------------------------------------------------------------- time
  let simTime = 0;
  let timers = [];
  const wait = (ms) => new Promise((r) => timers.push({ at: simTime + ms / 1000, r }));
  const walk = (a, pts) =>
    new Promise((r) => {
      a.path = pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
      a.onArrive = r;
    });
  // clip = [visitIndex, line] of a pre-made voice clip; when sound is on we wait for it to finish
  async function say(a, text, ms, clip) {
    showBubble(a.bubble, text);
    a.talk = 1;
    const dur = clip && sound ? sound.line(...clip) : 0;
    await wait(Math.max(ms, dur ? dur + 250 : 0));
    a.talk = 0;
    hideBubble(a.bubble);
  }

  // props that move between actors
  const bag = new THREE.Group();
  bag.add(mesh(new RoundedBoxGeometry(0.3, 0.36, 0.2, 2, 0.03), "#d4a373"));
  bag.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.205), "#bc8a5f", { y: 0.15 }));
  bag.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), "#7cb518", { y: 0.22, x: 0.05 }));
  const cash = new THREE.Group();
  for (let i = 0; i < 3; i++) cash.add(mesh(new THREE.BoxGeometry(0.26, 0.012, 0.13), "#7fb069", { y: i * 0.014, x: i * 0.02 }));
  const pop = { obj: null, t: 1 };
  function popOnCounter(obj, x) {
    if (obj.parent) obj.parent.remove(obj);
    obj.position.set(x, 1.32, 0.35);
    obj.rotation.set(0, 0, 0);
    world.add(obj);
    pop.obj = obj;
    pop.t = 0;
  }
  function giveTo(obj, a) {
    if (obj.parent) obj.parent.remove(obj);
    obj.position.set(0, -0.78, 0.05);
    obj.rotation.set(0, 0, 0);
    a.p.armL.pivot.add(obj);
  }

  // ---------------------------------------------------------------- story
  let alive = true;
  const SPOT = [-1.75, 1.3];
  async function visit(v, i) {
    const c = addActor(v.look, [-5.3, 2.75]);
    onEvent({ type: "step", step: 1, visit: i });
    await walk(c, [
      [-2.4, 2.75],
      SPOT,
    ]);
    c.targetYaw = Math.atan2(keeper.p.group.position.x - SPOT[0], keeper.p.group.position.z - SPOT[1]);
    await wait(300);
    await say(c, v.ask, 2300, [i, "ask"]);
    if (v.bag) {
      keeper.armL = -1.1;
      await wait(450);
      popOnCounter(bag, -1.15);
      keeper.armL = 0;
      await wait(300);
    }
    if (v.cash) {
      c.armR = -1.2;
      await wait(400);
      popOnCounter(cash, -1.35);
      sound?.fx("coins");
      c.armR = 0;
    }
    if (v.later) await say(c, v.later, 1500, [i, "later"]);

    // the voice moment
    onEvent({ type: "step", step: 2, visit: i });
    keeper.armR = -1.35;
    await wait(500);
    phoneScreen.redraw(drawPhone("listening"));
    phoneGlow.intensity = 1.2;
    onEvent({ type: "listen", on: true });
    sound?.fx("mic");
    await wait(250);
    const words = v.say.split(" ");
    showBubble(keeper.bubble, v.say);
    keeper.talk = 1;
    const sayMs = sound ? sound.line(i, "say") : 0;
    const perWord = Math.max(320, sayMs / words.length);
    for (let k = 1; k <= words.length; k++) {
      onEvent({ type: "transcript", text: words.slice(0, k).join(" ") });
      await wait(perWord);
    }
    await wait(sayMs ? 450 : 700);
    keeper.talk = 0;
    hideBubble(keeper.bubble);
    onEvent({ type: "listen", on: false });
    phoneScreen.redraw(drawPhone("idle"));
    onEvent({ type: "reply", text: v.reply });
    showBubble(appBubble, "🔊 " + v.reply);
    const replyMs = sound ? sound.line(i, "reply") : 0;
    await wait(Math.max(2300, replyMs + 300));
    hideBubble(appBubble);
    if (v.confirm) await say(keeper, v.confirm, 800, [i, "confirm"]);

    onEvent({ type: "step", step: 3, visit: i });
    onEvent({ type: "entry", entry: { ...v.entry, at: Date.now() } });
    sound?.fx("ting");
    phoneScreen.redraw(drawPhone("saved"));
    await wait(600);
    keeper.armR = 0;
    phoneGlow.intensity = 0;
    if (v.bag) {
      c.armL = -0.5;
      await wait(350);
      giveTo(bag, c);
      c.armL = 0;
    }
    if (v.cash) {
      await wait(200);
      keeper.armL = -1.0;
      await wait(350);
      world.remove(cash);
      keeper.armL = 0;
    }
    await say(c, v.bye, 1300, [i, "bye"]);
    phoneScreen.redraw(drawPhone("idle"));
    const leaving = walk(c, [
      [SPOT[0] + 0.4, 3.55],
      [5.3, 3.55],
    ]);
    leaving.then(async () => {
      c.targetScale = 0;
      await wait(500);
      if (bag.parent === c.p.armL.pivot) c.p.armL.pivot.remove(bag);
      removeActor(c);
    });
    await wait(1500);
  }

  async function story() {
    await wait(600);
    for (let i = 0; alive; i = (i + 1) % VISITS.length) await visit(VISITS[i], i);
  }
  async function passersby() {
    const looks = [
      { skin: "#a86f4c", top: "#2a9d8f", bottom: "#264653", hair: "#111" },
      { skin: "#c48a65", top: "#8338ec", bottom: "#8338ec", hair: "#111", dress: true, accent: "#ffd166", bun: true },
      { skin: "#b07a55", top: "#e76f51", bottom: "#1d3557", hair: "#2b2118", scale: 0.95 },
    ];
    let k = 0;
    await wait(4500);
    while (alive) {
      const a = addActor(looks[k++ % looks.length], [5.3, 4.05]);
      a.speed = 1.25;
      await walk(a, [[-5.3, 4.05]]);
      a.targetScale = 0;
      await wait(500);
      removeActor(a);
      await wait(7000 + Math.random() * 6000);
    }
  }
  story();
  passersby();

  // ---------------------------------------------------------------- frame loop
  let width = 1;
  let height = 1;
  function resize() {
    width = host.clientWidth || 1;
    height = host.clientHeight || 1;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let px = 0;
  let py = 0;
  const onPointer = (e) => {
    const r = host.getBoundingClientRect();
    px = ((e.clientX - r.left) / r.width - 0.5) * 2;
    py = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  window.addEventListener("pointermove", onPointer);

  const angleLerp = (a, b, t) => {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };
  let camYaw = 0;
  let camPitch = 0;
  const clock = new THREE.Clock();
  let raf;
  function frame() {
    raf = requestAnimationFrame(frame);
    step(Math.min(clock.getDelta(), 0.05));
  }
  function step(dt) {
    simTime += dt;
    const due = timers.filter((t) => t.at <= simTime);
    timers = timers.filter((t) => t.at > simTime);
    due.forEach((t) => t.r());

    for (const a of actors) {
      const g = a.p.group;
      let walking = false;
      if (a.path.length) {
        const tgt = a.path[0];
        const d = tgt.clone().sub(g.position);
        d.y = 0;
        const dist = d.length();
        const step = a.speed * dt * (a.look.scale ? 0.85 : 1);
        if (dist <= step) {
          g.position.copy(tgt);
          a.path.shift();
          if (!a.path.length) {
            const r = a.onArrive;
            a.onArrive = null;
            r?.();
          }
        } else {
          g.position.addScaledVector(d, step / dist);
          a.targetYaw = Math.atan2(d.x, d.z);
          walking = true;
        }
      }
      a.yaw = angleLerp(a.yaw, a.targetYaw, Math.min(1, dt * 8));
      g.rotation.y = a.yaw;
      a.scale += (a.targetScale - a.scale) * Math.min(1, dt * 7);
      g.scale.setScalar(a.scale * (a.look.scale || 1));

      const P = a.p;
      if (walking) a.phase += dt * 7.5;
      else a.phase *= 0.9;
      const s = walking ? Math.sin(a.phase) : 0;
      P.legL.rotation.x = s * 0.6;
      P.legR.rotation.x = -s * 0.6;
      const lerp = (o, val) => (o.rotation.x += (val - o.rotation.x) * Math.min(1, dt * 9));
      lerp(P.armL.pivot, walking ? -s * 0.5 : a.armL);
      lerp(P.armR.pivot, walking ? s * 0.5 : a.armR);
      P.body.position.y = walking ? Math.abs(Math.sin(a.phase)) * 0.05 : Math.sin(simTime * 2 + a.yaw) * 0.008;
      P.head.rotation.x = a.talk ? Math.sin(simTime * 14) * 0.05 : P.head.rotation.x * 0.9;
      P.head.rotation.y = a === keeper && !a.talk ? Math.sin(simTime * 0.6) * 0.25 : P.head.rotation.y * 0.9;

      if (a.bubble.classList.contains("show")) {
        const [x, y] = project(P.head, 0.42 * (a.look.scale || 1) + 0.05);
        a.bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      }
    }
    if (appBubble.classList.contains("show")) {
      const [x, y] = project(phone, 0.32);
      appBubble.style.transform = `translate(${x}px, ${y}px) translate(-15%, -100%)`;
    }
    if (pop.obj && pop.t < 1) {
      pop.t = Math.min(1, pop.t + dt * 3);
      const e = 1 + 2.7 * Math.pow(pop.t - 1, 3) + 1.7 * Math.pow(pop.t - 1, 2);
      pop.obj.scale.setScalar(Math.max(0.001, e));
    }

    // leader line from the phone in his hand to the big phone card
    if (leader && card && card.offsetParent) {
      const hr = host.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      const [x1, y1] = project(phone);
      const x2 = cr.left - hr.left + 6;
      const y2 = cr.top - hr.top + cr.height * 0.32;
      leader.setAttribute("d", `M${x1},${y1} C${x1 + 60},${y1 - 40} ${x2 - 80},${y2} ${x2},${y2}`);
      leader.parentNode.style.opacity = 1;
      leaderDot?.setAttribute("cx", x1);
      leaderDot?.setAttribute("cy", y1);
    }

    // gentle camera drift + pointer parallax
    const motion = reducedMotion ? 0 : 1;
    camYaw += (px * 0.12 * motion + Math.sin(simTime * 0.15) * 0.04 * motion - camYaw) * 0.04;
    camPitch += (py * 0.05 * motion - camPitch) * 0.04;
    const withCard = Boolean(card?.offsetParent);
    target.x = withCard ? 0.9 : 0.15;
    const fit = Math.max(1, (withCard ? 1.32 : 1.0) / camera.aspect);
    const dist = 14.2 * fit;
    const yaw = 0.38 + camYaw;
    const pitch = 0.2 + camPitch;
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }
  frame();

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onPointer);
    renderer.dispose();
    renderer.domElement.remove();
    overlay.innerHTML = "";
    scene.traverse((o) => {
      o.geometry?.dispose();
    });
  };
}
