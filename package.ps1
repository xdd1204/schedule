Set-Location $PSScriptRoot
$ErrorActionPreference='Stop'
$tools='D:\matlabcode\android-sdk\build-tools\35.0.0'
python package.py
if($LASTEXITCODE){throw 'Packaging failed'}
& "$tools\zipalign.exe" -f -p 4 build\unsigned.apk build\aligned.apk
if($LASTEXITCODE){throw 'Alignment failed'}
$apk='我的课程表-1.7.1.apk'
& "$tools\apksigner.bat" sign --ks "$HOME\.android\debug.keystore" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --v4-signing-enabled false --out $apk build\aligned.apk
if($LASTEXITCODE){throw 'Signing failed'}
& "$tools\apksigner.bat" verify --verbose --print-certs $apk
if($LASTEXITCODE){throw 'Verification failed'}
& "$tools\aapt2.exe" dump badging $apk | Select-Object -First 3
