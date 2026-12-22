//! 跨平台纯原生本机系统监控采集模块
//!
//! 安全与稳定性设计原则：
//! - **零子进程（Windows / Linux）**：绝不后台拉起 `powershell.exe`、`cmd.exe`、`wmic` 或 `sh`，
//!   从根源消除无签名桌面应用因隐藏调用脚本解释器触发安全软件（如卡巴斯基 PDM）行为误报的风险；
//! - **最小系统 API 暴露**：仅调用标准只读内核计数接口（`GetSystemTimes`、`GlobalMemoryStatusEx`、
//!   `K32GetPerformanceInfo`、`GetDiskFreeSpaceExW`、`GetAdaptersAddresses`、`GetIfTable2`、`GetTcpStatisticsEx`），
//!   绝不调用 `OpenProcess`、`ReadProcessMemory`、`NtQuerySystemInformation` 或 WMI/COM；
//! - **有状态增量采样**：保存上一次 CPU 时间片与网卡累计字节数，后续轮询毫秒级无阻塞返回。

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use chrono::Utc;

use crate::error::AppResult;
use crate::models::{NetInterface, RemoteDisk, ServerMetrics};

/// CPU 时间片快照（用于计算两次采样间的真实总占用率及用户态/内核态占比）
#[derive(Debug, Clone, Copy)]
struct CpuTimesSample {
    idle: u64,
    user: u64,
    kernel_active: u64,
}

/// 连续采集防抖缓存有效期（防止手动刷新与 6s 定时器并发竞态导致网速归零抖动）
const COLLECT_CACHE_TTL: Duration = Duration::from_millis(500);

/// 内部增量采样缓存状态
#[derive(Debug, Default)]
struct CollectorState {
    last_cpu: Option<CpuTimesSample>,
    last_net: HashMap<u64, (u64, u64)>,
    last_net_at: Option<Instant>,
    last_snapshot: Option<(Instant, ServerMetrics)>,
}

/// 线程安全的本机系统监控采集器（随 `AppState` 全局托管）
#[derive(Debug, Default)]
pub struct LocalMetricsCollector {
    state: Mutex<CollectorState>,
}

/// 根据前后两次 CPU 时间片计算 `(总占用%, 用户态%, 内核态%)`
fn compute_cpu_percentages(prev: CpuTimesSample, curr: CpuTimesSample) -> Option<(f32, f32, f32)> {
    let d_idle = curr.idle.saturating_sub(prev.idle);
    let d_user = curr.user.saturating_sub(prev.user);
    let d_sys = curr.kernel_active.saturating_sub(prev.kernel_active);
    let d_total = d_idle.saturating_add(d_user).saturating_add(d_sys);
    if d_total == 0 {
        return None;
    }
    let total_f = d_total as f64;
    let user_pct = ((d_user as f64 / total_f) * 100.0).clamp(0.0, 100.0) as f32;
    let sys_pct = ((d_sys as f64 / total_f) * 100.0).clamp(0.0, 100.0) as f32;
    let used_pct =
        (((d_user.saturating_add(d_sys)) as f64 / total_f) * 100.0).clamp(0.0, 100.0) as f32;
    Some((
        (used_pct * 10.0).round() / 10.0,
        (user_pct * 10.0).round() / 10.0,
        (sys_pct * 10.0).round() / 10.0,
    ))
}

/// 计算两次采样之间的实时网卡速率（字节/秒）
fn compute_rate_bps(prev: u64, curr: u64, elapsed: Duration) -> u64 {
    let secs = elapsed.as_secs_f64();
    if secs <= 0.01 {
        return 0;
    }
    let delta = curr.saturating_sub(prev);
    (delta as f64 / secs).round() as u64
}

/// 规范化 Windows 发行版名称（Windows 11 Build >= 22000 在注册表中仍可能保留 "Windows 10" 前缀）
#[cfg(any(target_os = "windows", test))]
fn format_windows_os_name(product_name: &str, display_version: Option<&str>, build: u32) -> String {
    let mut name = product_name.trim().to_string();
    if name.is_empty() {
        name = if build >= 22000 {
            "Windows 11".to_string()
        } else {
            "Windows".to_string()
        };
    } else if build >= 22000 && name.contains("Windows 10") {
        name = name.replacen("Windows 10", "Windows 11", 1);
    }
    if let Some(dv) = display_version.map(str::trim).filter(|s| !s.is_empty()) {
        if !name.contains(dv) {
            name.push(' ');
            name.push_str(dv);
        }
    }
    name
}

impl LocalMetricsCollector {
    /// 创建全新的本机监控采集器实例
    pub fn new() -> Self {
        Self::default()
    }

    /// 采集当前本机硬件规格、内存、磁盘与网络实时快照（串行化 + 500ms 短缓存消除并发竞态）
    pub fn collect(&self) -> AppResult<ServerMetrics> {
        let mut guard = self
            .state
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some((ts, ref cached)) = guard.last_snapshot {
            if ts.elapsed() < COLLECT_CACHE_TTL {
                return Ok(cached.clone());
            }
        }

        #[cfg(target_os = "windows")]
        let metrics = Self::collect_windows(&mut guard)?;

        #[cfg(target_os = "linux")]
        let metrics = Self::collect_linux(&mut guard)?;

        #[cfg(not(any(target_os = "windows", target_os = "linux")))]
        let metrics = self.collect_unix_fallback()?;

        guard.last_snapshot = Some((Instant::now(), metrics.clone()));
        Ok(metrics)
    }
}

// ============================================================================
// Windows 纯原生 Win32 API 采集实现（零子进程 / 零 PowerShell / 零 WMI）
// ============================================================================

#[cfg(target_os = "windows")]
mod win_impl {
    use super::*;
    use std::ffi::c_void;
    use std::net::Ipv4Addr;

    use windows_sys::Win32::Foundation::{ERROR_BUFFER_OVERFLOW, FILETIME, NO_ERROR};
    use windows_sys::Win32::NetworkManagement::IpHelper::{
        FreeMibTable, GetAdaptersAddresses, GetIfTable2, GetTcpStatisticsEx,
        GAA_FLAG_INCLUDE_GATEWAYS, GAA_FLAG_SKIP_ANYCAST, GAA_FLAG_SKIP_DNS_SERVER,
        GAA_FLAG_SKIP_MULTICAST, IP_ADAPTER_ADDRESSES_LH, MIB_IF_TABLE2, MIB_IF_TYPE_LOOPBACK,
        MIB_TCPSTATS_LH,
    };
    use windows_sys::Win32::NetworkManagement::Ndis::IfOperStatusUp;
    use windows_sys::Win32::Networking::WinSock::{AF_INET, AF_INET6, AF_UNSPEC, SOCKADDR_IN};
    use windows_sys::Win32::Storage::FileSystem::{
        GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDrives,
    };
    use windows_sys::Win32::System::ProcessStatus::{
        K32GetPerformanceInfo, PERFORMANCE_INFORMATION,
    };
    use windows_sys::Win32::System::Registry::{
        RegGetValueW, HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD, RRF_RT_REG_SZ,
    };
    use windows_sys::Win32::System::SystemInformation::{
        GetTickCount64, GlobalMemoryStatusEx, MEMORYSTATUSEX,
    };
    use windows_sys::Win32::System::Threading::GetSystemTimes;

    /// `DRIVE_FIXED`（本地固定磁盘，排除光驱、软驱与网络映射盘）
    const DRIVE_FIXED: u32 = 3;

    /// RAII 封装 `MIB_IF_TABLE2`，确保任意路径下均释放系统分配的网卡表内存
    struct MibIfTableGuard(*mut MIB_IF_TABLE2);

    impl Drop for MibIfTableGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                // SAFETY: `self.0` 由 `GetIfTable2` 成功返回，必须由 `FreeMibTable` 配对释放。
                unsafe {
                    FreeMibTable(self.0 as *const c_void);
                }
            }
        }
    }

    fn filetime_to_u64(ft: FILETIME) -> u64 {
        ((ft.dwHighDateTime as u64) << 32) | (ft.dwLowDateTime as u64)
    }

    fn sample_cpu_times() -> Option<CpuTimesSample> {
        let mut idle = FILETIME::default();
        let mut kernel = FILETIME::default();
        let mut user = FILETIME::default();
        // SAFETY: 传入三个有效的栈上 `FILETIME` 可写指针。
        let ok = unsafe { GetSystemTimes(&mut idle, &mut kernel, &mut user) };
        if ok == 0 {
            return None;
        }
        let idle_u = filetime_to_u64(idle);
        let kernel_u = filetime_to_u64(kernel);
        let user_u = filetime_to_u64(user);
        // Windows `GetSystemTimes` 的 `kernel` 包含 `idle`，需扣除以得到真实内核态耗时
        Some(CpuTimesSample {
            idle: idle_u,
            user: user_u,
            kernel_active: kernel_u.saturating_sub(idle_u),
        })
    }

    fn to_wide_null(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    /// 安全读取以 NUL 结尾的 UTF-16 指针字符串
    unsafe fn pwstr_to_string(ptr: *const u16) -> String {
        if ptr.is_null() {
            return String::new();
        }
        let mut len = 0usize;
        // 设定合理上限防止异常指针无限遍历
        while len < 512 && *ptr.add(len) != 0 {
            len += 1;
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        String::from_utf16_lossy(slice)
    }

    fn read_reg_string(subkey: &str, value_name: &str) -> Option<String> {
        let subkey_w = to_wide_null(subkey);
        let value_w = to_wide_null(value_name);
        let mut size_bytes: u32 = 0;
        // SAFETY: 首次调用仅探测所需缓冲区长度，`pvdata` 为空指针合法。
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                subkey_w.as_ptr(),
                value_w.as_ptr(),
                RRF_RT_REG_SZ,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                &mut size_bytes,
            )
        };
        if status != NO_ERROR || !(2..=4096).contains(&size_bytes) {
            return None;
        }
        let mut buf = vec![0u16; (size_bytes as usize).div_ceil(2)];
        let mut out_bytes = (buf.len() * 2) as u32;
        // SAFETY: 缓冲区容量与 `out_bytes` 严格一致。
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                subkey_w.as_ptr(),
                value_w.as_ptr(),
                RRF_RT_REG_SZ,
                std::ptr::null_mut(),
                buf.as_mut_ptr() as *mut c_void,
                &mut out_bytes,
            )
        };
        if status != NO_ERROR {
            return None;
        }
        let nul_pos = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        let s = String::from_utf16_lossy(&buf[..nul_pos]).trim().to_string();
        if s.is_empty() {
            None
        } else {
            Some(s)
        }
    }

    fn read_reg_dword(subkey: &str, value_name: &str) -> Option<u32> {
        let subkey_w = to_wide_null(subkey);
        let value_w = to_wide_null(value_name);
        let mut data: u32 = 0;
        let mut out_bytes: u32 = std::mem::size_of::<u32>() as u32;
        // SAFETY: `data` 长度为 4 字节且仅允许 `RRF_RT_REG_DWORD`。
        let status = unsafe {
            RegGetValueW(
                HKEY_LOCAL_MACHINE,
                subkey_w.as_ptr(),
                value_w.as_ptr(),
                RRF_RT_REG_DWORD,
                std::ptr::null_mut(),
                (&mut data as *mut u32) as *mut c_void,
                &mut out_bytes,
            )
        };
        if status == NO_ERROR {
            Some(data)
        } else {
            None
        }
    }

    fn read_windows_os_info() -> (String, Option<String>) {
        const SUBKEY: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";
        let product = read_reg_string(SUBKEY, "ProductName").unwrap_or_default();
        let display_ver = read_reg_string(SUBKEY, "DisplayVersion");
        let build_str = read_reg_string(SUBKEY, "CurrentBuildNumber").unwrap_or_default();
        let build: u32 = build_str.parse().unwrap_or(0);
        let ubr = read_reg_dword(SUBKEY, "UBR");
        let os_name = format_windows_os_name(&product, display_ver.as_deref(), build);

        let kernel_version = if build > 0 {
            let ver = match ubr {
                Some(u) => format!("10.0.{}.{}", build, u),
                None => format!("10.0.{}", build),
            };
            Some(format!("{} · {}", ver, std::env::consts::ARCH))
        } else {
            Some(std::env::consts::ARCH.to_string())
        };
        (os_name, kernel_version)
    }

    fn sample_memory() -> (u64, u64, u64, u64) {
        let mut mem = MEMORYSTATUSEX {
            dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
            ..Default::default()
        };
        // SAFETY: `dwLength` 已按 API 规范初始化为结构体大小。
        let ok = unsafe { GlobalMemoryStatusEx(&mut mem) };
        if ok == 0 {
            return (0, 0, 0, 0);
        }
        let mem_total = mem.ullTotalPhys;
        let mem_used = mem_total.saturating_sub(mem.ullAvailPhys);
        // Windows `PageFile` 总量等于“物理内存 + 页面文件”，扣除物理内存后为纯虚拟页面文件容量
        let swap_total = mem.ullTotalPageFile.saturating_sub(mem.ullTotalPhys);
        let swap_avail = mem.ullAvailPageFile.saturating_sub(mem.ullAvailPhys);
        let swap_used = swap_total.saturating_sub(swap_avail);
        (mem_used, mem_total, swap_used, swap_total)
    }

    fn sample_process_count() -> Option<u32> {
        let mut info = PERFORMANCE_INFORMATION {
            cb: std::mem::size_of::<PERFORMANCE_INFORMATION>() as u32,
            ..Default::default()
        };
        // SAFETY: 仅查询内核性能计数器结构体，不打开任何外部进程句柄。
        let ok = unsafe { K32GetPerformanceInfo(&mut info, info.cb) };
        if ok != 0 && info.ProcessCount > 0 {
            Some(info.ProcessCount)
        } else {
            None
        }
    }

    fn sample_tcp_established() -> Option<u32> {
        let mut v4 = MIB_TCPSTATS_LH::default();
        let mut v6 = MIB_TCPSTATS_LH::default();
        let mut total = 0u32;
        let mut any_ok = false;
        // SAFETY: 传入合法栈上结构体与标准地址族常量。
        unsafe {
            if GetTcpStatisticsEx(&mut v4, AF_INET as u32) == NO_ERROR {
                total = total.saturating_add(v4.dwCurrEstab);
                any_ok = true;
            }
            if GetTcpStatisticsEx(&mut v6, AF_INET6 as u32) == NO_ERROR {
                total = total.saturating_add(v6.dwCurrEstab);
                any_ok = true;
            }
        }
        any_ok.then_some(total)
    }

    fn sample_disks() -> Vec<RemoteDisk> {
        // SAFETY: `GetLogicalDrives` 无指针参数，返回 26 位盘符掩码。
        let mask = unsafe { GetLogicalDrives() };
        let mut disks = Vec::new();
        for idx in 0..26u32 {
            if (mask & (1u32 << idx)) == 0 {
                continue;
            }
            let letter = (b'A' + idx as u8) as char;
            let root = format!("{}:\\", letter);
            let root_w = to_wide_null(&root);
            // SAFETY: `root_w` 为 NUL 结尾的 UTF-16 字符串。
            let drive_type = unsafe { GetDriveTypeW(root_w.as_ptr()) };
            if drive_type != DRIVE_FIXED {
                continue;
            }
            let mut free_avail: u64 = 0;
            let mut total: u64 = 0;
            let mut total_free: u64 = 0;
            // SAFETY: 传入合法指针获取固定磁盘空间统计。
            let ok = unsafe {
                GetDiskFreeSpaceExW(
                    root_w.as_ptr(),
                    &mut free_avail,
                    &mut total,
                    &mut total_free,
                )
            };
            if ok == 0 || total == 0 {
                continue;
            }
            let used = total.saturating_sub(total_free);
            let pct = ((used as f64 / total as f64) * 100.0).round() as u8;
            disks.push(RemoteDisk {
                label: root,
                mount_path: format!("/{}:/", letter),
                total_bytes: total,
                used_bytes: used,
                avail_bytes: total_free,
                use_percent: pct.min(100),
            });
        }
        disks
    }

    /// 从 `SOCKADDR` 提取非回环、非 APIPA 的有效 IPv4 地址（使用 `read_unaligned` 规避指针强转对齐 UB）
    unsafe fn extract_ipv4(
        sockaddr: *const windows_sys::Win32::Networking::WinSock::SOCKADDR,
    ) -> Option<String> {
        if sockaddr.is_null() {
            return None;
        }
        let family = std::ptr::addr_of!((*sockaddr).sa_family).read_unaligned();
        if family != AF_INET {
            return None;
        }
        let sin = std::ptr::read_unaligned(sockaddr as *const SOCKADDR_IN);
        let octets = sin.sin_addr.S_un.S_addr.to_ne_bytes();
        let ip = Ipv4Addr::from(octets);
        if ip.is_loopback() || ip.is_unspecified() || (octets[0] == 169 && octets[1] == 254) {
            return None;
        }
        Some(ip.to_string())
    }

    /// 采集全部活动网卡的 LUID、友好名称、IPv4 与最优默认网关
    struct AdapterMeta {
        luid: u64,
        name: String,
        ip: Option<String>,
    }

    fn sample_adapters() -> (Vec<AdapterMeta>, Option<String>) {
        let flags = GAA_FLAG_INCLUDE_GATEWAYS
            | GAA_FLAG_SKIP_ANYCAST
            | GAA_FLAG_SKIP_MULTICAST
            | GAA_FLAG_SKIP_DNS_SERVER;
        // 使用 `Vec<u64>` 保证 8 字节自然对齐，满足 x64 下 `IP_ADAPTER_ADDRESSES_LH` 的对齐要求
        let mut buf: Vec<u64> = vec![0u64; (16 * 1024usize).div_ceil(8)];
        let mut buf_len: u32 = (buf.len() * std::mem::size_of::<u64>()) as u32;

        let mut ok = false;
        for _ in 0..3 {
            // SAFETY: `buf` 8 字节对齐且字节容量与 `buf_len` 严格匹配。
            let ret = unsafe {
                GetAdaptersAddresses(
                    AF_UNSPEC as u32,
                    flags,
                    std::ptr::null(),
                    buf.as_mut_ptr() as *mut IP_ADAPTER_ADDRESSES_LH,
                    &mut buf_len,
                )
            };
            if ret == NO_ERROR {
                ok = true;
                break;
            }
            if ret == ERROR_BUFFER_OVERFLOW && buf_len > 0 && buf_len <= 4 * 1024 * 1024 {
                buf.resize((buf_len as usize).div_ceil(8), 0);
                buf_len = (buf.len() * std::mem::size_of::<u64>()) as u32;
                continue;
            }
            return (Vec::new(), None);
        }
        if !ok {
            return (Vec::new(), None);
        }

        let mut adapters = Vec::new();
        let mut best_gateway: Option<(u32, String)> = None;

        // SAFETY: `GetAdaptersAddresses` 成功填充链表缓冲区，生命周期受 `buf` 保护。
        unsafe {
            let mut cur = buf.as_ptr() as *const IP_ADAPTER_ADDRESSES_LH;
            let mut guard_steps = 0usize;
            while !cur.is_null() && guard_steps < 256 {
                guard_steps += 1;
                let item = &*cur;
                cur = item.Next;

                if item.IfType == MIB_IF_TYPE_LOOPBACK {
                    continue;
                }

                // 提取首个有效 IPv4 单播地址
                let mut ip: Option<String> = None;
                let mut ua = item.FirstUnicastAddress;
                let mut ua_steps = 0usize;
                while !ua.is_null() && ua_steps < 32 {
                    ua_steps += 1;
                    if let Some(found) = extract_ipv4((*ua).Address.lpSockaddr) {
                        ip = Some(found);
                        break;
                    }
                    ua = (*ua).Next;
                }

                // 提取 IPv4 默认网关（按 Ipv4Metric 最小优先）
                if item.OperStatus == IfOperStatusUp {
                    let mut gw = item.FirstGatewayAddress;
                    let mut gw_steps = 0usize;
                    while !gw.is_null() && gw_steps < 16 {
                        gw_steps += 1;
                        if let Some(gw_ip) = extract_ipv4((*gw).Address.lpSockaddr) {
                            let metric = item.Ipv4Metric;
                            if best_gateway.as_ref().is_none_or(|(m, _)| metric < *m) {
                                best_gateway = Some((metric, gw_ip));
                            }
                            break;
                        }
                        gw = (*gw).Next;
                    }
                }

                if item.OperStatus != IfOperStatusUp && ip.is_none() {
                    continue;
                }

                let name = pwstr_to_string(item.FriendlyName).trim().to_string();
                if name.is_empty() {
                    continue;
                }
                let luid = item.Luid.Value;
                adapters.push(AdapterMeta { luid, name, ip });
            }
        }

        (adapters, best_gateway.map(|(_, ip)| ip))
    }

    fn sample_if_octets() -> HashMap<u64, (u64, u64)> {
        let mut table_ptr: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
        // SAFETY: 由 `GetIfTable2` 分配，随后立即交由 `MibIfTableGuard` 托管释放。
        let status = unsafe { GetIfTable2(&mut table_ptr) };
        if status != NO_ERROR || table_ptr.is_null() {
            return HashMap::new();
        }
        let _guard = MibIfTableGuard(table_ptr);
        let mut map = HashMap::new();
        // SAFETY: `table_ptr` 非空且由系统保证包含 `NumEntries` 条 `MIB_IF_ROW2` 记录。
        unsafe {
            let count = (*table_ptr).NumEntries as usize;
            let rows = std::slice::from_raw_parts((*table_ptr).Table.as_ptr(), count);
            for row in rows {
                let luid = row.InterfaceLuid.Value;
                map.insert(luid, (row.InOctets, row.OutOctets));
            }
        }
        map
    }

    impl LocalMetricsCollector {
        pub(super) fn collect_windows(state: &mut CollectorState) -> AppResult<ServerMetrics> {
            // CPU 采样：首次冷启动时短暂间隔 120ms 建立有效基线，后续轮询完全无阻塞
            let (cpu_usage_pct, cpu_user_pct, cpu_sys_pct) = {
                let prev = state.last_cpu;
                let (first, second) = match prev {
                    Some(p) => (Some(p), sample_cpu_times()),
                    None => {
                        let s1 = sample_cpu_times();
                        if s1.is_some() {
                            std::thread::sleep(Duration::from_millis(120));
                        }
                        (s1, sample_cpu_times())
                    }
                };
                if let Some(curr) = second {
                    state.last_cpu = Some(curr);
                }
                match (first, second) {
                    (Some(p), Some(c)) => match compute_cpu_percentages(p, c) {
                        Some((u, usr, sys)) => (Some(u), Some(usr), Some(sys)),
                        None => (Some(0.0), Some(0.0), Some(0.0)),
                    },
                    _ => (None, None, None),
                }
            };

            let (os_name, kernel_version) = read_windows_os_info();
            let hostname = std::env::var("COMPUTERNAME")
                .ok()
                .filter(|s| !s.trim().is_empty());
            // SAFETY: `GetTickCount64` 无参数、只读返回开机毫秒数。
            let uptime_secs = Some(unsafe { GetTickCount64() } / 1000);
            let cpu_cores = std::thread::available_parallelism()
                .map(|n| n.get() as u32)
                .unwrap_or(0);
            let (mem_used_bytes, mem_total_bytes, swap_used_bytes, swap_total_bytes) =
                sample_memory();
            let process_count = sample_process_count();
            let tcp_established = sample_tcp_established();
            let disks = sample_disks();

            // 网络接口与实时吞吐率计算
            let (adapters, default_gateway) = sample_adapters();
            let octets = sample_if_octets();
            let now = Instant::now();

            let prev_net = std::mem::replace(&mut state.last_net, octets.clone());
            let elapsed = state
                .last_net_at
                .replace(now)
                .map(|t| now.saturating_duration_since(t));

            let mut net_interfaces = Vec::with_capacity(adapters.len());
            for adapter in adapters {
                let (rx_bps, tx_bps) = match (
                    elapsed,
                    prev_net.get(&adapter.luid),
                    octets.get(&adapter.luid),
                ) {
                    (Some(dt), Some(&(prev_rx, prev_tx)), Some(&(curr_rx, curr_tx))) => (
                        compute_rate_bps(prev_rx, curr_rx, dt),
                        compute_rate_bps(prev_tx, curr_tx, dt),
                    ),
                    _ => (0, 0),
                };
                net_interfaces.push(NetInterface {
                    name: adapter.name,
                    ip: adapter.ip,
                    rx_bytes_per_sec: rx_bps,
                    tx_bytes_per_sec: tx_bps,
                });
            }

            let net_rx_bps: u64 = net_interfaces
                .iter()
                .map(|n| n.rx_bytes_per_sec)
                .fold(0u64, u64::saturating_add);
            let net_tx_bps: u64 = net_interfaces
                .iter()
                .map(|n| n.tx_bytes_per_sec)
                .fold(0u64, u64::saturating_add);

            Ok(ServerMetrics {
                os_family: "windows".to_string(),
                os_name,
                kernel_version,
                hostname,
                uptime_secs,
                cpu_cores,
                cpu_usage_pct,
                cpu_user_pct,
                cpu_sys_pct,
                load_avg: None,
                mem_used_bytes,
                mem_total_bytes,
                swap_used_bytes,
                swap_total_bytes,
                gpu_name: None,
                gpu_usage_pct: None,
                gpu_mem_used_mb: None,
                gpu_mem_total_mb: None,
                gpu_temp_c: None,
                temperatures: Vec::new(),
                process_count,
                tcp_established,
                default_gateway,
                net_rx_bps,
                net_tx_bps,
                net_interfaces,
                disks,
                timestamp: Utc::now().timestamp(),
            })
        }
    }
}

// ============================================================================
// Linux 纯原生 `/proc` + `libc::statvfs` 采集实现（零子进程）
// ============================================================================

#[cfg(target_os = "linux")]
mod linux_impl {
    use super::*;
    use std::collections::HashSet;
    use std::ffi::CString;
    use std::net::Ipv4Addr;

    fn read_linux_os_name() -> String {
        if let Ok(raw) = std::fs::read_to_string("/etc/os-release") {
            for line in raw.lines() {
                if let Some(v) = line.strip_prefix("PRETTY_NAME=") {
                    let clean = v.trim().trim_matches('"').trim();
                    if !clean.is_empty() {
                        return clean.to_string();
                    }
                }
            }
        }
        "Linux".to_string()
    }

    fn sample_linux_cpu() -> Option<CpuTimesSample> {
        let raw = std::fs::read_to_string("/proc/stat").ok()?;
        let first = raw.lines().next()?;
        let cols: Vec<u64> = first
            .split_whitespace()
            .skip(1)
            .filter_map(|s| s.parse::<u64>().ok())
            .collect();
        if cols.len() < 4 {
            return None;
        }
        let user = cols[0].saturating_add(cols[1]);
        let sys = cols[2]
            .saturating_add(*cols.get(5).unwrap_or(&0))
            .saturating_add(*cols.get(6).unwrap_or(&0))
            .saturating_add(*cols.get(7).unwrap_or(&0));
        let idle = cols[3].saturating_add(*cols.get(4).unwrap_or(&0));
        Some(CpuTimesSample {
            idle,
            user,
            kernel_active: sys,
        })
    }

    fn sample_linux_mem() -> (u64, u64, u64, u64) {
        let Ok(raw) = std::fs::read_to_string("/proc/meminfo") else {
            return (0, 0, 0, 0);
        };
        let mut mem_total = 0u64;
        let mut mem_avail = 0u64;
        let mut swap_total = 0u64;
        let mut swap_free = 0u64;
        for line in raw.lines() {
            let mut parts = line.split_whitespace();
            let Some(key) = parts.next() else { continue };
            let val_kb = parts
                .next()
                .and_then(|s| s.parse::<u64>().ok())
                .unwrap_or(0);
            match key {
                "MemTotal:" => mem_total = val_kb.saturating_mul(1024),
                "MemAvailable:" => mem_avail = val_kb.saturating_mul(1024),
                "SwapTotal:" => swap_total = val_kb.saturating_mul(1024),
                "SwapFree:" => swap_free = val_kb.saturating_mul(1024),
                _ => {}
            }
        }
        (
            mem_total.saturating_sub(mem_avail),
            mem_total,
            swap_total.saturating_sub(swap_free),
            swap_total,
        )
    }

    fn sample_linux_gateway() -> Option<String> {
        let raw = std::fs::read_to_string("/proc/net/route").ok()?;
        for line in raw.lines().skip(1) {
            let cols: Vec<&str> = line.split_whitespace().collect();
            if cols.len() >= 3 && cols[1] == "00000000" {
                if let Ok(hex_ip) = u32::from_str_radix(cols[2], 16) {
                    let ip = Ipv4Addr::from(hex_ip.to_le_bytes());
                    if !ip.is_unspecified() {
                        return Some(ip.to_string());
                    }
                }
            }
        }
        None
    }

    fn sample_linux_disks() -> Vec<RemoteDisk> {
        let Ok(raw) = std::fs::read_to_string("/proc/mounts") else {
            return Vec::new();
        };
        let mut disks = Vec::new();
        let mut seen_mounts = HashSet::new();
        let mut seen_devs = HashSet::new();
        for line in raw.lines() {
            let cols: Vec<&str> = line.split_whitespace().collect();
            if cols.len() < 3 {
                continue;
            }
            let dev = cols[0];
            let mount = cols[1].replace("\\040", " ");
            let fs_type = cols[2].to_ascii_lowercase();
            if !dev.starts_with('/')
                || dev.starts_with("/dev/loop")
                || matches!(
                    fs_type.as_str(),
                    "tmpfs"
                        | "devtmpfs"
                        | "squashfs"
                        | "overlay"
                        | "proc"
                        | "sysfs"
                        | "cgroup"
                        | "cgroup2"
                        | "efivarfs"
                        | "autofs"
                        | "iso9660"
                )
                || mount.starts_with("/snap/")
                || mount.starts_with("/boot")
                || mount.starts_with("/var/lib/docker/")
                || !seen_mounts.insert(mount.clone())
                || !seen_devs.insert(dev.to_string())
            {
                continue;
            }
            let Ok(c_mount) = CString::new(mount.as_str()) else {
                continue;
            };
            let mut st: libc::statvfs = unsafe { std::mem::zeroed() };
            // SAFETY: `c_mount` 为 NUL 结尾有效路径，`st` 为栈上可写结构体。
            if unsafe { libc::statvfs(c_mount.as_ptr(), &mut st) } != 0 {
                continue;
            }
            let block_size = if st.f_frsize > 0 {
                st.f_frsize as u64
            } else {
                st.f_bsize as u64
            };
            let total = (st.f_blocks as u64).saturating_mul(block_size);
            let avail = (st.f_bavail as u64).saturating_mul(block_size);
            let free = (st.f_bfree as u64).saturating_mul(block_size);
            let used = total.saturating_sub(free);
            if total == 0 {
                continue;
            }
            let pct = ((used as f64 / total as f64) * 100.0).round() as u8;
            disks.push(RemoteDisk {
                label: mount.clone(),
                mount_path: mount,
                total_bytes: total,
                used_bytes: used,
                avail_bytes: avail,
                use_percent: pct.min(100),
            });
        }
        disks.sort_by(|a, b| {
            let a_root = a.mount_path == "/";
            let b_root = b.mount_path == "/";
            b_root
                .cmp(&a_root)
                .then_with(|| a.mount_path.cmp(&b.mount_path))
        });
        disks
    }

    fn hash_ifname(name: &str) -> u64 {
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for b in name.as_bytes() {
            h ^= *b as u64;
            h = h.wrapping_mul(0x0100_0000_01b3);
        }
        h
    }

    impl LocalMetricsCollector {
        pub(super) fn collect_linux(state: &mut CollectorState) -> AppResult<ServerMetrics> {
            let (cpu_usage_pct, cpu_user_pct, cpu_sys_pct) = {
                let prev = state.last_cpu;
                let (first, second) = match prev {
                    Some(p) => (Some(p), sample_linux_cpu()),
                    None => {
                        let s1 = sample_linux_cpu();
                        if s1.is_some() {
                            std::thread::sleep(Duration::from_millis(120));
                        }
                        (s1, sample_linux_cpu())
                    }
                };
                if let Some(curr) = second {
                    state.last_cpu = Some(curr);
                }
                match (first, second) {
                    (Some(p), Some(c)) => match compute_cpu_percentages(p, c) {
                        Some((u, usr, sys)) => (Some(u), Some(usr), Some(sys)),
                        None => (Some(0.0), Some(0.0), Some(0.0)),
                    },
                    _ => (None, None, None),
                }
            };

            let os_name = read_linux_os_name();
            let kernel_version = std::fs::read_to_string("/proc/sys/kernel/osrelease")
                .ok()
                .map(|s| format!("{} · {}", s.trim(), std::env::consts::ARCH));
            let hostname = std::fs::read_to_string("/proc/sys/kernel/hostname")
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());
            let uptime_secs = std::fs::read_to_string("/proc/uptime")
                .ok()
                .and_then(|s| s.split_whitespace().next()?.parse::<f64>().ok())
                .map(|v| v as u64);
            let load_avg = std::fs::read_to_string("/proc/loadavg")
                .ok()
                .map(|s| s.split_whitespace().take(3).collect::<Vec<_>>().join(" "))
                .filter(|s| !s.is_empty());
            let cpu_cores = std::thread::available_parallelism()
                .map(|n| n.get() as u32)
                .unwrap_or(0);
            let (mem_used_bytes, mem_total_bytes, swap_used_bytes, swap_total_bytes) =
                sample_linux_mem();

            // 解析 `/proc/net/dev` 实时吞吐
            let mut curr_net = HashMap::new();
            let mut if_names = Vec::new();
            if let Ok(raw) = std::fs::read_to_string("/proc/net/dev") {
                for line in raw.lines().skip(2) {
                    let Some((if_part, stats_part)) = line.split_once(':') else {
                        continue;
                    };
                    let name = if_part.trim();
                    if name.is_empty()
                        || name == "lo"
                        || name.starts_with("veth")
                        || name.starts_with("docker")
                        || name.starts_with("br-")
                    {
                        continue;
                    }
                    let cols: Vec<u64> = stats_part
                        .split_whitespace()
                        .filter_map(|v| v.parse::<u64>().ok())
                        .collect();
                    if cols.len() >= 9 {
                        let key = hash_ifname(name);
                        curr_net.insert(key, (cols[0], cols[8]));
                        if_names.push((key, name.to_string()));
                    }
                }
            }

            let now = Instant::now();
            let prev_net = std::mem::replace(&mut state.last_net, curr_net.clone());
            let elapsed = state
                .last_net_at
                .replace(now)
                .map(|t| now.saturating_duration_since(t));

            let net_interfaces: Vec<NetInterface> = if_names
                .into_iter()
                .map(|(key, name)| {
                    let (rx, tx) = match (elapsed, prev_net.get(&key), curr_net.get(&key)) {
                        (Some(dt), Some(&(prx, ptx)), Some(&(crx, ctx))) => (
                            compute_rate_bps(prx, crx, dt),
                            compute_rate_bps(ptx, ctx, dt),
                        ),
                        _ => (0, 0),
                    };
                    NetInterface {
                        name,
                        ip: None,
                        rx_bytes_per_sec: rx,
                        tx_bytes_per_sec: tx,
                    }
                })
                .collect();

            let net_rx_bps: u64 = net_interfaces
                .iter()
                .map(|n| n.rx_bytes_per_sec)
                .fold(0u64, u64::saturating_add);
            let net_tx_bps: u64 = net_interfaces
                .iter()
                .map(|n| n.tx_bytes_per_sec)
                .fold(0u64, u64::saturating_add);

            Ok(ServerMetrics {
                os_family: "linux".to_string(),
                os_name,
                kernel_version,
                hostname,
                uptime_secs,
                cpu_cores,
                cpu_usage_pct,
                cpu_user_pct,
                cpu_sys_pct,
                load_avg,
                mem_used_bytes,
                mem_total_bytes,
                swap_used_bytes,
                swap_total_bytes,
                gpu_name: None,
                gpu_usage_pct: None,
                gpu_mem_used_mb: None,
                gpu_mem_total_mb: None,
                gpu_temp_c: None,
                temperatures: Vec::new(),
                process_count: None,
                tcp_established: None,
                default_gateway: sample_linux_gateway(),
                net_rx_bps,
                net_tx_bps,
                net_interfaces,
                disks: sample_linux_disks(),
                timestamp: Utc::now().timestamp(),
            })
        }
    }
}

// ============================================================================
// macOS 等其余 Unix 平台兼容实现
// ============================================================================

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
mod unix_fallback {
    use super::*;
    use crate::error::AppError;
    use crate::protocols::sftp;

    impl LocalMetricsCollector {
        pub(super) fn collect_unix_fallback(&self) -> AppResult<ServerMetrics> {
            let script = r#"
OS=$(sw_vers -productName 2>/dev/null && sw_vers -productVersion 2>/dev/null)
OS=$(echo "$OS" | tr '\n' ' ' | xargs)
[ -z "$OS" ] && OS=$(uname -s 2>/dev/null || echo "macOS")
HOST=$(hostname 2>/dev/null || true)
CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 0)
MEM_T=$(sysctl -n hw.memsize 2>/dev/null || echo 0)
echo "OS_FAMILY=macos"
echo "OS=$OS"
echo "HOST=$HOST"
echo "CORES=$CORES"
echo "MEM=0:$MEM_T"
echo "DISKS_BEGIN"
df -kP 2>/dev/null | tail -n +2
echo "DISKS_END"
"#;
            let output = std::process::Command::new("sh")
                .args(["-c", script])
                .output()
                .map_err(|e| AppError::Protocol(format!("采集本机系统监控指标失败: {}", e)))?;
            let stdout = String::from_utf8_lossy(&output.stdout);
            sftp::parse_server_metrics(&stdout)
                .ok_or_else(|| AppError::Protocol("无法解析本机硬件与磁盘监控数据".into()))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_compute_cpu_percentages_and_rate() {
        let prev = CpuTimesSample {
            idle: 1000,
            user: 200,
            kernel_active: 100,
        };
        let curr = CpuTimesSample {
            idle: 1600,         // +600 idle
            user: 500,          // +300 user
            kernel_active: 200, // +100 sys -> total +1000
        };
        let (total, user, sys) = compute_cpu_percentages(prev, curr).unwrap();
        assert!((total - 40.0).abs() < 0.01);
        assert!((user - 30.0).abs() < 0.01);
        assert!((sys - 10.0).abs() < 0.01);

        assert_eq!(compute_cpu_percentages(curr, curr), None);
        assert_eq!(compute_rate_bps(1000, 3000, Duration::from_secs(2)), 1000);
        assert_eq!(compute_rate_bps(5000, 1000, Duration::from_secs(1)), 0);
    }

    #[test]
    fn test_format_windows_os_name_upgrades_win11_build() {
        assert_eq!(
            format_windows_os_name("Windows 10 Pro", Some("24H2"), 26100),
            "Windows 11 Pro 24H2"
        );
        assert_eq!(
            format_windows_os_name("Windows 10 Enterprise", Some("22H2"), 19045),
            "Windows 10 Enterprise 22H2"
        );
        assert_eq!(format_windows_os_name("", None, 22631), "Windows 11");
    }

    #[test]
    fn test_native_local_metrics_collect_works_without_subprocesses() {
        let collector = LocalMetricsCollector::new();
        let m1 = collector.collect().expect("首次本机原生指标采集应成功");
        assert!(m1.cpu_cores > 0);
        assert!(m1.mem_total_bytes > 0);
        assert!(m1.mem_used_bytes <= m1.mem_total_bytes);
        assert!(!m1.os_name.is_empty());
        assert!(!m1.disks.is_empty());
        assert!(m1.disks.iter().all(|d| d.use_percent <= 100));

        #[cfg(target_os = "windows")]
        {
            assert_eq!(m1.os_family, "windows");
            assert!(m1.uptime_secs.is_some());
            assert!(m1.process_count.is_some_and(|c| c > 0));
            assert!(m1
                .disks
                .iter()
                .any(|d| d.mount_path.starts_with('/') && d.mount_path.ends_with(":/")));
        }

        // 第二次在 500ms TTL 缓存内并发采集应无竞态且返回一致快照
        let collector_arc = std::sync::Arc::new(collector);
        let handles: Vec<_> = (0..4)
            .map(|_| {
                let c = collector_arc.clone();
                std::thread::spawn(move || c.collect().expect("并发采集应成功"))
            })
            .collect();
        for h in handles {
            let m2 = h.join().expect("采集线程不应 panic");
            assert_eq!(m2.timestamp, m1.timestamp);
            if let Some(pct) = m2.cpu_usage_pct {
                assert!((0.0..=100.0).contains(&pct));
            }
        }
    }
}
