//! 7 天免费试用与 Microsoft Store 订阅授权状态管理模块
//!
//! - 首次启动自动开启 7 天全功能免费试用，记录持久化至 `app_data_dir/license.json`；
//! - 使用 HMAC-SHA256 校验完整性，防止手动篡改试用起始时间；
//! - 预留 Microsoft Partner Center Add-on Subscription（月度 ¥18 / 年度 ¥118）StoreId 配置点，
//!   上架 MSIX 后填入对应 StoreId 即可无缝对接 Microsoft Store 原生订阅校验。

use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use tokio::sync::RwLock;

use crate::error::{AppError, AppResult};

type HmacSha256 = Hmac<Sha256>;

/// 免费试用时长：7 天（秒）
pub const TRIAL_DURATION_SECS: u64 = 7 * 24 * 60 * 60;
/// 月度订阅定价（人民币元）
pub const MONTHLY_PRICE_CNY: u32 = 18;
/// 年度订阅定价（人民币元）
pub const YEARLY_PRICE_CNY: u32 = 118;

/// Microsoft Partner Center 订阅 Add-on StoreId 预留位（在 Partner Center 创建后填入）
pub const STORE_ADDON_MONTHLY_ID: &str = "";
pub const STORE_ADDON_YEARLY_ID: &str = "";

const LICENSE_HMAC_KEY: &[u8] = b"com.xiaorui.ftp.termilink.license.v1.integrity";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LicensePlan {
    Trial,
    Monthly,
    Yearly,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct PersistedLicense {
    version: u32,
    trial_started_at: u64,
    plan: LicensePlan,
    subscription_expires_at: Option<u64>,
    mac_hex: String,
}

/// 返回给前端的实时试用与订阅授权状态
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LicenseStatus {
    pub plan: LicensePlan,
    /// 当前是否处于有效授权状态（试用期内或有效订阅期内）
    pub active: bool,
    /// 试用是否已到期（且无有效订阅）
    pub trial_expired: bool,
    /// 本地记录是否检测到异常篡改
    pub tampered: bool,
    pub trial_started_at: u64,
    pub trial_ends_at: u64,
    pub trial_days_remaining: u32,
    pub subscription_expires_at: Option<u64>,
    pub monthly_price_cny: u32,
    pub yearly_price_cny: u32,
    pub store_configured: bool,
    pub monthly_store_id: String,
    pub yearly_store_id: String,
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn compute_mac(
    version: u32,
    trial_started_at: u64,
    plan: LicensePlan,
    subscription_expires_at: Option<u64>,
) -> String {
    let plan_tag = match plan {
        LicensePlan::Trial => "trial",
        LicensePlan::Monthly => "monthly",
        LicensePlan::Yearly => "yearly",
    };
    let exp_tag = subscription_expires_at
        .map(|v| v.to_string())
        .unwrap_or_else(|| "none".to_string());
    let payload = format!("{}:{}:{}:{}", version, trial_started_at, plan_tag, exp_tag);

    let mut mac = match HmacSha256::new_from_slice(LICENSE_HMAC_KEY) {
        Ok(m) => m,
        Err(_) => return String::new(),
    };
    mac.update(payload.as_bytes());
    hex::encode(mac.finalize().into_bytes())
}

fn verify_mac(record: &PersistedLicense) -> bool {
    let expected = compute_mac(
        record.version,
        record.trial_started_at,
        record.plan,
        record.subscription_expires_at,
    );
    !expected.is_empty() && expected == record.mac_hex
}

pub struct LicenseManager {
    file_path: PathBuf,
    record: RwLock<(PersistedLicense, bool)>,
}

impl LicenseManager {
    pub fn load_or_init(app_data_dir: &Path) -> AppResult<Self> {
        fs::create_dir_all(app_data_dir)?;
        let file_path = app_data_dir.join("license.json");
        let now = now_unix_secs();

        if file_path.exists() {
            let raw = fs::read_to_string(&file_path)?;
            if let Ok(parsed) = serde_json::from_str::<PersistedLicense>(&raw) {
                if verify_mac(&parsed) {
                    return Ok(Self {
                        file_path,
                        record: RwLock::new((parsed, false)),
                    });
                }
            }
            // 检测到手工篡改或文件损坏：fail-closed 标记为已篡改并过期
            let tampered_record = PersistedLicense {
                version: 1,
                trial_started_at: now.saturating_sub(TRIAL_DURATION_SECS + 1),
                plan: LicensePlan::Trial,
                subscription_expires_at: None,
                mac_hex: String::new(),
            };
            return Ok(Self {
                file_path,
                record: RwLock::new((tampered_record, true)),
            });
        }

        let initial = PersistedLicense {
            version: 1,
            trial_started_at: now,
            plan: LicensePlan::Trial,
            subscription_expires_at: None,
            mac_hex: compute_mac(1, now, LicensePlan::Trial, None),
        };
        let content = serde_json::to_string_pretty(&initial)
            .map_err(|e| AppError::Protocol(format!("序列化授权状态失败: {}", e)))?;
        fs::write(&file_path, content)?;

        Ok(Self {
            file_path,
            record: RwLock::new((initial, false)),
        })
    }

    pub async fn status(&self) -> LicenseStatus {
        self.status_at(now_unix_secs()).await
    }

    pub async fn status_at(&self, now: u64) -> LicenseStatus {
        let (rec, tampered) = self.record.read().await.clone();
        let trial_ends_at = rec.trial_started_at.saturating_add(TRIAL_DURATION_SECS);
        let monthly_id = option_env!("TERMILINK_STORE_MONTHLY_ID")
            .unwrap_or(STORE_ADDON_MONTHLY_ID)
            .to_string();
        let yearly_id = option_env!("TERMILINK_STORE_YEARLY_ID")
            .unwrap_or(STORE_ADDON_YEARLY_ID)
            .to_string();
        let store_configured = !monthly_id.is_empty() && !yearly_id.is_empty();

        if tampered {
            return LicenseStatus {
                plan: LicensePlan::Trial,
                active: false,
                trial_expired: true,
                tampered: true,
                trial_started_at: rec.trial_started_at,
                trial_ends_at,
                trial_days_remaining: 0,
                subscription_expires_at: None,
                monthly_price_cny: MONTHLY_PRICE_CNY,
                yearly_price_cny: YEARLY_PRICE_CNY,
                store_configured,
                monthly_store_id: monthly_id,
                yearly_store_id: yearly_id,
            };
        }

        let sub_active = matches!(rec.plan, LicensePlan::Monthly | LicensePlan::Yearly)
            && rec.subscription_expires_at.is_none_or(|exp| now < exp);

        let trial_remaining_secs = trial_ends_at.saturating_sub(now);
        let trial_active = !sub_active && trial_remaining_secs > 0;
        let trial_days_remaining = if trial_remaining_secs == 0 {
            0
        } else {
            trial_remaining_secs.div_ceil(86_400).min(7) as u32
        };

        LicenseStatus {
            plan: if sub_active {
                rec.plan
            } else {
                LicensePlan::Trial
            },
            active: sub_active || trial_active,
            trial_expired: !sub_active && !trial_active,
            tampered: false,
            trial_started_at: rec.trial_started_at,
            trial_ends_at,
            trial_days_remaining,
            subscription_expires_at: if sub_active {
                rec.subscription_expires_at
            } else {
                None
            },
            monthly_price_cny: MONTHLY_PRICE_CNY,
            yearly_price_cny: YEARLY_PRICE_CNY,
            store_configured,
            monthly_store_id: monthly_id,
            yearly_store_id: yearly_id,
        }
    }

    /// 预留：持久化 Microsoft Store 返回的有效订阅权益
    #[allow(dead_code)]
    pub async fn apply_store_entitlement(
        &self,
        plan: LicensePlan,
        expires_at: Option<u64>,
    ) -> AppResult<LicenseStatus> {
        let mut guard = self.record.write().await;
        guard.0.plan = plan;
        guard.0.subscription_expires_at = expires_at;
        guard.0.mac_hex = compute_mac(
            guard.0.version,
            guard.0.trial_started_at,
            guard.0.plan,
            guard.0.subscription_expires_at,
        );
        guard.1 = false;
        let content = serde_json::to_string_pretty(&guard.0)
            .map_err(|e| AppError::Protocol(format!("序列化授权状态失败: {}", e)))?;
        fs::write(&self.file_path, content)?;
        drop(guard);
        Ok(self.status().await)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    #[tokio::test]
    async fn test_trial_lifecycle_active_expired_and_tamper_detection() {
        let dir = std::env::temp_dir().join(format!("termilink_lic_test_{}", Uuid::new_v4()));
        let mgr = LicenseManager::load_or_init(&dir).expect("init license manager");

        let st_now = mgr.status().await;
        assert!(st_now.active);
        assert!(!st_now.trial_expired);
        assert!(!st_now.tampered);
        assert_eq!(st_now.trial_days_remaining, 7);
        assert_eq!(st_now.monthly_price_cny, 18);
        assert_eq!(st_now.yearly_price_cny, 118);

        // 第 8 天时试用自动过期
        let after_8_days = st_now.trial_started_at + TRIAL_DURATION_SECS + 60;
        let st_expired = mgr.status_at(after_8_days).await;
        assert!(!st_expired.active);
        assert!(st_expired.trial_expired);
        assert_eq!(st_expired.trial_days_remaining, 0);

        // 模拟应用有效年度订阅
        let sub_exp = after_8_days + 365 * 86_400;
        mgr.apply_store_entitlement(LicensePlan::Yearly, Some(sub_exp))
            .await
            .expect("apply yearly entitlement");
        let st_sub = mgr.status_at(after_8_days).await;
        assert!(st_sub.active);
        assert_eq!(st_sub.plan, LicensePlan::Yearly);

        // 篡改 license.json 后必须 fail-closed
        fs::write(dir.join("license.json"), r#"{"version":1,"trial_started_at":9999999999,"plan":"yearly","subscription_expires_at":null,"mac_hex":"forged"}"#)
            .expect("tamper file");
        let mgr_tampered = LicenseManager::load_or_init(&dir).expect("reload tampered");
        let st_tampered = mgr_tampered.status().await;
        assert!(!st_tampered.active);
        assert!(st_tampered.tampered);

        let _ = fs::remove_dir_all(&dir);
    }
}
