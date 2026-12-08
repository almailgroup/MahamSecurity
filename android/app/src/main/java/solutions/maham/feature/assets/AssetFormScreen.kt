package solutions.maham.feature.assets

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.asset.ASSET_PHOTO_RULES
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetFormPhoto
import solutions.maham.core.asset.AssetTextError
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.LoadingField
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.rememberRecordFilePicker

/** "Add Asset" and "Edit Asset". */
@Composable
internal fun AssetFormScreen(viewModel: AssetFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownPhoto by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                AssetFormEvent.Saved -> onSaved()
            }
        }
    }
    val editing = state.draft.isEdit
    MahamScreen(
        title = stringResource(if (editing) R.string.edit_asset else R.string.add_asset),
        onBack = onBack,
        bottomBar = {
            if (state.allowed && !state.missing) {
                FormSubmitBar(
                    text = stringResource(if (editing) R.string.update else R.string.submit),
                    enabled = state.draft.isValid,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.allowed -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.asset_not_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                AssetFields(
                    state = state,
                    viewModel = viewModel,
                    onOpenPhoto = { shownPhoto = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
        }
    }
    state.picker?.let { AssetFormPickerSheet(it, state, viewModel) }
    if (state.choosingFileSource) RecordFileSourceSheet(picker, ASSET_PHOTO_RULES, onDismiss = viewModel::closeFileSource)
    shownPhoto?.let { photo ->
        AttachmentViewer(
            item = photo,
            onDismiss = { shownPhoto = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun AssetFields(state: AssetFormUiState, viewModel: AssetFormViewModel, onOpenPhoto: (AttachmentItem) -> Unit, modifier: Modifier) {
    val draft = state.draft
    val shows = draft.submitted
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = viewModel.name,
            label = "${stringResource(R.string.asset_name)} *",
            placeholder = stringResource(R.string.asset_name),
            error = draft.nameError?.takeIf { shows }?.let { nameErrorText(it) },
        )
        MahamTextField(
            state = viewModel.serialNumber,
            label = "${stringResource(R.string.asset_serial_number)} *",
            placeholder = stringResource(R.string.asset_serial_number),
            error = draft.serialError?.takeIf { shows }?.let { serialErrorText(it) },
        )
        val categoryLabel = "${stringResource(R.string.asset_category)} *"
        if (state.categoriesLoading) {
            LoadingField(categoryLabel)
        } else {
            PickerField(
                label = categoryLabel,
                value = state.selectedCategory?.title?.trim()?.ifEmpty { null },
                onClick = { viewModel.openPicker(AssetFormPicker.CATEGORY) },
                onClear = null,
                error = stringResource(R.string.asset_please_select_category).takeIf { shows && draft.categoryMissing },
            )
        }
        PickerField(
            label = "${stringResource(R.string.asset_condition)} *",
            value = stringResource(draft.condition.labelRes),
            onClick = { viewModel.openPicker(AssetFormPicker.CONDITION) },
            onClear = null,
        )
        MahamTextField(
            state = viewModel.description,
            label = stringResource(R.string.asset_description),
            placeholder = stringResource(R.string.asset_description),
            error = stringResource(R.string.asset_description_max_length).takeIf { shows && draft.descriptionTooLong },
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
        )
        val photos = draft.photos.mapNotNull { photo ->
            when (photo) {
                is AssetFormPhoto.Stored -> viewModel.photoUrl(photo.photo.key)?.let { photo to AttachmentItem.of(it, photo.photo.name) }
                is AssetFormPhoto.Picked -> photo to AttachmentItem(location = photo.file.path, name = photo.file.name)
            }
        }
        FileField(
            label = stringResource(R.string.asset_photos),
            items = photos.map { it.second },
            onOpen = onOpenPhoto,
            onRemove = { item -> photos.firstOrNull { it.second == item }?.let { viewModel.removePhoto(it.first) } },
            onAdd = viewModel::addPhotos,
            canAdd = draft.canAddPhotos,
        )
    }
}

@Composable
private fun AssetFormPickerSheet(picker: AssetFormPicker, state: AssetFormUiState, viewModel: AssetFormViewModel) {
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            AssetFormPicker.CATEGORY -> OptionPage(
                title = stringResource(R.string.asset_select_category),
                options = state.categories,
                label = { it.title?.trim()?.ifEmpty { null } ?: "—" },
                isSelected = { it.id == state.draft.categoryId },
                emptyText = stringResource(R.string.no_asset_categories_found),
                searchable = true,
                onPick = viewModel::chooseCategory,
                onBack = viewModel::closePicker,
            )
            AssetFormPicker.CONDITION -> {
                val labels = AssetCondition.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.asset_condition),
                    options = AssetCondition.entries,
                    label = labels::getValue,
                    isSelected = { it == state.draft.condition },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseCondition,
                    onBack = viewModel::closePicker,
                )
            }
        }
    }
}

@Composable
private fun nameErrorText(error: AssetTextError): String = stringResource(
    when (error) {
        AssetTextError.REQUIRED -> R.string.asset_name_required
        AssetTextError.TOO_SHORT -> R.string.asset_name_min_length
        AssetTextError.TOO_LONG -> R.string.asset_name_max_length
        AssetTextError.FORMAT -> R.string.asset_name_format
    },
)

@Composable
private fun serialErrorText(error: AssetTextError): String = stringResource(
    when (error) {
        AssetTextError.REQUIRED -> R.string.asset_serial_required
        AssetTextError.TOO_SHORT -> R.string.asset_serial_min_length
        AssetTextError.TOO_LONG -> R.string.asset_serial_max_length
        AssetTextError.FORMAT -> R.string.asset_serial_format
    },
)
