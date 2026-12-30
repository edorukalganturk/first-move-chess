# ChessMahal Android — bundled offline edition

Application ID: `com.chessmahal.app`
Version: `1.2.0` / version code `4`
Minimum Android: 7.0 / API 24. Target: Android 16 / API 36.

The game is compiled into the APK and loaded by Android System WebView through `WebViewAssetLoader` at `https://appassets.androidplatform.net/index.html`. This origin is served from `assets/www/` inside the installed package, not from a website. There is no Trusted Web Activity, browser-provider dependency or first-visit cache requirement. Website changes do not automatically replace bundled lessons; ship an app update for content changes.

All 200 opening variations, five languages, fonts, piece art, palace backgrounds and gate art are packaged. A fresh installation can open the gate and study without an account or internet. Guest progress is stored on the device. On the first account sign-in, existing unclaimed local progress is imported using the existing account migration rules; it is never silently copied into a second user's account. Previously signed-in users can continue with their cached account progress offline. Their pending changes are saved in IndexedDB and sent when connectivity returns.

## Google sign-in and cloud progress

Google sign-in uses Android Credential Manager's explicit Google account selector. A Google ID token is returned only to the main local game document through an origin-restricted WebMessage listener. Firebase's `signInWithCredential` exchanges it for the same Firebase account used on the website. No Google password page is embedded in WebView. The bridge cannot be called from remote origins or subframes. Tokens are not logged or placed in URLs.

Register the Android app in the **existing** Firebase project `chessmahal-ff8ba`:

- Package: `com.chessmahal.app`
- Local signed APK SHA-1: `3B:67:87:B5:20:AF:7A:3D:43:F4:EA:45:64:64:ED:D4:01:A1:F3:DE`
- SHA-256: `8B:5C:93:83:23:34:8D:66:62:56:91:5F:78:11:76:4E:E9:EF:2F:4B:54:D2:A1:8B:3A:B3:D6:74:22:B1:55:6F`

Google is already enabled for the web application. The existing web OAuth client ID is read into ignored `private/google-client.properties`; public Firebase client configuration is in ignored `private/firebase-web-config.json`. Neither is a server secret. Native Firebase SDK setup / google-services plugin is unnecessary because account exchange and Firestore use the bundled Firebase JS SDK.

Google sign-in and real cross-device restoration on Android must be checked after the Android registration is complete. The local offline tests do not establish that this external OAuth registration is correct. Google Play App Signing uses another certificate: add the Play **app signing SHA-1** in Firebase before testing a Play-distributed build.

Focus, Mahal Seals, expeditions and weekly leagues use the existing production API over a native HTTPS POST bridge. Only `/api/journey` and `/api/account/welcome` are allowed, at the fixed ChessMahal production origin. The bridge sends the Firebase ID token in the Authorization header, preserves HTTP status, disallows redirects and never exposes arbitrary URLs. These server features require connectivity and account sign-in. Android guest users see a sign-in prompt and can continue free lessons without a simulated wallet.

Online source/news links open externally. Web Analytics remains restricted to the existing website hostname; APK usage is not silently counted as website visits. Phone push reminders remain parked. See the [Turkish Firebase registration guide](../docs/android-firebase-setup-tr.md) for the remaining account setup.

## Build and audit

Use the installed JDK 17, SDK platform 36, Build Tools 36.1.0 and Gradle 8.13. Existing SDK licenses must already be accepted. The scripts do not accept terms, enable Android debugging or change BlueStacks settings.

```powershell
# Only needed to initialize the existing public web client configuration:
node scripts/android/configure-firebase.mjs
./scripts/android/build.ps1 -AndroidSdkPath 'YOUR_SDK_PATH' -JdkPath 'YOUR_JDK_PATH' -GradlePath 'YOUR_GRADLE_BAT'
node scripts/android/check-offline-game.mjs
# Set JAVA_HOME and ANDROID_SDK_ROOT to the installed tools before audit:
node scripts/android/audit.mjs
```

The build packages the web assets and runs Android lint plus twelve Robolectric tests covering Android 9, 11 and 14, local-origin startup and API route restrictions. Checked temporary ASCII junctions avoid Windows toolchain path issues. Unit-test host locale is English because Conscrypt's Windows library lookup mishandles Turkish lowercase. This does not change the game's language.

`check-offline-game.mjs` loads the exact packaged web assets with all network access disabled, starting with an empty profile. It exercises the gate, a white lesson (e4 / automatic e5), a black lesson (automatic e4 / c5 / automatic Nf3), language chunks, mobile view and restoring the saved move after reload. It also removes newer JavaScript built-ins to exercise older-WebView compatibility. Its screenshots are headless package-content tests, not phone or emulator screenshots.

`audit.mjs` validates APK/AAB signatures, package/version/permissions, alignment, absence of the TWA launcher, and checks every bundled asset's size and SHA-256 **inside the APK**, as well as the startup and offline smoke reports. Reports and artifacts are under `builds/android/`.

## Signing and release

Preserve `private/chessmahal-upload.jks` and `private/signing.properties`; the same signing key permits updates over earlier APKs. Never upload these private files. `upload-certificate.pem` is public. Website assetlinks are no longer needed to launch this bundled edition; the older live association is left untouched.

Outputs:

- `builds/android/ChessMahal-1.2.0-release.apk`: signed installation package.
- `builds/android/ChessMahal-1.2.0-release.aab`: signed Play Console bundle.
- `builds/android/build-report.json`: verification and remaining external test requirements.

No Play Console submission is performed. Test Google sign-in on a real Android device, then confirm another device restores the same lesson and move before a public Play release. Producing an AAB does not establish store acceptance.
