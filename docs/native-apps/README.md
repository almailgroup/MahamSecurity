# Native mobile apps

The Flutter app in `mobile/` is being rebuilt as a native iOS app (`ios/`) and a native Android
app (`android/`). Both talk to the same backend, show the same 2,861 translated strings, and
follow the same account types and permissions. This folder holds the plan and the
specifications both apps are built from.

## Decisions

| Topic | Decision |
| --- | --- |
| iOS | Swift and SwiftUI. iOS 17 or later. Liquid Glass on iOS 26 and later; on iOS 17 and 18 the same screens use the standard system look. Needs Xcode 26 or newer to build. |
| Android | Kotlin and Jetpack Compose with Material 3. Android 7.0 (API 24) or later, the same as the Flutter app. |
| Store identity | Both keep `solutions.maham`, so each native app ships as an update to the Flutter app. Version 2.0.0. The update must be signed with the same Apple team and the same Android upload key as today. |
| Backend | Same endpoints, same payload encryption, same tokens. Changed only where the owner decided below. |
| Translations | Generated from the Flutter ARB files by `tools/l10n/arb_to_native.py`. English, Arabic, Hindi, Urdu. |
| Language switching | In the app, with immediate effect, as today. Arabic and Urdu are right-to-left. |
| Icons | SF Symbols on iOS and Material icons on Android, in place of the Flutter app's custom SVG set. The MAHAM logo and app icon are kept. |
| Maps | Apple Maps on iOS, Google Maps on Android. |
| On-device vision | Apple Vision on iOS and Google ML Kit on Android, for QR codes, face checks and plate text. |
| Push notifications | Firebase Cloud Messaging on both, because the backend sends through it. |
| Server settings | Debug builds use the development server and release builds use production. Written by `tools/config/sync_native_config.py`. |

## Owner decisions on behaviour

| Topic | Decision |
| --- | --- |
| Controls | Every button big and clear for guards with little smartphone experience: see "Large, clear controls" in each architecture document. Revised after testing on a phone: icons smaller than the words beside them, words never split, card and row actions as compact 48-point buttons, and buttons side by side only while every label fits on one line (otherwise stacked). Labels inside controls stop growing at about 1.5 times the default text size. |
| Tab bar | The bottom tab bar always stays in place (it never shrinks or hides while scrolling) and gives a light haptic tap when the person switches tabs. |
| Simplicity | Every page has what the person needs for the task at hand, with as few steps as possible, written for an older guard with little smartphone experience: obvious defaults, no confirmation for safe actions, a clear sign of success or failure, and a next step on every empty or error state. Features are never removed to get there. |
| Site supervisor check-in and check-out | A supervisor scans the QR code posted at the site and then takes a photo, as a guard does. The server stores the photo without a face match. |
| Site supervisor QR | Supervisors do not see their sites' QR code in the app; they scan the code at the site. |
| Inactive sites of a supervisor | A site switched off after it was assigned stays on the supervisor, shown greyed out. It can be removed but not newly added. Backend change: `areAssignableCompanySites` in `backend/src/utils/helper/siteSupervisorHelper.ts`. |
| Site on/off switch | The company account, and staff with the "site update" permission. |

## How each app is checked

| Check | Android | iOS |
| --- | --- | --- |
| Logic unit tests | `./gradlew :core:test :app:testDevDebugUnitTest` | `swift test --package-path ios/Packages/MahamKit` (runs on Linux and macOS) |
| Compiles to an app | `./gradlew :app:assembleDevDebug` | `xcodebuild` on a Mac, or the `iOS` workflow on GitHub Actions |
| Automatic on push | `.github/workflows/android.yml` | `.github/workflows/ios.yml` |

iOS screens are SwiftUI and can only be compiled on a Mac. Everything else in the iOS app, which
is the networking, models and screen logic in the `MahamKit` package, is compiled and tested
on Linux too.

## Documents

| File | What it covers |
| --- | --- |
| `ios-architecture.md` | Structure and rules for the iOS app, including how Liquid Glass is used |
| `android-architecture.md` | Structure and rules for the Android app |
| `01-networking.md` | How the app talks to the API: headers, payload encryption, tokens, errors, uploads |
| `04-navigation-roles.md` | Startup, account types, tabs, menus and permissions |
| `inventory-time-pay.md` | Leave, attendance approval, manual entry, payroll, payslips, shifts, instructions, availability |
| `inventory-field-ops-a.md` | Tasks, task logs, penalties, missed selfie actions, peer verification, SOS |
| `inventory-people-org.md` | Employees, employee types, site supervisors, sites, scheduling, roles. Not finished: profile editing, account deletion requests and notes are still to be added. |

Not written yet: realtime events and push, the design system, sign-in, home, attendance, an
index of every API call, and inventories for visitors, assets, complaints, incidents, delivery,
policies, chat, support, news, announcements and settings. Until they exist, read the Flutter
code for those areas directly.

The owner's product documentation, with the business rules of every module, is in
`docs/product/maham-product-documentation.md`.

The specifications describe the Flutter app and the backend as they are in this repository.
Where a specification and the code disagree, the code is right and the specification should
be corrected.
