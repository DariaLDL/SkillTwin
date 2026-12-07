(() => {
  const root = document.getElementById("root");
  const status = document.getElementById("boot-status");
  const entry = document.currentScript?.dataset || {};
  const path = location.pathname.replace(/\/$/, "") || "/";
  const classic = new URLSearchParams(location.search).has("classic");
  const stage = (text) => {
    if (status?.isConnected) status.textContent = text;
  };
  const timer = setTimeout(() => {
    stage("Загрузка занимает больше времени. Можно повторить попытку.");
    const retry = document.getElementById("boot-retry");
    if (retry) retry.hidden = false;
  }, 12000);
  function fail() {
    if (root.querySelector(".st-app,.st-auth-page")) return;
    root.innerHTML =
      '<main class="st-boot"><b>skilltwin<span>.</span></b><h1>Не удалось запустить приложение</h1><p>Проверь соединение и обнови страницу. Твои данные не удалены.</p><a href="/learn?retry=1">Повторить попытку</a><small>Версия 3.0 · ST-START</small></main>';
  }
  (async () => {
    try {
      document.documentElement.classList.add(
        classic ? "st-legacy" : "st-modern",
      );
      if (classic) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/legacy.css";
        document.head.append(css);
        const bar = document.createElement("div");
        bar.className = "st-return";
        bar.innerHTML = '<a href="/learn">← Учебная карта</a>';
        document.body.prepend(bar);
        root.innerHTML = "";
        await import("/legacy.js");
        return;
      }
      stage("Открываем SkillTwin…");
      const cloud = await import(entry.cloud || "/cloud.js");
      const account = path === "/account" || path === "/account.html";
      if (account || cloud.needsCloud()) {
        stage("Проверяем аккаунт…");
        await cloud.initCloud();
      }
      await import(
        account
          ? entry.account || "/account.js"
          : entry.app || "/skilltwin-v2.js"
      );
      if (root.querySelector(".st-boot"))
        throw Error("Application did not render");
    } catch {
      fail();
    } finally {
      clearTimeout(timer);
    }
  })();
})();
