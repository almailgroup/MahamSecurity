package solutions.maham.feature.visitors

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
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Visitor
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.core.visitor.VisitorRights
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** What the visitor log leads to. */
internal class VisitorListLinks(
    val onOpenDetails: (visitorId: String) -> Unit,
    val onOpenForm: (siteId: String?, visitorId: String?, checkOutNow: Boolean) -> Unit,
    val onOpenScanner: () -> Unit,
)

/** "Visitor": the log, with the pass scanner and "add" for a guard and the export for the others. */
@Composable
internal fun VisitorListScreen(
    viewModel: VisitorListViewModel,
    links: VisitorListLinks,
    onBack: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberVisitorFormats(state.zone)
    val rights = state.rights

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is VisitorListEvent.OpenDetails -> links.onOpenDetails(event.visitorId)
                is VisitorListEvent.OpenForm -> links.onOpenForm(event.siteId, event.visitorId, event.checkOutNow)
                VisitorListEvent.OpenScanner -> links.onOpenScanner()
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.visitor_screen_title),
        onBack = onBack,
        actions = {
            if (rights.canView && rights.canScan) {
                TopBarAction(
                    icon = painterResource(R.drawable.ic_qr_scan),
                    label = stringResource(R.string.scan_visitor_qr),
                    onClick = viewModel::scan,
                )
            }
            if (rights.canExport && state.list.items.isNotEmpty()) {
                ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
            }
        },
        bottomBar = {
            if (rights.canView && rights.canAdd) {
                AddButtonBar(
                    text = stringResource(R.string.add_visitor_entry),
                    onClick = viewModel::add,
                    loading = state.preparingAdd,
                    size = ButtonSize.KEY,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canView) {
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
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { it.id },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_visitor_found),
                        message = stringResource(R.string.show_visitor_list_desc).takeUnless { rights.isGuard },
                        icon = painterResource(R.drawable.ic_visitor_log),
                    )
                },
            ) { visitor ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    VisitorCard(
                        visitor = visitor,
                        rights = rights,
                        formats = formats,
                        onOpen = { viewModel.open(visitor) },
                        onEdit = { viewModel.edit(visitor) },
                        onDelete = { viewModel.askToDelete(visitor) },
                        onCheckOut = { viewModel.checkOut(visitor) },
                        checkingOut = state.checkingOut == visitor.id,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { VisitorFilterSheetView(it, formats, viewModel) }
    state.deleting?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissDelete,
            destructive = true,
            confirmLoading = state.isDeleting,
        )
    }
}

/** A visitor of the log: name and state, how to reach them, when they came and left, and why. */
@Composable
private fun VisitorCard(
    visitor: Visitor,
    rights: VisitorRights,
    formats: VisitorFormats,
    onOpen: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onCheckOut: () -> Unit,
    checkingOut: Boolean,
    modifier: Modifier = Modifier,
) {
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                VisitorBadge(R.drawable.ic_profile)
                Text(
                    text = visitor.name.orEmpty(),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                VisitorStatusChip(visitor)
            }
            val mobile = visitor.mobile?.takeIf { it.isNotEmpty() }
            val email = visitor.email?.takeIf { it.isNotEmpty() }
            when {
                mobile != null -> VisitorInfoLine(R.drawable.ic_support, stringResource(R.string.mobile), mobile.leftToRight())
                email != null -> VisitorInfoLine(R.drawable.ic_email, stringResource(R.string.email_label), email)
            }
            VisitorInfoLine(R.drawable.ic_arrow_down_left, stringResource(R.string.checkin), formats.dateTime(visitor.checkIn))
            if (!visitor.isCheckedIn) {
                VisitorInfoLine(R.drawable.ic_arrow_up_right, stringResource(R.string.checkout), formats.dateTime(visitor.checkOut))
            }
            visitor.vehicleNo?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_car, stringResource(R.string.vehicle_no), it) }
            VisitorInfoLine(
                R.drawable.ic_note,
                stringResource(R.string.purpose),
                VisitorPurpose.of(visitor.purpose)?.let { stringResource(it.labelRes) }.orEmpty(),
            )
            visitor.reason?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_info, stringResource(R.string.reason), it) }
            if (rights.canEdit || rights.canDelete) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                // Delete apart from Edit and Check-out, at the start edge. Check-out saves at once.
                ButtonRow(arrangement = ButtonRowArrangement.APART) {
                    if (rights.canDelete) MahamTextButton(text = stringResource(R.string.delete), onClick = onDelete, destructive = true)
                    if (rights.canEdit) MahamTextButton(text = stringResource(R.string.edit), onClick = onEdit)
                    if (rights.canEdit && visitor.isCheckedIn) {
                        PrimaryButton(
                            text = stringResource(R.string.attendance_check_out),
                            onClick = onCheckOut,
                            loading = checkingOut,
                            leadingIcon = painterResource(R.drawable.ic_arrow_up_right),
                            size = ButtonSize.COMPACT,
                        )
                    }
                }
            }
        }
    }
}

private enum class VisitorFilterPage { FORM, SITES, EMPLOYEES }

private enum class VisitorDateField { FROM, TO }

@Composable
private fun VisitorFilterSheetView(sheet: VisitorFilterSheet, formats: VisitorFormats, viewModel: VisitorListViewModel) {
    var page by rememberSaveable { mutableStateOf(VisitorFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<VisitorDateField?>(null) }
    val draft = sheet.draft
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            VisitorFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.visitor_list))
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.select_site),
                        value = draft.site?.label,
                        onClick = { page = VisitorFilterPage.SITES },
                        onClear = { viewModel.chooseSite(null) },
                    )
                }
                if (sheet.showsEmployee) {
                    PickerField(
                        label = stringResource(R.string.select_employee),
                        value = draft.employee?.label,
                        onClick = { page = VisitorFilterPage.EMPLOYEES },
                        onClear = { viewModel.chooseEmployee(null) },
                    )
                }
                FilterDateRow(
                    from = draft.fromDate?.let(formats::filterDay),
                    to = draft.toDate?.let(formats::filterDay),
                    onPickFrom = { pickingDate = VisitorDateField.FROM },
                    onPickTo = { pickingDate = VisitorDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            VisitorFilterPage.SITES -> OptionPage(
                title = stringResource(R.string.select_site),
                options = sheet.sites,
                label = { it.label },
                isSelected = { it.id == draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = {
                    viewModel.chooseSite(it)
                    page = VisitorFilterPage.FORM
                },
                onBack = { page = VisitorFilterPage.FORM },
            )
            VisitorFilterPage.EMPLOYEES -> OptionPage(
                title = stringResource(R.string.select_employee),
                options = sheet.employees,
                label = { it.label },
                isSelected = { it.id == draft.employee?.id },
                emptyText = stringResource(R.string.no_employee_available),
                searchable = true,
                onPick = {
                    viewModel.chooseEmployee(it)
                    page = VisitorFilterPage.FORM
                },
                onBack = { page = VisitorFilterPage.FORM },
            )
        }
    }
    when (pickingDate) {
        VisitorDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        VisitorDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
        )
        null -> Unit
    }
}
