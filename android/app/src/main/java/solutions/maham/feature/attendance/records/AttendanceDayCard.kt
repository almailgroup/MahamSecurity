package solutions.maham.feature.attendance.records

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import solutions.maham.R
import solutions.maham.core.attendance.ApprovalPending
import solutions.maham.core.attendance.ApprovalPendingSummary
import solutions.maham.core.attendance.DayAction
import solutions.maham.core.attendance.DayOutcome
import solutions.maham.core.attendance.formatPenaltyAmount
import solutions.maham.core.attendance.formatWorkedMinutes
import solutions.maham.core.attendance.isMarked
import solutions.maham.core.attendance.shownStatus
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.DailyAttendance
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing

/**
 * A day of one person: who and where, the day and its status, the hours, and what is still
 * open. A line of the employees' list, and the head of the day's own screen.
 *
 * @param isDetail true on the day's own screen, which shows the outcome and the pending manual
 *   requests in full below the card instead of as marks on it.
 * @param onShowPlaces opens the places of the check-ins; offered when there are check-ins.
 * @param onShowReminders opens the selfie reminders; offered when there are any.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun AttendanceDayCard(
    day: DailyAttendance,
    formats: AttendanceFormats,
    imageUrl: String?,
    isDetail: Boolean,
    onShowPlaces: () -> Unit,
    onShowReminders: () -> Unit,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val locale = currentLocale
    val status = day.shownStatus?.takeIf { it.isMarked }
    val action = remember(day) { if (isDetail) null else DayAction.onCard(day) }
    val pending = remember(day) { ApprovalPending.summarize(day) }
    val pendingManual = if (isDetail) 0 else day.pendingManualEntryRequests.size

    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onClick, contentPadding = PaddingValues()) {
        Row(
            modifier = Modifier.padding(start = Spacing.normal, end = Spacing.xSmall, top = Spacing.small, bottom = Spacing.small),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Avatar(name = day.guard?.name, imageUrl = imageUrl)
            Column(modifier = Modifier.weight(1f).semantics(mergeDescendants = true) {}) {
                Text(
                    text = day.guard?.name?.takeIf { it.isNotBlank() }
                        ?.replaceFirstChar { if (it.isLowerCase()) it.titlecase(locale) else it.toString() }
                        ?: "—",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                val siteName = day.site?.name
                if (!siteName.isNullOrEmpty()) {
                    Text(
                        text = siteName,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            if (day.selfieReminders.isNotEmpty()) {
                BadgedBox(
                    badge = {
                        // The count is already part of the button's description.
                        Badge(
                            modifier = Modifier.clearAndSetSemantics {},
                            containerColor = AttendanceColors.Manual,
                            contentColor = Color.White,
                        ) {
                            Text(day.selfieReminders.size.toString())
                        }
                    },
                ) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_image),
                        contentDescription = stringResource(
                            R.string.all_selfie_reminders_count,
                            day.selfieReminders.size.toString(),
                        ),
                        onClick = onShowReminders,
                    )
                }
            }
            if (day.attendances.isNotEmpty()) {
                MahamIconButton(
                    icon = painterResource(R.drawable.ic_location),
                    contentDescription = stringResource(R.string.attendance_view_places),
                    onClick = onShowPlaces,
                )
            }
        }
        HorizontalDivider()
        FlowRow(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal, vertical = Spacing.medium),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
            itemVerticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = day.date?.let(formats::cardDay) ?: "—",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.SemiBold,
            )
            if (status != null) StatusLabel(status)
            if (pendingManual > 0) {
                ToneChip(
                    label = stringResource(R.string.attendance_pending_requests, pendingManual.toString()),
                    color = AttendanceColors.Manual,
                )
            }
        }
        HorizontalDivider()
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal, vertical = Spacing.medium),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                LabelledValue(
                    label = stringResource(R.string.effective_hours).uppercase(locale),
                    value = formatWorkedMinutes(day.effectiveMinutes, padHours = true),
                )
                if (action != null) ToneChip(label = action.cardLabel().uppercase(locale), color = action.outcome.color())
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                horizontalAlignment = Alignment.End,
            ) {
                LabelledValue(
                    label = stringResource(R.string.gross_hours).uppercase(locale),
                    value = formatWorkedMinutes(day.grossMinutes, padHours = true),
                    horizontalAlignment = Alignment.End,
                )
                PendingApprovalChips(pending)
            }
        }
    }
}

@Composable
internal fun PendingApprovalChips(summary: ApprovalPendingSummary) {
    if (summary.sitePending > 0) {
        ToneChip(
            label = stringResource(R.string.attendance_site_pending_count, summary.sitePending.toString()),
            color = ApprovalStatus.PENDING.color,
        )
    }
    if (summary.awaitingCompany > 0) {
        ToneChip(
            label = stringResource(R.string.attendance_awaiting_company_count, summary.awaitingCompany.toString()),
            color = AttendanceColors.AwaitingCompany,
        )
    }
}

@Composable
internal fun DayOutcome.color(): Color =
    if (this == DayOutcome.HALF_DAY) AttendanceColors.HalfDay else MaterialTheme.colorScheme.error

/** The outcome as a card of the list names it. */
@Composable
private fun DayAction.cardLabel(): String = withAmount(
    when (outcome) {
        DayOutcome.PENALTY -> stringResource(R.string.attendance_approval_penalty_deduction)
        DayOutcome.HALF_DAY -> stringResource(R.string.attendance_approval_half_day)
        DayOutcome.ABSENT -> stringResource(R.string.attendance_approval_absent)
    },
)

/** The outcome as the day's own screen names it. */
@Composable
internal fun DayAction.dayLabel(): String = withAmount(
    when (outcome) {
        DayOutcome.PENALTY -> stringResource(R.string.attendance_deduct_penalty)
        DayOutcome.HALF_DAY -> stringResource(R.string.attendance_approval_half_day)
        DayOutcome.ABSENT -> stringResource(R.string.attendance_approval_absent)
    },
)

@Composable
private fun DayAction.withAmount(name: String): String {
    val amount = penaltyAmount ?: return name
    return stringResource(R.string.attendance_action_with_amount, name, formatPenaltyAmount(amount))
}
