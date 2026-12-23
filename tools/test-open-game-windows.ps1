param([switch]$RunSuite)

$ErrorActionPreference = 'Stop'

if (-not $RunSuite) {
  $driverRoot = Join-Path $env:TEMP ("c0996-shell-tests-{0}" -f [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Force -Path $driverRoot | Out-Null
  try {
    $shells = @(
      (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'),
      (Get-Command pwsh -ErrorAction Stop).Source
    )
    foreach ($shellPath in $shells) {
      $shellName = [IO.Path]::GetFileName($shellPath)
      $stdout = Join-Path $driverRoot ($shellName + '.log')
      $stderr = $stdout + '.err'
      $arguments = @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $PSCommandPath), '-RunSuite')
      $process = Start-Process -FilePath $shellPath -ArgumentList $arguments -NoNewWindow -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
      $process.WaitForExit()
      $output = if (Test-Path -LiteralPath $stdout) { Get-Content -LiteralPath $stdout -Raw } else { '(no stdout)' }
      $errors = if (Test-Path -LiteralPath $stderr) { Get-Content -LiteralPath $stderr -Raw } else { '' }
      if ($process.ExitCode -ne 0) { throw "$shellName fake-window suite failed ($($process.ExitCode)). stdout=$output stderr=$errors" }
      Write-Output $output.Trim()
    }
    Write-Output 'PASS: fake-window suite ran under Windows PowerShell 5.1 and pwsh.'
  } finally {
    if (Test-Path -LiteralPath $driverRoot) { Remove-Item -LiteralPath $driverRoot -Recurse -Force }
  }
  exit 0
}

$scriptPath = Join-Path $PSScriptRoot 'open-game-windows.ps1'
$serverScript = Join-Path $PSScriptRoot 'fake-program-window-server.mjs'
$fakeEdge = Join-Path $PSScriptRoot 'fake-edge.cmd'
$nodePath = (Get-Command node -ErrorAction Stop).Source
$testShellPath = if ($PSVersionTable.PSEdition -eq 'Desktop') {
  Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
} else {
  (Get-Command pwsh -ErrorAction Stop).Source
}
$root = Join-Path $env:TEMP ("c0996-edge-test-{0}" -f [Guid]::NewGuid().ToString('N'))
$fakeLaunchLog = Join-Path $root 'fake-edge-launches.log'
$serverProcess = $null
$profilesToClean = @()

function Assert-Equal {
  param($Actual, $Expected, [string]$Message)
  if ($Actual -ne $Expected) { throw "$Message (expected '$Expected', got '$Actual')" }
}

function New-FreePort {
  $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
  $listener.Start()
  $port = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
  $listener.Stop()
  return $port
}

function Start-FakeServer {
  param([int]$Port, [switch]$NoMetrics, [switch]$MultiMetrics, [string]$MetricsLog = '')
  $arguments = @(('"{0}"' -f $serverScript), '--port', [string]$Port)
  if ($NoMetrics) { $arguments += '--no-metrics' }
  if ($MultiMetrics) { $arguments += '--multi-metrics' }
  if (-not [string]::IsNullOrWhiteSpace($MetricsLog)) { $arguments += @('--metrics-log', ('"{0}"' -f $MetricsLog)) }
  $process = Start-Process -FilePath $nodePath -ArgumentList $arguments -WindowStyle Hidden -PassThru
  $deadline = (Get-Date).AddSeconds(5)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri ("http://127.0.0.1:{0}/health" -f $Port) -UseBasicParsing -TimeoutSec 1
      if ($response.StatusCode -eq 200) { return $process }
    } catch { Start-Sleep -Milliseconds 100 }
  }
  Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  throw "Fake server did not become healthy on port $Port."
}

function Stop-FakeServer {
  if ($script:serverProcess) { Stop-Process -Id $script:serverProcess.Id -Force -ErrorAction SilentlyContinue; $script:serverProcess = $null }
}

function Invoke-WindowScript {
  param(
    [int]$Port, [string]$LogPath, [string]$RootPath,
    [int]$CimFailures = 0, [string]$NoWindowProcessIds = '',
    [int]$WindowVisibleAfterMs = 0, [string]$NoWindowProfileMatch = '',
    [int]$WindowWaitSeconds = 30, [string]$WindowPositionLog = ''
  )
  $bootstrap = $LogPath + '.bootstrap.ps1'
  $quotedScript = $scriptPath.Replace("'", "''")
  $quotedRoot = $RootPath.Replace("'", "''")
  $quotedEdge = $fakeEdge.Replace("'", "''")
  $bootstrapText = @"
`$global:FakeCimFailures = $CimFailures
`$global:FakeWindowVisibleAfterMs = $WindowVisibleAfterMs
`$global:FakeWindowFirstSeenAt = @{}
function Get-CimInstance {
  param([string]`$ClassName, [System.Management.Automation.ActionPreference]`$ErrorAction = 'Continue')
  if (`$global:FakeCimFailures -gt 0) { `$global:FakeCimFailures -= 1; throw 'Call cancelled 0x80041032 (simulated)' }
  CimCmdlets\Get-CimInstance -ClassName `$ClassName -ErrorAction `$ErrorAction
}
function Get-Process {
  param([int]`$Id, [System.Management.Automation.ActionPreference]`$ErrorAction = 'Continue')
  `$noWindowIds = `$env:FAKE_NO_WINDOW_PIDS -split ','
  `$mustStayHidden = `$noWindowIds -contains [string]`$Id
  if (-not `$mustStayHidden -and -not [string]::IsNullOrWhiteSpace(`$env:FAKE_NO_WINDOW_PROFILE_MATCH)) {
    `$candidate = CimCmdlets\Get-CimInstance -ClassName Win32_Process | Where-Object { [int]`$_.ProcessId -eq `$Id } | Select-Object -First 1
    `$mustStayHidden = [string]`$candidate.CommandLine -like ('*' + `$env:FAKE_NO_WINDOW_PROFILE_MATCH + '*')
  }
  `$windowVisible = `$global:FakeWindowVisibleAfterMs -le 0
  if (-not `$windowVisible -and -not `$mustStayHidden) {
    if (-not `$global:FakeWindowFirstSeenAt.ContainsKey(`$Id)) { `$global:FakeWindowFirstSeenAt[`$Id] = Get-Date }
    `$windowVisible = ((Get-Date) - `$global:FakeWindowFirstSeenAt[`$Id]).TotalMilliseconds -ge `$global:FakeWindowVisibleAfterMs
  }
  `$handle = if (`$mustStayHidden -or -not `$windowVisible) { [IntPtr]::Zero } else { [IntPtr]1 }
  [pscustomobject]@{ Id = `$Id; MainWindowHandle = `$handle }
}
`$windowNativeApi = @{
  SetThreadDpiAwarenessContext = { param([IntPtr]`$Context) return [IntPtr]1 }
  ShowWindow = { param([IntPtr]`$Handle, [int]`$Command) return `$true }
  GetWindowRect = { param([IntPtr]`$Handle) return [pscustomobject]@{ Left = 0; Top = 0; Right = 1300; Bottom = 2200 } }
  SetWindowPos = {
    param([IntPtr]`$Handle, [IntPtr]`$InsertAfter, [int]`$X, [int]`$Y, [int]`$Width, [int]`$Height, [uint32]`$Flags)
    if (-not [string]::IsNullOrWhiteSpace(`$env:FAKE_WINDOW_POSITION_LOG)) {
      [IO.File]::AppendAllText(`$env:FAKE_WINDOW_POSITION_LOG, ("`$Width`$Height`n"))
    }
    return `$true
  }
}
& '$quotedScript' -Root '$quotedRoot' -EdgePath '$quotedEdge' -ServerBaseUrl 'http://127.0.0.1:$Port' -TimeoutSeconds 10 -WindowWaitSeconds $WindowWaitSeconds -WindowNativeApi `$windowNativeApi
"@
  [IO.File]::WriteAllText($bootstrap, $bootstrapText, ([Text.UTF8Encoding]::new($true)))
  $previousNoWindowIds = $env:FAKE_NO_WINDOW_PIDS
  $previousNoWindowProfileMatch = $env:FAKE_NO_WINDOW_PROFILE_MATCH
  $previousWindowPositionLog = $env:FAKE_WINDOW_POSITION_LOG
  $env:FAKE_NO_WINDOW_PIDS = $NoWindowProcessIds
  $env:FAKE_NO_WINDOW_PROFILE_MATCH = $NoWindowProfileMatch
  $env:FAKE_WINDOW_POSITION_LOG = $WindowPositionLog
  $arguments = @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"{0}"' -f $bootstrap))
  $process = Start-Process -FilePath $testShellPath -ArgumentList $arguments -NoNewWindow -PassThru -RedirectStandardOutput $LogPath -RedirectStandardError ($LogPath + '.err')
  $process.WaitForExit()
  $process.Refresh()
  if ($null -eq $previousNoWindowIds) { Remove-Item Env:FAKE_NO_WINDOW_PIDS -ErrorAction SilentlyContinue } else { $env:FAKE_NO_WINDOW_PIDS = $previousNoWindowIds }
  if ($null -eq $previousNoWindowProfileMatch) { Remove-Item Env:FAKE_NO_WINDOW_PROFILE_MATCH -ErrorAction SilentlyContinue } else { $env:FAKE_NO_WINDOW_PROFILE_MATCH = $previousNoWindowProfileMatch }
  if ($null -eq $previousWindowPositionLog) { Remove-Item Env:FAKE_WINDOW_POSITION_LOG -ErrorAction SilentlyContinue } else { $env:FAKE_WINDOW_POSITION_LOG = $previousWindowPositionLog }
  return [int]$process.ExitCode
}

function Start-FakeEdgeProfile {
  param([string]$ProfilePath, [switch]$NoWindow, [switch]$DebugPort)
  $browserArguments = @('--app=http://127.0.0.1/fake', ('--user-data-dir="{0}"' -f $ProfilePath))
  if ($NoWindow) { $browserArguments += '--fake-no-window' }
  if ($DebugPort) { $browserArguments += '--remote-debugging-port=9222' }
  Start-Process -FilePath $fakeEdge -ArgumentList $browserArguments -WindowStyle Hidden | Out-Null
  $deadline = (Get-Date).AddSeconds(5)
  while ((Get-Date) -lt $deadline) {
    $candidate = Get-CimInstance Win32_Process | Where-Object {
      [string]$_.Name -match '(?i)^powershell(?:\.exe)?$' -and
        (Test-UserDataDirCommandLine -CommandLine ([string]$_.CommandLine) -ExpectedPath $ProfilePath)
    } | Select-Object -First 1
    if ($candidate) { return [int]$candidate.ProcessId }
    Start-Sleep -Milliseconds 100
  }
  throw "Fake profile process did not start: $ProfilePath"
}

function Stop-FakeProfileProcesses {
  foreach ($profile in $profilesToClean) {
    foreach ($candidate in @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
      Test-UserDataDirCommandLine -CommandLine ([string]$_.CommandLine) -ExpectedPath $profile
    })) {
      Stop-Process -Id ([int]$candidate.ProcessId) -Force -ErrorAction SilentlyContinue
    }
  }
}

function Get-LaunchCount {
  if (-not (Test-Path -LiteralPath $fakeLaunchLog)) { return 0 }
  return @(Get-Content -LiteralPath $fakeLaunchLog).Count
}

function Wait-LaunchCount {
  param([int]$Expected, [int]$WaitSeconds = 3)
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  do {
    $actual = Get-LaunchCount
    if ($actual -ge $Expected) { return $actual }
    Start-Sleep -Milliseconds 100
  } while ((Get-Date) -lt $deadline)
  return (Get-LaunchCount)
}

try {
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  if ($env:C0997_KEEP_TEST_ARTIFACTS -eq '1') { Write-Output ("TEST_ROOT={0}" -f $root) }
  Import-Module (Join-Path $PSScriptRoot 'program-window.psm1') -Force
  foreach ($scale in @(1.0, 1.25, 1.5)) {
    $target = Get-ProgramWindowResizeTarget -TargetWidth 1080 -TargetHeight 1920 -OuterWidth 1300 -OuterHeight 2200 -CurrentWidth 1200 -CurrentHeight 1800 -DevicePixelRatio $scale
    Assert-Equal $target.Width ([Math]::Max(320, 1300 + [int][Math]::Round(-120 * $scale))) "DPI $scale width math"
    Assert-Equal $target.Height (2200 + [int][Math]::Round(120 * $scale)) "DPI $scale height math"
  }
  $invalidDpiRejected = $false
  try { Get-ProgramWindowResizeTarget -TargetWidth 1080 -TargetHeight 1920 -OuterWidth 1300 -OuterHeight 2200 -CurrentWidth 1200 -CurrentHeight 1800 -DevicePixelRatio ([double]::PositiveInfinity) | Out-Null } catch { $invalidDpiRejected = $true }
  if (-not $invalidDpiRejected) { throw 'Infinite devicePixelRatio was accepted.' }

  $profileWithSpaces = Join-Path $env:TEMP 'edge profile with spaces'
  $profileArgument = ('msedge.exe --app=http://localhost --user-data-dir="{0}"' -f $profileWithSpaces)
  if (-not (Test-UserDataDirCommandLine $profileArgument $profileWithSpaces)) { throw 'Profile matching failed for quoted path with spaces.' }
  if (Test-UserDataDirCommandLine $profileArgument ("{0}-other" -f $profileWithSpaces)) { throw 'Profile matching accepted a different profile.' }

  $port = New-FreePort
  $serverProcess = Start-FakeServer -Port $port
  $profilesToClean += @((Join-Path $root 'normal\data\edge-program-profile'), (Join-Path $root 'normal\data\edge-dashboard-profile'))
  $env:FAKE_EDGE_LOG = $fakeLaunchLog
  $normalRoot = Join-Path $root 'normal'
  $firstLog = Join-Path $root 'normal-first.log'
  $firstExitCode = Invoke-WindowScript -Port $port -LogPath $firstLog -RootPath $normalRoot
  if ($firstExitCode -ne 0) {
    $details = if (Test-Path -LiteralPath $firstLog) { Get-Content -LiteralPath $firstLog -Raw } else { '(no stdout)' }
    $errorDetails = if (Test-Path -LiteralPath ($firstLog + '.err')) { Get-Content -LiteralPath ($firstLog + '.err') -Raw } else { '' }
    throw "First fake window launch failed ($firstExitCode). stdout=$details stderr=$errorDetails"
  }
  $firstText = Get-Content -LiteralPath $firstLog -Raw
  if (-not $firstText.Contains('window.innerWidth=1080')) { throw 'Normal run did not report viewport metrics.' }
  Assert-Equal (Wait-LaunchCount -Expected 2) 2 'First run expected two fake profile launches'
  $firstLaunches = @(Get-Content -LiteralPath $fakeLaunchLog)
  Assert-Equal $firstLaunches.Count 2 'First run must launch exactly the program and dashboard windows'
  $expectedProfiles = @(
    (Join-Path $normalRoot 'data\edge-program-profile'),
    (Join-Path $normalRoot 'data\edge-dashboard-profile')
  )
  for ($index = 0; $index -lt $firstLaunches.Count; $index++) {
    $arguments = $firstLaunches[$index]
    if ([regex]::IsMatch($arguments, '(?:^|\s)--guest(?:\s|$)')) {
      throw 'New Edge windows must not use Guest Mode.'
    }
    foreach ($switch in @('--disable-sync', '--no-first-run')) {
      if (-not [regex]::IsMatch($arguments, ('(?:^|\s){0}(?:\s|$)' -f [regex]::Escape($switch)))) {
        throw "New Edge windows must include $switch."
      }
    }
    if (-not (Test-UserDataDirCommandLine -CommandLine $arguments -ExpectedPath $expectedProfiles[$index])) {
      throw "New Edge window did not preserve its user-data-dir profile: $($expectedProfiles[$index])"
    }
    if ([regex]::IsMatch($arguments, '(?:^|\s)--remote-debugging-port(?:=|\s|$)')) {
      throw 'New Edge windows must not enable remote debugging.'
    }
  }
  $repoRoot = Split-Path -Parent $PSScriptRoot
  foreach ($page in @('apps\overlay\index.html', 'apps\dashboard\index.html')) {
    $html = Get-Content -LiteralPath (Join-Path $repoRoot $page) -Raw
    if ($html -notmatch '<html\b[^>]*\btranslate="no"') { throw "$page must opt out of browser translation." }
    if ($html -notmatch '<meta\s+name="google"\s+content="notranslate"') { throw "$page must include the notranslate meta tag." }
  }
  $secondLog = Join-Path $root 'normal-second.log'
  Assert-Equal (Invoke-WindowScript -Port $port -LogPath $secondLog -RootPath $normalRoot) 0 'Second normal run failed'
  Assert-Equal (Wait-LaunchCount -Expected 2) 2 'Rerunning must not start duplicate windows'

  $hiddenRoot = Join-Path $root 'hidden'
  $hiddenProfile = Join-Path $hiddenRoot 'data\edge-program-profile'
  $hiddenDashboardProfile = Join-Path $hiddenRoot 'data\edge-dashboard-profile'
  $profilesToClean += @($hiddenProfile, $hiddenDashboardProfile)
  New-Item -ItemType Directory -Force -Path $hiddenProfile | Out-Null
  New-Item -ItemType Directory -Force -Path $hiddenDashboardProfile | Out-Null
  $hiddenProgramProcessId = Start-FakeEdgeProfile -ProfilePath $hiddenProfile -NoWindow
  $hiddenDashboardProcessId = Start-FakeEdgeProfile -ProfilePath $hiddenDashboardProfile -NoWindow
  $hiddenLogCount = Wait-LaunchCount -Expected 4
  Assert-Equal $hiddenLogCount 4 'Hidden profile fixtures should launch two fake processes'
  $hiddenRunLog = Join-Path $root 'hidden-run.log'
  $hiddenIds = '{0},{1}' -f $hiddenProgramProcessId, $hiddenDashboardProcessId
  Assert-Equal (Invoke-WindowScript -Port $port -LogPath $hiddenRunLog -RootPath $hiddenRoot -NoWindowProcessIds $hiddenIds) 0 'Hidden-process recovery failed'
  Assert-Equal (Wait-LaunchCount -Expected 6) 6 'Program/dashboard processes without window handles must cause both windows to start'
  $hiddenRepeatLog = Join-Path $root 'hidden-repeat.log'
  Assert-Equal (Invoke-WindowScript -Port $port -LogPath $hiddenRepeatLog -RootPath $hiddenRoot -NoWindowProcessIds $hiddenIds) 0 'Hidden-process rerun failed'
  Assert-Equal (Wait-LaunchCount -Expected 6) 6 'Visible recovered windows must be reused'

  Stop-FakeServer
  $latePort = New-FreePort
  $lateMetricsLog = Join-Path $root 'late-metrics-requests.log'
  $serverProcess = Start-FakeServer -Port $latePort -MultiMetrics -MetricsLog $lateMetricsLog
  $lateRoot = Join-Path $root 'late-windows'
  $profilesToClean += @((Join-Path $lateRoot 'data\edge-program-profile'), (Join-Path $lateRoot 'data\edge-dashboard-profile'))
  $latePositionLog = Join-Path $root 'late-window-positions.log'
  $lateLog = Join-Path $root 'late-windows.log'
  $beforeLateCount = Get-LaunchCount
  Assert-Equal (Invoke-WindowScript -Port $latePort -LogPath $lateLog -RootPath $lateRoot -WindowVisibleAfterMs 8000 -WindowPositionLog $latePositionLog) 0 'Eight-second fake Edge startup must not block dashboard or resize'
  Assert-Equal (Wait-LaunchCount -Expected ($beforeLateCount + 2)) ($beforeLateCount + 2) 'Both fake program and dashboard must launch before slow windows appear'
  $lateText = Get-Content -LiteralPath $lateLog -Raw
  if (-not $lateText.Contains('window.innerWidth=1080')) { throw "Slow fake Edge run did not report the resized viewport. stdout=$lateText stderr=$(Get-Content -LiteralPath ($lateLog + '.err') -Raw)" }
  if (-not (Test-Path -LiteralPath $latePositionLog) -or @(Get-Content -LiteralPath $latePositionLog).Count -ne 1) { throw 'Slow fake Edge run did not apply exactly one fake resize.' }
  if ((Get-Content -LiteralPath $lateMetricsLog | Select-Object -Last 1) -ne '00000000-0000-4000-8000-000000000002') { throw 'Follow-up metrics did not stay on the resized windowCode.' }

  Stop-FakeServer
  $neverWindowPort = New-FreePort
  $serverProcess = Start-FakeServer -Port $neverWindowPort
  $neverWindowRoot = Join-Path $root 'program-no-window'
  $profilesToClean += @((Join-Path $neverWindowRoot 'data\edge-program-profile'), (Join-Path $neverWindowRoot 'data\edge-dashboard-profile'))
  $neverWindowLog = Join-Path $root 'program-no-window.log'
  $beforeNeverWindowCount = Get-LaunchCount
  Assert-Equal (Invoke-WindowScript -Port $neverWindowPort -LogPath $neverWindowLog -RootPath $neverWindowRoot -NoWindowProfileMatch 'edge-program-profile' -WindowWaitSeconds 1) 0 'A program without a window must not prevent Dashboard startup'
  Assert-Equal (Wait-LaunchCount -Expected ($beforeNeverWindowCount + 2)) ($beforeNeverWindowCount + 2) 'Dashboard must launch even when program never gets a window'
  $neverWindowText = Get-Content -LiteralPath $neverWindowLog -Raw
  if (-not $neverWindowText.Contains('program chua co cua so')) { throw 'Missing program-window timeout warning.' }
  if ($neverWindowText.Contains('Dashboard chua co cua so')) { throw 'Dashboard should still have a visible fake window.' }

  Stop-FakeServer
  $retryPort = New-FreePort
  $serverProcess = Start-FakeServer -Port $retryPort
  $retryRoot = Join-Path $root 'wmi-retry'
  $profilesToClean += @((Join-Path $retryRoot 'data\edge-program-profile'), (Join-Path $retryRoot 'data\edge-dashboard-profile'))
  $retryLog = Join-Path $root 'wmi-retry.log'
  $beforeRetryCount = Get-LaunchCount
  Assert-Equal (Invoke-WindowScript -Port $retryPort -LogPath $retryLog -RootPath $retryRoot -CimFailures 2) 0 'Transient WMI failures must recover'
  Assert-Equal (Wait-LaunchCount -Expected ($beforeRetryCount + 2)) ($beforeRetryCount + 2) 'Transient WMI recovery should launch both windows'
  if ((Get-Content -LiteralPath $retryLog -Raw).Split('thu lai').Length -lt 3) { throw 'Transient WMI errors were not retried.' }

  $fallbackRoot = Join-Path $root 'wmi-fallback'
  $profilesToClean += @((Join-Path $fallbackRoot 'data\edge-program-profile'), (Join-Path $fallbackRoot 'data\edge-dashboard-profile'))
  $fallbackLog = Join-Path $root 'wmi-fallback.log'
  $beforeFallbackCount = Get-LaunchCount
  Assert-Equal (Invoke-WindowScript -Port $retryPort -LogPath $fallbackLog -RootPath $fallbackRoot -CimFailures 99) 0 'Persistent WMI failures must not prevent window launch'
  if (-not (Get-Content -LiteralPath $fallbackLog -Raw).Contains('WMI van loi sau 3 lan thu lai')) { throw 'Persistent WMI failure warning was missing.' }
  $fallbackExpectedCount = $beforeFallbackCount + 2
  Assert-Equal (Wait-LaunchCount -Expected $fallbackExpectedCount) $fallbackExpectedCount 'WMI fallback should still launch the program and dashboard windows'

  $debugRoot = Join-Path $root 'debug'
  $debugProfile = Join-Path $debugRoot 'data\edge-program-profile'
  $profilesToClean += @($debugProfile, (Join-Path $debugRoot 'data\edge-dashboard-profile'))
  New-Item -ItemType Directory -Force -Path $debugProfile | Out-Null
  Start-FakeEdgeProfile -ProfilePath $debugProfile -DebugPort
  $debugLog = Join-Path $root 'debug-run.log'
  $beforeDebugRun = Get-LaunchCount
  Assert-Equal (Invoke-WindowScript -Port $retryPort -LogPath $debugLog -RootPath $debugRoot) 0 'Existing debug-window run should continue'
  if (-not (Get-Content -LiteralPath $debugLog -Raw).Contains('hay dong cua so program cu roi mo lai')) { throw 'Old debugging flag warning was missing.' }
  Assert-Equal (Wait-LaunchCount -Expected ($beforeDebugRun + 1)) ($beforeDebugRun + 1) 'Existing debug program must not be closed or duplicated; only dashboard may start'

  $windowBeforeResize = @(
    [pscustomobject]@{ windowCode = '00000000-0000-4000-8000-000000000001'; width = 640; height = 360 },
    [pscustomobject]@{ windowCode = '00000000-0000-4000-8000-000000000002'; width = 640; height = 360 }
  )
  $windowAfterResize = @(
    [pscustomobject]@{ windowCode = '00000000-0000-4000-8000-000000000001'; width = 640; height = 360 },
    [pscustomobject]@{ windowCode = '00000000-0000-4000-8000-000000000002'; width = 1080; height = 1920 }
  )
  $changedWindow = Get-ChangedProgramWindowMetric -BeforeMetrics $windowBeforeResize -AfterMetrics $windowAfterResize
  Assert-Equal $changedWindow.windowCode '00000000-0000-4000-8000-000000000002' 'After SetWindowPos, only the changed windowCode may be selected'
  if (Get-ChangedProgramWindowMetric -BeforeMetrics $windowBeforeResize -AfterMetrics $windowBeforeResize) { throw 'Unchanged metrics must not select a windowCode.' }

  Stop-FakeServer
  $multiPort = New-FreePort
  $multiMetricsLog = Join-Path $root 'multi-metrics-requests.log'
  $serverProcess = Start-FakeServer -Port $multiPort -MultiMetrics -MetricsLog $multiMetricsLog
  $multiMetricsUrl = "http://127.0.0.1:$multiPort/api/program-window/metrics"
  $beforeResize = @(Invoke-RestMethod -Uri $multiMetricsUrl -UseBasicParsing).windows
  $afterResize = @(Invoke-RestMethod -Uri $multiMetricsUrl -UseBasicParsing).windows
  $selectedMetric = Get-ChangedProgramWindowMetric -BeforeMetrics $beforeResize -AfterMetrics $afterResize
  Assert-Equal $selectedMetric.windowCode '00000000-0000-4000-8000-000000000002' 'Two-window fake server must identify the resized windowCode'
  $selectedResponse = Invoke-RestMethod -Uri ($multiMetricsUrl + '?windowCode=' + $selectedMetric.windowCode) -UseBasicParsing
  Assert-Equal @($selectedResponse.windows).Count 1 'Filtering after first resize must return only one program window'
  Assert-Equal $selectedResponse.windows[0].windowCode $selectedMetric.windowCode 'Subsequent metrics must stay on the changed windowCode'
  if ((Get-Content -LiteralPath $multiMetricsLog | Select-Object -Last 1) -ne $selectedMetric.windowCode) { throw 'Filtered metrics request did not use the selected windowCode.' }

  Write-Output ("PASS: {0}; DPI math, hidden/late/no-window recovery, WMI retry/fallback, legacy debug warning, resized-windowCode filtering, and rerun dedupe." -f $testShellPath)
} finally {
  Remove-Item Env:FAKE_EDGE_LOG -ErrorAction SilentlyContinue
  Remove-Item Env:FAKE_NO_WINDOW_PIDS -ErrorAction SilentlyContinue
  Stop-FakeServer
  Stop-FakeProfileProcesses
  if ($env:C0997_KEEP_TEST_ARTIFACTS -ne '1' -and (Test-Path -LiteralPath $root)) { Remove-Item -LiteralPath $root -Recurse -Force }
}
