// Reels Factory Pro — Rust engine entry.
// v0.1 Pro: UI + local data live in the WebView (IndexedDB/localStorage).
// v0.1.22: native video engine (tauri-plugin-media-toolkit, MIT) reads media
// info, picks files into the sandbox and converts to MP4 on Android/iOS;
// desktop uses ffmpeg/ffprobe from PATH. Android conversion is native
// stream handling (no re-encode), so some codecs may still be refused —
// the UI reports that honestly instead of faking success.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_media_toolkit::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
