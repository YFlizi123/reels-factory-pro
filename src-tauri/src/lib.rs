// Reels Factory Pro — Rust engine entry.
// v0.1 Pro: UI + local data live in the WebView (IndexedDB/localStorage).
// Native render engine (MediaCodec/FFmpeg) is the next milestone; export
// currently produces a montage plan JSON + FFmpeg command (honest limit).
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
