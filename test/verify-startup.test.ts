import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { serve } from "../src/ops/serve.js";
import { verify } from "../src/ops/verify.js";

const { launch } = vi.hoisted(() => ({ launch: vi.fn() }));
vi.mock("playwright", () => ({ chromium: { launch } }));
vi.mock("../src/ops/serve.js", () => ({ serve: vi.fn() }));

it("records failed Chromium startup without leaving a preview listener", async () => {
  const workspace = await mkdtemp(path.join(tmpdir(), "verify-startup-"));
  launch.mockRejectedValue(new Error("Chromium executable is missing"));
  let activeServers = 0;
  vi.mocked(serve).mockImplementation(async () => {
    activeServers++;
    return { url: "http://127.0.0.1:1234", port: 1234, close: async () => { activeServers--; } };
  });
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await verify(workspace);
      expect(result.ok).toBe(false);
      expect(result.notes.join(" ")).toContain("Chromium executable is missing");
      expect(result.notes.join(" ")).toContain("playwright install chromium");
      expect(result.screenshots).toEqual([]);
      expect(activeServers).toBe(0);
      const saved = JSON.parse(await readFile(path.join(workspace, "evidence", "verify.json"), "utf8"));
      expect(saved).toEqual(result);
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

it("closes Chromium if the preview server cannot start", async () => {
  const workspace = await mkdtemp(path.join(tmpdir(), "verify-listen-"));
  const close = vi.fn().mockResolvedValue(undefined);
  launch.mockResolvedValueOnce({ close });
  vi.mocked(serve).mockRejectedValueOnce(new Error("Preview server failed to start"));
  try {
    await expect(verify(workspace)).rejects.toThrow("Preview server failed to start");
    expect(close).toHaveBeenCalledOnce();
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});
