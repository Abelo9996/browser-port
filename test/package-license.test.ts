import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { packageSite } from "../src/ops/package.js";
import type { BuildResult } from "../src/types.js";

it("rejects a missing requested license before updating an existing build", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "browser-port-license-"));
  try {
    const jsFile = path.join(root, "app.js");
    const wasmFile = path.join(root, "app.wasm");
    const licenseFile = path.join(root, "COPYING");
    await writeFile(jsFile, "// first build");
    await writeFile(wasmFile, new Uint8Array());
    await writeFile(licenseFile, "fixture text");
    const build: BuildResult = {
      ok: true, outDir: root, jsFile, wasmFile, dataFile: null, flags: [],
      usedAsyncify: false, usedSetMainLoop: false, commands: [],
    };
    const site = await packageSite(root, build, { licenseFile });
    expect(await readFile(path.join(site.siteDir, "LICENSE"), "utf8")).toBe("fixture text");

    await writeFile(jsFile, "// next build");
    const missing = path.join(root, "missing.txt");
    await expect(packageSite(root, build, { licenseFile: missing })).rejects.toThrow("missing.txt");
    expect(await readFile(path.join(site.siteDir, "app.js"), "utf8")).toBe("// first build");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it.each(["wasmFile", "dataFile"] as const)("preserves the site when a declared %s disappears", async (key) => {
  const root = await mkdtemp(path.join(tmpdir(), "browser-port-repack-"));
  try {
    const jsFile = path.join(root, "app.js");
    const wasmFile = path.join(root, "app.wasm");
    const dataFile = path.join(root, "app.data");
    await writeFile(jsFile, "// first build");
    await writeFile(wasmFile, new Uint8Array());
    await writeFile(dataFile, "first resource");
    const build: BuildResult = {
      ok: true, outDir: root, jsFile, wasmFile, dataFile, flags: [],
      usedAsyncify: false, usedSetMainLoop: false, commands: [],
    };
    const first = await packageSite(root, build);
    await writeFile(jsFile, "// next build");
    await rm(build[key]!);
    await expect(packageSite(root, build)).rejects.toThrow(path.basename(build[key]!));
    expect(await readFile(path.join(first.siteDir, "app.js"), "utf8")).toBe("// first build");
    expect(await readFile(path.join(first.siteDir, "app.data"), "utf8")).toBe("first resource");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
