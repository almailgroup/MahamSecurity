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
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.asset.AssetTextError
import solutions.maham.core.asset.isActiveCategory
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.AssetCategory
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Asset Categories". */
@Composable
internal fun AssetCategoriesScreen(viewModel: AssetCategoriesViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.asset_categories),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) {
                AddButtonBar(text = stringResource(R.string.add_asset_category), onClick = viewModel::add)
            }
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
                FilterButton(isApplied = state.status != ActiveStatusFilter.ALL, onClick = viewModel::openStatusFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { category -> category.id ?: category.hashCode() },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.status != ActiveStatusFilter.ALL || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_asset_categories_found),
                        message = stringResource(R.string.no_asset_categories_found_desc),
                        icon = painterResource(R.drawable.ic_assignment),
                    )
                },
            ) { category ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    CategoryCard(
                        category = category,
                        canUpdate = state.canUpdate,
                        onToggle = { viewModel.askToToggle(category) },
                        onEdit = { viewModel.edit(category) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { StatusFilterSheet(it, canClear = state.status != ActiveStatusFilter.ALL, viewModel = viewModel) }
    state.form?.let { CategoryFormSheet(it, state.titleError, viewModel) }
    state.toggling?.let { category ->
        val active = category.isActiveCategory
        ConfirmationDialog(
            title = stringResource(if (active) R.string.asset_category_inactive_title else R.string.asset_category_active_title),
            message = stringResource(if (active) R.string.asset_category_inactive_desc else R.string.asset_category_active_desc),
            confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
            onConfirm = viewModel::confirmToggle,
            onDismiss = viewModel::dismissToggle,
            destructive = active,
            confirmLoading = state.isToggling,
        )
    }
}

@Composable
private fun CategoryCard(category: AssetCategory, canUpdate: Boolean, onToggle: () -> Unit, onEdit: () -> Unit, modifier: Modifier = Modifier) {
    val active = category.isActiveCategory
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_assignment)
            Text(
                text = category.title?.trim()?.ifEmpty { null } ?: "—",
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleMedium,
            )
            ActiveChip(active = active, onClick = null)
        }
        if (canUpdate) {
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
            ButtonRow(arrangement = ButtonRowArrangement.APART) {
                MahamTextButton(text = stringResource(if (active) R.string.inactive else R.string.active), onClick = onToggle, destructive = active)
                MahamTextButton(text = stringResource(R.string.edit), onClick = onEdit)
            }
        }
    }
}

@Composable
private fun StatusFilterSheet(draft: ActiveStatusFilter, canClear: Boolean, viewModel: AssetCategoriesViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissStatusFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(R.string.asset_categories))
        }
        Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
            ActiveStatusFilter.entries.forEach { option ->
                val label = when (option) {
                    ActiveStatusFilter.ALL -> R.string.all
                    ActiveStatusFilter.ACTIVE -> R.string.active
                    ActiveStatusFilter.INACTIVE -> R.string.inactive
                }
                ChoiceRow(label = stringResource(label), selected = option == draft, onClick = { viewModel.chooseStatus(option) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(canClear = canClear, onClear = viewModel::clearStatusFilter, onApply = viewModel::applyStatusFilter)
        }
    }
}

/** "Add Asset Category" and "Edit Asset Category": the title. */
@Composable
private fun CategoryFormSheet(form: AssetCategoryForm, error: AssetTextError?, viewModel: AssetCategoriesViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closeForm) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(
                text = stringResource(if (form.isEditing) R.string.edit_asset_category else R.string.add_asset_category),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleLarge,
            )
            MahamTextField(
                state = viewModel.title,
                label = "${stringResource(R.string.asset_category)} *",
                placeholder = stringResource(R.string.enter_asset_category_name),
                error = error?.let { categoryErrorText(it) },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Done),
                onKeyboardAction = { viewModel.saveForm() },
            )
            PrimaryButton(
                text = stringResource(if (form.isEditing) R.string.update else R.string.submit),
                onClick = viewModel::saveForm,
                loading = form.isSaving,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun categoryErrorText(error: AssetTextError): String = stringResource(
    when (error) {
        AssetTextError.REQUIRED -> R.string.asset_category_name_required
        AssetTextError.TOO_SHORT -> R.string.asset_category_name_min_length
        AssetTextError.TOO_LONG -> R.string.asset_category_name_max_length
        AssetTextError.FORMAT -> R.string.asset_category_name_format
    },
)
