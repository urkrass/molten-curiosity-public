<#
Example only. This script does not run automatically and is not wired into
package.json.

It shows how a developer could invoke Codex with the repo-local
graph-security-loop skill prompt. Review the prompt and local environment first.
#>

param(
  [string]$Target = "atomic_move_inventory actor authorization",
  [string]$Goal = "Ensure caller-supplied actor IDs cannot grant authority.",
  [string]$AllowedFiles = "supabase/migrations/, tests/rls_verification.test.js",
  [string]$ForbiddenFiles = "src/components/, src/context/, production/staging databases",
  [switch]$AllowImplementation,
  [int]$MaxRepairAttempts = 2
)

$implementation = if ($AllowImplementation) { "Yes" } else { "No" }

$prompt = @"
Use `$graph-security-loop.

Target:
$Target

Goal:
$Goal

Allowed files/areas:
$AllowedFiles

Forbidden files/areas:
$ForbiddenFiles

Implementation allowed:
$implementation

Maximum repair attempts:
$MaxRepairAttempts
"@

Write-Host "Example Codex prompt:"
Write-Host $prompt
Write-Host ""
Write-Host "To run manually after review:"
Write-Host "codex exec -- `"$prompt`""
