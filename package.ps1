$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force out | Out-Null
$included = @('src', 'tests', 'docs', 'verification', 'build.ps1', 'run.ps1', 'package.ps1', 'config.example.txt', '.gitignore')
$included += @(Get-ChildItem -File -Filter *.md | ForEach-Object Name)
Compress-Archive -Path $included -DestinationPath out/hellocommunity-java-backend.zip -Force
Write-Output 'Created out/hellocommunity-java-backend.zip (source snapshot; excludes config.txt, data and build outputs).'
