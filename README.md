<div align="center">

# browser-port

Browser game builder for C and C++. Compile SDL or raylib projects to WebAssembly and play the resulting port in a browser.

<a href="https://abelo9996.github.io/browser-port/"><img src="docs/demo.gif" alt="SDL Tetris, a C game, running in the browser after browser-port compiled it to WebAssembly and played it in headless Chrome" width="560" /></a>

[![CI](https://github.com/Abelo9996/browser-port/actions/workflows/ci.yml/badge.svg)](https://github.com/Abelo9996/browser-port/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-20%2B-339933?logo=nodedotjs&logoColor=white)](package.json)


<sub>A C + SDL2 Tetris clone, built to WebAssembly by browser-port and played in headless Chrome during <code>verify</code>.</sub>

**Play them in your browser: [Pong](https://abelo9996.github.io/browser-port/pong/) · [Snake](https://abelo9996.github.io/browser-port/saanp-snake/) · [Space shooter](https://abelo9996.github.io/browser-port/packt-shmup/) · [SDL Tetris](https://abelo9996.github.io/browser-port/sdl-tetris/) · [all demos](https://abelo9996.github.io/browser-port/)**

The Tetris piece starts falling as soon as the game loads. Use Left and Right to move, Up to rotate, Down for a soft drop and Space for a hard drop. Press Enter after game over to play again.

[Try it](#try-it) · [Use it with your agent](#use-it-with-your-agent) · [Real ports](#real-ports) · [How it works](#how-it-works) · [Limits](#what-it-cant-do)

</div>

---

Found a great open-source C or C++ game that only runs on someone's desktop? Point browser-port at the
repo. It checks whether the code can run in a browser, works out the sources, libraries, and assets on
its own, compiles to WebAssembly with Emscripten, reads and fixes common build failures, packages a
static site, then opens it in a real browser and proves it works. You get a folder you can put on any
static host, a measured frame rate, and a report of everything that was done and checked, or an honest
"not supported yet" with the blocker named.

## Try it

```bash
npm install -g browser-port        # or run it with npx browser-port ...
brew install emscripten            # or have Docker running for the emscripten/emsdk image
npx playwright install chromium    # the browser `verify` uses
```

Then port a game in one command:

```bash
browser-port port https://github.com/ryanpcmcquen/basque
```

It inspects, derives the sources and libraries, builds (retrying with known fixes if the first build
fails), packages, verifies in headless Chrome, and prints a link you can open and play. On a fresh run
(Apple M4, Emscripten 6.0.12) it reported:

```
  build attempt 1: source/basque.c  [asyncify=off]
  build ok; package + verify
  verified at 50.1 fps

Playable.
Verified in headless Chrome at 50.1 fps.
Play it at: http://127.0.0.1:52231/
```

If it cannot be ported, you get the reason instead:

```
$ browser-port port https://github.com/some/qt-app
Not supported yet: Uses the Qt toolkit. Qt draws through its own native windowing and has no
Emscripten port in this tool. Not supported yet.
```

The individual steps (`inspect`, `build`, `package`, `verify`, `report`) are still there for when you
want to hand-edit the source between them.

## Use it with your agent

```bash
browser-port setup          # shows what it would change
browser-port setup --yes    # registers the MCP server with Claude Code, Codex and Cursor
```

Then just ask:

> "Port github.com/ryanpcmcquen/basque to the browser and prove it works."

The agent follows [`skills/browser-port/SKILL.md`](skills/browser-port/SKILL.md): it calls the one
`port` operation, reads the measured result, serves the link, and says plainly when something isn't
supported. It drops to the individual steps only when the source needs a hand edit.

> `setup` registers `npx -y browser-port mcp`, which works once the package is on npm. Until then,
> point your agent at the local build instead: `claude mcp add browser-port -- browser-port mcp`.

## Real ports

The working browser ports link to their build inputs and verification evidence.

[Real ports in the reference](docs/REFERENCE.md#real-ports).

## How it works

[How it works in the reference](docs/REFERENCE.md#how-it-works).

## What it can't do

- Only C and C++ programs that use SDL2, raylib, or plain stdin/stdout. Other languages and toolkits
  (Qt, GTK, wxWidgets), native X11/GLX/WGL/Cocoa windowing, the Win32 GUI, raw sockets, and threads get
  an honest "not supported yet" with the reason. OpenGL used through SDL2 or raylib is fine.
- One command auto-fixes build failures (missing SDL port libraries, uncompiled sources, a missing
  `<emscripten.h>`, implicit-declaration errors, a small stack) and makes a blocking loop yield with a
  build-time shim (ASYNCIFY plus wasm-ld `--wrap` on the SDL present and poll calls), without rewriting
  source. A loop that neither presents a frame nor polls events each iteration has no yield point and
  still needs a hand edit to `emscripten_set_main_loop`.
- Codecs Emscripten does not bundle (for example FLAC in SDL2_mixer) are not available.
- A program that reads all of stdin as its input can't also take interactive input in the terminal page.

## Privacy and safety

Everything runs on your machine. The only network traffic is cloning the repo you ask for and, on the
Docker path, pulling the `emscripten/emsdk` image. It never calls an LLM and sends no telemetry.
`setup` only touches the three agent config files above, backs them up first, and is a dry run unless
you pass `--yes`.

## License

MIT, Copyright (c) 2026 Abel Yagubyan. Ported programs keep their own licenses; `package --license`
copies the upstream license into the site.
