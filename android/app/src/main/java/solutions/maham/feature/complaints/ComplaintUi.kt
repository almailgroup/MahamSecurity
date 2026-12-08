package solutions.maham.feature.complaints

import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import solutions.maham.R
import solutions.maham.core.complaint.ComplaintAssigneeLabel
import solutions.maham.core.complaint.ComplaintHistoryAction
import solutions.maham.core.complaint.ComplaintPriority
import solutions.maham.core.complaint.review
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Complaint
import solutions.maham.core.model.ComplaintHistoryEntry
import solutions.maham.core.model.ComplaintReviewStatus
import solutions.maham.core.model.ComplaintStatus
import solutions.maham.core.time.at
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/** How the complaint screens write days and times: on the company's clock, in the app's language. */
class ComplaintFormats(val zone: ZoneId, locale: Locale) {
    private val cardDay = DateTimeFormatter.ofPattern("d MMM, yyyy", locale)
    private val historyTime = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", locale)
    private val filterDayPattern = DateTimeFormatter.ofPattern("dd-MM-yyyy", locale)

    fun cardDay(instant: Instant?): String = instant?.at(zone)?.format(cardDay).orEmpty()

    fun historyTime(instant: Instant?): String = instant?.at(zone)?.format(historyTime) ?: "-"

    fun filterDay(date: LocalDate): String = date.format(filterDayPattern)
}

@Composable
internal fun rememberComplaintFormats(zone: ZoneId): ComplaintFormats {
    val locale = currentLocale
    return remember(zone, locale) { ComplaintFormats(zone, locale) }
}

@get:StringRes
internal val ComplaintStatus.labelRes: Int
    get() = when (this) {
        ComplaintStatus.PENDING -> R.string.pending
        ComplaintStatus.IN_PROGRESS -> R.string.inprogress
        ComplaintStatus.RESOLVED -> R.string.resolved
        ComplaintStatus.CLOSED -> R.string.closed
    }

/** The colours of the Flutter states: amber, blue, green and grey. */
internal val ComplaintStatus.tone: StatusTone
    get() = when (this) {
        ComplaintStatus.PENDING -> StatusTone.PENDING
        ComplaintStatus.IN_PROGRESS -> StatusTone.INFO
        ComplaintStatus.RESOLVED -> StatusTone.SUCCESS
        ComplaintStatus.CLOSED -> StatusTone.NEUTRAL
    }

@get:StringRes
internal val ComplaintReviewStatus.labelRes: Int
    get() = when (this) {
        ComplaintReviewStatus.PENDING_REVIEW -> R.string.pending_review
        ComplaintReviewStatus.APPROVED -> R.string.approved
        ComplaintReviewStatus.ESCALATED -> R.string.escalated
    }

internal val ComplaintReviewStatus.tone: StatusTone
    get() = when (this) {
        ComplaintReviewStatus.PENDING_REVIEW -> StatusTone.PENDING
        ComplaintReviewStatus.APPROVED -> StatusTone.INFO
        ComplaintReviewStatus.ESCALATED -> StatusTone.SUCCESS
    }

@get:StringRes
internal val ComplaintPriority.labelRes: Int
    get() = when (this) {
        ComplaintPriority.LOW -> R.string.task_priority_low
        ComplaintPriority.MEDIUM -> R.string.task_priority_medium
        ComplaintPriority.HIGH -> R.string.task_priority_high
        ComplaintPriority.URGENT -> R.string.task_priority_urgent
    }

/** Green, blue, orange and red, as the Flutter priorities. */
internal val ComplaintPriority.tone: StatusTone
    get() = when (this) {
        ComplaintPriority.LOW -> StatusTone.SUCCESS
        ComplaintPriority.MEDIUM -> StatusTone.INFO
        ComplaintPriority.HIGH -> StatusTone.IN_PROGRESS
        ComplaintPriority.URGENT -> StatusTone.DANGER
    }

/** Whom a complaint is assigned to, in the Flutter words. */
@Composable
internal fun ComplaintAssigneeLabel.text(): String = when (this) {
    is ComplaintAssigneeLabel.Text -> text
    is ComplaintAssigneeLabel.AwaitingReview -> roleName?.takeIf { it.isNotEmpty() } ?: stringResource(R.string.pending)
    is ComplaintAssigneeLabel.Role -> {
        val role = "$roleName (${stringResource(R.string.role)})"
        if (memberNames.isEmpty()) role else "$role - ${memberNames.joinToString(", ")}"
    }
    is ComplaintAssigneeLabel.SiteSupervisor -> "${stringResource(R.string.site_supervisor)}: $name"
    is ComplaintAssigneeLabel.SiteManagement -> "${stringResource(R.string.sites_management)}: $name"
    ComplaintAssigneeLabel.CompanyManagement -> stringResource(R.string.company_management)
    ComplaintAssigneeLabel.Nobody -> "-"
}

/** The heading of a history step: the seven the Flutter timeline names, else the server's word. */
@Composable
internal fun ComplaintHistoryEntry.title(): String {
    val raw = action?.trim().orEmpty()
    if (raw.isEmpty()) return "-"
    val known = ComplaintHistoryAction.of(raw)?.takeIf { it.hasOwnTitle } ?: return raw
    return stringResource(
        when (known) {
            ComplaintHistoryAction.COMPLAINT_CREATED -> R.string.complaint_created
            ComplaintHistoryAction.COMPLAINT_UPDATED -> R.string.complaint_updated
            ComplaintHistoryAction.COMPLAINT_DELETED -> R.string.complaint_deleted
            ComplaintHistoryAction.STATUS_CHANGED -> R.string.status_changed
            ComplaintHistoryAction.REPLY_ADDED -> R.string.reply_added
            ComplaintHistoryAction.REPLY_AND_STATUS_CHANGED -> R.string.reply_and_status_changed
            else -> R.string.auto_escalated_to_company
        },
    )
}

/** The colour of a history step's dot: the Flutter colour of the seven named ones, else blue. */
internal val ComplaintHistoryEntry.tone: StatusTone
    get() = when (ComplaintHistoryAction.of(action)?.takeIf { it.hasOwnTitle }) {
        ComplaintHistoryAction.COMPLAINT_CREATED -> StatusTone.SUCCESS
        ComplaintHistoryAction.COMPLAINT_DELETED, ComplaintHistoryAction.AUTO_ESCALATED_TO_COMPANY -> StatusTone.DANGER
        ComplaintHistoryAction.STATUS_CHANGED, ComplaintHistoryAction.REPLY_AND_STATUS_CHANGED -> StatusTone.PENDING
        else -> StatusTone.INFO
    }

/** What happened in a history step, in a sentence. */
@Composable
internal fun ComplaintHistoryEntry.sentence(): String {
    val assignee = actionAssign?.name?.takeIf { it.isNotEmpty() }
    val from = statusText(fromStatus)
    val to = statusText(toStatus)
    return when (ComplaintHistoryAction.of(action)) {
        ComplaintHistoryAction.COMPLAINT_CREATED -> if (assignee != null) {
            stringResource(R.string.complaint_was_submitted_and_assigned_to_action_assign_name_for_review, assignee)
        } else {
            stringResource(R.string.complaint_was_submitted_and_is_waiting_for_review)
        }
        ComplaintHistoryAction.COMPLAINT_UPDATED -> stringResource(R.string.complaint_details_were_updated)
        ComplaintHistoryAction.COMPLAINT_DELETED -> stringResource(R.string.complaint_was_deleted)
        ComplaintHistoryAction.STATUS_CHANGED -> stringResource(R.string.status_changed_from_from_status_to_to_status, from, to)
        ComplaintHistoryAction.REASSIGNED -> stringResource(R.string.complaint_was_reassigned_to_action_assign_name, assignee ?: "-")
        ComplaintHistoryAction.REPLY_ADDED -> stringResource(R.string.a_new_reply_was_added)
        ComplaintHistoryAction.REPLY_AND_STATUS_CHANGED ->
            stringResource(R.string.a_reply_was_added_and_status_changed_from_from_status_to_to_status, from, to)
        ComplaintHistoryAction.AUTO_ESCALATED_TO_COMPANY -> stringResource(R.string.complaint_was_automatically_escalated_to_the_company)
        ComplaintHistoryAction.APPROVED -> stringResource(R.string.complaint_was_approved_and_assigned_to_action_assign_name, assignee ?: "-")
        ComplaintHistoryAction.ASSIGNED -> stringResource(R.string.complaint_was_assigned_to_action_assign_name, assignee ?: "-")
        ComplaintHistoryAction.ESCALATED -> stringResource(R.string.complaint_was_automatically_escalated_to_the_ceo)
        ComplaintHistoryAction.CLOSED -> stringResource(R.string.complaint_was_closed)
        null -> "-"
    }
}

@Composable
private fun statusText(value: Int?): String = ComplaintStatus.of(value)?.let { stringResource(it.labelRes) } ?: "-"

/** The colour of a [StatusTone], for the dots of a timeline. */
@Composable
internal fun toneColor(tone: StatusTone): Color {
    val status = MahamTheme.status
    return when (tone) {
        StatusTone.NEUTRAL -> MaterialTheme.colorScheme.onSurfaceVariant
        StatusTone.PENDING -> status.pending
        StatusTone.IN_PROGRESS -> status.inProgress
        StatusTone.SUCCESS -> status.success
        StatusTone.INFO -> status.info
        StatusTone.DANGER -> status.danger
    }
}

/** Stored files as tiles that open; a file without an address is left out. */
internal fun attachmentItems(files: List<AttachedFile>, fileUrl: (String) -> String?): List<AttachmentItem> =
    files.mapNotNull { file -> file.fileUrl?.let(fileUrl)?.let { AttachmentItem.of(it, file.name) } }

/** "Label : value", the facts under a complaint's title. */
@Composable
internal fun ComplaintFact(label: String, value: String, modifier: Modifier = Modifier, valueColor: Color? = null) {
    Row(
        modifier = modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text("$label:", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            text = value,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = if (valueColor != null) FontWeight.Bold else FontWeight.Medium,
            color = valueColor ?: MaterialTheme.colorScheme.onSurface,
        )
    }
}

/** A labelled block of text, such as the description or the company's reply. */
@Composable
internal fun ComplaintTextBlock(label: String, text: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.titleSmall)
        Surface(color = MaterialTheme.colorScheme.surfaceContainer, shape = MaterialTheme.shapes.small, modifier = Modifier.fillMaxWidth()) {
            Text(text, modifier = Modifier.padding(Spacing.medium), style = MaterialTheme.typography.bodyMedium)
        }
    }
}

/**
 * A complaint as a card: the subject with its state and priority, who made it, and, in
 * [detailed] form, the description, the reply and their files.
 *
 * @param showsAuthor false for a guard, whose list holds their own complaints only.
 * @param assignee shown to the company side; null hides it.
 * @param footer the buttons under the card.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ComplaintCardContent(
    complaint: Complaint,
    formats: ComplaintFormats,
    showsAuthor: Boolean,
    detailed: Boolean,
    assignee: ComplaintAssigneeLabel?,
    fileUrl: (String) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    footer: (@Composable () -> Unit)? = null,
) {
    val priority = ComplaintPriority.of(complaint.priority)
    val status = complaint.status ?: ComplaintStatus.PENDING
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(
            text = complaint.subject.orEmpty(),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        ) {
            StatusChip(label = stringResource(status.labelRes), tone = status.tone)
            StatusChip(label = stringResource(priority.labelRes), tone = priority.tone)
        }
        if (showsAuthor) ComplaintAuthor(complaint, fileUrl)
        if (!showsAuthor && !detailed) {
            Text(complaint.description ?: "-", style = MaterialTheme.typography.bodyMedium, maxLines = 3, overflow = TextOverflow.Ellipsis)
        }
        if (detailed) ComplaintDetailBlocks(complaint, fileUrl, onOpenFile)
        if (assignee != null) ComplaintFact(stringResource(R.string.assign_to), assignee.text())
        ComplaintFact(stringResource(R.string.priority), stringResource(priority.labelRes), valueColor = toneColor(priority.tone))
        val review = complaint.review
        ComplaintFact(
            stringResource(R.string.review_status),
            stringResource(review.labelRes).replaceFirstChar { it.titlecase(currentLocale) },
            valueColor = toneColor(review.tone),
        )
        Text(formats.cardDay(complaint.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (footer != null) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            footer()
        }
    }
}

@Composable
private fun ComplaintAuthor(complaint: Complaint, fileUrl: (String) -> String?) {
    val person = complaint.user
    Row(
        modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(name = person?.name, imageUrl = person?.profileImage?.let(fileUrl), size = 48.dp)
        Column(modifier = Modifier.weight(1f)) {
            Text(person?.name ?: "-", style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(person?.email ?: "-", style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(person?.mobile?.leftToRight() ?: "-", style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun ComplaintDetailBlocks(complaint: Complaint, fileUrl: (String) -> String?, onOpenFile: (AttachmentItem) -> Unit) {
    ComplaintTextBlock(stringResource(R.string.description), complaint.description ?: "-")
    val files = attachmentItems(complaint.documents, fileUrl)
    if (complaint.documents.isNotEmpty()) {
        Text(stringResource(R.string.attachments, complaint.documents.size), style = MaterialTheme.typography.titleSmall)
        AttachmentTiles(items = files, onOpen = onOpenFile)
    }
    val reply = complaint.reply?.takeIf { it.isNotEmpty() }
    if (reply != null) ComplaintTextBlock(stringResource(R.string.company_reply), reply)
    if (complaint.replyDocuments.isNotEmpty()) {
        Text(stringResource(R.string.reply_attachments, complaint.replyDocuments.size), style = MaterialTheme.typography.titleSmall)
        AttachmentTiles(items = attachmentItems(complaint.replyDocuments, fileUrl), onOpen = onOpenFile)
    }
}

/** The history of a complaint as a timeline: each step with its dot, sentence, who and when. */
@Composable
internal fun ComplaintTimeline(history: List<ComplaintHistoryEntry>, formats: ComplaintFormats) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        history.forEach { entry ->
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), modifier = Modifier.semantics(mergeDescendants = true) {}) {
                Box(
                    modifier = Modifier
                        .padding(top = 3.dp)
                        .size(14.dp)
                        .background(toneColor(entry.tone), CircleShape),
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(entry.title(), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    Text(entry.sentence(), style = MaterialTheme.typography.bodyMedium)
                    Text(
                        text = "${entry.actionBy?.name ?: "-"}  | ${formats.historyTime(entry.createdAt)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}
