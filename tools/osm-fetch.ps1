# Henter rå OSM-data fra Overpass og konverterer til data/*.js
# Brug: pwsh tools/osm-fetch.ps1            (henter begge kort)
param([string]$Raw = "$PSScriptRoot/../.osm-raw")
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Raw | Out-Null
$maps = @(
  @{ Name = 'hillerod'; S = 55.919; W = 12.29; N = 55.9445; E = 12.36 },
  @{ Name = 'allerod';  S = 55.864; W = 12.342; N = 55.878; E = 12.372 }
)
foreach ($m in $maps) {
  $inv = [cultureinfo]::InvariantCulture
  $bb = ($m.S, $m.W, $m.N, $m.E | ForEach-Object { $_.ToString($inv) }) -join ','
  $q = @"
[out:json][timeout:120];
(
 way["highway"]($bb); way["building"]($bb); way["landuse"]($bb); way["leisure"]($bb); way["natural"]($bb);
 way["waterway"]($bb); way["railway"]($bb); way["amenity"]($bb); way["man_made"="bridge"]($bb);
 relation["type"="multipolygon"]["natural"]($bb); relation["type"="multipolygon"]["landuse"]($bb);
 relation["type"="multipolygon"]["leisure"]($bb); relation["type"="multipolygon"]["building"]($bb);
 relation["type"="multipolygon"]["water"]($bb);
 node["natural"="tree"]($bb); node["amenity"~"bicycle_parking|cafe|fast_food|restaurant|pub|bar|police|hospital|bench"]($bb);
 node["shop"]($bb); node["railway"~"station|halt"]($bb);
);
out geom qt;
"@
  $file = Join-Path $Raw "$($m.Name).json"
  Write-Host "Henter $($m.Name)..."
  Invoke-WebRequest -Uri 'https://overpass-api.de/api/interpreter' -Method Post -Body @{ data = $q } -UserAgent 'small-theft-bicycle-map-builder/0.1' -OutFile $file -TimeoutSec 180
  & "$PSScriptRoot/osm-convert.ps1" -In $file -Out "$PSScriptRoot/../data/$($m.Name).js" -Name $m.Name -S $m.S -W $m.W -N $m.N -E $m.E
}
