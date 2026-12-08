package solutions.maham.feature.attendancerequests

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.attendance.AttendanceApprovalRules
import solutions.maham.core.attendance.AttendanceApprovalType
import solutions.maham.core.attendance.AttendanceRejectionAction
import solutions.maham.core.attendance.AttendanceRequestRules
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DecisionButtons
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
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
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.leave.BadgedTab
import solutions.maham.feature.penalties.RevokePenaltyDialog
import solutions.maham.feature.selfie.Badge
import solutions.maham.feature.selfie.CenteredContent

/** "Attendance Approval": the requests in a tab per workforce, with answers, revokes and a filter. */
@Composable
internal fun AttendanceApprovalsScreen(viewModel: AttendanceApprovalsViewModel, onBack: () -> Unit, onOpenDetails: (requestId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val decision by viewModel.decision.decision.collectAsStateWithLifecycle()
    val revoke by viewModel.revoke.dialog.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AttendanceApprovalsEvent.OpenDetails -> onOpenDetails(event.requestId)
            }
        }
    }
    val rights = state.rights
    MahamScreen(title = stringResource(R.string.attendance_approval), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            if (rights.showsWorkforceTabs) {
                WorkforceTabs(
                    selected = state.workforce,
                    employeesCount = state.counts?.pendingApprovals ?: 0,
                    supervisorsCount = state.counts?.pendingApprovalsSiteSupervisors ?: 0,
                    onSelect = viewModel::selectWorkforce,
                )
            }
            SearchRow(
                search = viewModel.search,
                filterApplied = state.filter.isApplied,
                onFilter = viewModel::openFilter,
                status = state.filter.ownStatus(rights.isSiteSide)?.let { approvalStepText(it) },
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
                        title = stringResource(R.string.no_attendance_approvals),
                        message = stringResource(R.string.no_attendance_approvals_desc),
                        icon = painterResource(R.drawable.ic_clock),
                    )
                },
            ) { row ->
                CenteredContent {
                    AttendanceApprovalCard(
                        approval = row,
                        isDetails = false,
                        canAnswer = rights.canAnswer(row),
                        canRevoke = rights.canRevoke(row),
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(row.person?.profileImage),
                        onOpen = { viewModel.open(row) },
                        onApprove = { viewModel.approve(row) },
                        onReject = { viewModel.reject(row) },
                        onRevoke = { viewModel.askToRevoke(row) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { ApprovalFilterSheetView(it, viewModel) }
    decision?.let { ApprovalDecisionSheet(it, viewModel.decision, state.zone) }
    revoke?.let { RequestRevokeDialogView(it, viewModel.revoke) }
}

/** "Employees" and "Site supervisors", each with what waits for an answer. */
@Composable
internal fun WorkforceTabs(selected: Workforce, employeesCount: Int, supervisorsCount: Int, onSelect: (Workforce) -> Unit) {
    PrimaryTabRow(selectedTabIndex = selected.ordinal, containerColor = MaterialTheme.colorScheme.surface) {
        BadgedTab(
            label = stringResource(R.string.employees),
            count = employeesCount,
            selected = selected == Workforce.EMPLOYEES,
            onClick = { onSelect(Workforce.EMPLOYEES) },
        )
        BadgedTab(
            label = stringResource(R.string.site_supervisors),
            count = supervisorsCount,
            selected = selected == Workforce.SITE_SUPERVISORS,
            onClick = { onSelect(Workforce.SITE_SUPERVISORS) },
        )
    }
}

/**
 * The search and the filter button, and under them the status the list is narrowed to with its
 * "Clear", so that a list opened from a count says that it shows what waits.
 *
 * @param status the words of the status filter, or null when the status is not filtered.
 */
@Composable
internal fun SearchRow(
    search: androidx.compose.foundation.text.input.TextFieldState,
    filterApplied: Boolean,
    onFilter: () -> Unit,
    status: String? = null,
    onClearFilter: () -> Unit = {},
) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SearchField(state = search, modifier = Modifier.weight(1f))
        FilterButton(isApplied = filterApplied, onClick = onFilter)
    }
    if (status != null) {
        AppliedFilterBar(
            label = status,
            onClear = onClearFilter,
            modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
        )
    }
}

/**
 * One request: who, which kind, the scheduled and the actual time, the two steps, how a
 * rejection ended, and the actions whose turn it is. On its own screen it also shows the day
 * and the grace period, and its actions sit at the foot of the screen.
 */
@Composable
internal fun AttendanceApprovalCard(
    approval: AttendanceApproval,
    isDetails: Boolean,
    canAnswer: Boolean,
    canRevoke: Boolean,
    zone: ZoneId,
    imageUrl: String?,
    onOpen: (() -> Unit)?,
    onApprove: () -> Unit,
    onReject: () -> Unit,
    onRevoke: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            RequestPersonHeader(approval.person?.name, approval.person?.email, imageUrl)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                StatusChip(label = approvalTypeText(approval.type), tone = StatusTone.INFO)
                if (approval.isRepeatCheckIn == true) StatusChip(label = stringResource(R.string.attendance_approval_again_check_in), tone = StatusTone.NEUTRAL)
                if (approval.isRepeatCheckOut == true) StatusChip(label = stringResource(R.string.attendance_approval_again_check_out), tone = StatusTone.NEUTRAL)
            }
            if (isDetails) {
                DetailRow(stringResource(R.string.date), approval.scheduledTime.requestText("dd/MM/yyyy", zone, locale))
                DetailRow(
                    stringResource(R.string.attendance_approval_grace_period),
                    stringResource(R.string.attendance_approval_grace_period_minutes, (approval.graceMinutes ?: 0).toString()),
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                TimeColumn(stringResource(R.string.attendance_approval_scheduled), approval.scheduledTime, zone, locale, Alignment.Start, Modifier.weight(1f))
                TimeColumn(stringResource(R.string.attendance_approval_actual), approval.actualTime, zone, locale, Alignment.End, Modifier.weight(1f))
            }
            deviationText(approval)?.let {
                Text(it, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.error)
            }
            ApprovalStepLines(approval.siteStatus, approval.companyStatus)
            AttendanceApprovalRules.ownership(approval)?.Badge()
            if (approval.companyStatus == ApprovalStep.REJECTED.value) Outcome(approval)
            if (onOpen != null && (canAnswer || canRevoke)) {
                StackedButtons(modifier = Modifier.fillMaxWidth()) {
                    if (canAnswer) DecisionButtons(onApprove = onApprove, onReject = onReject)
                    if (canRevoke) RevokeButton(onRevoke)
                }
            }
        }
    }
}

@Composable
internal fun RevokeButton(onClick: () -> Unit) {
    SecondaryButton(
        text = stringResource(R.string.approval_revoke_current_final),
        onClick = onClick,
        destructive = true,
        leadingIcon = painterResource(R.drawable.ic_history),
    )
}

@Composable
private fun TimeColumn(title: String, time: kotlin.time.Instant?, zone: ZoneId, locale: Locale, alignment: Alignment.Horizontal, modifier: Modifier) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, horizontalAlignment = alignment) {
        Text(title, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(time.requestText("hh:mm a", zone, locale), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Text(time.requestText("MMM dd, yyyy", zone, locale), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** "arrived 1h 5m late" or "left 20m early". */
@Composable
private fun deviationText(approval: AttendanceApproval): String? {
    val minutes = approval.minutesDeviation?.takeIf { it > 0 } ?: return null
    val duration = AttendanceRequestRules.duration(minutes)
    return when (AttendanceApprovalType.of(approval.type)) {
        AttendanceApprovalType.LATE_CHECK_IN -> stringResource(R.string.attendance_approval_arrived_late, duration)
        AttendanceApprovalType.EARLY_CHECK_OUT -> stringResource(R.string.attendance_approval_left_early, duration)
        null -> duration
    }
}

/** How a rejection ended: the action on the day, a penalty's amount and the reason. */
@Composable
private fun Outcome(approval: AttendanceApproval) {
    val action = AttendanceRejectionAction.of(approval.rejectionActionType)
    Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surfaceContainer, modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            action?.let { DetailRow(stringResource(R.string.attendance_approval_rejection_action), rejectionActionText(it)) }
            if (action == AttendanceRejectionAction.PENALTY) {
                approval.penaltyAmount?.let {
                    DetailRow(stringResource(R.string.attendance_approval_penalty_amount_label), AttendanceRequestRules.formatAmount(it))
                }
            }
            approval.rejectionReason.filled()?.let { DetailRow(stringResource(R.string.reason), it) }
        }
    }
}

private enum class ApprovalFilterPage { FORM, TYPE, SITE, COMPANY }

internal enum class FilterDate { FROM, TO }

@Composable
private fun ApprovalFilterSheetView(sheet: ApprovalFilterSheet, viewModel: AttendanceApprovalsViewModel) {
    var page by rememberSaveable { mutableStateOf(ApprovalFilterPage.FORM) }
    var picking by rememberSaveable { mutableStateOf<FilterDate?>(null) }
    val format = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val stepLabels = ApprovalStep.entries.associateWith { approvalStepText(it) }
    val typeLabels = AttendanceApprovalType.entries.associateWith { approvalTypeText(it.value) }
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            ApprovalFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.attendance_approval)} ${stringResource(R.string.filter)}")
                PickerField(
                    label = stringResource(R.string.request_type),
                    value = draft.type?.let(typeLabels::getValue) ?: all,
                    onClick = { page = ApprovalFilterPage.TYPE },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.site_status),
                    value = draft.siteStatus?.let(stepLabels::getValue) ?: all,
                    onClick = { page = ApprovalFilterPage.SITE },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.company_status),
                    value = draft.companyStatus?.let(stepLabels::getValue) ?: all,
                    onClick = { page = ApprovalFilterPage.COMPANY },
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
            ApprovalFilterPage.TYPE -> OptionPage(
                title = stringResource(R.string.request_type),
                options = listOf(null) + AttendanceApprovalType.entries,
                label = { it?.let(typeLabels::getValue) ?: all },
                isSelected = { it == draft.type },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    viewModel.chooseType(it)
                    page = ApprovalFilterPage.FORM
                },
                onBack = { page = ApprovalFilterPage.FORM },
            )
            ApprovalFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.site_status),
                options = listOf(null) + sheet.siteStatusChoices,
                label = { it?.let(stepLabels::getValue) ?: all },
                isSelected = { it == draft.siteStatus },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    viewModel.chooseSiteStatus(it)
                    page = ApprovalFilterPage.FORM
                },
                onBack = { page = ApprovalFilterPage.FORM },
            )
            ApprovalFilterPage.COMPANY -> OptionPage(
                title = stringResource(R.string.company_status),
                options = listOf(null) + sheet.companyStatusChoices,
                label = { it?.let(stepLabels::getValue) ?: all },
                isSelected = { it == draft.companyStatus },
                emptyText = stringResource(R.string.no_data_found),
                searchable = false,
                onPick = {
                    viewModel.chooseCompanyStatus(it)
                    page = ApprovalFilterPage.FORM
                },
                onBack = { page = ApprovalFilterPage.FORM },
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

/** The days of a request filter: from and to, from [earliest] up to [today]. */
@Composable
internal fun FilterDayPicker(
    picking: FilterDate?,
    from: java.time.LocalDate?,
    to: java.time.LocalDate?,
    earliest: java.time.LocalDate,
    today: java.time.LocalDate,
    onFrom: (java.time.LocalDate) -> Unit,
    onTo: (java.time.LocalDate) -> Unit,
    onDone: () -> Unit,
) {
    when (picking) {
        FilterDate.FROM -> DayPickerDialog(
            selected = from,
            earliest = earliest,
            latest = to ?: today,
            onPick = {
                onFrom(it)
                onDone()
            },
            onDismiss = onDone,
        )
        FilterDate.TO -> DayPickerDialog(
            selected = to,
            earliest = from ?: earliest,
            latest = today,
            onPick = {
                onTo(it)
                onDone()
            },
            onDismiss = onDone,
        )
        null -> Unit
    }
}

private enum class DetailsTab { SHIFT_ACTIONS, HISTORY }

/** One request in full, with its answers at the foot of the screen. */
@Composable
internal fun AttendanceApprovalDetailsScreen(viewModel: AttendanceApprovalDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val decision by viewModel.decision.decision.collectAsStateWithLifecycle()
    val revoke by viewModel.revoke.dialog.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                RequestDetailsEvent.Close -> onBack()
            }
        }
    }
    var tab by rememberSaveable { mutableStateOf(DetailsTab.SHIFT_ACTIONS) }
    val locale = currentLocale
    MahamScreen(
        title = stringResource(R.string.attendance_approval_request_details),
        onBack = onBack,
        bottomBar = {
            if (state.rights.canView && (state.canAnswer || state.canRevoke)) {
                BottomActionBar {
                    StackedButtons(modifier = Modifier.fillMaxWidth()) {
                        if (state.canAnswer) DecisionButtons(onApprove = viewModel::approve, onReject = viewModel::reject)
                        if (state.canRevoke) RevokeButton(viewModel::askToRevoke)
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val approval = state.approval
        when {
            !state.rights.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            approval == null && state.isLoading -> LoadingState(modifier = area)
            approval == null -> state.error?.let { ErrorState(error = it, modifier = area, onRetry = viewModel::retry) }
            else -> Column(
                modifier = area.verticalScroll(rememberScrollState()).padding(Spacing.normal),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    AttendanceApprovalCard(
                        approval = approval,
                        isDetails = true,
                        canAnswer = state.canAnswer,
                        canRevoke = state.canRevoke,
                        zone = state.zone,
                        imageUrl = viewModel.imageUrl(approval.person?.profileImage),
                        onOpen = null,
                        onApprove = {},
                        onReject = {},
                        onRevoke = {},
                    )
                    SegmentedChoice(
                        options = DetailsTab.entries,
                        selected = tab,
                        label = {
                            stringResource(if (it == DetailsTab.SHIFT_ACTIONS) R.string.attendance_approval_shift_actions else R.string.attendance_approval_action_history)
                        },
                        onSelect = { tab = it },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    val detail = state.detail
                    when {
                        detail == null && state.isLoading -> SectionSpinner()
                        detail == null -> state.error?.let { ErrorState(error = it, onRetry = viewModel::retry) }
                        tab == DetailsTab.SHIFT_ACTIONS -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                            detail.shiftContext?.let { context ->
                                ShiftContextCard(
                                    employee = context.guardName.filled() ?: approval.person?.name.filled() ?: DASH,
                                    day = context.shiftDate.requestText("dd-MM-yyyy", state.zone, locale),
                                    shift = context.shiftName.filled() ?: DASH,
                                )
                            }
                            ExistingActionsList(detail.shiftContext?.existingActions.orEmpty(), state.zone, locale)
                        }
                        else -> ApprovalHistorySection(detail.requestHistory, detail.historyGroups, approval.id, state.zone, locale)
                    }
                }
            }
        }
    }
    decision?.let { ApprovalDecisionSheet(it, viewModel.decision, state.zone) }
    revoke?.let { RequestRevokeDialogView(it, viewModel.revoke) }
}

/** The answer to a request as a sheet over a list or the request's screen. */
@Composable
internal fun ApprovalDecisionSheet(decision: ApprovalDecision, form: ApprovalDecisionForm, zone: ZoneId) {
    MahamBottomSheet(onDismiss = form::dismiss, scrollsContent = false) {
        ApprovalDecisionBody(decision, form, zone, onCancel = form::dismiss, showsTitle = true)
    }
}

/** The answer to a request opened from a day of attendance, as a screen of its own. */
@Composable
internal fun AttendanceApprovalDecisionScreen(viewModel: AttendanceApprovalDecisionViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val decision by viewModel.form.decision.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                RequestDetailsEvent.Close -> onBack()
            }
        }
    }
    val title = stringResource(if (decision?.approves == false) R.string.rejection_reason else R.string.attendance_approval_approve_title)
    MahamScreen(title = title, onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val current = decision
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            current == null -> LoadingState(modifier = area)
            else -> Column(modifier = area, horizontalAlignment = Alignment.CenterHorizontally) {
                ApprovalDecisionBody(
                    decision = current,
                    form = viewModel.form,
                    zone = state.zone,
                    onCancel = onBack,
                    showsTitle = false,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).padding(top = Spacing.normal),
                )
            }
        }
    }
}

private enum class DecisionPage { FORM, OPTIONS }

/**
 * The request with the other actions of its shift, then the approval note or the rejection's
 * action, penalty and reason, and the buttons.
 */
@Composable
private fun ApprovalDecisionBody(
    decision: ApprovalDecision,
    form: ApprovalDecisionForm,
    zone: ZoneId,
    onCancel: () -> Unit,
    showsTitle: Boolean,
    modifier: Modifier = Modifier,
) {
    var page by rememberSaveable { mutableStateOf(DecisionPage.FORM) }
    val locale = currentLocale
    val language = locale.language
    val optionLabel: (PenaltyOption) -> String = { option ->
        val name = option.displayName(language).ifEmpty { DASH }
        option.amount?.let { "$name (${AttendanceRequestRules.formatAmount(it)})" } ?: name
    }
    when (page) {
        DecisionPage.FORM -> Column(
            modifier = modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal).padding(bottom = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            if (showsTitle) {
                Text(
                    stringResource(if (decision.approves) R.string.attendance_approval_approve_title else R.string.rejection_reason),
                    style = MaterialTheme.typography.titleLarge,
                )
            }
            val approval = decision.approval
            when {
                decision.isLoading -> SectionSpinner()
                decision.loadError != null -> ErrorState(error = decision.loadError, onRetry = form::retry)
                approval != null -> {
                    RequestSummary(approval, decision, zone, locale)
                    ExistingActionsList(decision.shiftContext?.existingActions.orEmpty(), zone, locale)
                    if (decision.canAnswer) {
                        if (decision.approves) {
                            RequestNote(stringResource(R.string.attendance_approval_approve_record_note))
                            if (decision.showsScopeNote) RequestNote(stringResource(R.string.attendance_approval_approval_scope_note))
                        } else {
                            RejectFields(decision, form, optionLabel, onPickOption = { page = DecisionPage.OPTIONS })
                        }
                    }
                }
            }
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                if (decision.canAnswer && !decision.isLoading) {
                    if (decision.approves) {
                        PrimaryButton(
                            text = stringResource(R.string.approve),
                            onClick = form::submit,
                            loading = decision.isWorking,
                            leadingIcon = painterResource(R.drawable.ic_tick),
                            size = ButtonSize.KEY,
                        )
                    } else {
                        PrimaryButton(
                            text = stringResource(R.string.reject),
                            onClick = form::submit,
                            loading = decision.isWorking,
                            destructive = true,
                            leadingIcon = painterResource(R.drawable.ic_close_circle),
                            size = ButtonSize.KEY,
                        )
                    }
                }
                SecondaryButton(text = stringResource(R.string.cancel), onClick = onCancel, enabled = !decision.isWorking, size = ButtonSize.KEY)
            }
        }
        DecisionPage.OPTIONS -> OptionPage(
            title = stringResource(R.string.select_penalty_option),
            options = decision.options,
            label = optionLabel,
            isSelected = { it.id == decision.option?.id },
            emptyText = stringResource(R.string.no_record_found),
            searchable = true,
            onPick = {
                form.chooseOption(it)
                page = DecisionPage.FORM
            },
            onBack = { page = DecisionPage.FORM },
        )
    }
}

/** The request being answered: its kind, the person, the shift, the two times and the steps. */
@Composable
private fun RequestSummary(approval: AttendanceApproval, decision: ApprovalDecision, zone: ZoneId, locale: Locale) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(stringResource(R.string.attendance_approval_request_details), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            StatusChip(label = approvalTypeText(approval.type), tone = StatusTone.INFO)
            DetailRow(stringResource(R.string.employee), approval.person?.name.filled() ?: DASH)
            DetailRow(stringResource(R.string.shift), decision.shiftContext?.shiftName.filled() ?: DASH)
            DetailRow(stringResource(R.string.attendance_approval_scheduled_time), approval.scheduledTime.requestText("dd/MM/yyyy hh:mm a", zone, locale))
            DetailRow(stringResource(R.string.attendance_approval_actual_time), approval.actualTime.requestText("dd/MM/yyyy hh:mm a", zone, locale))
            ApprovalStepLines(approval.siteStatus, approval.companyStatus)
        }
    }
}

/** What a rejection does to the day, a penalty's option and amount, and the reason. */
@Composable
private fun RejectFields(decision: ApprovalDecision, form: ApprovalDecisionForm, optionLabel: (PenaltyOption) -> String, onPickOption: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text("${stringResource(R.string.attendance_approval_rejection_action)} *", style = MaterialTheme.typography.labelLarge)
        Column(modifier = Modifier.selectableGroup()) {
            AttendanceRejectionAction.entries.forEach { action ->
                ChoiceRow(
                    label = rejectionActionText(action),
                    selected = decision.action == action,
                    onClick = { if (!decision.isWorking) form.chooseAction(action) },
                )
            }
        }
    }
    if (decision.showsScopeNote) RequestNote(stringResource(R.string.attendance_approval_action_scope_note))
    if (decision.showsPenalty) {
        if (decision.loadingOptions) {
            SectionSpinner()
        } else {
            PickerField(
                label = "${stringResource(R.string.penalty_option)} *",
                value = decision.option?.let(optionLabel) ?: stringResource(R.string.select_penalty_option),
                onClick = { if (!decision.isWorking) onPickOption() },
                onClear = null,
                error = stringResource(R.string.penalty_please_select_option).takeIf { decision.optionMissing },
            )
        }
        AmountField(
            state = form.amount,
            label = stringResource(R.string.attendance_approval_penalty_amount_required),
            placeholder = stringResource(R.string.attendance_approval_enter_penalty_amount),
            problem = form.amountProblem(decision),
            enabled = decision.isAmountEnabled && !decision.isWorking,
        )
    }
    RecentReasonChips(decision.recentReasons, form.reason, enabled = !decision.isWorking)
    ReasonField(
        state = form.reason,
        problem = form.reasonProblem(decision),
        placeholder = stringResource(R.string.attendance_approval_enter_rejection_reason),
        readOnly = decision.isWorking,
    )
}

/** "Revoke Penalty": what the day becomes, and the reason. */
@Composable
internal fun RequestRevokeDialogView(dialog: RequestRevokeDialog, form: RequestRevokeForm) {
    RevokePenaltyDialog(
        reason = form.reason,
        reasonError = dialog.reasonError,
        choices = dialog.choices,
        chosen = dialog.chosen,
        attendanceMissing = dialog.attendanceMissing,
        isWorking = dialog.isWorking,
        onChoose = form::choose,
        onConfirm = form::confirm,
        onDismiss = form::dismiss,
    )
}
