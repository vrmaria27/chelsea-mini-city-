# Chelsea Explorer as an installed Meta Quest app

## Status

**A signed test APK is built and verified. It is ready to sideload once three things outside this branch are done:**

1. **The web changes are live.** The installed app opens `https://vrmaria27.github.io/chelsea-mini-city-/`. Until this branch is merged and deployed, that page has no manifest and won't enter VR by itself when launched from the app.
2. **Digital Asset Links are served at the origin root.** `https://vrmaria27.github.io/.well-known/assetlinks.json` returns 404 today. Meta: an immersive PWA **does not launch** if verification fails. The exact files and the smallest hosting change are in [`hosting/origin-root/`](../hosting/origin-root/README.md).
3. **Your headset and developer account** are needed to install and test. Nothing here has been run on a Quest 3.

For a Store upload you also need a **release signing key**, created once on your computer ([`android/README.md`](../android/README.md)), and the Store items in [early-access-readiness.md](early-access-readiness.md).

**Not tested on a headset:** launch, controllers, comfort, frame rate, storage and suspend/resume. Desktop tests, simulated launch conditions and a successful build are not evidence of headset behaviour.

## What the project is (inspected)

| | |
|---|---|
| Framework / renderer | TypeScript, a hand-written WebGL2 + WebXR renderer, no runtime dependencies |
| Build | esbuild bundle (`npm run build` → `dist/`); checks with `npm run check` (typecheck, 90 unit tests, build) |
| Hosting | GitHub Pages project site, deployed from `main` by `.github/workflows/deploy.yml`. Checked from CI on 29 Nov 2026: the app page returns 200; `/.well-known/assetlinks.json` returns 404 both at the origin root and under the project path |
| WebXR | `immersive-vr` with `local-floor` (falls back to `local`); a hand-held canvas panel for every VR control; teleport, snap turn, optional smooth walking, seated mode |
| Saved data | `localStorage`: `chelsea-explorer.prefs` (settings, lighting, last position) and `chelsea-explorer-visit` (route progress, postcard list, sound settings). IndexedDB `chelsea-explorer-postcards` holds the postcard images. No cookies |
| Before this branch | no web manifest, no service worker, no Android project, no keystore or package ID |

## Meta documentation used

| Page | Updated | Used for |
|---|---|---|
| [Package a PWA for Meta Quest](https://developers.meta.com/horizon/documentation/web/pwa-packaging/) | 25 Nov 2026 as fetched (search mirrors show 22 Jul 2026) | Bubblewrap CLI 1.24.1, JDK 17, `--metaquest`, `horizonOSAppMode`, signing, Digital Asset Links (root of the origin; immersive apps don't launch without it), targetSdk 34, sideloading, troubleshooting |
| [Get started with PWA packaging](https://developers.meta.com/horizon/documentation/web/pwa-overview-gs/) | 22 Jul 2026 | manifest fields read by Bubblewrap, scope and external links |
| [WebXR PWAs](https://developers.meta.com/horizon/documentation/web/pwa-webxr/) | 22 Jul 2026 | entering immersive at launch, guarded by `window.getDigitalGoodsService`; the icon tap counts as the user action |
| [Quest VRC guidelines](https://developers.meta.com/vr/resources/publish-quest-req/) | 19 Aug 2026 | Store requirements (see the readiness doc) |
| [VRC.Quest.Performance.3](https://developers.meta.com/horizon/resources/vrc-quest-performance-3/) | 31 Jul 2024 | graphics within 4 s, or a loading indicator in VR |
| [Asset guidelines](https://developers.meta.com/horizon/resources/asset-guidelines/) | 11 May 2026 | store image sizes |
| [Early Access](https://developers.meta.com/horizon/resources/early-access/) | 17 Dec 2025 | how to enable the label |

Tool versions in the build: `@meta-quest/bubblewrap-cli` 1.24.1, Temurin OpenJDK 17.0.21, Node 22, GitHub `ubuntu-24.04` runner with its Android SDK (compileSdk 32 from the Bubblewrap template, targetSdk 34).

## What changed on this branch

- **Web app manifest** (`public/manifest.webmanifest`): name, start URL and scope relative to the page, so they resolve to `/chelsea-mini-city-/`; `standalone` display; theme and background colours; 192, 512 and maskable 512 PNG icons. Linked from `index.html`.
- **No service worker.** Meta doesn't require one, and the app has no offline mode, so caching would only risk stale HTML or mismatched assets after updates. **The app needs an internet connection.**
- **Launch into VR when started as the installed app.** This follows Meta's documented check, `window.getDigitalGoodsService`. An installed standalone web app is treated the same way. In an ordinary browser tab nothing changes: the visitor presses **Enter VR**.
- **Recovery instead of a blank screen.** If VR can't start, the app shows *Chelsea Explorer* with the reason, **Enter VR** (try again) and **Explore on the screen instead**. The reasons are: refused without a press, no WebXR, VR not available right now, or a failure part-way through. A session that fails part-way is ended, never left half-open. Starting twice at once is prevented.
- **Exit and re-entry.** After leaving VR in the installed app, the page shows **Return to VR**. Position, postcards and settings are kept.
- **Suspend and resume (VRC Functional.2).** Sound and narration pause when the headset is taken off or the system menu opens: XR session `visibilitychange` plus page visibility. They resume when it's visible again. There is no game simulation to pause.
- **Controllers.** Disconnected controllers are forgotten, including the "primary" pointer. Reconnected ones are picked up on the next frame.
- **Android package.** `android/twa-manifest.json` plus the `Quest package (APK)` workflow (details in `android/README.md`).

### Checks on the desktop (automated)

- **Unit tests:** 90 of 90 pass.
- **Launch handling** (a Playwright script, not part of the repository; installed-app conditions simulated by defining `getDigitalGoodsService` and a fake `navigator.xr`): 8 of 8.
  - An ordinary tab is unchanged.
  - The manifest and icons resolve under the page's path.
  - If VR is refused, the recovery screen appears; Enter VR retries; *Explore on the screen* works.
  - With no WebXR, or VR not available, the visitor sees an explanation.
  - A session failing part-way is ended, and the visitor sees the recovery screen.
- **Full desktop regression** of the visit on this build: 32 of 32 checks pass. It covers lighting, postcards (replace and download), quiet viewpoints and pause, the end of the walk, reduced motion, low detail, the miniature and reload.
- **Network:** loading the app and taking a postcard made only same-origin requests (the page, `main.js` and two textures) plus a local `blob:` for the postcard. It set no cookies.

### The package (CI run on 29 Nov 2026, throwaway test key)

| Item | Value |
|---|---|
| File | `chelsea-explorer-0.1.0-test.apk`, 485 KB uncompressed (408 KB on disk), SHA-256 `bdacb3e3…6301e8a` |
| Package / version | `io.github.vrmaria27.chelseaexplorer`, versionName 0.1.0, versionCode 1, targetSdk 34 |
| Label | Chelsea Explorer |
| Quest entries | launcher category `com.oculus.intent.category.VR`; `horizonos.pwa.APP_MODE` = `immersive` (string resource checked); `android.hardware.vr.headtracking` (required=false); Oculus OS splash background |
| Permissions | `com.oculus.permission.HAND_TRACKING` only (from Meta's template; the app doesn't use hands). No internet, location, microphone or camera permissions: the browser engine does the networking |
| Signature | APK Signature Scheme v1, v2 and v3 verified (`apksigner`); certificate `CN=Chelsea Explorer TEST ONLY` |
| Certificate SHA-256 | `B1:10:CC:AC:B9:CF:F9:1F:A1:E4:CF:3F:75:69:08:40:EB:60:01:48:0E:91:D1:11:15:1B:0C:B8:C2:CF:91:BF`, matched by `hosting/origin-root/.well-known/assetlinks.json` |

This is a **locally testable build only**:
- Its key was thrown away, so no later build can update it.
- Uninstalling deletes its saved data.
- It must not be uploaded to the Store.

A release-ready build needs the release key in the repository secrets.

## Installing on your Quest 3

**Needs your account or headset:** steps 1, 4, 5 and 6. Steps 2 and 3 are GitHub changes you control.

1. **Developer mode.** Join or create a developer organisation at developers.meta.com (it needs a verified account). Then in the Meta Horizon phone app: **Devices → your headset → Headset settings → Developer mode → On**. Restart the headset.
2. **Put the web changes live.** Say "push" so this branch is merged and deployed.
3. **Publish the Asset Links file.** Follow `hosting/origin-root/README.md`: a repository named `vrmaria27.github.io` containing `.well-known/assetlinks.json` and `.nojekyll`. Check that `https://vrmaria27.github.io/.well-known/assetlinks.json` shows the JSON.
4. **Install.** Connect the headset by USB-C, accept *Allow USB debugging* inside the headset, then on your computer (with [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools)):
   ```bash
   adb devices                     # the headset should be listed as "device"
   adb install -r chelsea-explorer-0.1.0-test.apk
   ```
   Meta Quest Developer Hub's *Add build* does the same thing.
5. **Launch.** On the headset, open the **Library**, choose **Unknown Sources** in the filter, and select **Chelsea Explorer**. It should open straight into VR in Sloane Square.
6. **If it doesn't open, or shows a blank or flat window:**
   - `adb logcat | grep -iE "TWA|Verification|chromium|cr_|Chelsea"`. The message **"TWA verification was unsuccessful!"** means the Asset Links file is missing or doesn't match this APK's package and fingerprint.
   - Debug the page itself: on the computer open `chrome://inspect`. The app's page appears there while it runs; click **inspect** for the console (Meta's documented route).

**Updating without losing saved data.** Install the new APK over the old one with `adb install -r`. This works only if both are signed with **the same key** and the new versionCode is **higher**: raise `appVersionCode` in `android/twa-manifest.json` for every build. A build signed with a different key, such as each throwaway test key, can only be installed after `adb uninstall io.github.vrmaria27.chelseaexplorer`, and that deletes the app's data. Web-only changes don't need a new APK at all: the app loads the live site every time.

**Saved data in the browser vs the app.** The app runs on the Quest Browser engine for the same origin. Whether it shares that storage with the Quest Browser is **unverified**, so postcards collected in the browser may not appear in the app. Treat them as separate until tested.

## On-headset acceptance test (all pending)

Record the headset OS version and the date. For performance, use the Meta Quest Developer Hub performance overlay or OVR Metrics Tool and note the FPS.

- [ ] **Cold launch:** from Unknown Sources the app opens directly into VR, with no 2D page and no browser bar. Head-tracked graphics, or the system loading splash, appear within **4 s** (VRC Performance.3). Note the time.
- [ ] **Menus and controllers:** the hand panel is readable at arm's length. Rays and the trigger work on both controllers. A/X/Y behave as labelled.
- [ ] **Comfort:** teleport, snap turn (30°/45°), optional smooth walking, *Seated* height. No forced movement.
- [ ] **A complete discovery walk:** welcome → *Discover Chelsea* → all five stops (stories open; Listen/Pause/Replay or "unavailable") → end-of-walk message. Skip a stop, leave and resume.
- [ ] **Postcards:** take at least two (panel button and A). View them in the Postcards tab. Retake one: Replace/Keep. **Close the app fully, reopen it, and check that the postcards and progress are still there.**
- [ ] **Lighting:** Daylight ↔ Golden hour from *Light & settings*. A short fade, no flash, no position change. Then *Explore at golden hour* at the end of the walk.
- [ ] **Sound:** ambience and fountain audible. *All sound*, *Ambience* and *Narration* toggles independent. The system volume buttons change the level (the app has no volume slider of its own).
- [ ] **Hidden menus:** *Hide this panel*, then X/Y to bring it back. *Pause here* at a quiet viewpoint; the trigger resumes **without stepping**.
- [ ] **Return to Sloane Square** from the panel works from anywhere.
- [ ] **Suspend and resume:** take the headset off for 30 s, put it back, and open and close the system menu. Sound pauses while away, and the app resumes in the same place.
- [ ] **Exit and re-entry:** *Exit VR* on the panel → *Return to VR* → still at a valid street-level position. Quit from the system menu and relaunch.
- [ ] **Controllers:** switch one controller off and on again mid-session; pointing and selecting recover.
- [ ] **Sustained session:** 20 minutes through the busiest places (Sloane Square, Peter Jones, King's Road at Markham Square) in both lights, including Low detail. Frame rate at least 60 fps (VRC Performance.1); no overheating warning; note any discomfort.
- [ ] **Failure recovery:** with Asset Links temporarily wrong or Wi-Fi off, the app shows a useful message or the system's error, not a hang (record what you see).
