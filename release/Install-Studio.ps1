param(
  [string]$Destination = (Join-Path (Join-Path $env:LOCALAPPDATA 'MultiRobotStudio') 'app'),
  [switch]$NoShortcut
)
$ErrorActionPreference = 'Stop'
$sourceRoot = (Resolve-Path -LiteralPath $PSScriptRoot).Path.TrimEnd('\')
$localRoot = [System.IO.Path]::GetFullPath($env:LOCALAPPDATA).TrimEnd('\')
$targetRoot = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\')
if (-not $targetRoot.StartsWith($localRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Kurulum hedefi LOCALAPPDATA altinda olmalidir.'
}
$parentPath = Split-Path -Parent $targetRoot
while (-not (Test-Path -LiteralPath $parentPath -PathType Container)) {
  $nextParent = Split-Path -Parent $parentPath
  if (-not $nextParent -or $nextParent -eq $parentPath) { throw 'Kurulum ust dizini bulunamadi.' }
  $parentPath = $nextParent
}
$parentRoot = (Resolve-Path -LiteralPath $parentPath -ErrorAction Stop).Path.TrimEnd('\')
if (-not ($parentRoot.Equals($localRoot, [System.StringComparison]::OrdinalIgnoreCase) -or
          $parentRoot.StartsWith($localRoot + '\', [System.StringComparison]::OrdinalIgnoreCase))) {
  throw 'Cozulmus kurulum ust dizini LOCALAPPDATA disinda.'
}
if ($targetRoot.Equals($sourceRoot, [System.StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $targetRoot)) {
  throw 'Kurulum hedefi zaten var veya kaynak dizinle ayni.'
}
function Get-StudioSha256([string]$FilePath) {
  $stream = [System.IO.File]::OpenRead($FilePath)
  $algorithm = [System.Security.Cryptography.SHA256]::Create()
  try {
    return [System.BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
  } finally {
    $algorithm.Dispose()
    $stream.Dispose()
  }
}
$manifest = Get-Content -LiteralPath (Join-Path $sourceRoot 'release-manifest.json') -Raw | ConvertFrom-Json
if ($manifest.schemaVersion -ne 1 -or $manifest.productId -ne 'multi-robot-studio-simulation' -or
    $manifest.mode -ne 'simulation' -or $manifest.maxRobots -ne 6 -or
    $manifest.motionEnabled -ne $false -or $manifest.robotWriteEnabled -ne $false) {
  throw 'Paket kimligi veya emniyet siniri gecersiz.'
}
foreach ($item in $manifest.criticalSha256.PSObject.Properties) {
  $sourceFile = Join-Path $sourceRoot $item.Name
  if (-not (Test-Path -LiteralPath $sourceFile -PathType Leaf) -or
      (Get-StudioSha256 $sourceFile) -ne $item.Value) {
    throw "Paket dosyasi dogrulanamadi: $($item.Name)"
  }
}
if (-not $NoShortcut) {
  $shortcutName = 'Multi Robot Studio (Simulasyon).lnk'
  $shortcutPaths = @(
    (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\$shortcutName"),
    (Join-Path ([Environment]::GetFolderPath('Desktop')) $shortcutName)
  )
  foreach ($shortcutPath in $shortcutPaths) {
    if (Test-Path -LiteralPath $shortcutPath) { throw "Kisayol zaten var: $shortcutPath" }
  }
}
New-Item -ItemType Directory -Path $targetRoot -Force | Out-Null
Get-ChildItem -LiteralPath $sourceRoot -Force | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination $targetRoot -Recurse -Force
}
foreach ($item in $manifest.criticalSha256.PSObject.Properties) {
  $targetFile = Join-Path $targetRoot $item.Name
  if ((Get-StudioSha256 $targetFile) -ne $item.Value) {
    throw "Kopyalanan dosya dogrulanamadi: $($item.Name)"
  }
}
if (-not $NoShortcut) {
  $iconPath = Join-Path $targetRoot 'release\assets\robot-studio.ico'
  if (-not (Test-Path -LiteralPath $iconPath -PathType Leaf)) { throw 'Robot simgesi bulunamadi.' }
  $shell = New-Object -ComObject WScript.Shell
  foreach ($shortcutPath in $shortcutPaths) {
    $shortcut = $shell.CreateShortcut($shortcutPath)
    $shortcut.TargetPath = (Join-Path $targetRoot 'START-STUDIO.cmd')
    $shortcut.WorkingDirectory = $targetRoot
    $shortcut.IconLocation = "$iconPath,0"
    $shortcut.Description = 'Multi Robot Studio - en fazla 6 sanal robot'
    $shortcut.Save()
  }
}
Write-Output "KURULUM PASS: $targetRoot"
Write-Output 'Calistirma: START-STUDIO.cmd. Gercek robot hareketi ve yazma kapali.'
