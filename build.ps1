$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:TEMP=$env:TMP=(New-Item -Force -ItemType Directory .\build\temp).FullName
& D:\matlabcode\gradle-8.11.1\bin\gradle.bat --offline --no-daemon --max-workers=3 :app:assembleRelease
if($LASTEXITCODE){throw 'Build failed'}
$apk='app\build\outputs\apk\release\app-release.apk'
& D:\matlabcode\android-sdk\build-tools\35.0.0\apksigner.bat verify --verbose --print-certs $apk
if($LASTEXITCODE){throw 'Signature failed'}
Copy-Item $apk '我的课程表-1.7.1.apk' -Force
