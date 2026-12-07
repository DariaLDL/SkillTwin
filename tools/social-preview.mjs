import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { bearSVG } from "../bear-fallback.js";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto((process.env.TEST_URL || "http://localhost:3000") + "/about");
  const logo = await readFile("assets/favicon.svg", "utf8");
  await page.setContent(
    `<html lang="ru"><head><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#101317;color:#f3f6fa;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;padding:66px;gap:40px}.copy{width:680px}.logo{display:flex;gap:15px;align-items:center;font-size:43px;font-weight:800;letter-spacing:-2px}.logo svg{width:58px;height:58px}h1{font-size:52px;line-height:1.2;letter-spacing:-2px;margin:42px 0 24px}p{font-size:25px;line-height:1.7;color:#a5b6c8}.bear{width:350px;height:430px;background:#172331;border-radius:160px 160px 48px 48px;border:1px solid #286799;display:grid;place-items:center}.bear svg{width:320px;height:380px}[data-vb-outfit],[data-vb-shoes],[data-vb-badge],[data-vb-backpack],[data-vb-glasses],[data-vb-cap],[data-vb-beanie],[data-vb-headphones]{display:none}</style></head><body><div class="copy"><div class="logo">${logo}<span>skilltwin<span style="color:#238fff">.</span></span></div><h1>Твоя точка роста.<br>Твин рядом.</h1><p>14 бесплатных курсов · 160 уроков<br>Учись вместе с Твином.</p></div><div class="bear">${bearSVG()}</div></body></html>`,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "assets/social-preview.png" });
  console.log("Created assets/social-preview.png (1200×630)");
} finally {
  await browser.close();
}
