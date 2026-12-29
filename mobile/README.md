# ScholarX Android App (React Native + Expo)

Native Android companion to the **ScholarX** web platform (`https://scholarx-study.cloud.run`), sharing pure TypeScript academic engines from `src/shared/` and connected to the same live **Firebase Auth + Cloud Firestore (`scholarx-db`)** backend.

## App Identity (Play Store)
- **App Name:** ScholarX
- **Package Name (`applicationId`):** `com.scholarx.study`
- **Version:** `1.0.0` (`versionCode: 1`)
- **Framework:** React Native 0.88 + Expo SDK 58 (genuine native Android build, not a WebView wrapper)

## Features Included
- **Auth:** Email/Password Sign In, Sign Up, and Password Reset with persistent `AsyncStorage` sessions.
- **Home:** Sunrise welcome hero, active announcements, 4 colour-coded KPI cards, **"What should I study next?"**, and quick-complete today's tasks.
- **Syllabus:** Custom subjects & chapters, optional PCM/PCB starter templates, 4-pillar progress (`Lecture`, `Notes`, `Practice`, `Revision`), weighted completion percentages.
- **Planner:** Daily planner (Today / Tomorrow), priority/type/duration, complete tasks, and route unfinished tasks safely into Backlog Recovery without losing history.
- **Backlog Recovery Centre (USP):** Realistic daily cap guardrail, pause/resume recovery, auto-splitting large tasks (`>60m`) into manageable `45m` blocks, prerequisite warnings, and one-tap **Schedule Today** / **Focus** / **Done**.
- **Focus Room:** Countdown & Stopwatch modes, pause-excluded elapsed time tracking, subject linking, saved session history syncing with the web app.
- **Rhythm & Settings:** Gentle Consistency engine (non-punishing 12-week heatmap, weekly goal), theme switcher (`Auto` / `Warm Light` / `Cozy Dark`), profile editor.

> **Note on Google Sign-In:** Email/Password sign-in works out of the box in the APK/AAB. To enable native Google Sign-In on Android in a future update, register your release/Play App Signing **SHA-1** fingerprint in Firebase Console and add the native `@react-native-google-signin/google-signin` module.

## Google Play Store Upload Checklist
1. Open [Google Play Console](https://play.google.com/console) and create an app named **ScholarX** (Free, App).
2. Upload **`ScholarX-v1.0.0-PlayStore.aab`** under **Testing → Internal testing** (or **Production → Create new release**).
   - Keep **Play App Signing** enabled (Google recommends it).
3. Complete the required Play Store sections:
   - **Store listing:** App name, short description, full description, app icon (`assets/icon.png`), feature graphic (`1024×500`), and 2–8 phone screenshots.
   - **Data safety:** Declare email/name collection for authentication and app functionality (encrypted in transit via HTTPS/TLS, account deletion available on web Settings).
   - **Privacy policy URL:** Link your published privacy policy page.
   - **Content rating & target audience:** Complete the short IARC questionnaire (Education / Everyone).
4. **CRITICAL — Back up your upload keystore!** Always store your `.jks` keystore file and passwords in a safe password manager; future updates to `com.scholarx.study` must be signed with the same upload key.

## Rebuilding Locally
```bash
cd mobile
npm install
npx expo prebuild --platform android
# Place your release keystore + android/key.properties (never commit them!)
cd android
./gradlew assembleRelease bundleRelease
```
Outputs:
- APK (direct phone install): `android/app/build/outputs/apk/release/app-release.apk`
- AAB (Google Play upload): `android/app/build/outputs/bundle/release/app-release.aab`
