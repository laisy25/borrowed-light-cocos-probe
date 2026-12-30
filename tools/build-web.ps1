param(
    [string]$Project = (Join-Path (Split-Path -Parent $PSScriptRoot) 'cocos-probe'),
    [string]$LogDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'evidence')
)
$ErrorActionPreference = 'Stop'
$creator = 'C:\tools\cocos\3.8.8\CocosCreator.exe'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$env:ELECTRON_RUN_AS_NODE = $null
foreach ($name in @('HTTP_PROXY','HTTPS_PROXY','NO_PROXY','ALL_PROXY','http_proxy','https_proxy','no_proxy','all_proxy')) {
    Remove-Item -Path ("Env:" + $name) -ErrorAction SilentlyContinue
}
$stdout = Join-Path $LogDir 'cocos-build-stdout.txt'
$stderr = Join-Path $LogDir 'cocos-build-stderr.txt'
$args = @('--project', $Project, '--build', 'platform=web-mobile;debug=false;buildPath=project://build;outputName=web-mobile')
$process = Start-Process -FilePath $creator -ArgumentList $args -PassThru -Wait -RedirectStandardOutput $stdout -RedirectStandardError $stderr
Write-Output ("exit code: " + $process.ExitCode)
if ($process.ExitCode -ne 36 -and $process.ExitCode -ne 0) { throw "Cocos build failed: $($process.ExitCode)" }
Push-Location (Split-Path -Parent $PSScriptRoot)
try { & node (Join-Path $PSScriptRoot 'postbuild.mjs') } finally { Pop-Location }
