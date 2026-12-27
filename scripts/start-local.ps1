$ErrorActionPreference = "Stop"
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $installs = Join-Path $env:LOCALAPPDATA "Author Software\nvm\installs"
    $runtime = Get-ChildItem $installs -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match "^v\d+\.\d+\.\d+$" -and [version]$_.Name.Substring(1) -ge [version]"24.0.0" -and (Test-Path (Join-Path $_.FullName "node.exe")) } |
        Sort-Object { [version]$_.Name.Substring(1) } -Descending | Select-Object -First 1
    if ($runtime) { $env:Path = $runtime.FullName + ";" + $env:Path }
    if (!(Test-Path ".env.local")) { throw "Run scripts/setup-local-db.ps1 and configure the model in .env.local first." }
    $appUrl = [uri](& node --env-file=.env.local -p "process.env.NEXT_PUBLIC_APP_URL")
    if (!$appUrl.IsLoopback -or $appUrl.Scheme -ne "http") { throw "Configure NEXT_PUBLIC_APP_URL as a local HTTP URL." }
    $next = "node_modules/next/dist/bin/next"
    if (!(Test-Path ".next/BUILD_ID")) {
        & node $next build
        if ($LASTEXITCODE) { throw "Application build failed." }
    }
    & node $next start --hostname $appUrl.Host --port $appUrl.Port
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
