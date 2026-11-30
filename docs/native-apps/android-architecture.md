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

## Building and testing

```bash
cd android
./gradlew :core:test :app:testDevDebugUnitTest      # unit tests
./gradlew :app:assembleDevDebug                     # debug APK for the development server
./gradlew :app:lintDevDebug                         # Android lint
```

Run one Gradle build at a time in this folder. If dependency downloads fail with HTTP 429,
add `--max-workers=2` and run again; downloaded files are cached.
