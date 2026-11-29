<#
Runs news-extractor batches with Codex CLI, several in parallel, one Codex process per batch.
Each process follows agents/news-extractor/AGENT.md steps 3-4 for exactly one batch:
it writes the output, validates it and retries rejects once. It does NOT run git or merge.
The caller merges and commits afterwards (AGENT.md steps 4-5).

Usage (repo root):
  agents\news-extractor\run_codex.ps1 -Batches 4,5
  agents\news-extractor\run_codex.ps1 -From 4 -To 200 -Parallel 6
Options: -Model gpt-6-luna -Effort medium -Codex <path to codex.exe>
Logs: data\processed\extracted\logs\batch_NNN.log (last message of each Codex run).
#>
param(
    [int[]]$Batches,
    [int]$From = 0,
    [int]$To = -1,
    [int]$Parallel = 4,
    [string]$Model = 'gpt-6-luna',
    [string]$Effort = 'medium',
    [string]$Codex = ''
)
$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $root

if (-not $Codex) {
    $cmd = Get-Command codex -ErrorAction SilentlyContinue
    if ($cmd) { $Codex = $cmd.Source }
    else {
        $found = Get-ChildItem "$env:USERPROFILE\.codex\packages" -Recurse -Filter 'codex.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($found) { $Codex = $found.FullName } else { throw 'codex.exe not found; pass -Codex <path>' }
    }
}

if (-not $Batches) {
    if ($To -lt $From) { throw 'Give -Batches or -From/-To' }
    $Batches = $From..$To
}

$inDir = 'data\processed\extraction_input'
$outDir = 'data\processed\extracted\batches'
$logDir = 'data\processed\extracted\logs'
New-Item -ItemType Directory -Force $outDir, $logDir | Out-Null

# Skip batches that have no input or already have an output.
$todo = @()
foreach ($b in $Batches) {
    $n = '{0:D3}' -f $b
    if ((Test-Path "$inDir\batch_$n.jsonl") -and -not (Test-Path "$outDir\batch_$n.jsonl")) { $todo += $n }
}
Write-Host "Batches to run: $($todo.Count) with $Model ($Effort), $Parallel in parallel"

$prompt = @'
You are the news-extractor for this repository. Read AGENTS.md, CLAUDE.md, agents/news-extractor/AGENT.md and docs/extraction-schema.md in full before writing anything.

Process exactly ONE batch: BATCH_ID.
- Input: data/processed/extraction_input/batch_BATCH_ID.jsonl
- Output: data/processed/extracted/batches/batch_BATCH_ID.jsonl

Do AGENT.md step 3 (extract) and step 4 (validate; re-extract rejected records once) for this batch only:
- Read every input line yourself and write exactly one JSON object per input line, in the same order, following docs/extraction-schema.md exactly. Every rule there applies, especially:
  - evidence spans copied character-for-character from the given title/summary/full_text, with the same case
  - null when the text does not say it; no guessing
  - is_crime_incident=false with a not_crime_reason for accidents without a case, speeches, statistics, court scheduling, and events outside Telangana
  - opinion, analysis or explainer pieces about a case ("How X's arrest changes...", "Why X was arrested") are not new incidents: is_crime_incident=false
  - in_telangana describes where the crime happened: a Telangana resident arrested in Telangana for a case about events elsewhere (e.g. the Delhi excise policy case) is in_telangana=false; apply this the same way every time
  - no names of sexual-offence victims or minors
- Then run: .venv\Scripts\python scripts/validate_extraction.py validate data/processed/extracted/batches/batch_BATCH_ID.jsonl
- If records are rejected, re-read those articles and re-extract only those records once, honestly. Never alter a record just to pass the validator; if it still fails, leave it.

Do NOT run git, do NOT run the merge command, and do NOT edit any file other than the output file.
Finish with the final validator output line.
'@

$running = @()
foreach ($n in $todo) {
    while (@($running | Where-Object { -not $_.HasExited }).Count -ge $Parallel) { Start-Sleep -Seconds 5 }
    $promptFile = "$logDir\batch_$n.prompt.txt"
    # Re-check just before starting: another runner may have finished it or be running it (prompt written < 20 min ago).
    if (Test-Path "$outDir\batch_$n.jsonl") { Write-Host "skip batch $n (output exists)"; continue }
    if ((Test-Path $promptFile) -and ((Get-Date) - (Get-Item $promptFile).LastWriteTime).TotalMinutes -lt 20) {
        Write-Host "skip batch $n (in progress elsewhere)"; continue
    }
    Set-Content -Path $promptFile -Value $prompt.Replace('BATCH_ID', $n) -Encoding UTF8
    $log = "$logDir\batch_$n.log"
    # Prompt is passed on stdin ("-") so no argument quoting issues.
    $argList = "exec -m $Model -c model_reasoning_effort=$Effort -s workspace-write --skip-git-repo-check -C `"$root`" -o `"$log`" -"
    $running += Start-Process -FilePath $Codex -ArgumentList $argList -NoNewWindow -PassThru `
        -RedirectStandardInput $promptFile `
        -RedirectStandardOutput "$logDir\batch_$n.stdout.txt" -RedirectStandardError "$logDir\batch_$n.stderr.txt"
    Write-Host "started batch $n"
}
$running | ForEach-Object { $_.WaitForExit() }
Write-Host 'All Codex runs finished. Next: validate all, merge, spot-check, commit (AGENT.md steps 4-5).'
