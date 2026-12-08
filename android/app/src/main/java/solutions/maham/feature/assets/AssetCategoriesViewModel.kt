package solutions.maham.feature.assets

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.asset.ASSET_ACTIVE
import solutions.maham.core.asset.ASSET_INACTIVE
import solutions.maham.core.asset.AssetTextError
import solutions.maham.core.asset.AssetTextRules
import solutions.maham.core.asset.isActiveCategory
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.Permission
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * The form of a category while it is open.
 *
 * @property categoryId empty for a new category.
 * @property submitted "Submit" was pressed once; the title's problem shows from then on.
 */
data class AssetCategoryForm(val categoryId: String = "", val submitted: Boolean = false, val isSaving: Boolean = false) {
    val isEditing: Boolean
        get() = categoryId.isNotEmpty()
}

/**
 * @property canView a company role needs `asset_category_list`; [canAdd] `asset_category_add`;
 *   [canUpdate] (rename, switch on or off) `asset_category_update`.
 * @property statusDraft the status filter sheet while it is open.
 * @property toggling the category whose switch waits for confirmation.
 */
data class AssetCategoriesUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canUpdate: Boolean = false,
    val list: PagedList<AssetCategory> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val form: AssetCategoryForm? = null,
    val titleError: AssetTextError? = null,
    val toggling: AssetCategory? = null,
    val isToggling: Boolean = false,
)

/**
 * "Asset Categories": the company's categories, searched and narrowed to active or inactive
 * ones; created, renamed and switched on or off.
 */
@HiltViewModel
class AssetCategoriesViewModel @Inject constructor(
    private val repository: AssetRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    /** The title of the category in the open form. */
    val title = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(AssetCategoriesViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val pager = Pager { page, pageSize ->
        repository.categories(page, pageSize, search.text.toString().trim().takeIf { it.isNotEmpty() }, local.value.status.isActive)
    }

    val state: StateFlow<AssetCategoriesUiState> = combine(pager.state, sessionManager.state, local, snapshotFlow { title.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, ""))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(Permission.ASSET_CATEGORY_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
    }

    private fun describe(list: PagedList<AssetCategory>, session: SessionState, local: Local, titleText: String): AssetCategoriesUiState {
        val access = Access.of(session)
        return AssetCategoriesUiState(
            canView = access.allows(Permission.ASSET_CATEGORY_LIST),
            canAdd = access.allows(Permission.ASSET_CATEGORY_ADD),
            canUpdate = access.allows(Permission.ASSET_CATEGORY_UPDATE),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            form = local.form,
            titleError = local.form?.takeIf { it.submitted }?.let { AssetTextRules.categoryError(titleText) },
            toggling = local.toggling,
            isToggling = local.isToggling,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    // Status filter

    fun openStatusFilter() = local.update { it.copy(statusDraft = it.status) }

    fun chooseStatus(status: ActiveStatusFilter) = local.update { it.copy(statusDraft = status) }

    fun dismissStatusFilter() = local.update { it.copy(statusDraft = null) }

    fun applyStatusFilter() {
        val draft = local.value.statusDraft ?: return
        local.update { it.copy(status = draft, statusDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearStatusFilter() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Add and edit

    fun add() {
        if (!state.value.canAdd) return
        open(AssetCategoryForm(), "")
    }

    fun edit(category: AssetCategory) {
        if (!state.value.canUpdate) return
        open(AssetCategoryForm(categoryId = category.id.orEmpty()), category.title.orEmpty())
    }

    private fun open(form: AssetCategoryForm, text: String) {
        title.setTextAndPlaceCursorAtEnd(text)
        local.update { it.copy(form = form) }
    }

    fun closeForm() = local.update { if (it.form?.isSaving == true) it else it.copy(form = null) }

    fun saveForm() {
        val form = local.value.form ?: return
        if (form.isSaving) return
        val text = title.text.toString()
        if (AssetTextRules.categoryError(text) != null) {
            local.update { it.copy(form = form.copy(submitted = true)) }
            return
        }
        local.update { it.copy(form = form.copy(submitted = true, isSaving = true)) }
        viewModelScope.launch {
            try {
                repository.saveCategory(form.categoryId.takeIf { it.isNotEmpty() }, text.trim())
                messenger.showSuccess(uiText(if (form.isEditing) R.string.asset_category_updated_successfully else R.string.asset_category_created_successfully))
                local.update { it.copy(form = null) }
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { now -> now.copy(form = now.form?.copy(isSaving = false)) }
            }
        }
    }

    // On and off

    fun askToToggle(category: AssetCategory) {
        if (state.value.canUpdate) local.update { it.copy(toggling = category) }
    }

    fun dismissToggle() {
        if (!local.value.isToggling) local.update { it.copy(toggling = null) }
    }

    fun confirmToggle() {
        val category = local.value.toggling ?: return
        val id = category.id ?: return
        if (local.value.isToggling) return
        local.update { it.copy(isToggling = true) }
        viewModelScope.launch {
            try {
                repository.toggleCategory(id)
                val flipped = if (category.isActiveCategory) ASSET_INACTIVE else ASSET_ACTIVE
                pager.edit { categories -> categories.map { if (it.id == id) it.copy(isActive = flipped) else it } }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isToggling = false, toggling = null) }
            }
        }
    }

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val form: AssetCategoryForm? = null,
        val toggling: AssetCategory? = null,
        val isToggling: Boolean = false,
    )
}
