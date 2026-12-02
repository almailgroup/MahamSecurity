package solutions.maham.core.country

import solutions.maham.core.validation.PhoneRule

/**
 * A country of the calling-code picker.
 *
 * @property isoCode the two-letter code, upper case.
 * @property iso3Code the three-letter code, upper case.
 * @property name the English name.
 * @property arabicName null for the few countries the picker data has no Arabic name for.
 * @property phoneRule the calling code and the length limits of a national number.
 */
data class Country(
    val isoCode: String,
    val iso3Code: String,
    val name: String,
    val arabicName: String?,
    val phoneRule: PhoneRule,
) {
    val dialCode: String
        get() = phoneRule.dialCode

    /**
     * The name in the app language [languageCode]. The picker data has Arabic names only, so
     * Hindi and Urdu show the English name, as the Flutter app does.
     */
    fun displayName(languageCode: String): String =
        if (languageCode == ARABIC) arabicName ?: name else name

    /**
     * The flag as an emoji: the two letters of [isoCode] as regional indicator symbols. The
     * system font draws it, so the app ships no flag images.
     */
    val flagEmoji: String
        get() = buildString {
            for (letter in isoCode) appendCodePoint(REGIONAL_INDICATOR_A + (letter.uppercaseChar() - 'A'))
        }

    private companion object {
        const val ARABIC = "ar"
        const val REGIONAL_INDICATOR_A = 0x1F1E6
    }
}

/** The countries of the picker, in the order it lists them. */
object Countries {

    val all: List<Country>
        get() = COUNTRY_LIST

    /** Kuwait: what every mobile number field starts with. */
    val default: Country = COUNTRY_LIST.first { it.iso3Code == "KWT" }

    fun byIsoCode(isoCode: String?): Country? =
        COUNTRY_LIST.firstOrNull { it.isoCode.equals(isoCode, ignoreCase = true) }

    /**
     * The country of a stored number's calling code, such as `965`. Several countries share
     * some codes; the first of them in the list is taken, as the Flutter country picker does.
     */
    fun byDialCode(dialCode: String?): Country? {
        val code = dialCode?.trim()?.removePrefix("+")?.takeIf { it.isNotEmpty() } ?: return null
        return COUNTRY_LIST.firstOrNull { it.dialCode == code }
    }

    /**
     * The countries whose English name, two- or three-letter code, calling code or Arabic name
     * contains [query]. A blank query returns every country.
     */
    fun search(query: String): List<Country> {
        val wanted = query.trim().lowercase()
        if (wanted.isEmpty()) return COUNTRY_LIST
        return COUNTRY_LIST.filter { country ->
            country.name.lowercase().contains(wanted) ||
                country.isoCode.lowercase().contains(wanted) ||
                country.iso3Code.lowercase().contains(wanted) ||
                country.dialCode.contains(wanted) ||
                country.arabicName?.contains(wanted) == true
        }
    }
}
