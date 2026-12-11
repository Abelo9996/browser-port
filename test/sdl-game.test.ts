import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { expect, it } from "vitest";
import { serve } from "../src/ops/serve.js";

it.skipIf(!existsSync(chromium.executablePath()))("boots the published Tetris wrapper and exposes its keyboard guide", async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const server = await serve("examples/sdl-tetris/site");
    const page = await browser.newPage({ viewport: { width: 320, height: 760 } });
    try {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(server.url);
      await page.waitForFunction("window.__bp?.started && window.__bp.frames > 8", undefined, { timeout: 8000 });
      const canvas = page.getByLabel("SDL Tetris game");
      const guide = await canvas.getAttribute("aria-describedby");
      expect(guide).toBe("controls");
      expect(await page.locator("#controls").innerText()).toContain("after game over");
      await canvas.focus();
      await page.keyboard.press("Tab");
      const fullscreen = page.getByRole("button", { name: "Fullscreen" });
      expect(await fullscreen.evaluate(el => document.activeElement === el)).toBe(true);
      await page.keyboard.press("Shift+Tab");
      expect(await canvas.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle === "solid")).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      for (const key of ["Enter", "Space"]) {
        await page.keyboard.press("Tab");
        expect(await fullscreen.evaluate(el => document.activeElement === el)).toBe(true);
        await page.keyboard.press(key);
        await page.waitForFunction(() => document.fullscreenElement?.id === "canvas", undefined, { timeout: 4000 });
        await page.evaluate(() => document.exitFullscreen());
        await page.waitForFunction(() => document.activeElement?.id === "canvas", undefined, { timeout: 4000 });
      }
      expect(errors).toEqual([]);
    } finally {
      await page.close();
      await server.close();
    }
  } finally {
    await browser.close();
  }
}, 20000);
