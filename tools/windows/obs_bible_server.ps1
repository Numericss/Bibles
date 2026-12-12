# Local file server for the OBS Bible dock and overlay. Listens on 127.0.0.1 only
# and needs no administrator rights and no extra software.
param([string]$Root, [string]$Port)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

if (-not $Root) { $Root = Join-Path $PSScriptRoot '..\..' }
$Root = [IO.Path]::GetFullPath($Root)
$PortNumber = Get-BiblePort $Port
$Folders = 'obs-bible-plugin-dock', 'obs-bible-plugin-browser', 'obs-bible-search'
$Types = @{
    '.html' = 'text/html; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.txt'  = 'text/plain; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.ico'  = 'image/x-icon'
}

function New-Response([string]$Status, [string]$Type, [byte[]]$Body, [string]$Extra = '', [bool]$HeadOnly = $false) {
    $head = "HTTP/1.1 $Status`r`nContent-Type: $Type`r`nContent-Length: $($Body.Length)`r`n" +
            "Cache-Control: no-cache`r`nConnection: close`r`n$Extra`r`n"
    $bytes = New-Object System.IO.MemoryStream
    $headBytes = [Text.Encoding]::ASCII.GetBytes($head)
    $bytes.Write($headBytes, 0, $headBytes.Length)
    if (-not $HeadOnly) { $bytes.Write($Body, 0, $Body.Length) }
    return ,$bytes.ToArray()
}

function Get-Response([string]$Request) {
    $plain = 'text/plain; charset=utf-8'
    $parts = ($Request -split "`r`n")[0] -split ' '
    $notFound = [Text.Encoding]::ASCII.GetBytes('Not found')
    if ($parts.Count -lt 2 -or ($parts[0] -ne 'GET' -and $parts[0] -ne 'HEAD')) {
        return ,(New-Response '405 Method Not Allowed' $plain $notFound)
    }
    $head = $parts[0] -eq 'HEAD'
    $path = [Uri]::UnescapeDataString(($parts[1] -split '\?')[0])

    if ($path -eq '/healthz') {
        return ,(New-Response '200 OK' $plain ([Text.Encoding]::ASCII.GetBytes($HealthBody)) '' $head)
    }
    if ($path -eq '/') {
        return ,(New-Response '302 Found' $plain (New-Object byte[] 0) "Location: /obs-bible-plugin-dock/index.html`r`n")
    }
    # Serve only the plugin folders, and never a path that escapes them.
    foreach ($folder in $Folders) {
        if (-not $path.StartsWith("/$folder/") -or $path.Contains(':')) { continue }
        $base = [IO.Path]::GetFullPath((Join-Path $Root $folder)) + [IO.Path]::DirectorySeparatorChar
        $file = [IO.Path]::GetFullPath((Join-Path $Root $path.TrimStart('/')))
        if ($path.EndsWith('/')) { $file = Join-Path $file 'index.html' }
        if ($file.StartsWith($base, [StringComparison]::OrdinalIgnoreCase) -and [IO.File]::Exists($file)) {
            $type = $Types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
            if (-not $type) { $type = 'application/octet-stream' }
            return ,(New-Response '200 OK' $type ([IO.File]::ReadAllBytes($file)) '' $head)
        }
    }
    return ,(New-Response '404 Not Found' $plain $notFound '' $head)
}

if (Test-BibleServer $PortNumber) {
    Write-Host "The Bible server is already running on port $PortNumber."
    exit 0
}

$listener = New-Object System.Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $PortNumber)
try { $listener.Start() } catch {
    Write-Host "Port $PortNumber is in use by another program. $($_.Exception.Message)"
    exit 1
}
Write-Host "OBS Bible server running at http://127.0.0.1:$PortNumber/"
Write-Host 'Keep this window open while using OBS.'

# One loop serves several connections: idle ones must not block the others.
$reading = New-Object System.Collections.ArrayList
$sending = New-Object System.Collections.ArrayList
$buffer = New-Object byte[] 8192

while ($true) {
    while ($listener.Pending()) {
        $client = $listener.AcceptTcpClient()
        [void]$reading.Add(@{ Client = $client; Stream = $client.GetStream(); Text = ''; Since = Get-Date })
    }
    foreach ($item in @($reading)) {
        try {
            if ($item.Stream.DataAvailable) {
                $count = $item.Stream.Read($buffer, 0, $buffer.Length)
                $item.Text += [Text.Encoding]::ASCII.GetString($buffer, 0, $count)
                if ($item.Text.Contains("`r`n`r`n")) {
                    [byte[]]$reply = Get-Response $item.Text
                    $task = $item.Stream.WriteAsync($reply, 0, $reply.Length)
                    [void]$sending.Add(@{ Client = $item.Client; Task = $task })
                    $reading.Remove($item)
                } elseif ($item.Text.Length -gt 16384) {
                    $item.Client.Close(); $reading.Remove($item)
                }
            } elseif (((Get-Date) - $item.Since).TotalSeconds -gt 10) {
                $item.Client.Close(); $reading.Remove($item)
            }
        } catch {
            $item.Client.Close(); $reading.Remove($item)
        }
    }
    foreach ($item in @($sending)) {
        if ($item.Task.IsCompleted) { $item.Client.Close(); $sending.Remove($item) }
    }
    Start-Sleep -Milliseconds 10
}
