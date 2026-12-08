package solutions.maham.feature.assets

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.asset.ASSET_ACTIVE
import solutions.maham.core.asset.ASSET_PHOTO_RULES
import solutions.maham.core.asset.AssetCondition
import solutions.maham.core.asset.AssetDraft
import solutions.maham.core.asset.AssetFormPhoto
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadAssetPhotos
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which pick list of the form is open. */
enum class AssetFormPicker { CATEGORY, CONDITION }

/**
 * @property allowed adding needs `asset_add`, editing `asset_update`; a guard and a site
 *   supervisor neither.
 * @property missing the asset to edit is no longer known, for example after the app was restored.
 * @property categories the active categories, with the asset's own first when it is no longer active.
 */
data class AssetFormUiState(
    val draft: AssetDraft,
    val allowed: Boolean = true,
    val missing: Boolean = false,
    val categories: List<AssetCategory> = emptyList(),
    val categoriesLoading: Boolean = false,
    val picker: AssetFormPicker? = null,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
) {
    val selectedCategory: AssetCategory?
        get() = categories.firstOrNull { it.id == draft.categoryId }
}

sealed interface AssetFormEvent {
    data object Saved : AssetFormEvent
}

/**
 * "Add Asset" and "Edit Asset": the name, the serial number, the category, the condition, a
 * description and up to five photos.
 */
@HiltViewModel(assistedFactory = AssetFormViewModel.Factory::class)
class AssetFormViewModel @AssistedInject constructor(
    @Assisted assetId: String?,
    private val repository: AssetRepository,
    private val uploads: UploadRepository,
    private val records: AssetRecords,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(assetId: String?): AssetFormViewModel
    }

    private val original: Asset? = assetId?.let(records::asset)
    private val missing = assetId != null && original == null
    private val allowed: Boolean = run {
        val rights = AssetRights.of(Access.of(sessionManager.state.value), sessionManager.state.value.user)
        if (assetId == null) rights.canAdd else rights.canUpdate
    }
    private val initial = original?.let(AssetDraft::edit) ?: AssetDraft.add()

    val name = TextFieldState(initial.name)
    val serialNumber = TextFieldState(initial.serialNumber)
    val description = TextFieldState(initial.description)

    private val local = MutableStateFlow(Local(draft = initial))

    private val texts = snapshotFlow { Triple(name.text.toString(), serialNumber.text.toString(), description.text.toString()) }

    private val eventChannel = Channel<AssetFormEvent>(Channel.BUFFERED)

    val events: Flow<AssetFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<AssetFormUiState> = combine(local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, Triple(initial.name, initial.serialNumber, initial.description)))

    init {
        if (allowed && !missing) loadCategories()
    }

    private fun describe(local: Local, texts: Triple<String, String, String>) = AssetFormUiState(
        draft = local.draft.copy(name = texts.first, serialNumber = texts.second, description = texts.third),
        allowed = allowed,
        missing = missing,
        categories = local.categories,
        categoriesLoading = local.categoriesLoading,
        picker = local.picker,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
    )

    private fun editDraft(change: (AssetDraft) -> AssetDraft) = local.update { it.copy(draft = change(it.draft)) }

    // The asset's own category stays offered when it is no longer active, as the Flutter form keeps it.
    private fun loadCategories() {
        local.update { it.copy(categoriesLoading = true) }
        viewModelScope.launch {
            try {
                val active = repository.activeCategories()
                val ownId = original?.categoryId
                val own = original?.categoryTitle
                    ?.takeIf { ownId != null && active.none { it.id == ownId } }
                    ?.let { AssetCategory(id = ownId, title = it, isActive = ASSET_ACTIVE) }
                local.update { it.copy(categories = listOfNotNull(own) + active) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(categoriesLoading = false) }
            }
        }
    }

    fun openPicker(picker: AssetFormPicker) {
        if (picker == AssetFormPicker.CATEGORY && local.value.categoriesLoading) return
        local.update { it.copy(picker = picker) }
    }

    fun closePicker() = local.update { it.copy(picker = null) }

    fun chooseCategory(category: AssetCategory) {
        editDraft { it.copy(categoryId = category.id) }
        closePicker()
    }

    fun chooseCondition(condition: AssetCondition) {
        editDraft { it.copy(condition = condition) }
        closePicker()
    }

    // Photos

    fun photoUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    fun addPhotos() {
        if (!local.value.draft.canAddPhotos) {
            messenger.show(uiText(R.string.file_count_limit, ASSET_PHOTO_RULES.maxCount), MessageKind.ERROR)
            return
        }
        local.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = local.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = ASSET_PHOTO_RULES.check(picked, local.value.draft.photos.size)
        reportPick(messenger, result, ASSET_PHOTO_RULES)
        if (result.accepted.isNotEmpty()) editDraft { it.copy(photos = it.photos + result.accepted.map { file -> AssetFormPhoto.Picked(file) }) }
    }

    fun removePhoto(photo: AssetFormPhoto) = editDraft { it.copy(photos = it.photos - photo) }

    // Save

    /** Turns on the message of every field that is missing or wrong, as a tap on the unfinished form does. */
    fun showAllErrors() = editDraft { it.copy(submitted = true) }

    /** Checks the fields, uploads the new photos and sends the asset. */
    fun save() {
        if (!allowed || missing || local.value.isSaving) return
        showAllErrors()
        val draft = state.value.draft
        if (!draft.isValid) return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val uploaded = uploads.uploadAssetPhotos(draft.pickedFiles)
                repository.save(draft.assetId, draft.body(uploaded))
                messenger.showSuccess(uiText(if (draft.isEdit) R.string.asset_updated_successfully else R.string.asset_created_successfully))
                records.markChanged()
                eventChannel.trySend(AssetFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val draft: AssetDraft,
        val categories: List<AssetCategory> = emptyList(),
        val categoriesLoading: Boolean = false,
        val picker: AssetFormPicker? = null,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
    )
}
