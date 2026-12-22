param(
  [Parameter(Mandatory = $true)]
  [string]$Root,
  [string]$EdgePath = '',
  [int]$Width = 0,
  [int]$Height = 0,
  [string]$ServerBaseUrl = 'http://127.0.0.1:8787',
  [int]$ServerPid = 0,
  [int]$TimeoutSeconds = 1200
)

$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'program-window.psm1') -Force

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class QuizWindowNative {
  [StructLayout(LayoutKind.Sequential)]
  public struct Rect { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool GetWindowRect(IntPtr hWnd, out Rect rect);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern bool ShowWindow(IntPtr hWnd, int command);
  [DllImport("user32.dll", SetLastError = true)]
  public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr dpiContext);
}
'@

function Resolve-ProgramSize {
  param([int]$ArgumentValue, [string]$EnvironmentName, [int]$DefaultValue)
  $value = $ArgumentValue
  if ($value -le 0) {
    $rawValue = [Environment]::GetEnvironmentVariable($EnvironmentName)
    if ([string]::IsNullOrWhiteSpace($rawValue)) {
      $value = $DefaultValue
    } else {
      $parsedValue = 0
      if (-not [int]::TryParse($rawValue, [ref]$parsedValue)) {
        throw "$EnvironmentName phai la so nguyen duong; nhan duoc '$rawValue'."
      }
      $value = $parsedValue
    }
  }
  if ($value -lt 320 -or $value -gt 7680) {
    throw "$EnvironmentName phai nam trong khoang 320..7680; nhan duoc $value."
  }
  return $value
}

function Get-EdgeProcessForProfile {
  param([string]$ProfilePath)
  foreach ($candidate in (Get-CimInstance Win32_Process -ErrorAction Stop)) {
    if ([string]$candidate.CommandLine -match '(?i)(?:^|\s)--type(?:=|\s)') { continue }
    if (-not (Test-UserDataDirCommandLine -CommandLine ([string]$candidate.CommandLine) -ExpectedPath $ProfilePath)) { continue }
    $process = Get-Process -Id ([int]$candidate.ProcessId) -ErrorAction SilentlyContinue
    if ($process) { return $process }
  }
  return $null
}

function Wait-EdgeProcessForProfile {
  param([string]$ProfilePath, [int]$WaitSeconds = 5)
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  while ((Get-Date) -lt $deadline) {
    $process = Get-EdgeProcessForProfile -ProfilePath $ProfilePath
    if ($process) { return $process }
    Start-Sleep -Milliseconds 100
  }
  return $null
}

function Wait-ProgramMetrics {
  param([string]$BaseUrl, [int]$WaitSeconds = 25)
  $origin = ([Uri]$BaseUrl).GetLeftPart([UriPartial]::Authority)
  $metricsUrl = "$BaseUrl/api/program-window/metrics"
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-RestMethod -Uri $metricsUrl -Headers @{ Origin = $origin } -TimeoutSec 2
      $metrics = @($response.windows) | Select-Object -First 1
      if ($metrics -and [int]$metrics.width -gt 0 -and [int]$metrics.height -gt 0 -and
          [double]$metrics.devicePixelRatio -gt 0 -and -not [string]::IsNullOrWhiteSpace([string]$metrics.windowCode)) {
        return $metrics
      }
    } catch {
      # Overlay program có thể đang khởi động hoặc chưa kịp gửi viewport đầu tiên.
    }
    Start-Sleep -Milliseconds 250
  }
  return $null
}

function Get-ProgramMetrics {
  param([string]$BaseUrl)
  return Wait-ProgramMetrics -BaseUrl $BaseUrl -WaitSeconds 1
}

function Resize-ProgramWindow {
  param(
    [string]$ProfilePath,
    [int]$TargetWidth,
    [int]$TargetHeight,
    [int]$CurrentWidth,
    [int]$CurrentHeight,
    [double]$DevicePixelRatio
  )
  $process = Get-EdgeProcessForProfile -ProfilePath $ProfilePath
  if (-not $process) { throw "Khong tim thay Edge dung user-data-dir '$ProfilePath'." }
  if ($process.MainWindowHandle -eq [IntPtr]::Zero) { throw 'Edge dung profile program chua co cua so de resize.' }
  $previousDpiContext = [QuizWindowNative]::SetThreadDpiAwarenessContext([IntPtr](-4))
  if ($previousDpiContext -eq [IntPtr]::Zero) {
    throw 'Windows khong ho tro per-monitor DPI awareness context cho thread launcher.'
  }
  try {
    $handle = $process.MainWindowHandle
    $null = [QuizWindowNative]::ShowWindow($handle, 9)
    $rect = New-Object QuizWindowNative+Rect
    if (-not [QuizWindowNative]::GetWindowRect($handle, [ref]$rect)) {
      throw "GetWindowRect that bai (Win32 $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))."
    }
    $outerWidth = $rect.Right - $rect.Left
    $outerHeight = $rect.Bottom - $rect.Top
    $target = Get-ProgramWindowResizeTarget -TargetWidth $TargetWidth -TargetHeight $TargetHeight -OuterWidth $outerWidth -OuterHeight $outerHeight -CurrentWidth $CurrentWidth -CurrentHeight $CurrentHeight -DevicePixelRatio $DevicePixelRatio
    if (-not [QuizWindowNative]::SetWindowPos($handle, [IntPtr]::Zero, $rect.Left, $rect.Top, $target.Width, $target.Height, 0x0414)) {
      throw "SetWindowPos that bai (Win32 $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))."
    }
  } finally {
    $null = [QuizWindowNative]::SetThreadDpiAwarenessContext($previousDpiContext)
  }
}

try {
  $Width = Resolve-ProgramSize -ArgumentValue $Width -EnvironmentName 'QUIZ_PROGRAM_WIDTH' -DefaultValue 1080
  $Height = Resolve-ProgramSize -ArgumentValue $Height -EnvironmentName 'QUIZ_PROGRAM_HEIGHT' -DefaultValue 1920
} catch {
  Write-Host "[quiz] LOI kich thuoc program: $($_.Exception.Message)"
  exit 1
}

$ServerBaseUrl = $ServerBaseUrl.TrimEnd('/')
$healthUrl = "$ServerBaseUrl/health"
$programUrl = "$ServerBaseUrl/overlay/?role=program"
$dashboardUrl = "$ServerBaseUrl/dashboard/"
$TimeoutSeconds = [Math]::Max(1, $TimeoutSeconds)
$waitTimer = [Diagnostics.Stopwatch]::StartNew()
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$nextWaitMessageSeconds = 30
$serverReady = $false
while ((Get-Date) -lt $deadline) {
  try {
    $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -eq 200) { $serverReady = $true; break }
  } catch {
    # The server may still be loading or starting its local assets.
  }
  if ($ServerPid -gt 0 -and -not (Get-Process -Id $ServerPid -ErrorAction SilentlyContinue)) {
    Write-Host '[quiz] LOI: tiến trình máy chủ đã dừng trước khi /health sẵn sàng.'
    exit 1
  }
  if ($waitTimer.Elapsed.TotalSeconds -ge $nextWaitMessageSeconds) {
    Write-Host '[quiz] đang chờ máy chủ…'
    $nextWaitMessageSeconds += 30
  }
  Start-Sleep -Seconds 1
}
if (-not $serverReady) {
  Write-Host "[quiz] LOI: server khong san sang tai $healthUrl sau $TimeoutSeconds giay."
  exit 1
}
$waitTimer.Stop()
Write-Host ("[quiz] /health 200 sau {0:N1} giây." -f $waitTimer.Elapsed.TotalSeconds)
$windowTimer = [Diagnostics.Stopwatch]::StartNew()

$tokenPath = Join-Path $Root 'data\admin-token.txt'
if (Test-Path -LiteralPath $tokenPath) {
  try {
    Get-Content -LiteralPath $tokenPath -Raw | Set-Clipboard
    Write-Host '[quiz] Ma quan tri da duoc chep vao clipboard.'
  } catch {
    Write-Host '[quiz] CANH BAO: khong the chep ma quan tri vao clipboard.'
  }
}

if ([string]::IsNullOrWhiteSpace($EdgePath) -or -not (Test-Path -LiteralPath $EdgePath)) {
  $edgeCandidates = @(
    (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'Microsoft\Edge\Application\msedge.exe')
  )
  $EdgePath = $edgeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if ([string]::IsNullOrWhiteSpace($EdgePath)) {
  Write-Host '[quiz] LOI: khong tim thay Microsoft Edge; hay mo thu cong URL program va Dashboard.'
  Write-Host "[quiz] Program: $programUrl"
  Write-Host "[quiz] Dashboard: $dashboardUrl"
  exit 1
}

$programProfile = Join-Path $Root 'data\edge-program-profile'
$dashboardProfile = Join-Path $Root 'data\edge-dashboard-profile'
New-Item -ItemType Directory -Force -Path $programProfile | Out-Null
New-Item -ItemType Directory -Force -Path $dashboardProfile | Out-Null
$programArguments = @(
  "--app=$programUrl",
  '--autoplay-policy=no-user-gesture-required',
  '--no-first-run',
  "--window-size=$Width,$Height",
  ('--user-data-dir="{0}"' -f $programProfile)
)
$dashboardArguments = @(
  "--app=$dashboardUrl",
  '--no-first-run',
  ('--user-data-dir="{0}"' -f $dashboardProfile)
)

try {
  if (-not (Get-EdgeProcessForProfile -ProfilePath $programProfile)) {
    Start-Process -FilePath $EdgePath -ArgumentList $programArguments | Out-Null
    if (-not (Wait-EdgeProcessForProfile -ProfilePath $programProfile)) {
      throw 'Khong xac minh duoc tien trinh cua so program theo user-data-dir trong 5 giay.'
    }
  }
  if (-not (Get-EdgeProcessForProfile -ProfilePath $dashboardProfile)) {
    Start-Process -FilePath $EdgePath -ArgumentList $dashboardArguments | Out-Null
    if (-not (Wait-EdgeProcessForProfile -ProfilePath $dashboardProfile)) {
      throw 'Khong xac minh duoc tien trinh cua so Dashboard theo user-data-dir trong 5 giay.'
    }
  }

  $metrics = Wait-ProgramMetrics -BaseUrl $ServerBaseUrl -WaitSeconds 25
  if (-not $metrics) {
    $windowTimer.Stop()
    Write-Host '[quiz] CANH BAO: trang program khong bao kich thuoc sau 25 giay; khong mo them cua so va khong the xac minh khung game.'
    Write-Host ("[quiz] Kich thuoc yeu cau: {0}x{1} CSS px." -f $Width, $Height)
    exit 1
  }
  for ($attempt = 0; $attempt -lt 10; $attempt += 1) {
    if ([int]$metrics.width -eq $Width -and [int]$metrics.height -eq $Height) { break }
    Resize-ProgramWindow -ProfilePath $programProfile -TargetWidth $Width -TargetHeight $Height -CurrentWidth ([int]$metrics.width) -CurrentHeight ([int]$metrics.height) -DevicePixelRatio ([double]$metrics.devicePixelRatio)
    Start-Sleep -Milliseconds 300
    $metrics = Get-ProgramMetrics -BaseUrl $ServerBaseUrl
    if (-not $metrics) { break }
  }

  $windowTimer.Stop()
  Write-Host ("[quiz] mở/xác minh cửa sổ sau {0:N1} giây." -f $windowTimer.Elapsed.TotalSeconds)
  if ($metrics -and [int]$metrics.width -eq $Width -and [int]$metrics.height -eq $Height) {
    $times = [char]0x00D7
    $check = [char]0x2713
    Write-Host ("[quiz] Khung game: {0}{1}{2} {3}" -f $Width, $times, $Height, $check)
    Write-Host ("[quiz] Xac minh window.innerWidth={0}, window.innerHeight={1}, devicePixelRatio={2}, windowCode={3}." -f $metrics.width, $metrics.height, $metrics.devicePixelRatio, $metrics.windowCode)
  } else {
    $actualWidth = if ($metrics) { [int]$metrics.width } else { 0 }
    $actualHeight = if ($metrics) { [int]$metrics.height } else { 0 }
    $times = [char]0x00D7
    Write-Host ("[quiz] CANH BAO: khung game thuc te {0}{1}{2}; yeu cau {3}{1}{4}." -f $actualWidth, $times, $actualHeight, $Width, $Height)
    Write-Host '[quiz] Edge/Windows co the da gioi han kich thuoc cua so; khong coi khung nay la kich thuoc da xac minh.'
    exit 1
  }
} catch {
  Write-Host "[quiz] CANH BAO: khong the dat/xac minh viewport: $($_.Exception.Message)"
  Write-Host ("[quiz] Kich thuoc yeu cau: {0}x{1} CSS px; hay kiem tra cua so program trong LIVE Studio." -f $Width, $Height)
  exit 1
}
