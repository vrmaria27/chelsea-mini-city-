# Free Early Access on the Meta Horizon Store: readiness

Status on 29 Nov 2026: **not ready to submit.** The app is packaged and testable, but it hasn't been tested on a headset, and the account, privacy and listing items below are missing. Nothing has been submitted, published or deployed.

## Verified working (desktop, automated) vs not verified

| Feature | Desktop (automated, Chromium software rendering) | Quest 3 |
|---|---|---|
| Miniature and street-level exploring, the places list, Return to Sloane Square | ✓ walkthroughs | pending |
| Discovery route: welcome, 5 stops, stories with sources, skip/leave/resume, completion | ✓ 40-check walkthrough (previous milestone) | pending |
| Six postcards: capture, collection, replace/keep, download (desktop only), kept after reload | ✓ | pending (in-app storage persistence especially) |
| Daylight / Golden hour, saved | ✓ 32-check walkthrough | pending (look, comfort, frame rate) |
| Quiet viewpoints, *Pause here*, restore | ✓ | pending (trigger-resume without stepping is a VR-only path) |
| Sound settings, narration (Web Speech) | ✓ toggles; speech available in desktop Chromium | pending (Quest voices unverified) |
| VR controls on the hand panel (all of the above) | panel layouts rendered from app state; VR input paths not exercisable on desktop | pending |
| Installed-app launch into VR, recovery screens, exit/re-entry | ✓ simulated conditions (8 checks) | pending |
| Pause on headset removal / system menu | code path in place; not exercisable on desktop | pending |
| APK: package, version, immersive mode, signature | ✓ built and verified in CI (test key) | install pending |

## Known limitations

- **Untested on a headset.** Comfort, frame rate (VRC: at least 60 fps), startup time (VRC: graphics or a loading indicator within 4 s) and controller behaviour are unknown.
- **Online only.** The app loads from GitHub Pages every time; there is no offline mode.
- The app's saved data may be separate from the Quest Browser's, so postcards taken in the browser may not appear in the app (unverified).
- **Controllers only.** Hand tracking isn't supported by the app, even though Meta's package template declares the hand-tracking permission. The Store listing should say *controllers required*.
- **No in-app volume slider.** The system volume applies, and the app has mute, ambience and narration switches.
- **Approximate reconstruction.** Buildings away from Sloane Square are simplified (see `docs/explorer.md`). This should be stated in the description.
- **Test key only.** The current APK is signed with a throwaway key and can't be uploaded.

## Remaining official steps to a free Early Access submission

1. **Developer organisation and app.** Create the app in the Developer Dashboard (Meta Horizon Store, immersive). Note its App ID; it is **not** needed in the package, which has no purchases.
2. **Release signing key.** Create it on your computer and add it as the three repository secrets (`android/README.md`). Rebuild, then add the release fingerprint to `assetlinks.json` at the origin root.
3. **Hosting.** Create the `vrmaria27.github.io` repository with the Asset Links file (`hosting/origin-root/`). Merge and deploy the web changes.
4. **Headset acceptance test.** Work through `docs/quest-app.md`, especially Performance.1 (frame rate), Performance.3 (startup), Functional.2 (pause) and the input VRCs. Fix anything that fails.
5. **Upload the build** (signed APK, higher versionCode for each upload) to a release channel. Use the Dashboard, or `ovr-platform-util upload-quest-build` (Meta's upload tool). Start with an ALPHA channel for private testing.
6. **Store listing:**
   - description, with an Early Access note on what's planned;
   - store assets (below);
   - comfort and input metadata: controllers; seated or standing; teleport and snap turn (comfortable), with optional smooth walking.
7. **Age group self-certification** and the **social features** disclosure. The app has none: no chat, no accounts, no user-generated content shared with others.
8. **Data Use Checkup and privacy:** a **privacy policy URL** (required VRC) and the data-use answers. Use the facts below; a draft policy is in `docs/privacy-policy-draft.md`.
9. **Enable Early Access:** App Submissions → Edit app → App Metadata → Specs → Early Access: Enable. **Disabling it later is permanent.**
10. Submit for review. The listing's price is **free**. No billing, subscriptions or ads are configured.

Ask Meta during submission whether VRC.Quest.Security.1 (Platform entitlement check) applies to a free WebXR PWA. A PWA has no Platform SDK, and Meta's PWA pages don't mention it.

## Store assets

Sizes are from Meta's asset guidelines, updated 11 May 2026.

| Asset | Required size | Status |
|---|---|---|
| Icon | 512×512, 24-bit PNG, no transparency, square corners | **Prepared**: `public/icons/icon-512.png` (the app icon, RGB) |
| Screenshots | 5 × 2560×1440, 24-bit PNG, no added text or logos | **Prepared**: 6 real renders from the app, interface hidden (delivered separately; previews in `docs/store/`). They are desktop renders of the same scene, not headset captures; swap in headset captures if you prefer |
| Hero cover | 3000×900 | Missing: needs the app's title, and must match the covers |
| Cover landscape / square / portrait | 2560×1440 / 1440×1440 / 1008×1440 | Missing |
| Mini landscape | 1080×360 | Missing |
| Logo (transparent) | up to 9000×1440 | Optional, missing |
| Spatialized icon | 180×180, two layers | Missing (check whether required for this app type) |
| Trailer | 30 s – 2 min, 1080p+ | Optional, missing |

The covers should be built from real renders, like the screenshots, with the title added. The VRCs don't allow text in the top or bottom 20% of a cover, or images that misrepresent the graphics.

## Data handling (checked in the code and by recording network requests)

- **What the app stores:** settings and lighting choice, the last street-level position, route progress, which postcards were taken and in which light, and sound settings, all in `localStorage`. Postcard **images** go in IndexedDB. **All of this stays on the device.** The app never uploads it, and it can be removed by clearing the app's or browser's data.
- **What the app sends:** only requests for its own files (page, script, textures, icons) to **GitHub Pages**. GitHub receives the request details any website host sees, such as IP address and user agent, under GitHub's own privacy statement.
  - No analytics, cookies, accounts, advertising, third-party scripts, fonts or CDNs.
  - No in-app purchases or Platform SDK.
- **Narration** uses the device's built-in speech synthesis (the Web Speech API), speaking only the public story text. Whether the Quest Browser engine generates speech on the device or through an online service is unverified. It only happens when the visitor presses *Listen*.
- **Not used:** microphone, camera, passthrough, location, contacts or hand-tracking data. The package declares the hand-tracking permission because Meta's template adds it; the app doesn't use hands.
- **Outside the app's control:** Meta Horizon OS, the Quest Browser engine and the Store may collect data under Meta's own policies.

## Missing information only you can provide

- A support contact (email or web page) for the listing and the privacy policy.
- Where to host the privacy policy: for example, a page on the `vrmaria27.github.io` site or in this repository's site.
- Developer organisation name and legal details as they should appear on the Store.
- The store description in your words (a draft follows), and the age-group self-certification answers (the content is suitable for everyone).
- Decisions to confirm:
  - **Package ID:** `io.github.vrmaria27.chelseaexplorer` is permanent once uploaded.
  - **Release key:** where you back it up.
  - **Hand-tracking permission:** keep Meta's template default, or remove it.

### Draft store text

> **Chelsea Explorer** (Early Access): stand in Sloane Square and explore a reconstructed corner of Chelsea, London, from the Venus Fountain to King's Road at Markham Square. Follow an optional walk past five stops with short, sourced stories, collect six postcards of the view, and see the streets in bright daylight or warm golden-hour light. Or set the whole neighbourhood on a table in front of you as a miniature.
>
> Early Access: an approximate, simplified reconstruction. Buildings away from Sloane Square are simple models, and an internet connection is needed. Controllers required. Comfortable: teleport and snap turn, with optional smooth walking; seated or standing. Free, no accounts, no ads, no purchases.
