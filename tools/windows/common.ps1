# Shared by the Windows scripts. Keep these files ASCII for Windows PowerShell 5.1.
$InstallDir = Join-Path $env:APPDATA 'obs-studio\obs-bible-plugin'
$ShortcutPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'OBS Bible Server.lnk'
$HealthBody = "obs-bible-server:ok`n"

function Get-BiblePort([string]$Value) {
    if (-not $Value) { $Value = $env:OBS_BIBLE_PORT }
    if (-not $Value) { $Value = '8765' }
    $port = 0
    if (-not [int]::TryParse($Value, [ref]$port) -or $port -lt 1 -or $port -gt 65535) {
        throw 'OBS_BIBLE_PORT must be a number between 1 and 65535.'
    }
    return $port
}

function Test-BibleServer([int]$Port) {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri "http://127.0.0.1:$Port/healthz"
        return ($response.StatusCode -eq 200 -and $response.Content -eq $HealthBody)
    } catch {
        return $false
    }
}

# Stops only PowerShell processes that are running our server script.
function Stop-BibleServer {
    Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" |
        Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*-File*obs_bible_server.ps1*' } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
