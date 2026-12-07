// SkillTwin's original articulated polar bear. One renderer, one animation loop.
import * as T from "three";
import { mountFallback } from "./bear-fallback.js";
let webgl;
function supportsWebGL() {
  if (webgl !== undefined) return webgl;
  try {
    const c = document.createElement("canvas"),
      gl = c.getContext("webgl2");
    webgl = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}
let renderer,
  current = null,
  debugModel = null;
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const reduced = () => motionPreference.matches;
const softShadow = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, "rgba(74,49,118,.28)");
  g.addColorStop(1, "rgba(74,49,118,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
};
import { motions } from "./character-motions.js";
export { motions };
export function mountCharacter(host, options = {}) {
  current?.dispose();
  if (!supportsWebGL()) {
    current = mountFallback(host, options);
    return current;
  }
  let disposed = false,
    frame = 0,
    last = 0,
    lastDraw = 0,
    warmFrame = 0,
    readyResolve = null,
    time = 0,
    angle = Number(options.angle) || 0,
    drag = null,
    paused = options.paused === true,
    visible = true,
    interactUntil = 0,
    temporary = "cheer",
    renderMilliseconds = 0,
    renderFrames = 0,
    qualityReduced = false,
    snapshot = false,
    frameIntervalAverage = 0;
  let pose = motions[options.pose] ? options.pose : "idle";
  const scene = new T.Scene(),
    rig = new T.Group();
  scene.add(rig);
  const materials = [],
    geometries = [],
    textures = [];
  const mat = (color, roughness = 0.72) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness: 0 });
    materials.push(m);
    return m;
  };
  const fur = mat("#f8fbff"),
    belly = mat("#fffdf8"),
    pink = mat("#efc6d0"),
    black = mat("#262337", 0.25),
    iris = mat("#413547", 0.23),
    white = mat("#ffffff", 0.2),
    purple = mat("#176ff3"),
    lilac = mat("#63c7ff"),
    gold = mat("#f2b858", 0.3),
    mint = mat("#9dd8c5"),
    pawShade = mat("#d9cad8");
  const sphere = new T.SphereGeometry(1, 32, 24);
  geometries.push(sphere);
  function ell(parent, x, y, z, sx, sy, sz, m = fur) {
    const o = new T.Mesh(sphere, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    parent.add(o);
    return o;
  }
  function group(parent, x, y, z) {
    const o = new T.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function tube(parent, points, r, m) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    const geo = new T.TubeGeometry(curve, 24, r, 8, false);
    geometries.push(geo);
    const o = new T.Mesh(geo, m);
    parent.add(o);
    return o;
  }
  const body = group(rig, 0, 0.93, 0);
  const growth = Number(options.growth) || 1;
  body.scale.setScalar(growth >= 10 ? 1.06 : growth >= 5 ? 1.03 : 1);
  if (growth >= 5) {
    ell(body, 0, 0.24, 0.47, 0.055, 0.07, 0.025, mat("#36b4ff", 0.3));
  }
  const torsoGeometry = sphere.clone();
  const positions = torsoGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const width = 0.96 - 0.13 * positions.getY(i);
    positions.setX(i, positions.getX(i) * width);
    positions.setZ(i, positions.getZ(i) * width);
  }
  torsoGeometry.computeVertexNormals();
  geometries.push(torsoGeometry);
  const torso = new T.Mesh(torsoGeometry, fur);
  torso.position.set(0, 0.08, 0);
  torso.scale.set(0.55, 0.64, 0.43);
  body.add(torso);
  ell(body, 0, 0.02, 0.368, 0.34, 0.43, 0.09, belly);
  const legs = [-1, 1].map((side) => {
    const p = group(rig, side * 0.29, 0.48, 0);
    ell(p, 0, -0.12, 0.015, 0.235, 0.33, 0.235);
    ell(p, 0, -0.3, 0.18, 0.275, 0.18, 0.35);
    for (const x of [-0.075, 0.075])
      tube(
        p,
        [
          [x, -0.27, 0.51],
          [x, -0.31, 0.523],
        ],
        0.005,
        pawShade,
      );
    return p;
  });
  const arms = [-1, 1].map((side) => {
    const p = group(body, side * 0.49, 0.43, 0);
    ell(p, side * 0.065, -0.3, 0.02, 0.19, 0.4, 0.205);
    ell(p, side * 0.07, -0.57, 0.07, 0.185, 0.205, 0.205);
    // Rounded mitten silhouette; short thumb and shallow finger folds stay attached.
    ell(p, side * 0.07 - side * 0.14, -0.54, 0.13, 0.065, 0.095, 0.078);
    for (const x of [-0.065, 0.025])
      tube(
        p,
        [
          [side * 0.07 + x, -0.62, 0.258],
          [side * 0.07 + x, -0.67, 0.248],
        ],
        0.005,
        pawShade,
      );
    p.rotation.z = side * 0.16;
    return p;
  });
  const head = group(body, 0, 1.08, 0.02);
  [-1, 1].forEach((s) => {
    ell(head, s * 0.47, 0.48, -0.02, 0.235, 0.25, 0.18);
    ell(head, s * 0.47, 0.49, 0.13, 0.125, 0.14, 0.044, pink);
  });
  ell(head, 0, 0, 0, 0.66, 0.61, 0.55);
  ell(head, 0, -0.23, 0.44, 0.36, 0.24, 0.17, belly);
  const eyes = [-1, 1].map((s) => {
    const e = group(head, s * 0.255, 0.015, 0.54);
    ell(e, 0, 0, 0, 0.105, 0.125, 0.052, iris);
    ell(e, s * -0.008, 0.0, 0.04, 0.071, 0.098, 0.03, black);
    ell(e, -0.026, 0.039, 0.066, 0.026, 0.03, 0.012, white);
    ell(e, 0.025, -0.035, 0.066, 0.011, 0.013, 0.009, white);
    return e;
  });
  [-1, 1].forEach((s) => {
    ell(head, s * 0.38, -0.155, 0.437, 0.1, 0.054, 0.018, pink);
    tube(
      head,
      [
        [s * 0.18, 0.19, 0.49],
        [s * 0.24, 0.205, 0.485],
        [s * 0.3, 0.19, 0.465],
      ],
      0.012,
      iris,
    );
  });
  ell(head, 0, -0.16, 0.606, 0.128, 0.085, 0.077, black);
  ell(head, -0.033, -0.135, 0.672, 0.033, 0.012, 0.008, white);
  tube(
    head,
    [
      [0, -0.215, 0.605],
      [0, -0.27, 0.603],
    ],
    0.012,
    iris,
  );
  tube(
    head,
    [
      [-0.14, -0.285, 0.57],
      [-0.08, -0.32, 0.59],
      [0, -0.275, 0.6],
      [0.08, -0.32, 0.59],
      [0.14, -0.285, 0.57],
    ],
    0.013,
    iris,
  );
  const clothes = group(body, 0, 0, 0),
    headwear = group(head, 0, 0, 0),
    extras = group(body, 0, 0, 0),
    shoes = [];
  const sleeves = arms.map((a) => {
    const g = group(a, 0, 0, 0);
    ell(
      g,
      Math.sign(a.position.x) * 0.065,
      -0.27,
      0.02,
      0.205,
      0.32,
      0.22,
      purple,
    );
    return g;
  });
  const hoodie = ell(clothes, 0, 0.13, -0.004, 0.589, 0.72, 0.45, purple);
  const pocket = ell(clothes, 0, -0.09, 0.427, 0.25, 0.14, 0.035, lilac);
  tube(
    clothes,
    [
      [-0.16, 0.66, 0.37],
      [0, 0.51, 0.46],
      [0.16, 0.66, 0.37],
    ],
    0.026,
    lilac,
  );
  tube(
    clothes,
    [
      [-0.07, 0.5, 0.46],
      [-0.07, 0.31, 0.46],
    ],
    0.012,
    white,
  );
  tube(
    clothes,
    [
      [0.07, 0.5, 0.46],
      [0.07, 0.31, 0.46],
    ],
    0.012,
    white,
  );
  const scarf = group(extras, 0, 0.61, 0.025);
  ell(scarf, 0, 0, 0.02, 0.45, 0.105, 0.37, lilac);
  const fabric = new T.Shape();
  fabric.moveTo(-0.07, 0.2);
  fabric.lineTo(0.07, 0.2);
  fabric.quadraticCurveTo(0.09, 0.2, 0.09, 0.18);
  fabric.lineTo(0.09, -0.2);
  fabric.quadraticCurveTo(0.09, -0.24, 0.05, -0.24);
  fabric.lineTo(-0.05, -0.24);
  fabric.quadraticCurveTo(-0.09, -0.24, -0.09, -0.2);
  fabric.lineTo(-0.09, 0.18);
  fabric.quadraticCurveTo(-0.09, 0.2, -0.07, 0.2);
  const fabricGeo = new T.ExtrudeGeometry(fabric, {
    depth: 0.028,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.012,
    bevelSegments: 3,
    steps: 1,
  });
  geometries.push(fabricGeo);
  for (const [x, y, z, rot, m] of [
    [0.1, -0.22, 0.48, -0.08, lilac],
    [0.28, -0.16, 0.46, 0.12, purple],
  ]) {
    const tail = new T.Mesh(fabricGeo, m);
    tail.position.set(x, y, z);
    tail.rotation.z = rot;
    scarf.add(tail);
  }
  const badge = group(extras, -0.32, 0.32, 0.38);
  ell(badge, 0, 0, 0, 0.095, 0.11, 0.04, gold);
  ell(badge, 0, 0.015, 0.04, 0.04, 0.04, 0.01, white);
  const bag = group(extras, 0.37, 0.05, -0.26);
  ell(bag, 0.15, 0.2, -0.08, 0.27, 0.39, 0.18, mint);
  tube(
    bag,
    [
      [-0.22, 0.62, 0.25],
      [-0.32, 0.35, 0.42],
      [-0.22, -0.2, 0.35],
    ],
    0.035,
    mint,
  );
  const cap = group(headwear, 0, 0.46, 0);
  ell(cap, 0, 0.02, -0.02, 0.58, 0.26, 0.46, purple);
  ell(cap, 0.03, -0.11, 0.44, 0.48, 0.042, 0.29, lilac);
  ell(cap, 0, 0.27, 0, 0.05, 0.035, 0.05, lilac);
  const beanie = group(headwear, 0, 0.5, 0);
  ell(beanie, 0, 0.02, -0.02, 0.58, 0.28, 0.46, mint);
  ell(beanie, 0, -0.1, 0.015, 0.6, 0.09, 0.48, mint);
  ell(beanie, 0, 0.32, 0, 0.13, 0.13, 0.13, belly);
  const glasses = group(headwear, 0, 0.015, 0.51);
  [-1, 1].forEach((s) => {
    const geo = new T.TorusGeometry(0.142, 0.018, 8, 36);
    geometries.push(geo);
    const ring = new T.Mesh(geo, black);
    ring.position.set(s * 0.245, 0, 0.016);
    glasses.add(ring);
  });
  tube(
    glasses,
    [
      [-0.1, 0, 0.02],
      [0, 0.035, 0.04],
      [0.1, 0, 0.02],
    ],
    0.016,
    black,
  );
  const headphones = group(headwear, 0, 0, 0);
  tube(
    headphones,
    [
      [-0.66, 0.02, 0],
      [-0.67, 0.4, 0],
      [-0.4, 0.65, 0],
      [0, 0.7, 0],
      [0.4, 0.65, 0],
      [0.67, 0.4, 0],
      [0.66, 0.02, 0],
    ],
    0.057,
    purple,
  );
  [-1, 1].forEach((s) => {
    ell(headphones, s * 0.655, -0.04, 0, 0.115, 0.23, 0.22, purple);
    ell(headphones, s * 0.73, -0.04, 0.015, 0.052, 0.17, 0.16, lilac);
  });
  legs.forEach((leg, s) =>
    shoes.push(ell(leg, 0, -0.31, 0.2, 0.292, 0.18, 0.36, lilac)),
  );
  const floor = group(scene, 0, 0.015, 0);
  const fg = new T.CylinderGeometry(0.91, 0.86, 0.1, 64);
  geometries.push(fg);
  const fm = mat("#d9ccf2");
  const platform = new T.Mesh(fg, fm);
  floor.add(platform);
  const shadowTex = softShadow();
  textures.push(shadowTex);
  const sg = new T.PlaneGeometry(1.9, 1.5);
  geometries.push(sg);
  const sm = new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  materials.push(sm);
  const shadow = new T.Mesh(sg, sm);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.075;
  floor.add(shadow);
  scene.add(new T.HemisphereLight("#fffefa", "#b3a2ce", 1.7));
  const key = new T.DirectionalLight("#fff2e5", 2.5);
  key.position.set(-3, 5, 5);
  scene.add(key);
  const rim = new T.DirectionalLight("#cfc1ff", 1.6);
  rim.position.set(3, 3, -3);
  scene.add(rim);
  const camera = new T.OrthographicCamera(-1.75, 1.75, 1.75, -1.75, 0.1, 30);
  camera.position.set(0, 1.9, 7);
  camera.lookAt(0, 1.38, 0);
  const fallback = host.querySelector(".st-bear-fallback");
  try {
    if (!renderer) {
      renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: devicePixelRatio < 2,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
    }
    renderer.domElement.style.opacity = "0";
    host.append(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");
  } catch {
    materials.forEach((m) => m.dispose());
    geometries.forEach((g) => g.dispose());
    textures.forEach((t) => t.dispose());
    current = mountFallback(host, options);
    return current;
  }
  const size = () => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    const a = w / h;
    camera.left = -1.65 * a;
    camera.right = 1.65 * a;
    camera.top = 1.65;
    camera.bottom = -1.65;
    camera.updateProjectionMatrix();
    render();
  };
  function setAppearance(a = {}) {
    options = { ...options, ...a };
    fur.color.set(options.color || "#f8fbff");
    clothes.visible = options.outfit === "hoodie";
    sleeves.forEach((s) => (s.visible = clothes.visible));
    scarf.visible = options.accessory === "scarf";
    badge.visible = options.accessory === "badge";
    bag.visible = options.accessory === "backpack";
    cap.visible = options.hat === "cap";
    beanie.visible = options.hat === "beanie";
    glasses.visible = options.glasses === "glasses";
    headphones.visible = options.headphones === "headphones";
    shoes.forEach((s) => (s.visible = options.shoes === "sneakers"));
    render();
  }
  function render() {
    if (disposed || !renderer || !host.isConnected) return;
    const before = performance.now();
    renderer.render(scene, camera);
    renderMilliseconds =
      renderMilliseconds * 0.9 + (performance.now() - before) * 0.1;
    renderFrames++;
    // Reduce pixel work after warm-up on slow GPUs, without changing animation tempo.
    if (
      !qualityReduced &&
      renderFrames > 20 &&
      renderMilliseconds > 28 &&
      renderer.getPixelRatio() > 1
    ) {
      renderer.setPixelRatio(1);
      qualityReduced = true;
      size();
    }
  }
  function loop(now) {
    if (disposed) return;
    frame = 0;
    if (!visible || document.hidden || (paused && !snapshot)) return;
    if (!snapshot && !reduced() && now - lastDraw < 32) {
      frame = requestAnimationFrame(loop);
      return;
    }
    frameIntervalAverage =
      frameIntervalAverage * 0.85 +
      Math.min(500, Math.max(0, now - lastDraw)) * 0.15;
    lastDraw = now;
    const dt = Math.min(0.15, Math.max(0, (now - last) / 1000) || 0.033);
    last = now;
    time += dt;
    const m = now < interactUntil ? temporary : pose,
      t = time;
    const motion = !reduced(),
      s = Math.sin(t * 2.4),
      walk = m === "walk" && motion,
      dance = m === "dance" && motion,
      joy = m === "cheer" && motion,
      wave = m === "wave" && motion,
      sleep = m === "sleep",
      think = m === "think";
    const damp = (o, k, v) =>
      (o[k] = reduced() || snapshot ? v : T.MathUtils.damp(o[k], v, 8, dt));
    damp(
      rig.rotation,
      "y",
      (angle * Math.PI) / 180 + (dance ? 0.15 * Math.sin(t * 3) : 0),
    );
    damp(
      rig.position,
      "y",
      m === "jump" && motion ? Math.max(0, Math.sin(t * 4)) * 0.22 : 0,
    );
    damp(body.rotation, "x", m === "bow" ? 0.18 : 0);
    damp(rig.rotation, "z", dance ? 0.06 * Math.sin(t * 4) : sleep ? 0.08 : 0);
    damp(
      body.position,
      "y",
      0.93 +
        (sleep ? -0.15 : m === "sit" ? -0.25 : m === "bow" ? -0.04 : 0) +
        (motion ? Math.sin(t * 2) * 0.014 : 0) +
        (joy ? Math.max(0, Math.sin(t * 7)) * 0.1 : 0),
    );
    damp(
      head.rotation,
      "z",
      sleep ? -0.18 : think ? 0.13 : wave ? 0.045 : Math.sin(t * 0.7) * 0.025,
    );
    damp(
      head.rotation,
      "x",
      sleep ? 0.17 : think ? 0.09 : m === "bow" ? 0.28 : 0,
    );
    arms.forEach((a, i) => {
      const side = i ? 1 : -1;
      let z = side * 0.16,
        x = 0;
      if (wave && i === 1) z = 2.12 + Math.sin(t * 8) * 0.22;
      if (joy) z = side * (2.2 + Math.sin(t * 7) * 0.1);
      if (dance) {
        z = side * (0.8 + 0.5 * Math.sin(t * 4 + side));
        x = 0.25 * Math.cos(t * 4 + side);
      }
      if (walk) x = Math.sin(t * 5 + i * Math.PI) * 0.46;
      if (m === "stretch") z = side * 1.45;
      if (sleep) z = side * 0.43;
      if (think && i === 1) {
        z = 1.12;
        x = -0.62;
      }
      if (m === "point" && i === 1) {
        z = 1.3;
        x = -0.35;
      }
      if (m === "cross") {
        z = -side * 0.45;
        x = -0.85;
      }
      if (m === "jump") {
        z = side * 0.8;
        x = -0.12;
      }
      if (m === "sit") {
        z = side * 0.28;
        x = -0.25;
      }
      damp(a.rotation, "z", z);
      damp(a.rotation, "x", x);
    });
    legs.forEach((l, i) =>
      damp(
        l.rotation,
        "x",
        walk
          ? Math.sin(t * 5 + i * Math.PI) * 0.4
          : m === "sit"
            ? -0.8
            : dance
              ? Math.sin(t * 4 + i * Math.PI) * 0.13
              : 0,
      ),
    );
    const blink = motion
      ? Math.pow(Math.max(0, Math.cos(t * 1.23 + 1.6)), 120)
      : 0;
    eyes.forEach((e) => {
      e.scale.y = reduced()
        ? sleep
          ? 0.09
          : 1
        : T.MathUtils.damp(
            e.scale.y,
            sleep ? 0.09 : joy ? 0.63 : Math.max(0.09, 1 - blink),
            24,
            dt,
          );
    });
    render();
    if (renderFrames > 30 && frameIntervalAverage > 50 && !snapshot) {
      queueMicrotask(() => {
        if (!disposed) contextLost();
      });
      return;
    }
    if (motion && !snapshot) frame = requestAnimationFrame(loop);
  }
  const start = () => {
    if (!disposed && !frame && visible && !document.hidden && !paused) {
      last = performance.now();
      lastDraw = last;
      frame = requestAnimationFrame(loop);
    }
  };
  const observer = new IntersectionObserver(
    (e) => {
      visible = e[0].isIntersecting;
      if (visible) start();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    { threshold: 0.01 },
  );
  observer.observe(host);
  const resize = new ResizeObserver(size);
  resize.observe(host);
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else start();
  };
  document.addEventListener("visibilitychange", onVisibility);
  motionPreference.addEventListener("change", onVisibility);
  const react = (p = "cheer") => {
    temporary = p;
    interactUntil = performance.now() + 2700;
    start();
    options.onTouch?.();
  };
  const down = (e) => {
    if (e.target.closest("button") && e.target !== host) return;
    drag = { x: e.clientX, angle };
    host.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (drag && options.rotatable) {
      angle = drag.angle + (e.clientX - drag.x) * 0.55;
      start();
    }
  };
  const up = (e) => {
    if (drag) {
      if (Math.abs(e.clientX - drag.x) < 8) react();
      else options.onRotate?.(angle);
      drag = null;
    }
  };
  const keydown = (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === host) {
      e.preventDefault();
      react();
    }
  };
  host.addEventListener("pointerdown", down);
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerup", up);
  const cancel = () => {
    drag = null;
  };
  host.addEventListener("pointercancel", cancel);
  host.addEventListener("lostpointercapture", cancel);
  host.addEventListener("keydown", keydown);
  const api = {
    setPose(p) {
      pose = motions[p] ? p : "idle";
      interactUntil = 0;
      start();
      if (reduced() || paused) {
        snapshot = true;
        loop(performance.now());
        ((snapshot = false), (frameIntervalAverage = 0));
      }
    },
    setAppearance,
    setAngle(a) {
      angle = Number(a) || 0;
      start();
    },
    react,
    pause(value) {
      paused = value;
      cancelAnimationFrame(frame);
      frame = 0;
      if (!value) start();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(warmFrame);
      readyResolve?.(false);
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionPreference.removeEventListener("change", onVisibility);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", cancel);
      host.removeEventListener("lostpointercapture", cancel);
      renderer?.domElement.removeEventListener("webglcontextlost", contextLost);
      host.removeEventListener("keydown", keydown);
      materials.forEach((m) => m.dispose());
      geometries.forEach((g) => g.dispose());
      textures.forEach((t) => t.dispose());
      scene.clear();
      renderer.renderLists.dispose();
      renderer.domElement.remove();
      if (current === api) current = null;
    },
  };
  function contextLost(event) {
    event?.preventDefault();
    const saved = { ...options, pose, angle, paused };
    api.dispose();
    renderer?.dispose();
    renderer = null;
    webgl = false;
    debugModel = null;
    Object.assign(api, mountFallback(host, saved));
    current = api;
  }
  renderer.domElement.addEventListener("webglcontextlost", contextLost);
  debugModel = () => ({
    body: body.position.toArray(),
    root: rig.rotation.toArray(),
    head: head.rotation.toArray(),
    arms: arms.map((a) => a.rotation.toArray()),
    camera: [camera.left, camera.right, camera.top, camera.bottom],
    host: [host.clientWidth, host.clientHeight],
    time,
    paused,
    renderFrames,
    frameIntervalAverage: Math.round(frameIntervalAverage),
    averageRenderMilliseconds: Math.round(renderMilliseconds * 100) / 100,
    pixelRatio: renderer?.getPixelRatio(),
  });
  current = api;
  setAppearance(options);
  size();
  if (paused) {
    snapshot = true;
    loop(performance.now());
    ((snapshot = false), (frameIntervalAverage = 0));
  } else start();
  api.ready = new Promise((resolve) => {
    readyResolve = resolve;
    let passes = 0;
    const warm = () => {
      warmFrame = 0;
      if (disposed) {
        resolve(false);
        return;
      }
      render();
      if (++passes < 2) warmFrame = requestAnimationFrame(warm);
      else {
        renderer.domElement.style.opacity = "1";
        if (fallback) fallback.hidden = true;
        host.dataset.render = "webgl";
        resolve(true);
      }
    };
    warmFrame = requestAnimationFrame(warm);
  });
  return api;
}
export function disposeCharacter() {
  current?.dispose();
  current = null;
  debugModel = null;
}
export function characterDiagnostics() {
  return {
    model: debugModel?.(),
    mounted: !!current,
    mode: webgl ? "webgl" : "vector",
    geometries: renderer?.info.memory.geometries || 0,
    textures: renderer?.info.memory.textures || 0,
    calls: renderer?.info.render.calls || 0,
  };
}
