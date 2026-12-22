$ErrorActionPreference = 'Stop'
$root = Join-Path $env:TEMP ("c0996-edge-test-{0}" -f [Guid]::NewGuid().ToString('N'))
$dataRoot = Join-Path $root 'data'
$scriptPath = Join-Path $PSScriptRoot 'open-game-windows.ps1'
$serverScript = Join-Path $PSScriptRoot 'fake-program-window-server.mjs'
$fakeEdge = Join-Path $PSScriptRoot 'fake-edge.cmd'
$nodePath = (Get-Command node -ErrorAction Stop).Source
$pwshPath = (Get-Command pwsh -ErrorAction Stop).Source
$serverProcess = $null
$createdProfiles = @()
$fakeLaunchLog = Join-Path $root 'fake-edge-launches.log'

function Assert-Equal {
  param($Actual, $Expected, [string]$Message)
  if ($Actual -ne $Expected) { throw "$Message (expected '$Expected', got '$Actual')" }
}

function Start-FakeServer {
  param([int]$Port, [switch]$NoMetrics, [int]$HealthDelayMs = 0)
  $serverArgs = @(('"{0}"' -f $serverScript), '--port', [string]$Port)
  if ($NoMetrics) { $serverArgs += '--no-metrics' }
  if ($HealthDelayMs -gt 0) { $serverArgs += @('--health-delay-ms', [string]$HealthDelayMs) }
  return Start-Process -FilePath $nodePath -ArgumentList $serverArgs -WindowStyle Hidden -PassThru
}

function Invoke-WindowScript {
  param([int]$Port, [string]$LogPath)
  $arguments = @('-NoLogo', '-NoProfile', '-File', ('"{0}"' -f $scriptPath), '-Root', ('"{0}"' -f $root), '-EdgePath', ('"{0}"' -f $fakeEdge), '-ServerBaseUrl', ("http://127.0.0.1:{0}" -f $Port), '-TimeoutSeconds', '10')
  $process = Start-Process -FilePath $pwshPath -ArgumentList $arguments -NoNewWindow -PassThru -RedirectStandardOutput $LogPath -RedirectStandardError "$LogPath.err"
  $process.WaitForExit()
  return $process.ExitCode
}

Import-Module (Join-Path $PSScriptRoot 'program-window.psm1') -Force
foreach ($scale in @(1.0, 1.25, 1.5)) {
  $target = Get-ProgramWindowResizeTarget -TargetWidth 1080 -TargetHeight 1920 -OuterWidth 1300 -OuterHeight 2200 -CurrentWidth 1200 -CurrentHeight 1800 -DevicePixelRatio $scale
  Assert-Equal $target.Width ([Math]::Max(320, 1300 + [int][Math]::Round(-120 * $scale))) "DPI $scale width math"
  Assert-Equal $target.Height (2200 + [int][Math]::Round(120 * $scale)) "DPI $scale height math"
}
$profileWithSpaces = Join-Path $env:TEMP 'edge profile with spaces'
$profileArgument = ('msedge.exe --app=http://localhost --user-data-dir="{0}"' -f $profileWithSpaces)
if (-not (Test-UserDataDirCommandLine $profileArgument $profileWithSpaces)) { throw 'Profile matching failed for a quoted path with spaces.' }
if (Test-UserDataDirCommandLine $profileArgument ("{0}-other" -f $profileWithSpaces)) { throw 'Profile matching accepted a different profile.' }

$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
$listener.Stop()
try {
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  $env:FAKE_EDGE_LOG = $fakeLaunchLog
  $serverProcess = Start-FakeServer -Port $port -HealthDelayMs 1200
  Start-Sleep -Milliseconds 200
  $firstLog = Join-Path $root 'first.log'
  $firstExitCode = Invoke-WindowScript -Port $port -LogPath $firstLog
  if ($firstExitCode -ne 0) {
    $details = if (Test-Path -LiteralPath $firstLog) { Get-Content -LiteralPath $firstLog -Raw } else { '(no stdout)' }
    $errorDetails = if (Test-Path -LiteralPath "$firstLog.err") { Get-Content -LiteralPath "$firstLog.err" -Raw } else { '(no stderr)' }
    throw "First fake Edge run failed with exit $firstExitCode. stdout=$details stderr=$errorDetails"
  }
  $firstText = Get-Content -LiteralPath $firstLog -Raw
  if (-not $firstText.Contains('Khung game: 1080×1920 ✓')) { throw 'First run did not retain the success message.' }
  if (-not $firstText.Contains('window.innerWidth=1080')) { throw 'First run did not report viewport metrics.' }

  $createdProfiles = @((Join-Path $dataRoot 'edge-program-profile'), (Join-Path $dataRoot 'edge-dashboard-profile'))
  $firstCount = @(Get-Content -LiteralPath $fakeLaunchLog).Count
  if ($firstCount -ne 2) { throw ("First run expected two fake profile launches; got {0}: {1}" -f $firstCount, (Get-Content -LiteralPath $fakeLaunchLog -Raw)) }
  $secondLog = Join-Path $root 'second.log'
  Assert-Equal (Invoke-WindowScript -Port $port -LogPath $secondLog) 0 'Second fake Edge run failed'
  Assert-Equal (@(Get-Content -LiteralPath $fakeLaunchLog).Count) $firstCount 'Rerunning must not start duplicate program/dashboard windows'

  Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
  $serverProcess = $null
  $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
  $listener.Start()
  $timeoutPort = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
  $listener.Stop()
  $serverProcess = Start-FakeServer -Port $timeoutPort -NoMetrics
  Start-Sleep -Milliseconds 200
  $timeoutLog = Join-Path $root 'timeout.log'
  Assert-Equal (Invoke-WindowScript -Port $timeoutPort -LogPath $timeoutLog) 1 'Missing metrics must fail with a warning'
  $timeoutText = Get-Content -LiteralPath $timeoutLog -Raw
  if (-not $timeoutText.Contains('khong bao kich thuoc sau 25 giay')) { throw 'Missing-metrics timeout warning was not clear.' }
  Write-Output 'PASS: resize math at 100/125/150% DPI, fake server startup, profile reuse, and 25-second missing-metrics warning.'
} finally {
  Remove-Item Env:FAKE_EDGE_LOG -ErrorAction SilentlyContinue
  if ($serverProcess) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue }
  foreach ($profile in $createdProfiles) {
    if (-not $profile) { continue }
    foreach ($process in @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { [string]$_.CommandLine -match [regex]::Escape($profile) })) {
      Stop-Process -Id ([int]$process.ProcessId) -Force -ErrorAction SilentlyContinue
    }
  }
  if (Test-Path -LiteralPath $root) { Remove-Item -LiteralPath $root -Recurse -Force }
}
