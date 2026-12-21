# Check an AppsFlyer install in Amplitude

This Android Kotlin sample compares a V2 install postback with a single direct Amplitude event. It simulates one signed-in user in one foreground session. Keep it out of production.

## Build locally

Use JDK 17, Gradle 9.4.1 on PATH, Android SDK Platform 36 and Build Tools 36.0.0 with ANDROID_HOME set. From this directory run

```sh
gradle :app:assembleDebug :app:lintDebug
```

Install `app/build/outputs/apk/debug/app-debug.apk` on an Android 6+ test device. Without keys, tapping **Check install** asks you to rebuild. Neither SDK starts in that case. Use a different fresh test installation for the connected run.

## Check a real install

Use only an isolated test app and a device already cleared for both SDKs before launch. AppsFlyer adds the advertising ID permission. Initialization happens before the button press.

1. Configure [Amplitude V2](https://support.appsflyer.com/marketers/docs/amplitude-integration-with-appsflyer) alone for the test app in AppsFlyer. Activate the partner, supply the US Amplitude project API key, keep EU routing off and include organic installs in default postbacks. Save. Leave in-app postbacks off.
2. Set `TEST_APP_ID` to your registered Android application ID, `AMPLITUDE_API_KEY` to that same project key and `APPSFLYER_DEV_KEY` to your test dev key in the build environment. Never commit keys or distribute the configured APK. It embeds the values. Use a fresh synthetic ID in InstallApp.kt for subsequent tests.
3. Rebuild, install on a fresh eligible device and open the app. Keep it in the foreground. Tap **Check install**. Retry if waiting. **Start requested** confirms the local calls only.
4. Verify a new install in AppsFlyer. Find `install-check-001` in the Amplitude user event stream. Compare one [AppsFlyer] install with one `Install Check Started` event. Require matching user, device and positive session IDs. Campaign details can be restricted.

See [Amplitude's AppsFlyer guide](https://amplitude.com/docs/data/source-catalog/appsflyer). The example covers a single launch. Existing apps should retain consent and authentication handling and refresh IDs on session and account changes.
