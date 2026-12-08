package solutions.maham.feature.deliveries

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
import solutions.maham.core.delivery.DeliveryTypeNameError
import solutions.maham.core.delivery.DeliveryTypeNames
import solutions.maham.core.delivery.DeliveryTypeStatusFilter
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.model.Permission
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * The form of a type while it is open.
 *
 * @property typeId empty for a new type.
 * @property submitted "Submit" was pressed once; the selected name's error shows from then on.
 */
data class DeliveryTypeForm(
    val typeId: String = "",
    val language: AppLanguage = AppLanguage.ENGLISH,
    val submitted: Boolean = false,
    val isSaving: Boolean = false,
) {
    val isEditing: Boolean
        get() = typeId.isNotEmpty()
}

/**
 * @property canView a company role needs `delivery_type_list`; [canAdd] `delivery_type_add`;
 *   [canUpdate] (rename, switch on or off) `delivery_type_update`.
 * @property statusDraft the status filter sheet while it is open.
 * @property toggling the type whose switch waits for confirmation.
 */
data class DeliveryTypesUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canUpdate: Boolean = false,
    val list: PagedList<DeliveryType> = PagedList(),
    val status: DeliveryTypeStatusFilter = DeliveryTypeStatusFilter.ALL,
    val statusDraft: DeliveryTypeStatusFilter? = null,
    val form: DeliveryTypeForm? = null,
    val nameError: DeliveryTypeNameError? = null,
    val toggling: DeliveryType? = null,
    val isToggling: Boolean = false,
)

/**
 * "Types": the company's delivery types, searched by any of their four names and narrowed to
 * active or inactive ones; created, renamed and switched on or off.
 */
@HiltViewModel
class DeliveryTypesViewModel @Inject constructor(
    private val repository: DeliveryRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    /** The name of the type in each language, one field each. */
    val names: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState() }

    private val remembered = sessionManager.filterMemory.forList(DeliveryTypesViewModel::class, DeliveryTypeStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val pager = Pager { page, pageSize -> repository.types(page, pageSize, searchTerm(), local.value.status.isActive) }

    private val nameTexts = snapshotFlow { names.mapValues { it.value.text.toString() } }

    val state: StateFlow<DeliveryTypesUiState> = combine(pager.state, sessionManager.state, local, nameTexts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, currentNames()))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(Permission.DELIVERY_TYPE_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
    }

    private fun searchTerm() = search.text.toString().trim().takeIf { it.isNotEmpty() }

    private fun currentNames() = names.mapValues { it.value.text.toString() }

    private fun describe(list: PagedList<DeliveryType>, session: SessionState, local: Local, texts: Map<AppLanguage, String>): DeliveryTypesUiState {
        val access = Access.of(session)
        val form = local.form
        return DeliveryTypesUiState(
            canView = access.allows(Permission.DELIVERY_TYPE_LIST),
            canAdd = access.allows(Permission.DELIVERY_TYPE_ADD),
            canUpdate = access.allows(Permission.DELIVERY_TYPE_UPDATE),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            form = form,
            nameError = form?.takeIf { it.submitted }?.let { DeliveryTypeNames.check(texts[it.language].orEmpty()) },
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

    fun chooseStatus(status: DeliveryTypeStatusFilter) = local.update { it.copy(statusDraft = status) }

    fun dismissStatusFilter() = local.update { it.copy(statusDraft = null) }

    fun applyStatusFilter() {
        val draft = local.value.statusDraft ?: return
        local.update { it.copy(status = draft, statusDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearStatusFilter() {
        local.update { it.copy(status = DeliveryTypeStatusFilter.ALL, statusDraft = null) }
        remembered.keep(DeliveryTypeStatusFilter.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = DeliveryTypeStatusFilter.ALL, statusDraft = null) }
        remembered.keep(DeliveryTypeStatusFilter.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Add and edit

    fun add() {
        if (!state.value.canAdd) return
        open(DeliveryTypeForm(), null)
    }

    fun edit(type: DeliveryType) {
        if (!state.value.canUpdate) return
        open(DeliveryTypeForm(typeId = type.id), type)
    }

    private fun open(form: DeliveryTypeForm, type: DeliveryType?) {
        names.forEach { (language, field) -> field.setTextAndPlaceCursorAtEnd(type?.title?.exact(language.code)?.trim().orEmpty()) }
        local.update { it.copy(form = form) }
    }

    fun selectLanguage(language: AppLanguage) = local.update { now -> now.copy(form = now.form?.copy(language = language)) }

    fun closeForm() = local.update { if (it.form?.isSaving == true) it else it.copy(form = null) }

    /** Checks every language in tab order; the first refused one is shown with its error. */
    fun saveForm() {
        val form = local.value.form ?: return
        if (form.isSaving) return
        val texts = currentNames()
        val invalid = DeliveryTypeNames.firstInvalid(texts)
        if (invalid != null) {
            local.update { it.copy(form = form.copy(submitted = true, language = invalid)) }
            return
        }
        local.update { it.copy(form = form.copy(submitted = true, isSaving = true)) }
        viewModelScope.launch {
            try {
                repository.saveType(form.typeId.takeIf { it.isNotEmpty() }, DeliveryTypeNames.title(texts))
                messenger.showSuccess(uiText(R.string.delivery_type_saved))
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

    fun askToToggle(type: DeliveryType) {
        if (state.value.canUpdate) local.update { it.copy(toggling = type) }
    }

    fun dismissToggle() {
        if (!local.value.isToggling) local.update { it.copy(toggling = null) }
    }

    fun confirmToggle() {
        val type = local.value.toggling ?: return
        if (local.value.isToggling) return
        local.update { it.copy(isToggling = true) }
        viewModelScope.launch {
            try {
                repository.toggleType(type.id)
                val flipped = if (type.isActiveType) DeliveryType.INACTIVE else DeliveryType.ACTIVE
                pager.edit { types -> types.map { if (it.id == type.id) it.copy(isActive = flipped) else it } }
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
        val status: DeliveryTypeStatusFilter = DeliveryTypeStatusFilter.ALL,
        val statusDraft: DeliveryTypeStatusFilter? = null,
        val form: DeliveryTypeForm? = null,
        val toggling: DeliveryType? = null,
        val isToggling: Boolean = false,
    )
}
