package solutions.maham.feature.scheduling

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import solutions.maham.R
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.ScheduleAction
import solutions.maham.core.scheduling.ScheduleRules
import solutions.maham.core.scheduling.ScheduleStatusFilter
import solutions.maham.core.shifting.ShiftHoursText
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.filled
import solutions.maham.feature.shifting.NoAccessState

/** "Schedule List". */
@Composable
internal fun ScheduleListScreen(
    viewModel: ScheduleListViewModel,
    onBack: () -> Unit,
    onOpenForm: (CompanySchedule?) -> Unit,
    onOpenPeriodChange: (ScheduleListEvent.OpenPeriodChange) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    val openPeriodChange by rememberUpdatedState(onOpenPeriodChange)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is ScheduleListEvent.OpenForm -> openForm(event.schedule)
                is ScheduleListEvent.OpenPeriodChange -> openPeriodChange(event)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.schedule_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_schedule), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            NoAccessState(onBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            val top = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small)
            state.siteName?.filled()?.let { site -> IconLine(R.drawable.ic_site, site, modifier = top) }
            if (state.showsTabs) {
                SegmentedChoice(
                    options = Workforce.entries,
                    selected = state.workforce,
                    label = { stringResource(it.pluralRes) },
                    onSelect = viewModel::chooseWorkforce,
                    modifier = top,
                )
            }
            if (state.canChangePeriods) {
                SecondaryButton(
                    text = stringResource(R.string.change_period),
                    onClick = viewModel::changePeriods,
                    modifier = top,
                    leadingIcon = painterResource(R.drawable.ic_calendar),
                )
            }
            Row(
                modifier = top,
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { schedule -> schedule.id ?: schedule.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    // The Flutter hint points at a corner button; the labelled button under the list speaks for itself.
                    EmptyState(title = stringResource(R.string.no_schedule_list_found), icon = painterResource(R.drawable.ic_calendar))
                },
            ) { schedule ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    ScheduleCard(
                        schedule = schedule,
                        zone = state.zone,
                        actions = state.actions(schedule),
                        busy = state.busyScheduleId == schedule.id,
                        onAction = { viewModel.act(schedule, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { ScheduleFilterSheetView(it, viewModel) }
    state.question?.let { QuestionDialog(it, isBusy = state.busyScheduleId != null, viewModel = viewModel) }
}

/** One schedule, as the Flutter card shows it: the person, the site, the shift and its days, the instructions. */
@Composable
private fun ScheduleCard(
    schedule: CompanySchedule,
    zone: ZoneId,
    actions: List<ScheduleAction>,
    busy: Boolean,
    onAction: (ScheduleAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                CardIcon(R.drawable.ic_profile)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = schedule.guard?.name.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        text = stringResource(schedule.workforce.singularRes),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    // Every value but 1 is cancelled, as on the web panel.
                    StatusChip(
                        label = stringResource(if (schedule.isActiveSchedule) R.string.active else R.string.cancelled),
                        tone = if (schedule.isActiveSchedule) StatusTone.SUCCESS else StatusTone.DANGER,
                    )
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            schedule.guard?.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SectionHeading(stringResource(R.string.site_details))
            schedule.site?.name.filled()?.let { IconLine(R.drawable.ic_site, it) }
            schedule.site?.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SectionHeading(stringResource(R.string.shift_details))
            schedule.shift?.shiftName.filled()?.let { IconLine(R.drawable.ic_shift, it) }
            ShiftHoursText.range(schedule.shift?.startTime, schedule.shift?.endTime, locale, separator = "-").filled()?.let {
                IconLine(R.drawable.ic_clock, it)
            }
            ScheduleRules.dates(schedule, zone)?.let { IconLine(R.drawable.ic_calendar, it) }
            if (schedule.instructions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                SectionHeading(stringResource(R.string.instruction))
                schedule.instructions.forEachIndexed { index, instruction ->
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        Text(
                            text = "${index + 1}. ${instruction.title.orEmpty().trim()}",
                            style = MaterialTheme.typography.titleSmall,
                        )
                        instruction.description.filled()?.let { RichTextView(html = it) }
                    }
                }
            }
            if (actions.isNotEmpty()) ScheduleCardButtons(actions, busy, onAction)
        }
    }
}

@Composable
private fun ScheduleCardButtons(actions: List<ScheduleAction>, busy: Boolean, onAction: (ScheduleAction) -> Unit) {
    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    val safe = actions.filter { it == ScheduleAction.EDIT || it == ScheduleAction.CHANGE_PERIOD }
    if (safe.isNotEmpty()) {
        ButtonRow {
            safe.forEach { action ->
                when (action) {
                    ScheduleAction.EDIT -> SecondaryButton(
                        text = stringResource(R.string.edit),
                        onClick = { onAction(action) },
                        enabled = !busy,
                        leadingIcon = painterResource(R.drawable.ic_edit),
                    )
                    ScheduleAction.CHANGE_PERIOD -> SecondaryButton(
                        text = stringResource(R.string.change_period),
                        onClick = { onAction(action) },
                        enabled = !busy,
                        leadingIcon = painterResource(R.drawable.ic_calendar),
                    )
                    ScheduleAction.CANCEL, ScheduleAction.DELETE -> Unit
                }
            }
        }
    }
    // Cancelling and deleting stand apart from the safe actions, in the error colour; both ask first.
    if (ScheduleAction.CANCEL in actions) {
        SecondaryButton(
            text = stringResource(R.string.cancel),
            onClick = { onAction(ScheduleAction.CANCEL) },
            enabled = !busy,
            destructive = true,
            leadingIcon = painterResource(R.drawable.ic_close_circle),
            modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
        )
    }
    if (ScheduleAction.DELETE in actions) {
        PrimaryButton(
            text = stringResource(R.string.delete),
            onClick = { onAction(ScheduleAction.DELETE) },
            enabled = !busy,
            destructive = true,
            leadingIcon = painterResource(R.drawable.ic_delete),
            modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
        )
    }
}

@Composable
private fun QuestionDialog(question: ScheduleQuestion, isBusy: Boolean, viewModel: ScheduleListViewModel) {
    val tasksNote = stringResource(R.string.delete_schedule_tasks_inactive)
    when (question.action) {
        ScheduleAction.CANCEL -> ConfirmationDialog(
            title = stringResource(R.string.are_you_sure),
            message = "${stringResource(R.string.cancel_schedule_confirm_text)}\n$tasksNote",
            confirmLabel = stringResource(R.string.yes_label),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        ScheduleAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.are_you_sure),
            message = "${stringResource(R.string.delete_schedule_confirm_text)}\n$tasksNote",
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        ScheduleAction.EDIT, ScheduleAction.CHANGE_PERIOD -> Unit
    }
}

/** The filter (Flutter `FilterScheduleDialog`): status, site, person and a range of days. */
@Composable
private fun ScheduleFilterSheetView(sheet: ScheduleFilterSheet, viewModel: ScheduleListViewModel) {
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val locale = currentLocale
    val formats = remember(locale) { ScheduleFormats(locale) }
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (sheet.page) {
            ScheduleFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.schedule)} ${stringResource(R.string.filter)}")
                if (sheet.showsStatus) {
                    PickerField(
                        label = stringResource(R.string.select_status),
                        value = stringResource(draft.status.labelRes),
                        onClick = { viewModel.showFilterPage(ScheduleFilterPage.STATUS) },
                        onClear = null,
                    )
                }
                if (sheet.loading) {
                    Box(modifier = Modifier.fillMaxWidth().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                } else {
                    if (sheet.showsSiteFilter) {
                        PickerField(
                            label = stringResource(R.string.select_site),
                            value = sheet.siteLabel,
                            onClick = { viewModel.showFilterPage(ScheduleFilterPage.SITE) },
                            onClear = { viewModel.chooseSite(null) },
                        )
                    }
                    PickerField(
                        label = stringResource(sheet.workforce.selectRes),
                        value = sheet.personLabel,
                        onClick = { viewModel.showFilterPage(ScheduleFilterPage.PERSON) },
                        onClear = { viewModel.choosePerson(null) },
                    )
                }
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { viewModel.pickDay(ScheduleDayField.FROM) },
                    onPickTo = { viewModel.pickDay(ScheduleDayField.TO) },
                    onClearFrom = { viewModel.chooseDay(ScheduleDayField.FROM, null) },
                    onClearTo = { viewModel.chooseDay(ScheduleDayField.TO, null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            ScheduleFilterPage.STATUS -> {
                val labels = ScheduleStatusFilter.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = ScheduleStatusFilter.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseStatus,
                    onBack = { viewModel.showFilterPage(ScheduleFilterPage.FORM) },
                )
            }
            ScheduleFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { it?.label?.ifEmpty { null } ?: if (it == null) all else "-" },
                isSelected = { it?.id == draft.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = { viewModel.showFilterPage(ScheduleFilterPage.FORM) },
            )
            ScheduleFilterPage.PERSON -> OptionPage(
                title = stringResource(sheet.workforce.selectRes),
                options = sheet.choices,
                label = { it.label.ifEmpty { "-" } },
                isSelected = { it.id == draft.personId },
                emptyText = stringResource(sheet.workforce.noneRes),
                searchable = true,
                onPick = viewModel::choosePerson,
                onBack = { viewModel.showFilterPage(ScheduleFilterPage.FORM) },
            )
        }
    }
    when (val field = sheet.pickingDay) {
        ScheduleDayField.FROM, ScheduleDayField.TO -> {
            val range = if (field == ScheduleDayField.FROM) sheet.fromRange else sheet.toRange
            DayPickerDialog(
                selected = if (field == ScheduleDayField.FROM) draft.fromDate else draft.toDate,
                earliest = range.start,
                latest = range.endInclusive,
                initial = sheet.today.coerceIn(range.start, range.endInclusive),
                onPick = { viewModel.chooseDay(field, it) },
                onDismiss = { viewModel.pickDay(null) },
            )
        }
        null -> Unit
    }
}
