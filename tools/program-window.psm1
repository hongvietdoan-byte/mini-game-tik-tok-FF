function Get-ProgramWindowResizeTarget {
  param(
    [int]$TargetWidth,
    [int]$TargetHeight,
    [int]$OuterWidth,
    [int]$OuterHeight,
    [int]$CurrentWidth,
    [int]$CurrentHeight,
    [double]$DevicePixelRatio
  )

  if ($TargetWidth -lt 1 -or $TargetHeight -lt 1 -or $OuterWidth -lt 1 -or $OuterHeight -lt 1 -or
      $CurrentWidth -lt 1 -or $CurrentHeight -lt 1 -or -not [double]::IsFinite($DevicePixelRatio) -or $DevicePixelRatio -le 0) {
    throw 'Thông số resize viewport không hợp lệ.'
  }

  [pscustomobject]@{
    Width = [Math]::Max(320, $OuterWidth + [int][Math]::Round(($TargetWidth - $CurrentWidth) * $DevicePixelRatio))
    Height = [Math]::Max(320, $OuterHeight + [int][Math]::Round(($TargetHeight - $CurrentHeight) * $DevicePixelRatio))
  }
}

function Test-UserDataDirCommandLine {
  param([string]$CommandLine, [string]$ExpectedPath)
  if ([string]::IsNullOrWhiteSpace($CommandLine) -or [string]::IsNullOrWhiteSpace($ExpectedPath)) { return $false }
  $match = [regex]::Match($CommandLine, '(?i)(?:^|\s)--user-data-dir(?:=|\s+)(?:"(?<quoted>[^"]+)"|(?<plain>\S+))')
  if (-not $match.Success) { return $false }
  $actual = $match.Groups['quoted'].Value
  if ([string]::IsNullOrWhiteSpace($actual)) { $actual = $match.Groups['plain'].Value }
  try {
    $actualPath = [IO.Path]::GetFullPath($actual.Trim('"')).TrimEnd('\')
    $expected = [IO.Path]::GetFullPath($ExpectedPath).TrimEnd('\')
    return [string]::Equals($actualPath, $expected, [StringComparison]::OrdinalIgnoreCase)
  } catch { return $false }
}

Export-ModuleMember -Function Get-ProgramWindowResizeTarget, Test-UserDataDirCommandLine
