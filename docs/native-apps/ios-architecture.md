# iOS app architecture

The native iOS app replaces the Flutter app under the same bundle identifier, `solutions.maham`.
It is written in Swift with SwiftUI, uses Apple's Liquid Glass design on iOS 26 and later, and
runs on iOS 17 and later.

## Toolchain

| Item | Value |
| --- | --- |
| Xcode | 26 or newer (iOS 26 SDK, Swift 6.2). Older Xcode cannot compile the Liquid Glass code. |
| Deployment target | iOS 17.0 |
| Devices | iPhone, portrait only |
| Version | 2.0.0 (build 100), higher than the Flutter app's 1.0.1 (18) |
| Team | `DYM37SL42Z` |

## Layout

```
ios/
  MahamSecurity.xcodeproj     One app target, "MahamSecurity".
  Config/                     Base.xcconfig, Development.xcconfig (Debug), Production.xcconfig (Release),
                              Info.plist (custom keys only), MahamSecurity.entitlements
  MahamSecurity/              App target sources. This folder is a synchronized group: every file
                              placed in it belongs to the target. Do not edit project.pbxproj to add files.
    App/                      App entry, AppDelegate, dependency container, root view, configuration
    DesignSystem/             Tokens, Liquid Glass wrappers, shared components
    Localization/             Localizer (looks strings up in the chosen language)
    Navigation/               Tab shell, route destinations
    Services/                 Keychain, push, sockets, location, camera, permissions
    Features/<Feature>/       SwiftUI views for one feature
    Resources/                Assets.xcassets, Localizable.xcstrings, Native.xcstrings,
                              GoogleService-Info.plist, sounds
  Packages/MahamKit/          Swift package with no UIKit or SwiftUI
    Sources/MahamCore/        Models, API client, payload cipher, repositories, validation
    Sources/MahamFeatures/    View models, navigation state, localization keys
    Tests/                    Unit tests for both targets
```

### Why the split

Nothing in `MahamKit` imports SwiftUI or UIKit, so it builds and runs its tests on Linux as well
as on a Mac. All logic that can be wrong in an interesting way goes there: what is sent to the
server, how a response is read, when a button is enabled, which screen comes next, how a timer
counts. The app target is deliberately thin: views that draw view-model state, the design
system, and adapters to iOS services.

Rule: if a type does not need `import SwiftUI`, `import UIKit`, or another Apple-only framework
(AVFoundation, CoreLocation, MapKit, Vision, UserNotifications, Security), it belongs in
`MahamKit`. Platform services are declared as protocols in `MahamKit` and implemented in the
app target under `Services/`.

## MahamCore

Swift 6 language mode. Everything public is `Sendable`.

- `PayloadCipher`: AES-256-CBC with PKCS#7 and an HMAC-SHA256 tag. See `01-networking.md`.
- `APIConfiguration`: base URL, the two key and IV pairs, closures that return the current
  language code and time zone name.
- `HTTPTransport`: protocol with one method that performs a `URLRequest`. `URLSessionTransport`
  is the real one. Tests use a stub.
- `TokenStore`: protocol for reading and writing the access and refresh tokens. The app supplies
  a Keychain implementation. `InMemoryTokenStore` is for tests.
- `APIClient`: builds requests (headers, query, encrypted JSON body, multipart), sends them,
  decrypts and decodes the response envelope, maps failures to `APIError`, and on HTTP 401
  refreshes the token once (one refresh at a time, shared by all waiting requests) and retries.
- Models: `Codable` structs that mirror the server JSON. Decoding is lenient: a missing or null
  field becomes a default, an unknown enum raw value becomes `.unknown`, and a number sent as a
  string is still read. The server is not consistent enough for strict decoding.
- Repositories: one per domain (`AuthRepository`, `DashboardRepository`, `AttendanceRepository`
  and so on), each a protocol plus a live implementation over `APIClient`.
- Validation: email, mobile number, password and OTP rules, identical to the Flutter app.

Use `#if canImport(FoundationNetworking) import FoundationNetworking #endif` wherever
`URLSession` or `URLRequest` is used, so the code compiles on Linux.

## MahamFeatures

Swift 6 language mode. Imports `Foundation`, `Observation` and `MahamCore` only.

- View models are `@MainActor @Observable public final class` types. They take repositories and
  service protocols in `init`, expose plain state, and have `async` methods for actions.
- User-facing text is never a literal. A view model exposes an `LKey` or a `DisplayText`
  (a key with arguments, or text that is already final such as a server message).
- `SessionStore` owns the signed-in state: restoring a session at launch, sign-in, the
  two-factor step, sign-out, forced sign-out, and the current user with their permissions.
- Navigation state (selected tab, path per tab) is plain data here; the views bind to it.
- Every view model has unit tests that run on Linux with stub repositories.

### Localization keys

`LKey+Generated.swift` is produced by `tools/l10n/arb_to_native.py` from the Flutter ARB files:
2,861 keys in English, Arabic, Hindi and Urdu. Do not edit it. Arguments are positional
(`%1$@`, `%2$@`) in the order shown in the comment beside each key, and are always passed as
strings.

Text that exists only in the native app goes in `Resources/Native.xcstrings` with all four
languages, and its key is declared in `LKey+Native.swift` as `LKey("name", table: "Native")`.

## App target

Swift 5 language mode. UI code runs on the main actor.

- `MahamSecurityApp` creates one `AppEnvironment` (repositories, services, `SessionStore`,
  `Localizer`) and puts it in the SwiftUI environment.
- `RootView` switches on `SessionStore.state`: launching, signed out, two-factor, signed in.
- `MainTabView` is a `TabView(selection:)` using `.tabItem` and `.tag`. Each tab owns a
  `NavigationStack(path:)` and declares `.navigationDestination(for: Route.self)`.
- Views hold their view model in `@State` and read shared objects with
  `@Environment(Type.self)`.
- `Localizer` is `@Observable`. `localizer(.someKey)` returns the text in the chosen language.
  Changing the language updates every visible screen at once, sets the layout direction
  (right-to-left for Arabic and Urdu), and is sent to the server in the `lang` header.

## Liquid Glass

Liquid Glass is the iOS 26 material for the control layer that floats above content. The app
uses it in two ways.

1. Standard components. Built with Xcode 26, `TabView`, navigation bars and toolbars, sheets,
   alerts, menus, search fields and standard controls are drawn in Liquid Glass on iOS 26 and
   in the previous style on iOS 17 and 18, with no code. So: use the standard components, and
   do not replace their backgrounds. No custom tab bar, no `toolbarBackground` colours, no
   opaque sheet backgrounds.
2. Custom controls, only through the wrappers in `DesignSystem/Glass.swift`. They use
   `glassEffect` on iOS 26 and a system material with a hairline border on iOS 17 and 18.
   No other file may call an iOS 26 API directly.

| Wrapper | Use |
| --- | --- |
| `.mahamGlass(in:tint:interactive:)` | A floating control: the check-in control, the SOS button, a floating filter bar |
| `MahamGlassGroup { }` | Wraps glass controls that sit close together so they blend and morph as one |
| `.mahamPrimaryButtonStyle()` | The one main action on a screen |
| `.mahamSecondaryButtonStyle()` | Other actions |
| `MahamBackground` | The soft brand gradient behind scrolling content, which gives glass something to refract |
| `MahamCard` | A solid surface for content. Cards are not glass. |

Rules:

- Glass is for controls and navigation, never for content. List rows and cards are solid.
- Never place glass on top of glass.
- One tinted glass control per screen at most: brand tint for the main action, red for SOS,
  green for "checked in".
- Content scrolls under the bars. Do not add opaque headers that block it.
- On iOS 26 the tab bar minimises on scroll, and while the user is checked in a bottom accessory
  above the tab bar shows the running shift timer.
- Use `leading` and `trailing`, never `left` and `right`. Use SF Symbols that mirror
  (`chevron.forward`, `arrow.backward`).
- Support Dynamic Type and dark mode on every screen. Minimum tap target 44 by 44 points.

## Writing SwiftUI that compiles the first time

The views cannot be compiled on Linux. They are compiled by the macOS build on GitHub Actions
(`.github/workflows/ios.yml`). To keep that loop short:

- Syntax-check every Swift file before finishing: `swiftc -frontend -parse <files>`.
- Use only APIs that exist in iOS 17.0. These are newer and must not be used outside
  `DesignSystem/Glass.swift` and `#available` checks: the `Tab` type, `MeshGradient`,
  `navigationTransition`, `ScrollPosition`, `onScrollGeometryChange`, `presentationSizing`,
  `toolbarVisibility`, `TabSection`, `Group(subviews:)`, `@Previewable`, the `wiggle`,
  `breathe` and `rotate` symbol effects, and everything named `glass`.
- Use the two-parameter `onChange(of:) { oldValue, newValue in }`.
- Keep each `body` short and split large views into small ones. Give closures and long
  expressions explicit types.
- Do not use asset-symbol shorthand such as `Image(.logo)`. Use `Image("Logo")` and the colour
  tokens defined in code.
- No force unwraps and no `fatalError` outside previews.
- When unsure whether an API exists or what its exact signature is, use a simpler one you are
  sure of.

## Building and testing

```bash
# Logic and its tests (Linux or macOS)
swift test --package-path ios/Packages/MahamKit

# The app (macOS with Xcode 26 or newer)
xcodebuild -project ios/MahamSecurity.xcodeproj -scheme MahamSecurity \
  -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Debug builds talk to the development server and Release builds to production. The values come
from `ios/Config/Development.xcconfig` and `Production.xcconfig`, which
`tools/config/sync_native_config.py` writes.
