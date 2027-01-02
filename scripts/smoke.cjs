// Smoke harness for Reels Factory Pro's single-file UI (v2).
// Loads ui/index.html in headless Chromium, walks every screen, clicks every visible
// button (including the bottom-sheet panels they open), runs the core editing flows
// and the MP4 export, and records uncaught exceptions per step.
//
// Usage: node scripts/smoke.cjs <project-dir> [--video=<file>] [--fake-tauri] [--flows] [--export] [--home]
//   <project-dir>  directory containing ui/index.html
//   --video        test video (default /tmp/rfp_media/test.webm, see make_test_video.cjs)
//   --fake-tauri   inject a fake Tauri bridge so the native video-engine paths can be exercised
//   --flows        run the editing flows (split, trim, duplicate, captions, music, undo/redo…)
//   --export       run the MP4 export (takes about the video duration in real time)
//   --home         walk the home screen last (templates/trends/open project navigate away)
// Env: SMOKE_DEBUG=1 prints a line per step. SMOKE_SHOTS=<dir> saves screenshots per phase.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

function loadPlaywright() {
  try { return require("playwright"); } catch (_) {}
  return require(execSync("npm root -g").toString().trim() + "/playwright");
}
const { chromium } = loadPlaywright();

const args = process.argv.slice(2);
const ROOT = path.resolve(args.find(a => !a.startsWith("--")) || "reels-factory-pro-android");
const opt = n => (args.find(a => a.startsWith("--" + n + "=")) || "").split("=")[1];
const VIDEO = opt("video") || "/tmp/rfp_media/test.webm";
const FLAGS = new Set(args.filter(a => a.startsWith("--")));
const FAKE = FLAGS.has("--fake-tauri"), FLOWS = FLAGS.has("--flows"), EXPORT = FLAGS.has("--export"), HOME = FLAGS.has("--home");
const UI_DIR = path.join(ROOT, "ui");
const REPORT = path.join(ROOT, "..", "smoke-report.json");
const DEBUG = !!process.env.SMOKE_DEBUG, SHOTS = process.env.SMOKE_SHOTS || process.env.SMOKE_SHOTS;

const sleep = ms => new Promise(r => setTimeout(r, ms));
function serve(dir) {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
  const srv = http.createServer((req, res) => {
    const q = decodeURIComponent(req.url.split("?")[0]);
    if (q === "/test.webm" && fs.existsSync(VIDEO)) { res.writeHead(200, { "content-type": "video/webm" }); return fs.createReadStream(VIDEO).pipe(res); }
    const p = path.join(dir, q.replace(/^\/+/, "") || "index.html");
    if (!p.startsWith(dir) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r({ srv, url: `http://127.0.0.1:${srv.address().port}/index.html` })));
}

// Fake Tauri bridge (behaviour controlled through window.__fake from the harness).
const FAKE_BRIDGE = (playableUrl) => {
  const f = (window.__fake = window.__fake || {});
  f.calls = [];
  f.pick = "ok";            // ok | cancel | error
  f.convert = "ok";         // ok | fail
  f.srcIsPlayable = false;  // whether convertedFile URLs point at something decodable
  f.delay = 50;
  const base = "/data/user/0/com.yflizi.reelsfactorypro/cache/media-cache/";
  const outPath = () => base + "reels-factory-converted-" + (f.calls.filter(c => c.cmd.includes("convert")).length + 1) + ".mp4";
  const core = {
    invoke(cmd, a) {
      f.calls.push({ cmd, args: a });
      return new Promise((res, rej) => setTimeout(() => {
        if (cmd.endsWith("select_media_file")) {
          if (f.pick === "cancel") return rej({ code: "CANCELLED", message: "No file was selected" });
          if (f.pick === "error") return rej({ code: "IO_ERROR", message: "boom" });
          return res({ success: true, filePath: base + "test_abc123.webm" });
        }
        if (cmd.endsWith("get_media_info")) return res({ mediaType: "video", durationMs: 4000, fileSize: 167585, format: "webm", hasAudio: true, hasVideo: true, videoCodec: "vp8", audioCodec: "opus", width: 360, height: 640 });
        if (cmd.endsWith("convert")) {
          if (f.convert === "fail") return rej({ code: "UNSUPPORTED_CODEC", message: "hevc cannot go into the requested container without re-encoding" });
          return res({ success: true, outputPath: outPath(), durationMs: 4000, fileSize: 167585 });
        }
        if (cmd.endsWith("cleanup_cache")) { f.cleaned = (f.cleaned || 0) + 1; return res({ success: true, filesDeleted: 2, bytesFreed: 335170 }); }
        res({});
      }, f.delay));
    },
    convertFileSrc(p) { return f.srcIsPlayable ? f.playableUrl : "http://127.0.0.1:1/undecodable.mp4?path=" + encodeURIComponent(p); },
  };
  window.__TAURI_INTERNALS__ = Object.assign(window.__TAURI_INTERNALS__ || {}, core);
  window.__TAURI__ = window.__TAURI__ || {};
  window.__TAURI__.core = core;
  window.__TAURI__.event = { listen: async (ev, cb) => { f.listeners = (f.listeners || []).concat(ev); setTimeout(() => cb({ payload: { operation: "convert", progress: 42 } }), f.delay); return () => {}; } };
};

(async () => {
  const { srv, url } = await serve(UI_DIR);
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, locale: "ar" });
  const page = await ctx.newPage();
  if (FAKE) await page.addInitScript(FAKE_BRIDGE, url.replace(/index\.html$/, "test.webm"));

  const errors = [], notes = [], results = {};
  let step = "startup";
  page.on("pageerror", e => errors.push({ step, kind: "pageerror", text: String((e && e.stack) || e).split("\n").slice(0, 3).join(" | ").slice(0, 400) }));
  page.on("console", m => { if (m.type() === "error") errors.push({ step, kind: "console.error", text: m.text().slice(0, 300) }); });
  const errCount = () => errors.length;
  const since = n => errors.slice(n).filter(e => e.kind === "pageerror");
  const setStep = s => { step = s; if (DEBUG) console.error("[step] " + s); };
  const toastText = () => page.evaluate(() => { const t = document.getElementById("toast"); return t && t.style.display !== "none" ? t.textContent : ""; }).catch(() => "");
  const statusText = () => page.evaluate(() => document.getElementById("previewStatus").textContent).catch(() => "");
  const modalOpen = () => page.evaluate(() => { const m = document.getElementById("modal"); return !!m && m.classList.contains("on"); }).catch(() => false);
  async function shot(name) { if (!SHOTS) return; try { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + ".png") }); } catch (_) {} }
  async function closeModal() {
    if (!(await modalOpen())) return false;
    const title = await page.evaluate(() => (document.getElementById("modalTitle") || {}).textContent || "").catch(() => "");
    await page.evaluate(() => { if (window.closeModal) window.closeModal(); else document.getElementById("modalClose").click(); }).catch(() => {});
    await sleep(220);
    return title;
  }

  async function click(sel, wait = 300, force = false) {
    const loc = typeof sel === "string" ? page.locator(sel).first() : sel;
    if (!(await loc.count())) return { ok: false, why: "missing " + sel };
    try { await loc.scrollIntoViewIfNeeded({ timeout: 1500 }); } catch (_) {}
    try { await loc.click({ timeout: 2500, force }); await sleep(wait); return { ok: true }; }
    catch (e) { return { ok: false, why: String(sel) + ": " + String(e.message || e).split("\n")[0].slice(0, 140) }; }
  }
  // Click every visible button inside a container; when a click opens the sheet,
  // walk that sheet's buttons once too (text inputs get sample text first).
  const seen = new Set();
  async function walkButtons(container, depth = 0) {
    let i = 0, guard = 0;
    while (guard++ < 300) {
      await closeModal();
      const loc = page.locator(container + " button:visible");
      const n = await loc.count();
      if (i >= n) break;
      const b = loc.nth(i);
      const label = ((await b.textContent()) || "").replace(/\s+/g, " ").trim().slice(0, 50) || "(no text)";
      const key = container + "|" + label;
      if (seen.has(key)) { i++; continue; }
      seen.add(key);
      setStep(`click "${label}" in ${container}`);
      if (container === "#modal") {
        const inputs = page.locator("#modal input[type=text]:visible, #modal input:not([type]):visible, #modal textarea:visible");
        const c = await inputs.count();
        for (let k = 0; k < c; k++) { const el = inputs.nth(k); if (!(await el.inputValue())) await el.fill("smoke test").catch(() => {}); }
      }
      const before = errCount();
      const r = await click(b, 300);
      if (!r.ok) { notes.push({ step, text: "unclickable: " + r.why }); i++; continue; }
      const toast = await toastText();
      if (toast) notes.push({ step, text: "toast: " + toast.slice(0, 110) });
      const errs = since(before);
      if (errs.length) notes.push({ step, text: "THROWS: " + errs[0].text.slice(0, 160) });
      if (await modalOpen()) { await walkButtons("#modal", depth + 1); await closeModal(); }
      i++;
    }
    await closeModal();
  }
  const state = () => page.evaluate(() => ({
    thumbs: document.querySelectorAll("#strip .thumb").length,
    tracks: document.querySelectorAll("#timeline [data-track]").length,
    clips: document.querySelectorAll("#timeline [data-clip]").length,
    status: document.getElementById("previewStatus").textContent.slice(0, 90),
    cur: isFinite(document.getElementById("preview").currentTime) ? +document.getElementById("preview").currentTime.toFixed(2) : -1,
  })).catch(() => ({}));

  // ------------------------------------------------------------ startup
  setStep("startup");
  await page.goto(url, { waitUntil: "load" }); await sleep(800); await shot("01-home");
  results.startupErrors = since(0).map(e => e.text);
  results.visibleButtonsHome = await page.locator("#scr-home button:visible").count();

  // ------------------------------------------------------------ new project → editor
  setStep("new project wizard");
  await click("#newProjectBtn", 250);
  await page.locator('.tile[data-mode="video"]').first().click({ timeout: 2000 }).catch(() => {});
  await sleep(200);
  await page.locator("#wizTypes .tile, #wizTypes button, #wizTypes [data-type]").first().click({ timeout: 2000 }).catch(() => {});
  await sleep(200);
  await page.locator("#projName").fill("smoke project").catch(() => {});
  await click("#createProjBtn", 500);
  results.editorVisible = await page.locator("#scr-editor.screen.on").count() > 0;
  await shot("02-editor-empty");

  // ------------------------------------------------------------ import video
  setStep("import video");
  const t0 = Date.now();
  await page.locator("#mainVideo").setInputFiles(VIDEO).catch(() => {});
  let previewReady = false;
  for (let k = 0; k < 60; k++) { await sleep(200); if (/✅/.test(await statusText())) { previewReady = true; break; } }
  results.importMs = Date.now() - t0; results.previewReady = previewReady;
  results.previewStatus = (await statusText()).slice(0, 160);
  results.previewSize = await page.evaluate(() => { const v = document.getElementById("preview"); return v.videoWidth + "x" + v.videoHeight + " dur=" + (isFinite(v.duration) ? v.duration.toFixed(2) : String(v.duration)); }).catch(() => "");
  results.stripThumbs = await page.locator("#strip .thumb").count();
  await sleep(400); await shot("03-editor-video");
  results.errorsAfterImport = since(errCount() - 1).filter(e => e.kind === "pageerror").map(e => e.text);

  // ------------------------------------------------------------ editor sub-walks
  setStep("transport"); await walkButtons(".transport");
  setStep("clip tools"); await walkButtons(".clipTools");
  setStep("shortcut panels"); await walkButtons("#shortcutRow");
  results.shortcutCount = await page.locator("#shortcutRow button").count();
  await click("#strip .thumb", 300, true); await shot("04-clip-selected");
  results.contextButtons = await page.locator("#contextBar button").count();
  results.proToolsHint = await page.locator("#proToolsHint").textContent().catch(() => "");
  setStep("pro tools"); await walkButtons("#contextBar");
  setStep("timeline tracks"); await walkButtons("#timeline");
  setStep("editor header"); await walkButtons(".editorTop"); // «صدّر ⬆️» opens advanced + clicks export
  await sleep(600); await closeModal();
  if (await page.locator("#genOverlay").isVisible().catch(() => false)) { await page.locator("#genCancel").click().catch(() => {}); await sleep(400); }

  // ------------------------------------------------------------ advanced tools
  setStep("advanced tools");
  if (!(await page.locator("#advancedTools[open]").count())) await page.locator("#advancedTools > summary").click().catch(() => {});
  await sleep(250);
  results.advancedOpen = await page.locator("#advancedTools[open]").count() > 0;
  await walkButtons("#groups");
  await walkButtons("#advancedTools .card:has(#animStage)");
  await walkButtons("#advancedTools .card:has(#enginePickBtn)");
  await walkButtons("#advancedTools .card:has(#mp4ExportBtn)");
  results.exportSupport = await page.locator("#exportSupport").textContent().catch(() => "");
  results.engineStatus = await page.locator("#engineInfo").textContent().catch(() => "");
  if (FAKE) results.fakeCalls = await page.evaluate(() => (window.__fake.calls || []).map(c => c.cmd)).catch(() => []);
  await shot("05-advanced");

  // ------------------------------------------------------------ other screens
  for (const scr of ["assets", "keys", "settings"]) {
    setStep("screen " + scr);
    await page.locator(`nav button[data-scr="${scr}"]`).click().catch(() => {}); await sleep(250);
    await walkButtons("#scr-" + scr);
    await shot("0" + (["assets", "keys", "settings"].indexOf(scr) + 6) + "-" + scr);
  }

  // ------------------------------------------------------------ flows
  if (FLOWS) {
    await page.locator('nav button[data-scr="editor"]').click().catch(() => {}); await sleep(300);
    await runFlows();
  }
  if (EXPORT) {
    await page.locator('nav button[data-scr="editor"]').click().catch(() => {}); await sleep(300);
    if (!(await page.locator("#advancedTools[open]").count())) await page.locator("#advancedTools > summary").click().catch(() => {});
    await sleep(250);
    await runExport();
  }
  if (HOME) {
    setStep("home screen");
    await page.locator('nav button[data-scr="home"]').click().catch(() => {}); await sleep(250);
    await walkButtons("#scr-home"); await shot("09-home-walk");
  }

  const pageErrors = errors.filter(e => e.kind === "pageerror");
  const consoleErrors = errors.filter(e => e.kind === "console.error");
  Object.assign(results, { pageErrors, consoleErrorCount: consoleErrors.length, consoleErrorsSample: consoleErrors.slice(0, 12).map(e => e.text), notes, clicked: seen.size, buttonsSeen: { home: results.visibleButtonsHome, shortcuts: results.shortcutCount, context: results.contextButtons } });
  fs.writeFileSync(REPORT, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ clicked: seen.size, previewReady, preview: results.previewSize, stripThumbs: results.stripThumbs, shortcuts: results.shortcutCount, contextButtons: results.contextButtons, pageErrors: pageErrors.length, consoleErrors: consoleErrors.length, report: REPORT }));
  if (pageErrors.length) { console.log("\nUNCAUGHT EXCEPTIONS:"); for (const e of pageErrors) console.log("  [" + e.step + "]\n    " + e.text); }
  if (notes.length) { console.log("\nNotes (" + notes.length + "):"); for (const n of notes.slice(0, 80)) console.log("  [" + n.step + "] " + n.text); }
  await browser.close(); srv.close();
  process.exit(pageErrors.length ? 1 : 0);

  // ------------------------------------------------------------ flows
  async function runFlows() {
    const s0 = await state();
    setStep("flow: select + split"); await click("#strip .thumb", 200, true);
    await click("#contextBar button:has-text('تقسيم')", 600); results.flowSplit = { before: s0.thumbs, after: (await state()).thumbs }; await closeModal();
    setStep("flow: duplicate"); await click("#dupClipBtn", 500); results.flowDup = { thumbs: (await state()).thumbs };
    setStep("flow: delete"); await click("#delClipBtn", 500); results.flowDel = { thumbs: (await state()).thumbs };
    setStep("flow: undo"); await click("#undoBtn", 500); results.flowUndo = { thumbs: (await state()).thumbs };
    setStep("flow: redo"); await click("#redoBtn", 500); results.flowRedo = { thumbs: (await state()).thumbs };
    setStep("flow: add track"); await click("#addTrackBtn", 500); results.flowAddTrack = { tracks: (await state()).tracks };
    // trim modal: set 2s and apply → must stick after ▶️
    setStep("flow: trim modal");
    await click("#strip .thumb", 200, true);
    await click("#contextBar button:has-text('قصّ')", 400);
    if (await modalOpen()) {
      await page.evaluate(() => { const s = document.getElementById("ctxTrim"); if (s) { s.value = 2; s.dispatchEvent(new Event("input", { bubbles: true })); } });
      await click("#ctxTrimApply", 500);
    }
    await closeModal();
    results.flowTrimDurLabel = await page.locator("#strip .thumb .durLab").first().textContent().catch(() => "");
    setStep("flow: play after trim"); await click("#playBtn", 2500); await click("#playBtn", 300);
    const st = await state();
    results.flowTrimAfterPlay = { status: st.status, cur: st.cur, durLabel: await page.locator("#strip .thumb .durLab").first().textContent().catch(() => "") };
    setStep("flow: ⏭️/⏮️"); await click("#nextBtn", 300); await click("#prevBtn", 300);
    // caption panel: shortcut → option → sheet → apply
    async function textSheet(shortcut, optionText, text) {
      await click("#shortcutRow button:has-text('" + shortcut + "')", 400);
      if (await modalOpen()) await click("#modal [data-scopt]:has-text('" + optionText + "')", 400);
      let applied = false;
      if (await modalOpen()) {
        const ta = page.locator("#scText");
        if (await ta.count()) await ta.fill(text).catch(() => {});
        applied = (await click("#scApply", 600)).ok;
        await closeModal();
      }
      return applied;
    }
    setStep("flow: caption");
    results.flowCaptionApplied = await textSheet("كابشن", "اكتب كابشن ديالي", "كابشن تجريبي");
    results.flowCaption = await state();
    setStep("flow: music");
    await click("#shortcutRow button:has-text('موسيقى')", 400);
    if (await modalOpen()) {
      await click("#modal button:has-text('هادئة')", 500);
      await click("#modal button:has-text('زيد'), #modal button:has-text('أضف'), #modal button:has-text('طبّق'), #modal button:has-text('استعمل')", 1800);
      await closeModal();
    }
    results.flowMusic = await state();
    setStep("flow: effects");
    await click("#shortcutRow button:has-text('مؤثرات')", 400);
    if (await modalOpen()) { await click("#modal [data-effect] >> nth=1", 900); await closeModal(); }
    results.flowEffect = await state();
    setStep("flow: text Aa");
    results.flowTextApplied = await textSheet("Aaنص", "نص ديالي", "نص تجريبي");
    results.flowText = await state();
    results.flowTextPreview = await page.evaluate(() => { const c = document.getElementById("previewCaption"); return c ? c.textContent : ""; }).catch(() => "");
    // keyframes: two points (0s 100%, 3s 160%) → apply → clip + live preview then playback keeps moving
    setStep("flow: keyframes");
    await click("#shortcutRow button:has-text('نقاط الحركة')", 400);
    if (await modalOpen()) await click("#modal [data-scopt]", 400);
    if (await page.locator("#kfAdd").count()) {
      await page.evaluate(() => { const t = document.getElementById("kfTime"); t.value = 0; const z = document.getElementById("kfZoom"); z.value = 100; z.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("kfAdd").click();
        const t2 = document.getElementById("kfTime"); t2.value = 3; const z2 = document.getElementById("kfZoom"); z2.value = 160; z2.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("kfAdd").click(); });
      await sleep(300);
      await click("#kfApply", 1500); await closeModal();
      await sleep(3500);
      results.flowKf = await page.evaluate(() => { const v = document.getElementById("preview"); return { anims: v.getAnimations().length, transform: v.style.transform, clips: [...document.querySelectorAll("#timeline [data-clip] .clipName")].map(x => x.textContent).filter(x => /Keyframes|نقاط الحركة/.test(x)).length }; });
    }
    setStep("flow: mute track then ▶️"); await click("#timeline [data-track-mute='0']", 300); await click("#playBtn", 600);
    results.flowMutedPlay = await page.evaluate(() => { const v = document.getElementById("preview"); return { muted: v.muted, paused: v.paused }; });
    await click("#playBtn", 200); await click("#timeline [data-track-mute='0']", 300);
    await shot("10-flows");
    results.flowErrors = errors.filter(e => e.step.startsWith("flow:") && e.kind === "pageerror").map(e => e.text);
  }

  // ------------------------------------------------------------ export
  async function runExport() {
    setStep("export");
    const before = errCount();
    await page.evaluate(() => document.getElementById("mp4ExportBtn").scrollIntoView());
    await page.locator("#mp4ExportBtn").click().catch(() => {});
    let done = false, t = Date.now(), lastStage = "";
    while (Date.now() - t < 60000) {
      await sleep(500);
      lastStage = await page.evaluate(() => (document.getElementById("genStage") || {}).textContent || "").catch(() => "");
      if (await page.locator("#exportResult").isVisible().catch(() => false)) { done = true; break; }
      const overlay = await page.locator("#genOverlay").isVisible().catch(() => false);
      if (overlay) { if (/⚠️/.test(lastStage)) break; }
      else if (Date.now() - t > 3000) break;
    }
    await sleep(400);
    results.export = { done, ms: Date.now() - t, stage: lastStage.slice(0, 160), info: await page.locator("#exportInfo").textContent().catch(() => "") };
    results.exportDur = await page.evaluate(() => { const v = document.getElementById("exportPreview"); return v.src ? (isFinite(v.duration) ? +v.duration.toFixed(2) : String(v.duration)) : "no src"; }).catch(() => "");
    results.exportErrors = since(before).map(e => e.text);
    results.exportMotion = await page.evaluate(async () => {
      const ep = document.getElementById("exportPreview"); if (!ep.src) return null;
      const c = document.createElement("canvas"); c.width = 90; c.height = 160; const x = c.getContext("2d");
      const v = document.createElement("video"); v.muted = true; v.src = ep.src;
      await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 4000); });
      const D = isFinite(v.duration) ? v.duration : 6, step = 0.5, out = []; let prev = null;
      for (let t = 0.2; t < D - 0.15; t += step) {
        await new Promise(r => { v.onseeked = r; v.currentTime = t; setTimeout(r, 800); });
        x.drawImage(v, 0, 0, 90, 160); const d = x.getImageData(0, 0, 90, 160).data;
        let diff = 0, n = prev ? d.length : 0; if (prev) for (let i = 0; i < n; i += 16) diff += Math.abs(d[i] - prev[i]);
        out.push(+diff.toFixed(1)); prev = d.slice(0);
      }
      return { dur: D, diffs: out, frozenStretches: out.filter(d => d < 1.5).length + " of " + out.length + " samples static" };
    }).catch(e => "analysis failed: " + e.message);
    if (done) {
      await shot("11-export-done");
      await click("#exportSaveBtn", 500);
      await page.locator("#exportPreview").evaluate(v => v.pause()).catch(() => {});
      await click("#exportBtn", 600); // JSON plan share/clipboard
      results.exportPlan = (await page.locator("#exportOut").textContent().catch(() => "")).slice(0, 120);
    } else await shot("11-export-failed");
  }
})().catch(e => { console.error("HARNESS FAILED:", e); process.exit(2); });
