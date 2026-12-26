# 隐私政策 / Privacy Policy

**应用名称**：小瑞 TermiLink SSH & SFTP（英文 / 日文：`xiaorui TermiLink - SSH & SFTP`）  
**开发者**：xiaorui  
**生效日期**：2026 年 12 月 26 日

---

## 简体中文

### 1. 我们不收集您的个人数据
**小瑞 TermiLink SSH & SFTP** 是一款纯本地运行的桌面运维与文件传输工具。我们遵循「零遥测、零云端上传、零广告追踪」原则：
- **不收集**您的姓名、邮箱、设备标识符、使用行为统计或崩溃遥测数据；
- **不向开发者服务器发送**您的主机地址、登录账号、密码、SSH 私钥、文件内容或终端命令历史。

### 2. 本地数据存储与加密保护
您在本软件中创建的数据仅保存在您本机设备上：
- **站点配置与偏好设置**（不含密码明文）：保存于操作系统标准应用数据目录（`%APPDATA%\com.xiaorui.ftp`）；
- **密码、私钥口令与访问密钥**：严格托管于 Windows 原生凭据管理器（OS Keyring），绝不以明文形式写入配置文件或日志；
- **SSH 主机公钥指纹（TOFU）与本地审计日志**：仅保存在本机应用数据目录，审计日志自动对敏感信息脱敏，您可随时导出或清除；
- **试用与订阅状态**：仅在本地保存防篡改的 7 天试用计时与 Microsoft Store 授权状态。

### 3. 网络通信说明
本软件仅在以下两种场景发起网络请求：
1. **您主动连接的远程服务器**：根据您填写的主机地址，直连您的 SFTP / SSH / FTPS / FTP / S3 / WebDAV 服务器；
2. **Microsoft Store 官方订阅服务**：当您主动选择升级 Pro 订阅或恢复购买时，通过微软官方商店接口处理计费与权益校验，开发者无法接触您的支付卡或账户信息。

### 4. 数据删除与您的权利
您可以随时在软件内删除站点、清除审计日志与已知主机记录，或在卸载软件后手动删除 `%APPDATA%\com.xiaorui.ftp` 目录与 Windows 凭据管理器中 `com.xiaorui.ftp` 下的条目，即可彻底移除全部本地数据。

### 5. 联系我们
如对本隐私政策有任何疑问，请通过 GitHub Issues 联系开发者：  
https://github.com/vicky-clair/xiaorui_FTP/issues

---

## 繁體中文

### 1. 我們不收集您的個人資料
**小瑞 TermiLink SSH & SFTP** 是一款純本機執行的桌面 SSH 終端與 SFTP 檔案傳輸工具。我們堅持「零遙測、零雲端上傳、零廣告追蹤」：
- **不收集**您的個人識別資訊、裝置識別碼、使用行為統計或遙測資料；
- **絕不上傳**您的伺服器位址、帳號、密碼、SSH 私鑰、傳輸檔案或終端指令記錄。

### 2. 本機資料與憑證安全
- 站點設定與介面偏好僅儲存於本機應用程式資料目錄（`%APPDATA%\com.xiaorui.ftp`）；
- 密碼、金鑰密碼片語與存取金鑰統一交由 Windows 系統原生憑證管理員安全儲存，絕不以明文寫入檔案；
- 本軟體僅連線至您主動指定的遠端伺服器，以及在您訂閱 Pro 時與 Microsoft Store 官方計費服務通訊。

### 3. 聯絡方式
如有任何隱私相關問題，請透過以下管道聯繫我們：  
https://github.com/vicky-clair/xiaorui_FTP/issues

---

## English

### 1. No Personal Data Collection
**xiaorui TermiLink - SSH & SFTP** is a local-first desktop SSH terminal and SFTP file transfer client. We strictly follow a zero-telemetry policy:
- We **do not** collect analytics, tracking identifiers, crash telemetry, or advertising data.
- We **never** transmit your server addresses, usernames, passwords, SSH private keys, transferred files, or shell history to any developer server.

### 2. Local Storage & Credential Security
- Site metadata, theme/language preferences, SSH known-host fingerprints, and sanitized local audit logs are stored exclusively on your device under `%APPDATA%\com.xiaorui.ftp`.
- Passwords, passphrases, and access keys are stored exclusively in the native OS Credential Manager (Windows Credential Manager) and are never written in plaintext to configuration files.

### 3. Network Connections
Network traffic is initiated solely to:
1. Remote servers you explicitly configure and connect to (SFTP, SSH, FTPS, FTP, S3, WebDAV).
2. Official Microsoft Store services when you voluntarily purchase or restore a Pro subscription. Payment details are handled entirely by Microsoft.

### 4. Data Deletion & Contact
You can delete any saved site, known host, or log inside the app at any time, or remove `%APPDATA%\com.xiaorui.ftp` and Windows Credential Manager entries under `com.xiaorui.ftp` for complete removal.  
Contact: https://github.com/vicky-clair/xiaorui_FTP/issues

---

## 日本語

### 1. 個人情報の非収集
**xiaorui TermiLink - SSH & SFTP** はローカル完結型のデスクトップ SSH ターミナル＆SFTP クライアントです。ゼロテレメトリ方針を徹底しています：
- 利用状況の分析データ、広告トラッキング、端末識別子などの個人情報は一切収集しません。
- 接続先ホスト、アカウント、パスワード、SSH 秘密鍵、転送ファイル、コマンド履歴を開発者サーバーへ送信することは一切ありません。

### 2. ローカル保存と資格情報の保護
- サイト設定、表示言語、テーマ、SSH ホスト鍵フィンガープリント、監査ログはお客様の PC 内（`%APPDATA%\com.xiaorui.ftp`）にのみ保存されます。
- パスワードや秘密鍵のパスフレーズは Windows 資格情報マネージャーで安全に保管され、設定ファイルへ平文保存されることはありません。

### 3. ネットワーク通信について
本アプリが通信を行うのは以下の場合のみです：
1. お客様が明示的に指定したリモートサーバー（SFTP / SSH / FTPS / FTP / S3 / WebDAV）への直接接続。
2. Pro プランのご購入・復元時における Microsoft Store 公式課金サービスとの通信（決済情報はすべて Microsoft が安全に管理します）。

### 4. お問い合わせ
プライバシーポリシーに関するお問い合わせは以下よりご連絡ください：  
https://github.com/vicky-clair/xiaorui_FTP/issues
