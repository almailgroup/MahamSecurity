# Uploading the iOS app to TestFlight

The app is built, signed and uploaded by GitHub's Mac machines through the
**iOS TestFlight** workflow (`.github/workflows/ios-testflight.yml`). No Mac is needed on
your side. You set it up once (parts 1 to 3); after that every new build is one click.

## What you need

- An Apple account with the **Account Holder** or **Admin** role on the Apple Developer team
  that owns MAHAM (`solutions.maham`).
- Access to this GitHub repository's settings.
- About 10 minutes. A phone browser is enough.

## Part 1. Create an App Store Connect API key (once)

1. Go to **appstoreconnect.apple.com** and sign in. If you belong to several teams, switch to
   the team that owns MAHAM.
2. Open **Users and Access**, then the **Integrations** tab, then **App Store Connect API**, then
   **Team Keys**.
   - If you see **Request Access**, tap it and accept the terms. Only the Account Holder can do
     this, once. Then reload the page.
3. Tap **+** (Generate API Key).
   - **Name:** `GitHub TestFlight`
   - **Access:** **Admin**. Admin is needed so the build can create its own signing certificate.
   - Tap **Generate**.
4. Note two values:
   - **Issuer ID**, at the top of the page (there is a Copy button).
   - **Key ID**, in the new key's row.
5. Tap **Download API Key**. You get `AuthKey_XXXXXXXXXX.p8`. Apple lets you download it
   **only once**.

## Part 2. Copy the key's text

- **Computer:** open the `.p8` file with Notepad or TextEdit and copy everything.
- **iPhone:** **Files** app → **Downloads** → long-press the file → **Rename** → change `.p8` to
  `.txt` → tap the file → select all → **Copy**.

The text starts with `-----BEGIN PRIVATE KEY-----` and ends with `-----END PRIVATE KEY-----`.
Copy those lines too.

## Part 3. Add three secrets to GitHub (once)

1. Open **github.com/almailgroup/MahamSecurity/settings/secrets/actions** in a browser (the
   GitHub phone app cannot do this).
2. Tap **New repository secret** three times, with these names exactly:

   | Name | Value |
   | --- | --- |
   | `APP_STORE_CONNECT_KEY_ID` | the Key ID |
   | `APP_STORE_CONNECT_ISSUER_ID` | the Issuer ID |
   | `APP_STORE_CONNECT_KEY` | the whole key text from part 2 |

3. Delete the `.p8` file from your device, or keep it somewhere safe. Never paste it into a chat
   or an email.

## Part 4. Start the upload (every new build)

1. Open the repository's **Actions** tab.
2. Choose **iOS TestFlight** in the list on the left.
3. Tap **Run workflow**, keep the branch `main`, leave **Build number** empty, and tap the green
   **Run workflow** button.
4. Wait 15 to 20 minutes.
   - **Green tick:** the build was uploaded.
   - **Red cross:** open the run and read the "List errors" step, or ask for help.
   - **Cancelled, "not acquired by Runner":** GitHub had no Mac free. Open the run and tap
     **Re-run jobs**, or try again later.

The build number goes up by itself (200 plus the run number). It must be higher than every
build already uploaded for version 2.0.0; if it is not, type a higher number in the
**Build number** box when you start the run.

## Part 5. Apple processing

Apple processes the upload, usually in 15 to 30 minutes and sometimes longer, then emails you.
The build appears in App Store Connect under **MAHAM → TestFlight** as version **2.0.0**.

If App Store Connect asks about **export compliance**, answer as for the earlier MAHAM builds.
The app declares that it uses no encryption that needs export documents
(`ITSAppUsesNonExemptEncryption` is `NO` in `ios/Config/Info.plist`).

## Part 6. Invite testers

**People in your company (no Apple review):**

1. **TestFlight → Internal Testing → +**, create a group such as "MAHAM team".
2. Add testers. They must be users in your App Store Connect account (Users and Access).
3. Add build 2.0.0 to the group. Testers get an email at once.

**People outside your company:**

1. **TestFlight → External Testing → +**, create a group and add the build.
2. Fill in the test information, including a sign-in account Apple's reviewer can use.
3. Apple's beta review usually takes about a day. Then share the invitation link or add
   testers by email.

**Testers** install the **TestFlight** app from the App Store, open the invitation, and tap
**Install**.

## What testers should know

- TestFlight builds use the **production server**. Testers sign in with real MAHAM accounts.
- Installing replaces the App Store version of MAHAM on that phone, because both use
  `solutions.maham`. Reinstalling from the App Store brings the store version back.
- This is stage 1 of the native app: sign-in, settings, home, check-in and check-out,
  attendance and notifications work. Other menu items show "not available in this version
  yet".
- App Store users are not affected until a version is submitted for App Store review.
- Push notifications use the existing Firebase project (`security-saas-19052025`). They work
  if that project has your Apple push key: Firebase console → Project settings → Cloud
  Messaging → Apple app configuration.

## Details for engineers

- Team ID: `DYM37SL42Z` (`ios/Config/Base.xcconfig`). Change it there if the app belongs to
  another team.
- The workflow archives the **Release** configuration, which uses
  `ios/Config/Production.xcconfig`, with automatic signing through the API key
  (`-allowProvisioningUpdates`), and exports with method `app-store-connect`, destination
  `upload`.
- The app icon is `ios/MahamSecurity/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png`,
  generated by `tools/icons/generate_app_icons.py`.
