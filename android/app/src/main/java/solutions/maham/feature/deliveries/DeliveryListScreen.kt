package solutions.maham.feature.deliveries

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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryProofMode
import solutions.maham.core.delivery.DeliveryStatus
import solutions.maham.core.model.Delivery
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Delivery": the list, with "Report delivery" for a guard and "Expect delivery" for the site. */
@Composable
internal fun DeliveryListScreen(
    viewModel: DeliveryListViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenDetails: (deliveryId: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberDeliveryFormats(state.zone)
    val rights = state.rights
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is DeliveryListEvent.OpenDetails -> onOpenDetails(event.deliveryId)
            }
        }
    }

    MahamScreen(title = stringResource(R.string.delivery_title), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                verticalArrangement = Arrangement.spacedBy(Spacing.small),
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons), verticalAlignment = Alignment.CenterVertically) {
                    SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                    FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                }
                rights.createMode?.let { mode ->
                    KeyActionButton(
                        text = stringResource(if (mode == DeliveryProofMode.EXPECT) R.string.delivery_expect else R.string.delivery_report),
                        icon = painterResource(R.drawable.ic_add),
                        onClick = viewModel::create,
                    )
                }
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { it.id },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.medium,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.delivery_empty_title),
                        message = stringResource(R.string.delivery_empty_desc),
                        icon = painterResource(R.drawable.ic_upload_document),
                    )
                },
            ) { delivery ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    DeliveryCard(
                        delivery = delivery,
                        formats = formats,
                        showsSite = rights.showsSiteOnCard,
                        onOpen = if (rights.canOpenDetails) ({ viewModel.open(delivery) }) else null,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { DeliveryFilterSheetView(it, formats, viewModel) }
    state.proof?.let { sheet ->
        DeliveryProofSheetView(
            sheet = sheet,
            form = viewModel.proofForm,
            formats = formats,
            messenger = messenger,
            onOpenFile = { shownFile = it },
            onSave = viewModel::saveProof,
        )
    }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

/** A delivery of the list: its type and state, where it came from, its comment and its people. */
@Composable
private fun DeliveryCard(delivery: Delivery, formats: DeliveryFormats, showsSite: Boolean, onOpen: (() -> Unit)?, modifier: Modifier = Modifier) {
    val typeTitle = delivery.deliveryType?.titleFor(currentLanguageCode).orEmpty()
    val secondary = MaterialTheme.colorScheme.onSurfaceVariant
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = typeTitle.ifEmpty { stringResource(R.string.delivery_title) },
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleSmall,
                )
                StatusChip(label = stringResource(deliveryStatusLabel(delivery.status)), tone = deliveryStatusTone(delivery.status))
            }
            Text(stringResource(deliveryOriginLabel(delivery.origin)), style = MaterialTheme.typography.bodySmall, color = secondary)
            if (delivery.comment.isNotBlank()) {
                Text(delivery.comment, style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            formats.whenAt(delivery.expectedAt ?: delivery.createdAt).takeIf { it.isNotEmpty() }?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = secondary)
            }
            delivery.site?.name?.takeIf { showsSite && it.isNotEmpty() }?.let {
                Text("${stringResource(R.string.delivery_site)}: $it", style = MaterialTheme.typography.bodySmall, color = secondary)
            }
            delivery.guard?.name?.takeIf { it.isNotEmpty() }?.let {
                Text("${stringResource(R.string.delivery_guard)}: $it", style = MaterialTheme.typography.bodySmall, color = secondary)
            }
        }
    }
}

private enum class DeliveryFilterPage { FORM, SITES, TYPES, STATUSES }

private enum class DeliveryDateField { FROM, TO }

@Composable
private fun DeliveryFilterSheetView(sheet: DeliveryFilterSheet, formats: DeliveryFormats, viewModel: DeliveryListViewModel) {
    var page by rememberSaveable { mutableStateOf(DeliveryFilterPage.FORM) }
    var pickingDate by rememberSaveable { mutableStateOf<DeliveryDateField?>(null) }
    val draft = sheet.draft
    val language = currentLanguageCode
    val allStatuses = stringResource(R.string.delivery_all_statuses)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            DeliveryFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.delivery_title))
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.delivery_site),
                        value = draft.site?.name ?: stringResource(R.string.delivery_all_sites),
                        onClick = { page = DeliveryFilterPage.SITES },
                        onClear = if (draft.site != null) ({ viewModel.chooseSite(null) }) else null,
                    )
                }
                PickerField(
                    label = stringResource(R.string.delivery_kind),
                    value = draft.type?.titleFor(language) ?: stringResource(R.string.delivery_all_types),
                    onClick = { page = DeliveryFilterPage.TYPES },
                    onClear = if (draft.type != null) ({ viewModel.chooseType(null) }) else null,
                )
                PickerField(
                    label = stringResource(R.string.delivery_status),
                    value = draft.status?.let { stringResource(deliveryStatusLabel(it.value)) } ?: allStatuses,
                    onClick = { page = DeliveryFilterPage.STATUSES },
                    onClear = null,
                )
                FilterDateRow(
                    from = draft.fromDate?.let(formats::day),
                    to = draft.toDate?.let(formats::day),
                    onPickFrom = { pickingDate = DeliveryDateField.FROM },
                    onPickTo = { pickingDate = DeliveryDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            DeliveryFilterPage.SITES -> OptionPage(
                title = stringResource(R.string.delivery_site),
                options = sheet.sites,
                label = { it.name.orEmpty() },
                isSelected = { it.id == draft.site?.id },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = {
                    viewModel.chooseSite(it)
                    page = DeliveryFilterPage.FORM
                },
                onBack = { page = DeliveryFilterPage.FORM },
            )
            DeliveryFilterPage.TYPES -> OptionPage(
                title = stringResource(R.string.delivery_kind),
                options = sheet.types,
                label = { it.titleFor(language) },
                isSelected = { it.id == draft.type?.id },
                emptyText = stringResource(R.string.delivery_no_types),
                searchable = true,
                onPick = {
                    viewModel.chooseType(it)
                    page = DeliveryFilterPage.FORM
                },
                onBack = { page = DeliveryFilterPage.FORM },
            )
            DeliveryFilterPage.STATUSES -> {
                val labels = DeliveryStatus.entries.associateWith { stringResource(deliveryStatusLabel(it.value)) }
                OptionPage(
                    title = stringResource(R.string.delivery_status),
                    options = listOf(null) + DeliveryStatus.entries,
                    label = { it?.let(labels::getValue) ?: allStatuses },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = DeliveryFilterPage.FORM
                    },
                    onBack = { page = DeliveryFilterPage.FORM },
                )
            }
        }
    }
    when (pickingDate) {
        DeliveryDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = minOf(LocalDate.now(), draft.toDate ?: sheet.latestDay),
        )
        DeliveryDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = maxOf(LocalDate.now(), draft.fromDate ?: sheet.earliestDay),
        )
        null -> Unit
    }
}
