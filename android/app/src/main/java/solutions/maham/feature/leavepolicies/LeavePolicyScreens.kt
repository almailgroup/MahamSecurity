package solutions.maham.feature.leavepolicies

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.leavepolicy.CompanyLeavePolicy
import solutions.maham.core.leavepolicy.LeavePolicyAudience
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveTypePayFilter
import solutions.maham.core.leavepolicy.LeaveTypeStatusFilter
import solutions.maham.core.leavepolicy.LeaveYearType
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FieldWithError
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoMatchesState
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.broadcasts.CardTag
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.LockedField

private val YEAR_FILTERS: List<LeaveYearType?> = listOf(null) + LeaveYearType.entries

// List

@Composable
internal fun LeavePolicyListScreen(
    viewModel: LeavePolicyListViewModel,
    onBack: () -> Unit,
    onOpenForm: () -> Unit,
    onOpenDetails: (CompanyLeavePolicy) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    val openDetails by rememberUpdatedState(onOpenDetails)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                LeavePolicyListEvent.OpenForm -> openForm()
                is LeavePolicyListEvent.OpenDetails -> openDetails(event.policy)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.leave_policy),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canManage) AddButtonBar(text = stringResource(R.string.add_leave_policy), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.yearFilter != null, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { policy -> policy.id ?: policy.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.yearFilter != null || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_leave_policy_found),
                        message = stringResource(if (state.canManage) R.string.no_leave_policy_created_yet else R.string.company_has_not_added_leave_policy_yet),
                        icon = painterResource(R.drawable.ic_leave),
                    )
                },
            ) { policy ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PolicyCard(
                        policy = policy,
                        number = state.list.items.indexOfFirst { it.id == policy.id } + 1,
                        onOpen = { viewModel.open(policy) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    if (state.isFiltering) {
        MahamBottomSheet(onDismiss = viewModel::dismissFilter) {
            Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                FilterHeading(subtitle = stringResource(R.string.leave_policy))
                SheetQuestion(stringResource(R.string.leave_year_type)) {
                    YEAR_FILTERS.forEach { year ->
                        ChoiceRow(
                            label = stringResource(year?.title ?: R.string.all),
                            selected = year == state.yearDraft,
                            onClick = { viewModel.chooseYear(year) },
                        )
                    }
                }
                FilterButtons(canClear = state.yearFilter != null, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
        }
    }
}

@Composable
private fun SheetQuestion(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column {
        Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Column(modifier = Modifier.selectableGroup(), content = content)
    }
}

@Composable
private fun PolicyCard(policy: CompanyLeavePolicy, number: Int, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                CardTag(text = "#$number", emphasised = true)
                Text(
                    text = policy.policyName.orEmpty(),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                Icon(painterResource(R.drawable.ic_arrow_right), contentDescription = null, modifier = Modifier.size(IconSizes.rowTrailing))
            }
            policy.yearType?.let { CardTag(text = stringResource(it.title), emphasised = false) }
            DetailRow(stringResource(R.string.applies_to), stringResource(policy.audience.title))
            DetailRow(stringResource(R.string.total_leave), policy.totalDays.toString())
            policy.startDay?.takeIf { policy.yearType == LeaveYearType.FINANCIAL }?.let {
                DetailRow(stringResource(R.string.start_date), LeavePolicyRules.dayText(it))
            }
        }
    }
}

// Form

@Composable
internal fun LeavePolicyFormScreen(viewModel: LeavePolicyFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                LeavePolicyFormEvent.Saved -> saved()
            }
        }
    }
    state.editor?.let { editor ->
        LeaveTypeEditorPage(editor = editor, isSaving = false, onBack = viewModel::dismissEditor, onSubmit = viewModel::submitType)
        return
    }
    MahamScreen(
        title = stringResource(R.string.add_leave_policy),
        onBack = onBack,
        bottomBar = {
            if (state.canOpen) {
                FormSubmitBar(
                    text = stringResource(R.string.add_leave_policy),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canOpen) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        val missing = state.missingFields
        val required = stringResource(R.string.error_extra_input_required)
        Column(
            modifier = area.imePadding().verticalScroll(rememberScrollState()).padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(modifier = Modifier.fillMaxWidth().widthIn(max = Sizes.contentMaxWidth), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(
                    text = stringResource(R.string.once_created_policy_cannot_be_edited),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                MahamCard(modifier = Modifier.fillMaxWidth()) {
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                        SectionTitle(stringResource(R.string.policy_details))
                        MahamTextField(
                            state = viewModel.name,
                            label = stringResource(R.string.policy_name),
                            placeholder = stringResource(R.string.enter_policy_name),
                            error = required.takeIf { LeavePolicyFormField.NAME in missing },
                        )
                        ChipQuestion(stringResource(R.string.applies_to), error = required.takeIf { LeavePolicyFormField.AUDIENCE in missing }) {
                            LeavePolicyAudience.entries.forEach { audience ->
                                ChoiceChip(
                                    label = stringResource(audience.title),
                                    selected = audience == state.audience,
                                    onClick = { viewModel.chooseAudience(audience) },
                                    role = Role.RadioButton,
                                )
                            }
                        }
                        ChipQuestion(stringResource(R.string.leave_year_type), error = required.takeIf { LeavePolicyFormField.YEAR_TYPE in missing }) {
                            LeaveYearType.entries.forEach { year ->
                                ChoiceChip(
                                    label = stringResource(year.title),
                                    selected = year == state.yearType,
                                    onClick = { viewModel.chooseYearType(year) },
                                    role = Role.RadioButton,
                                )
                            }
                        }
                        if (state.asksStartDay) {
                            PickerField(
                                label = stringResource(R.string.start_date),
                                value = state.startDay?.let(LeavePolicyRules::dayText),
                                onClick = viewModel::openStartPicker,
                                onClear = if (state.startDay != null) ({ viewModel.chooseStartDay(null) }) else null,
                                iconRes = R.drawable.ic_calendar,
                                error = stringResource(R.string.please_select_date).takeIf { LeavePolicyFormField.START_DAY in missing },
                            )
                            LockedField(
                                label = stringResource(R.string.end_date_auto),
                                value = state.endDay?.let(LeavePolicyRules::dayText) ?: stringResource(R.string.auto_calculated),
                            )
                        }
                    }
                }
                MahamCard(modifier = Modifier.fillMaxWidth()) {
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                        SectionTitle(stringResource(R.string.leave_types))
                        if (state.leaveTypes.isEmpty()) {
                            // Once "Add Leave Policy" was tapped without a type, the line is the field's message.
                            val typesMissing = LeavePolicyFormField.LEAVE_TYPES in missing
                            Text(
                                stringResource(R.string.no_leave_types_added_yet),
                                modifier = errorAnchor(typesMissing),
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (typesMissing) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        state.leaveTypes.forEach { type ->
                            LeaveTypeCardView(type) {
                                SecondaryButton(
                                    text = stringResource(R.string.remove),
                                    onClick = { viewModel.askRemoveType(type) },
                                    modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                                    destructive = true,
                                    leadingIcon = painterResource(R.drawable.ic_delete),
                                    size = ButtonSize.COMPACT,
                                )
                            }
                        }
                        SecondaryButton(
                            text = stringResource(R.string.add_type),
                            onClick = viewModel::openAddType,
                            modifier = Modifier.fillMaxWidth(),
                            leadingIcon = painterResource(R.drawable.ic_add),
                            size = ButtonSize.COMPACT,
                        )
                    }
                }
            }
        }
    }
    if (state.isPickingStart) {
        DayPickerDialog(
            selected = state.startDay,
            earliest = LeavePolicyRules.FIRST_START_DAY,
            latest = LeavePolicyRules.LAST_START_DAY,
            onPick = viewModel::chooseStartDay,
            onDismiss = viewModel::dismissStartPicker,
            initial = state.suggestedStartDay,
        )
    }
    state.removing?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmRemoveType,
            onDismiss = viewModel::dismissRemoveType,
            destructive = true,
        )
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(text, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
}

/** A choice of one of a few answers as large chips; the Flutter form asks it with a drop-down. */
@Composable
private fun ChipQuestion(label: String, error: String? = null, chips: @Composable () -> Unit) {
    FieldWithError(error = error) {
        Text(label, style = MaterialTheme.typography.titleSmall)
        ChoiceChips(content = chips)
    }
}

// Details

// The share of the screen an empty state takes below the policy's facts.
private const val EMPTY_HEIGHT_FRACTION = 0.6f

@Composable
internal fun LeavePolicyDetailsScreen(viewModel: LeavePolicyDetailsViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    state.editor?.let { editor ->
        LeaveTypeEditorPage(editor = editor, isSaving = state.isSaving, onBack = viewModel::dismissEditor, onSubmit = viewModel::submitType)
        return
    }
    MahamScreen(
        title = stringResource(R.string.leave_policy_details),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canManage && state.isLoaded) AddButtonBar(text = stringResource(R.string.add_type), onClick = viewModel::openAdd)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        LazyColumn(
            modifier = area,
            contentPadding = PaddingValues(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item(key = "facts") { PolicyFactsCard(state, Modifier.widthIn(max = Sizes.contentMaxWidth)) }
            item(key = "types-title") {
                Column(modifier = Modifier.fillMaxWidth().widthIn(max = Sizes.contentMaxWidth), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    SectionTitle("${stringResource(R.string.leave_types_in_this_policy)} (${state.types.size})")
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons), verticalAlignment = Alignment.CenterVertically) {
                        SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                        FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                    }
                }
            }
            when {
                // A state view scrolls by itself, so inside the list it needs a bounded height.
                state.loadError != null && !state.isLoaded -> item(key = "error") {
                    ErrorState(
                        error = state.loadError ?: return@item,
                        onRetry = viewModel::load,
                        modifier = Modifier.fillParentMaxHeight(EMPTY_HEIGHT_FRACTION),
                    )
                }
                !state.isLoaded -> item(key = "loading") { LoadingState(modifier = Modifier.fillMaxWidth().padding(Spacing.large)) }
                // A state view scrolls by itself, so inside the list it needs a bounded height.
                state.visibleTypes.isEmpty() -> item(key = "empty") {
                    val area = Modifier.fillParentMaxHeight(EMPTY_HEIGHT_FRACTION)
                    if (state.filter.isApplied || viewModel.search.text.isNotEmpty()) {
                        NoMatchesState(onClear = viewModel::clearFilterAndSearch, modifier = area)
                    } else {
                        EmptyState(title = stringResource(R.string.no_leave_types_found), icon = painterResource(R.drawable.ic_leave), modifier = area)
                    }
                }
                else -> items(state.visibleTypes, key = { it.id }) { type ->
                    LeaveTypeCardView(type, modifier = Modifier.widthIn(max = Sizes.contentMaxWidth)) {
                        if (state.canManage) {
                            SwitchRow(
                                label = stringResource(R.string.status),
                                subtitle = stringResource(if (type.isActive) R.string.active else R.string.inactive),
                                checked = type.isActive,
                                onCheckedChange = { viewModel.toggleStatus(type) },
                                enabled = type.id !in state.switching,
                                contentPadding = PaddingValues(0.dp),
                            )
                            SecondaryButton(
                                text = stringResource(R.string.edit),
                                onClick = { viewModel.openEdit(type) },
                                modifier = Modifier.fillMaxWidth(),
                                leadingIcon = painterResource(R.drawable.ic_edit),
                            )
                        }
                    }
                }
            }
        }
    }
    state.filterDraft?.let { draft ->
        MahamBottomSheet(onDismiss = viewModel::dismissFilter) {
            Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                FilterHeading(subtitle = stringResource(R.string.leave_types))
                SheetQuestion(stringResource(R.string.status)) {
                    LeaveTypeStatusFilter.entries.forEach { status ->
                        ChoiceRow(label = stringResource(status.title), selected = status == draft.status, onClick = { viewModel.chooseStatus(status) })
                    }
                }
                SheetQuestion(stringResource(R.string.paid_unpaid)) {
                    LeaveTypePayFilter.entries.forEach { pay ->
                        ChoiceRow(label = stringResource(pay.title), selected = pay == draft.pay, onClick = { viewModel.choosePay(pay) })
                    }
                }
                FilterButtons(canClear = state.filter.isApplied, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
        }
    }
}

@Composable
private fun PolicyFactsCard(state: LeavePolicyDetailsUiState, modifier: Modifier = Modifier) {
    val facts = state.facts
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            SectionTitle(stringResource(R.string.policy_details))
            DetailRow(stringResource(R.string.policy_name), facts.name)
            DetailRow(stringResource(R.string.applies_to), stringResource(facts.audience.title))
            // A year the app does not know reads "-", as on iOS.
            DetailRow(stringResource(R.string.leave_year_type), facts.yearType?.let { stringResource(it.title) } ?: "-")
            facts.startDay?.let { DetailRow(stringResource(R.string.start_date), LeavePolicyRules.dayText(it)) }
            DetailRow(stringResource(R.string.total_leave_types), if (state.isLoaded) state.types.size.toString() else "...")
            DetailRow(stringResource(R.string.total_leave), facts.totalDays.toString())
        }
    }
}

private val LeaveTypeStatusFilter.title: Int
    get() = when (this) {
        LeaveTypeStatusFilter.ALL -> R.string.all
        LeaveTypeStatusFilter.ACTIVE -> R.string.active
        LeaveTypeStatusFilter.INACTIVE -> R.string.inactive
    }

private val LeaveTypePayFilter.title: Int
    get() = when (this) {
        LeaveTypePayFilter.ALL -> R.string.all
        LeaveTypePayFilter.PAID -> R.string.paid_label
        LeaveTypePayFilter.UNPAID -> R.string.unpaid_label
    }
