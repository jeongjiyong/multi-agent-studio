// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;
use std::thread;

fn start_api_server() {
    thread::spawn(|| {
        // Start the Node.js API server as a child process
        let _child = Command::new("node")
            .args(["../../api/dist/index.js"])
            .current_dir(env!("CARGO_MANIFEST_DIR"))
            .spawn();
    });
}

fn main() {
    // Start API server in background
    start_api_server();

    // Give the API server a moment to start
    std::thread::sleep(std::time::Duration::from_secs(2));

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
