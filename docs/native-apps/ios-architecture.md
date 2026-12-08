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
- The tab bar always stays in place: it does not minimise on scroll, on any iOS version. Switching
  tabs from the bar gives a light selection haptic (`NavigationState.selectFromBar`). Nothing
  floats above it: the worked time is shown only on Home's attendance card.
- Use `leading` and `trailing`, never `left` and `right`. Use SF Symbols that mirror
  (`chevron.forward`, `arrow.backward`).
- Support Dynamic Type and dark mode on every screen. Minimum tap target 48 by 48 points
  (56 for stand-alone toolbar and header buttons): see "Large, clear controls".

## Large, clear controls

Most people using the app are guards with little smartphone experience, so the owner's rule
is that every action looks like a button and is large, worded and hard to miss. The sizes
live in `MahamSize` and `MahamSpacing` (`DesignSystem/MahamTokens.swift`); screens use the
components below and never set their own control sizes.

| Token | Value | Use |
| --- | --- | --- |
| `MahamSize.control` | 56 | Every button, text field and picker field |
| `MahamSize.keyAction` | 64 | Key guard actions: check in and out, SOS, start, finish and log a task, apply for leave, add and submit a report, approve and reject, send |
| `MahamSize.minimumTapTarget` | 48 | The least hit area of anything tappable, both ways |
| `MahamSize.iconButton` | 56 | A stand-alone icon button in a toolbar or header |
| `MahamSize.compactControl` | 48 | A compact button: secondary actions inside a card or row (Read more, Delete, Edit, Call) |
| `MahamSize.listRow` | 64 | The least height of a list, menu or choice row; the whole row is tappable |
| `MahamSize.chip` | 48 | A chip, a filter tab, one choice of a segmented choice |
| `MahamSpacing.betweenButtons` | 12 | The least space between two neighbouring controls |

Labels use `MahamControlText` through `MahamControlLabel`: 18 point semibold on regular and key
buttons, 17 on compact buttons and chips, growing with the text size up to 1.5 times the default.
A label stays on one line when it fits, otherwise wraps between words (two lines at most) or
shrinks to 80%; a word is never split and a label is never cut. Labels start with a capital
letter. Symbols are smaller than their words (`MahamIconSize`: about 85% of the label beside
them, 20 in icon buttons, toolbars and list rows). Buttons that share a row go in
`MahamButtonRow`, which puts them side by side only while every label fits on one line and
stacks them full width otherwise. Main actions carry a symbol beside their words; a guard action
is never a symbol alone.

| Component | Use |
| --- | --- |
| `MahamButton(title, systemImage:, kind:, size:, role:, isLoading:)` | Every button. `kind`: `.primary` (one a screen), `.secondary`, `.text` (rare, such as "Resend code"). `size: .key` for the key actions above, full width. `role: .destructive` draws it in the error colour |
| `BottomActionButton` | The main action of a list ("Add visitor", "Apply Leave"), full width at the bottom in `.safeAreaInset(edge: .bottom)`. It replaces floating and corner add buttons; the empty state then says `addWithBottomButton` |
| `MahamIconButton(title, spokenTitle:, systemImage:, titlePlacement:, style:)` | An action beside content: clear, copy, remove, attach. 48 by 48 at least (compact), 56 in a toolbar or header. `titlePlacement: .below` or `.beside` shows the word; `.hidden` only for a symbol everyone knows inside a field (clear, show password) |
| `MahamIconMenuLabel` | The label of a `Menu` that looks like an icon button with its word |
| `MahamToolbarButton`, `MahamToolbarLabel`, `ListFilterButton` | Toolbar actions with symbol and word ("Filter", "Edit", "Download", "More"); the word is dropped only at the accessibility text sizes |
| `MahamChip`, `MahamChipBar`, `MahamSegmentedPicker` | Tabs and one-of-a-few choices; replace the 32 point system segmented control |
| `MahamMenuPicker`, `FieldValueLabel` | A choice from a list in a field the size of a text field; replaces the menu picker, which is only as big as its words |
| `MahamDatePickerField`, `OptionalDateField` | A day, a time or both in a 56 point field that opens the calendar or the wheel in a sheet with a large "OK"; replaces the 34 point compact date picker |
| `MahamSwitchToggleStyle`, `MahamCheckboxToggleStyle`, `CheckboxRowLabel` | Switches and tick boxes hit together with their label across a 64 point row |
| `MahamListRow` | A 64 point row, tappable across its width |
| `MahamCardActions`, `TaskActionBar` | The actions of a card with their words, 12 points apart, side by side while they fit and stacked otherwise. Destructive actions (the error tint) sit apart below a hairline; approve and reject (`TaskActionItem.isKey`) are 64 points tall and full width |
| `mahamDialog`, `mahamConfirmation`, `MahamSheet` | Dialogs and confirmations as sheets with stacked, full-width buttons of one size, the safe choice first. Do not use `.alert` or `.confirmationDialog`: their buttons are system sized |

Rules:

- A destructive action is in the error colour (`MahamColor.error`, `errorText`, `onError`),
  apart from the others, and asks before it acts.
- Do not hide an action behind a swipe or a long press alone; a swipe may repeat a button
  that is on screen. The one exception is a chat message's actions (reply, copy, delete),
  on a long press as in every messaging app.
- A toolbar holds at most two or three worded items. The add action of a list is a
  `BottomActionButton`, not a toolbar or floating button.
- Text and symbols on controls keep WCAG AA contrast: `MahamColor.brandText` and `errorText`
  on tinted backgrounds, `onBrand` and `onError` on filled ones.
- Check each screen at the largest accessibility text size, in Arabic (right to left) and on
  the smallest phone (320 points wide): side-by-side controls fall back to a column.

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
