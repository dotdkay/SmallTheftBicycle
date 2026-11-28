# Måler billedrate i en rigtig (ikke-headless) Chrome med GPU, i en separat profil og et vindue uden for skærmen.
# Brug: pwsh tools/fpstest.ps1 [-Query "start&klok=22&regn&sted=arkaden"] [-W 1920 -H 1080]
param([string]$Query = 'start&klok=12&sted=arkaden', [int]$W = 1920, [int]$H = 1080, [int]$Seconds = 12)
$chrome = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$prof = Join-Path ([IO.Path]::GetTempPath()) ('stb-fps-' + [guid]::NewGuid())
$root = (Resolve-Path "$PSScriptRoot/..").Path -replace '\\', '/'
$url = "file:///$root/index.html?$Query&fpstest"
$log = "$prof.log"
$argv = @("--user-data-dir=$prof", '--no-first-run', '--no-default-browser-check', '--enable-logging=stderr', '--v=0',
  "--window-size=$W,$H", '--window-position=-4000,0', '--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', "--app=$url")
$p = Start-Process -FilePath $chrome -ArgumentList $argv -PassThru -RedirectStandardError $log
Start-Sleep -Seconds $Seconds
Get-CimInstance Win32_Process -Filter "name='chrome.exe'" | Where-Object { $_.CommandLine -like "*$prof*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500
$out = Get-Content $log -ErrorAction SilentlyContinue | Select-String 'FPSTEST|Uncaught' | ForEach-Object { $_.Line -replace '^.*?CONSOLE:\d+\] ', '' -replace ', source:.*$', '' }
Remove-Item $prof, $log -Recurse -Force -ErrorAction SilentlyContinue
if ($out) { $out } else { 'Ingen måling (vinduet nåede måske ikke at starte)' }
