param([Parameter(Mandatory=$true)][string]$SourceDirectory,[Parameter(Mandatory=$true)][string]$DestinationZip)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sourceRoot=(Resolve-Path -LiteralPath $SourceDirectory).Path.TrimEnd('\')
$archivePath=[IO.Path]::GetFullPath($DestinationZip)
if($archivePath.StartsWith($sourceRoot+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'ZIP must be outside its source directory.'}
if(Test-Path -LiteralPath $archivePath){throw 'Refusing to overwrite an existing release ZIP.'}
$archive=[IO.Compression.ZipFile]::Open($archivePath,[IO.Compression.ZipArchiveMode]::Create)
try {
  foreach($file in Get-ChildItem -LiteralPath $sourceRoot -File -Recurse -Force){
    $entryName=$file.FullName.Substring($sourceRoot.Length+1).Replace('\','/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$entryName,[IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
}finally{$archive.Dispose()}
Write-Output 'Created upload ZIP with portable forward-slash entries and hidden configuration files.'

