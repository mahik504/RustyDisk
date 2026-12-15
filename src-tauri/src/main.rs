// Prevents an extra Windows console window in release GUI builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    rustydisk_lib::run();
}
