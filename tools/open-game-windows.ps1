param(
  [Parameter(Mandatory = $true)]
  [string]$Root,
  [string]$EdgePath = '',
  [int]$Width = 0,
  [int]$Height = 0,
  [string]$ServerBaseUrl = 'http://127.0.0.1:8787',
  [int]$ServerPid = 0,
  [int]$TimeoutSeconds = 1200,
  [int]$WindowWaitSeconds = 30,
  [System.Collections.IDictionary]$WindowNativeApi = @{}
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
  $candidates = $null
  $querySucceeded = $false
  for ($attempt = 1; $attempt -le 4; $attempt += 1) {
    try {
      $candidates = @(Get-CimInstance Win32_Process -ErrorAction Stop)
      $querySucceeded = $true
      break
    } catch {
      if ($attempt -lt 4) {
        Write-Host ("[quiz] CANH BAO: WMI loi khi tim Edge; thu lai {0}/3." -f $attempt)
        Start-Sleep -Milliseconds 500
      }
    }
  }
  if (-not $querySucceeded) {
    $script:EdgeProcessQueryUnavailable = $true
    Write-Host '[quiz] CANH BAO: WMI van loi sau 3 lan thu lai; tiep tuc mo cua so nhung khong the xac minh process.'
    return $null
  }
  $script:EdgeProcessQueryUnavailable = $false
  foreach ($candidate in $candidates) {
    if ([string]$candidate.CommandLine -match '(?i)(?:^|\s)--type(?:=|\s)') { continue }
    if (-not (Test-UserDataDirCommandLine -CommandLine ([string]$candidate.CommandLine) -ExpectedPath $ProfilePath)) { continue }
    $process = Get-Process -Id ([int]$candidate.ProcessId) -ErrorAction SilentlyContinue
    if ($process -and $process.MainWindowHandle -ne [IntPtr]::Zero) {
      $process | Add-Member -NotePropertyName CommandLine -NotePropertyValue ([string]$candidate.CommandLine) -Force
      return $process
    }
  }
  return $null
}

function Wait-EdgeProcessForProfile {
  param([string]$ProfilePath, [int]$WaitSeconds = 30)
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  do {
    $process = Get-EdgeProcessForProfile -ProfilePath $ProfilePath
    if ($process) { return $process }
    if ($script:EdgeProcessQueryUnavailable) { return $null }
    if ((Get-Date) -ge $deadline) { break }
    Start-Sleep -Milliseconds 500
  } while ($true)
  return $null
}

function Wait-ProgramMetrics {
  param([string]$BaseUrl, [int]$WaitSeconds = 25, [string]$WindowCode = '')
  $origin = ([Uri]$BaseUrl).GetLeftPart([UriPartial]::Authority)
  $metricsUrl = "$BaseUrl/api/program-window/metrics"
  if (-not [string]::IsNullOrWhiteSpace($WindowCode)) {
    $metricsUrl += '?windowCode=' + [Uri]::EscapeDataString($WindowCode)
  }
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-RestMethod -Uri $metricsUrl -Headers @{ Origin = $origin } -TimeoutSec 2
      $metrics = @($response.windows)
      $validMetrics = @($metrics | Where-Object {
        [int]$_.width -gt 0 -and [int]$_.height -gt 0 -and [double]$_.devicePixelRatio -gt 0 -and
          -not [string]::IsNullOrWhiteSpace([string]$_.windowCode)
      })
      if ($validMetrics.Count -gt 0) {
        return $validMetrics
      }
    } catch {
      # Overlay program có thể đang khởi động hoặc chưa kịp gửi viewport đầu tiên.
    }
    Start-Sleep -Milliseconds 250
  }
  return $null
}

function Get-ProgramMetrics {
  param([string]$BaseUrl, [string]$WindowCode = '')
  return Wait-ProgramMetrics -BaseUrl $BaseUrl -WaitSeconds 1 -WindowCode $WindowCode
}

function Set-QuizWindowDpiContext {
  param([IntPtr]$Context)
  if ($WindowNativeApi.Contains('SetThreadDpiAwarenessContext')) {
    return & ($WindowNativeApi['SetThreadDpiAwarenessContext']) $Context
  }
  return [QuizWindowNative]::SetThreadDpiAwarenessContext($Context)
}

function Show-QuizWindow {
  param([IntPtr]$Handle, [int]$Command)
  if ($WindowNativeApi.Contains('ShowWindow')) { return & ($WindowNativeApi['ShowWindow']) $Handle $Command }
  return [QuizWindowNative]::ShowWindow($Handle, $Command)
}

function Get-QuizWindowRect {
  param([IntPtr]$Handle)
  if ($WindowNativeApi.Contains('GetWindowRect')) { return & ($WindowNativeApi['GetWindowRect']) $Handle }
  $rect = New-Object QuizWindowNative+Rect
  if (-not [QuizWindowNative]::GetWindowRect($Handle, [ref]$rect)) {
    throw "GetWindowRect that bai (Win32 $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))."
  }
  return $rect
}

function Set-QuizWindowPos {
  param([IntPtr]$Handle, [IntPtr]$InsertAfter, [int]$X, [int]$Y, [int]$Width, [int]$Height, [uint32]$Flags)
  if ($WindowNativeApi.Contains('SetWindowPos')) {
    return & ($WindowNativeApi['SetWindowPos']) $Handle $InsertAfter $X $Y $Width $Height $Flags
  }
  return [QuizWindowNative]::SetWindowPos($Handle, $InsertAfter, $X, $Y, $Width, $Height, $Flags)
}

function Wait-ProgramMetricsChange {
  param([string]$BaseUrl, [object[]]$BeforeMetrics, [int]$WaitMilliseconds = 1500)
  $deadline = (Get-Date).AddMilliseconds($WaitMilliseconds)
  while ((Get-Date) -lt $deadline) {
    $afterMetrics = @(Get-ProgramMetrics -BaseUrl $BaseUrl)
    $changedMetric = Get-ChangedProgramWindowMetric -BeforeMetrics $BeforeMetrics -AfterMetrics $afterMetrics
    if ($changedMetric) { return $changedMetric }
    Start-Sleep -Milliseconds 100
  }
  return $null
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
  if (-not $process -and $script:EdgeProcessQueryUnavailable) { return $false }
  if (-not $process) { throw "Khong tim thay Edge dung user-data-dir '$ProfilePath'." }
  if ($process.MainWindowHandle -eq [IntPtr]::Zero) { throw 'Edge dung profile program chua co cua so de resize.' }
  $previousDpiContext = Set-QuizWindowDpiContext -Context ([IntPtr](-4))
  if ($previousDpiContext -eq [IntPtr]::Zero) {
    throw 'Windows khong ho tro per-monitor DPI awareness context cho thread launcher.'
  }
  try {
    $handle = $process.MainWindowHandle
    $null = Show-QuizWindow -Handle $handle -Command 9
    $rect = Get-QuizWindowRect -Handle $handle
    $outerWidth = $rect.Right - $rect.Left
    $outerHeight = $rect.Bottom - $rect.Top
    $target = Get-ProgramWindowResizeTarget -TargetWidth $TargetWidth -TargetHeight $TargetHeight -OuterWidth $outerWidth -OuterHeight $outerHeight -CurrentWidth $CurrentWidth -CurrentHeight $CurrentHeight -DevicePixelRatio $DevicePixelRatio
    if (-not (Set-QuizWindowPos -Handle $handle -InsertAfter ([IntPtr]::Zero) -X $rect.Left -Y $rect.Top -Width $target.Width -Height $target.Height -Flags 0x0414)) {
      throw "SetWindowPos that bai (Win32 $([Runtime.InteropServices.Marshal]::GetLastWin32Error()))."
    }
    return $true
  } finally {
    $null = Set-QuizWindowDpiContext -Context $previousDpiContext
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
$WindowWaitSeconds = [Math]::Max(1, [Math]::Min(30, $WindowWaitSeconds))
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
  # Chromium switches: --guest launches Guest Mode; --disable-sync disables browser-data sync.
  # https://chromium.googlesource.com/chromium/src/+/refs/tags/126.0.6447.0/chrome/common/chrome_switches.cc
  # https://chromium.googlesource.com/chromium/src/+/refs/heads/main/components/sync/base/command_line_switches.h
  '--guest',
  '--disable-sync',
  "--window-size=$Width,$Height",
  ('--user-data-dir="{0}"' -f $programProfile)
)
$dashboardArguments = @(
  "--app=$dashboardUrl",
  '--no-first-run',
  '--guest',
  '--disable-sync',
  ('--user-data-dir="{0}"' -f $dashboardProfile)
)

try {
  $programProcess = Get-EdgeProcessForProfile -ProfilePath $programProfile
  $programQueryUnavailable = $script:EdgeProcessQueryUnavailable
  if ($programProcess -and [string]$programProcess.CommandLine -match '(?i)(?:^|\s)--remote-debugging-port(?:=|\s|$)') {
    Write-Host '[quiz] CANH BAO: hay dong cua so program cu roi mo lai (cua so nay con remote-debugging-port).'
  } elseif (-not $programProcess) {
    Start-Process -FilePath $EdgePath -ArgumentList $programArguments | Out-Null
  }
  $dashboardProcess = Get-EdgeProcessForProfile -ProfilePath $dashboardProfile
  $dashboardQueryUnavailable = $script:EdgeProcessQueryUnavailable
  if (-not $dashboardProcess) {
    Start-Process -FilePath $EdgePath -ArgumentList $dashboardArguments | Out-Null
  }

  if (-not $programProcess -and -not $programQueryUnavailable) {
    if (-not (Wait-EdgeProcessForProfile -ProfilePath $programProfile -WaitSeconds $WindowWaitSeconds)) {
      Write-Host ("[quiz] CANH BAO: program chua co cua so sau {0} giay; tiep tuc kiem tra metrics va giu Dashboard mo." -f $WindowWaitSeconds)
    }
  }
  if (-not $dashboardProcess -and -not $dashboardQueryUnavailable) {
    if (-not (Wait-EdgeProcessForProfile -ProfilePath $dashboardProfile -WaitSeconds $WindowWaitSeconds)) {
      Write-Host ("[quiz] CANH BAO: Dashboard chua co cua so sau {0} giay; tiep tuc kiem tra metrics." -f $WindowWaitSeconds)
    }
  }

  $metricsList = @(Wait-ProgramMetrics -BaseUrl $ServerBaseUrl -WaitSeconds 25)
  if ($metricsList.Count -eq 0) {
    $windowTimer.Stop()
    Write-Host '[quiz] CANH BAO: trang program khong bao kich thuoc sau 25 giay; khong mo them cua so va khong the xac minh khung game.'
    Write-Host ("[quiz] Kich thuoc yeu cau: {0}x{1} CSS px." -f $Width, $Height)
    exit 1
  }
  $metrics = $metricsList | Select-Object -First 1
  $selectedWindowCode = ''
  for ($attempt = 0; $attempt -lt 10; $attempt += 1) {
    if ([int]$metrics.width -eq $Width -and [int]$metrics.height -eq $Height) { break }
    $resized = Resize-ProgramWindow -ProfilePath $programProfile -TargetWidth $Width -TargetHeight $Height -CurrentWidth ([int]$metrics.width) -CurrentHeight ([int]$metrics.height) -DevicePixelRatio ([double]$metrics.devicePixelRatio)
    if (-not $resized) {
      Write-Host '[quiz] CANH BAO: WMI khong xac minh duoc cua so; cac cua so Edge da duoc mo, bo qua resize.'
      break
    }
    if ($attempt -eq 0 -and [string]::IsNullOrWhiteSpace($selectedWindowCode)) {
      $changedMetrics = Wait-ProgramMetricsChange -BaseUrl $ServerBaseUrl -BeforeMetrics $metricsList
      if ($changedMetrics) { $selectedWindowCode = [string]$changedMetrics.windowCode }
    } else {
      Start-Sleep -Milliseconds 300
    }
    if ([string]::IsNullOrWhiteSpace($selectedWindowCode)) {
      $metricsList = @(Get-ProgramMetrics -BaseUrl $ServerBaseUrl)
    } else {
      $metricsList = @(Get-ProgramMetrics -BaseUrl $ServerBaseUrl -WindowCode $selectedWindowCode)
    }
    if ($metricsList.Count -eq 0) { break }
    $metrics = $metricsList | Select-Object -First 1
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
