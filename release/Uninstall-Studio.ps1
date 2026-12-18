param([string]$Destination = (Join-Path (Join-Path $env:LOCALAPPDATA 'MultiRobotStudio') 'app'))
$ErrorActionPreference = 'Stop'
$localRoot = [System.IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\')
$targetRoot = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\')
if (-not $targetRoot.StartsWith($localRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Kaldirma hedefi LOCALAPPDATA altinda olmalidir.'
}
$targetItem = Get-Item -LiteralPath $targetRoot -ErrorAction Stop
if (($targetItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
  throw 'Baglanti veya yeniden yonlendirme hedefi kaldirilmaz.'
}
$resolvedTarget = (Resolve-Path -LiteralPath $targetRoot).Path.TrimEnd('\')
if (-not $resolvedTarget.StartsWith($localRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Cozulmus kaldirma hedefi LOCALAPPDATA disinda.'
}
$manifestPath = Join-Path $resolvedTarget 'release-manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw 'Paket manifesti bulunamadi.' }
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($manifest.schemaVersion -ne 1 -or $manifest.productId -ne 'multi-robot-studio-simulation') {
  throw 'Paket kimligi gecersiz.'
}
$shortcutName = 'Multi Robot Studio (Simulasyon).lnk'
$shortcutPaths = @(
  (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\$shortcutName"),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) $shortcutName)
)
foreach ($shortcutPath in $shortcutPaths) {
  if (Test-Path -LiteralPath $shortcutPath) {
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut($shortcutPath)
    if ($shortcut.TargetPath.Equals((Join-Path $resolvedTarget 'START-STUDIO.cmd'), [System.StringComparison]::OrdinalIgnoreCase)) {
      Remove-Item -LiteralPath $shortcutPath -Force
    }
  }
}
Set-Location -LiteralPath $env:TEMP
Remove-Item -LiteralPath $resolvedTarget -Recurse -Force
Write-Output "KALDIRMA PASS: $resolvedTarget"
Write-Output 'Electron kullanici verileri bu islemde silinmez.'
