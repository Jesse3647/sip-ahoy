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
const directory = new URL("../public/startup/lavender/", import.meta.url);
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
    // Render the actual inline artwork without running the app or loading its assets.
    await page.setContent(
      html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""),
    );
    await page.evaluate(() =>
      document.documentElement.classList.add("launching"),
    );
    for (const orientation of ["portrait", "landscape"]) {
      const portrait = orientation === "portrait";
      const viewport = {
        width: portrait ? width : height,
        height: portrait ? height : width,
      };
      await page.setViewportSize(viewport);
      const name = `${viewport.width * scale}x${viewport.height * scale}.png`;
      const png = await page
        .locator("#launch")
        .screenshot({ path: new URL(name, directory).pathname });
      const dotBounds = await page.evaluate(async (data) => {
        const dot = document.getElementById("launch-dot");
        const [red, green, blue] = getComputedStyle(dot)
          .color.match(/\d+/g)
          .map(Number);
        const bitmap = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${data}`)).blob(),
        );
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d");
        context.drawImage(bitmap, 0, 0);
        const { data: pixels } = context.getImageData(
          0,
          0,
          bitmap.width,
          bitmap.height,
        );
        let left = bitmap.width;
        let right = 0;
        let top = bitmap.height;
        let bottom = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (
            pixels[i] !== red ||
            pixels[i + 1] !== green ||
            pixels[i + 2] !== blue
          )
            continue;
          const x = (i / 4) % bitmap.width;
          const y = Math.floor(i / 4 / bitmap.width);
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
        if (left >= right || top >= bottom)
          throw new Error("Startup artwork is missing the wordmark dot.");
        // Crop the solid period and include its antialiased edge.
        return [left - 4, top - 4, right - left + 9, bottom - top + 9].join(
          " ",
        );
      }, png.toString("base64"));
      const media = `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: ${orientation})`;
      links.push(
        `    <link
      rel="apple-touch-startup-image"
      media="${media}"
      href="/startup/lavender/${name}"
      data-launch-dot="${dotBounds}"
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
