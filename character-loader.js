import { mountFallback } from "./bear-fallback.js";
export { motions } from "./character-motions.js";
let active = null,
  modelModule = null,
  modelPromise = null;
const loadModel = () =>
  (modelPromise ||= import("./assets/character.bundle.js")
    .then((m) => (modelModule = m))
    .catch(() => null));
export function mountCharacter(host, initial = {}) {
  active?.dispose();
  let options = { ...initial },
    driver = mountFallback(host, options),
    disposed = false,
    upgraded = false,
    usingModel = false,
    idle = 0,
    fade = 0,
    layoutFrame = 0,
    layoutResolve = null,
    overlay = null;
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        observer.disconnect();
        if (navigator.connection?.saveData) return;
        idle = window.requestIdleCallback
          ? requestIdleCallback(upgrade, { timeout: 1200 })
          : setTimeout(upgrade, 80);
      }
    },
    { threshold: 0.01 },
  );
  async function upgrade() {
    const module = await loadModel();
    if (disposed || !module || active !== api || !host.isConnected) return;
    // WebKit must finish compositing the entrance before it receives a GL surface.
    const transitions = [];
    for (let element = host; element; element = element.parentElement)
      for (const animation of element.getAnimations?.() || [])
        if (
          animation.playState === "running" &&
          animation.effect?.getTiming().iterations !== Infinity
        )
          transitions.push(animation.finished);
    await Promise.allSettled(transitions);
    if (disposed || active !== api || !host.isConnected) return;
    await new Promise((resolve) => {
      layoutResolve = resolve;
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = requestAnimationFrame(() => {
          layoutFrame = 0;
          layoutResolve = null;
          resolve();
        });
      });
    });
    if (disposed || active !== api || !host.isConnected) return;
    overlay = host.querySelector(".st-bear-fallback")?.cloneNode(true);
    if (overlay) {
      overlay.setAttribute("aria-hidden", "true");
      overlay.classList.add("st-bear-loading-overlay");
      const names = new Map();
      overlay.querySelectorAll("[id]").forEach((e) => {
        const old = e.id,
          next = old + "-loading";
        names.set(old, next);
        e.id = next;
      });
      overlay.querySelectorAll("[fill]").forEach((e) => {
        const fill = e.getAttribute("fill");
        for (const [old, next] of names)
          if (fill === `url(#${old})`) e.setAttribute("fill", `url(#${next})`);
      });
    }
    driver.dispose();
    driver = module.mountCharacter(host, options);
    usingModel = true;
    if (overlay && driver.ready) host.append(overlay);
    await driver.ready;
    if (disposed || active !== api) return;
    upgraded = true;
    if (overlay && host.dataset.render === "webgl") {
      if (!overlay.isConnected) host.append(overlay);
      requestAnimationFrame(() => overlay?.classList.add("loaded"));
      fade = setTimeout(() => {
        overlay?.remove();
        overlay = null;
      }, 220);
    } else {
      overlay?.remove();
      overlay = null;
    }
  }
  const api = {
    setAppearance(a) {
      options = { ...options, ...a };
      driver.setAppearance(a);
    },
    setPose(p) {
      options.pose = p;
      driver.setPose(p);
    },
    setAngle(a) {
      options.angle = a;
      driver.setAngle(a);
    },
    react(p) {
      driver.react(p);
    },
    pause(v) {
      options.paused = v;
      driver.pause(v);
    },
    diagnostics() {
      if (driver.diagnostics)
        return {
          mounted: !disposed,
          mode: "vector",
          model: driver.diagnostics(),
          geometries: 0,
          textures: 0,
          calls: 0,
          loading: !upgraded,
        };
      return { ...modelModule.characterDiagnostics(), loading: !upgraded };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      if (window.cancelIdleCallback) cancelIdleCallback(idle);
      clearTimeout(idle);
      clearTimeout(fade);
      cancelAnimationFrame(layoutFrame);
      layoutResolve?.();
      layoutResolve = null;
      overlay?.remove();
      driver.dispose();
      if (usingModel && active === api) modelModule?.disposeCharacter();
      if (active === api) active = null;
    },
  };
  active = api;
  observer.observe(host);
  return api;
}
export function disposeCharacter() {
  active?.dispose();
  active = null;
}
export function characterDiagnostics() {
  return (
    active?.diagnostics() || {
      mounted: false,
      geometries: 0,
      textures: 0,
      calls: 0,
    }
  );
}
