param([Parameter(Mandatory=$true)][string]$ReleaseDirectory)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$releaseRoot=(Resolve-Path -LiteralPath $ReleaseDirectory).Path
$manifest=Get-Content -LiteralPath (Join-Path $releaseRoot 'RELEASE-MANIFEST.json') -Raw | ConvertFrom-Json
$archive=[IO.Compression.ZipFile]::OpenRead((Join-Path $releaseRoot 'UPLOAD-CONTENTS-TO-PUBLIC_HTML.zip'))
try {
  $entries=@($archive.Entries | Where-Object { -not $_.FullName.EndsWith('/') })
  if($entries.Count -ne $manifest.files.Count){throw 'ZIP file count differs from manifest.'}
  foreach($file in $manifest.files){
    $entry=$archive.GetEntry($file.path)
    if(-not $entry){throw "ZIP entry missing: $($file.path)"}
    $stream=$entry.Open();$hasher=[Security.Cryptography.SHA256]::Create()
    try{$actual=([BitConverter]::ToString($hasher.ComputeHash($stream))).Replace('-','').ToLowerInvariant()}finally{$stream.Dispose();$hasher.Dispose()}
    if($actual -ne $file.sha256){throw "ZIP checksum differs: $($file.path)"}
  }
  foreach($required in @('.htaccess','index.html','demo.html','demo.js','scene-worker.js','qr-worker.js','assets/generated/scene-geometry.bin','assets/photos/restaurant-1400.avif','robots.txt')){if(-not $archive.GetEntry($required)){throw "Required upload entry missing: $required"}}
  foreach($entry in $entries){if($entry.FullName -match '(^|/)(\.git|\.openai|node_modules|server|documentation|deployment|qa|screenshots)(/|$)|(^|/)(package(-lock)?\.json|_headers)$'){throw "Private or non-Hostinger file in upload ZIP: $($entry.FullName)"}}
  if($manifest.canonicalOrigin){if(-not $archive.GetEntry('sitemap.xml')){throw 'Configured release needs sitemap.xml'}}
  Write-Output "PASS upload ZIP contains $($entries.Count) verified files, hidden .htaccess, public assets and no private build/source folders."
}finally{$archive.Dispose()}

