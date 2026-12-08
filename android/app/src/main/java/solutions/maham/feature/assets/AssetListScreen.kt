package solutions.maham.feature.assets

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
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetStatus
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Assets". */
@Composable
internal fun AssetListScreen(
    viewModel: AssetListViewModel,
    onBack: () -> Unit,
    onOpenDetails: (assetId: String) -> Unit,
    onOpenForm: (assetId: String?) -> Unit,
    onOpenAssign: (assetId: String?, reassign: Boolean) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val step by viewModel.steps.dialog.collectAsStateWithLifecycle()
    val formats = rememberAssetFormats(state.zone)
    val rights = state.rights
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssetListEvent.OpenDetails -> onOpenDetails(event.assetId)
                is AssetListEvent.OpenForm -> onOpenForm(event.assetId)
                is AssetListEvent.OpenAssign -> onOpenAssign(event.assetId, event.reassign)
            }
        }
    }
    MahamScreen(title = stringResource(R.string.assets), onBack = onBack) { padding ->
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
                    if (rights.canFilter) FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
                }
                when {
                    rights.isSiteActor && rights.canAssign -> PrimaryButton(
                        text = stringResource(R.string.asset_assign_to_employee),
                        onClick = viewModel::assign,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    rights.canAssign || rights.canAdd -> ButtonRow(
                        modifier = Modifier.fillMaxWidth(),
                        arrangement = ButtonRowArrangement.FILL,
                        size = ButtonSize.REGULAR,
                    ) {
                        if (rights.canAssign) {
                            if (rights.canAdd) {
                                SecondaryButton(text = stringResource(R.string.assign_asset), onClick = viewModel::assign)
                            } else {
                                PrimaryButton(text = stringResource(R.string.assign_asset), onClick = viewModel::assign)
                            }
                        }
                        if (rights.canAdd) PrimaryButton(text = stringResource(R.string.add_asset), onClick = viewModel::add)
                    }
                }
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { asset -> asset.id ?: asset.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_assets_found),
                        message = stringResource(if (rights.isGuard) R.string.no_assigned_assets_found_desc else R.string.no_assets_found_desc),
                        icon = painterResource(R.drawable.ic_assignment),
                    )
                },
            ) { asset ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    AssetCard(
                        asset = asset,
                        rights = rights,
                        actions = rights.listActions(asset),
                        onAction = { viewModel.act(asset, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { AssetFilterSheetView(it, viewModel) }
    step?.let { AssetStepView(it, viewModel.steps, rights, formats) }
}

@Composable
private fun AssetFilterSheetView(sheet: AssetFilterSheet, viewModel: AssetListViewModel) {
    val draft = sheet.draft
    val noData = stringResource(R.string.no_data_found)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        if (sheet.loading) {
            Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            return@MahamBottomSheet
        }
        when (sheet.page) {
            AssetFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.assets)} ${stringResource(R.string.filter)}")
                PickerField(
                    label = stringResource(R.string.asset_all_statuses),
                    value = draft.status?.let { stringResource(it.labelRes) } ?: stringResource(R.string.asset_all_statuses),
                    onClick = { viewModel.showFilterPage(AssetFilterPage.STATUS) },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.asset_all_categories),
                    value = draft.category?.title?.trim()?.ifEmpty { null } ?: stringResource(R.string.asset_all_categories),
                    onClick = { viewModel.showFilterPage(AssetFilterPage.CATEGORY) },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.asset_all_conditions),
                    value = draft.condition?.let { stringResource(it.labelRes) } ?: stringResource(R.string.asset_all_conditions),
                    onClick = { viewModel.showFilterPage(AssetFilterPage.CONDITION) },
                    onClear = null,
                )
                if (sheet.showsSite) {
                    PickerField(
                        label = stringResource(R.string.site),
                        value = draft.site?.name?.trim()?.ifEmpty { null } ?: stringResource(R.string.all),
                        onClick = { viewModel.showFilterPage(AssetFilterPage.SITE) },
                        onClear = null,
                    )
                }
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            AssetFilterPage.STATUS -> {
                val all = stringResource(R.string.asset_all_statuses)
                val labels = AssetStatus.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = all,
                    options = listOf(null) + AssetStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = noData,
                    searchable = false,
                    onPick = viewModel::chooseStatus,
                    onBack = { viewModel.showFilterPage(AssetFilterPage.FORM) },
                )
            }
            AssetFilterPage.CATEGORY -> {
                val all = stringResource(R.string.asset_all_categories)
                OptionPage(
                    title = all,
                    options = listOf(null) + sheet.categories,
                    label = { it?.title?.trim()?.ifEmpty { null } ?: if (it == null) all else "—" },
                    isSelected = { it?.id == draft.category?.id },
                    emptyText = noData,
                    searchable = true,
                    onPick = viewModel::chooseCategory,
                    onBack = { viewModel.showFilterPage(AssetFilterPage.FORM) },
                )
            }
            AssetFilterPage.CONDITION -> {
                val all = stringResource(R.string.asset_all_conditions)
                val labels = AssetCondition.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = all,
                    options = listOf(null) + AssetCondition.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.condition },
                    emptyText = noData,
                    searchable = false,
                    onPick = viewModel::chooseCondition,
                    onBack = { viewModel.showFilterPage(AssetFilterPage.FORM) },
                )
            }
            AssetFilterPage.SITE -> {
                val all = stringResource(R.string.all)
                OptionPage(
                    title = stringResource(R.string.site),
                    options = listOf(null) + sheet.sites,
                    label = { it?.name?.trim()?.ifEmpty { null } ?: if (it == null) all else "-" },
                    isSelected = { it?.id == draft.site?.id },
                    emptyText = noData,
                    searchable = true,
                    onPick = viewModel::chooseSite,
                    onBack = { viewModel.showFilterPage(AssetFilterPage.FORM) },
                )
            }
        }
    }
}
