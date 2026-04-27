$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$supabasePort = 54321

Push-Location $repoRoot

try {
    $isStackUp = Test-NetConnection -ComputerName '127.0.0.1' -Port $supabasePort -InformationLevel Quiet

    if (-not $isStackUp) {
        Write-Host '[control-plane] Starting local Supabase stack...'
        & npx supabase start
        if ($LASTEXITCODE -ne 0) {
            throw "supabase start exited with code $LASTEXITCODE"
        }
    }
    else {
        Write-Host '[control-plane] Local Supabase stack already reachable on port 54321.'
    }

    Write-Host '[control-plane] Serving edge functions for Admin Console...'
    & npx supabase functions serve --env-file .env
    if ($LASTEXITCODE -ne 0) {
        throw "supabase functions serve exited with code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}
