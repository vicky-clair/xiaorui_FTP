<#
.SYNOPSIS
    将小瑞 TermiLink SSH & SFTP Release 构建产物打包为 Microsoft Store 标准 .msix 上传包。
.DESCRIPTION
    需先运行 `npm run tauri build -- --target x86_64-pc-windows-msvc --no-bundle`（或完整构建）。
    提交 Microsoft Partner Center 前，请将 -IdentityName 与 -Publisher 替换为 Partner Center「产品标识」页面分配的真实值。
#>
param(
    [string]$IdentityName = "xiaorui.TermiLinkSSHSFTP",
    [string]$Publisher = "CN=xiaorui",
    [string]$PublisherDisplayName = "xiaorui",
    [string]$DisplayName = "小瑞 TermiLink SSH & SFTP",
    [string]$Version = "1.0.0.0"
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path $repoRoot "src-tauri\target\x86_64-pc-windows-msvc\release"
$exePath = Join-Path $releaseDir "xiaorui_FTP.exe"
$iconsDir = Join-Path $repoRoot "src-tauri\icons"

if (!(Test-Path $exePath)) {
    throw "未找到 Release 可执行文件：$exePath，请先执行 tauri build。"
}

$makeAppx = Get-ChildItem -Path "C:\Program Files (x86)\Windows Kits\10\bin" -Filter "makeappx.exe" -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -like "*\x64\makeappx.exe" } |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName

if (!$makeAppx) {
    throw "未找到 Windows SDK makeappx.exe，请安装 Windows 10/11 SDK。"
}

$stagingDir = Join-Path $releaseDir "bundle\msix_staging"
$assetsDir = Join-Path $stagingDir "Assets"
$outDir = Join-Path $releaseDir "bundle\msix"
$outMsix = Join-Path $outDir "xiaorui_TermiLink_${Version}_x64.msix"

if (Test-Path $stagingDir) { Remove-Item -Recurse -Force $stagingDir }
New-Item -ItemType Directory -Force -Path $assetsDir, $outDir | Out-Null

# 复制主程序与全部 Store 图标资产
Copy-Item -Force $exePath (Join-Path $stagingDir "xiaorui_FTP.exe")
foreach ($logo in @("StoreLogo.png", "Square44x44Logo.png", "Square71x71Logo.png", "Square150x150Logo.png", "Square310x310Logo.png")) {
    $src = Join-Path $iconsDir $logo
    if (Test-Path $src) {
        Copy-Item -Force $src (Join-Path $assetsDir $logo)
    }
}

$escapedDisplayName = [System.Security.SecurityElement]::Escape($DisplayName)
$escapedPublisher = [System.Security.SecurityElement]::Escape($Publisher)
$escapedPubDisplay = [System.Security.SecurityElement]::Escape($PublisherDisplayName)

$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package
  xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">

  <Identity
    Name="$IdentityName"
    Publisher="$escapedPublisher"
    Version="$Version"
    ProcessorArchitecture="x64" />

  <Properties>
    <DisplayName>$escapedDisplayName</DisplayName>
    <PublisherDisplayName>$escapedPubDisplay</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>

  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>

  <Resources>
    <Resource Language="zh-CN" />
    <Resource Language="zh-TW" />
    <Resource Language="en-US" />
    <Resource Language="ja-JP" />
  </Resources>

  <Applications>
    <Application
      Id="TermiLink"
      Executable="xiaorui_FTP.exe"
      EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements
        DisplayName="$escapedDisplayName"
        Description="$escapedDisplayName"
        BackgroundColor="#0f172a"
        Square150x150Logo="Assets\Square150x150Logo.png"
        Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile
          Square71x71Logo="Assets\Square71x71Logo.png" />
      </uap:VisualElements>
    </Application>
  </Applications>

  <Capabilities>
    <Capability Name="internetClient" />
    <Capability Name="privateNetworkClientServer" />
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"@

[System.IO.File]::WriteAllText((Join-Path $stagingDir "AppxManifest.xml"), $manifest, (New-Object System.Text.UTF8Encoding $false))

Write-Host "Packing MSIX using $makeAppx ..."
& $makeAppx pack /o /d $stagingDir /p $outMsix
if ($LASTEXITCODE -ne 0) {
    throw "makeappx 打包失败，退出码：$LASTEXITCODE"
}

$sizeMb = [math]::Round((Get-Item $outMsix).Length / 1MB, 2)
Write-Host "MSIX created successfully: $outMsix ($sizeMb MiB)"
