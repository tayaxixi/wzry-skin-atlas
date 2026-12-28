# One-command APK build for 王者皮肤图鉴
# Uses the portable JDK / Android SDK / Gradle under ~/.workbuddy/android-build-tools
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $env:USERPROFILE '.workbuddy\android-build-tools'
$env:JAVA_HOME = Join-Path $tools 'jdk21'
$env:ANDROID_HOME = Join-Path $tools 'sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = Join-Path $tools 'gradle-home'

Push-Location $root
try {
    Write-Host '[1/3] Copying web assets into Android project...'
    & npx cap copy android
    if ($LASTEXITCODE -ne 0) { throw 'cap copy failed' }

    Write-Host '[2/3] Building release APK...'
    & (Join-Path $tools 'gradle-8.11.1\bin\gradle.bat') `
        -I (Join-Path $tools 'init.gradle') `
        -p (Join-Path $root 'android') `
        assembleRelease --no-daemon --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'gradle assembleRelease failed' }

    Write-Host '[3/3] Copying APK to dist...'
    $gradleFile = Get-Content (Join-Path $root 'android\app\build.gradle') -Raw
    $ver = [regex]::Match($gradleFile, 'versionName\s+"([^"]+)"').Groups[1].Value
    if (-not $ver) { $ver = '1.0' }
    $apk = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
    if (-not (Test-Path $apk)) { throw "APK not found: $apk" }
    $dist = Join-Path $root 'dist'
    New-Item -ItemType Directory -Force -Path $dist | Out-Null
    $out = Join-Path $dist "王者荣耀皮肤图鉴-v$ver.apk"
    Copy-Item $apk $out -Force
    $size = [math]::Round((Get-Item $out).Length / 1MB, 2)
    Write-Host "DONE: $out ($size MB)"
}
finally {
    Pop-Location
}
