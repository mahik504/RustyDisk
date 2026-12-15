//! Tauri 2 application bootstrap, security plugins, single-instance/tray integration,
//! and strict IPC command registration for RustyDisk.

mod commands;

use commands::ScanCoordinator;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::Manager;

pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    #[cfg(debug_assertions)]
    use tauri_plugin_prevent_default as _;

    #[cfg_attr(debug_assertions, allow(unused_mut))]
    let mut builder = tauri::Builder::default()
        .manage(ScanCoordinator::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(not(debug_assertions))]
    {
        builder = builder.plugin(tauri_plugin_prevent_default::init());
    }

    builder
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "Show RustyDisk", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            if let Some(icon) = app.default_window_icon().cloned() {
                let _tray = TrayIconBuilder::with_id("rustydisk-tray")
                    .icon(icon)
                    .tooltip("RustyDisk — Storage Intelligence")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app_handle, event| match event.id().as_ref() {
                        "show" => {
                            if let Some(win) = app_handle.get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.unminimize();
                                let _ = win.set_focus();
                            }
                        }
                        "quit" => app_handle.exit(0),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app_handle = tray.app_handle();
                            if let Some(win) = app_handle.get_webview_window("main") {
                                let _ = win.show();
                                let _ = win.unminimize();
                                let _ = win.set_focus();
                            }
                        }
                    })
                    .build(app)?;
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_volumes,
            commands::get_ntfs_capability,
            commands::analyze_path,
            commands::cancel_analysis,
            commands::run_duplicate_scan,
            commands::cancel_duplicate_scan,
            commands::scan_cleanup,
            commands::execute_cleanup,
            commands::scan_dev_vault_cmd,
            commands::scan_ai_models_cmd,
            commands::scan_gaming_hub_cmd,
            commands::sample_hardware,
            commands::list_installed_apps_cmd,
            commands::launch_app_uninstaller_cmd,
            commands::list_startup_entries_cmd,
            commands::list_tuning_entries_cmd,
            commands::toggle_tuning_entry_cmd,
            commands::list_maintenance_tasks_cmd,
            commands::run_maintenance_task_cmd,
            commands::list_history_data,
            commands::clear_history_data,
            commands::reveal_path_cmd,
        ])
        .run(tauri::generate_context!())
        .expect("Failed running RustyDisk Tauri shell");
}
