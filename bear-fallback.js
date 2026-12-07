// Original vector artwork and articulated animation for devices without WebGL.
let uid = 0;
export function bearSVG() {
  const id = "twin-vector-" + ++uid;
  return `<svg class="st-twin st-bear st-vector-bear" viewBox="0 0 260 300" aria-label="Твин — белый медведь" role="img"><defs><radialGradient id="${id}-fur" cx="30%" cy="20%" r="85%"><stop stop-color="#fffef8"/><stop offset=".6" stop-color="#f8fbff"/><stop offset="1" stop-color="#ced9e2"/></radialGradient><radialGradient id="${id}-muzzle" cx="30%" cy="20%" r="90%"><stop stop-color="#fffefa"/><stop offset="1" stop-color="#eee4df"/></radialGradient><radialGradient id="${id}-dark" cx="25%" cy="15%" r="85%"><stop stop-color="#515e6a"/><stop offset="1" stop-color="#25323d"/></radialGradient><linearGradient id="${id}-purple" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#a0c5e5"/><stop offset="1" stop-color="#6c98bf"/></linearGradient></defs><ellipse cx="130" cy="277" rx="80" ry="14" fill="#a1bad0" opacity=".32"/><ellipse cx="130" cy="272" rx="80" ry="12" fill="#d0e1ef"/><ellipse cx="130" cy="271" rx="50" ry="7" fill="#809eb9" opacity=".12"/><g class="vb-root"><g class="vb-leg-left" fill="url(#${id}-fur)"><ellipse cx="105" cy="244" rx="25" ry="27"/><ellipse cx="104" cy="261" rx="29" ry="17"/><path data-vb-shoes d="M77 254q27-15 55 0v14q-26 15-55-2Z" fill="#8bb0d1"/></g><g class="vb-leg-right" fill="url(#${id}-fur)"><ellipse cx="155" cy="244" rx="25" ry="27"/><ellipse cx="156" cy="261" rx="29" ry="17"/><path data-vb-shoes d="M129 254q27-15 55 0v14q-26 15-55-2Z" fill="#8bb0d1"/></g><g class="vb-body"><g fill="url(#${id}-fur)"><ellipse cx="130" cy="203" rx="48" ry="59"/><ellipse cx="130" cy="207" rx="32" ry="42" fill="#fffaf4"/></g><g data-vb-outfit><path d="M90 153q40-12 80 0l10 72q-50 40-100 0Z" fill="url(#${id}-purple)"/><path d="m115 158 15 12 15-12m-21 14v15m12-15v15m-27 25q21-11 42 0v21h-42Z" fill="none" stroke="#bdd8f0" stroke-width="3" stroke-linecap="round"/></g><g class="vb-arm-left" fill="url(#${id}-fur)"><ellipse cx="78" cy="204" rx="16" ry="40" transform="rotate(13 78 204)"/><ellipse cx="72" cy="231" rx="17" ry="18"/><path d="m66 237 1 5m7-5 1 5" stroke="#bdc7cf" stroke-width="1.2" stroke-linecap="round" fill="none"/><path data-vb-outfit d="M64 174q14-15 28-1l-8 42-26-6Z" fill="url(#${id}-purple)"/></g><g class="vb-arm-right" fill="url(#${id}-fur)"><ellipse cx="182" cy="204" rx="16" ry="40" transform="rotate(-13 182 204)"/><ellipse cx="188" cy="231" rx="17" ry="18"/><path d="m183 237 1 5m7-5 1 5" stroke="#bdc7cf" stroke-width="1.2" stroke-linecap="round" fill="none"/><path data-vb-outfit d="M169 173q15-14 28 1l5 35-26 6Z" fill="url(#${id}-purple)"/></g><g data-vb-scarf><path d="M91 160q39 13 78 0v16q-39 14-78 0Z" fill="#a1c6e7"/><path d="m138 175 17-2-4 38-18-2Z" fill="#78a5cc"/><path d="m153 172 13-2 4 30-16 2Z" fill="#94bbdd"/></g><g data-vb-badge><path d="m93 189-3 22 10-5 9 5-2-22" fill="#8bb0d1"/><circle cx="100" cy="186" r="12" fill="#efc673"/><path d="m100 178 2 5 6 1-5 4 1 5-4-3-5 3 1-5-4-4 5-1z" fill="#fff1bb"/></g><g data-vb-backpack><path d="M168 178q19-10 27 5v46q-12 19-27 0Z" fill="#90c7b2"/><path d="m150 166 9 42" stroke="#79b39f" stroke-width="5"/></g><g class="vb-head"><g fill="url(#${id}-fur)"><circle cx="75" cy="66" r="26"/><circle cx="185" cy="66" r="26"/><circle cx="75" cy="66" r="14" fill="#ebc6d1"/><circle cx="185" cy="66" r="14" fill="#ebc6d1"/><ellipse cx="130" cy="108" rx="73" ry="65"/></g><ellipse cx="130" cy="132" rx="35" ry="27" fill="url(#${id}-muzzle)"/><ellipse cx="83" cy="128" rx="12" ry="5" fill="#edc7d4"/><ellipse cx="177" cy="128" rx="12" ry="5" fill="#edc7d4"/><g class="vb-eye-left"><ellipse cx="103" cy="107" rx="10" ry="13" fill="url(#${id}-dark)"/><ellipse cx="100" cy="102" rx="3.5" ry="4.3" fill="#fff"/><circle cx="106" cy="112" r="1.5" fill="#fff"/></g><g class="vb-eye-right"><ellipse cx="157" cy="107" rx="10" ry="13" fill="url(#${id}-dark)"/><ellipse cx="154" cy="102" rx="3.5" ry="4.3" fill="#fff"/><circle cx="160" cy="112" r="1.5" fill="#fff"/></g><path d="M94 87q8-4 16-1m40 0q8-3 16 1" fill="none" stroke="#a6afb7" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="130" cy="128" rx="14" ry="9" fill="url(#${id}-dark)"/><ellipse cx="126" cy="125" rx="4" ry="1.7" fill="#7f8d99"/><path d="M130 137v9m0 0q-11 12-22 0m22 0q11 12 22 0" stroke="#505d68" stroke-width="2.6" fill="none" stroke-linecap="round"/><g data-vb-glasses fill="none" stroke="#485a69" stroke-width="3"><circle cx="103" cy="108" r="18"/><circle cx="157" cy="108" r="18"/><path d="M121 105q9-5 18 0"/></g><g data-vb-cap><path d="M70 67q2-39 60-40 54 0 61 40Z" fill="#88b1d4"/><path d="M98 67q52-9 103 9-27 19-75 6Z" fill="#6d97bb"/></g><g data-vb-beanie><path d="M71 66q-5-44 59-44 63 0 59 44Z" fill="#9bd2bf"/><rect x="69" y="58" width="122" height="17" rx="8" fill="#b5e0ce"/><circle cx="130" cy="22" r="14" fill="#d0ecdd"/></g><g data-vb-headphones><path d="M59 110V82c0-70 142-70 142 0v28" fill="none" stroke="#7ca5c8" stroke-width="9"/><rect x="51" y="92" width="19" height="40" rx="9" fill="#98bdde"/><rect x="190" y="92" width="19" height="40" rx="9" fill="#98bdde"/></g></g></g></g></svg>`;
}
export function mountFallback(host, options = {}) {
  host.dataset.render = "vector";
  const fallback =
    host.querySelector(".st-bear-fallback") ||
    host.appendChild(document.createElement("div"));
  fallback.className = "st-bear-fallback";
  fallback.hidden = false;
  fallback.innerHTML = bearSVG();
  const svg = fallback.querySelector("svg"),
    q = (s) => svg.querySelector(s),
    parts = {
      root: q(".vb-root"),
      body: q(".vb-body"),
      head: q(".vb-head"),
      left: q(".vb-arm-left"),
      right: q(".vb-arm-right"),
      ll: q(".vb-leg-left"),
      lr: q(".vb-leg-right"),
      el: q(".vb-eye-left"),
      er: q(".vb-eye-right"),
    };
  let pose = options.pose || "idle",
    angle = Number(options.angle) || 0,
    frame = 0,
    last = 0,
    lastDraw = 0,
    frames = 0,
    t = 0,
    paused = options.paused === true,
    visible = true,
    disposed = false,
    temporary = "",
    until = 0,
    drag = null,
    snapshot = false;
  const smooth = { left: 0, right: 0, head: 0, body: 0, root: 0 };
  const preference = matchMedia("(prefers-reduced-motion: reduce)"),
    reduced = () => preference.matches;
  const apply = (p, a = {}) =>
    svg
      .querySelectorAll(p)
      .forEach((el) => (el.style.display = a ? "" : "none"));
  function setAppearance(a) {
    options = { ...options, ...a };
    apply("[data-vb-outfit]", options.outfit === "hoodie");
    apply("[data-vb-shoes]", options.shoes === "sneakers");
    for (const [id, yes] of Object.entries({
      scarf: options.accessory === "scarf",
      badge: options.accessory === "badge",
      backpack: options.accessory === "backpack",
      cap: options.hat === "cap",
      beanie: options.hat === "beanie",
      glasses: options.glasses === "glasses",
      headphones: options.headphones === "headphones",
    }))
      apply(`[data-vb-${id}]`, yes);
    const stops = svg.querySelectorAll("radialGradient:first-child stop");
    stops[1].setAttribute(
      "stop-color",
      !options.color ||
        ["#f6fbff", "#fffaf2", "#f8fbff"].includes(options.color)
        ? "#f8fbff"
        : options.color,
    );
    start();
  }
  function loop(now) {
    frame = 0;
    if (disposed || (paused && !snapshot) || !visible || document.hidden)
      return;
    if (!snapshot && !reduced() && now - lastDraw < 32) {
      frame = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    frames++;
    const dt = Math.min(0.15, Math.max(0, (now - last) / 1000) || 0.033);
    last = now;
    t += dt;
    const m = now < until ? temporary : pose,
      move = !reduced(),
      wave = m === "wave" && move,
      joy = m === "cheer" && move,
      dance = m === "dance" && move,
      walk = m === "walk" && move,
      sleep = m === "sleep";
    const target = {
      left: joy
        ? 115 + Math.sin(t * 7) * 8
        : dance
          ? 45 + Math.sin(t * 4) * 25
          : m === "stretch"
            ? 85
            : walk
              ? Math.sin(t * 5) * 15
              : 0,
      right: wave
        ? -135 - Math.sin(t * 8) * 12
        : joy
          ? -115 - Math.sin(t * 7) * 8
          : dance
            ? -45 - Math.sin(t * 4 + 1) * 25
            : m === "stretch"
              ? -85
              : m === "think"
                ? -55
                : walk
                  ? -Math.sin(t * 5) * 15
                  : 0,
      head: sleep
        ? 12
        : m === "think"
          ? -9
          : move
            ? Math.sin(t * 0.8) * 1.6
            : 0,
      body: sleep
        ? 10
        : joy
          ? -Math.max(0, Math.sin(t * 7)) * 7
          : move
            ? Math.sin(t * 2) * 1.3
            : 0,
      root: dance ? Math.sin(t * 4) * 3 : 0,
    };
    if (m === "sit") target.body = 15;
    if (m === "point") target.right = -78;
    if (m === "cross") {
      target.left = -20;
      target.right = 20;
    }
    if (m === "jump") {
      target.left = 45;
      target.right = -45;
    }
    if (m === "bow") {
      target.head = 16;
      target.body = 4;
    }
    for (const k in target)
      smooth[k] +=
        (target[k] - smooth[k]) *
        (reduced() || snapshot ? 1 : 1 - Math.exp(-dt * 9));
    parts.root.setAttribute(
      "transform",
      `translate(0 ${m === "jump" && move ? -Math.max(0, Math.sin(t * 4)) * 16 : 0}) rotate(${smooth.root} 130 265)`,
    );
    parts.body.setAttribute("transform", `translate(0 ${smooth.body})`);
    parts.head.setAttribute("transform", `rotate(${smooth.head} 130 158)`);
    parts.left.setAttribute("transform", `rotate(${smooth.left} 84 172)`);
    parts.right.setAttribute("transform", `rotate(${smooth.right} 176 172)`);
    parts.ll.setAttribute(
      "transform",
      `rotate(${walk ? Math.sin(t * 5) * 8 : 0} 105 240)`,
    );
    parts.lr.setAttribute(
      "transform",
      `rotate(${walk ? -Math.sin(t * 5) * 8 : 0} 155 240)`,
    );
    const sy = sleep
      ? 0.08
      : move
        ? Math.max(0.09, 1 - Math.pow(Math.max(0, Math.cos(t * 1.2 + 1.5)), 85))
        : 1;
    for (const eye of [parts.el, parts.er])
      eye.setAttribute(
        "transform",
        `translate(0 ${107 * (1 - sy)}) scale(1 ${sy})`,
      );
    // Approximate turn is deliberately modest; full perspective is provided by 3D.
    svg.style.transform = `perspective(650px) rotateY(${Math.sin((angle * Math.PI) / 180) * 22}deg)`;
    if (move && !snapshot) frame = requestAnimationFrame(loop);
  }
  function start() {
    if (!frame && !disposed && !paused && visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }
  const resize = new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    if (visible) start();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });
  resize.observe(host);
  const visibility = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    start();
  };
  document.addEventListener("visibilitychange", visibility);
  preference.addEventListener("change", visibility);
  const react = (p = "cheer") => {
    temporary = p;
    until = performance.now() + 2500;
    start();
    options.onTouch?.();
  };
  const down = (e) => {
    if (e.target.closest("button") && e.target !== host) return;
    drag = { x: e.clientX, a: angle };
    host.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (drag && options.rotatable) {
      angle = drag.a + (e.clientX - drag.x) * 0.55;
      start();
    }
  };
  const up = (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) < 8) react();
    else options.onRotate?.(angle);
    drag = null;
  };
  const keys = (e) => {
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
  host.addEventListener("keydown", keys);
  const api = {
    diagnostics: () => ({ time: t, renderFrames: frames, paused }),
    setAppearance,
    setPose(p) {
      pose = p;
      until = 0;
      if (paused || reduced()) {
        snapshot = true;
        loop(performance.now());
        snapshot = false;
      } else start();
    },
    setAngle(a) {
      angle = Number(a) || 0;
      start();
    },
    react,
    pause(v) {
      paused = v;
      cancelAnimationFrame(frame);
      frame = 0;
      if (!v) start();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      preference.removeEventListener("change", visibility);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("keydown", keys);
      host.removeEventListener("pointercancel", cancel);
      host.removeEventListener("lostpointercapture", cancel);
    },
  };
  setAppearance(options);
  if (paused) {
    snapshot = true;
    loop(performance.now());
    snapshot = false;
  } else start();
  return api;
}
