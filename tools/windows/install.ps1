$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$source = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$port = Get-BiblePort

Stop-BibleServer
foreach ($folder in 'obs-bible-plugin-dock', 'obs-bible-plugin-browser', 'obs-bible-search', 'tools') {
    $target = Join-Path $InstallDir $folder
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $source $folder) -Force |
        Copy-Item -Destination $target -Recurse -Force
}

# Start the server now and at every sign-in.
$serverScript = Join-Path $InstallDir 'tools\windows\obs_bible_server.ps1'
$arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$serverScript`" -Port $port"
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($ShortcutPath)
$shortcut.TargetPath = 'powershell.exe'
$shortcut.Arguments = $arguments
$shortcut.WindowStyle = 7
$shortcut.Save()
Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WindowStyle Hidden

$ready = $false
foreach ($attempt in 1..20) {
    if (Test-BibleServer $port) { $ready = $true; break }
    Start-Sleep -Milliseconds 500
}
if (-not $ready) {
    Write-Host "The Bible server did not start on port $port. Another program may be using it."
    exit 1
}

Write-Host "Installed to $InstallDir"
Write-Host ''
Write-Host 'In OBS, add these (leave "Local file" unchecked):'
Write-Host "  Dock:           http://127.0.0.1:$port/obs-bible-search/index.html"
Write-Host "  Browser source: http://127.0.0.1:$port/obs-bible-search/overlay.html"
Write-Host ''
Write-Host 'Or the original dock and overlay:'
Write-Host "  Dock:           http://127.0.0.1:$port/obs-bible-plugin-dock/index.html"
Write-Host "  Browser source: http://127.0.0.1:$port/obs-bible-plugin-browser/index.html"
