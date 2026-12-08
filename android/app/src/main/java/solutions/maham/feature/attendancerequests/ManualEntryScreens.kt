package solutions.maham.feature.attendancerequests

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.attendance.ManualDayNotice
import solutions.maham.core.attendance.ManualEntryFilter
import solutions.maham.core.attendance.ManualEntryRules
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.attendance.ManualSession
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DecisionButtons
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RecentReasonChips
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.attendance.records.AttendanceDayCard
import solutions.maham.feature.attendance.records.PunchPlacesSheet
import solutions.maham.feature.attendance.records.SelfieRemindersSheet
import solutions.maham.feature.attendance.records.rememberAttendanceFormats
import solutions.maham.feature.selfie.Badge
import solutions.maham.feature.selfie.CenteredContent
import solutions.maham.platform.openMapAt

/** "Manual entry": the requests in a tab per workforce, with answers, withdrawals, revokes and a filter. */
@Composable
internal fun ManualEntriesScreen(viewModel: ManualEntriesViewModel, onBack: () -> Unit, onOpenDetails: (requestId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ManualEntriesEvent.OpenDetails -> onOpenDetails(event.requestId)
            }
        }
    }
    val rights = state.rights
    MahamScreen(title = stringResource(R.string.attendance_approval_manual_entry), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (rights.showsWorkforceTabs) {
                WorkforceTabs(
                    selected = state.workforce,
                    employeesCount = state.counts?.pendingManualEntries ?: 0,
                    supervisorsCount = state.counts?.pendingManualEntriesSiteSupervisors ?: 0,
                    onSelect = viewModel::selectWorkforce,
                )
            }
            SearchRow(
                search = viewModel.search,
                filterApplied = state.filter.isApplied,
                onFilter = viewModel::openFilter,
                status = state.filter.status?.let { manualStatusText(it) },
                onClearFilter = viewModel::clearFilter,
            )
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.attendance_approval_manual_entry),
                        message = stringResource(R.string.no_attendance_approvals_desc),
                        icon = painterResource(R.drawable.ic_calendar),
                    )
                },
            ) { row ->
                CenteredContent {
                    ManualEntryCard(
                        request = row,
                        isDetails = false,
                        showsSite = rights.showsSite,
                        canAnswer = rights.canAnswer(row),
                        canCancel = rights.canCancel(row),
                        canRevoke = rights.canRevoke(row),
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(row.person?.profileImage),
                        onOpen = { viewModel.open(row) },
                        onApprove = { viewModel.approve(row) },
                        onReject = { viewModel.reject(row) },
                        onCancel = { viewModel.askToCancel(row) },
                        onRevoke = { viewModel.askToRevoke(row) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { ManualFilterSheetView(it, viewModel) }
    ManualAnswerOverlays(viewModel.approve, viewModel.reject, viewModel.cancel, viewModel.revoke, state.zone)
}

/** The approve and reject sheets, the withdrawal question and the revoke dialog of a request. */
@Composable
internal fun ManualAnswerOverlays(approve: ManualApproveForm, reject: ManualRejectForm, cancel: ManualCancelForm, revoke: RequestRevokeForm, zone: ZoneId) {
    val approveSheet by approve.sheet.collectAsStateWithLifecycle()
    val rejectSheet by reject.sheet.collectAsStateWithLifecycle()
    val question by cancel.question.collectAsStateWithLifecycle()
    val revokeDialog by revoke.dialog.collectAsStateWithLifecycle()
    approveSheet?.let { ManualApproveSheetView(it, approve, zone) }
    rejectSheet?.let { ManualRejectSheetView(it, reject) }
    question?.let {
        ConfirmationDialog(
            title = stringResource(R.string.cancel_manual_entry_request_title),
            message = stringResource(R.string.cancel_manual_entry_request_desc),
            confirmLabel = stringResource(R.string.yes_label),
            onConfirm = cancel::confirm,
            onDismiss = cancel::dismiss,
            destructive = true,
            confirmLoading = it.isWorking,
        )
    }
    revokeDialog?.let { RequestRevokeDialogView(it, revoke) }
}

/**
 * One manual entry request: who, its status, the day and when it was asked, the shift and the
 * visit it is about, what it does to the day, and the actions whose turn it is. On its own
 * screen the action is the one asked for, with its times, and the actions sit at the foot.
 */
@Composable
internal fun ManualEntryCard(
    request: ManualEntryRequest,
    isDetails: Boolean,
    showsSite: Boolean,
    canAnswer: Boolean,
    canCancel: Boolean,
    canRevoke: Boolean,
    zone: ZoneId,
    imageUrl: String?,
    onOpen: (() -> Unit)?,
    onApprove: () -> Unit,
    onReject: () -> Unit,
    onCancel: () -> Unit,
    onRevoke: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    val action = if (isDetails) {
        joinActionTimes(manualActionText(request.actionType, request.penaltyAmount), ManualEntryRules.actionTimes(request))
    } else {
        manualActionText(ManualEntryRules.effectiveAction(request), ManualEntryRules.effectivePenalty(request))
    }
    val session = when (val shown = ManualEntryRules.session(request, zone)) {
        ManualSession.None -> DASH
        is ManualSession.Times -> shown.text
        is ManualSession.WithoutCheckOut -> "${shown.checkIn} - ${stringResource(R.string.missing)}"
    }
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            RequestPersonHeader(request.person?.name, request.person?.email, imageUrl)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                ManualStatusChip(request.status)
                ManualEntryRules.ownership(request)?.Badge()
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                if (showsSite) request.site?.name.filled()?.let { DetailRow(stringResource(R.string.sites_management), it) }
                DetailRow(stringResource(R.string.manual_entry_card_date), request.date.requestText("dd-MM-yyyy", zone, locale))
                DetailRow(stringResource(R.string.manual_entry_card_request_time), (request.createdAt ?: request.appliedAt).requestText("dd/MM/yyyy hh:mm a", zone, locale))
                DetailRow(stringResource(R.string.manual_entry_card_shift_time), request.shift.text() ?: DASH)
                DetailRow(stringResource(R.string.manual_entry_card_session_time), session)
                DetailRow(stringResource(R.string.manual_entry_card_entry_action), action)
            }
            if (onOpen != null && (canAnswer || canCancel || canRevoke)) {
                StackedButtons(modifier = Modifier.fillMaxWidth()) {
                    if (canAnswer) DecisionButtons(onApprove = onApprove, onReject = onReject)
                    if (canCancel) WithdrawButton(onCancel)
                    if (canRevoke) RevokeButton(onRevoke)
                }
            }
        }
    }
}

@Composable
private fun WithdrawButton(onClick: () -> Unit) {
    SecondaryButton(
        text = stringResource(R.string.cancel),
        onClick = onClick,
        destructive = true,
        leadingIcon = painterResource(R.drawable.ic_close_circle),
        size = ButtonSize.KEY,
    )
}

private enum class ManualFilterPage { FORM, STATUS }

@Composable
private fun ManualFilterSheetView(sheet: ManualFilterSheet, viewModel: ManualEntriesViewModel) {
    var page by rememberSaveable { mutableStateOf(ManualFilterPage.FORM) }
    var picking by rememberSaveable { mutableStateOf<FilterDate?>(null) }
    val format = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val statusLabels = ManualEntryStatus.entries.associateWith { manualStatusText(it) }
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            ManualFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.attendance_approval_manual_entry)} ${stringResource(R.string.filter)}")
                PickerField(
                    label = stringResource(R.string.status),
                    value = draft.status?.let(statusLabels::getValue) ?: all,
                    onClick = { page = ManualFilterPage.STATUS },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.format(format),
                    to = draft.toDate?.format(format),
                    onPickFrom = { picking = FilterDate.FROM },
                    onPickTo = { picking = FilterDate.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            ManualFilterPage.STATUS -> OptionPage(
                title = stringResource(R.string.status),
                options = listOf(null) + ManualEntryFilter.STATUS_CHOICES,
                label = { it?.let(statusLabels::getValue) ?: all },
                isSelected = { it == draft.status },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    viewModel.chooseStatus(it)
                    page = ManualFilterPage.FORM
                },
                onBack = { page = ManualFilterPage.FORM },
            )
        }
    }
    FilterDayPicker(
        picking = picking,
        from = draft.fromDate,
        to = draft.toDate,
        earliest = sheet.earliestDay,
        today = sheet.today,
        onFrom = viewModel::chooseFromDate,
        onTo = viewModel::chooseToDate,
        onDone = { picking = null },
    )
}

private enum class ManualDetailsTab { DAY_REQUESTS, HISTORY }

/** One manual entry request in full, with its answers at the foot of the screen. */
@Composable
internal fun ManualEntryDetailsScreen(viewModel: ManualEntryDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                RequestDetailsEvent.Close -> onBack()
            }
        }
    }
    var tab by rememberSaveable { mutableStateOf(ManualDetailsTab.DAY_REQUESTS) }
    val locale = currentLocale
    MahamScreen(
        title = stringResource(R.string.request_details),
        onBack = onBack,
        bottomBar = {
            if (state.rights.canView && (state.canAnswer || state.canCancel || state.canRevoke)) {
                BottomActionBar {
                    StackedButtons(modifier = Modifier.fillMaxWidth()) {
                        if (state.canAnswer) DecisionButtons(onApprove = viewModel::approve, onReject = viewModel::reject)
                        if (state.canCancel) WithdrawButton(viewModel::askToCancel)
                        if (state.canRevoke) RevokeButton(viewModel::askToRevoke)
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val request = state.request
        when {
            !state.rights.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            request == null && state.isLoading -> LoadingState(modifier = area)
            request == null -> state.error?.let { ErrorState(error = it, modifier = area, onRetry = viewModel::retry) }
            else -> Column(
                modifier = area.verticalScroll(rememberScrollState()).padding(Spacing.normal),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    ManualEntryCard(
                        request = request,
                        isDetails = true,
                        showsSite = state.rights.showsSite,
                        canAnswer = state.canAnswer,
                        canCancel = state.canCancel,
                        canRevoke = state.canRevoke,
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(request.person?.profileImage),
                        onOpen = null,
                        onApprove = {},
                        onReject = {},
                        onCancel = {},
                        onRevoke = {},
                    )
                    ComparisonCard(request)
                    SegmentedChoice(
                        options = ManualDetailsTab.entries,
                        selected = tab,
                        label = {
                            stringResource(if (it == ManualDetailsTab.DAY_REQUESTS) R.string.attendance_approval_shift_actions else R.string.attendance_approval_action_history)
                        },
                        onSelect = { tab = it },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    val detail = state.detail
                    when {
                        detail == null && state.isLoading -> SectionSpinner()
                        detail == null -> state.error?.let { ErrorState(error = it, onRetry = viewModel::retry) }
                        tab == ManualDetailsTab.DAY_REQUESTS -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                            detail.shiftContext?.let { context ->
                                ShiftContextCard(
                                    employee = context.guardName.filled() ?: request.person?.name.filled() ?: DASH,
                                    day = context.shiftDate.requestText("dd-MM-yyyy", state.zone, locale),
                                    shift = context.shiftName.filled() ?: DASH,
                                )
                            }
                            ManualDayRequests(
                                requests = detail.shiftContext?.dayRequests.orEmpty(),
                                note = stringResource(R.string.manual_entry_day_requests_note),
                                zone = state.zone,
                                locale = locale,
                            )
                        }
                        else -> ApprovalHistorySection(detail.requestHistory, detail.historyGroups, request.id, state.zone, locale)
                    }
                }
            }
        }
    }
    ManualAnswerOverlays(viewModel.approve, viewModel.reject, viewModel.cancel, viewModel.revoke, state.zone)
}

/**
 * What the site asked for against what the company applied, each with its times, when they
 * differ; and the reason the request gave. Each side is named by a chip so that its colour is
 * never the only sign of which side it is.
 */
@Composable
private fun ComparisonCard(request: ManualEntryRequest) {
    val comparison = ManualEntryRules.comparison(request)
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            comparison.siteAction?.let { siteAction ->
                Text(stringResource(R.string.manual_entry_action_compare_text), style = MaterialTheme.typography.bodyMedium)
                ComparisonSide(stringResource(R.string.site_requested_upper), joinActionTimes(siteAction.text(), comparison.siteTimes), StatusTone.PENDING)
                ComparisonSide(
                    stringResource(R.string.company_applied_upper),
                    joinActionTimes(comparison.companyAction?.text() ?: DASH, comparison.companyTimes),
                    StatusTone.SUCCESS,
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
            Text(stringResource(R.string.reason), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            Text(comparison.reason ?: stringResource(R.string.manual_entry_no_reason), style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun ComparisonSide(title: String, text: String, tone: StatusTone) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        StatusChip(label = title, tone = tone)
        Text(text, style = MaterialTheme.typography.bodyMedium)
    }
}

/**
 * "Approve Request": a request to delete or edit a visit is confirmed as asked; any other keeps
 * or changes the site's action, with the times unless the day is an absence and the amount of
 * a penalty.
 */
@Composable
private fun ManualApproveSheetView(sheet: ManualApproveSheet, form: ManualApproveForm, zone: ZoneId) {
    val locale = currentLocale
    MahamBottomSheet(onDismiss = form::dismiss, title = stringResource(R.string.approve_request)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
            RequestNote(stringResource(if (sheet.isDeleteRequest) R.string.manual_entry_approve_delete_question else R.string.manual_entry_approve_review_note))
            MahamCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    DetailRow(stringResource(R.string.employee), sheet.request.person?.name.filled() ?: DASH)
                    DetailRow(stringResource(R.string.date), sheet.request.date.requestText("dd-MM-yyyy", zone, locale))
                    DetailRow(stringResource(R.string.manual_entry_card_shift_time), sheet.request.shift.text() ?: DASH)
                    DetailRow(stringResource(R.string.manual_entry_site_action), manualActionText(sheet.request.actionType, sheet.request.penaltyAmount))
                }
            }
            if (!sheet.isConfirmationOnly) {
                ManualActionChoices(
                    label = "${stringResource(R.string.manual_entry_company_action)} *",
                    choices = sheet.actionChoices,
                    selected = sheet.action,
                    enabled = !sheet.isWorking,
                    onChoose = form::choose,
                )
                if (sheet.showsTimes) {
                    ManualTimeFields(
                        checkIn = sheet.checkIn,
                        checkOut = sheet.checkOut,
                        error = stringResource(R.string.please_select_both_check_in_and_check_out_times).takeIf { sheet.timesMissing },
                        enabled = !sheet.isWorking,
                        onCheckIn = form::setCheckIn,
                        onCheckOut = form::setCheckOut,
                    )
                }
                if (sheet.showsPenalty) {
                    AmountField(
                        state = form.amount,
                        label = stringResource(R.string.attendance_approval_penalty_amount_required),
                        placeholder = stringResource(R.string.attendance_approval_enter_penalty_amount),
                        problem = form.amountProblem(sheet),
                        enabled = !sheet.isWorking,
                    )
                }
            }
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                PrimaryButton(
                    text = stringResource(if (sheet.isDeleteRequest) R.string.approve else R.string.submit),
                    onClick = form::submit,
                    loading = sheet.isWorking,
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    size = ButtonSize.KEY,
                )
                SecondaryButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !sheet.isWorking, size = ButtonSize.KEY)
            }
        }
    }
}

/** "Rejection Reason": why the company turns the request down. */
@Composable
private fun ManualRejectSheetView(sheet: ManualRejectSheet, form: ManualRejectForm) {
    MahamBottomSheet(onDismiss = form::dismiss, title = stringResource(R.string.rejection_reason)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
            RecentReasonChips(sheet.recentReasons, form.reason, enabled = !sheet.isWorking)
            ReasonField(
                state = form.reason,
                problem = form.reasonProblem(sheet),
                placeholder = stringResource(R.string.attendance_approval_enter_rejection_reason),
                readOnly = sheet.isWorking,
            )
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                PrimaryButton(
                    text = stringResource(R.string.reject),
                    onClick = form::submit,
                    loading = sheet.isWorking,
                    destructive = true,
                    leadingIcon = painterResource(R.drawable.ic_close_circle),
                    size = ButtonSize.KEY,
                )
                SecondaryButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !sheet.isWorking, size = ButtonSize.KEY)
            }
        }
    }
}

private enum class DayOverlay { PLACES, REMINDERS }

/**
 * "Add Attendance" and "Edit Attendance": the day as its screen shows it, the notice about
 * manual entries already on it, the requests already filed, then the times, the action and its
 * reason, with "Create" or "Update" at the foot.
 */
@Composable
internal fun ManualAttendanceScreen(viewModel: ManualAttendanceViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                ManualAttendanceEvent.Close -> onBack()
            }
        }
    }
    val context = LocalContext.current
    val formats = rememberAttendanceFormats(state.zone)
    var overlay by rememberSaveable { mutableStateOf<DayOverlay?>(null) }
    val day = state.day
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_attendance else R.string.add_attendance),
        onBack = onBack,
        bottomBar = {
            if (state.canSubmit && day != null) {
                BottomActionBar {
                    PrimaryButton(
                        text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                        onClick = viewModel::submit,
                        modifier = Modifier.fillMaxWidth(),
                        loading = state.isSubmitting,
                        leadingIcon = painterResource(R.drawable.ic_tick),
                        size = ButtonSize.KEY,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canSubmit -> AccessDeniedState(onGoBack = onBack, modifier = area)
            day == null && state.dayError != null -> ErrorState(error = state.dayError!!, modifier = area, onRetry = viewModel::retry)
            day == null -> LoadingState(modifier = area)
            else -> Box(modifier = area) {
                Column(
                    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Spacing.normal),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.normal)) {
                        AttendanceDayCard(
                            day = day,
                            formats = formats,
                            imageUrl = viewModel.mediaUrl(day.guard?.profileImage),
                            isDetail = true,
                            onShowPlaces = { overlay = DayOverlay.PLACES },
                            onShowReminders = { overlay = DayOverlay.REMINDERS },
                        )
                        state.notice?.let { RequestNote(it.text()) }
                        if (!state.isEditing) {
                            when {
                                state.isLoadingContext -> SectionSpinner()
                                state.dayRequests.isNotEmpty() -> ManualDayRequests(
                                    requests = state.dayRequests,
                                    note = stringResource(R.string.manual_entry_day_requests_submitted_note),
                                    zone = state.zone,
                                    locale = currentLocale,
                                )
                            }
                        }
                        if (state.showsTimes) {
                            ManualTimeFields(
                                checkIn = state.checkIn,
                                checkOut = state.checkOut,
                                error = stringResource(R.string.please_select_both_check_in_and_check_out_times).takeIf { state.timesMissing },
                                enabled = !state.isSubmitting,
                                onCheckIn = viewModel::setCheckIn,
                                onCheckOut = viewModel::setCheckOut,
                            )
                        }
                        ManualActionChoices(
                            label = stringResource(R.string.manual_entry_card_entry_action),
                            choices = viewModel.actionChoices,
                            selected = state.action,
                            enabled = !state.isSubmitting,
                            onChoose = viewModel::choose,
                        )
                        if (state.showsScopeNote) RequestNote(stringResource(R.string.attendance_approval_action_scope_note))
                        if (state.showsPenalty) {
                            AmountField(
                                state = viewModel.amount,
                                label = stringResource(R.string.attendance_approval_penalty_amount_label),
                                placeholder = stringResource(R.string.enter_amount),
                                problem = viewModel.amountProblem(state),
                                enabled = !state.isSubmitting,
                            )
                        }
                        if (state.showsReason) {
                            ReasonField(
                                state = viewModel.reason,
                                problem = viewModel.reasonProblem(state),
                                placeholder = stringResource(R.string.enter_notes),
                                readOnly = state.isSubmitting,
                            )
                        }
                    }
                }
                if (state.isSubmitting) LinearProgressIndicator(modifier = Modifier.fillMaxWidth().align(Alignment.TopCenter))
            }
        }
    }
    if (day != null) {
        when (overlay) {
            DayOverlay.PLACES -> PunchPlacesSheet(
                personName = day.guard?.name,
                day = day,
                formats = formats,
                onOpenMap = { latitude, longitude ->
                    if (!context.openMapAt(latitude, longitude)) messenger.show(uiText(R.string.attendance_map_unavailable))
                },
                onDismiss = { overlay = null },
            )
            DayOverlay.REMINDERS -> SelfieRemindersSheet(
                reminders = day.selfieReminders,
                formats = formats,
                mediaUrl = viewModel::mediaUrl,
                onDismiss = { overlay = null },
            )
            null -> Unit
        }
    }
}

@Composable
private fun ManualDayNotice.text(): String = stringResource(
    when (this) {
        ManualDayNotice.PENDING -> R.string.manual_entry_pending_day_notice
        ManualDayNotice.APPLIED_SITE -> R.string.manual_entry_applied_day_notice_site
        ManualDayNotice.APPLIED_COMPANY -> R.string.manual_entry_applied_day_notice_company
    },
)
