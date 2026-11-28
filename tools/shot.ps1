# Tager et screenshot af spillet med headless Chrome (egen profil, så den ikke rammer en åben Chrome).
# Brug: pwsh tools/shot.ps1 -Query "start&klok=14" -Out shot.png [-W 1280 -H 720 -Ms 3000]
param([string]$Query = 'start', [Parameter(Mandatory)][string]$Out, [int]$W = 1280, [int]$H = 720, [int]$Ms = 3000, [string]$Page = 'index.html', [int]$WaitMs = 0, [switch]$Gpu)
$chrome = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$prof = Join-Path ([IO.Path]::GetTempPath()) ('stb-shot-' + [guid]::NewGuid())
$root = (Resolve-Path "$PSScriptRoot/..").Path -replace '\\', '/'
$url = "file:///$root/$Page" + ($(if ($Query) { "?$Query" } else { '' }))
$log = "$prof.log"
$argv = @('--headless=new', "--user-data-dir=$prof", '--no-first-run', '--enable-logging=stderr', '--v=0', "--window-size=$W,$H", "--screenshot=$Out")
if ($Ms -gt 0) { $argv += "--virtual-time-budget=$Ms" }   # -Ms 0: rigtig tid (til ydelsesmåling)
if ($WaitMs -gt 0) { $argv += "--timeout=$WaitMs" }
if (-not $Gpu) { $argv += '--disable-gpu' }
$argv += $url
$p = Start-Process -FilePath $chrome -ArgumentList $argv -PassThru -NoNewWindow -RedirectStandardError $log
if (-not $p.WaitForExit(120000)) { Stop-Process -Id $p.Id -Force; Write-Host 'TIMEOUT' }
Get-Content $log -ErrorAction SilentlyContinue | Select-String 'CONSOLE|Uncaught' | ForEach-Object { $_.Line -replace '^.*?CONSOLE', 'CONSOLE' }
Remove-Item $prof, $log -Recurse -Force -ErrorAction SilentlyContinue
if (Test-Path $Out) { "OK $Out" } else { 'INGEN BILLEDE' }
