import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

// iOS selects launch artwork by logical screen size, device scale and orientation.
const screens = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [393, 852, 3],
  [428, 926, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3],
];
const index = new URL("../index.html", import.meta.url);
const directory = new URL("../public/startup/plain-lavender/", import.meta.url);
const html = await readFile(index, "utf8");
await mkdir(directory, { recursive: true });
const browser = await chromium.launch(
  process.env.CHROME_BIN
    ? { executablePath: process.env.CHROME_BIN }
    : { channel: "chrome" },
);
const links = [];
try {
  for (const [width, height, scale] of screens) {
    const page = await browser.newPage({
      deviceScaleFactor: scale,
      reducedMotion: "reduce",
    });
    // Render the splash background without running the app.
    await page.setContent(
      html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""),
    );
    await page.evaluate(() => {
      document.documentElement.classList.add("launching");
      document.getElementById("launch-mark").hidden = true;
    });
    for (const orientation of ["portrait", "landscape"]) {
      const portrait = orientation === "portrait";
      const viewport = {
        width: portrait ? width : height,
        height: portrait ? height : width,
      };
      await page.setViewportSize(viewport);
      const name = `${viewport.width * scale}x${viewport.height * scale}.png`;
      await page
        .locator("#launch")
        .screenshot({ path: new URL(name, directory).pathname });
      const media = `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: ${orientation})`;
      links.push(
        `    <link
      rel="apple-touch-startup-image"
      media="${media}"
      href="/startup/plain-lavender/${name}"
    />`,
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
await writeFile(
  index,
  html.replace(
    /(    <!-- iPhone startup images [^\n]*\n)[\s\S]*?(    <!-- End iPhone startup images -->)/,
    (_, start, end) => start + links.join("\n") + "\n" + end,
  ),
);
