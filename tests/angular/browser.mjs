/* global document, MutationObserver */
import process from "node:process";
import console from "node:console";
/** Run against a served production build of the Angular consumer fixture. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const directory = process.argv[2];
const server =
  directory && !directory.startsWith("http")
    ? createServer(async (req, res) => {
        const file = basename(req.url) || "index.html";
        try {
          const body = await readFile(join(directory, file));
          res.setHeader(
            "Content-Type",
            file.endsWith(".js")
              ? "application/javascript"
              : file.endsWith(".css")
                ? "text/css"
                : "text/html",
          );
          res.end(body);
        } catch {
          res.writeHead(404).end();
        }
      })
    : null;
if (server) await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1150, height: 850 } });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  const url = server
    ? "http://127.0.0.1:" + server.address().port
    : (directory ?? "http://localhost:4000");
  // Hold the client bundle until we have the actual server-rendered node.
  const scripts = Promise.withResolvers();
  await page.route("**/*.js", async (route) => {
    await scripts.promise;
    await route.continue();
  });
  const response = await page.goto(url, { waitUntil: "commit" });
  const serverBook = await page.waitForSelector(".sb-book", { state: "attached" });
  scripts.resolve();
  assert.match(await response.text(), /class="sb-book"/);
  await page.waitForSelector(".sb[data-ready]");
  assert.equal(await serverBook.evaluate((el) => el === document.querySelector(".sb-book")), true);
  const move = async (selector) => {
    const result = page.locator("#result");
    const count = await result.getAttribute("data-completions");
    await page.click(selector);
    await page.waitForFunction(
      (n) => document.querySelector("#result").getAttribute("data-completions") !== n,
      count,
    );
    assert.equal(await result.textContent(), "true");
  };
  // The name is on the book's group, not repeated on the host element.
  assert.equal(await page.locator("sketchbook[aria-label]").count(), 0);
  assert.equal(await page.getByRole("group", { name: "Diary" }).count(), 1);
  await move("#next");
  const field = page.locator("[data-page='0']");
  await field.fill("journal");
  await field.press("ArrowLeft");
  assert.equal(await page.locator(".sb-book[data-swinging]").count(), 0);
  const original = await field.elementHandle();
  const ink = await page.getByText("Ink", { exact: true }).first().elementHandle();
  const paper = await field
    .locator("xpath=ancestor::div[contains(@class,'sb-face')]")
    .boundingBox();
  const x = paper.x + paper.width - 4,
    y = paper.y + paper.height - 4;
  await page.mouse.move(x, y);
  await page.waitForSelector("[data-peek]");
  assert.equal(await field.evaluate((e) => document.activeElement === e), true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForSelector("[data-peek]", { state: "detached" });
  assert.equal(await field.evaluate((e) => document.activeElement === e), true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForSelector("[data-reduce-motion]", { state: "detached" });
  await page.mouse.move(x - 1, y);
  await page.waitForSelector("[data-peek]");
  await page.mouse.down();
  await page.mouse.move(x - 35, y - 14, { steps: 6 });
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.querySelector("[data-turning]"));
  assert.equal(await page.locator(".sb").evaluate((e) => document.activeElement === e), true);
  assert.equal(await original.evaluate((e) => e.isConnected && e.value === "journal"), true);
  assert.equal(await ink.evaluate((e) => e.style.color), "red");
  await move("#next");
  // The pages a move brings are created in the zone, like any other component.
  assert.notEqual(await page.locator("[data-in-zone=true]").count(), 0);
  assert.equal(await page.locator("[data-in-zone=false]").count(), 0);
  await page.click("#queue");
  await page.waitForFunction(() => document.querySelector("#result").textContent.includes(","));
  assert.equal(await page.locator("#result").textContent(), "true,false,true");
  // A narrower window: the closed book glides to its new centre, unclipped while it does.
  await move("#close");
  await page.waitForSelector(".sb:not([data-gliding])");
  await page.evaluate(() => {
    const root = document.querySelector(".sb");
    new MutationObserver(() => {
      if (root.hasAttribute("data-gliding")) root.dataset.testGlided = "";
    }).observe(root, { attributeFilter: ["data-gliding"] });
  });
  await page.setViewportSize({ width: 900, height: 850 });
  await page.waitForSelector(".sb[data-test-glided]:not([data-gliding])");
  await page.setViewportSize({ width: 1150, height: 850 });
  await move("#jump");
  await page.click("#prev");
  await page.waitForSelector("[data-turning]");
  await page.setViewportSize({ width: 500, height: 800 });
  await page.waitForFunction(() => document.querySelector("#result").textContent === "false");
  assert.equal(await page.locator("[data-turning]").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForSelector("[data-reduce-motion]");
  await move("#prev");
  await page.waitForSelector('.sb[data-layout="single"]');
  await move("#jump");
  assert.equal(await page.locator("[data-page='3']").count(), 1);
  await move("#close");
  await move("#open");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForSelector("[data-reduce-motion]", { state: "detached" });
  await page.click("#next");
  await page.waitForSelector(
    ".sb-book[data-turning], .sb-book[data-sliding], .sb-book[data-swinging]",
  );
  await page.click("#destroy");
  await page.waitForFunction(() => document.querySelector("#result").textContent === "false");
  assert.deepEqual(errors, []);
  console.log(
    "Angular SSR, hydration, navigation, drag, identity, reduced motion, responsive layout and destruction passed.",
  );
} finally {
  await browser.close();
  server?.close();
}
