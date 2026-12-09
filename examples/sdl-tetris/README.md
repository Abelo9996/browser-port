# sdl-tetris ported to the browser

A Tetris clone in C using SDL2 and SDL2_ttf.

- Upstream: https://github.com/olzhasar/sdl-tetris
- Commit: `428d99d52a1de2448c7442d2655fae56aa6e9e96`
- License: MIT (kept in `site/LICENSE`)

[Play SDL Tetris](https://abelo9996.github.io/browser-port/sdl-tetris/). The first piece drops automatically. Use the arrow keys to move, rotate and soft drop. Space drops the piece immediately. After game over, Enter restarts. The [input bindings](https://github.com/olzhasar/sdl-tetris/blob/428d99d52a1de2448c7442d2655fae56aa6e9e96/src/input.c) travel with the compiled game.

## Result

`verify` opened the packaged site in headless Chrome and recorded: no console errors, the canvas drew
non-blank frames, and 172 frames over 3003 ms (57.3 fps). The score and level text confirm SDL2_ttf
is loading the preloaded font. See `report.md`, `report.json`, and `screenshots/`.

![end frame](screenshots/canvas-end.png)

No source changes were needed: the upstream code already guards its main loop with `__EMSCRIPTEN__`
and calls `emscripten_set_main_loop`.

## Reproduce

```
git init /tmp/tetris-src
git -C /tmp/tetris-src fetch --depth 1 https://github.com/olzhasar/sdl-tetris 428d99d52a1de2448c7442d2655fae56aa6e9e96
git -C /tmp/tetris-src checkout --detach FETCH_HEAD
browser-port inspect /tmp/tetris-src --save /tmp/tetris
browser-port build /tmp/tetris \
  --source /tmp/tetris-src \
  --sources src/game.c src/graphics.c src/input.c src/main.c \
  --app-kind sdl2 --libs SDL2 SDL2_ttf \
  --preload-map "src/assets/font.ttf@font.ttf"
browser-port package /tmp/tetris --title "SDL Tetris" --mode canvas --license /tmp/tetris-src/LICENSE
browser-port verify /tmp/tetris --mode canvas --seconds 3
browser-port report /tmp/tetris --title "SDL Tetris ported to the browser"
```

On an Actions-enabled fork, run [SDL Tetris reproduction](../../.github/workflows/sdl-tetris.yml) to rebuild this game with Emscripten 4.0.21. The job checks for SCORE and LEVEL in a fresh Chromium frame. Download the sdl-tetris-rebuild artifact for the screenshot, recognized text and verification report. Frame rates vary with the runner.

## Run it

```
browser-port serve examples/sdl-tetris/site
```
