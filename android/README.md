# Meta Quest package (Trusted Web Activity)

`twa-manifest.json` is the Bubblewrap project file. The Android project is generated from it in CI by
`.github/workflows/quest-apk.yml`, using **`@meta-quest/bubblewrap-cli` 1.24.1**, the version Meta's
"Package a PWA for Meta Quest" guide was verified with. It runs on **Temurin JDK 17**, **Node 22** and
the runner's Android SDK.

| Setting | Value |
|---|---|
| Android package ID | `io.github.vrmaria27.chelseaexplorer` (permanent once uploaded to the Store: every update must use it) |
| App name / launcher label | Chelsea Explorer |
| Start URL / scope | `https://vrmaria27.github.io/chelsea-mini-city-/` |
| Horizon OS app mode | `immersive` (`horizonOSAppMode`) |
| Version | `appVersion` 0.1.0, `appVersionCode` 1. Raise the code by 1 for every build you install over an older one or upload |
| Target SDK | 34 (Meta's guide), patched into `app/build.gradle` after generation |
| Horizon Billing / Platform SDK | not enabled (free app, no purchases, no accounts) |
| Notifications | off |

The resulting APK declares one permission, `com.oculus.permission.HAND_TRACKING`, together with an
optional `oculus.software.handtracking` feature (`required=false`). Both come from Meta's Bubblewrap
template. The app itself is built for controllers.

## Build

Push a change to `android/twa-manifest.json` on the `quest-pwa` branch, or run the workflow by hand
(**Actions → Quest package (APK) → Run workflow**). The run:

1. checks the live URLs (read-only);
2. installs Bubblewrap and points it at the runner's JDK and SDK;
3. runs `bubblewrap update --skipVersionUpgrade`, applies Meta's Gradle settings and runs `bubblewrap build --skipPwaValidation`;
4. verifies the APK with `aapt2 dump badging`, `apksigner verify --print-certs` and the manifest's Quest entries;
5. writes the matching `assetlinks.json`, and uploads the APK, AAB, `assetlinks.json` and `twa-manifest.json` as an artifact. The summary page shows everything.

To build on your own computer instead: install Node 18+, run `npm i -g @meta-quest/bubblewrap-cli@1.24.1`,
then `cd android && bubblewrap update --skipVersionUpgrade && bubblewrap build`. Bubblewrap offers to
download JDK 17 and the Android SDK on first use.

## Signing (keep keys out of the repository)

- **No secrets configured** (current state): each run signs with a throwaway **TEST** key that is created
  inside the run and discarded. These builds are fine for a first sideload test. They can't update each
  other (Android refuses an update signed with a different key), so you would have to uninstall first,
  which deletes the app's saved data. Each one needs its own fingerprint in `assetlinks.json`.
- **Release key** (needed before you upload to the Store, and for updates that keep saved data):
  create it **once on your own computer** and keep it forever. Losing it means you can never update the
  Store app.

  ```bash
  keytool -genkeypair -v -keystore chelsea-explorer.keystore -alias chelsea \
          -keyalg RSA -keysize 2048 -validity 10000
  # keytool asks for the passwords and your name; it doesn't echo the passwords
  ```

  Back up `chelsea-explorer.keystore` and both passwords in a password manager, plus an offline copy.
  Then give them to GitHub Actions as repository secrets with the GitHub CLI. This never puts them in
  files, chat or logs:

  ```bash
  base64 < chelsea-explorer.keystore | tr -d '\n' | gh secret set QUEST_KEYSTORE_B64 --repo vrmaria27/chelsea-mini-city-
  gh secret set QUEST_KEYSTORE_PASSWORD --repo vrmaria27/chelsea-mini-city-   # prompts; paste the store password
  gh secret set QUEST_KEY_PASSWORD --repo vrmaria27/chelsea-mini-city-        # prompts; paste the key password
  ```

  The next run signs with that key, labels the artifact `release`, and prints the release fingerprint for
  `assetlinks.json`. You can also run `keytool -list -v -keystore chelsea-explorer.keystore -alias chelsea`
  and copy the SHA256 line.
