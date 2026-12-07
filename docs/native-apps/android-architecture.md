# Android app architecture

The native Android app replaces the Flutter app under the same application id,
`solutions.maham`. It is written in Kotlin with Jetpack Compose and Material 3.

## Toolchain

| Item | Value |
| --- | --- |
| Gradle | 9.9.3 (wrapper) |
| Android Gradle Plugin | 9.5.3, with its built-in Kotlin support. Do not apply `org.jetbrains.kotlin.android`. |
| Kotlin | 2.4.21 |
| JDK | 21 to run Gradle; bytecode target 17 |
| compileSdk | 37.1 (current AndroidX libraries require it) |
| targetSdk | 36 |
| minSdk | 24, the same as the Flutter app |
| Version | 2.0.0 (code 100), higher than the Flutter app's 1.0.1 (18) |

All library versions are in `android/gradle/libs.versions.toml`. Add a library there, never
inline in a build file.

## Layout

```
android/
  settings.gradle.kts, build.gradle.kts, gradle.properties, gradle/libs.versions.toml
  config/dev.properties, config/prod.properties     Server settings per flavour (generated)
  core/                                             Pure Kotlin (JVM) module, no Android imports
    src/main/kotlin/solutions/maham/core/
      crypto/        PayloadCipher
      network/       OkHttp interceptors, token refresh, envelope, errors, Retrofit services
      model/         Serializable models that mirror the server JSON
      repository/    One repository per domain
      session/       Token storage interface, session state
      validation/    Email, mobile, password and OTP rules
    src/test/kotlin/                                JVM unit tests
  app/                                              The Android application
    src/main/java/solutions/maham/
      MahamApplication.kt, MainActivity.kt
      di/            Hilt modules
      data/          Android implementations: token storage, preferences, push, sockets
      designsystem/  Theme (colour, type, shape) and shared composables
      navigation/    Routes, nav host, bottom bar
      platform/      Location, camera, permissions
      feature/<name>/  Screen composables, ViewModel, UI state for one feature
    src/main/res/    values, values-ar, values-hi, values-ur (strings.xml is generated)
    src/test/java/   ViewModel unit tests (JVM)
```

Rule: code that needs no Android import belongs in `:core`, where its tests are fast.

## Flavours and settings

Two flavours in the `environment` dimension: `dev` (development server) and `prod`
(production). Both use the application id `solutions.maham`, because the Firebase
configuration file lists only that id. Server URLs and the payload keys are read from
`android/config/<flavour>.properties` into `BuildConfig` fields. Those files are written by
`tools/config/sync_native_config.py`.

## :core

- `PayloadCipher`: AES-256-CBC with PKCS#7 and an HMAC-SHA256 tag (`javax.crypto`). See
  `01-networking.md`. It is covered by the same test vectors as the iOS implementation.
- OkHttp pipeline, in order: a headers interceptor (`type`, `timezone`, `lang`,
  `Authorization`), an encryption interceptor (encrypts JSON bodies, decrypts JSON responses
  that carry `mac`), and an `Authenticator` that on HTTP 401 refreshes the token once, with one
  refresh shared by all waiting requests, then retries.
- `kotlinx.serialization` with a lenient `Json` (`ignoreUnknownKeys`, `coerceInputValues`,
  `explicitNulls = false`, `isLenient`). Models give every field a default. Where the server
  sends a number as a string or the reverse, use a tolerant serializer. An unknown enum value
  maps to `UNKNOWN`.
- Retrofit interfaces declare the endpoints. A single helper unwraps the response envelope and
  turns failures into `ApiException` with the server message.
- Repositories expose `suspend` functions that return models or throw `ApiException`.

## :app

- Single activity (`MainActivity`, an `AppCompatActivity`), edge to edge, Compose for all UI.
- Hilt for dependency injection. ViewModels are `@HiltViewModel` and expose one
  `StateFlow<UiState>`; one-off events go through a `Channel`.
- Navigation Compose with type-safe routes (`@Serializable` objects and classes).
- Material 3 with the MAHAM colour scheme for light and dark. Dynamic colour is off so the
  brand colours hold. Use `Scaffold`, `NavigationBar`, top app bars with scroll behaviour,
  `ModalBottomSheet`, and the Material date and time pickers.
- Language: `AppCompatDelegate.setApplicationLocales`, with `res/xml/locales_config.xml`
  declared in the manifest. That switches the language at once, persists it, mirrors the layout
  for Arabic and Urdu, and shows the app in the system's per-app language settings. The chosen
  code is sent to the server in the `lang` header.
- Every user-facing string is a string resource. `strings.xml` in the four `values` folders is
  generated from the Flutter ARB files by `tools/l10n/arb_to_native.py` (2,861 strings; the
  name is the Flutter key in snake_case; arguments are positional `%1$s`). Do not edit those
  files. Strings that exist only in the native app go in `strings_native.xml`, in all four
  languages.
- Use `start` and `end`, never `left` and `right`. Use auto-mirrored icons for arrows.
- Tokens are stored encrypted with the Android Keystore. Nothing secret is logged.

## Large, clear controls

Most users are guards with little smartphone experience, so every control is big, labelled and
looks like a button. Use the design-system components in `designsystem/component`, never raw
Material buttons, chips, checkboxes or dialogs on a screen. The sizes are tokens in
`designsystem/theme/Dimens.kt`:

| Token | Size | Used for |
| --- | --- | --- |
| `Sizes.buttonHeight` | 56dp | every button |
| `Sizes.keyActionHeight` | 64dp | key guard actions (`ButtonSize.KEY`) |
| `Sizes.touchTarget` | 56dp | the tap area of icon buttons, top-bar actions and small tappable things; also `LocalMinimumInteractiveComponentSize` |
| `Sizes.listRowMinHeight` | 64dp | list rows and toggle rows |
| `Sizes.chipMinHeight` | 48dp | chips and segmented choices |
| `Spacing.betweenButtons` | 12dp | the gap between any two controls |

Button labels are 18sp semibold (`MahamTheme.controlType.button`), 20sp on key actions; they
wrap and are never cut. Labels meet 4.5:1; a busy button shows a spinner and keeps its size.

- `PrimaryButton` (filled) for the main action, `SecondaryButton` (outlined) for the others,
  `MahamTextButton` (tinted shape) in card footers. All three take `leadingIcon`, `size` and
  `destructive` (the deep red of `MahamTheme.destructive`; confirm the action first).
- `KeyActionButton`: full width, 64dp, icon and word. Use it for check-in and check-out, SOS,
  task updates, sending a chat or support message, and submitting a guard's form.
  `FormSubmitBar` puts one in a `BottomActionBar`.
- `BottomActionBar` pins a screen's main actions to its foot; `AddButtonBar` is the labelled
  add button that replaces a floating "+".
- `StackedButtons` lays buttons out full width, the same size, 12dp apart, main action first and
  the safe choice last. `MahamDialog`, `ConfirmationDialog`, `NoticeDialog`, `SheetButtons`,
  `FilterButtons` and `BottomActionBar` use it. `DecisionButtons` is approve and reject as key
  buttons inside one of them. `FlowButtons` wraps tinted card actions onto more rows.
- Top bars: `TopBarAction` shows the word next to the icon while the actions fit in half the
  bar, and only the icon (with the word as its accessibility label) otherwise. `FilterButton`
  and `ExportMenuButton` are built on it, `TopBarBusy` holds its place while work runs, and
  `MenuItem` is a 56dp menu entry.
- `MahamIconButton` (56dp; `showLabel` adds the word on a tinted shape) only where a labelled button
  does not fit, such as a composer's attach button or a card's edit and delete; give it a
  `contentDescription`. `OverlayCloseButton` closes a photo viewer.
- Choices: `ChoiceChip` and `ChoiceChips` for days and filters, `SegmentedChoice` for two or
  three options side by side, `ChoiceRow`, `CheckboxRow` and `SwitchRow` for lists. The whole
  row answers a tap, the words included.

Check a new or changed component in `DesignSystemCatalog.kt` in light, dark, Arabic, the
largest text size and on a 320dp-wide phone. `LargeControlsTest` checks the sizes.

## Building and testing

```bash
cd android
./gradlew :core:test :app:testDevDebugUnitTest      # unit tests
./gradlew :app:assembleDevDebug                     # debug APK for the development server
./gradlew :app:lintDevDebug                         # Android lint
```

Run one Gradle build at a time in this folder. If dependency downloads fail with HTTP 429,
add `--max-workers=2` and run again; downloaded files are cached.
