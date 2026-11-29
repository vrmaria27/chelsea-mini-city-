# Origin-root files for vrmaria27.github.io

The installed Meta Quest app is a Trusted Web Activity. It only opens if Android can verify the link
between the app and the website. It does that by reading **`https://vrmaria27.github.io/.well-known/assetlinks.json`**,
at the root of the origin and not under `/chelsea-mini-city-/`. Meta's documentation says an immersive PWA
**does not launch** if this verification fails.

This repository is a GitHub Pages *project* site, so everything it publishes lives under
`/chelsea-mini-city-/`. It cannot serve a file at the origin root. These files are for a separate GitHub
Pages *user* site:

| File | Purpose |
|---|---|
| `.well-known/assetlinks.json` | Digital Asset Links statement: package `io.github.vrmaria27.chelseaexplorer` plus the SHA-256 fingerprint of the signing certificate |
| `.nojekyll` | Stops GitHub Pages' Jekyll step from dropping the `.well-known` folder (Jekyll ignores dot-folders) |
| `index.html` | Optional: sends `https://vrmaria27.github.io/` (a 404 today) to the app's page |

## The smallest hosting change (needs your GitHub account)

1. On GitHub, create a **public** repository named exactly **`vrmaria27.github.io`**.
2. Copy the contents of this folder into it, including `.nojekyll` and the `.well-known` folder. Leave out this README if you like.
3. In that repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / root**.
4. After a minute, open `https://vrmaria27.github.io/.well-known/assetlinks.json` in a browser. You should see the JSON, not a 404 page.

The existing site at `https://vrmaria27.github.io/chelsea-mini-city-/` keeps working unchanged: project sites are still served under their own path.

## Which fingerprint?

`assetlinks.json` must list the fingerprint of **the key that signed the APK you install**.

- The file here matches the **test** APK delivered with this branch (throwaway CI key, certificate SHA-256 `B1:10:CC:…:91:BF`).
- Every build made without the release-key secrets uses a *new* throwaway key. Each build's matching `assetlinks.json` is in its workflow summary and artifact.
- Once you create the release key (see `android/README.md`), add its fingerprint. The file may list several fingerprints for the same package, so the test and release builds can both be verified while you switch over.

Alternative to a user site: give this repository a custom domain. The app would then live at that domain's root, and `/.well-known/` could be published from here. That means buying and configuring a domain, and changing the app's URL, start URL and package configuration.
