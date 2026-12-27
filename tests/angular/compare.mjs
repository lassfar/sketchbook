/* global document, Image */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { writeFile } from "node:fs/promises";

const server = await preview({
  configFile: false,
  build: { outDir: "storybook-static" },
  preview: { host: "127.0.0.1", port: 0 },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  const base = server.resolvedUrls.local[0];
  for (const [layout, dir] of [
    ["spread", "ltr"],
    ["single", "ltr"],
    ["spread", "rtl"],
    ["single", "rtl"],
  ]) {
    const [forward, back] =
      dir === "rtl" ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
    await page.goto(
      base +
        "iframe.html?id=angular-sketchbook--compare&viewMode=story&args=layout:" +
        layout +
        ";dir:" +
        dir,
    );
    const books = page.locator('.sb[data-ready][data-layout="' + layout + '"][dir="' + dir + '"]');
    await books.nth(1).waitFor({ timeout: 10000 });
    await page.addStyleTag({
      content: "section[aria-label]{height:550px}.sb,.sb *,.sb *::after{transition:none!important}",
    });
    for (const state of ["open", "turned", "closed"]) {
      if (state !== "open") {
        const key = state === "turned" ? forward : "Home";
        for (const book of await books.all()) {
          await book.press(key);
          await book
            .locator(".sb-status")
            .filter({ hasText: state === "turned" ? /Page/ : /Inside front cover|Page 1 of/ })
            .waitFor({ state: "attached", timeout: 4000 });
          if (state === "closed") await book.press(back);
        }
        if (state === "closed")
          await page.waitForFunction(
            () =>
              document.querySelectorAll('.sb-book[data-front="closed"]:not([data-swinging])')
                .length === 2,
          );
      }
      await page.evaluate(() => document.activeElement.blur());
      const images = await Promise.all(
        [0, 1].map((i) => books.nth(i).screenshot({ animations: "disabled" })),
      );
      // Compare decoded pixels, allowing minor antialiasing differences at fractional boundaries.
      const difference = await page.evaluate(
        async (urls) => {
          const pixels = await Promise.all(
            urls.map(async (url) => {
              const img = new Image();
              img.src = url;
              await img.decode();
              const canvas = document.createElement("canvas");
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(img, 0, 0);
              return ctx.getImageData(0, 0, img.width, img.height);
            }),
          );
          const [a, b] = pixels;
          if (a.width !== b.width || a.height !== b.height) return 1;
          let changed = 0;
          for (let i = 0; i < a.data.length; i += 4) {
            if (
              [0, 1, 2].some((channel) => Math.abs(a.data[i + channel] - b.data[i + channel]) > 10)
            )
              changed++;
          }
          return changed / (a.width * a.height);
        },
        images.map((image) => "data:image/png;base64," + image.toString("base64")),
      );
      if (difference > 0.001) {
        for (const [i, name] of ["angular", "react"].entries())
          await writeFile(
            "storybook-static/" + name + "-" + layout + "-" + dir + "-" + state + ".png",
            images[i],
          );
        assert.fail(
          "Book screenshots differ for " + layout + " " + dir + " " + state + " by " + difference,
        );
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
