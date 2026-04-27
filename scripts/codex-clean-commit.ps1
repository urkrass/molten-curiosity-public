param(
  [string]$TargetGroup,
  [switch]$DryRun,
  [switch]$CommitAll
)

$ErrorActionPreference = "Stop"

$rg = Get-Command rg -ErrorAction SilentlyContinue
if (-not $rg) {
  Write-Host "ripgrep is optional but not installed. Install with: winget install BurntSushi.ripgrep.MSVC"
  Write-Host "Continuing with git grep / Select-String fallback instructions."
}

$codex = Get-Command codex -ErrorAction SilentlyContinue
if (-not $codex) {
  Write-Host "Codex CLI was not found on PATH."
  Write-Host "Install or expose the codex CLI, then run this script again."
  Write-Host "You can still invoke the skill manually with: `$clean-commit-orchestrator"
  exit 1
}

if ($DryRun -and $CommitAll) {
  Write-Host "Use either -DryRun or -CommitAll, not both."
  exit 1
}

$codexCommand = $codex.Path
if (-not $codexCommand) {
  $codexCommand = $codex.Source
}

$mode = "CommitOne"
if ($DryRun) {
  $mode = "DryRun"
}
if ($CommitAll) {
  $mode = "CommitAll"
}

$targetText = "(auto-select)"
if ($TargetGroup) {
  $targetText = $TargetGroup
}

$prompt = @"
`$clean-commit-orchestrator

Target group:
$targetText

Mode:
$mode

Rules:
- Do not push.
- Commit one clean group only unless CommitAll is explicitly passed.
- In DryRun mode, inspect and report the selected group but do not stage or commit.
- Do not require rg/ripgrep. Prefer git grep, PowerShell Select-String, or node-based file scanning.
- If rg is missing, say: ripgrep is optional but not installed. Install with: winget install BurntSushi.ripgrep.MSVC
- Then continue with git grep or Select-String fallback.
"@

& $codexCommand exec $prompt
