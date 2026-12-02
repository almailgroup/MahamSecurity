package solutions.maham.core.richtext

/** The rule of the link dialog of the Flutter editor: an address must start with a known scheme. */
object LinkAddress {

    private val PREFIXES = listOf(
        "http://", "https://", "ftp://",
        "mailto:", "tel:", "sms:", "callto:", "whatsapp:",
        "wtai:", "market:", "geopoint:", "ymsgr:", "msnim:",
        "gtalk:", "skype:", "sip:",
    )

    fun isValid(address: String): Boolean {
        val value = address.trim()
        return value.isNotEmpty() && PREFIXES.any(value::startsWith)
    }
}
