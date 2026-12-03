package solutions.maham.feature.support

import androidx.annotation.StringRes
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.SupportHistoryEntry
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.support.SupportAssigneeLabel
import solutions.maham.core.support.SupportAssignmentError
import solutions.maham.core.support.SupportAssignType
import solutions.maham.core.support.SupportHistoryAction
import solutions.maham.core.support.SupportListTitle
import solutions.maham.core.support.SupportMenuLine
import solutions.maham.core.time.toJavaInstant
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.MahamTheme

@get:StringRes
internal val SupportTicketStatus.labelRes: Int
    get() = when (this) {
        SupportTicketStatus.CLOSED -> R.string.closed
        SupportTicketStatus.PENDING -> R.string.pending
        SupportTicketStatus.RESPONDED -> R.string.responded
    }

/** The Flutter `TicketStatus` colours: pending amber, closed red, responded green. */
internal val SupportTicketStatus.tone: StatusTone
    get() = when (this) {
        SupportTicketStatus.CLOSED -> StatusTone.DANGER
        SupportTicketStatus.PENDING -> StatusTone.PENDING
        SupportTicketStatus.RESPONDED -> StatusTone.SUCCESS
    }

@get:StringRes
internal val SupportTicketReviewStatus.labelRes: Int
    get() = when (this) {
        SupportTicketReviewStatus.PENDING_REVIEW -> R.string.pending_review
        SupportTicketReviewStatus.APPROVED -> R.string.approved
        SupportTicketReviewStatus.ESCALATED -> R.string.escalated
    }

/** The review colours of the Flutter enum: amber, green and red. */
internal val SupportTicketReviewStatus.color: Color
    @Composable
    @ReadOnlyComposable
    get() = when (this) {
        SupportTicketReviewStatus.PENDING_REVIEW -> MahamTheme.status.pending
        SupportTicketReviewStatus.APPROVED -> MahamTheme.status.success
        SupportTicketReviewStatus.ESCALATED -> MahamTheme.status.danger
    }

@StringRes
internal fun SupportListTitle.textRes(): Int = when (this) {
    SupportListTitle.ADMIN -> R.string.admin
    SupportListTitle.SITE_MANAGEMENT -> R.string.sites_management
    SupportListTitle.SITE_SUPERVISOR -> R.string.site_supervisor
    SupportListTitle.SUPPORT_TICKET -> R.string.support_ticket
    // The three below are two words joined, as in the Flutter title.
    SupportListTitle.EMPLOYEE_TICKETS -> R.string.employee
    SupportListTitle.SITE_MANAGEMENT_TICKETS -> R.string.sites_management
    SupportListTitle.SITE_SUPERVISOR_TICKETS -> R.string.site_supervisor
}

/** The title of a ticket list: the managed lists add "Support Ticket" to the writers' role. */
@Composable
@ReadOnlyComposable
internal fun SupportListTitle.text(): String = when (this) {
    SupportListTitle.EMPLOYEE_TICKETS, SupportListTitle.SITE_MANAGEMENT_TICKETS, SupportListTitle.SITE_SUPERVISOR_TICKETS ->
        "${stringResource(textRes())} ${stringResource(R.string.support_ticket)}"
    else -> stringResource(textRes())
}

@StringRes
internal fun SupportMenuLine.Kind.labelRes(): Int = when (this) {
    SupportMenuLine.Kind.ADMIN -> R.string.admin
    SupportMenuLine.Kind.EMPLOYEE -> R.string.employee
    SupportMenuLine.Kind.SITE_MANAGEMENT -> R.string.sites_management
    SupportMenuLine.Kind.SITE_SUPERVISOR -> R.string.site_supervisor
}

@Composable
@ReadOnlyComposable
internal fun SupportAssigneeLabel.text(): String = when (this) {
    is SupportAssigneeLabel.Name -> name
    SupportAssigneeLabel.PendingApproval -> stringResource(R.string.pending_approval)
    is SupportAssigneeLabel.SiteSupervisor -> "${stringResource(R.string.site_supervisor)}: $name"
    is SupportAssigneeLabel.SiteManagement -> "${stringResource(R.string.sites_management)}: $name"
    SupportAssigneeLabel.Nobody -> "-"
}

/** "Created by …": the role of the writer of a ticket of an employee, a role or a site; null for the viewer's own. */
@StringRes
internal fun writerRoleRes(userType: Int?): Int? = when (userType) {
    AccountType.GUARD.value -> R.string.employee
    AccountType.SITE_MANAGEMENT.value -> R.string.sites_management
    AccountType.SITE_SUPERVISOR.value -> R.string.site_supervisor
    AccountType.COMPANY_ROLE.value -> R.string.supervisor
    else -> null
}

@StringRes
internal fun SupportAssignType.labelRes(): Int = when (this) {
    SupportAssignType.ROLE -> R.string.member
    SupportAssignType.SITE_SUPERVISOR -> R.string.site_supervisor
    SupportAssignType.SITE_MANAGEMENT -> R.string.sites_management
}

@Composable
@ReadOnlyComposable
internal fun SupportAssignmentError.text(): String = stringResource(
    when (this) {
        SupportAssignmentError.ROLE_MISSING -> R.string.please_select_supervisor_role
        SupportAssignmentError.SITE_SUPERVISOR_MISSING -> R.string.please_select_site_supervisor
        SupportAssignmentError.SITE_MANAGEMENT_MISSING -> R.string.please_select_site_management
    },
)

/** The title of a step of a ticket's history; the server's own word for one the app does not know. */
@Composable
@ReadOnlyComposable
internal fun SupportHistoryEntry.title(): String = when (SupportHistoryAction.of(action)) {
    SupportHistoryAction.TICKET_CREATED -> stringResource(R.string.ticket_created_history)
    SupportHistoryAction.APPROVED -> stringResource(R.string.ticket_approved_history)
    SupportHistoryAction.ESCALATED -> stringResource(R.string.escalated)
    SupportHistoryAction.REASSIGNED -> stringResource(R.string.reassigned)
    SupportHistoryAction.CLOSED -> stringResource(R.string.closed)
    SupportHistoryAction.ASSIGNED -> stringResource(R.string.assigned)
    null -> action ?: "-"
}

/** The description of a step: the server's, else one made from the action and the assignee. */
@Composable
@ReadOnlyComposable
internal fun SupportHistoryEntry.descriptionText(): String {
    description?.takeIf { it.isNotEmpty() }?.let { return it }
    val assignee = "${actionAssign?.name ?: "-"} (${actionAssign?.type})"
    return when (SupportHistoryAction.of(action)) {
        SupportHistoryAction.TICKET_CREATED -> stringResource(R.string.ticket_created_history_desc)
        SupportHistoryAction.APPROVED -> stringResource(R.string.ticket_approved_history_desc, assignee)
        SupportHistoryAction.ESCALATED -> stringResource(R.string.ticket_escalated_history_desc)
        SupportHistoryAction.REASSIGNED -> stringResource(R.string.ticket_reassigned_history_desc, assignee)
        SupportHistoryAction.CLOSED -> stringResource(R.string.ticket_resolved_history_desc)
        else -> description ?: "-"
    }
}

/**
 * The dot of a history step: green for a start or a hand-over, amber for an escalation, blue
 * for a close. A reassignment, near black in the Flutter app, takes the text colour so that it
 * shows in the dark theme too.
 */
internal val SupportHistoryEntry.color: Color
    @Composable
    @ReadOnlyComposable
    get() = when (SupportHistoryAction.of(action)) {
        SupportHistoryAction.TICKET_CREATED, SupportHistoryAction.APPROVED, SupportHistoryAction.ASSIGNED -> MahamTheme.status.success
        SupportHistoryAction.REASSIGNED -> MaterialTheme.colorScheme.onSurface
        SupportHistoryAction.ESCALATED -> MahamTheme.status.pending
        SupportHistoryAction.CLOSED, null -> MahamTheme.status.info
    }

/** The dates of the support screens, in the company's time zone, as the Flutter screens show them. */
internal class SupportFormats(private val zone: ZoneId, locale: Locale) {
    private val cardDay = DateTimeFormatter.ofPattern("d MMM, yyyy", locale)
    private val historyTime = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)
    private val clock = DateTimeFormatter.ofPattern("hh:mm a", locale)
    private val headerDay = DateTimeFormatter.ofPattern("MMMM d, yyyy", locale)

    fun cardDay(moment: Instant): String = cardDay.format(moment.toJavaInstant().atZone(zone))

    fun historyTime(moment: Instant): String = historyTime.format(moment.toJavaInstant().atZone(zone))

    fun clock(moment: Instant): String = clock.format(moment.toJavaInstant().atZone(zone))

    fun headerDay(moment: Instant): String = headerDay.format(moment.toJavaInstant().atZone(zone))

    fun day(moment: Instant) = moment.toJavaInstant().atZone(zone).toLocalDate()
}

@Composable
internal fun rememberSupportFormats(zone: ZoneId): SupportFormats {
    val locale = currentLocale
    return remember(zone, locale) { SupportFormats(zone, locale) }
}
