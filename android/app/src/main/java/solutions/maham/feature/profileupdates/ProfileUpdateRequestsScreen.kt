package solutions.maham.feature.profileupdates

import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.ProfileUpdateRequest
import solutions.maham.core.model.ProfileUpdateStatus
import solutions.maham.core.profileupdate.ProfileUpdateFilter
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.Avatar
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
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Profile Update Requests". */
@Composable
fun ProfileUpdateRequestsScreen(viewModel: ProfileUpdateRequestsViewModel, onBack: () -> Unit, onOpen: (requestId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.profile_update_requests),
        onBack = onBack,
        actions = { if (state.rights.canView) FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter) },
    ) { padding ->
        if (!state.rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            state.filter.ownStatus(state.rights.accountType)?.let { status ->
                AppliedFilterBar(
                    label = stringResource(status.labelRes),
                    onClear = viewModel::clearFilter,
                    modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                )
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { request -> request.id ?: request.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_requests_found_title),
                        message = stringResource(R.string.no_requests_found_description),
                        icon = painterResource(R.drawable.ic_profile),
                    )
                },
            ) { request ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    RequestCard(
                        request = request,
                        imageUrl = viewModel::imageUrl,
                        onOpen = { request.id?.let(onOpen) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.sheet?.let { FilterSheet(it, viewModel) }
}

/** A request in the list: the employee, the site and both steps. A tap opens it. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun RequestCard(request: ProfileUpdateRequest, imageUrl: (String?) -> String?, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val name = request.employee?.name?.takeIf { it.isNotEmpty() } ?: "—"
    MahamCard(modifier = modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        Column(
            modifier = Modifier.fillMaxWidth().clickable(onClick = onOpen).padding(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = null, imageUrl = imageUrl(request.employee?.profileImage), size = 48.dp)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = name,
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            painter = painterResource(R.drawable.ic_location),
                            contentDescription = stringResource(R.string.site),
                            modifier = Modifier.size(14.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Text(
                            text = request.site?.name?.takeIf { it.isNotEmpty() } ?: "—",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                Icon(painterResource(R.drawable.ic_eye), contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                StepStatus(R.string.site_status, ProfileUpdateStatus.ofSite(request.siteStatus))
                StepStatus(R.string.company_status, ProfileUpdateStatus.ofCompany(request.companyStatus))
            }
        }
    }
}

private enum class DateField { FROM, TO }

/** Narrows the list by the days, the two steps and, for the company, the site. Nothing changes before "Apply". */
@Composable
private fun FilterSheet(sheet: ProfileUpdateFilterSheet, viewModel: ProfileUpdateRequestsViewModel) {
    var pickingDate by rememberSaveable { mutableStateOf<DateField?>(null) }
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    val dayFormat = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (sheet.page) {
            ProfileUpdateFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.profile_update_requests))
                FilterDateRow(
                    from = draft.fromDate?.format(dayFormat),
                    to = draft.toDate?.format(dayFormat),
                    onPickFrom = { pickingDate = DateField.FROM },
                    onPickTo = { pickingDate = DateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                PickerField(
                    label = stringResource(R.string.company_status),
                    value = draft.companyStatus?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { viewModel.showFilterPage(ProfileUpdateFilterPage.COMPANY_STATUS) },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.site_status),
                    value = draft.siteStatus?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { viewModel.showFilterPage(ProfileUpdateFilterPage.SITE_STATUS) },
                    onClear = null,
                )
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.site),
                        value = draft.site?.let { it.name?.trim()?.ifEmpty { null } ?: it.label } ?: all,
                        onClick = { viewModel.showFilterPage(ProfileUpdateFilterPage.SITE) },
                        onClear = null,
                    )
                }
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            ProfileUpdateFilterPage.COMPANY_STATUS -> StatusPage(
                title = stringResource(R.string.select_company_status),
                options = ProfileUpdateFilter.COMPANY_STATUSES,
                selected = draft.companyStatus,
                onPick = viewModel::chooseCompanyStatus,
                onBack = { viewModel.showFilterPage(ProfileUpdateFilterPage.FORM) },
            )
            ProfileUpdateFilterPage.SITE_STATUS -> StatusPage(
                title = stringResource(R.string.select_site_status),
                options = ProfileUpdateFilter.SITE_STATUSES,
                selected = draft.siteStatus,
                onPick = viewModel::chooseSiteStatus,
                onBack = { viewModel.showFilterPage(ProfileUpdateFilterPage.FORM) },
            )
            ProfileUpdateFilterPage.SITE -> if (sheet.sitesLoading) {
                Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                OptionPage(
                    title = stringResource(R.string.select_site),
                    options = listOf(null) + sheet.sites,
                    label = { site -> site?.let { it.name?.trim()?.ifEmpty { null } ?: it.label } ?: all },
                    isSelected = { it?.id == draft.site?.id },
                    emptyText = stringResource(R.string.no_site_available),
                    searchable = true,
                    onPick = viewModel::chooseSite,
                    onBack = { viewModel.showFilterPage(ProfileUpdateFilterPage.FORM) },
                )
            }
        }
    }
    when (pickingDate) {
        DateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        DateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.today,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}

@Composable
private fun StatusPage(
    title: String,
    options: List<ProfileUpdateStatus>,
    selected: ProfileUpdateStatus?,
    onPick: (ProfileUpdateStatus?) -> Unit,
    onBack: () -> Unit,
) {
    val all = stringResource(R.string.all)
    val labels = options.associateWith { stringResource(it.labelRes) }
    OptionPage(
        title = title,
        options = listOf(null) + options,
        label = { it?.let(labels::getValue) ?: all },
        isSelected = { it == selected },
        emptyText = stringResource(R.string.no_data_found),
        searchable = false,
        onPick = onPick,
        onBack = onBack,
    )
}
