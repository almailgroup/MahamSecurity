package solutions.maham.feature.attendance.records

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.attendance.DayAction
import solutions.maham.core.attendance.DayOutcomeSource
import solutions.maham.core.attendance.ManualRequestKind
import solutions.maham.core.attendance.manualEntryInitials
import solutions.maham.core.model.ApprovalStatus
import solutions.maham.core.model.DailyAttendance
import solutions.maham.core.model.PendingManualEntryRequest
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.openMapAt

/**
 * Where the screen of a day leads. Each of these belongs to a later stage; until its screen
 * exists the navigator shows the shared "not available" screen.
 *
 * @property onAddManualEntry adds a manual entry to the day.
 * @property onEditRecords changes the check-ins of the day by hand.
 * @property onReviewManualRequests opens the manual-entry requests of the person, named by name.
 * @property onAnswerApproval approves (true) or rejects (false) the approval request with the id.
 */
class AttendanceDayLinks(
    val onAddManualEntry: () -> Unit = {},
    val onEditRecords: () -> Unit = {},
    val onReviewManualRequests: (personName: String?) -> Unit = {},
    val onAnswerApproval: (approvalRequestId: String, approve: Boolean) -> Unit = { _, _ -> },
)

/** One day of an employee or a site supervisor. */
@Composable
fun AttendanceDayScreen(
    viewModel: AttendanceDayViewModel,
    messenger: AppMessenger,
    links: AttendanceDayLinks,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    AttendanceDayContent(
        state = state,
        mediaUrl = viewModel::mediaUrl,
        links = links,
        onBack = onBack,
        onRetry = viewModel::refresh,
        deletion = AttendanceDeletion(
            onAsk = viewModel::askToDelete,
            onConfirm = viewModel::confirmDelete,
            onCancel = viewModel::cancelDelete,
        ),
        onOpenMap = { latitude, longitude ->
            if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
        },
    )
}

/**
 * The removal of a check-in: the delete button asks, the question confirms or cancels.
 *
 * @property onAsk called with the id of the check-in whose delete button was tapped.
 */
internal class AttendanceDeletion(
    val onAsk: (recordId: String) -> Unit = {},
    val onConfirm: () -> Unit = {},
    val onCancel: () -> Unit = {},
)

// What is open over the day: its places, its selfie reminders, or one picture.
private enum class DayOverlay { PLACES, REMINDERS }

@Composable
internal fun AttendanceDayContent(
    state: AttendanceDayUiState,
    mediaUrl: (String?) -> String?,
    links: AttendanceDayLinks,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    deletion: AttendanceDeletion,
    onOpenMap: (latitude: Double, longitude: Double) -> Unit,
    modifier: Modifier = Modifier,
) {
    val formats = rememberAttendanceFormats(state.zone)
    var overlay by rememberSaveable { mutableStateOf<DayOverlay?>(null) }
    var photoUrl by rememberSaveable { mutableStateOf<String?>(null) }
    var photoDescription by rememberSaveable { mutableStateOf("") }
    val day = state.day

    MahamScreen(title = stringResource(R.string.view_attendance_info), modifier = modifier, onBack = onBack) { padding ->
        Box(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            when {
                day != null -> DayBody(
                    state = state,
                    day = day,
                    formats = formats,
                    mediaUrl = mediaUrl,
                    links = links,
                    onShowPlaces = { overlay = DayOverlay.PLACES },
                    onShowReminders = { overlay = DayOverlay.REMINDERS },
                    onShowPhoto = { url, description ->
                        photoUrl = url
                        photoDescription = description
                    },
                    onDelete = deletion.onAsk,
                )
                state.isLoading -> LoadingState()
                state.error != null -> ErrorState(error = state.error, onRetry = onRetry)
                else -> EmptyState(
                    title = stringResource(R.string.no_attendance_records_found),
                    icon = painterResource(R.drawable.ic_calendar),
                )
            }
            if (day != null && state.isRefreshing) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter))
            }
        }
    }

    if (day != null) {
        when (overlay) {
            DayOverlay.PLACES -> PunchPlacesSheet(
                personName = day.guard?.name,
                day = day,
                formats = formats,
                onOpenMap = onOpenMap,
                onDismiss = { overlay = null },
            )
            DayOverlay.REMINDERS -> SelfieRemindersSheet(
                reminders = day.selfieReminders,
                formats = formats,
                mediaUrl = mediaUrl,
                onDismiss = { overlay = null },
            )
            null -> Unit
        }
    }
    photoUrl?.let { url -> PhotoDialog(imageUrl = url, description = photoDescription, onDismiss = { photoUrl = null }) }
    // Stays open with a spinner while the removal runs, as the Flutter screen blocks until then.
    if (state.deleteAsked != null) {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            destructive = true,
            confirmLoading = state.isDeleting,
            onConfirm = deletion.onConfirm,
            onDismiss = deletion.onCancel,
        )
    }
}

@Composable
private fun DayBody(
    state: AttendanceDayUiState,
    day: DailyAttendance,
    formats: AttendanceFormats,
    mediaUrl: (String?) -> String?,
    links: AttendanceDayLinks,
    onShowPlaces: () -> Unit,
    onShowReminders: () -> Unit,
    onShowPhoto: (url: String, description: String) -> Unit,
    onDelete: (recordId: String) -> Unit,
) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxSize(),
            contentPadding = PaddingValues(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            item(key = "overview") {
                AttendanceDayCard(
                    day = day,
                    formats = formats,
                    imageUrl = mediaUrl(day.guard?.profileImage),
                    isDetail = true,
                    onShowPlaces = onShowPlaces,
                    onShowReminders = onShowReminders,
                )
            }
            state.action?.let { action -> item(key = "action") { DayActionCard(action) } }
            items(day.pendingManualEntryRequests) { request ->
                PendingManualRequestCard(request = request, onReview = { links.onReviewManualRequests(day.guard?.name) })
            }
            item(key = "records-heading") {
                RecordsHeading(showsAdd = state.canAddManualEntry, onAdd = links.onAddManualEntry)
            }
            if (state.records.isEmpty()) {
                item(key = "no-records") {
                    Text(
                        text = stringResource(R.string.no_attendance_records_found),
                        modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.xLarge),
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                }
            }
            itemsIndexed(state.records, key = { index, record -> record.punch.id ?: "record-$index" }) { _, record ->
                RecordCard(
                    record = record,
                    formats = formats,
                    mediaUrl = mediaUrl,
                    links = links,
                    canChange = !state.isDeleting,
                    onShowPhoto = onShowPhoto,
                    onDelete = onDelete,
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DayActionCard(action: DayAction) {
    val locale = currentLocale
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = stringResource(R.string.attendance_day_overview).uppercase(locale),
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        FlowRow(
            modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
            itemVerticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = stringResource(R.string.attendance_final_action),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                ToneChip(label = action.dayLabel().uppercase(locale), color = action.outcome.color())
                action.source?.let { source ->
                    Text(
                        text = stringResource(source.labelRes).uppercase(locale),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

private val DayOutcomeSource.labelRes: Int
    get() = when (this) {
        DayOutcomeSource.MANUAL_ENTRY -> R.string.attendance_from_manual_entry
        DayOutcomeSource.MISSED_SELFIE -> R.string.attendance_from_missed_selfie
        DayOutcomeSource.EARLY_CHECK_OUT -> R.string.attendance_from_early_check_out
        DayOutcomeSource.LATE_CHECK_IN -> R.string.attendance_from_late_check_in
    }

private val ManualRequestKind.labelRes: Int
    get() = when (this) {
        ManualRequestKind.PENALTY -> R.string.attendance_approval_penalty
        ManualRequestKind.HALF_DAY -> R.string.attendance_approval_half_day
        ManualRequestKind.ABSENT -> R.string.attendance_approval_absent
        ManualRequestKind.DELETE -> R.string.delete
        ManualRequestKind.EDITED -> R.string.manual_entry_attendance_edited
        ManualRequestKind.OTHER -> R.string.pending
    }

@Composable
private fun PendingManualRequestCard(request: PendingManualEntryRequest, onReview: () -> Unit) {
    val kind = stringResource(ManualRequestKind.of(request.actionType).labelRes)
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
            Box(modifier = Modifier.size(10.dp).clip(CircleShape).background(AttendanceColors.Manual))
            Text(
                text = stringResource(R.string.attendance_manual_request_pending, kind),
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleSmall,
            )
        }
        val detail = MaterialTheme.typography.bodySmall
        if (request.requestedByName != null) {
            Text(
                text = stringResource(R.string.attendance_requested_by, request.requestedByName.orEmpty()),
                modifier = Modifier.padding(top = Spacing.small),
                style = detail,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        if (request.checkInTime != null || request.checkOutTime != null) {
            Text(
                text = stringResource(
                    R.string.attendance_session_times,
                    request.checkInTime ?: "--",
                    request.checkOutTime ?: "--",
                ),
                modifier = Modifier.padding(top = Spacing.xSmall),
                style = detail,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        SecondaryButton(
            text = stringResource(R.string.review_request),
            onClick = onReview,
            modifier = Modifier.align(Alignment.End).padding(top = Spacing.small),
        )
    }
}

@Composable
private fun RecordsHeading(showsAdd: Boolean, onAdd: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = stringResource(R.string.attendance_records),
            modifier = Modifier.weight(1f).semantics { heading() },
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
        )
        if (showsAdd) {
            MahamIconButton(
                icon = painterResource(R.drawable.ic_add),
                contentDescription = stringResource(R.string.add),
                onClick = onAdd,
                showLabel = true,
            )
        }
    }
}

/** @param canChange false while a check-in of the day is being removed. */
@Composable
private fun RecordCard(
    record: AttendanceRecordUi,
    formats: AttendanceFormats,
    mediaUrl: (String?) -> String?,
    links: AttendanceDayLinks,
    canChange: Boolean,
    onShowPhoto: (url: String, description: String) -> Unit,
    onDelete: (recordId: String) -> Unit,
) {
    val punch = record.punch
    val checkInPhoto = stringResource(R.string.attendance_view_check_in_photo)
    val checkOutPhoto = stringResource(R.string.attendance_view_check_out_photo)
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
        MahamCard(modifier = Modifier.weight(1f), contentPadding = PaddingValues(Spacing.medium)) {
            RecordSide(
                side = PunchSide.CHECK_IN,
                time = punch.checkIn?.let(formats::time),
                isAutomatic = false,
                photoUrl = mediaUrl(punch.selfieVerifications?.imageUrl),
                photoDescription = checkInPhoto,
                enteredBy = record.manualCheckInBy,
                wasEnteredByHand = punch.manualCheckIn == true,
                onShowPhoto = onShowPhoto,
            )
            record.checkInApproval?.let { approval ->
                ApprovalProgressView(
                    title = stringResource(R.string.attendance_approval_late_check_in_title),
                    approval = approval,
                    onAnswer = { approve -> approval.request.id?.let { links.onAnswerApproval(it, approve) } },
                )
            }
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small))
            RecordSide(
                side = PunchSide.CHECK_OUT,
                time = punch.checkOut?.let(formats::time),
                isAutomatic = punch.autoCheckedOut == true && punch.checkOut != null,
                photoUrl = mediaUrl(punch.checkOutSelfieVerifications?.imageUrl),
                photoDescription = checkOutPhoto,
                enteredBy = record.manualCheckOutBy,
                wasEnteredByHand = punch.manualCheckOut == true,
                onShowPhoto = onShowPhoto,
            )
            record.checkOutApproval?.let { approval ->
                ApprovalProgressView(
                    title = stringResource(R.string.attendance_approval_early_check_out_title),
                    approval = approval,
                    onAnswer = { approve -> approval.request.id?.let { links.onAnswerApproval(it, approve) } },
                )
            }
        }
        if (record.canEdit || record.canDelete) {
            // Edit on top and delete below, apart, so the one that cannot be undone is not hit by mistake.
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.betweenButtons)) {
                if (record.canEdit) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_edit),
                        contentDescription = stringResource(R.string.edit),
                        onClick = links.onEditRecords,
                        enabled = canChange,
                    )
                }
                val recordId = punch.id
                if (record.canDelete && recordId != null) {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_delete),
                        contentDescription = stringResource(R.string.delete),
                        onClick = { onDelete(recordId) },
                        enabled = canChange,
                        tint = if (canChange) MahamTheme.destructive.content else LocalContentColor.current,
                    )
                }
            }
        }
    }
}

/**
 * The check-in or the check-out of a record: its time, the picture taken with it, and a mark
 * when the time was entered by hand.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun RecordSide(
    side: PunchSide,
    time: String?,
    isAutomatic: Boolean,
    photoUrl: String?,
    photoDescription: String,
    enteredBy: String?,
    wasEnteredByHand: Boolean,
    onShowPhoto: (url: String, description: String) -> Unit,
) {
    FlowRow(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = stringResource(side.labelRes),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Column {
            PunchTime(side = side, time = time)
            if (isAutomatic) AutoCheckOutNote()
        }
        if (wasEnteredByHand) ManualEntryBadge(enteredBy)
        if (photoUrl != null) {
            MahamIconButton(
                icon = painterResource(R.drawable.ic_image),
                contentDescription = photoDescription,
                onClick = { onShowPhoto(photoUrl, photoDescription) },
            )
        }
    }
}

/** Marks a time that was entered by hand, with the short name of who entered it. */
@Composable
private fun ManualEntryBadge(enteredBy: String?) {
    val description = if (enteredBy.isNullOrBlank()) {
        stringResource(R.string.attendance_approval_manual_entry)
    } else {
        stringResource(R.string.attendance_entered_by, enteredBy)
    }
    Row(
        modifier = Modifier
            .clip(CircleShape)
            .background(AttendanceColors.Manual)
            .padding(horizontal = Spacing.small, vertical = 2.dp)
            .clearAndSetSemantics { contentDescription = description },
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(painterResource(R.drawable.ic_edit), contentDescription = null, modifier = Modifier.size(12.dp), tint = Color.White)
        Text(
            text = manualEntryInitials(enteredBy),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = Color.White,
        )
    }
}

/** The two steps of an approval that is still open, with the answer buttons for whoever has to answer. */
@Composable
private fun ApprovalProgressView(title: String, approval: ApprovalProgress, onAnswer: (approve: Boolean) -> Unit) {
    Column(modifier = Modifier.padding(top = Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            ApprovalStep(
                title = stringResource(R.string.attendance_approval_site_approval),
                status = approval.request.siteStatus,
                modifier = Modifier.weight(1f),
            )
            ApprovalStep(
                title = stringResource(R.string.attendance_approval_company_approval),
                status = approval.request.companyStatus,
                modifier = Modifier.weight(1f),
            )
        }
        if (approval.canAnswer) {
            StackedButtons(modifier = Modifier.fillMaxWidth().padding(top = Spacing.small)) {
                PrimaryButton(
                    text = stringResource(R.string.approve),
                    onClick = { onAnswer(true) },
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    size = ButtonSize.KEY,
                )
                SecondaryButton(
                    text = stringResource(R.string.reject),
                    onClick = { onAnswer(false) },
                    destructive = true,
                    leadingIcon = painterResource(R.drawable.ic_close_circle),
                    size = ButtonSize.KEY,
                )
            }
        }
    }
}

@Composable
private fun ApprovalStep(title: String, status: ApprovalStatus?, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(MaterialTheme.shapes.small)
            .background(MaterialTheme.colorScheme.surfaceContainerHighest)
            .padding(Spacing.small)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (status == null) {
            Text("—", style = MaterialTheme.typography.bodySmall)
        } else {
            ToneChip(label = stringResource(status.labelRes), color = status.color)
        }
    }
}
