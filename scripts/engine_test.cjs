// Engine-path test for the native video-engine bridge (tauri-plugin-media-toolkit)
// using a fake Tauri bridge injected into the page. Verifies the v0.1.24 fixes:
//   B  cancelled picker is not shown as an error
//   A  one conversion attempt per video (no endless remux loop)
//   C  cleanup_cache is called at startup / after conversion
//   +  converted result enters the editor as the main video (timeline strip + export path)
// Usage: node scripts/engine_test.cjs <project-dir>
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
function loadPlaywright() { try { return require("playwright"); } catch (_) {} return require(execSync("npm root -g").toString().trim() + "/playwright"); }
const { chromium } = loadPlaywright();
const ROOT = path.resolve(process.argv[2] || "reels-factory-pro-android");
const VIDEO = process.env.VIDEO || "/tmp/rfp_media/test.webm";
const sleep = ms => new Promise(r => setTimeout(r, ms));

const FAKE = (playable) => {
  const f = (window.__fake = window.__fake || {});
  f.calls = []; f.pick = "ok"; f.convert = "ok"; f.srcIsPlayable = false; f.delay = 30; f.playableUrl = playable;
  const base = "/data/user/0/com.yflizi.reelsfactorypro/cache/media-cache/";
  const core = {
    invoke(cmd, a) {
      f.calls.push({ cmd, args: a, t: Date.now() });
      return new Promise((res, rej) => setTimeout(() => {
        if (cmd.endsWith("select_media_file")) {
          if (f.pick === "cancel") return rej({ code: "CANCELLED", message: "No file was selected" });
          return res({ success: true, filePath: base + "pick_" + (f.calls.length) + ".mp4" });
        }
        if (cmd.endsWith("get_media_info")) return res({ mediaType: "video", durationMs: 4000, fileSize: 167585, format: "mp4", hasAudio: true, hasVideo: true, videoCodec: "hevc", audioCodec: "aac", width: 360, height: 640 });
        if (cmd.endsWith("convert")) return res({ success: true, outputPath: base + "reels-factory-converted-" + (f.calls.filter(c => c.cmd.includes("convert")).length) + ".mp4", durationMs: 4000, fileSize: 167585 });
        if (cmd.endsWith("cleanup_cache")) { f.cleaned = (f.cleaned || 0) + 1; return res({ success: true, filesDeleted: 0, bytesFreed: 0 }); }
        res({});
      }, f.delay));
    },
    convertFileSrc(p) { return f.srcIsPlayable ? f.playableUrl : "http://127.0.0.1:1/undecodable.mp4?path=" + encodeURIComponent(p); },
  };
  window.__TAURI_INTERNALS__ = Object.assign(window.__TAURI_INTERNALS__ || {}, core);
  window.__TAURI__ = { core, event: { listen: async () => () => {} } };
};

(async () => {
  const types = { ".html": "text/html; charset=utf-8" };
  const srv = http.createServer((req, res) => {
    const q = decodeURIComponent(req.url.split("?")[0]);
    if (q === "/test.webm") { res.writeHead(200, { "content-type": "video/webm" }); return fs.createReadStream(VIDEO).pipe(res); }
    const p = path.join(ROOT, "ui", q.replace(/^\/+/, "") || "index.html");
    if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res);
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 } })).newPage();
  const errors = []; page.on("pageerror", e => errors.push(String(e).slice(0, 200)));
  await page.addInitScript(FAKE, url.replace("index.html", "test.webm"));
  await page.goto(url); await sleep(600);
  const R = {}, check = (name, ok, detail) => { R[name] = { ok: !!ok, detail }; console.log((ok ? "PASS " : "FAIL ") + name + " — " + detail); };
  const engineInfo = () => page.evaluate(() => document.getElementById("engineInfo").textContent);
  const status = () => page.evaluate(() => document.getElementById("previewStatus").textContent);
  const calls = () => page.evaluate(() => window.__fake.calls.map(c => c.cmd.replace("plugin:media-toolkit|", "")));

  // project + normal import so the editor has a main video
  await page.locator("#newProjectBtn").click(); await page.locator('.tile[data-mode="video"]').first().click(); await sleep(150);
  await page.locator("#wizTypes .tile, #wizTypes button").first().click().catch(() => {}); await sleep(150);
  await page.locator("#createProjBtn").click(); await sleep(400);
  await page.locator("#mainVideo").setInputFiles(VIDEO); await sleep(900);
  await page.locator("#advancedTools > summary").click(); await sleep(200);

  check("C. cleanup_cache called at startup", (await calls()).includes("cleanup_cache"), (await calls()).join(","));

  // B — cancel the picker
  await page.evaluate(() => { window.__fake.pick = "cancel"; });
  await page.locator("#enginePickBtn").click(); await sleep(500);
  const toastAfterCancel = await page.evaluate(() => document.getElementById("toast").textContent);
  check("B. cancel is not an error", !/ما قدرش يفتح المنتقي|⚠️/.test(await engineInfo()) && !/ما قدرش يفتح المنتقي/.test(toastAfterCancel), "engineInfo=" + (await engineInfo()) + " | toast=" + toastAfterCancel);

  // successful pick → convert → attached as main video (playable URL) + cleanup
  await page.evaluate(() => { window.__fake.pick = "ok"; window.__fake.srcIsPlayable = true; });
  await page.locator("#enginePickBtn").click();
  let ready = false; for (let k = 0; k < 60; k++) { await sleep(200); if (/✅/.test(await status())) { ready = true; break; } }
  const c1 = await calls();
  const stripLabel = await page.locator("#strip .thumbName").first().textContent().catch(() => "");
  check("pick+convert attaches as main video", ready && /محول/.test(stripLabel) && c1.filter(x => x === "convert").length === 1, "status=" + (await status()).slice(0, 60) + " | strip=" + stripLabel + " | calls=" + c1.join(","));
  check("C. cleanup_cache after conversion", (await calls()).filter(x => x === "cleanup_cache").length >= 2, (await calls()).join(","));
  const mainFile = await page.evaluate(() => !!(window.__rfpMainVideo));
  check("engine result became mainVideoFile (export path available)", mainFile, "window.__rfpMainVideo=" + mainFile);

  // A — converted output undecodable: exactly one attempt, honest message, no loop
  await page.evaluate(() => { window.__fake.srcIsPlayable = false; });
  await page.locator("#engineConvertBtn").click();
  let finalMsg = ""; for (let k = 0; k < 80; k++) { await sleep(250); const s = await status(); if (/ما قدرتش تقراه|ما كيتقراش|الفيديو ما كيت/.test(s)) { finalMsg = s; break; } }
  const n1 = (await calls()).filter(x => x === "convert").length;
  await sleep(12000); // the old loop re-converted every few seconds
  const n2 = (await calls()).filter(x => x === "convert").length;
  check("A. no endless re-conversion loop", n1 === 2 && n2 === n1, "convert calls=" + n2 + " (pick-convert + manual) | final status=" + (finalMsg || (await status())).slice(0, 150));
  check("A. message names the internal codec", /الكوديك الداخلي|hevc/i.test(await status()), (await status()).slice(0, 160));
  check("no uncaught exceptions in engine paths", errors.length === 0, errors.join(" || ") || "none");
  fs.writeFileSync(path.join(ROOT, "..", "engine-test-report.json"), JSON.stringify(R, null, 2));
  await browser.close(); srv.close();
  process.exit(Object.values(R).every(x => x.ok) ? 0 : 1);
})().catch(e => { console.error("ENGINE TEST FAILED:", e); process.exit(2); });
