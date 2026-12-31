# Causewayside for iOS

The iOS app is the web app's static export (`apps/web/out`) inside a [Capacitor](https://capacitorjs.com/) shell (WIN-12, D-119). Every city's graph, places and base map are copied into the app, and routing runs on the phone (D-017), so the app works with no signal from the first launch. Live data (lifts, weather, works, reports) still needs a signal.

What is native:

- **Location** through `@capacitor/geolocation`: one permission prompt, with the reason in `Info.plist`.
- **Haptics** at every spoken instruction through `@capacitor/haptics`: three taps (a warning) for a hazard, one otherwise. Safari on iOS can't vibrate at all.
- **The share sheet** through `@capacitor/share`. Shared links point at the website, so they open for anyone.
- **No install or offline prompts**: the app is already installed and already has every city.
- **Guidance with the screen locked** (FEAT-109, D-124): during a journey, location keeps coming with the screen locked, the voice goes through iOS, and the next turn shows on the lock screen and in the Dynamic Island as a Live Activity. Code: `App/GuidancePlugin.swift` (registered in `App/AppBridgeViewController.swift`), `App/GuidanceAttributes.swift` (shared with the extension) and the `Guidance` widget extension.

The bridge is `apps/web/src/lib/native.ts`. Outside the app it falls back to the browser's APIs, so the website is unchanged, and the plugins load only inside the app.

## Build it

Needs a Mac with Xcode 26 or later (minimum iOS 16.2), Node 24 and pnpm.

```sh
pnpm install
pnpm --filter @causeway/ios sync   # builds the web app, copies it in, updates the plugins
pnpm --filter @causeway/ios open   # opens the project in Xcode
```

In Xcode: for the `App` target and then the `Guidance` target, open **Signing & Capabilities**, tick **Automatically manage signing** and choose your team. Run on a simulator or a plugged-in iPhone.

Run `sync` again after any change to the web app. The `ios` workflow builds the app for the simulator, unsigned, on every PR that touches `apps/ios`.

## Ship it

1. **Version.** In Xcode, **General** for the `App` target and then the `Guidance` target: raise **Version** (shown in the store, for example 1.0.1) or **Build** (any upload, for example 2). Every upload needs a new build number, and both targets must match.
2. **Archive.** Choose **Any iOS Device (arm64)** as the destination, then **Product > Archive**.
3. **Upload.** In the Organizer: **Distribute App > App Store Connect > Upload**.
4. **TestFlight.** The build appears in App Store Connect under TestFlight after processing (about 15 minutes). Internal testers get it straight away.
5. **Submit.** In App Store Connect, add the build to the version, fill in the listing, then **Add for Review**.

## Settings that matter for review

- Bundle ID `com.richardthedesigner.causeway`. Change it in Xcode and `capacitor.config.json` together.
- iPhone only (`TARGETED_DEVICE_FAMILY = 1`), so no iPad screenshots are needed. iPad can follow.
- `ITSAppUsesNonExemptEncryption` is false: the app uses only HTTPS, so there is no export compliance question on each upload.
- `PrivacyInfo.xcprivacy`: no tracking, nothing collected by the app. Capacitor and its plugins carry their own manifests.
- App icon: `Assets.xcassets/AppIcon.appiconset`, one 1024 px square with no transparency, drawn from `apps/web/public/icon.svg`.
