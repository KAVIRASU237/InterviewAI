# Run from PowerShell with Docker Desktop and Node.js available.
$ErrorActionPreference = "Stop"
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    if (!(Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
        $installs = Join-Path $env:LOCALAPPDATA "Author Software\nvm\installs"
        $runtime = Get-ChildItem $installs -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match "^v\d+\.\d+\.\d+$" -and (Test-Path (Join-Path $_.FullName "npx.cmd")) } |
            Sort-Object { [version]$_.Name.Substring(1) } -Descending | Select-Object -First 1
        if (!$runtime) { throw "Install a supported Node.js version with npm." }
        $env:Path = $runtime.FullName + ";" + $env:Path
    }
    $cli = @("--yes", "supabase@2.83.0")
    $omit = "studio,postgres-meta,logflare,vector,imgproxy,edge-runtime,supavisor"
    docker info --format "{{.ServerVersion}}" *> $null
    if ($LASTEXITCODE -ne 0) {
        docker desktop start
        if ($LASTEXITCODE -ne 0) { throw "Start Docker Desktop and try again." }
    }
    $network = "interview-ai-loopback"
    $networks = docker network ls --format "{{.Name}}"
    if ($network -notin $networks) {
        docker network create --driver bridge --opt "com.docker.network.bridge.host_binding_ipv4=127.0.0.1" $network | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Could not create the local database network." }
    }
    # The CLI prints generated credentials in its startup summary.
    $startup = & npx.cmd @cli start --network-id $network -x $omit 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Local database startup failed. Run npx.cmd --yes supabase@2.83.0 start -x $omit for diagnostics." }
    $status = & npx.cmd @cli status -o env 2>$null
    if ($LASTEXITCODE -ne 0) { throw "Could not read local database settings." }
    $values = @{}
    foreach ($line in $status) {
        if ($line -match '^([A-Z_]+)="([^"]*)"$') { $values[$Matches[1]] = $Matches[2] }
    }
    foreach ($name in "API_URL","DB_URL","ANON_KEY","SERVICE_ROLE_KEY") {
        if (!$values[$name]) { throw "Missing $name in local database settings." }
    }
    if (([uri]$values.API_URL).Host -notin "127.0.0.1","localhost") { throw "Expected a local API URL." }
    $settings = [ordered]@{
        NEXT_PUBLIC_SUPABASE_URL = $values.API_URL
        SUPABASE_URL = $values.API_URL
        NEXT_PUBLIC_SUPABASE_ANON_KEY = $values.ANON_KEY
        SUPABASE_ANON_KEY = $values.ANON_KEY
        SUPABASE_SERVICE_ROLE_KEY = $values.SERVICE_ROLE_KEY
        DATABASE_URL = $values.DB_URL
        NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3100"
    }
    $path = Join-Path (Get-Location) ".env.local"
    $content = if (Test-Path $path) { [IO.File]::ReadAllText($path) } else { "" }
    foreach ($entry in $settings.GetEnumerator()) {
        $pattern = "(?m)^" + $entry.Key + "=[^\r\n]*"
        $line = $entry.Key + "=" + $entry.Value
        if ([regex]::IsMatch($content, $pattern)) { $content = [regex]::Replace($content, $pattern, { $line }) }
        else { $content = $content.TrimEnd() + [Environment]::NewLine + $line + [Environment]::NewLine }
    }
    [IO.File]::WriteAllText($path, $content, [Text.UTF8Encoding]::new($false))
    Write-Output "Local PostgreSQL and auth are ready. Rebuild the app after changing public settings."
} finally {
    Pop-Location
}
