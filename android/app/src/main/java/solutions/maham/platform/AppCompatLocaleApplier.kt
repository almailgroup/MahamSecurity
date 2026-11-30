package solutions.maham.platform

import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import solutions.maham.core.settings.LocaleApplier

/**
 * The app language through AppCompat's per-app locales. On Android 13 and later that is the
 * system's own per-app language, so the choice also shows in the system settings; below, AppCompat
 * applies it and keeps it (see `autoStoreLocales` in the manifest). Either way the screens
 * switch at once and Arabic and Urdu mirror the layout.
 *
 * Both calls need an activity to exist: before the first one is created AppCompat has not yet
 * read what it stored, and on Android 13 and later it has no way to reach the system service.
 */
class AppCompatLocaleApplier : LocaleApplier {

    override fun appliedLanguageTag(): String? =
        AppCompatDelegate.getApplicationLocales().get(0)?.toLanguageTag()

    override fun apply(languageTag: String) {
        AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(languageTag))
    }
}
