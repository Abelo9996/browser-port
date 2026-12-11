# Porting reference

[Back to the README](../README.md)

## Real ports

Every row was produced end to end on a Mac with browser-port. Each folder in [examples/](../examples) has
the evidence bundle, screenshots, and the runnable site with the upstream license.

| Program | What it is | Result |
| --- | --- | --- |
| [packt-shmup](../examples/packt-shmup) | C++ shoot-em-up, SDL2 + SDL2_image | `port` in one command: 60 fps. First build linked only `main.cpp` and failed; it recompiled all seven sources and linked |
| [basque](../examples/basque) | C top-down 2D engine, SDL2 + image/mixer/ttf | `port` in one command: 50.1 fps, no manual flags |
| [saanp-snake](../examples/saanp-snake) | C snake, SDL2 + SDL2_ttf, blocking loop | `port` in one command: made playable by a build-time yield shim (no source edit) |
| [pong](../examples/pong) | C++ Pong, SDL2 + SDL2_ttf, blocking loop | `port` in one command: made playable by the yield shim; its vendored SDL2 copy was ignored |
| [sdl-tetris](../examples/sdl-tetris) | C game, SDL2 + SDL2_ttf | Plays in the browser, about 55 to 57 fps, no console errors |
| [brainheck](../examples/brainheck) | C terminal program (stdin/stdout) | Browser output matched the native build for the same inputs |
| [hexyl](../examples/not-supported/hexyl) | Rust hex viewer | "Not supported yet", with the reason |

Honest notes on the limits of one command: it ports games whose loop is web-ready
(`emscripten_set_main_loop`), yields through `SDL_Delay` under ASYNCIFY, or runs a plain blocking
`while` loop that it makes yield with a build-time shim (ASYNCIFY plus wasm-ld `--wrap` on the SDL
present and poll calls, so each frame and each idle poll returns control to the browser; no source
edit). What one command still cannot do: programs that fail to compile upstream, that need a codec
Emscripten does not ship (for example FLAC in SDL2_mixer), or that trap at runtime are reported with
the reason, not papered over. A loop that neither presents nor polls events each iteration has no
point to yield at and would still need a hand edit.


## How it works

```mermaid
flowchart LR
  A[GitHub repo] --> B[inspect]
  B --> C[build<br/>Emscripten]
  C --> D[package<br/>static site]
  D --> E[verify<br/>headless Chrome]
  E --> F[report<br/>evidence bundle]
```

| Step | What it does | Tools it drives |
| --- | --- | --- |
| `port` | The whole pipeline in one call: inspect, derive sources/libraries/assets, build with a bounded auto-fix retry ladder, package, verify, print a link with the fps. Falls back to an honest not-supported | all of the below |
| `inspect` | Language, build system, libraries, assets, entry point, and a verdict: likely, needs changes (each blocker with its usual fix), or not supported (Qt, GTK, native windowing, threads, sockets) | git |
| `toolchain` | Finds a local `emcc`, else the `emscripten/emsdk` Docker image, else tells you how to install it | Emscripten, Docker |
| `build` | Compiles with the right flags (`-sUSE_SDL=2`, asset preloading, memory growth, ASYNCIFY when needed) and records every command | emcc |
| `package` | A self-contained site: canvas or terminal page, loading progress, fullscreen, keyboard focus, an error panel | |
| `serve` | Local preview with the correct wasm MIME type (`--coi` adds the headers threads need) | |
| `verify` | Console errors, non-blank frames, fps, scripted key presses, screenshots; for terminal programs, browser output vs a native build | Playwright, Chromium |
| `report` | Markdown and JSON: repo and commit, toolchain versions, commands, source patch, results, limits | |

Every step is a CLI subcommand (add `--json`) and an MCP tool.
