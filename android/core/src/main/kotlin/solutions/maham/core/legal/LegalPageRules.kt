package solutions.maham.core.legal

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.Access

/** Why one language of a legal page cannot be saved. */
enum class LegalTextError {
    /** Nothing to read: no text and no picture. */
    REQUIRED,

    /** More text than the server keeps, [LegalPageRules.MAX_LENGTH] characters. */
    TOO_LONG,
}

/**
 * The server's rules for a legal page (`cms/add-cms`), which it applies to the HTML of each of
 * the four languages, and who may change one.
 */
object LegalPageRules {

    /** The most text one language may have, counted as the server counts it. */
    const val MAX_LENGTH = 5000

    private val TAG = Regex("<[^>]*>")
    private val NBSP = Regex("&nbsp;", RegexOption.IGNORE_CASE)
    private val IMAGE_WITH_SOURCE = Regex("""<img\b[^>]*\bsrc\s*=\s*(?:"\s*[^"\s][^"]*"|'\s*[^'\s][^']*'|[^\s>"']+)""", RegexOption.IGNORE_CASE)

    /**
     * Who is offered the way into the editor: the company, and a company role with
     * `company_cms_update`, the only accounts the server takes a change from. The server also
     * wants `company_cms_page_view`, without which the page itself is not shown.
     */
    fun mayEdit(access: Access): Boolean =
        (access.accountType == AccountType.COMPANY || access.accountType == AccountType.COMPANY_ROLE) &&
            access.allows(Permission.COMPANY_CMS_UPDATE)

    /** Who may open the editor: whoever may read the page and is offered the editor. */
    fun mayOpenEditor(access: Access): Boolean = access.allows(Permission.COMPANY_CMS_PAGE_VIEW) && mayEdit(access)

    /** The length of the page's text as the server measures it: the tags removed, `&nbsp;` read as a space, trimmed. */
    fun textLength(html: String): Int = html.replace(TAG, "").replace(NBSP, " ").trim().length

    /** Whether the page has anything to read: text, or a picture with an address. */
    fun hasContent(html: String): Boolean = IMAGE_WITH_SOURCE.containsMatchIn(html) || textLength(html) > 0

    /** What the server would refuse about [html], or null. */
    fun error(html: String): LegalTextError? = when {
        !hasContent(html.trim()) -> LegalTextError.REQUIRED
        textLength(html) > MAX_LENGTH -> LegalTextError.TOO_LONG
        else -> null
    }
}
