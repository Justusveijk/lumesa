# Lumesa on Google Play: the first internal test

The store text and the answers for Google's forms are written, but not in this file. This page is about what the
repository does for Google Play, and the steps from here to a first test.

## What is set up

| Where | What | Why |
| --- | --- | --- |
| `eas.json`, build profile `production` | Makes an app bundle (`.aab`) for Android | Google Play only takes bundles for new apps. The `android-test` profile makes an `.apk`, which Play refuses. |
| `eas.json`, submit profile `production` | Track `internal`, release status `draft` | An upload lands in the internal test as a draft. Nobody gets it until someone presses the button in Play Console. |
| `app.json`, `blockedPermissions` | No location, calendar, microphone or "draw over other apps" | Map and restaurant search are off on Android, so location is never asked for. Fewer permissions also means fewer questions from Google. |

When the map comes to Android, take the two location permissions out of `blockedPermissions` and put them back in
`permissions`. The Data safety answers then change too.

## Steps, once Google has approved the developer account

1. Merge #20 into #19, and #19 into `main`. Without #20 the app crashes when it opens.
2. In Play Console: **Create app**. Name Lumesa, app (not game), free. The package is `app.numinalabs.lumesa` and can
   never change after the first upload.
3. Build: `eas build --platform android --profile production`.
4. Upload the `.aab` by hand in Play Console (Test and release > Internal testing), or with
   `eas submit --platform android --profile production`. The second way needs a Google service account key, stored on
   Expo. Never put that key in this repository: it is public.
5. Open the file on an emulated Android phone before anyone gets it (see the history of #20 for how).
6. Add the testers' email addresses (100 at most), then publish the draft release. Only then does the test link work.

## Good to know

- Google signs the version people get from Play with its own key. Anyone who installed the earlier `.apk` has to remove
  it first. A guest loses the taste saved on that phone; someone with an account gets it back after logging in.
- The key on Expo becomes the upload key. Keep it.
- An app that is only in internal testing doesn't need the Data safety form yet. Closed, open and public releases do.
- Notifications from a table don't arrive on Android yet: that needs Firebase. The reminder the day after a meal
  doesn't.
