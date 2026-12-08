package solutions.maham.core.broadcast

import java.time.LocalDate
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.session.AccessRule
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.shifting.ChangeLog
import solutions.maham.core.task.AttachmentRules

/**
 * Who may read and send the company's notifications and emails from Settings. The keys are the
 * Flutter app's (`send_notification_list_view.dart`, `send_email_list_view.dart`) and the
 * server's (`sendNotificationRoutes.ts`, `sendEmailRoutes.ts`): the server asks only for the
 * add key to send, the Flutter list also asks for the list key before it shows its buttons.
 */
object BroadcastRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val NOTIFICATION_LIST = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_NOTIFICATION_LIST))

    /** The list's send and resend buttons. */
    val NOTIFICATION_SEND = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_NOTIFICATION_LIST, Permission.COMPANY_SEND_NOTIFICATION_ADD))

    /** The send form itself. */
    val NOTIFICATION_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_NOTIFICATION_ADD))

    val EMAIL_LIST = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_EMAIL_LIST))

    /** The list's add button. */
    val EMAIL_SEND = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_EMAIL_LIST, Permission.COMPANY_SEND_EMAIL_ADD))

    /** The send form itself. */
    val EMAIL_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SEND_EMAIL_ADD))

    /** "Visible To", in the Flutter menu's order. */
    val TARGETS: List<BroadcastTarget> = listOf(
        BroadcastTarget.COMPANY,
        BroadcastTarget.SITE_MANAGEMENT,
        BroadcastTarget.SITE_SUPERVISOR,
        BroadcastTarget.EMPLOYEE,
    )

    /** The language tabs of the details, in the Flutter dialog's order (`sendNotificationLanguageCodes`). */
    val NOTIFICATION_DETAIL_LANGUAGES: List<AppLanguage> =
        listOf(AppLanguage.ENGLISH, AppLanguage.HINDI, AppLanguage.ARABIC, AppLanguage.URDU)

    /** A notification's title and text once typed (`ExtraInput.dirty` of the Flutter form). */
    val NOTIFICATION_TITLE = PolicyTextRule(minLength = 5, maxLength = 150, needsLetter = true)
    val NOTIFICATION_DESCRIPTION = PolicyTextRule(minLength = 10, maxLength = 500, needsLetter = true)

    /** An email's subject once typed, and its text counted without its formats. */
    val EMAIL_SUBJECT = PolicyTextRule(minLength = 5, maxLength = 150, needsLetter = true)
    val EMAIL_DESCRIPTION = PolicyTextRule(minLength = 10, maxLength = 5000, needsLetter = true)

    /** The language tabs of an email's details, in the Flutter dialog's order (`sendEmailLanguageCodes`). */
    val EMAIL_DETAIL_LANGUAGES: List<AppLanguage> =
        listOf(AppLanguage.ENGLISH, AppLanguage.ARABIC, AppLanguage.HINDI, AppLanguage.URDU)

    /** The files an email takes (Flutter `validateEmailAttachmentFiles`). */
    val EMAIL_FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 6)

    /** Where an email's files are stored (Flutter `folderType`). */
    const val EMAIL_UPLOAD_FOLDER = "send-email"

    /** The date under each notification and email, on the company's clock. */
    const val SENT_AT_PATTERN = "dd MMM yyyy, hh:mm a"
}

/**
 * The ticks of a people or role picker before "Apply" (Flutter `_MultiSelectDialog`).
 *
 * @property allIds the choices, in the list's order.
 */
data class BroadcastPick(val allIds: List<String>, val chosen: List<String>) {

    /** "Select All" is ticked when as many are chosen as there are choices. */
    val isAllChosen: Boolean
        get() = allIds.isNotEmpty() && chosen.size == allIds.size

    fun isChosen(id: String): Boolean = id in chosen

    fun toggle(id: String): BroadcastPick = copy(chosen = if (id in chosen) chosen - id else chosen + id)

    fun toggleAll(): BroadcastPick = copy(chosen = if (isAllChosen) emptyList() else allIds)
}

/** One choice of a people or role picker. */
data class BroadcastChoice(val id: String, val label: String) {
    companion object {
        /** A site or an employee shows its email address, else its name (Flutter `labelOf`). */
        fun emailFirst(option: BroadcastOption): BroadcastChoice? {
            val id = option.id?.takeIf { it.isNotEmpty() } ?: return null
            return BroadcastChoice(id, option.email?.takeIf { it.isNotEmpty() } ?: option.name?.takeIf { it.isNotEmpty() } ?: "-")
        }

        fun nameOnly(option: BroadcastOption): BroadcastChoice? {
            val id = option.id?.takeIf { it.isNotEmpty() } ?: return null
            return BroadcastChoice(id, option.name?.takeIf { it.isNotEmpty() } ?: "-")
        }
    }
}

/**
 * What the sent email list is narrowed to besides its search (Flutter `showSendEmailFilterDialog`):
 * an audience, or all, and a range of days. A day that would leave the range backwards clears
 * the other end.
 */
data class SentEmailFilter(val target: BroadcastTarget? = null, val fromDate: LocalDate? = null, val toDate: LocalDate? = null) {

    val isApplied: Boolean
        get() = target != null || fromDate != null || toDate != null

    fun withFromDate(date: LocalDate?): SentEmailFilter =
        copy(fromDate = date, toDate = toDate?.takeUnless { date != null && it.isBefore(date) })

    fun withToDate(date: LocalDate?): SentEmailFilter =
        copy(toDate = date, fromDate = fromDate?.takeUnless { date != null && it.isAfter(date) })

    fun query(search: String?): SentEmailQuery = SentEmailQuery(
        search = search?.trim()?.takeIf { it.isNotEmpty() },
        target = target,
        fromDate = fromDate?.toString(),
        toDate = toDate?.toString(),
    )

    companion object {
        /** The date fields offer days from the start of the year five years back up to today. */
        const val YEARS_BACK = 5L

        /** "Visible To" of the filter: all audiences first, then each in the form's order. */
        val TARGETS: List<BroadcastTarget?> = listOf(null) + BroadcastRules.TARGETS
    }
}

/** Notifications sent on the form, so that the list loads again. */
class NotificationChanges : ChangeLog()

/** Emails sent on the form, so that the list loads again. */
class EmailChanges : ChangeLog()
