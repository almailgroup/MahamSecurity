package solutions.maham.feature.deliveries

import androidx.compose.foundation.background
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
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryTypeNameError
import solutions.maham.core.delivery.DeliveryTypeNames
import solutions.maham.core.delivery.DeliveryTypeStatusFilter
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.settings.AppLanguage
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
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Types": the company's delivery types. */
@Composable
internal fun DeliveryTypesScreen(viewModel: DeliveryTypesViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.delivery_types),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) {
                AddButtonBar(text = stringResource(R.string.delivery_add_type), onClick = viewModel::add)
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
                FilterButton(isApplied = state.status != DeliveryTypeStatusFilter.ALL, onClick = viewModel::openStatusFilter)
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
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.status != DeliveryTypeStatusFilter.ALL || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.delivery_no_types_found),
                        message = stringResource(R.string.delivery_no_types_found_desc),
                        icon = painterResource(R.drawable.ic_upload_document),
                    )
                },
            ) { type ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    TypeCard(
                        type = type,
                        canUpdate = state.canUpdate,
                        onToggle = { viewModel.askToToggle(type) },
                        onEdit = { viewModel.edit(type) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.statusDraft?.let { StatusFilterSheet(it, canClear = state.status != DeliveryTypeStatusFilter.ALL, viewModel = viewModel) }
    state.form?.let { TypeFormSheet(it, state.nameError, viewModel) }
    state.toggling?.let { type ->
        val active = type.isActiveType
        ConfirmationDialog(
            title = stringResource(if (active) R.string.delivery_type_inactive_title else R.string.delivery_type_active_title),
            message = stringResource(if (active) R.string.delivery_type_inactive_desc else R.string.delivery_type_active_desc),
            confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
            onConfirm = viewModel::confirmToggle,
            onDismiss = viewModel::dismissToggle,
            destructive = active,
            confirmLoading = state.isToggling,
        )
    }
}

@Composable
private fun TypeCard(type: DeliveryType, canUpdate: Boolean, onToggle: () -> Unit, onEdit: () -> Unit, modifier: Modifier = Modifier) {
    val active = type.isActiveType
    val status = MahamTheme.status
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            CardIcon(R.drawable.ic_upload_document)
            Text(
                text = type.titleFor(currentLanguageCode).ifEmpty { "—" },
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleMedium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                Box(modifier = Modifier.size(8.dp).background(if (active) status.success else status.danger, CircleShape))
                Text(stringResource(if (active) R.string.active else R.string.inactive), style = MaterialTheme.typography.bodyMedium)
            }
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
private fun StatusFilterSheet(draft: DeliveryTypeStatusFilter, canClear: Boolean, viewModel: DeliveryTypesViewModel) {
    MahamBottomSheet(onDismiss = viewModel::dismissStatusFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(R.string.delivery_types))
        }
        Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
            DeliveryTypeStatusFilter.entries.forEach { option ->
                val label = when (option) {
                    DeliveryTypeStatusFilter.ALL -> R.string.all
                    DeliveryTypeStatusFilter.ACTIVE -> R.string.active
                    DeliveryTypeStatusFilter.INACTIVE -> R.string.inactive
                }
                ChoiceRow(label = stringResource(label), selected = option == draft, onClick = { viewModel.chooseStatus(option) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(canClear = canClear, onClear = viewModel::clearStatusFilter, onApply = viewModel::applyStatusFilter)
        }
    }
}

/** "Add type" and "Edit type": the name in each of the four languages, all of them required. */
@Composable
private fun TypeFormSheet(form: DeliveryTypeForm, error: DeliveryTypeNameError?, viewModel: DeliveryTypesViewModel) {
    val selected = form.language
    MahamBottomSheet(onDismiss = viewModel::closeForm) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(
                text = stringResource(if (form.isEditing) R.string.delivery_edit_type else R.string.delivery_add_type),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleLarge,
            )
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text("${stringResource(R.string.delivery_type_name)} *", style = MaterialTheme.typography.titleSmall)
                Text(stringResource(R.string.all_languages_required_hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            PrimaryTabRow(selectedTabIndex = selected.ordinal, containerColor = MaterialTheme.colorScheme.surfaceContainerLow) {
                AppLanguage.entries.forEach { language ->
                    val invalid = form.submitted && DeliveryTypeNames.check(viewModel.names.getValue(language).text.toString()) != null
                    Tab(
                        selected = language == selected,
                        onClick = { viewModel.selectLanguage(language) },
                        text = { TabLabel("${language.code.uppercase()} *", color = if (invalid) MaterialTheme.colorScheme.error else Color.Unspecified) },
                    )
                }
            }
            key(selected) {
                val direction = if (selected.isRightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    MahamTextField(
                        state = viewModel.names.getValue(selected),
                        label = stringResource(R.string.delivery_type_name),
                        placeholder = stringResource(R.string.delivery_enter_type_name, selected.nativeName),
                        error = error?.let { nameError(it, selected) },
                        maxLength = DeliveryTypeNames.MAX_LENGTH,
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Done),
                        onKeyboardAction = { viewModel.saveForm() },
                    )
                }
            }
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
private fun nameError(error: DeliveryTypeNameError, language: AppLanguage): String = when (error) {
    DeliveryTypeNameError.REQUIRED -> stringResource(R.string.delivery_type_name_required, language.nativeName)
    DeliveryTypeNameError.TOO_SHORT -> stringResource(R.string.delivery_type_name_min)
    DeliveryTypeNameError.TOO_LONG -> stringResource(R.string.delivery_type_name_max)
    DeliveryTypeNameError.FORMAT -> stringResource(R.string.delivery_type_name_format)
}
