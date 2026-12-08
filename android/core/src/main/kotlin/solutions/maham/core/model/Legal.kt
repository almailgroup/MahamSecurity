package solutions.maham.core.model

import kotlinx.serialization.Serializable

/**
 * The three legal pages a company publishes for its people.
 *
 * @property value the `type` of `GET cms/get-cms`.
 */
enum class LegalDocumentType(val value: Int) {
    PRIVACY_POLICY(1),
    TERMS_AND_CONDITIONS(2),
    END_USER_LICENSE(3);

    companion object {
        /** An unknown value reads as the privacy policy, as in the Flutter app. */
        fun fromValue(value: Int?): LegalDocumentType = entries.firstOrNull { it.value == value } ?: PRIVACY_POLICY
    }
}

/**
 * One legal page in one language.
 *
 * @property description the page as HTML; null or empty when the company has not written it.
 */
@Serializable
data class LegalDocument(
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
)

/**
 * One legal page in every language, as `GET cms/get-cms` answers without a language: one member
 * per language code. A language that was never written is missing; so is the whole page.
 */
@Serializable
data class LegalTranslations(
    @Serializable(with = LegalDocumentSerializer::class) val en: LegalDocument? = null,
    @Serializable(with = LegalDocumentSerializer::class) val ar: LegalDocument? = null,
    @Serializable(with = LegalDocumentSerializer::class) val hi: LegalDocument? = null,
    @Serializable(with = LegalDocumentSerializer::class) val ur: LegalDocument? = null,
) {
    /** The HTML of the language with [code] (`en`, `ar`, `hi`, `ur`); empty when it was not written. */
    fun description(code: String): String = when (code) {
        "en" -> en
        "ar" -> ar
        "hi" -> hi
        "ur" -> ur
        else -> null
    }?.description.orEmpty()
}

internal object LegalDocumentSerializer : LenientObjectSerializer<LegalDocument>({ LegalDocument.serializer() })
