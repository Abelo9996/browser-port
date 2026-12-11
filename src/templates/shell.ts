/**
 * The static site shells. Both predefine a global `Module` (the classic
 * Emscripten pattern, no MODULARIZE) and expose a small `window.__bp` object so
 * the verify step can read start state, frame count, and errors without
 * guessing. There are no external assets so the page works from any host.
 */

const COMMON_HEAD = `
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />`;

const COMMON_STYLE = `
    :root { color-scheme: dark light; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 12px;
      background: #0f1115; color: #e6e6e6;
      font: 14px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    #bp-status { opacity: 0.85; min-height: 1.2em; }
    #bp-bar { width: min(320px, 100%); height: 6px; border-radius: 3px; background: #262b36; overflow: hidden; }
    #bp-bar > div { height: 100%; width: 0%; background: #5b9dd9; transition: width 0.1s linear; }
    #bp-error {
      display: none; max-width: 90vw; white-space: pre-wrap; padding: 12px 14px;
      border: 1px solid #5a1f1f; border-radius: 8px; background: #2a1414; color: #ffb4b4;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px;
    }
    button.bp-btn {
      background: #1b2029; color: #e6e6e6; border: 1px solid #333a47;
      border-radius: 6px; padding: 6px 12px; cursor: pointer;
    }
    button.bp-btn:hover { background: #232a36; }`;

const BP_RUNTIME = `
    window.__bp = { started: false, frames: 0, errors: [], exitCode: null, stdout: "" };
    (function () {
      var raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = function (cb) {
        return raf(function (t) { window.__bp.frames++; return cb(t); });
      };
    })();
    function bpError(msg) {
      window.__bp.errors.push(String(msg));
      var el = document.getElementById("bp-error");
      el.style.display = "block";
      el.textContent = (el.textContent ? el.textContent + "\\n" : "") + msg;
    }
    // A program's stderr carries INFO/DEBUG/WARNING logs as well as real
    // errors. Only treat error-level lines as errors; the rest are just output.
    function bpIsErrorLine(t) {
      if (/^\\s*(info|debug|note|notice|warning|warn|trace)\\b|^\\s*\\[(info|debug|warn)/i.test(t)) return false;
      return /\\b(error|fatal|abort|assert|exception|unreachable|segmentation|panic|undefined symbol)\\b/i.test(t);
    }
    window.addEventListener("error", function (e) { bpError(e.message || "error"); });
    window.addEventListener("unhandledrejection", function (e) { bpError("promise: " + (e.reason && e.reason.message || e.reason)); });
    function bpStatus(text) {
      var el = document.getElementById("bp-status");
      if (el) el.textContent = text;
    }
    function bpProgress(loaded, total) {
      var bar = document.querySelector("#bp-bar > div");
      if (bar && total) bar.style.width = Math.round((loaded / total) * 100) + "%";
    }`;

export function canvasShell(title: string, jsName: string): string {
  const safeTitle = escapeHtml(title);
  return `<!doctype html>
<html lang="en">
<head>${COMMON_HEAD}
  <title>${safeTitle}</title>
  <style>${COMMON_STYLE}
    canvas#canvas {
      background: #000; border: 1px solid #222; max-width: 100vw; max-height: 80vh;
      image-rendering: pixelated;
    }
    #bp-fullscreen-status:empty { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    canvas#canvas:focus-visible { outline: 2px solid #5b9dd9; outline-offset: 2px; }
  </style>
</head>
<body>
  <div id="bp-status">Loading…</div>
  <div id="bp-bar"><div></div></div>
  <canvas id="canvas" tabindex="0" aria-label="${safeTitle} canvas" oncontextmenu="event.preventDefault()" width="640" height="480"></canvas>
  <button class="bp-btn" id="bp-fullscreen">Fullscreen</button>
  <div id="bp-fullscreen-status" role="status"></div>
  <pre id="bp-error"></pre>
  <script>${BP_RUNTIME}
    var canvas = document.getElementById("canvas");
    var fullscreenButton = document.getElementById("bp-fullscreen");
    // Emscripten games can intercept navigation and button activation at window.
    function keepPageKey(event) {
      if (event.key === "Tab" || (event.target === fullscreenButton && (event.key === "Enter" || event.key === " "))) {
        event.stopImmediatePropagation();
      }
    }
    window.addEventListener("keydown", keepPageKey, true);
    window.addEventListener("keypress", keepPageKey, true);
    window.addEventListener("keyup", keepPageKey, true);
    var wasFullscreen = false;
    document.addEventListener("fullscreenchange", function () {
      if (document.fullscreenElement === canvas) {
        wasFullscreen = true;
        canvas.focus();
      } else if (wasFullscreen) {
        wasFullscreen = false;
        if (!document.activeElement || document.activeElement === canvas || document.activeElement === document.body) {
          fullscreenButton.focus();
        }
      }
    });
    canvas.addEventListener("click", function () { canvas.focus(); });
    function focusCanvasIfUnclaimed() {
      if (!document.activeElement || document.activeElement === document.body) canvas.focus();
    }
    window.addEventListener("load", focusCanvasIfUnclaimed);
    fullscreenButton.addEventListener("click", function () {
      var status = document.getElementById("bp-fullscreen-status");
      function showUnavailable() {
        status.textContent = "Fullscreen is unavailable here. You can still play on this page.";
      }
      status.textContent = "";
      try {
        if (canvas.requestFullscreen && document.fullscreenEnabled !== false) {
          Promise.resolve(canvas.requestFullscreen()).catch(showUnavailable);
        } else {
          showUnavailable();
        }
      } catch {
        showUnavailable();
      }
    });
    var Module = {
      canvas: canvas,
      print: function (t) { window.__bp.stdout += t + "\\n"; },
      printErr: function (t) { window.__bp.stdout += t + "\\n"; if (bpIsErrorLine(t)) bpError(t); },
      setStatus: function (t) {
        bpStatus(t || "Running");
        var m = t && t.match(/\\((\\d+(?:\\.\\d+)?)\\/(\\d+(?:\\.\\d+)?)\\)/);
        if (m) bpProgress(parseFloat(m[1]), parseFloat(m[2]));
        if (!t) { window.__bp.started = true; bpStatus("Running"); focusCanvasIfUnclaimed(); }
      },
      onRuntimeInitialized: function () { window.__bp.started = true; bpStatus("Running"); },
      onExit: function (code) { window.__bp.exitCode = code; },
    };
  </script>
  <script async src="${escapeHtml(jsName)}"></script>
</body>
</html>
`;
}

export function stdioShell(title: string, jsName: string): string {
  const safeTitle = escapeHtml(title);
  return `<!doctype html>
<html lang="en">
<head>${COMMON_HEAD}
  <title>${safeTitle}</title>
  <style>${COMMON_STYLE}
    body { justify-content: flex-start; padding: 20px; }
    #term {
      width: min(900px, 95vw); height: 60vh; overflow: auto; text-align: left;
      background: #05070a; border: 1px solid #222; border-radius: 8px; padding: 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap;
    }
    #bp-input { width: min(900px, 95vw); display: flex; gap: 8px; }
    #bp-input textarea { flex: 1; background: #05070a; color: #e6e6e6; border: 1px solid #333a47; border-radius: 6px; padding: 8px; font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <h3 style="margin:0">${safeTitle}</h3>
  <div id="bp-status">Loading…</div>
  <div id="bp-bar"><div></div></div>
  <div id="term"></div>
  <label for="stdin">Standard input (Enter to run, Shift+Enter for a new line)</label>
  <form id="bp-input" data-program="${escapeHtml(jsName)}">
    <textarea id="stdin" rows="2" spellcheck="false"></textarea>
    <button class="bp-btn" type="submit">Run</button>
  </form>
  <pre id="bp-error"></pre>
  <script>${BP_RUNTIME}
    var term = document.getElementById("term");
    function append(t) { term.textContent += t; term.scrollTop = term.scrollHeight; }
    var form = document.getElementById("bp-input");
    var input = document.getElementById("stdin");
    var frame;
    function run(inputQueue) {
      // A synchronous C program reads to EOF before the page can handle a key.
      // Give each submission a fresh runtime with all its input ready.
      if (frame) frame.remove();
      frame = document.createElement("iframe");
      frame.hidden = true;
      document.body.appendChild(frame);
      var runtime = frame.contentWindow;
      var pos = 0;
      term.textContent = "";
      document.getElementById("bp-error").textContent = "";
      document.getElementById("bp-error").style.display = "none";
      Object.assign(window.__bp, { started: false, errors: [], exitCode: null, stdout: "" });
      bpStatus("Loading…");
      runtime.addEventListener("error", function (e) { bpError(e.message || "Program failed"); });
      runtime.addEventListener("unhandledrejection", function (e) { bpError(String(e.reason)); });
      runtime.Module = {
        print: function (t) { window.__bp.stdout += t + "\\n"; append(t + "\\n"); },
        printErr: function (t) { if (bpIsErrorLine(t)) bpError(t); append(t + "\\n"); },
        stdin: function () { return pos < inputQueue.length ? inputQueue[pos++] : null; },
        preRun: [],
        setStatus: function (t) {
          bpStatus(t || "Running");
          if (!t) window.__bp.started = true;
        },
        onRuntimeInitialized: function () { window.__bp.started = true; bpStatus("Running"); },
        onExit: function (code) { window.__bp.exitCode = code; bpStatus("Exited (" + code + ")"); },
      };
      var script = runtime.document.createElement("script");
      script.src = new URL(form.dataset.program, document.baseURI).href;
      script.onerror = function () { bpError("Could not load " + form.dataset.program); };
      runtime.document.head.appendChild(script);
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var text = input.value;
      if (text && !text.endsWith("\\n")) text += "\\n";
      run(new TextEncoder().encode(text));
    });
    input.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });
    // Verification supplies exact input bytes, including empty stdin.
    var encoded = new URLSearchParams(location.search).get("input");
    var initialInput;
    try {
      initialInput = Uint8Array.from(atob(encoded || ""), function (ch) { return ch.charCodeAt(0); });
    } catch (e) { bpError("bad input param"); }
    if (initialInput) run(initialInput);
  </script>
</body>
</html>
`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
