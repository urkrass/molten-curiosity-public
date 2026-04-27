param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$Arguments
)

$ErrorActionPreference = 'Stop'

$Recipe = $null
$List = $false
$DryRun = $false
$Json = $false

foreach ($argument in @($Arguments)) {
    switch ($argument) {
        '--list' { $List = $true; continue }
        '-List' { $List = $true; continue }
        '--dry-run' { $DryRun = $true; continue }
        '--json' { $Json = $true; continue }
        default {
            if (-not $Recipe) {
                $Recipe = $argument
            }
        }
    }
}

$rootDir = (Get-Location).Path
$recipesPath = Join-Path $rootDir 'tools/testing-lab/recipes.json'
$recipes = Get-Content $recipesPath -Raw | ConvertFrom-Json

function Write-Line {
    param([string]$Message = '')
    Write-Output $Message
}

function Get-RecipeSummaries {
    foreach ($entry in $recipes.PSObject.Properties) {
        [pscustomobject]@{
            id = $entry.Name
            title = $entry.Value.title
            description = $entry.Value.description
            tags = @($entry.Value.tags)
            commandCount = @($entry.Value.commands).Count
            manualCheckCount = @($entry.Value.manualChecks).Count
        }
    }
}

if ($List -or [string]::IsNullOrWhiteSpace($Recipe)) {
    $summaries = Get-RecipeSummaries

    if ($Json) {
        $summaries | ConvertTo-Json -Depth 6
        exit 0
    }

    Write-Line 'Testing Lab'
    Write-Line
    foreach ($summary in $summaries) {
        Write-Line "$($summary.id)  $($summary.title)"
        Write-Line "  $($summary.description)"
        Write-Line "  tags: $((@($summary.tags) -join ', '))"
        Write-Line "  commands: $($summary.commandCount), manual checks: $($summary.manualCheckCount)"
        Write-Line
    }
    exit 0
}

if (-not ($recipes.PSObject.Properties.Name -contains $Recipe)) {
    Write-Error "Unknown recipe `"$Recipe`". Run `"npm run test:lab:list`" to see available recipes."
}

$selected = $recipes.$Recipe

if ($Json) {
    [pscustomobject]@{
        id = $Recipe
        title = $selected.title
        description = $selected.description
        tags = @($selected.tags)
        commands = @($selected.commands)
        manualChecks = @($selected.manualChecks)
    } | ConvertTo-Json -Depth 6
    exit 0
}

Write-Line "Testing Lab: $($selected.title)"
Write-Line $selected.description
Write-Line

if (@($selected.tags).Count -gt 0) {
    Write-Line "Tags: $((@($selected.tags) -join ', '))"
    Write-Line
}

Write-Line 'Automated commands'
$commandIndex = 0
foreach ($command in @($selected.commands)) {
    $commandIndex += 1
    Write-Line "$commandIndex. $command"
}
Write-Line

if (@($selected.manualChecks).Count -gt 0) {
    Write-Line 'Manual checks'
    $manualIndex = 0
    foreach ($manualCheck in @($selected.manualChecks)) {
        $manualIndex += 1
        Write-Line "$manualIndex. $manualCheck"
    }
    Write-Line
}

if ($DryRun) {
    Write-Line 'Dry run only. No commands were executed.'
    exit 0
}

foreach ($command in @($selected.commands)) {
    Write-Line "> $command"
    cmd /c $command
    if ($LASTEXITCODE -ne 0) {
        Write-Line
        Write-Line "Stopped after failure: $command"
        exit $LASTEXITCODE
    }
}

Write-Line
Write-Line "Recipe `"$Recipe`" completed successfully."
