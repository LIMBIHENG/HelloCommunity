param([switch]$Web)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& "$PSScriptRoot/build.ps1"
$runtime = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/java.exe' } elseif (Test-Path 'C:\Program Files\Java\jdk-27\bin\java.exe') { 'C:\Program Files\Java\jdk-27\bin\java.exe' } else { 'java' }
if ($Web) { & $runtime -cp build/classes hellocommunity.Main --web } else { & $runtime -cp build/classes hellocommunity.Main }
