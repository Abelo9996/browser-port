import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { expect, it } from "vitest";
import { serve } from "../src/ops/serve.js";
import { stdioShell } from "../src/templates/shell.js";

const site = "examples/brainheck/site";
const hello = "++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.";

it("ships the generated terminal shell with the worked example", async () => {
  expect(await readFile(site + "/index.html", "utf8")).toBe(stdioShell("brainheck (browser-port)", "index.js"));
});

it.skipIf(!existsSync(chromium.executablePath()))("runs typed, repeated and scripted input in the real WebAssembly example", async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const server = await serve(site);
    try {
      const page = await browser.newPage();
      const output = page.locator("#term");
      await page.goto(server.url);
      await page.waitForFunction("window.__bp.started");
      await page.getByRole("textbox").fill(hello);
      await page.getByRole("textbox").press("Enter");
      await expect.poll(() => output.textContent()).toBe("Hello World!\n");

      // Print B and a newline from a new machine with zeroed memory.
      await page.getByRole("textbox").fill("++++++++[>++++++++<-]>++.>++++++++++.");
      await page.getByRole("button", { name: "Run" }).click();
      await expect.poll(() => output.textContent()).toBe("B\n");
      expect(page.url()).toBe(server.url);

      await page.goto(server.url + "?input=" + encodeURIComponent(Buffer.from(hello).toString("base64")));
      await expect.poll(() => output.textContent()).toBe("Hello World!\n");
      await page.goto(server.url + "?input=");
      await page.waitForFunction("window.__bp.started");
      expect(await output.textContent()).toBe("");
    } finally {
      await server.close();
    }
  } finally {
    await browser.close();
  }
}, 60_000);
