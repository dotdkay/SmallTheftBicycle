# Konverterer rå Overpass-JSON (out geom) til spillets kompakte kortformat.
# Output er en .js-fil (window.MAPDATA[navn] = {...}), så spillet også kan åbnes direkte fra disk.
# Brug: pwsh tools/osm-convert.ps1 -In raw.json -Out data/hillerod.js -Name hillerod -S 55.919 -W 12.29 -N 55.9445 -E 12.36
# Rå data hentes med tools/osm-fetch.ps1.
param(
  [Parameter(Mandatory)] [string]$In,
  [Parameter(Mandatory)] [string]$Out,
  [Parameter(Mandatory)] [string]$Name,
  [Parameter(Mandatory)] [double]$S, [Parameter(Mandatory)] [double]$W,
  [Parameter(Mandatory)] [double]$N, [Parameter(Mandatory)] [double]$E
)
$ErrorActionPreference = 'Stop'
$inv = [cultureinfo]::InvariantCulture
$lat0 = $N; $lon0 = $W
$kx = [math]::Cos(($S + $N) / 2 * [math]::PI / 180) * 111320.0
$ky = 110540.0
function Fmt([double]$v) { [math]::Round($v, 1).ToString('0.#', $inv) }
function Geo($geom) {
  $parts = foreach ($p in $geom) { if ($null -ne $p) { (Fmt (($p.lon - $lon0) * $kx)) + ',' + (Fmt (($lat0 - $p.lat) * $ky)) } }
  '[' + ($parts -join ',') + ']'
}
function Esc([string]$s) { if (-not $s) { return '' } ($s -replace '\\', '\\' -replace '"', '\"') }

# Klassifikation: returnerer [type, kind] eller $null
function Classify($t) {
  if ($t.building -or $t.'building:part') { return @('b', ($(if ($t.building) { $t.building } else { 'part' }))) }
  if ($t.highway) { return @('h', $t.highway) }
  if ($t.railway) { return @('r', $t.railway) }
  if ($t.waterway) { return @('ww', $t.waterway) }
  if ($t.natural -in 'water', 'wood', 'scrub', 'grassland', 'wetland', 'heath', 'tree_row') { return @('a', ('natural:' + $t.natural)) }
  if ($t.landuse) { return @('a', ('landuse:' + $t.landuse)) }
  if ($t.leisure) { return @('a', ('leisure:' + $t.leisure)) }
  if ($t.amenity -in 'parking', 'bicycle_parking', 'school', 'kindergarten', 'hospital', 'place_of_worship', 'grave_yard') { return @('a', ('amenity:' + $t.amenity)) }
  if ($t.man_made -eq 'bridge') { return @('a', 'bridge') }
  if ($t.place -eq 'square' -or $t.area -eq 'yes' -and $t.highway) { return @('a', 'square') }
  return $null
}
function Extra($t) {
  $x = @()
  if ($t.name) { $x += '"n":"' + (Esc $t.name) + '"' }
  if ($t.'building:levels') { $lv = 0.0; if ([double]::TryParse(($t.'building:levels' -split '[;,]')[0], [Globalization.NumberStyles]::Float, $inv, [ref]$lv)) { $x += '"lv":' + $lv.ToString($inv) } }
  if ($t.height) { $hv = 0.0; if ([double]::TryParse(($t.height -replace '[^0-9.]', ''), [Globalization.NumberStyles]::Float, $inv, [ref]$hv)) { $x += '"hm":' + $hv.ToString($inv) } }
  if ($t.bridge -and $t.bridge -ne 'no') { $x += '"br":1' }
  if ($t.tunnel -and $t.tunnel -ne 'no') { $x += '"tu":1' }
  if ($t.area -eq 'yes') { $x += '"ar":1' }
  if ($t.oneway -eq 'yes') { $x += '"ow":1' }
  if ($t.layer) { $x += '"ly":"' + (Esc $t.layer) + '"' }
  if ($t.historic) { $x += '"hi":"' + (Esc $t.historic) + '"' }
  if ($t.amenity) { $x += '"am":"' + (Esc $t.amenity) + '"' }
  if ($t.shop) { $x += '"sh":"' + (Esc $t.shop) + '"' }
  if ($t.service) { $x += '"sv":"' + (Esc $t.service) + '"' }
  if ($t.lanes) { $x += '"la":"' + (Esc $t.lanes) + '"' }
  if ($t.'roof:shape') { $x += '"rs":"' + (Esc $t.'roof:shape') + '"' }
  if ($t.'building:colour') { $x += '"bc":"' + (Esc $t.'building:colour') + '"' }
  if ($t.'roof:colour') { $x += '"rc":"' + (Esc $t.'roof:colour') + '"' }
  if ($x.Count) { ',' + ($x -join ',') } else { '' }
}

$raw = Get-Content $In -Raw | ConvertFrom-Json
$items = [System.Collections.Generic.List[string]]::new()
$nodes = [System.Collections.Generic.List[string]]::new()
foreach ($el in $raw.elements) {
  $t = $el.tags
  if ($el.type -eq 'node') {
    if (-not $t) { continue }
    $k = $null
    if ($t.natural -eq 'tree') { $k = 'tree' }
    elseif ($t.amenity -eq 'bicycle_parking') { $k = 'bp' }
    elseif ($t.amenity -eq 'bench') { $k = 'bench' }
    elseif ($t.railway -in 'station', 'halt') { $k = 'station' }
    elseif ($t.shop) { $k = 'shop' }
    elseif ($t.amenity) { $k = 'amenity' }
    if (-not $k) { continue }
    $x = ($el.lon - $lon0) * $kx; $y = ($lat0 - $el.lat) * $ky
    $nodes.Add('{"k":"' + $k + '","x":' + (Fmt $x) + ',"y":' + (Fmt $y) + (Extra $t) + '}')
    continue
  }
  if (-not $t) { continue }
  $c = Classify $t
  if (-not $c) { continue }
  if ($el.type -eq 'way') {
    if (-not $el.geometry) { continue }
    $items.Add('{"t":"' + $c[0] + '","k":"' + (Esc $c[1]) + '","g":' + (Geo $el.geometry) + (Extra $t) + '}')
  }
  elseif ($el.type -eq 'relation') {
    $outer = @(); $inner = @()
    foreach ($m in $el.members) {
      if ($m.type -ne 'way' -or -not $m.geometry) { continue }
      if ($m.role -eq 'inner') { $inner += (Geo $m.geometry) } else { $outer += (Geo $m.geometry) }
    }
    if (-not $outer.Count) { continue }
    $items.Add('{"t":"' + $c[0] + '","k":"' + (Esc $c[1]) + '","mp":1,"o":[' + ($outer -join ',') + '],"i":[' + ($inner -join ',') + ']' + (Extra $t) + '}')
  }
}
$wM = Fmt (($E - $W) * $kx); $hM = Fmt (($N - $S) * $ky)
$json = '{"bbox":[' + (@($S, $W, $N, $E | ForEach-Object { $_.ToString($inv) }) -join ',') + '],"size":[' + $wM + ',' + $hM + '],' +
  '"attribution":"© OpenStreetMap contributors (ODbL)","items":[' + ($items -join ",`n") + '],"nodes":[' + ($nodes -join ",`n") + ']}'
$dir = Split-Path $Out -Parent; if ($dir) { New-Item -ItemType Directory -Force $dir | Out-Null }
$js = "window.MAPDATA=window.MAPDATA||{};window.MAPDATA['$Name']=" + $json + ";"
[IO.File]::WriteAllText($Out, $js, [Text.UTF8Encoding]::new($false))
"{0}: {1} items, {2} nodes, {3:N0} bytes, {4} x {5} m" -f $Out, $items.Count, $nodes.Count, (Get-Item $Out).Length, $wM, $hM
