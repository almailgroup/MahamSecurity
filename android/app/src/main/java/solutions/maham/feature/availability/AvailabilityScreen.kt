package solutions.maham.feature.availability

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.EmployeeAvailability
import solutions.maham.core.scheduling.AvailabilityBadge
import solutions.maham.core.scheduling.AvailabilityRules
import solutions.maham.core.scheduling.AvailabilityTab
import solutions.maham.core.scheduling.AvailabilityWindow
import solutions.maham.core.scheduling.UnstaffedSite
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.text.ErrorText
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.toErrorText
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.filled
import solutions.maham.feature.shifting.NoAccessState

/** "Employee Availability". */
@Composable
internal fun AvailabilityScreen(viewModel: AvailabilityViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(title = stringResource(R.string.employee_availability), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            NoAccessState(onBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            val top = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small)
            // Four tabs do not fit side by side; the chips wrap onto a second line instead.
            ChoiceChips(modifier = top.selectableGroup()) {
                AvailabilityTab.entries.forEach { tab ->
                    ChoiceChip(
                        label = stringResource(tab.labelRes),
                        selected = tab == state.tab,
                        onClick = { viewModel.chooseTab(tab) },
                        role = Role.RadioButton,
                    )
                }
            }
            Row(
                modifier = top,
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                if (state.showsFilter) FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openFilter)
            }
            if (state.showsPeople) PeopleList(state, viewModel) else SiteList(state, viewModel)
        }
    }
    state.filterDraft?.let { WindowFilterSheet(it, canClear = state.isFilterApplied, viewModel = viewModel) }
}

@Composable
private fun PeopleList(state: AvailabilityUiState, viewModel: AvailabilityViewModel) {
    val locale = currentLocale
    val dates = remember(locale) { DateTimeFormatter.ofPattern("MMM dd, yyyy", locale) }
    PaginatedList(
        list = state.people,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        modifier = Modifier.fillMaxSize(),
        key = { person -> person.guardId ?: person.hashCode() },
        contentPadding = PaddingValues(Spacing.normal),
        itemSpacing = Spacing.normal,
        onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
        empty = {
            EmptyState(
                title = stringResource(
                    if (state.tab == AvailabilityTab.SITE_SUPERVISORS) {
                        R.string.no_site_supervisors_match_availability
                    } else {
                        R.string.no_employees_match_the_availability_criteria
                    },
                ),
                icon = painterResource(R.drawable.ic_multi_person),
            )
        },
    ) { person ->
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            PersonCard(person, state.zone, dates, modifier = Modifier.widthIn(max = Sizes.contentMaxWidth))
        }
    }
}

/** One person: how soon they are free, and the schedule that ends. */
@Composable
private fun PersonCard(person: EmployeeAvailability, zone: ZoneId, dates: DateTimeFormatter, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = person.guardName, imageUrl = null)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = person.guardName.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    val badge = AvailabilityRules.badge(person)
                    StatusChip(
                        label = badge.text(),
                        tone = if (badge == AvailabilityBadge.Free) StatusTone.SUCCESS else StatusTone.PENDING,
                    )
                }
            }
            AvailabilityRules.gapDays(person)?.let { gap ->
                val text = if (gap == 1) {
                    stringResource(R.string.free_day_before_next_scheduling, gap.toString())
                } else {
                    stringResource(R.string.free_days_before_next_scheduling, gap.toString())
                }
                IconLine(R.drawable.ic_warning, text)
            }
            if (!person.isFree) {
                person.siteName.filled()?.let { IconLine(R.drawable.ic_site, it) }
                val from = person.scheduleFrom
                val to = person.scheduleTo
                if (from != null && to != null) {
                    val period = "${stringResource(R.string.from)}: ${from.dayAt(zone).format(dates)}  •  " +
                        "${stringResource(R.string.to)}: ${to.dayAt(zone).format(dates)}"
                    IconLine(R.drawable.ic_calendar, period)
                }
            }
        }
    }
}

@Composable
private fun AvailabilityBadge.text(): String = when (this) {
    AvailabilityBadge.Free -> stringResource(R.string.free_employee)
    AvailabilityBadge.EndsToday -> stringResource(R.string.ends_today)
    is AvailabilityBadge.Window -> stringResource(window.labelRes)
    is AvailabilityBadge.Days -> "$count ${stringResource(R.string.days)}"
}

@Composable
private fun SiteList(state: AvailabilityUiState, viewModel: AvailabilityViewModel) {
    val withoutSupervisor = state.tab == AvailabilityTab.SITES_WITHOUT_SUPERVISOR
    val list = state.sites
    val error = list.error
    if (error != null && list.items.isEmpty()) {
        val failure = error.toErrorText()
        val title = if (withoutSupervisor) R.string.sites_without_supervisor_error else R.string.sites_without_guard_error
        ErrorState(error = ErrorText(uiText(title), failure.message), modifier = Modifier.fillMaxSize(), onRetry = viewModel::retry)
        return
    }
    PaginatedList(
        list = list,
        onRefresh = viewModel::refresh,
        onLoadMore = viewModel::loadMore,
        onRetry = viewModel::retry,
        modifier = Modifier.fillMaxSize(),
        key = { site -> site.siteManagementId ?: site.hashCode() },
        contentPadding = PaddingValues(Spacing.normal),
        itemSpacing = Spacing.normal,
        // The sites' tabs have no window filter, so only the search comes out.
        onClearFilters = viewModel.search.clearAction(),
        empty = {
            EmptyState(
                title = stringResource(if (withoutSupervisor) R.string.sites_without_supervisor_empty else R.string.sites_without_guard_empty),
                icon = painterResource(R.drawable.ic_site),
            )
        },
    ) { site ->
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            SiteCard(site, withoutSupervisor, modifier = Modifier.widthIn(max = Sizes.contentMaxWidth))
        }
    }
}

@Composable
private fun SiteCard(site: UnstaffedSite, withoutSupervisor: Boolean, modifier: Modifier = Modifier) {
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_site)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(text = site.siteName.filled() ?: "-", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                site.email.filled()?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
                StatusChip(
                    label = stringResource(if (withoutSupervisor) R.string.no_supervisor else R.string.no_guard),
                    tone = StatusTone.DANGER,
                )
            }
        }
    }
}

/** The filter (Flutter availability sheet): everyone, the free, or those whose schedule ends in so many days. */
@Composable
private fun WindowFilterSheet(draft: AvailabilityWindow, canClear: Boolean, viewModel: AvailabilityViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            FilterHeading(subtitle = stringResource(R.string.availability))
            Text(stringResource(R.string.select_availability), style = MaterialTheme.typography.labelLarge)
            Column(modifier = Modifier.selectableGroup()) {
                AvailabilityWindow.entries.forEach { window ->
                    ChoiceRow(label = stringResource(window.labelRes), selected = window == draft, onClick = { viewModel.chooseWindow(window) })
                }
            }
            FilterButtons(canClear = canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
        }
    }
}

@get:StringRes
private val AvailabilityTab.labelRes: Int
    get() = when (this) {
        AvailabilityTab.EMPLOYEES -> R.string.employees
        AvailabilityTab.SITE_SUPERVISORS -> R.string.site_supervisors
        AvailabilityTab.SITES_WITHOUT_EMPLOYEE -> R.string.sites_without_guard
        AvailabilityTab.SITES_WITHOUT_SUPERVISOR -> R.string.sites_without_supervisor
    }

@get:StringRes
private val AvailabilityWindow.labelRes: Int
    get() = when (this) {
        AvailabilityWindow.ALL -> R.string.all
        AvailabilityWindow.FREE -> R.string.free_employee
        AvailabilityWindow.DAY1 -> R.string.day1
        AvailabilityWindow.DAY2 -> R.string.day2
        AvailabilityWindow.DAY3 -> R.string.day3
        AvailabilityWindow.DAY4 -> R.string.day4
        AvailabilityWindow.DAY5 -> R.string.day5
        AvailabilityWindow.DAY6 -> R.string.day6
        AvailabilityWindow.DAY7 -> R.string.day7
    }
