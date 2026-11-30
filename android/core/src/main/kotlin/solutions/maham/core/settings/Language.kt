package solutions.maham.core.settings

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.network.LanguageProvider
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/**
 * The four languages of the app, in the order every picker shows them.
 *
 * @property code what is stored, sent in the `lang` header and sent as the user's `language`.
 * @property nativeName the name shown in pickers; it is not translated.
 */
enum class AppLanguage(val code: String, val nativeName: String, val isRightToLeft: Boolean) {
    ENGLISH("en", "English", isRightToLeft = false),
    ARABIC("ar", "العربية", isRightToLeft = true),
    HINDI("hi", "हिन्दी", isRightToLeft = false),
    URDU("ur", "اردو", isRightToLeft = true);

    companion object {
        /** A fresh install starts in English whatever the device language is, as in Flutter. */
        val DEFAULT = ENGLISH

        fun fromCode(code: String?): AppLanguage? = entries.firstOrNull { it.code == code }

        /** Reads a BCP 47 tag such as `ar` or `ar-KW` by its language part. */
        fun fromLanguageTag(tag: String?): AppLanguage? =
            fromCode(tag?.substringBefore('-')?.substringBefore('_')?.lowercase())
    }
}

/** The platform side of the language: what the operating system applies to the app's screens. */
interface LocaleApplier {

    /** The language tag applied to this app, or null while the app follows the device language. */
    fun appliedLanguageTag(): String?

    /** Switches the app's screens to [languageTag] at once. Call it on the main thread. */
    fun apply(languageTag: String)
}

/**
 * The app language: one value per device, kept across sign-outs, applied without a restart.
 *
 * It is also the source of the `lang` header, so [languageCode] answers from memory.
 */
class LanguageManager(
    private val store: PreferenceStore,
    private val applier: LocaleApplier,
) : LanguageProvider {

    private val current = MutableStateFlow(AppLanguage.DEFAULT)

    val language: StateFlow<AppLanguage> = current.asStateFlow()

    /** Reads the stored choice. Run it once at process start, before the first request. */
    suspend fun load() {
        current.value = AppLanguage.fromCode(store.string(PreferenceKeys.LANGUAGE_CODE)) ?: AppLanguage.DEFAULT
    }

    /**
     * Stores and applies [language]. Telling the server (`language` of the profile) is the
     * language screen's job, because it needs a session.
     */
    suspend fun select(language: AppLanguage) {
        store.putString(PreferenceKeys.LANGUAGE_CODE, language.code)
        current.value = language
        applier.apply(language.code)
    }

    /**
     * Brings this state and the platform in line once a screen exists.
     *
     * The platform wins when it names one of the four languages: that is how a change made in
     * the system's per-app language settings arrives. When the platform has no choice yet (a
     * fresh install), the stored language is applied, which makes the app start in English.
     */
    suspend fun syncWithPlatform() {
        val applied = AppLanguage.fromLanguageTag(applier.appliedLanguageTag())
        when {
            applied == null -> applier.apply(current.value.code)
            applied != current.value -> {
                store.putString(PreferenceKeys.LANGUAGE_CODE, applied.code)
                current.value = applied
            }
        }
    }

    override fun languageCode(): String = current.value.code
}
