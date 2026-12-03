param([switch]$Test)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$jdk = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin' } elseif (Test-Path 'C:\Program Files\Java\jdk-27\bin\javac.exe') { 'C:\Program Files\Java\jdk-27\bin' } else { '' }
$compiler = if ($jdk) { Join-Path $jdk 'javac.exe' } else { 'javac' }
$runtime = if ($jdk) { Join-Path $jdk 'java.exe' } else { 'java' }
New-Item -ItemType Directory -Force build/classes | Out-Null
$sources = @(Get-ChildItem src -Filter *.java -Recurse | ForEach-Object FullName)
if ($Test) { $sources += @(Get-ChildItem tests -Filter *.java -Recurse | ForEach-Object FullName) }
& $compiler --release 17 -encoding UTF-8 -Xlint:all -d build/classes @sources
if ($LASTEXITCODE -ne 0) { throw 'Java compilation failed' }
if ($Test) {
    & $runtime -ea -cp build/classes hellocommunity.CoreTests
    if ($LASTEXITCODE -ne 0) { throw 'Core tests failed' }
    & $runtime -ea -cp build/classes hellocommunity.WebAppTests
    if ($LASTEXITCODE -ne 0) { throw 'Web app tests failed' }
    Write-Host 'Provider integration draft remains pending: tests/pending/README.md'
}
