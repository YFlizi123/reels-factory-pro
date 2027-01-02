// Generates a small test video (VP8 WebM + audio) inside headless Chromium,
// because Playwright's bundled ffmpeg has no rawvideo/lavfi input.
// Usage: node scripts/make_test_video.cjs <out.webm> [seconds]
const path = require("path");
const fs = require("fs");
// Playwright is installed globally; resolve it from the npm global root.
const { execSync } = require("child_process");
function loadPlaywright() {
  try { return require("playwright"); } catch (_) {}
  const root = execSync("npm root -g").toString().trim();
  return require(root + "/playwright");
}
const { chromium } = loadPlaywright();

(async () => {
  const out = process.argv[2] || "/tmp/rfp_media/test.webm";
  const sec = +(process.argv[3] || 4);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setContent("<canvas id=c width=360 height=640></canvas>");
  const b64 = await page.evaluate(async (sec) => {
    const c = document.getElementById("c"), x = c.getContext("2d");
    const stream = c.captureStream(24);
    const ac = new AudioContext();
    const osc = ac.createOscillator(); osc.frequency.value = 440;
    const gain = ac.createGain(); gain.gain.value = 0.05;
    osc.connect(gain); gain.connect(ac.destination);
    // add an audio track without playing it through speakers
    const dst = ac.createMediaStreamDestination(); gain.connect(dst);
    dst.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    osc.start();
    const mime = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm"]
      .find(m => MediaRecorder.isTypeSupported(m));
    if (!mime) return null;
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 300000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => { rec.onstop = r; });
    rec.start(200);
    const t0 = performance.now();
    await new Promise(res => {
      function draw() {
        const t = (performance.now() - t0) / 1000;
        x.fillStyle = "#1e2a46"; x.fillRect(0, 0, 360, 640);
        x.fillStyle = "#f5b43c";
        x.fillRect(360 * (0.2 + 0.6 * (t / sec)) - 20, 160, 40, 320);
        x.fillStyle = "#0ea5e9"; x.fillRect(0, 0, 360, 40);
        x.fillStyle = "#fff"; x.font = "28px sans-serif"; x.fillText("t=" + t.toFixed(2) + "s", 12, 610);
        if (t < sec) requestAnimationFrame(draw); else res();
      }
      draw();
    });
    rec.stop(); await done; osc.stop(); ac.close();
    const blob = new Blob(chunks, { type: "video/webm" });
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { mime, size: blob.size, b64: btoa(s) };
  }, sec);
  await browser.close();
  if (!b64) { console.error("MediaRecorder not supported in this Chromium"); process.exit(1); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(b64.b64, "base64"));
  console.log(`wrote ${out}: ${b64.size} bytes (${b64.mime})`);
})();
