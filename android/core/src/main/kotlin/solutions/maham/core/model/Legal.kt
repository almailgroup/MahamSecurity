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
