//! Live hardware telemetry across CPU, RAM, Top CPU & Memory Consumers, DXGI GPU & Dedicated VRAM,
//! storage volumes, disk throughput, network rates, and power status.

use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use sysinfo::{Disks, Networks, System};

use crate::PlatformVolume;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessConsumer {
    pub pid: u32,
    pub name: String,
    pub cpu_percent: f32,
    pub memory_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuTelemetry {
    pub available: bool,
    pub adapter_name: String,
    pub vendor: String,
    pub dedicated_used_bytes: Option<u64>,
    pub dedicated_total_bytes: Option<u64>,
    pub shared_used_bytes: Option<u64>,
    pub shared_total_bytes: Option<u64>,
    pub status_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkTelemetry {
    pub interface_name: String,
    pub rx_bytes_per_sec: u64,
    pub tx_bytes_per_sec: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerTelemetry {
    pub on_ac_power: Option<bool>,
    pub battery_percent: Option<u8>,
    pub status_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HardwareTelemetry {
    pub observed_at_ms: i64,
    pub cpu_brand: String,
    pub cpu_cores: usize,
    pub cpu_usage_percent: f32,
    pub cpu_frequency_mhz: u64,
    pub memory_used_bytes: u64,
    pub memory_total_bytes: u64,
    pub memory_percent: f32,
    pub swap_used_bytes: u64,
    pub swap_total_bytes: u64,
    pub gpus: Vec<GpuTelemetry>,
    pub primary_gpu: Option<GpuTelemetry>,
    pub network: NetworkTelemetry,
    pub power: PowerTelemetry,
    pub top_cpu_processes: Vec<ProcessConsumer>,
    pub top_memory_processes: Vec<ProcessConsumer>,
    pub volumes: Vec<PlatformVolume>,
}

struct SamplerState {
    system: System,
    networks: Networks,
    disks: Disks,
    last_sample_ms: i64,
}

static SAMPLER: OnceLock<Mutex<SamplerState>> = OnceLock::new();

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

#[cfg(windows)]
fn query_dxgi_gpus() -> Vec<GpuTelemetry> {
    use windows::core::Interface;
    use windows::Win32::Graphics::Dxgi::{
        CreateDXGIFactory1, IDXGIAdapter1, IDXGIAdapter3, IDXGIFactory1, DXGI_ADAPTER_DESC1,
        DXGI_ADAPTER_FLAG_SOFTWARE, DXGI_MEMORY_SEGMENT_GROUP_LOCAL,
        DXGI_MEMORY_SEGMENT_GROUP_NON_LOCAL, DXGI_QUERY_VIDEO_MEMORY_INFO,
    };

    let mut out = Vec::new();
    let factory: Result<IDXGIFactory1, _> = unsafe { CreateDXGIFactory1() };
    let Ok(factory) = factory else {
        return out;
    };

    let mut idx = 0u32;
    while let Ok(adapter) = unsafe { factory.EnumAdapters1(idx) } {
        idx += 1;
        let Ok(desc) = (unsafe { adapter.GetDesc1() }) else {
            continue;
        };
        if (desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32) != 0 {
            continue;
        }
        let end = desc
            .Description
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(desc.Description.len());
        let name = String::from_utf16_lossy(&desc.Description[..end]);
        let vendor = match desc.VendorId {
            0x10DE => "NVIDIA",
            0x1002 => "AMD",
            0x8086 => "Intel",
            _ => "PCIe GPU",
        }
        .to_string();

        let dedicated_total = desc.DedicatedVideoMemory as u64;
        let shared_total = desc.SharedSystemMemory as u64;

        let mut dedicated_used = None;
        let mut shared_used = None;
        let mut status_note = "DXGI user-mode memory counter active".to_string();

        if let Ok(adapter3) = adapter.cast::<IDXGIAdapter3>() {
            let mut local_info = DXGI_QUERY_VIDEO_MEMORY_INFO::default();
            if unsafe {
                adapter3.QueryVideoMemoryInfo(0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &mut local_info)
            }
            .is_ok()
            {
                dedicated_used = Some(local_info.CurrentUsage);
            } else {
                status_note = "Dedicated VRAM budget query unavailable".to_string();
            }

            let mut non_local = DXGI_QUERY_VIDEO_MEMORY_INFO::default();
            if unsafe {
                adapter3.QueryVideoMemoryInfo(
                    0,
                    DXGI_MEMORY_SEGMENT_GROUP_NON_LOCAL,
                    &mut non_local,
                )
            }
            .is_ok()
            {
                shared_used = Some(non_local.CurrentUsage);
            }
        }

        let _keep_type: fn(&DXGI_ADAPTER_DESC1, &IDXGIAdapter1) = |_, _| {};

        out.push(GpuTelemetry {
            available: true,
            adapter_name: name,
            vendor,
            dedicated_used_bytes: dedicated_used,
            dedicated_total_bytes: (dedicated_total > 0).then_some(dedicated_total),
            shared_used_bytes: shared_used,
            shared_total_bytes: (shared_total > 0).then_some(shared_total),
            status_note,
        });
    }

    // Order discrete higher-VRAM GPU first (e.g., RTX 4060 ahead of Intel UHD integrated).
    out.sort_by_key(|g| std::cmp::Reverse(g.dedicated_total_bytes.unwrap_or(0)));
    out
}

#[cfg(windows)]
fn query_power_status() -> PowerTelemetry {
    use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut sps: SYSTEM_POWER_STATUS = unsafe { std::mem::zeroed() };
    if unsafe { GetSystemPowerStatus(&mut sps) } == 0 {
        return PowerTelemetry {
            on_ac_power: None,
            battery_percent: None,
            status_label: "Unsupported".to_string(),
        };
    }
    let on_ac = match sps.ACLineStatus {
        1 => Some(true),
        0 => Some(false),
        _ => None,
    };
    let pct = (sps.BatteryLifePercent <= 100).then_some(sps.BatteryLifePercent);
    let label = match (on_ac, pct) {
        (Some(true), Some(100)) => "AC Connected · Full".to_string(),
        (Some(true), Some(p)) if (sps.BatteryFlag & 8) != 0 => format!("AC Charging ({p}%)"),
        (Some(true), Some(p)) => format!("AC Connected ({p}%)"),
        (Some(false), Some(p)) => format!("On Battery ({p}%)"),
        _ => "Desktop AC".to_string(),
    };
    PowerTelemetry {
        on_ac_power: on_ac,
        battery_percent: pct,
        status_label: label,
    }
}

pub fn list_volumes() -> Vec<PlatformVolume> {
    let disks = Disks::new_with_refreshed_list();
    disks
        .list()
        .iter()
        .map(|d| {
            let mount = d.mount_point().to_string_lossy().into_owned();
            let total = d.total_space();
            let avail = d.available_space();
            let used = total.saturating_sub(avail);
            let label = d.name().to_string_lossy().into_owned();
            let is_system = mount.eq_ignore_ascii_case("C:\\") || mount == "/";
            PlatformVolume {
                mount_point: mount,
                label: if label.is_empty() {
                    "Local Volume".to_string()
                } else {
                    label
                },
                file_system: d.file_system().to_string_lossy().into_owned(),
                total_bytes: total,
                available_bytes: avail,
                used_bytes: used,
                is_system,
                is_removable: d.is_removable(),
            }
        })
        .collect()
}

pub fn sample_hardware_telemetry() -> HardwareTelemetry {
    let lock = SAMPLER.get_or_init(|| {
        let mut system = System::new_all();
        system.refresh_all();
        let networks = Networks::new_with_refreshed_list();
        let disks = Disks::new_with_refreshed_list();
        Mutex::new(SamplerState {
            system,
            networks,
            disks,
            last_sample_ms: now_ms(),
        })
    });

    let mut state = lock.lock().unwrap_or_else(|e| e.into_inner());
    let ts = now_ms();
    let elapsed_ms = (ts - state.last_sample_ms).max(250) as f64;
    state.last_sample_ms = ts;

    state.system.refresh_cpu_all();
    state.system.refresh_memory();
    state
        .system
        .refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    state.networks.refresh(true);
    state.disks.refresh(true);

    let cpu_brand = state
        .system
        .cpus()
        .first()
        .map(|c| c.brand().trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "x86_64 Processor".to_string());
    let cpu_cores = state.system.cpus().len().max(1);
    let cpu_usage_percent = state.system.global_cpu_usage();
    let cpu_frequency_mhz = state
        .system
        .cpus()
        .first()
        .map(|c| c.frequency())
        .unwrap_or(0);

    let memory_total_bytes = state.system.total_memory();
    let memory_used_bytes = state.system.used_memory();
    let memory_percent = if memory_total_bytes > 0 {
        (memory_used_bytes as f32 / memory_total_bytes as f32) * 100.0
    } else {
        0.0
    };

    let mut processes: Vec<ProcessConsumer> = state
        .system
        .processes()
        .iter()
        .filter_map(|(pid, proc_)| {
            let pid_u32 = pid.as_u32();
            if pid_u32 == 0 {
                return None;
            }
            Some(ProcessConsumer {
                pid: pid_u32,
                name: proc_.name().to_string_lossy().into_owned(),
                cpu_percent: proc_.cpu_usage() / cpu_cores as f32,
                memory_bytes: proc_.memory(),
            })
        })
        .collect();

    processes.sort_by(|a, b| {
        b.cpu_percent
            .partial_cmp(&a.cpu_percent)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let top_cpu_processes = processes.iter().take(8).cloned().collect();

    processes.sort_by_key(|p| std::cmp::Reverse(p.memory_bytes));
    let top_memory_processes = processes.into_iter().take(8).collect();

    let (mut best_iface, mut best_rx_rate, mut best_tx_rate) =
        ("Disconnected".to_string(), 0u64, 0u64);
    let secs = elapsed_ms / 1000.0;
    for (name, data) in &state.networks {
        let rx = (data.received() as f64 / secs) as u64;
        let tx = (data.transmitted() as f64 / secs) as u64;
        if rx + tx >= best_rx_rate + best_tx_rate && !name.to_ascii_lowercase().contains("loopback")
        {
            best_iface = name.clone();
            best_rx_rate = rx;
            best_tx_rate = tx;
        }
    }

    let volumes: Vec<PlatformVolume> = state
        .disks
        .list()
        .iter()
        .map(|d| {
            let mount = d.mount_point().to_string_lossy().into_owned();
            let total = d.total_space();
            let avail = d.available_space();
            let label = d.name().to_string_lossy().into_owned();
            PlatformVolume {
                mount_point: mount.clone(),
                label: if label.is_empty() {
                    "Local Volume".to_string()
                } else {
                    label
                },
                file_system: d.file_system().to_string_lossy().into_owned(),
                total_bytes: total,
                available_bytes: avail,
                used_bytes: total.saturating_sub(avail),
                is_system: mount.eq_ignore_ascii_case("C:\\") || mount == "/",
                is_removable: d.is_removable(),
            }
        })
        .collect();

    #[cfg(windows)]
    let gpus = query_dxgi_gpus();
    #[cfg(not(windows))]
    let gpus = Vec::new();
    let primary_gpu = gpus.first().cloned();

    #[cfg(windows)]
    let power = query_power_status();
    #[cfg(not(windows))]
    let power = PowerTelemetry {
        on_ac_power: None,
        battery_percent: None,
        status_label: "AC".to_string(),
    };

    HardwareTelemetry {
        observed_at_ms: ts,
        cpu_brand,
        cpu_cores,
        cpu_usage_percent,
        cpu_frequency_mhz,
        memory_used_bytes,
        memory_total_bytes,
        memory_percent,
        swap_used_bytes: state.system.used_swap(),
        swap_total_bytes: state.system.total_swap(),
        gpus,
        primary_gpu,
        network: NetworkTelemetry {
            interface_name: best_iface,
            rx_bytes_per_sec: best_rx_rate,
            tx_bytes_per_sec: best_tx_rate,
        },
        power,
        top_cpu_processes,
        top_memory_processes,
        volumes,
    }
}
