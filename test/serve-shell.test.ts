import { describe, expect, it, afterEach, vi } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { runInNewContext } from "node:vm";
import { serve } from "../src/ops/serve.js";
import { canvasShell, stdioShell } from "../src/templates/shell.js";

describe("serve", () => {
  const handles: { close: () => Promise<void> }[] = [];
  const dirs: string[] = [];
  afterEach(async () => {
    for (const h of handles.splice(0)) await h.close();
    for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true });
  });

  it("serves wasm with the correct MIME type", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "bp-site-"));
    dirs.push(dir);
    await writeFile(path.join(dir, "index.html"), "<!doctype html><title>ok</title>");
    await writeFile(path.join(dir, "index.wasm"), Buffer.from([0x00, 0x61, 0x73, 0x6d]));
    const h = await serve(dir);
    handles.push(h);

    const html = await fetch(h.url);
    expect(html.status).toBe(200);
    expect(html.headers.get("content-type")).toContain("text/html");

    const wasm = await fetch(h.url + "index.wasm");
    expect(wasm.headers.get("content-type")).toBe("application/wasm");

    const missing = await fetch(h.url + "nope.js");
    expect(missing.status).toBe(404);
  });

  it("blocks path traversal", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "bp-site-"));
    dirs.push(dir);
    await writeFile(path.join(dir, "index.html"), "ok");
    const h = await serve(dir);
    handles.push(h);
    const res = await fetch(h.url + "../../etc/passwd");
    expect([403, 404]).toContain(res.status);
  });
});

describe("shells", () => {
  it("canvas shell exposes the bp hooks and a canvas", () => {
    const html = canvasShell("My Game", "index.js");
    expect(html).toContain('id="canvas"');
    expect(html).toContain('aria-label="My Game canvas"');
    expect(canvasShell('A & B', "index.js")).toContain('aria-label="A &amp; B canvas"');
    expect(html).toContain("window.__bp");
    expect(html).toContain('src="index.js"');
    expect(html).toContain("requestFullscreen");
    expect(html).toContain('addEventListener("fullscreenchange"');
    expect(html).toContain("canvas#canvas:focus-visible");
    expect(html).toContain('content="width=device-width, initial-scale=1"');
    expect(html).toContain("#bp-bar { width: min(320px, 100%)");
    expect(/[\u2013\u2014]/.test(html)).toBe(false); // no en or em dashes
  });

  it("explains when fullscreen is unavailable without changing game status", async () => {
    const status = { textContent: "" };
    const canvas: { addEventListener: ReturnType<typeof vi.fn>; requestFullscreen?: () => void | Promise<void> } = { addEventListener: vi.fn() };
    const button = { addEventListener: vi.fn(), focus: vi.fn() };
    const document = {
      getElementById: (id: string) => id === "canvas" ? canvas : id === "bp-fullscreen" ? button : status,
      addEventListener: vi.fn(),
    };
    const window = { requestAnimationFrame: vi.fn(), addEventListener: vi.fn() };
    const html = canvasShell("Game", "index.js");
    expect(html).toContain('id="bp-fullscreen-status" role="status"');
    expect(html).toContain("#bp-fullscreen-status:empty { position: absolute;");
    expect(html).not.toContain("#bp-fullscreen-status:empty { display: none;");
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)![1]!, { window, document });
    button.addEventListener.mock.calls[0]?.[1]();
    expect(status.textContent).toContain("You can still play on this page");
    expect(button.focus).not.toHaveBeenCalled();
    canvas.requestFullscreen = () => { throw new Error("Fullscreen refused"); };
    status.textContent = "";
    button.addEventListener.mock.calls[0]?.[1]();
    expect(status.textContent).toContain("You can still play on this page");
    expect(button.focus).not.toHaveBeenCalled();
    canvas.requestFullscreen = () => Promise.reject(new Error("Fullscreen refused late"));
    status.textContent = "";
    button.addEventListener.mock.calls[0]?.[1]();
    await new Promise(resolve => setImmediate(resolve));
    expect(status.textContent).toContain("You can still play on this page");
    expect(button.focus).not.toHaveBeenCalled();
  });

  it("keeps navigation keys and returns focus on fullscreen exit", () => {
    const stub = () => ({ addEventListener: vi.fn(), focus: vi.fn(), requestFullscreen: vi.fn() });
    const canvas = stub();
    const button = stub();
    const window = { requestAnimationFrame: vi.fn(), addEventListener: vi.fn() };
    const document = {
      getElementById: (id: string) => id === "canvas" ? canvas : button,
      addEventListener: vi.fn(),
      fullscreenElement: canvas as ReturnType<typeof stub> | null,
      activeElement: button,
    };
    const script = canvasShell("Game", "index.js").match(/<script>([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeTruthy();
    const globals = { window, document } as { window: typeof window; document: typeof document; Module?: { setStatus: (status: string) => void } };
    runInNewContext(script!, globals);
    const loadHandler = window.addEventListener.mock.calls.find(([name]) => name === "load")?.[1];
    loadHandler();
    globals.Module?.setStatus("");
    expect(canvas.focus).not.toHaveBeenCalled();
    const keyHandler = window.addEventListener.mock.calls.find(([name]) => name === "keydown")?.[1];
    const stop = vi.fn();
    keyHandler({ key: "Tab", target: canvas, stopImmediatePropagation: stop });
    keyHandler({ key: "Enter", target: button, stopImmediatePropagation: stop });
    keyHandler({ key: "ArrowLeft", target: canvas, stopImmediatePropagation: stop });
    expect(stop).toHaveBeenCalledTimes(2);
    const fullscreenHandler = document.addEventListener.mock.calls.find(
      ([name]) => name === "fullscreenchange"
    )?.[1];
    fullscreenHandler();
    expect(canvas.focus).toHaveBeenCalledOnce();
    document.fullscreenElement = null;
    document.activeElement = canvas;
    fullscreenHandler();
    expect(button.focus).toHaveBeenCalledOnce();
    fullscreenHandler();
    expect(button.focus).toHaveBeenCalledOnce();

    document.fullscreenElement = canvas;
    fullscreenHandler();
    document.activeElement = stub();
    document.fullscreenElement = null;
    fullscreenHandler();
    expect(button.focus).toHaveBeenCalledOnce();
  });

  it("stdio shell reads scripted input and shows a terminal", () => {
    const html = stdioShell("Tool", "index.js");
    expect(html).toContain('id="term"');
    expect(html).toContain("URLSearchParams");
    expect(html).toContain("inputQueue");
  });
});
