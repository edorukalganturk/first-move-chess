[CmdletBinding()]
param(
    [string]$AndroidSdkPath = '',
    [string]$JdkPath = '',
    [string]$GradlePath = '',
    [string]$GradleCachePath = ''
)
$ErrorActionPreference = 'Stop'
$taskRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$taskAndroid = Join-Path $taskRoot 'android'
if (-not $AndroidSdkPath) { $AndroidSdkPath = $env:ANDROID_SDK_ROOT }
if (-not $JdkPath) { $JdkPath = $env:JAVA_HOME }
if (-not $GradlePath) {
    $GradlePath = Join-Path $taskAndroid 'gradlew.bat'
    if (-not (Test-Path -LiteralPath $GradlePath)) { $GradlePath = Join-Path $taskRoot '.android-tools/gradle-8.13/bin/gradle.bat' }
}
foreach ($file in @((Join-Path $JdkPath 'bin/java.exe'), (Join-Path $AndroidSdkPath 'platforms/android-36/android.jar'), (Join-Path $AndroidSdkPath 'build-tools/36.1.0/apksigner.bat'), $GradlePath)) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Required build tool missing: $file" }
}
# Use the installed SDK and existing accepted licenses. Never accept SDK terms automatically.
$env:JAVA_HOME = [IO.Path]::GetFullPath($JdkPath)
$taskInstalledSdk = [IO.Path]::GetFullPath($AndroidSdkPath)
# Some Android native tools still mishandle non-ASCII SDK paths on Windows.
$taskSdkAlias = Join-Path ([IO.Path]::GetTempPath()) 'chessmahal-android-sdk'
if (-not (Test-Path -LiteralPath $taskSdkAlias)) {
    New-Item -ItemType Junction -Path $taskSdkAlias -Target $taskInstalledSdk | Out-Null
}
$taskAliasItem = Get-Item -LiteralPath $taskSdkAlias
if ($taskAliasItem.LinkType -ne 'Junction' -or [IO.Path]::GetFullPath($taskAliasItem.Target) -ne $taskInstalledSdk) {
    throw 'The temporary SDK alias already points elsewhere. Choose a different alias before building.'
}
$env:ANDROID_SDK_ROOT = $taskSdkAlias
$taskProjectAlias = Join-Path ([IO.Path]::GetTempPath()) 'chessmahal-android-release-120'
if (-not (Test-Path -LiteralPath $taskProjectAlias)) {
    New-Item -ItemType Junction -Path $taskProjectAlias -Target $taskRoot | Out-Null
}
$taskProjectAliasItem = Get-Item -LiteralPath $taskProjectAlias
if ($taskProjectAliasItem.LinkType -ne 'Junction' -or [IO.Path]::GetFullPath($taskProjectAliasItem.Target) -ne $taskRoot) {
    throw 'The temporary project alias points elsewhere.'
}
$env:ANDROID_USER_HOME = Join-Path $taskProjectAlias '.android-tools/android-user'
if ($GradleCachePath) {
    $taskGradleCache = [IO.Path]::GetFullPath($GradleCachePath)
    $taskGradleCacheAlias = Join-Path ([IO.Path]::GetTempPath()) 'chessmahal-release-gradle-cache'
    if (-not (Test-Path -LiteralPath $taskGradleCacheAlias)) {
        New-Item -ItemType Junction -Path $taskGradleCacheAlias -Target $taskGradleCache | Out-Null
    }
    $taskGradleCacheItem = Get-Item -LiteralPath $taskGradleCacheAlias
    if ($taskGradleCacheItem.LinkType -ne 'Junction' -or [IO.Path]::GetFullPath($taskGradleCacheItem.Target) -ne $taskGradleCache) { throw 'The Gradle cache alias points elsewhere.' }
    $env:GRADLE_USER_HOME = $taskGradleCacheAlias
} else {
    $env:GRADLE_USER_HOME = Join-Path $taskProjectAlias '.android-tools/gradle-user'
}
[IO.File]::WriteAllText((Join-Path $taskAndroid 'local.properties'), ('sdk.dir=' + $env:ANDROID_SDK_ROOT.Replace('\','/').Replace(':','\:') + "`n"), [Text.UTF8Encoding]::new($false))
& node (Join-Path $PSScriptRoot 'prepare-signing.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Release signing preparation failed.' }
& node (Join-Path $PSScriptRoot 'package-web.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Offline game packaging failed.' }
& $GradlePath -p (Join-Path $taskProjectAlias 'android') --no-daemon --console=plain assembleRelease bundleRelease lintRelease testReleaseUnitTest
if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
$taskBuilds = Join-Path $taskRoot 'builds/android'
New-Item -ItemType Directory -Force -Path $taskBuilds | Out-Null
$taskGradle = Get-Content -LiteralPath (Join-Path $taskAndroid 'app/build.gradle') -Raw
$taskVersion = [regex]::Match($taskGradle, "versionName '([0-9.]+)'").Groups[1].Value
if (-not $taskVersion) { throw 'Missing Android versionName.' }
$taskApk = Join-Path $taskBuilds "ChessMahal-$taskVersion-release.apk"
$taskAab = Join-Path $taskBuilds "ChessMahal-$taskVersion-release.aab"
Copy-Item -LiteralPath (Join-Path $taskAndroid 'app/build/outputs/apk/release/app-release.apk') -Destination $taskApk
Copy-Item -LiteralPath (Join-Path $taskAndroid 'app/build/outputs/bundle/release/app-release.aab') -Destination $taskAab
& (Join-Path $AndroidSdkPath 'build-tools/36.1.0/apksigner.bat') verify --verbose --print-certs $taskApk
if ($LASTEXITCODE -ne 0) { throw 'APK signature check failed.' }
& (Join-Path $AndroidSdkPath 'build-tools/36.1.0/zipalign.exe') -c -P 16 4 $taskApk
if ($LASTEXITCODE -ne 0) { throw 'APK alignment check failed.' }
Get-FileHash -LiteralPath $taskApk,$taskAab -Algorithm SHA256 | Format-List
